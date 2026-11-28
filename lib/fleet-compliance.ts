// Recommendation: AD/SB compliance and aircraft certificates — business logic.
// Uses the existing extension_items table (kind='ad_directive', 'ad_compliance', 'aircraft_certificate')
// and document_versions for certificate file storage. This follows the same pattern as
// defects, inventory, and quality items — backup/restore, access control, and audit
// trail work automatically.

import {AccessError} from './permissions';
import {BUILTIN_CERTIFICATE_TYPE_ITEMS,CUSTOM_CERTIFICATE_TYPE_PATTERN} from './certificate-types';

export const adDirectiveTypes:{id:string,label:string}[]=[
 {id:'ad',label:'توجيه إلزامي (AD)'},
 {id:'sb_mandatory',label:'لائحة خدمة إلزامية (SB)'},
];

export const adComplianceStates:{id:string,label:string}[]=[
 {id:'compliant',label:'ممتثل'},
 {id:'in_progress',label:'قيد التنفيذ'},
 {id:'overdue',label:'متجاوز الموعد'},
 {id:'not_applicable',label:'غير منطبق'},
];

// 0.18.0 — AD/SB management upgrade (international MRO practice: AMOS/TRAX model).
// Compliance execution category of the required action.
export const adComplianceCategories:{id:string,label:string}[]=[
 {id:'inspection',label:'فحص'},
 {id:'modification',label:'تعديل'},
 {id:'repair',label:'إصلاح'},
 {id:'replacement',label:'استبدال'},
 {id:'manual_revision',label:'تحديث الدلائل'},
 {id:'other',label:'أخرى'},
];

// Directive lifecycle: superseded by a later revision, or cancelled by the authority.
export const adDirectiveStates:{id:string,label:string}[]=[
 {id:'active',label:'ساري'},
 {id:'superseded',label:'مُستبدل بإصدار أحدث'},
 {id:'cancelled',label:'ملغى من الجهة المصدرة'},
];

// Forecast window consistent with the dashboard «قريب الاستحقاق» (30 days).
export const AD_DUE_SOON_DAYS=30;

// Built-in certificate type labels (single source of truth lives in
// lib/certificate-types.ts, which also powers the settings-managed list that the
// new-certificate form reads from).
export const certificateTypes:{id:string,label:string}[]=BUILTIN_CERTIFICATE_TYPE_ITEMS.map(({id,label})=>({id,label}));

// ─── Validation ───────────────────────────────────────────────────────────
const text=(v:any,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\x00-\x1f]/.test(v);
const CONTROL_CHARS=/[\x00-\x08\x0b\x0c\x0e-\x1f]/;

