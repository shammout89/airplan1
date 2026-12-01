'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Plus,X,Upload,FileText,Trash2,Eye,AlertTriangle,Check,Clock,Pencil,RefreshCw} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import {addMonthsISO} from '../../lib/certificate-types';
import {COLORS} from '../../lib/design-tokens';

// ─── Pure UI helpers (exported for integration tests) ─────────────────────
export function certDaysRemaining(expiryDate:string,today:string):number|null{
 if(!expiryDate||!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate))return null;
 const t=Date.parse(today),e=Date.parse(expiryDate);
 if(!Number.isFinite(t)||!Number.isFinite(e))return null;
 return Math.round((e-t)/86400000);
}
export function certDaysPhrase(days:number|null):string{
 if(days===null)return'';
 if(days===0)return'ينتهي اليوم';
 if(days===1)return'ينتهي غدًا';
 if(days===2)return'ينتهي بعد يومين';
 if(days>0)return days<=10?`ينتهي بعد ${days} أيام`:`ينتهي بعد ${days} يومًا`;
 if(days===-1)return'منتهٍ منذ يوم';
 if(days===-2)return'منتهٍ منذ يومين';
 return Math.abs(days)<=10?`منتهٍ منذ ${Math.abs(days)} أيام`:`منتهٍ منذ ${Math.abs(days)} يومًا`;
}
export const certStatusClass:any={valid:'ok',expiring_soon:'soon',expired:'overdue',no_expiry:'closed'};
// Live status preview inside the form: maps remaining days to the same badge
// language used in the table (boundaries mirror certificateStatus: 30 days).
export function certFormStatus(days:number|null):{id:string,label:string,cls:string}|null{
 if(days===null)return null;
 if(days<0)return{id:'expired',label:'منتهي',cls:'overdue'};
 if(days<=30)return{id:'expiring_soon',label:'قريب الانتهاء',cls:'soon'};
 return{id:'valid',label:'ساري',cls:'ok'};
}
// Warns when saving would silently replace an existing certificate for the same
// aircraft+type pair (the API upserts on that pair). excludeId exempts the
// edited record itself. Returns '' when there is no conflict.
export function certDuplicateWarning(certs:any[],aircraftId:string,certificateType:string,excludeId?:string):string{
 if(!aircraftId||!certificateType)return'';
 const dup=(certs||[]).find(c=>c&&c.aircraftId===aircraftId&&c.certificateType===certificateType&&c.id!==excludeId);
 if(!dup)return'';
 const detail=dup.expiryDate?`تنتهي ${dup.expiryDate}${dup.statusLabel?' — '+dup.statusLabel:''}`:'بلا تاريخ انتهاء';
 return `تنبيه: توجد شهادة أخرى من هذا النوع لهذه الطائرة (${detail}). الحفظ سيستبدل بياناتها وملفها المرفق — حدّث التواريخ للتجديد أو ألغِ للاحتفاظ بالبيانات.`;
}
// Per-type guidance shown under the expiry field in the form.
export const certTypeHints:Record<string,string>={
 cofa:'شهادة الصلاحية تبقى سارية ما دامت الطائرة مطابقة للشروط؛ اترك تاريخ الانتهاء فارغًا إن لم تحدد جهة الإصدار مدة.',
 noise:'شهادة الضوضاء صادرة عادةً بلا تاريخ انتهاء؛ اتركه فارغًا إن لم تحدد جهة الإصدار مدة.',
 other:'إن كانت هذه الوثيقة تتطلب تجديدًا دوريًا، أدخل تاريخ الانتهاء ليعمل تنبيه الاستحقاق التلقائي.',
};
// Fallback hint for settings-managed custom types (custom_*) that do not require
// an expiry date; renewable custom types get RENEWABLE_HINT via expiryRequiredTypes.
const CUSTOM_TYPE_OPTIONAL_HINT='نوع مخصص: تاريخ الانتهاء اختياري؛ أدخله إن كانت الوثيقة قابلة للتجديد ليعمل تنبيه الاستحقاق التلقائي.';
// Mirrors CERTIFICATES_REQUIRING_EXPIRY in lib/fleet-compliance.ts — used only
// when the API response predates the field.
const EXPIRY_REQUIRED_FALLBACK=['cofr','insurance','radio_license'];
const EXPIRY_REQUIRED_MESSAGE='تاريخ الانتهاء مطلوب لهذا النوع من الشهادات لأنه يتطلب تجديدًا دوريًا (التسجيل / التأمين / رخصة الراديو)';
const RENEWABLE_HINT='وثيقة قابلة للتجديد: تاريخ الانتهاء إلزامي، وتنبيه الاستحقاق يظهر تلقائيًا قبل 30 يومًا من الانتهاء.';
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
   const typeLabel=types.find(t=>t.id===c.certificateType)?.label||c.certificateType;
   const haystack=[aircraft?.name,aircraft?.model,c.certificateNumber,c.issuingAuthority,c.notes,typeLabel,c.expiryDate,c.issueDate].map(v=>String(v||'')).join(' ').toLowerCase();
   if(!haystack.includes(f.query.trim().toLowerCase()))return false;
  }
  return true;
 });
 const nameOf=(id:string)=>aircraftList.find((p:any)=>p.id===id)?.name||'';
 const labelOf=(id:string)=>types.find(t=>t.id===id)?.label||id||'';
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

