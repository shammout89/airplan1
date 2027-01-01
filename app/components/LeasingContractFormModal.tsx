'use client';
import {useState, useEffect, useRef} from 'react';
import {t, type Lang} from '../../lib/i18n';
import {Plus,X,Trash2,Wallet,Gauge,CalendarClock,Upload,FileText,Eye} from 'lucide-react';
import {leaseTypes,leaseReserveBases,leaseReturnConditions,maxLeaseReserves,leaseSettlementCycles,leaseBillingMethods,leaseBillingDefaults} from '../../lib/lease-view';
import {type AttachmentCategoryItem,attachmentCategoryFileError,attachmentAcceptString} from '../../lib/attachment-categories';
import {type LessorItem} from '../../lib/lessors';
import {EvidenceList} from './OperationalForm';

const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'—'};
const basisLabel=(b:string)=>leaseReserveBases[b]||b;

export function LeasingContractFormModal({lang, busy, canSave, form, setForm, data, activeLessors, lessorChoices, attachmentCategories, leaseFiles, setLeaseFiles, leaseFileCategories, setLeaseFileCategories, leaseCategoryErrors, setLeaseCategoryErrors, error, reserve, condition, onSave, onClose}: {lang:Lang;busy:boolean;canSave:boolean;form:any;setForm:(f:any)=>void;data:any;activeLessors:LessorItem[];lessorChoices:string[];attachmentCategories:AttachmentCategoryItem[];leaseFiles:File[];setLeaseFiles:(f:File[]|((prev:File[])=>File[]))=>void;leaseFileCategories:string[];setLeaseFileCategories:(f:string[]|((prev:string[])=>string[]))=>void;leaseCategoryErrors:Record<string,string>;setLeaseCategoryErrors:(f:Record<string,string>|((prev:Record<string,string>)=>Record<string,string>))=>void;error:any;reserve:(index:number,key:string,value:any)=>void;condition:(code:string,on:boolean)=>void;onSave:(e:any)=>void;onClose:()=>void}) {
  if (!form) return null;
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
   const activeCats = attachmentCategories.filter((c: AttachmentCategoryItem) => c.active !== false);
   const savedIds = new Set((form.attachments || []).filter((a: any) => a.categoryId).map((a: any) => a.categoryId));
   const pendingIds = new Set(leaseFileCategories);
   const available = activeCats.filter((c: AttachmentCategoryItem) => !savedIds.has(c.id) && !pendingIds.has(c.id));
   if (available.length > 0 && !available.some((c: AttachmentCategoryItem) => c.id === selectedCatId)) {
    setSelectedCatId(available[0].id);
   } else if (available.length === 0) {
    setSelectedCatId('');
   }
  }, [attachmentCategories, form.attachments, leaseFileCategories, selectedCatId]);
  return (
<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={t(lang, "p9a82737e", "عقد إيجار طائرة")}>
   <div className="sectionhead"><h2>{form.id?t(lang, "p1459c274", "تعديل عقد الإيجار"):t(lang, "pae147fb8", "عقد إيجار جديد")}</h2><button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label={t(lang, "p2862158d", "إغلاق")}><X/></button></div>
   <form onSubmit={onSave}>
    <fieldset className="formfieldset" disabled={busy}>
     <div className="lease-form-body">
      {error&&<div className="error" role="alert">{error}</div>}
      {!activeLessors.length&&<div className="notice" role="status">{t(lang, "p3d9a0046", "لا توجد جهات مؤجرة مفعّلة في الإعدادات؛ فعّل جهة من «الإعدادات ← تهيئة النظام ← الجهات المؤجرة» قبل إنشاء عقد جديد.")}</div>}
      <div className="lease-form-section">
       <h3>{t(lang, "pd7f2fd4b", "أطراف العقد ومرجعيته")}</h3>
       <div className="formgrid">
        <label>{t(lang, "pa8f7407f", "الطائرة")}<select required value={form.aircraftId} disabled={!!form.id} onChange={e=>setForm({...form,aircraftId:e.target.value})}><option value="">{t(lang, "pd9d38be4", "اختر…")}</option>{(data.aircraft||[]).filter((a:any)=>a?.data?.profileStatus==='verified').map((a:any)=><option key={a.id} value={a.id}>{a.data.name}{a.data?.model?' · '+a.data.model:''}</option>)}</select></label>
        <label>{t(lang, "p392075f2", "الجهة المؤجرة")}<select required value={form.lessor||''} onChange={e=>setForm({...form,lessor:e.target.value})}><option value="">{t(lang, "pd9d38be4", "اختر…")}</option>{lessorChoices.map((label:string)=><option key={label} value={label}>{label}{activeLessors.some(l=>l.label===label)?'':t(lang, "p2b46abcb", " — معطّلة في الإعدادات")}</option>)}</select><small className="hint">{t(lang, "pc14383e8", "تُدار القائمة من الإعدادات ← تهيئة النظام ← الجهات المؤجرة.")}</small></label>
        <label>{t(lang, "p652ed99f", "مرجع العقد")}<input required maxLength={100} readOnly={!!form.id} value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})}/></label>
        <label>{t(lang, "p03375832", "نوع الإيجار")}<select value={form.leaseType} onChange={e=>setForm({...form,leaseType:e.target.value})}>{Object.entries(leaseTypes).map(([k,v])=><option key={k} value={k}>{t(lang,'lease.type.'+k,v)}</option>)}</select></label>
        <label>{t(lang, "pd8592b31", "تاريخ توقيع العقد")}<input type="date" value={form.contractDate||''} min="1900-01-01" onChange={e=>setForm({...form,contractDate:e.target.value})}/><small className="hint">{t(lang, "p79962ddb", "اختياري — تاريخ توقيع العقد الأصلي للتوثيق.")}</small></label>
        <label>{t(lang, "p5fb99d58", "مرجع برنامج الصيانة المعتمد (AMP)")}<input maxLength={100} value={form.ampReference||''} onChange={e=>setForm({...form,ampReference:e.target.value})}/><small className="hint">{t(lang, "p2a254992", "البرنامج الساري على الطائرة وقت التسليم.")}</small></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang, "p3373e6c1", "نافذة الإيجار والاستخدام المتوقع")}</h3>
       <div className="formgrid">
        <label>{t(lang, "p74991c64", "بداية تراكم الاحتياطي")}<input type="date" required value={form.accrualStart} onChange={e=>setForm({...form,accrualStart:e.target.value})}/></label>
        <label>{t(lang, "p85a6c65c", "تاريخ إعادة التسليم")}<input type="date" required value={form.redeliveryDate} onChange={e=>setForm({...form,redeliveryDate:e.target.value})}/></label>
        <label>{t(lang, "pfac18a0b", "ساعات الاستخدام اليومية المتوقعة FH")}<input type="number" min={0} max={24} step="any" value={form.plannedUtilization?.hoursPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,hoursPerDay:e.target.value}})}/><small className="hint">{t(lang, "p1156ae34", "تُستخدم للتوقع عندما لا يوجد سجل رحلات كافٍ.")}</small></label>
        <label>{t(lang, "p93c66733", "دورات الاستخدام اليومية المتوقعة FC")}<input type="number" min={0} max={1000} step="any" value={form.plannedUtilization?.cyclesPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,cyclesPerDay:e.target.value}})}/></label>
        <label>{t(lang, "p57374087", "دورية تسوية كشف الاحتياطي")}<select value={form.settlementCycle||'monthly'} onChange={e=>setForm({...form,settlementCycle:e.target.value})}>{Object.entries(leaseSettlementCycles).map(([k,v])=><option key={k} value={k}>{t(lang,'lease.cycle.'+k,v)}</option>)}</select><small className="hint">{t(lang, "p8f1404b4", "وتيرة استلام كشف الاحتياطي وتسويته مع المؤجر.")}</small></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang, 'lease.billing.section', 'شروط الفوترة والإيجار')}</h3>
       <div className="formgrid">
        <label>{t(lang, 'lease.billing.methodLabel', 'طريقة الفوترة')}<select value={(form.billing||leaseBillingDefaults()).method} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),method:e.target.value}})}>{Object.entries(leaseBillingMethods).map(([k,v])=><option key={k} value={k}>{t(lang,'lease.billing.method.'+k,v)}</option>)}</select></label>
        <label>{t(lang, 'lease.billing.currency', 'عملة الفوترة')}<input maxLength={3} required value={(form.billing||leaseBillingDefaults()).currency} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),currency:e.target.value.toUpperCase()}})}/></label>
        {(form.billing||leaseBillingDefaults()).method!=='pbh'&&<label>{t(lang, 'lease.billing.monthlyRent', 'الإيجار الشهري')}<input type="number" required min={0.01} step="any" value={(form.billing||leaseBillingDefaults()).monthlyRent} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),monthlyRent:e.target.value}})}/></label>}
        {(form.billing||leaseBillingDefaults()).method!=='fixed'&&<label>{t(lang, 'lease.billing.hourlyRate', 'معدل ساعة الطيران PBH')}<input type="number" min={0} step="any" value={(form.billing||leaseBillingDefaults()).hourlyRate} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),hourlyRate:e.target.value}})}/></label>}
        {(form.billing||leaseBillingDefaults()).method!=='fixed'&&<label>{t(lang, 'lease.billing.cycleRate', 'معدل دورة الطيران PBH')}<input type="number" min={0} step="any" value={(form.billing||leaseBillingDefaults()).cycleRate} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),cycleRate:e.target.value}})}/></label>}
        {(form.billing||leaseBillingDefaults()).method==='fixed_overrun'&&<label>{t(lang, 'lease.billing.overrunHours', 'الساعات المشمولة قبل التجاوز')}<input type="number" min={0} step="any" value={(form.billing||leaseBillingDefaults()).overrunHours} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),overrunHours:e.target.value}})}/></label>}
        {(form.billing||leaseBillingDefaults()).method==='fixed_overrun'&&<label>{t(lang, 'lease.billing.overrunCycles', 'الدورات المشمولة قبل التجاوز')}<input type="number" min={0} step="any" value={(form.billing||leaseBillingDefaults()).overrunCycles} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),overrunCycles:e.target.value}})}/></label>}
        <label>{t(lang, 'lease.billing.escalation', 'التصعيد السنوي')}<input type="number" min={0} max={100} step="any" value={(form.billing||leaseBillingDefaults()).escalationPct} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),escalationPct:e.target.value}})}/><small className="hint">{t(lang, 'lease.billing.escalationHint', 'نسبة مئوية سنوية تُطبق مركبة على الإيجار الشهري.')}</small></label>
        <label>{t(lang, 'lease.billing.paymentTerms', 'مهلة السداد بالأيام')}<input type="number" min={0} max={365} step={1} value={(form.billing||leaseBillingDefaults()).paymentTermsDays} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),paymentTermsDays:e.target.value}})}/></label>
        <label>{t(lang, 'lease.billing.graceDays', 'مهلة السماح قبل التأخير')}<input type="number" min={0} max={365} step={1} value={(form.billing||leaseBillingDefaults()).graceDays} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),graceDays:e.target.value}})}/></label>
        <label>{t(lang, 'lease.billing.lateFeePct', 'نسبة غرامة التأخير')}<input type="number" min={0} max={100} step="any" value={(form.billing||leaseBillingDefaults()).lateFeePct} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),lateFeePct:e.target.value}})}/><small className="hint">{t(lang, 'lease.billing.lateFeeHint', 'تقديرية وتظهر في الفاتورة دون ترحيل محاسبي.')}</small></label>
        <label>{t(lang, 'lease.billing.fxRate', 'سعر الصرف')}<input type="number" min={0.000001} step="any" value={(form.billing||leaseBillingDefaults()).fxRate} onChange={e=>setForm({...form,billing:{...(form.billing||leaseBillingDefaults()),fxRate:e.target.value}})}/></label>
        <label>{t(lang, 'lease.extra.securityDeposit', 'وديعة الضمان')}<input type="number" min={0} step="any" value={form.securityDeposit??''} onChange={e=>setForm({...form,securityDeposit:e.target.value})}/></label>
        <label>{t(lang, 'lease.extra.phaseInCost', 'تكلفة phase-in')}<input type="number" min={0} step="any" value={form.phaseInCost??''} onChange={e=>setForm({...form,phaseInCost:e.target.value})}/></label>
        <label>{t(lang, 'lease.extra.phaseOutCost', 'تكلفة phase-out')}<input type="number" min={0} step="any" value={form.phaseOutCost??''} onChange={e=>setForm({...form,phaseOutCost:e.target.value})}/></label>
        <label>{t(lang, 'lease.extra.terminationNoticeDate', 'تاريخ إشعار الإنهاء')}<input type="date" value={form.terminationNoticeDate||''} onChange={e=>setForm({...form,terminationNoticeDate:e.target.value})}/></label>
        <label>{t(lang, 'lease.accounting.rouAsset', 'أصل حق الاستخدام (IFRS 16)')}<input type="number" min={0} step="any" value={form.rouAsset??''} onChange={e=>setForm({...form,rouAsset:e.target.value})}/></label>
        <label>{t(lang, 'lease.accounting.liability', 'التزام الإيجار (IFRS 16)')}<input type="number" min={0} step="any" value={form.leaseLiability??''} onChange={e=>setForm({...form,leaseLiability:e.target.value})}/></label>
        <label>{t(lang, 'lease.accounting.discountRate', 'معدل الخصم %')}<input type="number" min={0} max={100} step="any" value={form.discountRatePct??''} onChange={e=>setForm({...form,discountRatePct:e.target.value})}/></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang, "pdd5d9e9a", "حدود إعادة التسليم وشروطها")}</h3>
       <div className="formgrid">
        <label>{t(lang, "p412b842d", "حد إعادة التسليم — ساعات الطائرة")}<input type="number" min={1} step="any" value={form.returnLimits?.hours??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,hours:e.target.value}})} placeholder={t(lang, "p4a8bbcd9", "اتركه فارغًا إن لم يُسجل")}/></label>
        <label>{t(lang, "p4b7cfb76", "حد إعادة التسليم — دورات الطائرة")}<input type="number" min={1} step="any" value={form.returnLimits?.cycles??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,cycles:e.target.value}})} placeholder={t(lang, "p4a8bbcd9", "اتركه فارغًا إن لم يُسجل")}/></label>
        <label>{t(lang, "p92ac0fac", "مهلة إشعار الإرجاع قبل التسليم")}<input type="number" required min={1} max={365} step={1} value={form.returnNoticeDays??'90'} onChange={e=>setForm({...form,returnNoticeDays:e.target.value})}/><small className="hint">{t(lang, "p841b40a2", "بالأيام — تُستخدم للتنبيه قبل موعد إعادة التسليم.")}</small></label>
        <label>{t(lang, "p48d66ade", "مكان إعادة التسليم")}<input maxLength={100} value={form.redeliveryLocation||''} onChange={e=>setForm({...form,redeliveryLocation:e.target.value})} placeholder={t(lang, "p46a60fe5", "مطار أو منشأة الإرجاع (اختياري)")}/></label>
       </div>
       <div className="lease-returnconditions">{(leaseReturnConditions||[]).map(c=><label key={c.code}><input type="checkbox" checked={(form.returnConditions||[]).includes(c.code)} onChange={e=>condition(c.code,e.target.checked)}/>{t(lang,'lease.condition.'+c.code,c.label)}</label>)}</div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"p806114d8","بنود احتياطي الصيانة — حتى {a} بنود",{a:maxLeaseReserves})}</h3>
       <div className="tablewrap"><table><thead><tr><th>{t(lang, "ped1fcbc6", "الرمز")}</th><th>{t(lang, "p7dddd077", "الأساس")}</th><th>{t(lang, "p7bebc6df", "المعدل لكل وحدة")}</th><th>{t(lang, "p2fb5cc42", "السقف (0 = بلا سقف)")}</th><th>{t(lang, "pf76bbf67", "رصيد افتتاحي")}</th><th></th></tr></thead><tbody>
        {form.reserves.map((r:any,i:number)=><tr key={i}>
         <td><input required maxLength={60} value={r.code} onChange={e=>reserve(i,'code',e.target.value.toUpperCase())}/></td>
         <td><select aria-label={t(lang, "p9b0148f8", "أساس احتساب البند ")+(i+1)} value={r.basis} onChange={e=>reserve(i,'basis',e.target.value)}>{Object.entries(leaseReserveBases).map(([k,v])=><option key={k} value={k}>{t(lang,'lease.basis.'+k,v)}</option>)}</select></td>
         <td><input type="number" required min={0} step="any" aria-label={t(lang, "p75e5703e", "معدل البند ")+(i+1)} value={r.rate} onChange={e=>reserve(i,'rate',e.target.value)}/></td>
         <td><input type="number" min={0} step="any" aria-label={t(lang, "p66f2b0ec", "سقف البند ")+(i+1)} value={r.cap} onChange={e=>reserve(i,'cap',e.target.value)}/></td>
         <td><input type="number" min={0} step="any" aria-label={t(lang, "p216ad7ac", "الرصيد الافتتاحي للبند ")+(i+1)} value={r.openingBalance} onChange={e=>reserve(i,'openingBalance',e.target.value)}/></td>
         <td>{form.reserves.length>1&&<button type="button" className="iconbutton" aria-label={t(lang, "p078d8fb0", "حذف البند")} onClick={()=>setForm({...form,reserves:form.reserves.filter((_:any,j:number)=>j!==i)})}><Trash2 size={15}/></button>}</td>
        </tr>)}
       </tbody></table></div>
       {form.reserves.length<maxLeaseReserves&&<button type="button" className="secondary" onClick={()=>setForm({...form,reserves:[...form.reserves,{code:'',basis:'flight_hour',rate:'',cap:'',openingBalance:''}]})}><Plus size={15}/> {t(lang, "p25c5a125", "إضافة بند")}</button>}
      </div>
      <div className="lease-form-section">
       <h3>{t(lang, "pe3d09c91", "المستندات والملاحظات")}</h3>
              <div className="formgrid">
        <label className="cert-notes">{t(lang, "p5de6acf1", "ملاحظات")}<textarea rows={3} maxLength={2000} value={form.notes??''} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
       </div>
              <div className="lease-attachments aircraft-evidence-documents">
        <div className="lease-attachments-head aircraft-evidence-head">
         <span className="lease-attachments-title aircraft-evidence-title">{t(lang, "p3bab4f39", "مرفقات عقد الإيجار — تصنيفات مُعرّفة")}</span>
         <span className="lease-attachments-hint aircraft-evidence-hint">{t(lang, "pb1bd296b", "لكل تصنيف مرفق واحد (اختياري). القيود (امتداد/حجم) لكل تصنيف تُعرّف من الإعدادات ← تهيئة النظام ← مستندات عقود الإيجار.")}</span>
        </div>
        {(() => {
         const activeCats = attachmentCategories.filter((c: AttachmentCategoryItem) => c.active !== false);
         const savedAttachments = (form.attachments || []).filter((a: any) => a.categoryId);
         const legacyAttachments = (form.attachments || []).filter((a: any) => !a.categoryId);
         const pendingCount = leaseFiles.length;
         const allFilesCount = savedAttachments.length + pendingCount;
         const availableCats = activeCats.filter((cat: AttachmentCategoryItem) => {
          const hasSaved = savedAttachments.some((a: any) => a.categoryId === cat.id);
          const hasPending = leaseFileCategories.includes(cat.id);
          return !hasSaved && !hasPending;
         });
         const firstError = Object.values(leaseCategoryErrors || {})[0] as string | undefined;
         const catLabel = (catId: string) => activeCats.find((c: AttachmentCategoryItem) => c.id === catId)?.label || catId;
         const handleFile = (f: File | null) => {
          if (!f || !selectedCatId) return;
          const cat = activeCats.find((c: AttachmentCategoryItem) => c.id === selectedCatId);
          if (!cat) return;
          const err = attachmentCategoryFileError(cat, f.name, f.size);
          if (err) { setLeaseCategoryErrors((prev: any) => ({...prev, [cat.id]: err})); return; }
          setLeaseCategoryErrors((prev: any) => { const next = {...prev}; delete next[cat.id]; return next; });
          setLeaseFiles((prev: any) => [...prev, f]);
          setLeaseFileCategories((prev: any) => [...prev, cat.id]);
         };
         const removeSaved = (versionId: string) => {
          setForm({...form, attachments: (form.attachments || []).filter((a: any) => a.versionId !== versionId)});
         };
         const removePending = (idx: number) => {
          setLeaseFiles((prev: any) => prev.filter((_: any, j: any) => j !== idx));
          setLeaseFileCategories((prev: any) => prev.filter((_: any, j: any) => j !== idx));
         };
         return (
          <>
           {firstError && <p className="lease-attachments-error aircraft-evidence-error" role="alert">{firstError}</p>}
           {activeCats.length === 0 && (
            <p className="lease-attachments-empty aircraft-evidence-empty" role="status">
             {t(lang, "p99c5ec4d", "لا توجد تصنيفات مرفقات مفعّلة لهذا النموذج.")} {t(lang, "pe7ae50c8", "أضفها من «الإعدادات ← تهيئة النظام ← مستندات عقود الإيجار» (اختياري). يمكن حفظ العقد بدون مرفقات.")}
            </p>
           )}
           {activeCats.length > 0 && (
            <>
             <div className="lease-attachments-actions aircraft-evidence-actions">
              <input ref={fileInputRef} type="file" accept={availableCats.length > 0 ? attachmentAcceptString(availableCats.find((c: AttachmentCategoryItem) => c.id === selectedCatId) || activeCats[0]) : ''} style={{display:'none'}} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.currentTarget.value = ''; }}/>
              <label className="lease-attachments-type-pick aircraft-evidence-type-pick">
               {t(lang, "p42e27271", "تصنيف")}
               <select aria-label={t(lang, "p42e27271", "تصنيف")} value={selectedCatId} disabled={busy || availableCats.length === 0} onChange={e => setSelectedCatId(e.target.value)}>
                {availableCats.length === 0 && <option value="">{t(lang, "pf13e2541", "فارغ")}</option>}
                {availableCats.map((cat: AttachmentCategoryItem) => <option key={cat.id} value={cat.id}>{cat.label} · {cat.extensions.join(', ')} · {t(lang, "pce46c05a", "· حد {a} م.ب.", {a: cat.maxSizeMB})}</option>)}
               </select>
              </label>
              <button type="button" className="lease-attachments-upload-btn aircraft-evidence-upload-btn" disabled={busy || availableCats.length === 0 || !selectedCatId} onClick={() => fileInputRef.current?.click()}>
               <Upload size={14}/> {t(lang, "p48d27f9f", "رفع")}
              </button>
              {pendingCount > 0 && <span className="lease-attachments-count aircraft-evidence-count">{pendingCount} {t(lang, "pae56c3a5", "ملف")}</span>}
             </div>
             {allFilesCount === 0 && (
              <p className="lease-attachments-empty aircraft-evidence-empty">{t(lang, "p481cd907", "لا توجد مستندات مرفوعة بعد. ارفع نسخة من السجل الفني أو تقرير الحالة أو بطاقة العمل الذي يثبت قيم العدادات عند تاريخ المرجع.")}</p>
             )}
             {allFilesCount > 0 && (
              <ul className="lease-attachments-list aircraft-evidence-list">
               {savedAttachments.map((a: any) => (
                <li key={a.versionId} className="lease-attachments-item aircraft-evidence-item">
                 <span className="lease-attachments-icon aircraft-evidence-icon"><FileText size={16}/></span>
                 <span className="lease-attachments-meta aircraft-evidence-meta">
                  <a className="lease-attachments-name aircraft-evidence-name" href={'/api/documents?version=' + encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer" dir="ltr">{a.name}</a>
                  <span className="lease-attachments-sub aircraft-evidence-sub">{(Number(a.size) / 1024).toFixed(1)} {t(lang, "p69c53e10", "ك.ب.")} · {catLabel(a.categoryId)}</span>
                 </span>
                 <a className="lease-attachments-view aircraft-evidence-view" href={'/api/documents?version=' + encodeURIComponent(a.versionId) + '&disp=inline'} target="_blank" rel="noopener noreferrer" title={t(lang, "pcfa70b3d", "المستند يُفتح في تبويب جديد")} aria-label={t(lang, "paccd4706", "استعراض المستند ") + a.name}><Eye size={13}/> {t(lang, "p40222b56", "استعراض")}</a>
                 <button type="button" className="lease-attachments-del aircraft-evidence-del" onClick={() => removeSaved(a.versionId)} title={t(lang, "p4d755c10", "حذف المستند")} aria-label={t(lang, "p9d80c5fb", "حذف المستند ") + a.name}><Trash2 size={14}/></button>
                </li>
               ))}
               {leaseFiles.map((f: File, idx: number) => (
                <li key={'pending-' + idx} className="lease-attachments-item aircraft-evidence-item">
                 <span className="lease-attachments-icon aircraft-evidence-icon"><FileText size={16}/></span>
                 <span className="lease-attachments-meta aircraft-evidence-meta">
                  <span className="lease-attachments-name aircraft-evidence-name">{f.name}</span>
                  <span className="lease-attachments-sub aircraft-evidence-sub">{(f.size / 1024).toFixed(1)} {t(lang, "p69c53e10", "ك.ب.")} · {catLabel(leaseFileCategories[idx])} · {t(lang, "p93e89f0c", "معلّق")}</span>
                 </span>
                 <button type="button" className="lease-attachments-del aircraft-evidence-del" onClick={() => removePending(idx)} title={t(lang, "p8b9e92bb", "إزالة الملف")} aria-label={t(lang, "p8b9e92bb", "إزالة الملف")}><Trash2 size={14}/></button>
                </li>
               ))}
              </ul>
             )}
             {legacyAttachments.length > 0 && (
              <div className="lease-attachments-legacy">
               <small className="hint">{t(lang, "pd80ccc87", "مرفقات بدون تصنيف (قديمة):")}</small>
               <ul className="lease-attachments-list aircraft-evidence-list">
                {legacyAttachments.map((a: any, i: number) => (
                 <li key={a.versionId || i} className="lease-attachments-item aircraft-evidence-item">
                  <span className="lease-attachments-icon aircraft-evidence-icon"><FileText size={13}/></span>
                  <span className="lease-attachments-meta aircraft-evidence-meta">
                   <a className="lease-attachments-name aircraft-evidence-name" href={'/api/documents?version=' + encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer">{a.name}</a>
                   <span className="lease-attachments-sub aircraft-evidence-sub">{(Number(a.size) / 1024).toFixed(1)} {t(lang, "pb54e9e96", "كيلوبايت")}</span>
                  </span>
                  <button type="button" className="lease-attachments-del aircraft-evidence-del" onClick={() => setForm({...form, attachments: (form.attachments || []).filter((x: any) => x.versionId !== a.versionId)})} title={t(lang, "p84b717bd", "إزالة المرفق المحفوظ")} aria-label={t(lang, "p84b717bd", "إزالة المرفق المحفوظ")}><X size={13}/></button>
                 </li>
                ))}
               </ul>
              </div>
             )}
            </>
           )}
          </>
         );
        })()}
       </div>
       <div className="hint" style={{display:'flex',gap:16,flexWrap:'wrap',marginTop:12}}><span><Wallet size={13}/> {t(lang, "p44d446db", "الرصيد الافتتاحي يمثل تراكمًا سابقًا أُدخل يدويًا.")}</span><span><Gauge size={13}/> {t(lang, "pdfb6aa4a", "التراكم اللاحق من دفتر الرحلات المسجل.")}</span><span><CalendarClock size={13}/> {t(lang, "p263dbff9", "التوقع حتى تاريخ إعادة التسليم.")}</span></div>
      </div>
     </div>
    </fieldset>
    <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?t(lang, "p89312289", "جارٍ الحفظ…"):t(lang, "p32834635", "حفظ المسودة")}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang, "pb2f71776", "إلغاء")}</button></div>
   </form>
  </section></div>
  );
}