export function normalizeDirective(raw:any,old:any,stateOverride?:string){
 if(!raw||typeof raw!=='object')throw Error('بيانات التوجيه غير صالحة');
 const directiveNumber=(typeof raw.directiveNumber==='string'?raw.directiveNumber.trim():'');
 if(!text(directiveNumber,3,100))throw Error('رقم التوجيه مطلوب (3-100 حرف)');
 const directiveType=raw.directiveType;
 if(!adDirectiveTypes.some(t=>t.id===directiveType))throw Error('نوع التوجيه غير صالح');
 const issueDate=raw.issueDate;
 if(!text(issueDate,10,10))throw Error('تاريخ الإصدار مطلوب');
 const subject=(typeof raw.subject==='string'?raw.subject.trim():'');
 if(!text(subject,5,500))throw Error('الموضوع مطلوب (5-500 حرف)');
 const applicableModels=Array.isArray(raw.applicableModels)?raw.applicableModels.filter((m:string)=>typeof m==='string'&&m.length<=100):[];
 const complianceMethod=(typeof raw.complianceMethod==='string'?raw.complianceMethod.trim():'');
 if(!text(complianceMethod,5,2000))throw Error('طريقة الامتثال مطلوبة (5-2000 حرف)');
 const deadline=raw.deadline||'';
 if(deadline&&!text(deadline,10,10))throw Error('تاريخ الموعد النهائي غير صالح');
 const sourceReference=(typeof raw.sourceReference==='string'?raw.sourceReference.trim():'');
 if(!text(sourceReference,3,200))throw Error('مرجع المصدر مطلوب (3-200 حرف)');
 const state=adDirectiveStates.some(s=>s.id===stateOverride)?stateOverride:(old?.state||'active');
 // 0.18.0 optional management fields. Each key is included in the result only when the input
 // provides it, so records stored by 0.17.1 (without these keys) still canonical-match the
 // backup validator unchanged.
 const result:{[k:string]:any}={directiveNumber,directiveType,issueDate,subject,applicableModels,complianceMethod,deadline,sourceReference,state,code:directiveNumber};
 // 0.55.0 — مستند المصدر المرفوع: مفاتيح نسخة الوثيقة وبياناتها، تُكتب فقط عند وجود ملف مرفوع
 // (مسار multipart). مرفوضة جزئياً أو مشوهة فشل واضح لا إسقاط صامت، حتى يبقى مطابقة
 // canonical في مدقق النسخ الاحتياطي صادقة للصفوف المخزنة فعلاً.
 if(raw.fileVersionId!=null&&raw.fileVersionId!==''){
  if(typeof raw.fileVersionId!=='string')throw Error('مرجع ملف المصدر غير صالح');
  result.fileVersionId=raw.fileVersionId;
  const f=raw.file;
  if(!f||typeof f!=='object'||typeof f.name!=='string'||!f.name||typeof f.size!=='number'||typeof f.type!=='string'||typeof f.digest!=='string')throw Error('بيانات ملف المصدر غير مكتملة');
  result.file={name:f.name,size:f.size,type:f.type,digest:f.digest};
 }
 if(typeof raw.authority==='string'){const authority=raw.authority.trim();if(authority&&!text(authority,2,150))throw Error('الجهة المصدرة غير صالحة (2-150 حرف)');result.authority=authority}
 if(typeof raw.revision==='string'){const revision=raw.revision.trim();if(revision&&!text(revision,1,40))throw Error('رقم/حرف إصدار التوجيه غير صالح (1-40 حرف)');result.revision=revision}
 if(typeof raw.complianceCategory==='string'){const category=raw.complianceCategory.trim();if(category&&!adComplianceCategories.some(c=>c.id===category))throw Error('فئة الامتثال غير صالحة');result.complianceCategory=category}
 if(typeof raw.supersedesNumber==='string'){const supersedesNumber=raw.supersedesNumber.trim();if(supersedesNumber&&!text(supersedesNumber,3,100))throw Error('مرجع التوجيه الذي حُلّ محلّه غير صالح (3-100 حرف)');result.supersedesNumber=supersedesNumber}
 if(typeof raw.recurring==='boolean')result.recurring=raw.recurring;
 if(raw.recurring===true){
  const interval=Number(raw.recurringIntervalDays);
  if(!Number.isSafeInteger(interval)||interval<1||interval>36500)throw Error('مدة التكرار مطلوبة عند التوجيه التكراري (يوم واحد إلى 36500 يوم)');
  result.recurringIntervalDays=interval;
 }else if(typeof raw.recurringIntervalDays==='string'&&raw.recurringIntervalDays.trim())throw Error('حدد التوجيه كتكراري أو احذف مدة التكرار');
 return result;
}

export function normalizeCompliance(raw:any,old:any,directive:any,aircraft:any){
 if(!raw||typeof raw!=='object')throw Error('بيانات الامتثال غير صالحة');
 if(!directive)throw new AccessError('التوجيه غير موجود',404);
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 const status=raw.status;
 if(!adComplianceStates.some(s=>s.id===status))throw Error('حالة الامتثال غير صالحة');
 const complianceDate=raw.complianceDate||'';
 if(status==='compliant'&&!text(complianceDate,10,10))throw Error('تاريخ الامتثال مطلوب عند حالة «ممتثل»');
 const complianceReference=(typeof raw.complianceReference==='string'?raw.complianceReference.trim():'');
 if(status==='compliant'&&!text(complianceReference,3,200))throw Error('مرجع الامتثال مطلوب عند حالة «ممتثل»');
 const notes=(typeof raw.notes==='string'?raw.notes.trim():'');
 if(notes&&!text(notes,3,2000))throw Error('الملاحظات طويلة جداً');
 const result:{[k:string]:any}={directiveId:directive.id,aircraftId:aircraft.id,status,complianceDate,complianceReference,evidenceVersionId:raw.evidenceVersionId||'',notes,state:old?.state||'active',code:directive.id+'|'+aircraft.id};
 // 0.18.0 optional per-tail planning fields — included only when the input provides them,
 // keeping 0.17.1 stored records canonical-match the backup validator unchanged.
 // Strict ISO calendar dates (YYYY-MM-DD) — stricter than the legacy deadline check on purpose;
 // legacy fields keep their original validation so stored records stay canonical-match.
 const validIsoDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
 if(typeof raw.plannedDate==='string'){const plannedDate=raw.plannedDate.trim();if(plannedDate&&!validIsoDate(plannedDate))throw Error('التاريخ المخطط غير صالح');result.plannedDate=plannedDate}
 if(typeof raw.dueDate==='string'){const dueDate=raw.dueDate.trim();if(dueDate&&!validIsoDate(dueDate))throw Error('استحقاق الطائرة غير صالح');result.dueDate=dueDate}
 return result;
}