const EMPTY_FILTERS={query:'',type:'',status:'',sort:'expiry'};
const EMPTY_FORM={aircraftId:'',certificateType:'cofa',certificateNumber:'',issueDate:'',expiryDate:'',issuingAuthority:'',notes:''};
const statusIcons:any={valid:Check,expiring_soon:Clock,expired:AlertTriangle};

export default function AircraftCertificates({permissions,onChanged}:{permissions:string[];onChanged:()=>Promise<void>}){
 const [view,setView]=useState<any>(null),[modal,setModal]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState(''),[selectedFile,setSelectedFile]=useState<File|null>(null),fileInputRef=useRef<HTMLInputElement|null>(null),toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [dragOver,setDragOver]=useState(false);
 const [filters,setFilters]=useState<{query:string,type:string,status:string,sort:string}>(EMPTY_FILTERS);
 const [today]=useState(()=>new Date().toISOString().slice(0,10));
 const can=permissions.includes('manage_technical');
 async function load(){try{const r=await apiFetch('/api/aircraft-certificates'),j:any=await r.json();if(!r.ok)throw Error(j.error);setView(j)}catch(e:any){setError(e.message)}}
 useEffect(()=>{load()},[]);
 useEffect(()=>()=>{if(toastTimer.current)clearTimeout(toastTimer.current)},[]);
 function showToast(message:string,ms=3000){if(toastTimer.current)clearTimeout(toastTimer.current);setToast(message);toastTimer.current=setTimeout(()=>setToast(''),ms)}
 function acceptFile(f:File){setError('');try{const allowedTypes=view?.allowedFileTypes||['application/pdf','image/jpeg','image/png'];const maxSize=view?.maxFileSize||10485760;if(!allowedTypes.includes(f.type)){throw Error(`نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG`)}if(f.size>maxSize){throw Error(`حجم الملف يتجاوز ${Math.round(maxSize/1048576)} ميجابايت`)}setSelectedFile(f)}catch(err:any){setError(err.message);if(fileInputRef.current)fileInputRef.current.value='';setSelectedFile(null)}}
 function onFileChange(e:React.ChangeEvent<HTMLInputElement>){const f=e.target.files?.[0];if(f)acceptFile(f)}
 function clearSelectedFile(){if(fileInputRef.current)fileInputRef.current.value='';setSelectedFile(null)}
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
 function openAdd(){setError('');clearSelectedFile();setModal(suggest({mode:'add',...EMPTY_FORM,expiryAuto:false},{certificateType:(view?.types||[]).find((t:any)=>t.active!==false)?.id||EMPTY_FORM.certificateType}))}
 function openEdit(cert:any){setError('');clearSelectedFile();setModal({mode:'edit',certId:cert.id,aircraftId:cert.aircraftId,certificateType:cert.certificateType,certificateNumber:cert.certificateNumber||'',issueDate:cert.issueDate||'',expiryDate:cert.expiryDate||'',issuingAuthority:cert.issuingAuthority||'',notes:cert.notes||'',currentFile:cert.file||null,expiryAuto:false})}
 function openRenew(cert:any){setError('');clearSelectedFile();setModal(suggest({mode:'renew',certId:cert.id,aircraftId:cert.aircraftId,certificateType:cert.certificateType,certificateNumber:cert.certificateNumber||'',issueDate:today,expiryDate:'',issuingAuthority:cert.issuingAuthority||'',notes:cert.notes||'',currentFile:cert.file||null,previousExpiry:cert.expiryDate||'',expiryAuto:false},{}))}
 function closeModal(){if(busy)return;setModal(null);setError('');clearSelectedFile()}
 useEffect(()=>{
  if(!modal)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')closeModal()};
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[modal,busy]);
 async function save(e:any){
  e.preventDefault();setError('');
  if(modal.issueDate&&modal.expiryDate&&modal.expiryDate<modal.issueDate){setError('تاريخ الانتهاء يجب أن يكون في تاريخ الإصدار أو بعده');return}
  if((view?.expiryRequiredTypes||EXPIRY_REQUIRED_FALLBACK).includes(modal.certificateType)&&!/\d{4}-\d{2}-\d{2}/.test(modal.expiryDate||'')){setError(EXPIRY_REQUIRED_MESSAGE);return}
  setBusy(true);
  try{
   const form=new FormData();
   form.set('aircraftId',modal.aircraftId);form.set('certificateType',modal.certificateType);form.set('certificateNumber',modal.certificateNumber||'');form.set('issueDate',modal.issueDate||'');form.set('expiryDate',modal.expiryDate||'');form.set('issuingAuthority',modal.issuingAuthority||'');form.set('notes',modal.notes||'');
   if(selectedFile)form.set('file',selectedFile);
   const r=await apiFetch('/api/aircraft-certificates',{method:'POST',body:form}),j:any=await r.json();
   if(!r.ok)throw Error(j.error);
   setModal(null);clearSelectedFile();await load();await onChanged();
   showToast(modal.mode==='renew'?'تم تجديد الشهادة':modal.mode==='edit'?'تم حفظ تعديلات الشهادة':'تم حفظ الشهادة');
  }catch(e:any){setError(e.message)}finally{setBusy(false)}
 }
 async function remove(cert:any){
  const aircraft=view.aircraft.find((p:any)=>p.id===cert.aircraftId);
  if(!confirm(`حذف شهادة "${view.types.find((t:any)=>t.id===cert.certificateType)?.label||cert.certificateType}" للطائرة ${aircraft?.name||cert.aircraftId}؟ سيُحذف الملف المرفق أيضًا ولا يمكن التراجع.`))return;
  setBusy(true);
  try{
   const r=await apiFetch('/api/aircraft-certificates',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:cert.id})}),j:any=await r.json();
   if(!r.ok)throw Error(j.error);
   await load();await onChanged();showToast('تم حذف الشهادة',2000);
  }catch(e:any){showToast(e.message,4000)}finally{setBusy(false)}
 }
 const summary=view?certSummary(view.certificates,today):null;
 const rows=useMemo(()=>view?filterCerts(view.certificates,view.aircraft,view.types,filters,today):[],[view,filters,today]);
 const filteredCount=view?rows.length:0;
 const expiryDays=modal&&modal.expiryDate?certDaysRemaining(modal.expiryDate,today):null;
 const expiryHint=expiryDays!==null?certDaysPhrase(expiryDays):'';
 const typeItem=modal&&view?(view.types||[]).find((t:any)=>t.id===modal.certificateType):null;
 const expiryRequired=!!modal&&!!view&&(view.expiryRequiredTypes||EXPIRY_REQUIRED_FALLBACK).includes(modal.certificateType);
 const typeHint=modal&&view?((view.expiryRequiredTypes||EXPIRY_REQUIRED_FALLBACK).includes(modal.certificateType)?RENEWABLE_HINT:certTypeHints[modal.certificateType]||(typeItem&&!typeItem.builtin?CUSTOM_TYPE_OPTIONAL_HINT:'')):'';
 const dupWarning=modal&&modal.mode==='add'?certDuplicateWarning(view.certificates,modal.aircraftId,modal.certificateType):'';
 // قائمة جهات الإصدار للنموذج: النشطات دائمًا، وتُضاف قيمة السجل المحفوظة النصية
 // (سجلات قديمة بنص حر) عند التعديل/التجديد حتى تبقى معروضة وتُقبل كما هي عند الحفظ.
 const activeAuthorities=(view?.authorities||[]).filter((a:any)=>a.active!==false);
 // عند التعديل/التجديد تبقى قيمة السجل الحالية معروضة حتى لو كانت جهة مُدارة عُطّلت
 // لاحقًا من الإعدادات أو نصًا حرًا من سجل قديم — والخادم يقبلها ما دامت لم تتغير.
 const currentAuthorityItem=modal&&modal.mode!=='add'&&modal.issuingAuthority&&!activeAuthorities.some((a:any)=>a.id===modal.issuingAuthority)?(view?.authorities||[]).find((a:any)=>a.id===modal.issuingAuthority)||null:null;
 const legacyAuthority=modal&&modal.mode!=='add'&&modal.issuingAuthority&&!currentAuthorityItem?{id:modal.issuingAuthority,label:modal.issuingAuthority,active:true}:null;
 const authorityOptions=currentAuthorityItem?[currentAuthorityItem,...activeAuthorities]:legacyAuthority?[legacyAuthority,...activeAuthorities]:activeAuthorities;
 const dateOrderError=modal&&modal.issueDate&&modal.expiryDate&&modal.expiryDate<modal.issueDate?'تاريخ الانتهاء يجب أن يكون في تاريخ الإصدار أو بعده':'';
 const prevPhrase=modal&&modal.mode==='renew'&&modal.previousExpiry?certDaysPhrase(certDaysRemaining(modal.previousExpiry,today)):'';
 const formStatus=certFormStatus(expiryDays);
 const FormStatusIcon=formStatus?statusIcons[formStatus.id]:null;
 return <div className="panel"><div className="sectionhead"><div><h2>شهادات الطائرة</h2><p>تتبّع شهادات الصلاحية والتسجيل والتأمين وتواريخ انتهائها مع تنبيهات الاستحقاق. رفع ملفات PDF/JPG/PNG (حد أقصى 10 ميجابايت).</p></div>{can&&view&&<button type="button" className="primary" onClick={openAdd} aria-label="إضافة شهادة طائرة"><Plus size={16}/> إضافة شهادة</button>}</div>
 {error&&!modal&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!view?<p role="status">جارٍ التحميل…</p>:<>
  {summary&&!!summary.total&&<div className="stats cert-summary" aria-label="ملخص حالة الشهادات">
   <button type="button" className="stat" aria-pressed={!filters.status} onClick={()=>setFilters({...filters,status:''})}><div>الكل<span className="statdot"/></div><strong>{summary.total}</strong><small>إجمالي الشهادات</small></button>
   <button type="button" className="stat" aria-pressed={filters.status==='valid'} onClick={()=>setFilters({...filters,status:filters.status==='valid'?'':'valid'})}><div>سارية<span className="statdot green"/></div><strong>{summary.valid}</strong><small>أكثر من 30 يومًا</small></button>
   <button type="button" className="stat" aria-pressed={filters.status==='expiring_soon'} onClick={()=>setFilters({...filters,status:filters.status==='expiring_soon'?'':'expiring_soon'})}><div>قريب الانتهاء<span className="statdot amber"/></div><strong>{summary.expiring_soon}</strong><small>خلال 30 يومًا</small></button>
   <button type="button" className="stat" aria-pressed={filters.status==='expired'} onClick={()=>setFilters({...filters,status:filters.status==='expired'?'':'expired'})}><div>منتهية<span className="statdot red"/></div><strong>{summary.expired}</strong><small>تتطلب تجديدًا فوريًا</small></button>
   <button type="button" className="stat" aria-pressed={filters.status==='no_expiry'} onClick={()=>setFilters({...filters,status:filters.status==='no_expiry'?'':'no_expiry'})}><div>بدون انتهاء<span className="statdot blue"/></div><strong>{summary.no_expiry}</strong><small>أكمل تاريخ الانتهاء</small></button>
  </div>}
  {!!view.certificates.length&&<div className="toolbar" aria-label="تصفية الشهادات">
   <input aria-label="بحث في الشهادات" placeholder="بحث برقم الشهادة أو الطائرة أو جهة الإصدار…" value={filters.query} onChange={e=>setFilters({...filters,query:e.target.value})}/>
   <select aria-label="تصفية نوع الشهادة" value={filters.type} onChange={e=>setFilters({...filters,type:e.target.value})}><option value="">كل الأنواع</option>{view.types.map((t:any)=><option key={t.id} value={t.id}>{t.label}</option>)}</select>
   <select aria-label="تصفية حالة الشهادة" value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}>
    <option value="">كل الحالات</option><option value="valid">سارية</option><option value="expiring_soon">قريب الانتهاء</option><option value="expired">منتهية</option><option value="no_expiry">بدون تاريخ انتهاء</option>
   </select>
   <select aria-label="ترتيب الشهادات" value={filters.sort} onChange={e=>setFilters({...filters,sort:e.target.value})}><option value="expiry">الأقرب انتهاءً أولًا</option><option value="aircraft">حسب الطائرة</option><option value="type">حسب النوع</option></select>
  </div>}
  {!view.certificates.length?<div className="empty"><FileText size={36}/><h3>لا توجد شهادات بعد</h3><p>أضف أول شهادة طائرة لبدء التتبّع وتنبيهات الانتهاء.</p>{can&&<button type="button" className="secondary" onClick={openAdd}><Plus size={14}/> إضافة شهادة</button>}</div>:
  !filteredCount?<div className="empty"><FileText size={30}/><h3>لا نتائج مطابقة</h3><p>لا توجد شهادات تطابق عوامل التصفية الحالية؛ عدّل البحث أو الفلاتر.</p></div>:
  <div className="tablewrap"><table aria-label="جدول شهادات الطائرات"><thead><tr><th>الطائرة</th><th>النوع</th><th>الرقم</th><th>الإصدار</th><th>الانتهاء</th><th>الحالة والمتبقي</th><th>الملف</th><th></th></tr></thead>
  <tbody>{rows.map((cert:any)=>{
   const Icon=statusIcons[cert.status];
   const aircraft=view.aircraft.find((p:any)=>p.id===cert.aircraftId);
   const typeLabel=view.types.find((t:any)=>t.id===cert.certificateType)?.label||cert.certificateType;
   const days=certDaysRemaining(cert.expiryDate||'',today);
   return <tr key={cert.id}>
   <td><strong className="mono">{aircraft?.name||cert.aircraftId}</strong>{aircraft?.model&&<small style={{display:'block',color:COLORS.muted,fontSize:10}}>{aircraft.model}</small>}</td>
   <td>{typeLabel}</td><td className="mono">{cert.certificateNumber||'—'}</td><td className="mono">{cert.issueDate||'—'}</td><td className="mono">{cert.expiryDate||'—'}</td>
   <td><span className={`badge ${days===null?'closed':(certStatusClass[cert.status]||'ok')}`}>{days!==null&&Icon&&<Icon size={12} style={{verticalAlign:'-2px',marginInlineEnd:4}}/>}{days===null?'بلا تاريخ انتهاء':cert.statusLabel}</span>{days!==null&&<small style={{display:'block',marginTop:5,color:days<0?COLORS.danger:days<=30?COLORS.warning:COLORS.muted}}>{certDaysPhrase(days)}</small>}{days===null&&<small style={{display:'block',marginTop:5,color:COLORS.muted}}>أكمل تاريخ الانتهاء لتشغيل تنبيهات الاستحقاق</small>}</td>
   <td>{cert.file?<a href={'/api/documents?version='+encodeURIComponent(cert.file.versionId)} target="_blank" rel="noreferrer" aria-label={`عرض ملف ${typeLabel} للطائرة ${aircraft?.name||cert.aircraftId}`}><Eye size={14}/> عرض</a>:<span className="hint">—</span>}</td>
   <td>{can&&<span style={{display:'inline-flex',gap:6}}>
    <button type="button" className="iconbutton" disabled={busy} onClick={()=>openRenew(cert)} title="تجديد الشهادة — تاريخ إصدار اليوم ورفع الوثيقة الجديدة" aria-label={`تجديد شهادة ${typeLabel} للطائرة ${aircraft?.name||cert.aircraftId}`}><RefreshCw size={14}/></button>
    <button type="button" className="iconbutton" disabled={busy} onClick={()=>openEdit(cert)} title="تعديل بيانات الشهادة" aria-label={`تعديل شهادة ${typeLabel} للطائرة ${aircraft?.name||cert.aircraftId}`}><Pencil size={14}/></button>
    <button type="button" className="iconbutton" disabled={busy} onClick={()=>remove(cert)} title="حذف الشهادة" aria-label={`حذف شهادة ${typeLabel} للطائرة ${aircraft?.name||cert.aircraftId}`}><Trash2 size={14}/></button>
   </span>}</td>
  </tr>})}</tbody></table></div>}
 </>}
 {modal&&<div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget)closeModal()}}><section className="modal certmodal" role="dialog" aria-modal="true" aria-label={modal.mode==='renew'?'تجديد شهادة طائرة':modal.mode==='edit'?'تعديل شهادة طائرة':'شهادة طائرة جديدة'}><div className="sectionhead"><div><h2>{modal.mode==='renew'?'تجديد الشهادة':modal.mode==='edit'?'تعديل / تجديد الشهادة':'شهادة طائرة جديدة'}</h2><p>{modal.mode==='renew'?'وثّق تجديد الشهادة: حدّث التواريخ وارفع نسخة الوثيقة الجديدة؛ الحفظ يستبدل بيانات السجل القائم وملفه إن اخترت ملفًا جديدًا.':modal.mode==='edit'?'حدّث بيانات الشهادة أو جدّدها؛ حفظ البيانات دون اختيار ملف جديد يُبقي الملف الحالي كما هو.':'سجّل بيانات الشهادة وأرفق نسختها الموثقة؛ الوثائق القابلة للتجديد (التسجيل / التأمين / الرخصة) تتطلب تاريخ انتهاء وينبّهك النظام قبل 30 يومًا من انتهائها.'}</p></div><button type="button" className="iconbutton" aria-label="إغلاق" onClick={closeModal}><X/></button></div>
 <form onSubmit={save}><fieldset disabled={busy}>
 <div className="formgrid"><div className="cert-section-heading">الطائرة ونوع الشهادة</div>
  <label>الطائرة *<select required autoFocus value={modal.aircraftId} onChange={e=>setModal({...modal,aircraftId:e.target.value})} disabled={modal.mode!=='add'} aria-label="الطائرة"><option value="">اختر الطائرة</option>{view.aircraft.map((p:any)=><option key={p.id} value={p.id}>{p.name}{p.model?' · '+p.model:''}</option>)}</select>{modal.mode!=='add'&&<small style={{display:'block',color:COLORS.muted}}>الطائرة والنوع ثابتان عند التعديل والتجديد؛ لتغييرهما احذف الشهادة وأضفها من جديد.</small>}</label>
  <label>النوع *<select value={modal.certificateType} onChange={e=>setModal(suggest(modal,{certificateType:e.target.value}))} disabled={modal.mode!=='add'} aria-label="نوع الشهادة">{view.types.filter((t:any)=>t.active!==false||(modal.mode!=='add'&&t.id===modal.certificateType)).map((t:any)=><option key={t.id} value={t.id}>{t.label}{t.active===false?' — معطل':''}</option>)}</select></label>
 </div>
 {dupWarning&&<p role="status" style={{margin:'4px 25px 0',padding:'11px 14px',borderRadius:7,background:COLORS.warningSurface,border:`1px solid ${COLORS.warningBorder}`,color:COLORS.warningText,fontSize:11,lineHeight:1.8}}>{dupWarning}</p>}
 <div className="formgrid"><div className="cert-section-heading">بيانات الشهادة</div><label>رقم الشهادة<input value={modal.certificateNumber} onChange={e=>setModal({...modal,certificateNumber:e.target.value})} maxLength={100} aria-label="رقم الشهادة" placeholder="مثال: CofA JY-2026-0041"/></label><label>جهة الإصدار<select value={modal.issuingAuthority} onChange={e=>setModal({...modal,issuingAuthority:e.target.value})} aria-label="جهة الإصدار"><option value="">— اختر جهة الإصدار —</option>{authorityOptions.map((a:any)=><option key={a.id} value={a.id}>{a.label}{a.active===false?' — معطّلة':''}</option>)}</select>{legacyAuthority&&<small style={{display:'block',color:COLORS.muted}}>قيمة محفوظة من سجل قديم — تبقى كما هي حتى تغييرها، والقائمة المُدارة تُطبق على السجلات الجديدة.</small>}</label></div>
 <div className="formgrid"><div className="cert-section-heading">التواريخ والصلاحية</div><label>تاريخ الإصدار<input type="date" value={modal.issueDate} onChange={e=>setModal(suggest(modal,{issueDate:e.target.value}))} aria-label="تاريخ الإصدار"/></label>
  <label>تاريخ الانتهاء{expiryRequired&&<span className="required-mark" aria-hidden="true">*</span>}<input type="date" min={modal.issueDate||undefined} value={modal.expiryDate} onChange={e=>setModal({...modal,expiryDate:e.target.value,expiryAuto:false})} aria-label="تاريخ الانتهاء"/>{formStatus&&<span className={`badge ${formStatus.cls}`} style={{alignSelf:'flex-start',marginTop:2}}>{FormStatusIcon&&<FormStatusIcon size={12} style={{verticalAlign:'-2px',marginInlineEnd:4}}/>}{formStatus.label}</span>}{dateOrderError&&<small className="cert-inline-error" role="alert">{dateOrderError}</small>}{modal.expiryAuto===true&&<small style={{display:'block',marginTop:4,color:COLORS.brandText}}>مقترح تلقائيًا من المدة الافتراضية لهذا النوع — عدّله بحرية</small>}{expiryHint&&<small style={{display:'block',marginTop:4,color:expiryDays!==null&&expiryDays<0?COLORS.danger:COLORS.muted}}>{expiryHint}</small>}{typeHint&&<small style={{display:'block',marginTop:4,color:COLORS.hint}}>{typeHint}</small>}{modal.mode==='renew'&&modal.previousExpiry&&<small style={{display:'block',marginTop:4,color:COLORS.muted}}>الانتهاء السابق: {modal.previousExpiry}{prevPhrase?' — '+prevPhrase:''}</small>}</label></div>
 <div className="formgrid"><div className="cert-section-heading">المرفق والملاحظات</div><label className="cert-notes">ملاحظات<textarea value={modal.notes} onChange={e=>setModal({...modal,notes:e.target.value})} maxLength={2000} placeholder="ملاحظات إضافية حول الشهادة (اختياري)" aria-label="ملاحظات"/></label></div>
 {modal.mode!=='add'&&modal.currentFile&&<div style={{display:'flex',alignItems:'center',gap:10,padding:'12px 25px',borderTop:`1px solid ${COLORS.divider}`,fontSize:11,color:COLORS.body}}><FileText size={14}/> الملف الحالي: <a href={'/api/documents?version='+encodeURIComponent(modal.currentFile.versionId)} target="_blank" rel="noreferrer">{modal.currentFile.name}</a><span className="hint" style={{margin:0}}>{Math.round(modal.currentFile.size/1024)} KB</span></div>}
 <label className={dragOver?'cert-file-upload dragover':'cert-file-upload'} onDragOver={e=>{e.preventDefault();setDragOver(true)}} onDragLeave={()=>setDragOver(false)} onDrop={e=>{e.preventDefault();setDragOver(false);const f=e.dataTransfer.files?.[0];if(f)acceptFile(f)}}><input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={onFileChange} disabled={busy} aria-label="ملف الشهادة"/>
  <span className="cert-file-upload-label"><Upload size={16}/> {selectedFile?(modal.mode==='add'?'الملف المختار: ':'استبدال الملف الحالي بـ: ')+selectedFile.name:(modal.mode==='renew'?'اختر ملف الوثيقة المجددة — يستبدل الملف الحالي عند الحفظ':modal.mode==='edit'?'اختر ملفًا جديدًا لاستبدال الملف الحالي (اختياري)':'اختر ملفًا (PDF/JPG/PNG، حد أقصى 10 ميجابايت)')}</span>
  <small className="hint" style={{marginTop:6}}>أو اسحب الملف وأفلته هنا</small>
  {selectedFile&&<span style={{display:'inline-flex',alignItems:'center',gap:8}}><small className="hint" style={{marginTop:0}}>{(selectedFile.size/1024).toFixed(1)} KB — {selectedFile.type}</small><button type="button" className="iconbutton" aria-label="إلغاء اختيار الملف" onClick={clearSelectedFile}><X size={12}/></button></span>}
 </label>
 </fieldset>{error&&<p className="error" role="alert" style={{margin:'0 25px 20px'}}>{error}</p>}<div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy?'جارٍ الحفظ…':modal.mode==='renew'?'حفظ التجديد':modal.mode==='edit'?'حفظ التعديلات':'حفظ الشهادة'}</button><button type="button" className="secondary" onClick={closeModal}>إلغاء</button></div></form></section></div>}
 </div>;
}
