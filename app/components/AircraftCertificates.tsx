'use client';
import {useLanguage} from './LanguageProvider';
import { t as tr, currentLang , type Lang} from '../../lib/i18n';
import {useEffect,useMemo,useRef,useState,Fragment} from 'react';
import {Plus,X,Upload,FileText,Trash2,Eye,AlertTriangle,Check,Clock,Pencil,RefreshCw,ExternalLink} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import {addMonthsISO} from '../../lib/certificate-types';
import {certificateIssueDateError,certificateExpiryDateError,certificateEffectiveDateError,certificateValidityMonthsError} from '../../lib/certificate-issue-date';
import {COLORS} from '../../lib/design-tokens';

// ─── Pure UI helpers (exported for integration tests) ─────────────────────
export function certDaysRemaining(expiryDate:string,today:string):number|null{
 if(!expiryDate||!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate))return null;
 const t=Date.parse(today),e=Date.parse(expiryDate);
 if(!Number.isFinite(t)||!Number.isFinite(e))return null;
 return Math.round((e-t)/86400000);
}
export function certDaysPhrase(days:number|null):string{const lang=currentLang();
 if(days===null)return'';
 if(days===0)return tr(lang,"p4c9ae700","ينتهي اليوم");
 if(days===1)return tr(lang,"pe28fa95e","ينتهي غدًا");
 if(days===2)return tr(lang,"pc13c35f7","ينتهي بعد يومين");
 if(days>0)return days<=10?tr(lang,"p6fcdb05b","ينتهي بعد {a} أيام",{a:String(days)}):tr(lang,"p7b9405b6","ينتهي بعد {a} يومًا",{a:String(days)});
 if(days===-1)return tr(lang,"pbc832608","منتهٍ منذ يوم");
 if(days===-2)return tr(lang,"pf645751e","منتهٍ منذ يومين");
 return Math.abs(days)<=10?tr(lang,"p4b4c38b8","منتهٍ منذ {a} أيام",{a:String(Math.abs(days))}):tr(lang,"p3abc42ef","منتهٍ منذ {a} يومًا",{a:String(Math.abs(days))});
}
export const certStatusClass:any={valid:'ok',expiring_soon:'soon',expired:'overdue',no_expiry:'closed'};
// Live status preview inside the form: maps remaining days to the same badge
// language used in the table (boundaries mirror certificateStatus: 30 days).
export function certFormStatus(days:number|null):{id:string,label:string,cls:string}|null{const lang=currentLang();
 if(days===null)return null;
 if(days<0)return{id:'expired',label:tr(lang,"pa6ed2a71","منتهي"),cls:'overdue'};
 if(days<=30)return{id:'expiring_soon',label:tr(lang,"p9d59aa94","قريب الانتهاء"),cls:'soon'};
 return{id:'valid',label:tr(lang,"p939bb494","ساري"),cls:'ok'};
}
// Informs the user when another certificate of the same type already exists for
// the aircraft. Saving adds a new independent record; nothing is replaced.
// excludeId exempts the edited record itself. Returns '' when there is no match.
export function certDuplicateWarning(certs:any[],aircraftId:string,certificateType:string,excludeId?:string):string{const lang=currentLang();
 if(!aircraftId||!certificateType)return'';
 const dup=(certs||[]).find(c=>c&&c.aircraftId===aircraftId&&c.certificateType===certificateType&&c.id!==excludeId);
 if(!dup)return'';
 const detail=dup.expiryDate?tr(lang,"p7cc50f83","تنتهي {a}{b}",{a:String(dup.expiryDate),b:String(dup.statusLabel?' — '+dup.statusLabel:'')}):tr(lang,"p5cb1b29d","بلا تاريخ انتهاء");
 return tr(lang,"pdupaddnew","تنبيه: توجد شهادة أخرى من هذا النوع لهذه الطائرة ({a}). الحفظ سيضيف شهادة جديدة مستقلة ولن يعدّل الشهادة القائمة.",{a:String(detail)});
}
// Per-type guidance shown under the expiry field in the form.
export const certTypeHints=(lang: Lang):any=>({
 cofa:tr(lang,"pec75d285","شهادة الصلاحية تبقى سارية ما دامت الطائرة مطابقة للشروط؛ اترك تاريخ الانتهاء فارغًا إن لم تحدد جهة الإصدار مدة."),
 noise:tr(lang,"p706b63e5","شهادة الضوضاء صادرة عادةً بلا تاريخ انتهاء؛ اتركه فارغًا إن لم تحدد جهة الإصدار مدة."),
 other:tr(lang,"pf62a3eb1","إن كانت هذه الوثيقة تتطلب تجديدًا دوريًا، أدخل تاريخ الانتهاء ليعمل تنبيه الاستحقاق التلقائي."),
});
// Fallback hint for settings-managed custom types (custom_*) that do not require
// an expiry date; renewable custom types get RENEWABLE_HINT via expiryRequiredTypes.
const CUSTOM_TYPE_OPTIONAL_HINT=(lang: Lang)=>tr(lang,"pfc0c8ab7","نوع مخصص: تاريخ الانتهاء اختياري؛ أدخله إن كانت الوثيقة قابلة للتجديد ليعمل تنبيه الاستحقاق التلقائي.");
// Mirrors CERTIFICATES_REQUIRING_EXPIRY in lib/fleet-compliance.ts — used only
// when the API response predates the field.
const EXPIRY_REQUIRED_FALLBACK=['cofr','insurance','radio_license'];
const EXPIRY_REQUIRED_MESSAGE=(lang: Lang)=>tr(lang,"p859104c1","تاريخ الانتهاء مطلوب لهذا النوع من الشهادات لأنه يتطلب تجديدًا دوريًا (التسجيل / التأمين / رخصة الراديو)");
const RENEWABLE_HINT=(lang: Lang)=>tr(lang,"p6594dd00","وثيقة قابلة للتجديد: تاريخ الانتهاء إلزامي، وتنبيه الاستحقاق يظهر تلقائيًا قبل 30 يومًا من الانتهاء.");
export function certSummary(certs:any[],today:string):{total:number,valid:number,expiring_soon:number,expired:number,no_expiry:number}{
 const s={total:Array.isArray(certs)?certs.length:0,valid:0,expiring_soon:0,expired:0,no_expiry:0};
 for(const c of certs||[]){
  const days=certDaysRemaining(c?.expiryDate||'',today);
  if(days===null)s.no_expiry++;
  else if(days<0)s.expired++;
  else if(days<=30)s.expiring_soon++;
  else s.valid++;
 }
 return s;
}
// Urgency-first ordering for the planning workflow: expired first, then due-soon,
// then valid; certificates without an expiry date come last. Stable within groups.
export function filterCerts(certs:any[],aircraftList:any[],types:{id:string,label:string}[],f:{query:string,type:string,status:string,sort:string},today:string):any[]{
 const rows=(certs||[]).filter(c=>{
  if(f.type&&c.certificateType!==f.type)return false;
  const days=certDaysRemaining(c.expiryDate||'',today);
  const effectiveStatus=days===null?'no_expiry':days<0?'expired':days<=30?'expiring_soon':'valid';
  if(f.status&&effectiveStatus!==f.status)return false;
  if(f.query){
   const aircraft=aircraftList.find((p:any)=>p.id===c.aircraftId);
   const typeLabel=tr(currentLang(), types.find(t=>t.id===c.certificateType)?.label||c.certificateType);
   const haystack=[aircraft?.name,aircraft?.model,c.certificateNumber,c.issuingAuthority,c.notes,typeLabel,c.expiryDate,c.issueDate].map(v=>String(v||'')).join(' ').toLowerCase();
   if(!haystack.includes(f.query.trim().toLowerCase()))return false;
  }
  return true;
 });
 const nameOf=(id:string)=>aircraftList.find((p:any)=>p.id===id)?.name||'';
    const labelOf=(id:string)=>tr(currentLang(), types.find(t=>t.id===id)?.label||id||'');
 const cmp=(a:any,b:any)=>String(a).localeCompare(String(b),'ar');
 const sorted=[...rows];
 if(f.sort==='aircraft')sorted.sort((a,b)=>cmp(nameOf(a.aircraftId),nameOf(b.aircraftId))||cmp(labelOf(a.certificateType),labelOf(b.certificateType)));
 else if(f.sort==='type')sorted.sort((a,b)=>cmp(labelOf(a.certificateType),labelOf(b.certificateType))||cmp(nameOf(a.aircraftId),nameOf(b.aircraftId)));
 else sorted.sort((a,b)=>{
  const da=certDaysRemaining(a.expiryDate||'',today),db=certDaysRemaining(b.expiryDate||'',today);
  if(da===null&&db===null)return 0;
  if(da===null)return 1;
  if(db===null)return-1;
  return da-db;
 });
 return sorted;
}