// ─── 0.18.0 Compliance forecasting & lifecycle (international MRO model) ──
const isoDate=(v:any)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
export function addDays(iso:string,days:number):string{const t=Date.parse(iso);if(!Number.isFinite(t))return '';return new Date(t+days*86400000).toISOString().slice(0,10)}
export function daysBetween(fromIso:string,toIso:string):number{const f=Date.parse(fromIso),t=Date.parse(toIso);if(!Number.isFinite(f)||!Number.isFinite(t))return 0;return Math.round((t-f)/86400000)}

/** Model effectivity: an empty applicableModels list applies to the whole fleet. */
export function directiveApplies(directive:any,aircraftModel:string):boolean{
 const models=Array.isArray(directive?.data?.applicableModels)?directive.data.applicableModels:[];
 if(!models.length)return true;
 const normalized=String(aircraftModel||'').trim().toUpperCase();
 if(!normalized)return false;
 return models.some((m:string)=>String(m).trim().toUpperCase()===normalized);
}

/**
 * Computed due state for one directive×aircraft cell, independent of the stored
 * status so repetitive ADs and passed deadlines surface automatically:
 *  - compliant + repetitive → next due from last compliance date + interval;
 *  - open cell → per-tail dueDate, then plannedDate, then directive deadline.
 * Returns {dueState:'ok'|'due_soon'|'overdue'|null,nextDueDate,basis}.
 */
export function complianceForecast(directive:any,comp:any,today:string):{dueState:'ok'|'due_soon'|'overdue'|null,nextDueDate:string|null,basis:string}{
 const due=(ref:string,label:string):{dueState:'ok'|'due_soon'|'overdue'|null,nextDueDate:string|null,basis:string}=>{
  const diff=daysBetween(today,ref);
  // The reference date stays visible even when overdue — regulators expect the missed date.
  if(diff<0)return{dueState:'overdue',nextDueDate:ref,basis:label};
  if(diff<=AD_DUE_SOON_DAYS)return{dueState:'due_soon',nextDueDate:ref,basis:label};
  return{dueState:'ok',nextDueDate:ref,basis:label};
 };
 const state=directive?.state||'active';
 const status=comp?.status||'';
 if(state!=='active')return{dueState:null,nextDueDate:null,basis:''};
 if(status==='not_applicable')return{dueState:null,nextDueDate:null,basis:''};
 if(status==='compliant'){
  if(directive?.data?.recurring===true&&Number.isSafeInteger(directive.data.recurringIntervalDays)&&isoDate(comp.complianceDate)){
   const nextDue=addDays(comp.complianceDate,directive.data.recurringIntervalDays);
   return due(nextDue,'تكراري — الدورة القادمة');
  }
  return{dueState:'ok',nextDueDate:null,basis:''};
 }
 if(isoDate(comp?.dueDate))return due(comp.dueDate,'استحقاق الطائرة');
 if(status==='in_progress'&&isoDate(directive?.data?.deadline))return due(directive.data.deadline,'الموعد النهائي');
 if(isoDate(comp?.plannedDate))return due(comp.plannedDate,'التاريخ المخطط');
 if(isoDate(directive?.data?.deadline))return due(directive.data.deadline,'الموعد النهائي');
 return{dueState:null,nextDueDate:null,basis:''};
}

