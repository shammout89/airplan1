'use client';
import {useLanguage} from './LanguageProvider';
import {t, type Lang} from '../../lib/i18n';
import {useEffect,useRef,useState} from 'react';
import {Lock, Upload, Trash2, FileText, Eye, Loader2} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import SearchableSelect from './SearchableSelect';
import AircraftDateInput from './AircraftDateInput';
import {useAircraftCatalog} from './AircraftCatalogProvider';
import {aircraftReferenceOptions,refreshDraftAircraftReferences,aircraftCatalogSelectionIssues} from '../../lib/aircraft-catalog-view';
import {referenceTypes,changeAircraftReference,type ReferenceType} from '../../lib/aircraft-reference-types';
import {aircraftIssues,aircraftPlanningBlock,aircraftCriticalChanged,fleetStates} from '../../lib/aircraft';
import {OPENING_BALANCE_DOC_TYPES,DEFAULT_OPENING_BALANCE_DOC_TYPE,missingOpeningBalanceTypes,openingBalanceCoverage,openingBalanceDocTypeLabel} from '../../lib/opening-balance-files';
export default function AircraftFields({data,onChange,previous,id,readOnlyCounters=false,baselineLocked=false,order=[],onSaveDraft}:{data:any,onChange:(data:any)=>void,previous?:any,id?:string,readOnlyCounters?:boolean,baselineLocked?:boolean,order?:string[],onSaveDraft?:()=>Promise<string|undefined>}){const {lang}=useLanguage();
 // 0.40.2 — compute profileLocked early so sourceLocked/baselineLocked/effectiveReadOnly
 // can incorporate it. Previously these locked only when aircraftLocks had entries
 // (i.e., automated tasks existed), leaving fields open right after verification.
 const changedEarly=previous&&aircraftCriticalChanged(previous,data);
 const profileLocked=data.profileStatus==='verified'&&!changedEarly;
 // sourceLocked: opening balance is locked when (a) readOnlyCounters + verified
 // snapshot, OR (b) profile is verified — whichever comes first.
 const sourceLocked=(readOnlyCounters&&!!previous?.counterSnapshot)||profileLocked;
 // effectiveReadOnly: counters lock when readOnlyCounters OR profile verified.
 const effectiveReadOnly=readOnlyCounters||profileLocked;
 // effectiveBaseline: service baseline locks when baselineLocked OR profile verified.
 const effectiveBaseline=baselineLocked||profileLocked;
 const catalogState=useAircraftCatalog(),catalog=catalogState.items,catalogError=catalogState.error,catalogLoading=!catalogState.ready;
 const loadCatalog=()=>{void catalogState.refresh(true)};
 useEffect(()=>{if(!catalogState.ready||catalogError)return;const next=refreshDraftAircraftReferences(data,previous,catalog);if(next!==data)onChange(next)},[catalogState.ready,catalogError,catalog,data,previous,onChange]);
 const [documents,setDocuments]=useState<any>({documents:[],versions:[]});
 useEffect(()=>{if(!id)return;let live=true;apiFetch('/api/documents').then(r=>r.ok?r.json():null).then(j=>{if(live&&j)setDocuments(j)}).catch(()=>{});return()=>{live=false}},[id]);
 // 0.37.0 — opening balance evidence documents: list of files attached to this
 // aircraft via /api/aircraft-opening-balance. Loaded whenever the aircraft id
 // is present so the form can render the attached files (name/size/download)
 // and let the user remove a single attachment without re-saving the aircraft.
 const [evidenceFiles,setEvidenceFiles]=useState<any[]>([]);
 const [evidenceLoading,setEvidenceLoading]=useState(false);
 const [evidenceUploading,setEvidenceUploading]=useState(false);
 const [evidenceError,setEvidenceError]=useState('');
 const [evidenceTypeChoice,setEvidenceTypeChoice]=useState('');
 const fileInputRef=useRef<HTMLInputElement>(null);
 const reloadEvidence=async()=>{
  if(!id){setEvidenceFiles([]);return}
  setEvidenceLoading(true);setEvidenceError('');
  try{
   const r=await apiFetch('/api/aircraft-opening-balance?aircraftId='+encodeURIComponent(id));
   if(r.ok){const j:any=await r.json();setEvidenceFiles(j.files||[])}else{const j:any=await r.json().catch(()=>null);setEvidenceError(j?.error||t(lang,"p01d8e9a3","تعذرت قراءة المستندات"))}
  }catch(e:any){setEvidenceError(e?.message||t(lang,"p01d8e9a3","تعذرت قراءة المستندات"))}
  finally{setEvidenceLoading(false)}
 };
 useEffect(()=>{void reloadEvidence()},[id]);
 const onUploadFile=async(file:File)=>{
  // 0.37.1 — Solution 1: auto-save the aircraft as a draft when the user clicks
  // upload before the aircraft exists in the database. The opening-balance
  // upload API needs an aircraftId, so we save the draft (without activating
  // planning) and use the returned id. This is opt-in: if onSaveDraft is not
  // provided, we fall back to the original "save first" hint.
  if(!id){
   if(!onSaveDraft){setEvidenceError(t(lang,"p96763596","احفظ الطائرة أولًا قبل رفع المستندات"));return}
   setEvidenceError('');setEvidenceUploading(true);
   let newId:string|undefined;
   try{newId=await onSaveDraft()}catch(e:any){setEvidenceError(e?.message||t(lang,"p67cc4882","تعذّر حفظ المسودة تلقائيًا"));setEvidenceUploading(false);return}
   if(!newId){setEvidenceUploading(false);return}
   // The parent (page.tsx) updates modal.id from the returned id; AircraftFields
   // re-renders with the new id. We use the returned id directly for the upload
   // so the user does not have to click twice.
   id=newId;
  }
  if(sourceLocked){setEvidenceError(t(lang,"pd23ce9cb","الرصيد الافتتاحي متحقق منه ومقفل؛ لا يمكن رفع مستندات إضافية"));return}
  setEvidenceError('');
  const allowed=['.pdf','.jpg','.jpeg','.png','.docx','.xlsx'];
  const ext=file.name.toLowerCase().match(/\.([^./\\]+)$/);
  if(!ext||!allowed.includes('.'+ext[1])){setEvidenceError(t(lang,"p592273c9","نوع الملف غير مسموح. الأنواع: PDF, JPG, PNG, DOCX, XLSX"));return}
  if(file.size<=0){setEvidenceError(t(lang,"p35d9326e","الملف فارغ"));return}
  if(file.size>10*1024*1024){setEvidenceError(t(lang,"pec47233d","حجم الملف يتجاوز 10 ميجابايت"));return}
  setEvidenceUploading(true);
  try{
   const fd=new FormData();fd.append('aircraftId',id);fd.append('file',file);fd.append('type',uploadDocType);
   const r=await apiFetch('/api/aircraft-opening-balance',{method:'POST',body:fd});
   const j:any=await r.json().catch(()=>null);
   if(!r.ok||!j?.ok){setEvidenceError(j?.error||t(lang,"pe1cf5f8c","تعذّر رفع الملف"));return}
   const next=[...evidenceFileIds,j.versionId];
   onChange({...data,counterEvidenceFileIds:next,counterEvidenceTypes:{...evidenceTypes,[j.versionId]:j.file?.docType||uploadDocType},counterConfirmed:false});
   setEvidenceFiles(prev=>[...prev,j.file]);
   if(fileInputRef.current)fileInputRef.current.value='';
  }catch(e:any){setEvidenceError(e?.message||t(lang,"pe1cf5f8c","تعذّر رفع الملف"))}
  finally{setEvidenceUploading(false)}
 };
 const onDeleteFile=async(versionId:string)=>{
  if(!id)return;
  if(sourceLocked){setEvidenceError(t(lang,"p2caa1877","الرصيد الافتتاحي متحقق منه ومقفل؛ لا يمكن حذف المستندات"));return}
  if(!confirm(t(lang,"p5df73210","تأكيد حذف المستند؟ لا يمكن التراجع.")))return;
  setEvidenceUploading(true);setEvidenceError('');
  try{
   const r=await apiFetch('/api/aircraft-opening-balance',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({aircraftId:id,versionId})});
   const j:any=await r.json().catch(()=>null);
   if(!r.ok||!j?.ok){setEvidenceError(j?.error||t(lang,"p2f1b7795","تعذّر حذف الملف"));return}
   const next=evidenceFileIds.filter((vid:string)=>vid!==versionId);
   const nextTypes={...evidenceTypes};delete nextTypes[versionId];
   onChange({...data,counterEvidenceFileIds:next,counterEvidenceTypes:nextTypes,counterConfirmed:false});
   setEvidenceFiles(prev=>prev.filter((f:any)=>f.id!==versionId));
  }catch(e:any){setEvidenceError(e?.message||t(lang,"p2f1b7795","تعذّر حذف الملف"))}
  finally{setEvidenceUploading(false)}
 };
 // 0.69.x — opening-balance evidence taxonomy (see lib/opening-balance-files).
 // The card carries {versionId: typeCode}; the server stores the type in the
 // document row's note so the schema and backups need no migration. Two types
 // (signed status statement + last ATL page) are required before activation
 // whenever uploaded evidence exists; the rest are optional supporting records.
 const evidenceTypes:Record<string,string>=data.counterEvidenceTypes&&typeof data.counterEvidenceTypes==='object'&&!Array.isArray(data.counterEvidenceTypes)?data.counterEvidenceTypes:{};
 const evidenceFileIds:string[]=(Array.isArray(data.counterEvidenceFileIds)?data.counterEvidenceFileIds:[]).filter((vid:any)=>typeof vid==='string');
 // Server-stored types (document note) fill gaps in the card map, so evidence
 // uploaded before this version still shows its real type instead of «other».
 const resolvedEvidenceTypes:Record<string,string>=Object.fromEntries(evidenceFileIds.map((vid:string)=>[vid,evidenceTypes[vid]||evidenceFiles.find((f:any)=>f.id===vid)?.docType||DEFAULT_OPENING_BALANCE_DOC_TYPE]));
 const missingEvidenceTypes=missingOpeningBalanceTypes(resolvedEvidenceTypes,evidenceFileIds);
 const evidenceCoverage=openingBalanceCoverage(resolvedEvidenceTypes,evidenceFileIds);
 const docTypeLabel=(code:string)=>openingBalanceDocTypeLabel(code,lang==='en'?'en':'ar');
 const uploadDocType=evidenceTypeChoice||missingEvidenceTypes[0]||DEFAULT_OPENING_BALANCE_DOC_TYPE;
 const fileDocType=(f:any)=>evidenceTypes[f.id]||f.docType||DEFAULT_OPENING_BALANCE_DOC_TYPE;
 const changeFileType=(versionId:string,code:string)=>onChange({...data,counterEvidenceTypes:{...evidenceTypes,[versionId]:code},counterConfirmed:false});
 const fmtSize=(b:number)=>b<1024?b+' B':b<1024*1024?(b/1024).toFixed(1)+' KB':(b/1024/1024).toFixed(1)+' MB';
 const fmtDate=(s:string)=>{try{return new Date(s).toLocaleString(lang==='en'?'en-GB':'ar-JO',{timeZone:'Asia/Amman',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}catch{return s}};
 const identityKeys=['name','manufacturer','family','model','authority','msn','registrationCountry','manufactureDate','hours','cycles','counterAsOf','counterSource','counterEvidenceVersionId','counterEvidenceFileIds','serviceDate','serviceHours','serviceCycles','icaoType','engineModel','apuModel','mtow','maintenanceBase','engineSerial','apuSerial','phaseInDate','phaseOutDate','valuationSource','marketValue','bookValue','valuationDate'];
 const change=(key:string,value:any)=>onChange({...data,[key]:value,...(identityKeys.includes(key)?{counterConfirmed:false}:{})});
 const position=(key:string)=>{const index=order.indexOf(key);return index<0?1000:index};
 const requiredFields=new Set(['name','manufacturer','family','model','msn','registrationCountry','authority','hours','cycles','counterAsOf','counterSource','fleetStatus']);
 const mark=(key:string,label:string)=><span className="aircraft-field-label">{label}{requiredFields.has(key)&&<span className="required-mark" aria-hidden="true"> *</span>}</span>;
 // 0.40.0 — profileLocked: identity fields lock after profile verification
 // (Option B: identity locked, operational editable). Editing a locked field
 // requires a correction request (profileChangeReason). When the user starts
 // editing a critical field, `changed` becomes true and the lock releases so
 // they can complete the correction — but they must enter a reason before save.
 // changed/profileLocked computed early (line 15-16) so sourceLocked/effectiveReadOnly
 // can incorporate profileLocked before the input/select functions use them.
 const changed=changedEarly;
 // 0.40.2 — IDENTITY_LOCKED_KEYS: ALL form fields lock after profile verification
 // except `fleetStatus`. Includes counters and baseline fields that previously
 // locked only via readOnlyCounters/baselineLocked/sourceLocked (which depend
 // on aircraftLocks — empty when no automated tasks exist yet). Now profileLocked
 // freezes them immediately on verification, regardless of aircraftLocks.
 const IDENTITY_LOCKED_KEYS=['name','fleetNumber','manufacturer','family','model','msn','icaoType','registrationCountry','authority','manufactureDate','deliveryDate','operatorEntryDate','nextAirworthinessReview','engineModel','apuModel','engineSerial','apuSerial','phaseInDate','phaseOutDate','mtow','valuationSource','marketValue','bookValue','valuationDate','operator','owner','maintenanceBase','notes','hours','cycles','serviceDate','serviceHours','serviceCycles','counterSource','counterAsOf','counterEvidenceVersionId'];
 // lockReason: returns a short explanation when a field is read-only because of a planning lock (Recommendation 8).
 const lockReason=(extra:any):string|null=>{
  if(extra?.readOnly){if(extra['data-lock-reason'])return String(extra['data-lock-reason']);return t(lang,"pd87f558a","مقفل بسبب قيد تخطيطي محفوظ")}
  return null;
 };
 const lockBadge=(reason:string)=><span className="aircraft-lock-hint" role="img" aria-label={t(lang,"p3972ec4e","حقل مقفل: ")+reason} title={t(lang,"p3972ec4e","حقل مقفل: ")+reason}><Lock size={12}/></span>;
 const input=(key:string,label:string,type='text',extra:any={})=>{
  const locked=lockReason(extra);
  // 0.40.0 — identity lock after verification: add readOnly + lock badge
  // without overriding an existing planning lock reason.
  const idLocked=profileLocked&&IDENTITY_LOCKED_KEYS.includes(key)&&!locked;
  const finalLocked=locked||idLocked;
  const finalExtra=(lang: Lang):any=>({...extra,...(idLocked?{readOnly:true,'data-lock-reason':t(lang,"pab838d7c","حقل هوية مقفل بعد التحقق — استخدم طلب تصحيح للتعديل")}:{})});
  return <label key={key} style={{order:position(key)}} className={finalLocked?'aircraft-field-locked':''}>{mark(key,label)}{finalLocked&&lockBadge(locked||t(lang,"pab838d7c","حقل هوية مقفل بعد التحقق — استخدم طلب تصحيح للتعديل"))}{type==='date'?<AircraftDateInput aria-label={label} allowFuture={key==='nextAirworthinessReview'||key==='phaseInDate'||key==='phaseOutDate'} notPast={key==='nextAirworthinessReview'} value={data[key]??''} onChange={value=>change(key,value)} {...finalExtra(lang)}/>:<input aria-required={requiredFields.has(key)||undefined} type={type} value={data[key]??''} onChange={e=>change(key,e.target.value)} maxLength={type==='text'?key==='counterSource'?500:150:undefined} min={type==='number'?0:undefined} step={type==='number'?(key.toLowerCase().includes('cycles')?1:'any'):undefined} {...finalExtra(lang)}/>}</label>;
 };
 function selectReference(type:ReferenceType,id:string){if(id.startsWith('__legacy__'))return;onChange(changeAircraftReference(data,type,catalog.find((r:unknown)=>{const rr=r as Record<string,unknown>;return rr.id===id&&((rr.data as Record<string,unknown>)?.type===type)}) as Record<string,unknown>|undefined))}
 const select=(type:ReferenceType)=>{const def=referenceTypes[type],choice=aircraftReferenceOptions(catalog,data,type,previous),hint=def.parent&&!choice.parentId?t(lang,"pfc62f8e9","اختر ")+t(lang,referenceTypes[def.parent].singular)+t(lang,"p61d18d0e"," أولًا"):!choice.hasActive?(def.parent?t(lang,"p10d1745d","لا توجد تعريفات نشطة مرتبطة بالاختيار الحالي؛ راجع ارتباطاتها في الإعدادات"):t(lang,"pabca6cf2","لا توجد خيارات نشطة؛ تُدار هذه القائمة من الإعدادات ← البيانات الأساسية للطائرات")):choice.legacy?t(lang,"pb2e3a17a","المسمى السابق محفوظ. اختر تعريفًا من القوائم عند تحديث بيانات الهوية."):def.parent?t(lang,"p33eacef0","تظهر التعريفات التابعة للاختيار السابق فقط."):undefined;
  // 0.38.0 + 0.40.0 — selectedLabel renders only the reference name in the
  // field chip (e.g. «Boeing») while the dropdown options keep «name / code»
  // (e.g. «Boeing / BA») for disambiguation. Mirrors the MRO industry pattern.
  // 0.40.0 — disable reference selects when profile is verified (identity lock).
  const lockedHint=profileLocked?t(lang,"pab838d7c","حقل هوية مقفل بعد التحقق — استخدم طلب تصحيح للتعديل"):hint;
  return <SearchableSelect key={type} label={t(lang,def.singular)} required value={choice.value} options={choice.options} onChange={value=>selectReference(type,value)} disabled={(catalogLoading||!!catalogError||!!def.parent&&!choice.parentId)||profileLocked} order={position(def.field)} hint={lockedHint} selectedLabel={(option)=>option.name||option.label}/>;
 };
 const catalogIssues=catalogState.ready&&!catalogError?aircraftCatalogSelectionIssues(data,previous,catalog,lang):[];
 const issues=aircraftIssues(data.profileStatus==='verified'&&!changed?data:{...data,catalogVersion:1},lang),block=aircraftPlanningBlock(data,lang);
 const linked=documents.documents.filter((d:any)=>(d.data.activeLinks||d.data.links||[]).some((l:any)=>l.type==='aircraft'&&l.id===id));const versions=documents.versions.filter((v:any)=>v.published&&linked.some((d:any)=>d.id===v.document_id));
 return <div className="aircraft-fields">
 <div className="aircraft-profile-summary"><strong>{data.profileStatus==='verified'&&!changed&&!block?t(lang,"p7f85347a","بيانات متحقق منها للحسابات"):t(lang,"p6689f870","مسودة / بيانات تحتاج التحقق")}</strong><p>{t(lang,"p17c6b160","يمكن حفظ مسودة بالتسجيل فقط. تفعيل التخطيط يتحقق من الهوية والرصيد ومصدره؛ ولا يمثل شهادة صلاحية للطيران.")}</p>{issues.length>0&&<details><summary>{t(lang,"p1da46900","متطلبات التفعيل المتبقية ({a})",{a:issues.length})}</summary><ul>{issues.map(issue=><li key={issue}>{issue}</li>)}</ul></details>}{data.profileVerifiedAt&&<small>{t(lang,"pd4be25dc","آخر تحقق: {a} — {b}",{a:data.profileVerifiedEmail,b:data.profileVerifiedAt})}</small>}</div>
 <section className="aircraft-form-section"><div className="reference-form-heading"><h3>{t(lang,"pe738100e","هوية الطائرة")}</h3><button type="button" className="link" onClick={loadCatalog} disabled={catalogState.refreshing}>{catalogState.refreshing?t(lang,"pefe40972","جارٍ مزامنة القوائم…"):t(lang,"pdf2a45a4","تحديث القوائم")}</button></div><p className="hint">{t(lang,"p57636c77","النجمة")} <span className="required-mark" aria-hidden="true">*</span> {t(lang,"p952544f8","تعني حقلًا أساسيًا. الحقول المقفلة")} <Lock size={11} style={{display:'inline',verticalAlign:'-1px'}}/> {t(lang,"p6f25e390","محمية بقيد تخطيطي محفوظ؛ عدّل المصدر المعتمد لتحريرها.")}</p>{catalogError&&<p className="error" role="alert">{t(lang,"pe82abf52","تعذرت مزامنة القوائم: {a}. اضغط «تحديث القوائم» لإعادة المحاولة.",{a:catalogError})}</p>}{catalogState.updatedAt&&<p className="hint">{t(lang,"pba35305e","المصدر: الإعدادات ← البيانات الأساسية للطائرات · آخر مزامنة: {a}",{a:new Date(catalogState.updatedAt).toLocaleTimeString(lang==='en'?'en-GB':'ar-JO',{timeZone:'Asia/Amman'})})}</p>}{catalogIssues.map(issue=><p key={issue} className="notice">{issue}</p>)}<div className="formgrid aircraft-form-grid">{input('name',t(lang,"p442231df","تسجيل الطائرة"),'text',{required:true,dir:'ltr'})}{input('fleetNumber',t(lang,"pca87dc90","الرقم الداخلي للأسطول"))}{select('manufacturer')}{select('family')}{select('variant')}{input('msn',t(lang,"pe286279e","الرقم المصنعي للهيكل MSN"),'text',{dir:'ltr'})}{input('icaoType',t(lang,"p12a4a312","رمز ICAO (B738، A320، E190)"),'text',{dir:'ltr',maxLength:4})}{select('country')}{select('authority')}</div></section>
 <section className="aircraft-form-section"><h3>{t(lang,"pbdf621e8","الدفع")}</h3><p className="hint">{t(lang,"pengapuserial","مرجع سريع لطراز ورقم المحرك و APU التسلسليين. التتبّع التفصيلي للعمر في تبويب «المحركات».")}</p><div className="formgrid aircraft-form-grid">{input('engineModel',t(lang,"p8a1ccd88","طراز المحرك (CFM56-7B26)"),'text',{dir:'ltr',maxLength:50})}{input('engineSerial',t(lang,"pengserial","الرقم التسلسلي للمحرك"),'text',{dir:'ltr',maxLength:80})}{input('apuModel',t(lang,"peb4507de","طراز APU (Honeywell 131-9B)"),'text',{dir:'ltr',maxLength:50})}{input('apuSerial',t(lang,"papuserial","الرقم التسلسلي لـ APU"),'text',{dir:'ltr',maxLength:80})}</div></section>
 <section className="aircraft-form-section"><h3>{t(lang,"peb38a8b2","التواريخ المرجعية")}</h3><p className="hint">{t(lang,"p65f2176d","التواريخ فعلية من السجلات. حقول التصنيع والتسليم لا تغيّر مرجع حساب المهام تلقائيًا.")}</p><div className="formgrid aircraft-form-grid">{input('manufactureDate',t(lang,"p930d3648","تاريخ التصنيع"),'date')}{input('deliveryDate',t(lang,"p1f6640d4","تاريخ التسليم الأول"),'date')}{input('acceptanceDate',t(lang,"paccdate","تاريخ القبول"),'date')}{input('acceptedBy',t(lang,"paccby","قبول بواسطة"))}{input('operatorEntryDate',t(lang,"p1702d141","تاريخ الانضمام للمشغّل"),'date')}{input('phaseInDate',t(lang,"pphasein","تاريخ phase-in"),'date')}{input('phaseOutDate',t(lang,"pphaseout","تاريخ phase-out"),'date')}{input('serviceDate',t(lang,"pcd5de6ce","تاريخ بدء الخدمة — مرجع الفحص الأول"),'date',{readOnly:effectiveBaseline,'data-lock-reason':t(lang,"p2cf6e5e9","مرجع بدء الخدمة مستخدم في حسابات محفوظة؛ عدّل المصدر المعتمد لتحريره")})}{input('serviceHours',t(lang,"p66a45212","عداد FH عند بدء الخدمة"),'number',{readOnly:effectiveBaseline,'data-lock-reason':t(lang,"p7d49343b","مرجع بدء الخدمة مستخدم في حسابات محفوظة")})}{input('serviceCycles',t(lang,"p721f515f","عداد FC عند بدء الخدمة"),'number',{readOnly:effectiveBaseline,'data-lock-reason':t(lang,"p7d49343b","مرجع بدء الخدمة مستخدم في حسابات محفوظة")})}{input('nextAirworthinessReview',t(lang,"p0a41f89e","مراجعة الصلاحية القادمة (إن لزم)"),'date')}</div><p className="hint">{t(lang,"p5401411f","مرجع بدء الخدمة اختياري للتخطيط اليدوي، وتلزم حقوله الثلاثة قبل تهيئة مهمة آلية. يبقى المرجع محميًا إذا استُخدم في حساب محفوظ. مراجعة الصلاحية اختيارية حسب الجهة الرقابية، ويجب أن تكون اليوم أو لاحقًا.")}</p></section>
 <section className="aircraft-form-section"><h3>{t(lang,"pd15c910e","عدادات الهيكل ومصدر الرصيد")}</h3><div className="formgrid aircraft-form-grid">{input('hours',t(lang,"p8893fcf6","إجمالي ساعات الهيكل FH — ساعات عشرية"),'number',{readOnly:effectiveReadOnly,'data-lock-reason':t(lang,"p880a5b2d","العدادات مرجعية محفوظة بعد بدء الاستخدام؛ حدّثها من الرحلات والتصحيحات المعتمدة")})}{input('cycles',t(lang,"p90026e99","إجمالي دورات الهيكل FC"),'number',{readOnly:effectiveReadOnly,'data-lock-reason':t(lang,"p880a5b2d","العدادات مرجعية محفوظة بعد بدء الاستخدام؛ حدّثها من الرحلات والتصحيحات المعتمدة")})}<label style={{order:position('counterAsOf')}} className={sourceLocked?'aircraft-field-locked':''}>{mark('counterAsOf',t(lang,"pa565aab4","مرجع الرصيد الافتتاحي — التاريخ والوقت UTC"))}{sourceLocked&&lockBadge(t(lang,"pda2ad92f","الرصيد الافتتاحي متحقق منه ومقفل بمستند مصدر منشور"))}<AircraftDateInput aria-label={t(lang,"pa565aab4","مرجع الرصيد الافتتاحي — التاريخ والوقت UTC")} aria-required="true" withTime value={data.counterAsOf||''} onChange={value=>change('counterAsOf',value)} readOnly={sourceLocked}/></label>{input('counterSource',t(lang,"p3928af9c","مرجع مصدر الرصيد الافتتاحي"),'text',{readOnly:sourceLocked,'data-lock-reason':t(lang,"pda2ad92f","الرصيد الافتتاحي متحقق منه ومقفل بمستند مصدر منشور")})}<label style={{order:position('counterEvidenceVersionId')}} className={sourceLocked?'aircraft-field-locked':''}>{mark('counterEvidenceVersionId',t(lang,"pfeaba2f8","مستند مصدر منشور"))}{sourceLocked&&lockBadge(t(lang,"pda2ad92f","الرصيد الافتتاحي متحقق منه ومقفل بمستند مصدر منشور"))}<select aria-label={t(lang,"pfeaba2f8","مستند مصدر منشور")} value={data.counterEvidenceVersionId||''} onChange={e=>change('counterEvidenceVersionId',e.target.value)} disabled={!id||sourceLocked}><option value="">{t(lang,"pa8a5c796","دون ربط مستند")}</option>{versions.map((v:any)=><option key={v.id} value={v.id}>{linked.find((d:any)=>d.id===v.document_id)?.code} — {v.revision} / {v.file_name}</option>)}</select></label></div>
{/* 0.37.0 — Opening balance evidence documents upload. Renders beneath the counter
    source field so users can attach the underlying records (ATL page, ACARS report,
    ADSR weekly status, work card) that prove where the opening FH/FC values came
    from. Upload is disabled until the aircraft is saved (needs an id) and locked
    once the opening balance is verified. */}
<div className="aircraft-evidence-documents">
 <div className="aircraft-evidence-head">
  <span className="aircraft-evidence-title">{t(lang,"p6e0fae89","مستندات داعمة للرصيد الافتتاحي")}</span>
  <span className="aircraft-evidence-hint">{t(lang,"pc0080aa6","PDF / JPG / PNG / DOCX / XLSX — حتى 10 ميجابايت لكل ملف، 10 ملفات كحد أقصى")}</span>
 </div>
 {!id&&!onSaveDraft&&<p className="aircraft-evidence-empty">{t(lang,"pc60fa622","احفظ الطائرة أولًا لتفعيل رفع المستندات.")}</p>}
 {(!id&&onSaveDraft||id)&&(
  <>
  <div className="aircraft-evidence-actions">
   <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" disabled={sourceLocked||evidenceUploading} onChange={e=>{const f=e.target.files?.[0];if(f)void onUploadFile(f)}} style={{display:'none'}}/>
   <label className="aircraft-evidence-type-pick">{t(lang,"p42e27271","نوع المستند")}
    <select aria-label={t(lang,"p42e27271","نوع المستند")} value={uploadDocType} disabled={sourceLocked||evidenceUploading} onChange={e=>setEvidenceTypeChoice(e.target.value)}>
     {OPENING_BALANCE_DOC_TYPES.map(ty=><option key={ty.code} value={ty.code}>{docTypeLabel(ty.code)}</option>)}
    </select>
   </label>
   <button type="button" className="aircraft-evidence-upload-btn" disabled={sourceLocked||evidenceUploading} onClick={()=>fileInputRef.current?.click()}>
    {evidenceUploading?<><Loader2 size={14} className="spin"/> {t(lang,"p5a3327aa","جارٍ الرفع…")}</>:<><Upload size={14}/> {t(lang,"p041cebc5","رفع مستند")}</>}
   </button>
   {evidenceLoading&&<span className="aircraft-evidence-loading">{t(lang,"pd6eff703","جارٍ التحميل…")}</span>}
   {evidenceFiles.length>0&&<span className="aircraft-evidence-count">{evidenceFiles.length}  {t(lang,"pae56c3a5","ملف")}</span>}
   {!id&&onSaveDraft&&<span className="aircraft-evidence-autosave-hint">{t(lang,"p299ebe96","سيُحفظ تلقائيًا كمسودة عند الرفع")}</span>}
  </div>
  {evidenceError&&<p className="aircraft-evidence-error" role="alert">{evidenceError}</p>}
  <div className="aircraft-evidence-coverage">
   <span className="aircraft-evidence-coverage-title">{t(lang,"peaba0acb","تغطية المستندات المطلوبة قبل التفعيل")}</span>
   <ul>{evidenceCoverage.filter((c:any)=>c.required).map((c:any)=><li key={c.code} className={c.count>0?'done':'missing'}>{c.count>0?'✔':'✖'} <span>{docTypeLabel(c.code)}</span>{c.count>0&&<small>{c.count}</small>}</li>)}</ul>
   {missingEvidenceTypes.length>0&&<p className="aircraft-evidence-missing" role="status">{t(lang,"pa8ac8b5f","ينقص مستند من نوع: ")+missingEvidenceTypes.map(docTypeLabel).join(lang==='en'?', ':'، ')}</p>}
  </div>
  {evidenceFiles.length===0&&!evidenceLoading&&<p className="aircraft-evidence-empty">{t(lang,"p481cd907","لا توجد مستندات مرفوعة بعد. ارفع نسخة من السجل الفني أو تقرير الحالة أو بطاقة العمل الذي يثبت قيم العدادات عند تاريخ المرجع.")}</p>}
  {evidenceFiles.length>0&&(
   <ul className="aircraft-evidence-list">
    {evidenceFiles.map((f:any)=>(
     <li key={f.id} className="aircraft-evidence-item">
      <span className="aircraft-evidence-icon"><FileText size={16}/></span>
      <span className="aircraft-evidence-meta">
       <a className="aircraft-evidence-name" href={'/api/documents?version='+encodeURIComponent(f.id)} target="_blank" rel="noopener noreferrer" dir="ltr">{f.name}</a>
       <span className="aircraft-evidence-sub">{fmtSize(f.size)} · {fmtDate(f.uploadedAt)}</span>
      </span>
      <select className="aircraft-evidence-type" aria-label={t(lang,"p7707b8db","نوع المستند ")+f.name} value={fileDocType(f)} disabled={sourceLocked||evidenceUploading} onChange={e=>changeFileType(f.id,e.target.value)}>
       {OPENING_BALANCE_DOC_TYPES.map(ty=><option key={ty.code} value={ty.code}>{docTypeLabel(ty.code)}</option>)}
      </select>
      {/* 0.69.x — explicit view action: the stored bytes are served with
          Content-Disposition:inline so PDF/PNG/JPG open in a browser tab
          instead of being downloaded. DOCX/XLSX still download because
          browsers cannot render them inline. */}
      <a className="aircraft-evidence-view" href={'/api/documents?version='+encodeURIComponent(f.id)+'&disp=inline'} target="_blank" rel="noopener noreferrer" title={t(lang,"pcfa70b3d","المستند يُفتح في تبويب جديد")} aria-label={t(lang,"paccd4706","استعراض المستند ")+f.name}><Eye size={13}/> {t(lang,"p40222b56","استعراض")}</a>
      <button type="button" className="aircraft-evidence-del" disabled={sourceLocked||evidenceUploading} onClick={()=>onDeleteFile(f.id)} title={t(lang,"p4d755c10","حذف المستند")} aria-label={t(lang,"p9d80c5fb","حذف المستند ")+f.name}><Trash2 size={14}/></button>
     </li>
    ))}
   </ul>
  )}
  </>
 )}
</div>
{previous?.counterSnapshot&&<p className="hint">{t(lang,"p7b38a116","آخر رصيد مرجعي متحقق منه: {a} FH / {b} FC — {c} — {d}",{a:previous.counterSnapshot.hours,b:previous.counterSnapshot.cycles,c:previous.counterSnapshot.asOf,d:previous.counterSnapshot.reference})}</p>}<p className="hint">{t(lang,"pd04bd6f4","لا يُعتبر الرصيد المجهول صفرًا. مثال الساعات العشرية: 1.5 = ساعة و30 دقيقة. هذا مرجع الرصيد الافتتاحي؛ بعد بدء الاستخدام تتحدّث العدادات الحالية من الرحلات والتصحيحات المعتمدة. احفظ المسودة أولًا لربط مستند منشور من مكتبة الوثائق.")}</p></section>
 <section className="aircraft-form-section"><h3>{t(lang,"p8a4f0846","الإدارة وحالة الأسطول")}</h3><div className="formgrid aircraft-form-grid">{input('operator',t(lang,"pe9ce6f08","المشغّل"))}{input('owner',t(lang,"p34630bb1","المالك"))}{select('maintenanceBase')}{input('currentLocation',t(lang,"pcurloc","الموقع الحالي"))}{input('mtow',t(lang,"pd9c669df","الوزن الأقصى للإقلاع MTOW (كجم)"),'number',{min:0,step:1})}{input('marketValue',t(lang,'pmarketvalue','قيمة السوق (تقييم الأصل)'),'number',{min:0,step:'any'})}{input('bookValue',t(lang,'pbookvalue','القيمة الدفترية'),'number',{min:0,step:'any'})}{input('valuationDate',t(lang,'pvaluationdate','تاريخ التقييم'),'date')}{input('valuationSource',t(lang,'pvaluationsource','مصدر التقييم'),'text',{maxLength:150})}<label style={{order:position('fleetStatus')}}>{mark('fleetStatus',t(lang,"pcb4be275","حالة الطائرة في إدارة الأسطول"))}<select aria-required="true" aria-label={t(lang,"pcb4be275","حالة الطائرة في إدارة الأسطول")} value={data.fleetStatus||''} onChange={e=>change('fleetStatus',e.target.value)}><option value="">{t(lang,"p3bba7511","غير محددة")}</option>{Object.entries(fleetStates).map(([value,label])=><option key={value} value={value}>{t(lang,label)}</option>)}</select></label><label className="aircraft-wide-field" style={{order:position('notes')}}>{mark('notes',t(lang,"p48065634","ملاحظات"))}<textarea maxLength={2000} value={data.notes||''} onChange={e=>change('notes',e.target.value)}/></label></div></section>
 {previous?.profileStatus==='verified'&&changed&&<label>{t(lang,"p27919653","سبب تعديل بيانات سبق التحقق منها")}<input value={data.profileChangeReason||''} onChange={e=>onChange({...data,profileChangeReason:e.target.value})} maxLength={500}/></label>}<label className="check aircraft-confirm"><input type="checkbox" checked={data.counterConfirmed===true} disabled={profileLocked} onChange={e=>onChange({...data,counterConfirmed:e.target.checked})}/> <span><span className="required-mark" aria-hidden="true">*</span> {t(lang,"p073432b6","أؤكد مراجعة هوية الطائرة ومرجع العدادات ومطابقتها لسجلاتها عند طلب تفعيل التخطيط.")}</span></label>
 </div>;
}