export function certFileList(cert:any):any[]{return Array.isArray(cert?.files)&&cert.files.length?cert.files:(cert?.file?[cert.file]:[])}
const EMPTY_FILTERS={query:'',type:'',status:'',sort:'expiry'};
const EMPTY_FORM={aircraftId:'',certificateType:'cofa',certificateNumber:'',issueDate:'',expiryDate:'',issuingAuthority:'',placeOfIssue:'',regulationReference:'',validityMonths:'',effectiveDate:'',notes:''};
const statusIcons:any={valid:Check,expiring_soon:Clock,expired:AlertTriangle};

export default function AircraftCertificates({permissions,onChanged}:{permissions:string[];onChanged:()=>Promise<void>}){const {lang}=useLanguage();
 const [view,setView]=useState<any>(null),[modal,setModal]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState(''),[selectedFiles,setSelectedFiles]=useState<File[]>([]),[pendingEntries,setPendingEntries]=useState<any[]>([]),[lastAircraftId,setLastAircraftId]=useState(''),fileInputRef=useRef<HTMLInputElement|null>(null),toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [dragOver,setDragOver]=useState(false);
 const [filters,setFilters]=useState<{query:string,type:string,status:string,sort:string}>(EMPTY_FILTERS);
 const [today]=useState(()=>new Date().toISOString().slice(0,10));
 const [historyCert,setHistoryCert]=useState<any>(null);
 const can=permissions.includes('manage_technical');
 const canApprove=permissions.includes('approve');
 async function load(){try{const r=await apiFetch('/api/aircraft-certificates'),j:any=await r.json();if(!r.ok)throw Error(j.error);setView(j)}catch(e:any){setError(e.message)}}
 useEffect(()=>{load()},[]);
 useEffect(()=>()=>{if(toastTimer.current)clearTimeout(toastTimer.current)},[]);
 function showToast(message:string,ms=3000){if(toastTimer.current)clearTimeout(toastTimer.current);setToast(message);toastTimer.current=setTimeout(()=>setToast(''),ms)}
 function requiredFieldsIncomplete(m:any,v:any,lang?:Lang){return missingRequiredFields(m,v,lang||currentLang()).length>0}
 function missingRequiredFields(m:any,v:any,lang:Lang):string[]{const out:string[]=[];if(!m||!v)return [tr(lang,'pbd1c8c01','الطائرة')];if(!m.aircraftId)out.push(tr(lang,'pbd1c8c01','الطائرة'));if(!m.certificateType)out.push(tr(lang,'p18d69bcc','النوع'));const issueErr=certificateIssueDateError(m.issueDate);if(issueErr)out.push(tr(lang,'p6dd03402','تاريخ الإصدار'));const validityErr=certificateValidityMonthsError(m.validityMonths);if(validityErr)out.push(tr(lang,'pcertvalidity','مدة الصلاحية (أشهر)'));const expiryErr=certificateExpiryDateError(m.expiryDate);if(expiryErr)out.push(tr(lang,'p4ea6e4d5','تاريخ الانتهاء'));if((v.expiryRequiredTypes||EXPIRY_REQUIRED_FALLBACK).includes(m.certificateType)&&!String(m.expiryDate||'').trim()&&!out.includes(tr(lang,'p4ea6e4d5','تاريخ الانتهاء')))out.push(tr(lang,'p4ea6e4d5','تاريخ الانتهاء'));const effErr=certificateEffectiveDateError(m.effectiveDate);if(effErr)out.push(tr(lang,'pcerteffective','تاريخ السريان'));if(m.issueDate&&m.expiryDate&&!expiryErr&&m.expiryDate<m.issueDate&&!out.includes(tr(lang,'p4ea6e4d5','تاريخ الانتهاء')))out.push(tr(lang,'p4ea6e4d5','تاريخ الانتهاء'));if(m.issueDate&&m.effectiveDate&&!effErr&&m.effectiveDate<m.issueDate&&!out.includes(tr(lang,'pcerteffective','تاريخ السريان')))out.push(tr(lang,'pcerteffective','تاريخ السريان'));if(!String(m.placeOfIssue||'').trim())out.push(tr(lang,'pcertplace','مكان الإصدار'));if(!String(m.regulationReference||'').trim())out.push(tr(lang,'pcertregref','المرجع التنظيمي'));return Array.from(new Set(out))}
 function acceptFiles(list:File[]){const lang=currentLang();const missingUpload=missingRequiredFields(modal,view,lang);if(missingUpload.length){setError(tr(lang,"أكمل جميع الحقول الإلزامية بشكل صحيح أولًا لرفع الملف")+(missingUpload.length?': '+missingUpload.join('، '):''));if(fileInputRef.current)fileInputRef.current.value='';return}setError('');const allowedTypes=view?.allowedFileTypes||['application/pdf','image/jpeg','image/png'];const maxSize=view?.maxFileSize||10485760;const accepted:File[]=[];try{for(const f of list){if(!allowedTypes.includes(f.type)){throw Error(tr(lang,"pd181c3e6","نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG"))}if(f.size>maxSize){throw Error(tr(lang,"pd053eccd","حجم الملف يتجاوز {a} ميجابايت",{a:String(Math.round(maxSize/1048576))}))}accepted.push(f)}setSelectedFiles(prev=>{const merged=[...prev];for(const f of accepted){if(!merged.some(x=>x.name===f.name&&x.size===f.size&&x.lastModified===f.lastModified))merged.push(f)}return merged})}catch(err:any){setError(err.message)}finally{if(fileInputRef.current)fileInputRef.current.value=''}}

 function onFileChange(e:React.ChangeEvent<HTMLInputElement>){const fs=Array.from(e.target.files||[]);if(fs.length)acceptFiles(fs)}
 function removeSelectedFile(index:number){setSelectedFiles(prev=>prev.filter((_,i)=>i!==index));if(fileInputRef.current)fileInputRef.current.value=''}
 function clearSelectedFile(){if(fileInputRef.current)fileInputRef.current.value='';setSelectedFiles([])}
 // يقترح تاريخ الانتهاء تلقائيًا من المدة الافتراضية للنوع (تاريخ الإصدار + N شهرًا
 // مع تثبيت اليوم في نهاية الشهر). لا يتجاوز إدخالًا يدويًا: يملأ فقط عندما يكون
 // الحقل فارغًا أو كانت قيمته الحالية اقتراحًا آليًا سابقًا (expiryAuto).
 function suggest(base:any,patch:any):any{
  const next={...base,...patch};
  const months=(view?.types||[]).find((t:any)=>t.id===next.certificateType)?.defaultValidityMonths||0;
  if(months>0&&next.issueDate&&(!next.expiryDate||next.expiryAuto===true)){
   const s=addMonthsISO(next.issueDate,months);
   if(s){next.expiryDate=s;next.expiryAuto=true}
  }
  return next;
 }
 async function workflow(cert:any,action:string){const lang=currentLang();setError('');setBusy(true);try{let reason='';if(action==='reject'){const v=window.prompt(tr(lang,'cert.rejectReasonPrompt','سبب رفض الشهادة'));if(v===null)return;reason=v.trim();if(reason.length<3){setError(tr(lang,'cert.rejectReasonShort','سبب الرفض قصير جداً'));return}}const r=await apiFetch('/api/aircraft-certificates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id:cert.id,etag:cert.etag,reason})});const j:any=await r.json();if(!r.ok)throw Error(j.error);setToast(action==='submit'?tr(lang,'cert.submittedToast','أُرسلت الشهادة للاعتماد'):action==='approve'?tr(lang,'cert.approvedToast','اعتُمدت الشهادة'):tr(lang,'cert.rejectedToast','رُفضت الشهادة'));await load()}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 function openAdd(){setError('');clearSelectedFile();setPendingEntries([]);setModal(suggest({mode:'add',...EMPTY_FORM,aircraftId:lastAircraftId,expiryAuto:false},{certificateType:(view?.types||[]).find((t:any)=>t.active!==false)?.id||EMPTY_FORM.certificateType}))}
 function openEdit(cert:any){setError('');clearSelectedFile();setModal({mode:'edit',certId:cert.id,aircraftId:cert.aircraftId,certificateType:cert.certificateType,certificateNumber:cert.certificateNumber||'',issueDate:cert.issueDate||'',expiryDate:cert.expiryDate||'',issuingAuthority:cert.issuingAuthority||'',placeOfIssue:cert.placeOfIssue||'',regulationReference:cert.regulationReference||'',validityMonths:cert.validityMonths?String(cert.validityMonths):'',effectiveDate:cert.effectiveDate||'',notes:cert.notes||'',currentFile:cert.file||null,currentFiles:certFileList(cert),expiryAuto:false})}
 function openRenew(cert:any){setError('');clearSelectedFile();setModal(suggest({mode:'renew',certId:cert.id,aircraftId:cert.aircraftId,certificateType:cert.certificateType,certificateNumber:cert.certificateNumber||'',issueDate:today,expiryDate:'',issuingAuthority:cert.issuingAuthority||'',placeOfIssue:cert.placeOfIssue||'',regulationReference:cert.regulationReference||'',validityMonths:cert.validityMonths?String(cert.validityMonths):'',effectiveDate:'',notes:cert.notes||'',previousExpiry:cert.expiryDate||'',expiryAuto:false},{}))}
 function closeModal(){if(busy)return;setModal(null);setError('');clearSelectedFile();setPendingEntries([])}
 useEffect(()=>{
  if(!modal)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')closeModal()};
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[modal,busy]);
 function entryFromModal(m:any,files:File[]):any{return{aircraftId:m.aircraftId,certificateType:m.certificateType,certificateNumber:m.certificateNumber||'',issueDate:m.issueDate||'',expiryDate:m.expiryDate||'',issuingAuthority:m.issuingAuthority||'',placeOfIssue:m.placeOfIssue||'',regulationReference:m.regulationReference||'',validityMonths:m.validityMonths||'',effectiveDate:m.effectiveDate||'',notes:m.notes||'',files:files||[],id:m.mode==='edit'?m.certId:undefined,renewedFromId:m.mode==='renew'?m.certId:undefined,mode:m.mode}}
 function validateEntry(m:any,lang:Lang):string|null{
  const issueErr=certificateIssueDateError(m.issueDate);if(issueErr)return tr(lang,issueErr);
  const expiryDateErr=certificateExpiryDateError(m.expiryDate);if(expiryDateErr)return tr(lang,expiryDateErr);
  if(m.issueDate&&m.expiryDate&&m.expiryDate<m.issueDate)return tr(lang,"p3e477de1","تاريخ الانتهاء يجب أن يكون في تاريخ الإصدار أو بعده");
  if((view?.expiryRequiredTypes||EXPIRY_REQUIRED_FALLBACK).includes(m.certificateType)&&!String(m.expiryDate||'').trim())return EXPIRY_REQUIRED_MESSAGE(lang);
  const effectiveErr=certificateEffectiveDateError(m.effectiveDate);if(effectiveErr)return tr(lang,effectiveErr);
  if(m.issueDate&&m.effectiveDate&&m.effectiveDate<m.issueDate)return tr(lang,"تاريخ السريان قبل الإصدار");
  const validityErr=certificateValidityMonthsError(m.validityMonths);if(validityErr)return tr(lang,validityErr);
  if(!String(m.placeOfIssue||'').trim())return tr(lang,"مكان الإصدار مطلوب. اختر مكان الإصدار من القائمة");
  if(!String(m.regulationReference||'').trim())return tr(lang,"المرجع التنظيمي مطلوب");
  if(!m.aircraftId)return tr(lang,'pbd1c8c01','الطائرة');
  if(!m.certificateType)return tr(lang,'p18d69bcc','النوع');
  return null;
 }
 async function submitEntry(entry:any,lang:Lang){
  const form=new FormData();
  form.set('aircraftId',entry.aircraftId);form.set('certificateType',entry.certificateType);form.set('certificateNumber',entry.certificateNumber||'');form.set('issueDate',entry.issueDate||'');form.set('expiryDate',entry.expiryDate||'');form.set('issuingAuthority',entry.issuingAuthority||'');form.set('notes',entry.notes||'');
  form.set('placeOfIssue',entry.placeOfIssue||'');
  form.set('regulationReference',entry.regulationReference||'');
  form.set('validityMonths',entry.validityMonths||'');
  form.set('effectiveDate',entry.effectiveDate||'');
  if(entry.id)form.set('id',entry.id);
  if(entry.renewedFromId)form.set('renewedFromId',entry.renewedFromId);
  if(entry.files&&entry.files.length)entry.files.forEach((f:File)=>form.append('file',f));
  const r=await apiFetch('/api/aircraft-certificates',{method:'POST',body:form}),j:any=await r.json();
  if(!r.ok)throw Error(j.error);
  return j;
 }
 function addToList(){const lang=currentLang();setError('');
  const err=validateEntry(modal,lang);
  if(err){setError(err);return}
  setPendingEntries(prev=>[...prev,entryFromModal(modal,selectedFiles)]);
  setLastAircraftId(modal.aircraftId||lastAircraftId);
  // reset form keeping aircraft + type default
  clearSelectedFile();
  setModal(suggest({mode:'add',...EMPTY_FORM,aircraftId:modal.aircraftId,expiryAuto:false},{certificateType:(view?.types||[]).find((t:any)=>t.active!==false)?.id||EMPTY_FORM.certificateType}));
 }
 async function save(e:any){const lang=currentLang();
  e.preventDefault();setError('');
  const currentEmpty=!modal.issueDate&&!modal.expiryDate&&!modal.effectiveDate&&!String(modal.validityMonths||'').trim()&&!String(modal.placeOfIssue||'').trim()&&!String(modal.regulationReference||'').trim()&&!selectedFiles.length&&!String(modal.certificateNumber||'').trim()&&!String(modal.notes||'').trim();
  // Build the list of entries to submit: pending ones plus the current form if filled.
  const toSubmit:any[]=[...pendingEntries];
  if(!currentEmpty){
   const err=validateEntry(modal,lang);if(err){setError(err);return}
   toSubmit.push(entryFromModal(modal,selectedFiles));
  }
  if(!toSubmit.length){setError(tr(lang,"أكمل حقول شهادة واحدة على الأقل"));return}
  setBusy(true);
  try{
   for(const entry of toSubmit)await submitEntry(entry,lang);
   setLastAircraftId(modal.aircraftId||pendingEntries[0]?.aircraftId||lastAircraftId);
   setPendingEntries([]);setModal(null);clearSelectedFile();await load();await onChanged();
   showToast(toSubmit.length>1?tr(lang,"تم حفظ الشهادات")+' ('+toSubmit.length+')': (modal?.mode==='renew'?tr(lang,"p39edb1bd","تم تجديد الشهادة"):modal?.mode==='edit'?tr(lang,"p906d864b","تم حفظ تعديلات الشهادة"):tr(lang,"p5bdd608b","تم حفظ الشهادة")));
  }catch(e:any){setError(e.message)}finally{setBusy(false)}
 }
 async function remove(cert:any){const lang=currentLang();
  const aircraft=view.aircraft.find((p:any)=>p.id===cert.aircraftId);
  if(!confirm(tr(lang,"p0fba5650","حذف شهادة \"{a}\" للطائرة {b}؟ سيُحذف الملف المرفق أيضًا ولا يمكن التراجع.",{a:String(tr(lang, view.types.find((t:any)=>t.id===cert.certificateType)?.label||cert.certificateType)),b:String(aircraft?.name||cert.aircraftId)})))return;
  setBusy(true);
  try{
   const r=await apiFetch('/api/aircraft-certificates',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:cert.id})}),j:any=await r.json();
   if(!r.ok)throw Error(j.error);
   await load();await onChanged();showToast(tr(lang,"p2696f5d7","تم حذف الشهادة"),2000);
  }catch(e:any){showToast(e.message,4000)}finally{setBusy(false)}
 }
 const summary=view?certSummary(view.certificates,today):null;
 const rows=useMemo(()=>view?filterCerts(view.certificates,view.aircraft,view.types,filters,today):[],[view,filters,today]);
 const filteredCount=view?rows.length:0;
 const expiryDays=modal&&modal.expiryDate?certDaysRemaining(modal.expiryDate,today):null;
 const expiryHint=expiryDays!==null?certDaysPhrase(expiryDays):'';
 const typeItem=modal&&view?(view.types||[]).find((t:any)=>t.id===modal.certificateType):null;
 const expiryRequired=!!modal&&!!view&&(view.expiryRequiredTypes||EXPIRY_REQUIRED_FALLBACK).includes(modal.certificateType);
 const typeHint=modal&&view?((view.expiryRequiredTypes||EXPIRY_REQUIRED_FALLBACK).includes(modal.certificateType)?RENEWABLE_HINT(lang):certTypeHints(lang)[modal.certificateType]||(typeItem&&!typeItem.builtin?CUSTOM_TYPE_OPTIONAL_HINT(lang):'')):'';
 const dupWarning=modal&&modal.mode==='add'?certDuplicateWarning(view.certificates,modal.aircraftId,modal.certificateType):'';
 // قائمة جهات الإصدار للنموذج: النشطات دائمًا، وتُضاف قيمة السجل المحفوظة النصية
 // (سجلات قديمة بنص حر) عند التعديل/التجديد حتى تبقى معروضة وتُقبل كما هي عند الحفظ.
 const activeAuthorities=(view?.authorities||[]).filter((a:any)=>a.active!==false);
 // عند التعديل/التجديد تبقى قيمة السجل الحالية معروضة حتى لو كانت جهة مُدارة عُطّلت
 // لاحقًا من الإعدادات أو نصًا حرًا من سجل قديم — والخادم يقبلها ما دامت لم تتغير.
 const currentAuthorityItem=modal&&modal.mode!=='add'&&modal.issuingAuthority&&!activeAuthorities.some((a:any)=>a.id===modal.issuingAuthority)?(view?.authorities||[]).find((a:any)=>a.id===modal.issuingAuthority)||null:null;
 const legacyAuthority=modal&&modal.mode!=='add'&&modal.issuingAuthority&&!currentAuthorityItem?{id:modal.issuingAuthority,label:modal.issuingAuthority,active:true}:null;
 const authorityOptions=currentAuthorityItem?[currentAuthorityItem,...activeAuthorities]:legacyAuthority?[legacyAuthority,...activeAuthorities]:activeAuthorities;
 const activePlaces=(view?.placesOfIssue||[]).filter((p:any)=>p.active!==false);
 const currentPlaceItem=modal&&modal.mode!=='add'&&modal.placeOfIssue&&!activePlaces.some((p:any)=>p.id===modal.placeOfIssue)?(view?.placesOfIssue||[]).find((p:any)=>p.id===modal.placeOfIssue)||null:null;
 const legacyPlace=modal&&modal.mode!=='add'&&modal.placeOfIssue&&!currentPlaceItem&&!activePlaces.some((p:any)=>p.id===modal.placeOfIssue)?{id:modal.placeOfIssue,label:modal.placeOfIssue,active:true}:null;
 const placeOptions=currentPlaceItem?[currentPlaceItem,...activePlaces]:legacyPlace?[legacyPlace,...activePlaces]:activePlaces;
 const issueDateInvalid=modal&&modal.issueDate?certificateIssueDateError(modal.issueDate):'';
 const expiryDateInvalid=modal&&modal.expiryDate?certificateExpiryDateError(modal.expiryDate):'';
 const effectiveDateInvalid=modal&&modal.effectiveDate?certificateEffectiveDateError(modal.effectiveDate):'';
 const validityMonthsError=modal&&String(modal.validityMonths||'').trim()?certificateValidityMonthsError(modal.validityMonths):'';
 const dateOrderError=modal&&modal.issueDate&&modal.expiryDate&&!expiryDateInvalid&&modal.expiryDate<modal.issueDate?tr(lang,"p3e477de1","تاريخ الانتهاء يجب أن يكون في تاريخ الإصدار أو بعده"):'';
 const effectiveOrderError=modal&&modal.issueDate&&modal.effectiveDate&&!effectiveDateInvalid&&modal.effectiveDate<modal.issueDate?tr(lang,"تاريخ السريان قبل الإصدار"):'';
 const uploadFieldsIncomplete=requiredFieldsIncomplete(modal,view,lang);
 const missingUploadFields=uploadFieldsIncomplete?missingRequiredFields(modal,view,lang):[];
 const uploadLocked=busy||uploadFieldsIncomplete;
 const prevPhrase=modal&&modal.mode==='renew'&&modal.previousExpiry?certDaysPhrase(certDaysRemaining(modal.previousExpiry,today)):'';
 const reviewLabel=(state:string)=>tr(lang,'cert.review.'+state,state==='draft'?'مسودة':state==='submitted'?'بانتظار الاعتماد':state==='rejected'?'مرفوض':'معتمد');
 const reviewClass=(state:string)=>state==='approved'?'ok':state==='rejected'?'overdue':state==='submitted'?'soon':'unknown';
 const formStatus=certFormStatus(expiryDays);
 const FormStatusIcon=formStatus?statusIcons[formStatus.id]:null;
 return <div className="panel"><div className="sectionhead"><div><h2>{tr(lang,"pdd8d9694","شهادات الطائرة")}</h2><p>{tr(lang,"p06f69ee5","تتبّع شهادات الصلاحية والتسجيل والتأمين وتواريخ انتهائها مع تنبيهات الاستحقاق. أرفق ملفًا واحدًا أو أكثر لكل شهادة (PDF/JPG/PNG، حد أقصى 10 ميجابايت للملف).")}</p></div>{can&&view&&<button type="button" className="primary" onClick={openAdd} aria-label={tr(lang,"pf5c825ef","إضافة شهادة طائرة")}><Plus size={16}/> {tr(lang,"pd3d9ddbf","إضافة شهادة")}</button>}</div>
 {error&&!modal&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!view?<p role="status">{tr(lang,"pd6eff703","جارٍ التحميل…")}</p>:<>
  {summary&&!!summary.total&&<div className="stats cert-summary" aria-label={tr(lang,"p2dd1b43c","ملخص حالة الشهادات")}>
   <button type="button" className="stat" aria-pressed={!filters.status} onClick={()=>setFilters({...filters,status:''})}><div>{tr(lang,"p11fdef2d","الكل")}<span className="statdot"/></div><strong>{summary.total}</strong><small>{tr(lang,"p28a52009","إجمالي الشهادات")}</small></button>
   <button type="button" className="stat" aria-pressed={filters.status==='valid'} onClick={()=>setFilters({...filters,status:filters.status==='valid'?'':'valid'})}><div>{tr(lang,"peaa256fc","سارية")}<span className="statdot green"/></div><strong>{summary.valid}</strong><small>{tr(lang,"p416b8cb0","أكثر من 30 يومًا")}</small></button>
   <button type="button" className="stat" aria-pressed={filters.status==='expiring_soon'} onClick={()=>setFilters({...filters,status:filters.status==='expiring_soon'?'':'expiring_soon'})}><div>{tr(lang,"p9d59aa94","قريب الانتهاء")}<span className="statdot amber"/></div><strong>{summary.expiring_soon}</strong><small>{tr(lang,"p7cc66517","خلال 30 يومًا")}</small></button>
   <button type="button" className="stat" aria-pressed={filters.status==='expired'} onClick={()=>setFilters({...filters,status:filters.status==='expired'?'':'expired'})}><div>{tr(lang,"p17a45aa7","منتهية")}<span className="statdot red"/></div><strong>{summary.expired}</strong><small>{tr(lang,"pdef42636","تتطلب تجديدًا فوريًا")}</small></button>
   <button type="button" className="stat" aria-pressed={filters.status==='no_expiry'} onClick={()=>setFilters({...filters,status:filters.status==='no_expiry'?'':'no_expiry'})}><div>{tr(lang,"p6c0341fb","بدون انتهاء")}<span className="statdot blue"/></div><strong>{summary.no_expiry}</strong><small>{tr(lang,"pea6de409","أكمل تاريخ الانتهاء")}</small></button>
  </div>}
  {!!view.certificates.length&&<div className="toolbar" aria-label={tr(lang,"pf670f16d","تصفية الشهادات")}>
   <input aria-label={tr(lang,"p1f367ff3","بحث في الشهادات")} placeholder={tr(lang,"p0e1cb1a4","بحث برقم الشهادة أو الطائرة أو جهة الإصدار…")} value={filters.query} onChange={e=>setFilters({...filters,query:e.target.value})}/>
   <select aria-label={tr(lang,"p94c91abc","تصفية نوع الشهادة")} value={filters.type} onChange={e=>setFilters({...filters,type:e.target.value})}><option value="">{tr(lang,"pd7dbbe51","كل الأنواع")}</option>{view.types.map((t:any)=><option key={t.id} value={t.id}>{tr(lang,t.label)}</option>)}</select>
   <select aria-label={tr(lang,"pf049b6b8","تصفية حالة الشهادة")} value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}>
    <option value="">{tr(lang,"p8029f660","كل الحالات")}</option><option value="valid">{tr(lang,"peaa256fc","سارية")}</option><option value="expiring_soon">{tr(lang,"p9d59aa94","قريب الانتهاء")}</option><option value="expired">{tr(lang,"p17a45aa7","منتهية")}</option><option value="no_expiry">{tr(lang,"p6f8f03ec","بدون تاريخ انتهاء")}</option>
   </select>
   <select aria-label={tr(lang,"p06c8d2c9","ترتيب الشهادات")} value={filters.sort} onChange={e=>setFilters({...filters,sort:e.target.value})}><option value="expiry">{tr(lang,"p75e47e4c","الأقرب انتهاءً أولًا")}</option><option value="aircraft">{tr(lang,"p2e504905","حسب الطائرة")}</option><option value="type">{tr(lang,"pf2b2c72b","حسب النوع")}</option></select>
  </div>}
  {!view.certificates.length?<div className="empty"><FileText size={36}/><h3>{tr(lang,"p69d357f6","لا توجد شهادات بعد")}</h3><p>{tr(lang,"pb725b0a4","أضف أول شهادة طائرة لبدء التتبّع وتنبيهات الانتهاء.")}</p>{can&&<button type="button" className="secondary" onClick={openAdd}><Plus size={14}/> {tr(lang,"pd3d9ddbf","إضافة شهادة")}</button>}</div>:
  !filteredCount?<div className="empty"><FileText size={30}/><h3>{tr(lang,"p2d6c0412","لا نتائج مطابقة")}</h3><p>{tr(lang,"p2c0dfb57","لا توجد شهادات تطابق عوامل التصفية الحالية؛ عدّل البحث أو الفلاتر.")}</p></div>:
  <div className="tablewrap"><table aria-label={tr(lang,"p913a731e","جدول شهادات الطائرات")}><thead><tr><th>{tr(lang,"p03362615","النوع")}</th><th>{tr(lang,"p3a4ffd08","الرقم")}</th><th>{tr(lang,"pf9cfac51","الإصدار")}</th><th>{tr(lang,"p653f67ab","الانتهاء")}</th><th>{tr(lang,"p04e4b462","الحالة والمتبقي")}</th><th>{tr(lang,"p1529edde","الملف")}</th><th>{tr(lang,'cert.review.col','الاعتماد')}</th><th></th></tr></thead>
  <tbody>{(() => {
  const __groups:any[]=[];
  const __map=new Map();
  for(const __c of rows){ if(!__map.has(__c.aircraftId)){__map.set(__c.aircraftId,[]);__groups.push(__c.aircraftId)} __map.get(__c.aircraftId).push(__c) }
  return __groups.map((aid:string)=>{
    const __aircraft=view.aircraft.find((pp:any)=>pp.id===aid);
    const __items=__map.get(aid);
    return (
      <Fragment key={'g-'+aid}>
        <tr className="cert-group-header">
          <td colSpan={8} style={{background:COLORS.surfaceHeader,fontWeight:600,padding:'6px 10px'}}>
            {__aircraft?.name||aid}{__aircraft?.model?' · '+__aircraft.model:''} <small style={{color:COLORS.muted,fontWeight:400}}>({__items.length})</small>
          </td>
        </tr>
        {__items.map((cert:any)=>{
   const Icon=statusIcons[cert.status];
   const aircraft=view.aircraft.find((p:any)=>p.id===cert.aircraftId);
   const typeLabel=tr(lang, view.types.find((t:any)=>t.id===cert.certificateType)?.label||cert.certificateType);
   const days=certDaysRemaining(cert.expiryDate||'',today);
   return <tr key={cert.id}>
   <td>{typeLabel}</td><td className="mono">{cert.certificateNumber||'—'}</td><td className="mono">{cert.issueDate||'—'}</td><td className="mono">{cert.expiryDate||'—'}</td>
   <td style={{textAlign:'center'}}><div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:4}}><span className={`badge ${days===null?'closed':(certStatusClass[cert.status]||'ok')}`}>{days!==null&&Icon&&<Icon size={12} style={{verticalAlign:'-2px',marginInlineEnd:4}}/>}{days===null?tr(lang,"p5cb1b29d","بلا تاريخ انتهاء"):cert.status==="valid"?tr(lang,"p939bb494","ساري"):cert.status==="expiring_soon"?tr(lang,"p9d59aa94","قريب الانتهاء"):cert.status==="expired"?tr(lang,"pa6ed2a71","منتهي"):cert.statusLabel}</span>{days!==null&&<small style={{display:'block',color:days<0?COLORS.danger:days<=30?COLORS.warning:COLORS.muted}}>{certDaysPhrase(days)}</small>}{days===null&&<small style={{display:'block',color:COLORS.muted}}>{tr(lang,"p981d3836","أكمل تاريخ الانتهاء لتشغيل تنبيهات الاستحقاق")}</small>}</div></td>
   <td>{(()=>{const fl=certFileList(cert);return fl.length?<span style={{display:'inline-flex',flexDirection:'column',alignItems:'flex-start',gap:4}}>{fl.map((f:any,i:number)=><Fragment key={f.versionId||i}><a style={{display:'inline-flex',alignItems:'center',gap:4,maxWidth:190}} href={'/api/documents?version='+encodeURIComponent(f.versionId)+'&disp=inline'} target="_blank" rel="noreferrer" title={f.name} aria-label={tr(lang,"p86a4bdd2","عرض ملف {a} للطائرة {b}",{a:String(f.name||typeLabel),b:String(aircraft?.name||cert.aircraftId)})}><Eye size={14} style={{flexShrink:0}}/><span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{f.name||tr(lang,"p3c77984f","عرض")}</span></a><button type="button" className="secondary" style={{padding:"2px 8px",fontSize:11,display:"inline-flex",alignItems:"center",gap:4}} onClick={()=>window.open("/api/documents?version="+encodeURIComponent(f.versionId)+"&disp=inline","_blank")} title={tr(lang,"p86a4bdd2","عرض ملف {a} للطائرة {b}",{a:String(f.name||typeLabel),b:String(aircraft?.name||cert.aircraftId)})} aria-label={tr(lang,"p86a4bdd2","عرض ملف {a} للطائرة {b}",{a:String(f.name||typeLabel),b:String(aircraft?.name||cert.aircraftId)})}><ExternalLink size={13}/>{tr(lang,"p3c77984f","عرض")}</button></Fragment>)}</span>:<span className="hint">—</span>})()}</td>
   <td style={{textAlign:'center'}}><div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:4}}><span className={'badge '+reviewClass(String(cert.reviewState||'approved'))} title={cert.rejectionReason||''}>{reviewLabel(String(cert.reviewState||'approved'))}</span>{cert.supersededBy&&<span className="badge closed" title={cert.supersededAt||''}>{tr(lang,'cert.review.superseded','مستبدلة بشهادة أحدث')}</span>}{cert.renewalPending&&<small style={{color:COLORS.muted}}>{tr(lang,'cert.renewPending','تجديد بانتظار الاعتماد')}</small>}{String(cert.reviewState||'approved')==='rejected'&&cert.rejectionReason&&<small style={{color:COLORS.danger}}>{cert.rejectionReason}</small>}</div></td>
   <td>{(can||canApprove||(Array.isArray(cert.renewalHistory)&&cert.renewalHistory.length>1))&&<span style={{display:'inline-flex',gap:6,flexWrap:'wrap',alignItems:'center'}}>
    {Array.isArray(cert.renewalHistory)&&cert.renewalHistory.length>1&&<button type="button" className="secondary" style={{padding:'2px 8px',fontSize:11}} disabled={busy} onClick={()=>setHistoryCert(cert)}>{tr(lang,'cert.history.button','سجل التجديد')}</button>}
    {can&&['draft','rejected'].includes(String(cert.reviewState||'approved'))&&<button type="button" className="secondary" disabled={busy} onClick={()=>workflow(cert,'submit')}>{tr(lang,'cert.submitForApproval','إرسال للاعتماد')}</button>}
    {canApprove&&String(cert.reviewState||'approved')==='submitted'&&<><button type="button" className="secondary" disabled={busy} onClick={()=>workflow(cert,'approve')}>{tr(lang,'cert.approve','اعتماد')}</button><button type="button" className="secondary" disabled={busy} onClick={()=>workflow(cert,'reject')}>{tr(lang,'cert.reject','رفض')}</button></>}
    {can&&String(cert.reviewState||'approved')==='approved'&&!cert.supersededBy&&!cert.renewalPending&&<button type="button" className="iconbutton" disabled={busy} onClick={()=>openRenew(cert)} title={tr(lang,"pef576967","تجديد الشهادة — تاريخ إصدار اليوم ورفع الوثيقة الجديدة")} aria-label={tr(lang,"p524a1391","تجديد شهادة {a} للطائرة {b}",{a:String(typeLabel),b:String(aircraft?.name||cert.aircraftId)})}><RefreshCw size={14}/></button>}
    {can&&<button type="button" className="iconbutton" disabled={busy} onClick={()=>openEdit(cert)} title={tr(lang,"pc21fb73a","تعديل بيانات الشهادة")} aria-label={tr(lang,"pa93f8360","تعديل شهادة {a} للطائرة {b}",{a:String(typeLabel),b:String(aircraft?.name||cert.aircraftId)})}><Pencil size={14}/></button>}
    {can&&<button type="button" className="iconbutton" disabled={busy} onClick={()=>remove(cert)} title={tr(lang,"p05e376f2","حذف الشهادة")} aria-label={tr(lang,"pc6c01e3d","حذف شهادة {a} للطائرة {b}",{a:String(typeLabel),b:String(aircraft?.name||cert.aircraftId)})}><Trash2 size={14}/></button>}
   </span>}</td>
  </tr>})}
      </Fragment>
    );
  });
})()}</tbody></table></div>}
 </>}
 {modal&&<div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget)closeModal()}}><section className="modal certmodal" role="dialog" aria-modal="true" aria-label={modal.mode==='renew'?tr(lang,"p52121d51","تجديد شهادة طائرة"):modal.mode==='edit'?tr(lang,"p83527a92","تعديل شهادة طائرة"):tr(lang,"p4d039bed","شهادة طائرة جديدة")}><div className="sectionhead"><div><h2>{modal.mode==='renew'?tr(lang,"p5936840f","تجديد الشهادة"):modal.mode==='edit'?tr(lang,"p3c5bbb33","تعديل / تجديد الشهادة"):tr(lang,"p4d039bed","شهادة طائرة جديدة")}</h2><p>{modal.mode==='renew'?tr(lang,'cert.renew.description','ينشئ سجل شهادة جديدًا مرتبطًا بالشهادة السابقة ويُرسله للاعتماد؛ تبقى الشهادة السابقة وسجل التجديد محفوظين.'):modal.mode==='edit'?tr(lang,"p2088c115","حدّث بيانات الشهادة أو جدّدها؛ حفظ البيانات دون اختيار ملف جديد يُبقي الملف الحالي كما هو."):tr(lang,"paddmulticert","سجّل بيانات الشهادة وأرفق نسختها الموثقة؛ يمكنك إضافة أكثر من شهادة لنفس الطائرة والنوع. الوثائق القابلة للتجديد (التسجيل / التأمين / الرخصة) تتطلب تاريخ انتهاء وينبّهك النظام قبل 30 يومًا من انتهائها.")}</p></div><button type="button" className="iconbutton" aria-label={tr(lang,"p5bf826c5","إغلاق")} onClick={closeModal}><X/></button></div>
 <form onSubmit={save}><fieldset disabled={busy}>
 <div className="formgrid"><div className="cert-section-heading">{tr(lang,"p97933e02","الطائرة ونوع الشهادة")}</div>
  <label>{tr(lang,"p6acdcfc7","الطائرة *")}<select required autoFocus value={modal.aircraftId} onChange={e=>setModal({...modal,aircraftId:e.target.value})} disabled={modal.mode!=='add'} aria-label={tr(lang,"pbd1c8c01","الطائرة")}><option value="">{tr(lang,"p8f90a9f0","اختر الطائرة")}</option>{view.aircraft.map((p:any)=><option key={p.id} value={p.id}>{p.name}{p.model?' · '+p.model:''}</option>)}</select>{modal.mode!=='add'&&<small style={{display:'block',color:COLORS.muted}}>{tr(lang,"p09b8d904","الطائرة والنوع ثابتان عند التعديل والتجديد؛ لتغييرهما احذف الشهادة وأضفها من جديد.")}</small>}</label>
  <label>{tr(lang,"p18d69bcc","النوع *")}<select value={modal.certificateType} onChange={e=>{if(modal.mode!=='add'){setModal(suggest(modal,{certificateType:e.target.value}));return}clearSelectedFile();setModal(suggest({mode:'add',...EMPTY_FORM,aircraftId:modal.aircraftId,certificateType:e.target.value,expiryAuto:false},{}))}} disabled={modal.mode!=='add'} aria-label={tr(lang,"p0d9db458","نوع الشهادة")}>{view.types.filter((t:any)=>t.active!==false||(modal.mode!=='add'&&t.id===modal.certificateType)).map((x:any)=><option key={x.id} value={x.id}>{tr(lang,x.label)}{x.active===false?tr(lang,"p9bdd9e0d"," — معطل"):''}</option>)}</select></label>
 </div>
 {dupWarning&&<p role="status" style={{margin:'4px 25px 0',padding:'11px 14px',borderRadius:7,background:COLORS.warningSurface,border:`1px solid ${COLORS.warningBorder}`,color:COLORS.warningText,fontSize:11,lineHeight:1.8}}>{dupWarning}</p>}
 <div className="formgrid"><div className="cert-section-heading">{tr(lang,"p1aef4ea0","بيانات الشهادة")}</div><label>{tr(lang,"p60b82054","رقم الشهادة")}<input value={modal.certificateNumber} onChange={e=>setModal({...modal,certificateNumber:e.target.value})} maxLength={100} aria-label={tr(lang,"p60b82054","رقم الشهادة")} placeholder={tr(lang,"p679bc396","مثال: CofA JY-2026-0041")}/></label><label>{tr(lang,"p33ae67fc","جهة الإصدار")}<select value={modal.issuingAuthority} onChange={e=>setModal({...modal,issuingAuthority:e.target.value})} aria-label={tr(lang,"p33ae67fc","جهة الإصدار")}><option value="">{tr(lang,"p5d4b855b","— اختر جهة الإصدار —")}</option>{authorityOptions.map((a:any)=><option key={a.id} value={a.id}>{tr(lang,a.label)}{a.active===false?tr(lang,"pb5d54706"," — معطّلة"):''}</option>)}</select>{legacyAuthority&&<small style={{display:'block',color:COLORS.muted}}>{tr(lang,"p660a1bc7","قيمة محفوظة من سجل قديم — تبقى كما هي حتى تغييرها، والقائمة المُدارة تُطبق على السجلات الجديدة.")}</small>}</label><label><span>{tr(lang,"pcertplace","مكان الإصدار")}<span className="required-mark" aria-hidden="true"> *</span></span><select required aria-required="true" value={modal.placeOfIssue} onChange={e=>setModal({...modal,placeOfIssue:e.target.value})} aria-label={tr(lang,"pcertplace","مكان الإصدار")}><option value="">{tr(lang,"pcertplaceselect","— اختر مكان الإصدار —")}</option>{placeOptions.map((p:any)=><option key={p.id} value={p.id}>{tr(lang,p.label)}{p.active===false?tr(lang,"pb5d54706"," — معطّلة"):''}</option>)}</select>{legacyPlace&&<small style={{display:'block',color:COLORS.muted}}>{tr(lang,"p660a1bc7","قيمة محفوظة من سجل قديم — تبقى كما هي حتى تغييرها، والقائمة المُدارة تُطبق على السجلات الجديدة.")}</small>}</label><label><span>{tr(lang,"pcertregref","المرجع التنظيمي")}<span className="required-mark" aria-hidden="true"> *</span></span><input required aria-required="true" value={modal.regulationReference} onChange={e=>setModal({...modal,regulationReference:e.target.value})} maxLength={100} aria-label={tr(lang,"pcertregref","المرجع التنظيمي")} placeholder={tr(lang,"pcertregrefph","مثال: EASA Part-21 / 14 CFR")}/></label></div>
 <div className="formgrid"><div className="cert-section-heading">{tr(lang,"p0f981a9e","التواريخ والصلاحية")}</div><label><span>{tr(lang,"p6dd03402","تاريخ الإصدار")}<span className="required-mark" aria-hidden="true"> *</span></span><input type="date" required aria-required="true" min="1900-01-01" max="2100-12-31" value={modal.issueDate} onChange={e=>setModal(suggest(modal,{issueDate:e.target.value}))} aria-label={tr(lang,"p6dd03402","تاريخ الإصدار")}/>{issueDateInvalid&&<small className="cert-inline-error" role="alert">{tr(lang,issueDateInvalid)}</small>}</label>
  <label><span>{tr(lang,"pcertvalidity","مدة الصلاحية (أشهر)")}<span className="required-mark" aria-hidden="true"> *</span></span><input type="number" required aria-required="true" min={1} max={120} step={1} value={modal.validityMonths} onChange={e=>setModal({...modal,validityMonths:e.target.value})} aria-label={tr(lang,"pcertvalidity","مدة الصلاحية (أشهر)")} placeholder="12"/>{validityMonthsError&&<small className="cert-inline-error" role="alert">{tr(lang,validityMonthsError)}</small>}</label>
  <label><span>{tr(lang,"p4ea6e4d5","تاريخ الانتهاء")}{expiryRequired&&<span className="required-mark" aria-hidden="true"> *</span>}</span><input type="date" required={expiryRequired} aria-required={expiryRequired?"true":undefined} min={modal.issueDate||"1900-01-01"} max="2100-12-31" value={modal.expiryDate} onChange={e=>setModal({...modal,expiryDate:e.target.value,expiryAuto:false})} aria-label={tr(lang,"p4ea6e4d5","تاريخ الانتهاء")}/>{expiryDateInvalid&&<small className="cert-inline-error" role="alert">{tr(lang,expiryDateInvalid)}</small>}{formStatus&&<span className={`badge ${formStatus.cls}`} style={{alignSelf:'flex-start',marginTop:2}}>{FormStatusIcon&&<FormStatusIcon size={12} style={{verticalAlign:'-2px',marginInlineEnd:4}}/>}{formStatus.label}</span>}{dateOrderError&&<small className="cert-inline-error" role="alert">{dateOrderError}</small>}{modal.expiryAuto===true&&<small style={{display:'block',marginTop:4,color:COLORS.brandText}}>{tr(lang,"p5386793a","مقترح تلقائيًا من المدة الافتراضية لهذا النوع — عدّله بحرية")}</small>}{expiryHint&&<small style={{display:'block',marginTop:4,color:expiryDays!==null&&expiryDays<0?COLORS.danger:COLORS.muted}}>{expiryHint}</small>}{typeHint&&<small style={{display:'block',marginTop:4,color:COLORS.hint}}>{typeHint}</small>}{modal.mode==='renew'&&modal.previousExpiry&&<small style={{display:'block',marginTop:4,color:COLORS.muted}}>{tr(lang,"p645b9082","الانتهاء السابق: {a}{b}",{a:modal.previousExpiry,b:prevPhrase?' — '+prevPhrase:''})}</small>}</label>
  <label><span>{tr(lang,"pcerteffective","تاريخ السريان")}<span className="required-mark" aria-hidden="true"> *</span></span><input type="date" required aria-required="true" min="1900-01-01" max="2100-12-31" value={modal.effectiveDate} onChange={e=>setModal({...modal,effectiveDate:e.target.value})} aria-label={tr(lang,"pcerteffective","تاريخ السريان")}/>{effectiveDateInvalid&&<small className="cert-inline-error" role="alert">{tr(lang,effectiveDateInvalid)}</small>}{effectiveOrderError&&<small className="cert-inline-error" role="alert">{effectiveOrderError}</small>}</label></div>
 <div className="formgrid"><div className="cert-section-heading">{tr(lang,"p51a9d313","المرفق والملاحظات")}</div><label className="cert-notes">{tr(lang,"p48065634","ملاحظات")}<textarea value={modal.notes} onChange={e=>setModal({...modal,notes:e.target.value})} maxLength={2000} placeholder={tr(lang,"p70aab3f0","ملاحظات إضافية حول الشهادة (اختياري)")} aria-label={tr(lang,"p48065634","ملاحظات")}/></label></div>
 {modal.mode!=='add'&&(()=>{const cf=Array.isArray(modal.currentFiles)&&modal.currentFiles.length?modal.currentFiles:(modal.currentFile?[modal.currentFile]:[]);return cf.length?<div style={{padding:'12px 25px',borderTop:`1px solid ${COLORS.divider}`,fontSize:11,color:COLORS.body}}><div style={{display:'flex',alignItems:'center',gap:8,fontWeight:600,marginBottom:6}}><FileText size={14}/> {cf.length>1?tr(lang,"pcurfiles","الملفات الحالية ({a}):",{a:String(cf.length)}):tr(lang,"p13b8fa9b","الملف الحالي:")}</div>{cf.map((f:any,i:number)=><div key={f.versionId||i} style={{display:'flex',alignItems:'center',gap:10,padding:'3px 0'}}><a href={'/api/documents?version='+encodeURIComponent(f.versionId)+'&disp=inline'} target="_blank" rel="noreferrer">{f.name}</a><button type="button" className="secondary" style={{padding:"2px 8px",fontSize:11,display:"inline-flex",alignItems:"center",gap:4}} onClick={()=>window.open('/api/documents?version='+encodeURIComponent(f.versionId)+'&disp=inline','_blank')} title={tr(lang,"p86a4bdd2","عرض ملف {a}",{a:String(f.name)})}><ExternalLink size={13}/>{tr(lang,"p3c77984f","عرض")}</button><span className="hint" style={{margin:0}}>{Math.round(Number(f.size||0)/1024)} KB</span></div>)}</div>:null})()}
 <label className={(dragOver?'cert-file-upload dragover':'cert-file-upload')+(uploadLocked?' locked':'')} onDragOver={e=>{e.preventDefault();if(!uploadLocked)setDragOver(true)}} onDragLeave={()=>setDragOver(false)} onDrop={e=>{e.preventDefault();setDragOver(false);const fs=Array.from(e.dataTransfer.files||[]);if(fs.length)acceptFiles(fs)}}><input ref={fileInputRef} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={onFileChange} disabled={uploadLocked} aria-disabled={uploadLocked} aria-label={tr(lang,"p4583caeb","ملف الشهادة")}/>
  <span className="cert-file-upload-label"><Upload size={16}/> {selectedFiles.length?(modal.mode==='add'?(selectedFiles.length>1?tr(lang,"pmultisel","الملفات المختارة ({a}):",{a:String(selectedFiles.length)}):tr(lang,"pac108b63","الملف المختار: ")):(selectedFiles.length>1?tr(lang,"pmultiselreplace","استبدال الملفات الحالية بـ ({a}):",{a:String(selectedFiles.length)}):tr(lang,"p5a41f0fb","استبدال الملف الحالي بـ: ")))+(selectedFiles.length===1?selectedFiles[0].name:tr(lang,"paddmore","يمكنك اختيار ملفات أخرى لإضافتها")):(modal.mode==='renew'?tr(lang,'cert.renew.files','اختر ملفات الوثيقة المجددة (اختياري)'):modal.mode==='edit'?tr(lang,"p2f529178","اختر ملفًا أو أكثر لاستبدال الملفات الحالية (اختياري)"):tr(lang,"p296ee21c","اختر ملفًا أو أكثر (PDF/JPG/PNG، حد أقصى 10 ميجابايت)"))}</span>
  <small className="hint" style={{marginTop:6}}>{tr(lang,"pe0f0619c","أو اسحب ملفًا أو أكثر وأفلته هنا")}</small>
  {uploadFieldsIncomplete&&<small className="hint" role="status" style={{marginTop:4,display:'block',color:COLORS.hint}}>{tr(lang,"أكمل جميع الحقول الإلزامية بشكل صحيح أولًا لرفع الملف")}{missingUploadFields.length?': '+missingUploadFields.join('، '):''}</small>}
 </label>
 {selectedFiles.length>0&&<div style={{margin:'8px 25px 0',display:'flex',flexDirection:'column',gap:4}}>{selectedFiles.map((f:File,i:number)=><div key={f.name+'-'+f.size+'-'+i} style={{display:'flex',alignItems:'center',gap:8,fontSize:11,color:COLORS.body}}><FileText size={13} style={{flexShrink:0}}/><span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:340}} title={f.name}>{f.name}</span><small className="hint" style={{margin:0,flexShrink:0}}>{(f.size/1024).toFixed(1)} KB — {f.type}</small><button type="button" className="iconbutton" aria-label={tr(lang,"premfile","إزالة الملف {a}",{a:f.name})} onClick={()=>removeSelectedFile(i)}><X size={12}/></button></div>)}<button type="button" className="secondary" style={{alignSelf:'flex-start'}} aria-label={tr(lang,"p208fded7","إلغاء اختيار الملف")} onClick={clearSelectedFile}>{tr(lang,"p208fded7","إلغاء اختيار الملف")}</button></div>}
 </fieldset>{modal.mode==='add'&&pendingEntries.length>0&&<div style={{margin:'0 25px 12px',padding:'10px 12px',border:`1px solid ${COLORS.divider}`,borderRadius:8,background:COLORS.surfaceSubtle}}><div style={{fontSize:11,fontWeight:600,marginBottom:6,color:COLORS.body}}>{tr(lang,"pmultiqueue","الشهادات المضافة إلى قائمة الحفظ ({a}):",{a:String(pendingEntries.length)})}</div>{pendingEntries.map((pe:any,i:number)=><div key={i} style={{display:'flex',alignItems:'center',gap:8,padding:'4px 0',fontSize:11,color:COLORS.body}}><FileText size={13} style={{flexShrink:0}}/><span style={{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{view?.types?.find((t:any)=>t.id===pe.certificateType)?.label||pe.certificateType}{pe.certificateNumber?' · '+pe.certificateNumber:''}{pe.files&&pe.files.length?' · '+pe.files.length+' ملف':''}</span><button type="button" className="iconbutton" aria-label={tr(lang,"premoveentry","إزالة")} onClick={()=>setPendingEntries(prev=>prev.filter((_,idx)=>idx!==i))}><X size={12}/></button></div>)}</div>}{error&&<p className="error" role="alert" style={{margin:'0 25px 20px'}}>{error}</p>}<div className="modalfoot">{modal.mode==='add'&&<button type="button" className="secondary" disabled={busy||requiredFieldsIncomplete(modal,view,lang)} onClick={addToList}>{tr(lang,"paddtolist","إضافة إلى القائمة")}</button>}<button type="submit" className="primary" disabled={busy}>{busy?tr(lang,"p97f917e1","جارٍ الحفظ…"):modal.mode==='renew'?tr(lang,"p1d3bb298","حفظ التجديد"):modal.mode==='edit'?tr(lang,"p41097c7f","حفظ التعديلات"):tr(lang,"p18ae0760","حفظ الشهادة")}{modal.mode==='add'&&pendingEntries.length>0?` (${pendingEntries.length+(requiredFieldsIncomplete(modal,view,lang)?0:1)})`:''}</button><button type="button" className="secondary" onClick={closeModal}>{tr(lang,"pe776b020","إلغاء")}</button></div></form></section></div>}
 {historyCert&&<div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget)setHistoryCert(null)}}><section className="modal" role="dialog" aria-modal="true" aria-label={tr(lang,'cert.history.title','سجل التجديد')}><div className="sectionhead"><div><h2>{tr(lang,'cert.history.title','سجل التجديد')}</h2><p>{tr(lang, view.types.find((t:any)=>t.id===historyCert.certificateType)?.label||historyCert.certificateType)} · {view.aircraft.find((p:any)=>p.id===historyCert.aircraftId)?.name||historyCert.aircraftId}</p></div><button type="button" className="iconbutton" aria-label={tr(lang,'p5bf826c5','إغلاق')} onClick={()=>setHistoryCert(null)}><X/></button></div>
  <div className="tablewrap" style={{padding:'0 25px 20px'}}><table><thead><tr><th>{tr(lang,'p60b82054','رقم الشهادة')}</th><th>{tr(lang,'p6dd03402','تاريخ الإصدار')}</th><th>{tr(lang,'p4ea6e4d5','تاريخ الانتهاء')}</th><th>{tr(lang,'cert.review.col','الاعتماد')}</th></tr></thead><tbody>
   {(historyCert.renewalHistory||[]).map((h:any,idx:number)=><tr key={h.id}><td className="mono">{h.certificateNumber||'—'}{idx===historyCert.renewalHistory.length-1&&<span className="badge ok" style={{marginInlineStart:6}}>{tr(lang,'cert.history.current','الحالية')}</span>}</td><td className="mono">{h.issueDate||'—'}</td><td className="mono">{h.expiryDate||'—'}</td><td><div style={{display:'flex',flexDirection:'column',gap:4,alignItems:'flex-start'}}><span className={'badge '+reviewClass(h.reviewState)}>{reviewLabel(h.reviewState)}</span>{h.supersededBy&&<span className="badge closed">{tr(lang,'cert.review.superseded','مستبدلة بشهادة أحدث')}</span>}{h.reviewState==='rejected'&&h.rejectedReason&&<small style={{color:COLORS.danger}}>{h.rejectedReason}</small>}</div></td></tr>)}
  </tbody></table></div>
 </section></div>}
 </div>;
}