/** Fleet-wide counters for the active matrix, matching the computed forecasts. */
export function adMatrixSummary(matrix:any[]):{total:number,compliant:number,inProgress:number,overdue:number,dueSoon:number,notApplicable:number,pending:number,archived:number}{
 let compliant=0,inProgress=0,overdue=0,dueSoon=0,notApplicable=0,pending=0,total=0;
 for(const row of matrix||[])for(const cell of row?.aircraft||[]){
  total++;
  const status=cell.compliance?.status||'';
  const f=cell.forecast||{dueState:null};
  if(status==='overdue'||f.dueState==='overdue')overdue++;
  else if(f.dueState==='due_soon')dueSoon++;
  else if(status==='compliant')compliant++;
  else if(status==='in_progress')inProgress++;
  else if(status==='not_applicable')notApplicable++;
  else pending++;
 }
 const archived=(matrix||[]).filter((row:any)=>row.directive?.state&&row.directive.state!=='active').length;
 return{total,compliant,inProgress,overdue,dueSoon,notApplicable,pending,archived};
}

const csvCell=(v:any)=>{const s=String(v??'');return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};

/** Regulator-facing CSV of the compliance matrix (UTF-8 BOM, CRLF). */
export function adMatrixCsv(matrix:any[],aircraftList:any[],types:{id:string,label:string}[],categories:{id:string,label:string}[]):string{
 const typeLabel=(id:string)=>types.find(t=>t.id===id)?.label||id;
 const categoryLabel=(id:string)=>categories.find(c=>c.id===id)?.label||id;
 const statusLabel=(id:string)=>adComplianceStates.find(s=>s.id===id)?.label||'';
 const dueLabel:(Record<string,string>)={overdue:'متجاوز الموعد',due_soon:'قريب الاستحقاق',ok:'منتظم'};
 const nameOf=(id:string)=>aircraftList.find((p:any)=>p.id===id)?.name||id;
 const modelOf=(id:string)=>aircraftList.find((p:any)=>p.id===id)?.model||'';
 const header=['رقم التوجيه','النوع','الجهة المصدرة','الإصدار','فئة الامتثال','حل محل','تاريخ الإصدار','الموعد النهائي','تكراري','مدة التكرار (يوم)','الاستحقاق القادم','الطائرة','الطراز','حالة الامتثال','حالة الاستحقاق','تاريخ الامتثال','التاريخ المخطط','استحقاق الطائرة','مرجع الامتثال','ملاحظات'];
 const lines=[header.map(csvCell).join(',')];
 for(const row of matrix||[]){
  const d=row.directive?.data||{};
  for(const cell of row?.aircraft||[]){
   const comp=cell.compliance||{};
   const forecast=cell.forecast||{};
   lines.push([
    d.directiveNumber,typeLabel(d.directiveType),d.authority||'',d.revision||'',categoryLabel(d.complianceCategory||''),d.supersedesNumber||'',d.issueDate||'',d.deadline||'',
    d.recurring===true?'نعم':'لا',d.recurringIntervalDays??'',forecast.nextDueDate||'',
    nameOf(cell.aircraft?.id),modelOf(cell.aircraft?.id),
    statusLabel(comp.status),forecast.dueState?dueLabel[forecast.dueState]||'':'',
    comp.complianceDate||'',comp.plannedDate||'',comp.dueDate||'',comp.complianceReference||'',comp.notes||''
   ].map(csvCell).join(','));
  }
 }
 return '\uFEFF'+lines.join('\r\n')+'\r\n';
}

// ─── Certificate file upload security ─────────────────────────────────────
export const ALLOWED_CERT_FILE_TYPES=['application/pdf','image/jpeg','image/png'];
export const ALLOWED_CERT_FILE_EXTENSIONS=['.pdf','.jpg','.jpeg','.png'];
export const MAX_CERT_FILE_SIZE=10*1024*1024; // 10 MB

export function validateCertFile(file:{name:string;type:string;size:number}){
 if(!file.name||typeof file.name!=='string')throw Error('اسم الملف غير صالح');
 // Sanitize: remove path separators, control chars, and collapse dots
 const sanitized=file.name.replace(/[\/\\]/g,'').replace(CONTROL_CHARS,'').replace(/\.{2,}/g,'.').trim();
 if(!sanitized||sanitized.length>200)throw Error('اسم الملف غير صالح أو طويل جداً');
 const ext=sanitized.toLowerCase().match(/\.[^.]+$/);
 if(!ext||!ALLOWED_CERT_FILE_EXTENSIONS.includes(ext[0]))throw Error('نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG');
 if(!ALLOWED_CERT_FILE_TYPES.includes(file.type))throw Error('نوع المحتوى غير مسموح');
 if(file.size<=0)throw Error('الملف فارغ');
 if(file.size>MAX_CERT_FILE_SIZE)throw Error('حجم الملف يتجاوز 10 ميجابايت');
 return sanitized;
}

// ─── Type-aware expiry requirement ────────────────────────────────────────
// Certificate types that legally require periodic renewal — their expiry date is
// mandatory at entry (CofR, insurance policy, radio station license). CofA and
// noise certificates normally carry no expiry, and 'other' stays optional.
// Enforced by the certificates API route at WRITE time via certificateExpiryError.
// Deliberately NOT part of normalizeCertificate, so backup restore keeps
// validating legacy rows (saved before this rule) without breaking.
export const CERTIFICATES_REQUIRING_EXPIRY=['cofr','insurance','radio_license'];
// managedItems (optional) carries the settings-managed list so CUSTOM types marked
// «يتطلب تاريخ انتهاء» are enforced exactly like the built-in renewable documents.
// When the caller passes the managed list, a listed type with requiresExpiry=false
// (e.g. a custom informational document) bypasses the rule even if its id would
// otherwise collide with a built-in default; when the list is absent (backup
// restore, legacy callers) the built-in defaults apply.
export function certificateExpiryError(certificateType:string,expiryDate:string,managedItems?:{id:string,requiresExpiry:boolean}[]):string{
 const managed=managedItems?.find(i=>i&&i.id===certificateType);
 if(managed? !managed.requiresExpiry : !CERTIFICATES_REQUIRING_EXPIRY.includes(certificateType))return'';
 if(typeof expiryDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(expiryDate))return'';
 return 'تاريخ الانتهاء مطلوب لهذا النوع من الشهادات لأنه يتطلب تجديدًا دوريًا (التسجيل / التأمين / رخصة الراديو)';
}

 export function normalizeCertificate(raw:any,old:any,aircraft:any){
 if(!raw||typeof raw!=='object')throw Error('بيانات الشهادة غير صالحة');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 const certificateType=raw.certificateType;
 // Accepts built-in ids plus settings-managed custom ids (custom_*). The write API
 // additionally enforces the managed list (existence + activation) before calling
 // this validator; staying permissive here keeps backup restore working for rows
 // whose custom type was later removed from the managed list.
 if(!certificateTypes.some(t=>t.id===certificateType)&&!CUSTOM_CERTIFICATE_TYPE_PATTERN.test(String(certificateType||'')))throw Error('نوع الشهادة غير صالح');
 const certificateNumber=(typeof raw.certificateNumber==='string'?raw.certificateNumber.trim():'');
 if(certificateNumber&&!text(certificateNumber,3,100))throw Error('رقم الشهادة غير صالح');
 const issueDate=raw.issueDate||'';
 if(issueDate&&!text(issueDate,10,10))throw Error('تاريخ الإصدار غير صالح');
 const expiryDate=raw.expiryDate||'';
 if(expiryDate&&!text(expiryDate,10,10))throw Error('تاريخ الانتهاء غير صالح');
 if(issueDate&&expiryDate&&expiryDate<issueDate)throw Error('تاريخ الانتهاء قبل الإصدار');
 const issuingAuthority=(typeof raw.issuingAuthority==='string'?raw.issuingAuthority.trim():'');
 if(issuingAuthority&&!text(issuingAuthority,3,200))throw Error('جهة الإصدار غير صالحة');
 const notes=(typeof raw.notes==='string'?raw.notes.trim():'');
 if(notes&&!text(notes,3,2000))throw Error('الملاحظات طويلة جداً');
 const fileVersionId=raw.fileVersionId||old?.data?.fileVersionId||'';
 return {aircraftId:aircraft.id,certificateType,certificateNumber,issueDate,expiryDate,issuingAuthority,notes,fileVersionId,state:old?.state||'active',code:aircraft.id+'|'+certificateType+'|'+(old?.data?.version||1)};
 }

// Compute certificate status based on expiry date; an empty expiry is NOT
// 'valid' — it is an incomplete record the summary strip asks the user to fix.
export function certificateStatus(expiryDate:string):{id:string,label:string}{
 if(!expiryDate)return{id:'no_expiry',label:'بلا تاريخ انتهاء'};
 const now=new Date().toISOString().slice(0,10);
 const daysUntil=(Date.parse(expiryDate)-Date.parse(now))/86400000;
 if(daysUntil<0)return{id:'expired',label:'منتهي'};
 if(daysUntil<=30)return{id:'expiring_soon',label:'قريب الانتهاء'};
 return{id:'valid',label:'ساري'};
}
