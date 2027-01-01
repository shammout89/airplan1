// Recommendation: AD/SB compliance and aircraft certificates — business logic.
// Uses the existing extension_items table (kind='ad_directive', 'ad_compliance', 'aircraft_certificate')
// and document_versions for certificate file storage. This follows the same pattern as
// defects, inventory, and quality items — backup/restore, access control, and audit
// trail work automatically.

import {AccessError} from './permissions';
import { t } from './i18n';
import type { Lang } from './i18n';
import {BUILTIN_CERTIFICATE_TYPE_ITEMS,CUSTOM_CERTIFICATE_TYPE_PATTERN} from './certificate-types';
import {certificateIssueDateError,certificateExpiryDateError,certificateEffectiveDateError} from './certificate-issue-date';

export const adDirectiveTypes:{id:string,label:string}[]=[
 {id:'ad',label:'توجيه إلزامي (AD)'},
 {id:'sb_mandatory',label:'لائحة خدمة إلزامية (SB)'},
];

export const adComplianceStates:{id:string,label:string}[]=[
 {id:'compliant',label:'ممتثل'},
 {id:'partially_complied',label:'ممتثل جزئياً'},
 {id:'in_progress',label:'قيد التنفيذ'},
 {id:'overdue',label:'متجاوز الموعد'},
 {id:'pending',label:'بانتظار التصنيف'},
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

// Forecast windows consistent with the dashboard «قريب الاستحقاق» (30 days) and
// with the maintenance-planning engine (lib/due.ts: 100 FH / 50 FC). Same numbers,
// so repetitive ADs surface «قريب الاستحقاق» at the same threshold as repetitive tasks.
export const AD_DUE_SOON_DAYS=30;
export const AD_DUE_SOON_HOURS=100;
export const AD_DUE_SOON_CYCLES=50;
// Upper bounds matching the aircraft counters accepted by lib/recurrence.ts (counter()).
export const AD_RECURRING_INTERVAL_MAX=1_000_000;

// Built-in certificate type labels (single source of truth lives in
// lib/certificate-types.ts, which also powers the settings-managed list that the
// new-certificate form reads from).
export const certificateTypes:{id:string,label:string}[]=BUILTIN_CERTIFICATE_TYPE_ITEMS.map(({id,label})=>({id,label}));

// ─── Validation ───────────────────────────────────────────────────────────
// Control characters except tab (\x09), line feed (\x0a) and carriage return (\x0d):
// textarea fields keep their line breaks, while other control characters stay rejected.
const CONTROL_CHARS=/[\x00-\x08\x0b\x0c\x0e-\x1f]/;
const text=(v:any,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!CONTROL_CHARS.test(v);

export function normalizeDirective(raw:any,old:any,stateOverride?:string){
 if(!raw||typeof raw!=='object')throw Error('بيانات التوجيه غير صالحة');
 const directiveNumber=(typeof raw.directiveNumber==='string'?raw.directiveNumber.trim():'');
 if(!text(directiveNumber,3,100))throw Error('رقم التوجيه مطلوب (3-100 حرف)');
 const directiveType=raw.directiveType;
 if(!adDirectiveTypes.some(t=>t.id===directiveType))throw Error('نوع التوجيه غير صالح');
 const issueDate=raw.issueDate;
 if(!text(issueDate,10,10))throw Error('تاريخ الإصدار مطلوب');
 // 0.70.0 — تاريخ السريان (مختلف عن تاريخ الإصدار): اختياري، ISO 10 أحرف
 let effectiveDate='';
 if(raw.effectiveDate!=null&&String(raw.effectiveDate).trim()!==''){const v=String(raw.effectiveDate).trim();if(!text(v,10,10))throw Error('تاريخ السريان غير صالح');effectiveDate=v}
 const subject=(typeof raw.subject==='string'?raw.subject.trim():'');
 if(!text(subject,5,500))throw Error('الموضوع مطلوب (5-500 حرف)');
 const applicableModels=Array.isArray(raw.applicableModels)?raw.applicableModels.filter((m:string)=>typeof m==='string'&&m.length<=100):[];
 // 0.69.x — verified model master-data references. Each selected model may carry
 // the catalog variant id it was chosen from, so effectivity follows the aircraft
 // card's catalog reference and survives a variant rename. The key is written only
 // when present, so records saved before this version keep their canonical form in
 // the backup validator. A reference must point at a listed model; stray entries
 // are refused instead of being stored silently.
 const modelRefs:{id:string,name:string}[]=[];
 if(raw.applicableModelRefs!=null){
  if(!Array.isArray(raw.applicableModelRefs))throw Error('مراجع الطرازات المنطبقة غير صالحة');
  if(raw.applicableModelRefs.length>100)throw Error('عدد مراجع الطرازات المنطبقة كبير جداً');
  const seenRefs=new Set<string>();
  for(const item of raw.applicableModelRefs){
   if(!item||typeof item!=='object'||Array.isArray(item))throw Error('مرجع طراز منطبق غير صالح');
   const id=typeof (item as any).id==='string'?(item as any).id.trim():'';
   const name=typeof (item as any).name==='string'?(item as any).name.trim():'';
   if(!text(id,1,100)||!text(name,1,100))throw Error('مرجع طراز منطبق غير صالح');
   if(!applicableModels.includes(name))throw Error('مرجع الطراز يجب أن يطابق طرازاً منطبقاً محدداً');
   if(seenRefs.has(id))continue;
   seenRefs.add(id);modelRefs.push({id,name});
  }
 }
 const complianceMethod=(typeof raw.complianceMethod==='string'?raw.complianceMethod.trim():'');
 if(!text(complianceMethod,5,2000))throw Error('طريقة الامتثال مطلوبة (5-2000 حرف)');
 const deadline=raw.deadline||'';
 if(deadline&&!text(deadline,10,10))throw Error('تاريخ الموعد النهائي غير صالح');
 const sourceReference=(typeof raw.sourceReference==='string'?raw.sourceReference.trim():'');
 if(!text(sourceReference,3,200))throw Error('مرجع المصدر مطلوب (3-200 حرف)');
 // 0.70.0 — حقول فنية إضافية (اختيارية، تُكتب فقط при توفرها)
 const unsafeCondition=(typeof raw.unsafeCondition==='string'?raw.unsafeCondition.trim():'');
 if(unsafeCondition&&!text(unsafeCondition,3,4000))throw Error('وصف الحالة غير الآمنة غير صالح (3-4000 حرف)');
 const affectedComponents=(typeof raw.affectedComponents==='string'?raw.affectedComponents.trim():'');
 if(affectedComponents&&!text(affectedComponents,1,500))throw Error('المكونات المتأثرة غير صالحة (1-500 حرف)');
 const partNumbers=(typeof raw.partNumbers==='string'?raw.partNumbers.trim():'');
 if(partNumbers&&!text(partNumbers,1,500))throw Error('أرقام القطع (P/N) غير صالحة (1-500 حرف)');
 const serialNumbers=(typeof raw.serialNumbers==='string'?raw.serialNumbers.trim():'');
 if(serialNumbers&&!text(serialNumbers,1,1000))throw Error('الأرقام التسلسلية (S/N) غير صالحة (1-1000 حرف)');
 const serviceBulletinRef=(typeof raw.serviceBulletinRef==='string'?raw.serviceBulletinRef.trim():'');
 if(serviceBulletinRef&&!text(serviceBulletinRef,1,200))throw Error('مرجع النشرة الفنية غير صالح (1-200 حرف)');
 const complianceRequirements=(typeof raw.complianceRequirements==='string'?raw.complianceRequirements.trim():'');
 if(complianceRequirements&&!text(complianceRequirements,3,8000))throw Error('متطلبات التنفيذ غير صالحة (3-8000 حرف)');
 const amoc=(typeof raw.amoc==='string'?raw.amoc.trim():'');
 if(amoc&&!text(amoc,3,4000))throw Error('AMOC غير صالح (3-4000 حرف)');
 // 0.73.0 — Phase 1 new directive fields (optional, written only when provided).
 const adCategory=(typeof raw.adCategory==='string'?raw.adCategory.trim():'');
 if(adCategory&&!['emergency','non_emergency'].includes(adCategory))throw Error('تصنيف التوجيه غير صالح (emergency/non_emergency)');
 const mandatoryLevel=(typeof raw.mandatoryLevel==='string'?raw.mandatoryLevel.trim():'');
 if(mandatoryLevel&&!['mandatory','recommended'].includes(mandatoryLevel))throw Error('مستوى الإلزام غير صالح (mandatory/recommended)');
 const mandatoryBasis=(typeof raw.mandatoryBasis==='string'?raw.mandatoryBasis.trim():'');
 if(mandatoryBasis&&!text(mandatoryBasis,3,2000))throw Error('أساس الإلزام غير صالح (3-2000 حرف)');
 const applicabilityDetails=(typeof raw.applicabilityDetails==='string'?raw.applicabilityDetails.trim():'');
 if(applicabilityDetails&&!text(applicabilityDetails,3,4000))throw Error('تفاصيل الانطباق غير صالحة (3-4000 حرف)');
 // Imported PDFs with complex applicability keep an explicit unverified flag so
 // effectivity asks for manual scope review instead of treating the whole fleet.
 // The key is written only when true, so older records keep their canonical form.
 const applicabilityUnverified=raw.applicabilityUnverified;
 if(applicabilityUnverified!=null&&typeof applicabilityUnverified!=='boolean')throw Error('حالة التحقق من الانطباق غير صالحة');
 const effectivityReference=(typeof raw.effectivityReference==='string'?raw.effectivityReference.trim():'');
 if(effectivityReference&&!text(effectivityReference,3,500))throw Error('مرجع الفاعلية غير صالح (3-500 حرف)');
 const terminatingAction=(typeof raw.terminatingAction==='string'?raw.terminatingAction.trim():'');
 if(terminatingAction&&!text(terminatingAction,3,4000))throw Error('الإجراء المُنهي غير صالح (3-4000 حرف)');
 const relationshipType=(typeof raw.relationshipType==='string'?raw.relationshipType.trim():'');
 if(relationshipType&&!['revises','supersedes','cancels','none'].includes(relationshipType))throw Error('نوع العلاقة غير صالح (revises/supersedes/cancels/none)');
 const revisesId=(typeof raw.revisesId==='string'?raw.revisesId.trim():'');
 if(revisesId&&!text(revisesId,1,100))throw Error('مرجع الإصدار المُراجع غير صالح');
 let revisionDate='';
 if(raw.revisionDate!=null&&String(raw.revisionDate).trim()!==''){const v=String(raw.revisionDate).trim();if(!text(v,10,10))throw Error('تاريخ الإصدار (revision) غير صالح');revisionDate=v}
 const revisionImpact=(typeof raw.revisionImpact==='string'?raw.revisionImpact.trim():'');
 if(revisionImpact&&!text(revisionImpact,3,4000))throw Error('أثر الإصدار غير صالح (3-4000 حرف)');
 const applicabilityScope=(typeof raw.applicabilityScope==='string'?raw.applicabilityScope.trim():'');
 if(applicabilityScope&&!['aircraft','engine','component','all'].includes(applicabilityScope))throw Error('نطاق الانطباق غير صالح (aircraft/engine/component/all)');
 const dueEvaluationMethod=(typeof raw.dueEvaluationMethod==='string'?raw.dueEvaluationMethod.trim():'');
 if(dueEvaluationMethod&&!['any','all','calendar_only','counter_only'].includes(dueEvaluationMethod))throw Error('طريقة تقييم الاستحقاق غير صالحة (any/all/calendar_only/counter_only)');
 const dueEvaluationMethodSource=(typeof raw.dueEvaluationMethodSource==='string'?raw.dueEvaluationMethodSource.trim():'');
 if(dueEvaluationMethodSource&&!text(dueEvaluationMethodSource,3,500))throw Error('مصدر طريقة تقييم الاستحقاق غير صالح (3-500 حرف)');
 const dueEvaluationMethodReviewedBy=(typeof raw.dueEvaluationMethodReviewedBy==='string'?raw.dueEvaluationMethodReviewedBy.trim():'');
 if(dueEvaluationMethodReviewedBy&&!text(dueEvaluationMethodReviewedBy,1,150))throw Error('المسؤول عن مراجعة طريقة التقييم غير صالح');
 let dueEvaluationMethodReviewedAt='';
 if(raw.dueEvaluationMethodReviewedAt!=null&&String(raw.dueEvaluationMethodReviewedAt).trim()!==''){const v=String(raw.dueEvaluationMethodReviewedAt).trim();if(!text(v,10,10))throw Error('تاريخ مراجعة طريقة التقييم غير صالح');dueEvaluationMethodReviewedAt=v}
 const dueEvaluationMethodConfirmed=raw.dueEvaluationMethodConfirmed===true;
 // gracePeriod array: [{value, unit, source}], at most one per unit
 const gracePeriod:any[]=[];
 if(raw.gracePeriod!=null){
  if(!Array.isArray(raw.gracePeriod))throw Error('فترة السماح غير صالحة (يجب أن تكون مصفوفة)');
  const seenUnits=new Set<string>();
  for(const g of raw.gracePeriod){
   if(!g||typeof g!=='object'||Array.isArray(g))throw Error('عنصر فترة السماح غير صالح');
   const value=Number(g.value);const unit=String(g.unit||'').trim();const source=String(g.source||'').trim();
   if(!Number.isFinite(value)||value<0)throw Error('قيمة فترة السماح غير صالحة');
   if(!['days','hours','cycles'].includes(unit))throw Error('وحدة فترة السماح غير صالحة (days/hours/cycles)');
   if(seenUnits.has(unit))throw Error('تكرار وحدة فترة السماح غير مسموح');
   seenUnits.add(unit);
   if(!text(source,3,500))throw Error('مصدر فترة السماح مطلوب (3-500 حرف)');
   gracePeriod.push({value,unit,source});
  }
 }
 const applicableComponentTypes=Array.isArray(raw.applicableComponentTypes)?raw.applicableComponentTypes.filter((x:any)=>typeof x==='string'&&x.length<=100):[];
 const applicablePartNumbers=Array.isArray(raw.applicablePartNumbers)?raw.applicablePartNumbers.filter((x:any)=>typeof x==='string'&&x.length<=100):[];
 const applicableSerialNumbers=Array.isArray(raw.applicableSerialNumbers)?raw.applicableSerialNumbers.filter((x:any)=>typeof x==='string'&&x.length<=100):[];
 const applicableTails=Array.isArray(raw.applicableTails)?raw.applicableTails.filter((x:any)=>typeof x==='string'&&x.length<=100):[];
 const applicableConfigurations=Array.isArray(raw.applicableConfigurations)?raw.applicableConfigurations.filter((x:any)=>typeof x==='string'&&x.length<=100):[];
 // initial compliance limits
 const icDays=raw.initialComplianceDays==null||String(raw.initialComplianceDays).trim()===''?null:Number(raw.initialComplianceDays);
 if(icDays!=null){if(!Number.isSafeInteger(icDays)||icDays<0||icDays>36500)throw Error('الحد الأول (أيام) غير صالح');}
 const icHours=raw.initialComplianceHours==null||String(raw.initialComplianceHours).trim()===''?null:Number(raw.initialComplianceHours);
 if(icHours!=null){if(!Number.isFinite(icHours)||icHours<0||icHours>AD_RECURRING_INTERVAL_MAX)throw Error('الحد الأول (ساعات) غير صالح');}
 const icCycles=raw.initialComplianceCycles==null||String(raw.initialComplianceCycles).trim()===''?null:Number(raw.initialComplianceCycles);
 if(icCycles!=null){if(!Number.isSafeInteger(icCycles)||icCycles<0||icCycles>AD_RECURRING_INTERVAL_MAX)throw Error('الحد الأول (دورات) غير صالح');}
 let icDate='';
 if(raw.initialComplianceDate!=null&&String(raw.initialComplianceDate).trim()!==''){const v=String(raw.initialComplianceDate).trim();if(!text(v,10,10))throw Error('تاريخ الحد الأول غير صالح');icDate=v}
 const icBasis=(typeof raw.initialComplianceBasis==='string'?raw.initialComplianceBasis.trim():'');
 if(icBasis&&!['effective_date','fixed_date','counter'].includes(icBasis))throw Error('أساس الحد الأول غير صالح');
 const state=adDirectiveStates.some(s=>s.id===stateOverride)?stateOverride:(old?.state||'active');
 // 0.18.0 optional management fields. Each key is included in the result only when the input
 // provides it, so records stored by 0.17.1 (without these keys) still canonical-match the
 // backup validator unchanged.
 const result:{[k:string]:any}={directiveNumber,directiveType,issueDate,subject,applicableModels,complianceMethod,deadline,sourceReference,state,code:directiveNumber};
 if(modelRefs.length)result.applicableModelRefs=modelRefs;
 // 0.70.0 — حقول فنية إضافية تُكتب فقط عند توفرها
 if(effectiveDate)result.effectiveDate=effectiveDate;
 if(unsafeCondition)result.unsafeCondition=unsafeCondition;
 if(affectedComponents)result.affectedComponents=affectedComponents;
 if(partNumbers)result.partNumbers=partNumbers;
 if(serialNumbers)result.serialNumbers=serialNumbers;
 if(serviceBulletinRef)result.serviceBulletinRef=serviceBulletinRef;
 if(complianceRequirements)result.complianceRequirements=complianceRequirements;
 if(amoc)result.amoc=amoc;
 // 0.73.0 — Phase 1 new directive fields (written only when provided)
 if(adCategory)result.adCategory=adCategory;
 if(mandatoryLevel)result.mandatoryLevel=mandatoryLevel;
 if(mandatoryBasis)result.mandatoryBasis=mandatoryBasis;
 if(applicabilityDetails)result.applicabilityDetails=applicabilityDetails;
 if(applicabilityUnverified===true)result.applicabilityUnverified=true;
 if(effectivityReference)result.effectivityReference=effectivityReference;
 if(terminatingAction)result.terminatingAction=terminatingAction;
 if(relationshipType)result.relationshipType=relationshipType;
 if(revisesId)result.revisesId=revisesId;
 if(revisionDate)result.revisionDate=revisionDate;
 if(revisionImpact)result.revisionImpact=revisionImpact;
 if(applicabilityScope)result.applicabilityScope=applicabilityScope;
 if(dueEvaluationMethod)result.dueEvaluationMethod=dueEvaluationMethod;
 if(dueEvaluationMethodSource)result.dueEvaluationMethodSource=dueEvaluationMethodSource;
 if(dueEvaluationMethodReviewedBy)result.dueEvaluationMethodReviewedBy=dueEvaluationMethodReviewedBy;
 if(dueEvaluationMethodReviewedAt)result.dueEvaluationMethodReviewedAt=dueEvaluationMethodReviewedAt;
 if(raw.dueEvaluationMethodConfirmed!=null)result.dueEvaluationMethodConfirmed=dueEvaluationMethodConfirmed;
 if(gracePeriod.length)result.gracePeriod=gracePeriod;
 if(applicableComponentTypes.length)result.applicableComponentTypes=applicableComponentTypes;
 if(applicablePartNumbers.length)result.applicablePartNumbers=applicablePartNumbers;
 if(applicableSerialNumbers.length)result.applicableSerialNumbers=applicableSerialNumbers;
 if(applicableTails.length)result.applicableTails=applicableTails;
 if(applicableConfigurations.length)result.applicableConfigurations=applicableConfigurations;
 if(icDays!=null)result.initialComplianceDays=icDays;
 if(icHours!=null)result.initialComplianceHours=Math.round(icHours*1e6)/1e6;
 if(icCycles!=null)result.initialComplianceCycles=icCycles;
 if(icDate)result.initialComplianceDate=icDate;
 if(icBasis)result.initialComplianceBasis=icBasis;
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
 // Provenance: which managed AD source feed produced this directive (written only when provided).
 if(typeof raw.sourceProviderId==='string'){const v=raw.sourceProviderId.trim();if(v&&!/^[A-Za-z0-9_-]{1,60}$/.test(v))throw Error('معرّف مصدر المنشور غير صالح');if(v)result.sourceProviderId=v}
 if(typeof raw.sourceProviderName==='string'){const v=raw.sourceProviderName.trim();if(v&&!text(v,2,120))throw Error('اسم مصدر المنشور غير صالح (2-120 حرف)');if(v)result.sourceProviderName=v}
 if(typeof raw.revision==='string'){const revision=raw.revision.trim();if(revision&&!text(revision,1,40))throw Error('رقم/حرف إصدار التوجيه غير صالح (1-40 حرف)');result.revision=revision}
 if(typeof raw.complianceCategory==='string'){const category=raw.complianceCategory.trim();if(category&&!adComplianceCategories.some(c=>c.id===category))throw Error('فئة الامتثال غير صالحة');result.complianceCategory=category}
 if(typeof raw.supersedesNumber==='string'){const supersedesNumber=raw.supersedesNumber.trim();if(supersedesNumber&&!text(supersedesNumber,3,100))throw Error('مرجع التوجيه الذي حُلّ محلّه غير صالح (3-100 حرف)');result.supersedesNumber=supersedesNumber}
 if(typeof raw.supersedesId==='string'){const supersedesId=raw.supersedesId.trim();if(supersedesId&&!text(supersedesId,1,100))throw Error('مرجع التوجيه (ID) الذي حُلّ محلّه غير صالح');result.supersedesId=supersedesId}
 if(typeof raw.recurring==='boolean')result.recurring=raw.recurring;
 // 0.60.0 — انطباق MSN (رقم الهيكل): التوجيهات الحقيقية تحدد مجال تسلسلي لا طرازاً فقط.
 // الحدّان يُكتبان معاً أو لا يُكتبان؛ المفاتيح تُضاف فقط عند وجودها فتبقى سجلات ما قبل
 // 0.60.0 مطابقة canonical في مدقق النسخ الاحتياطي.
 const msnInput=(v:any,label:string)=>{if(v==null||String(v).trim()==='')return null;const n=Number(String(v).trim());if(!Number.isSafeInteger(n)||n<0||n>1e9)throw Error(label+' غير صالح (رقم صحيح بين 0 و1,000,000,000)');return n};
 const msnFrom=msnInput(raw.msnFrom,'بداية مجال MSN'),msnTo=msnInput(raw.msnTo,'نهاية مجال MSN');
 if((msnFrom==null)!==(msnTo==null))throw Error('مجال MSN يحتاج الحدّين معاً (من/إلى)');
 if(msnFrom!=null&&msnTo!=null){if(msnFrom>msnTo)throw Error('بداية مجال MSN يجب ألا تتجاوز نهايته');result.msnFrom=msnFrom;result.msnTo=msnTo}
 // 0.56.0 — أساس الاستحقاق التكراري: تقويمي (أيام) + ساعات طيران + دورات، بنفس نمط خطة
 // الصيانة (lib/recurrence.ts). كل بُعد اختياري، ويكفي بُعد واحد على الأقل عند التكراري.
 // الدلالة الموحدة مع الواجهة: القيمة 0 تعني «غير مفعّل» (غياب البُعد) وليست خطأ —
 // الواجهة ترسل 0 للحقول الفارغة دائماً كما في recurringIntervalDays منذ 0.18.0.
 // المفاتيح تُكتب فقط عند توفرها بفاعلية فتبقى سجلات 0.55.0 والأقدم مطابقة canonical
 // في مدقق النسخ الاحتياطي.
 const present=(v:any)=>v!=null&&String(v).trim()!=='';
 const disabled=(v:any)=>present(v)&&Number(v)===0;
 const active=(v:any)=>present(v)&&!disabled(v);
 if(raw.recurring===true){
  let hasCalendar=false,hasHours=false,hasCycles=false;
  if(active(raw.recurringIntervalDays)){
   const interval=Number(raw.recurringIntervalDays);
   if(!Number.isSafeInteger(interval)||interval<1||interval>36500)throw Error('مدة التكرار اليومية غير صالحة (يوم واحد إلى 36500 يوم)');
   result.recurringIntervalDays=interval;hasCalendar=true;
  }
  if(active(raw.recurringIntervalHours)){
   const hours=Number(raw.recurringIntervalHours);
   if(!Number.isFinite(hours)||hours<1||hours>AD_RECURRING_INTERVAL_MAX)throw Error('فاصل الساعات غير صالح (ساعة واحدة إلى مليون ساعة)');
   result.recurringIntervalHours=Math.round(hours*1e6)/1e6;hasHours=true;
  }
  if(active(raw.recurringIntervalCycles)){
   const cycles=Number(raw.recurringIntervalCycles);
   if(!Number.isSafeInteger(cycles)||cycles<1||cycles>AD_RECURRING_INTERVAL_MAX)throw Error('فاصل الدورات غير صالح (دورة واحدة إلى مليون دورة)');
   result.recurringIntervalCycles=cycles;hasCycles=true;
  }
  if(!hasCalendar&&!hasHours&&!hasCycles)throw Error('التوجيه التكراري يحتاج بُعد تكرار واحداً على الأقل (أيام / ساعات / دورات)');
 }else if(active(raw.recurringIntervalDays)||active(raw.recurringIntervalHours)||active(raw.recurringIntervalCycles))throw Error('حدد التوجيه كتكراري أو احذف مدة التكرار');
 return result;
}

/** Planning helper: derive plannedDate and dueDate from a directive's initial compliance limits
 * (days/hours/cycles) and the aircraft's current counters. Returns empty strings when no
 * limit or anchor is available, so callers can treat the result as "no auto-plan". */
export function adPlanDates(directive:any):{plannedDate:string;dueDate:string}{
  const d=(directive?.data||directive||{}) as Record<string,any>;
  let dueDate='';
  // Fixed initial compliance date takes precedence.
  if(typeof d.initialComplianceDate==='string'&&isoDate(d.initialComplianceDate))dueDate=d.initialComplianceDate.trim();
  // Days-based initial compliance: anchor on effective/issue date (or fixed date).
  if(!dueDate&&d.initialComplianceDays!=null){
    const days=Number(d.initialComplianceDays);
    if(Number.isSafeInteger(days)&&days>=0&&days<=36500){
      const basis=typeof d.initialComplianceBasis==='string'?d.initialComplianceBasis.trim():'effective_date';
      let anchor='';
      if(basis==='fixed_date'){
        if(typeof d.initialComplianceDate==='string'&&isoDate(d.initialComplianceDate))anchor=d.initialComplianceDate.trim();
        else if(typeof d.effectiveDate==='string'&&isoDate(d.effectiveDate))anchor=d.effectiveDate.trim();
        else if(typeof d.issueDate==='string'&&isoDate(d.issueDate))anchor=d.issueDate.trim();
      }else{
        if(typeof d.effectiveDate==='string'&&isoDate(d.effectiveDate))anchor=d.effectiveDate.trim();
        else if(typeof d.issueDate==='string'&&isoDate(d.issueDate))anchor=d.issueDate.trim();
      }
      if(anchor){const computed=addDays(anchor,days);if(computed)dueDate=computed;}
    }
  }
  // Fall back to the recurring calendar interval anchored on the effective/issue date.
  if(!dueDate&&d.recurring===true&&d.recurringIntervalDays!=null){
    const days=Number(d.recurringIntervalDays);
    if(Number.isSafeInteger(days)&&days>=1&&days<=36500){
      let anchor='';
      if(typeof d.effectiveDate==='string'&&isoDate(d.effectiveDate))anchor=d.effectiveDate.trim();
      else if(typeof d.issueDate==='string'&&isoDate(d.issueDate))anchor=d.issueDate.trim();
      if(anchor){const computed=addDays(anchor,days);if(computed)dueDate=computed;}
    }
  }
  // Fall back to the directive deadline.
  if(!dueDate&&typeof d.deadline==='string'&&isoDate(d.deadline))dueDate=d.deadline.trim();
  // plannedDate defaults to the due date (plan to complete by the due date).
  const plannedDate=dueDate;
  return{plannedDate,dueDate};
}

export function normalizeCompliance(raw:any,old:any,directive:any,aircraft:any){
 if(!raw||typeof raw!=='object')throw Error('بيانات الامتثال غير صالحة');
 if(!directive)throw new AccessError('التوجيه غير موجود',404);
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 const status=raw.status;
 if(!adComplianceStates.some(s=>s.id===status))throw Error('حالة الامتثال غير صالحة');
 // Strict ISO calendar dates (YYYY-MM-DD) — shared by both compliance paths.
 const validIsoDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
 const complianceDate=typeof raw.complianceDate==='string'?raw.complianceDate.trim():'';
 if(status==='compliant'&&!text(complianceDate,10,10))throw Error('تاريخ الامتثال مطلوب عند حالة «ممتثل»');
 if(complianceDate&&!validIsoDate(complianceDate))throw Error('تاريخ الامتثال غير صالح (YYYY-MM-DD)');
 const complianceReference=(typeof raw.complianceReference==='string'?raw.complianceReference.trim():'');
 if(status==='compliant'&&!text(complianceReference,3,200))throw Error('مرجع الامتثال مطلوب عند حالة «ممتثل»');
 const notes=(typeof raw.notes==='string'?raw.notes.trim():'');
 if(notes&&!text(notes,3,2000))throw Error('الملاحظات طويلة جداً');
 const result:{[k:string]:any}={directiveId:directive.id,aircraftId:aircraft.id,status,complianceDate,complianceReference,evidenceVersionId:raw.evidenceVersionId||'',notes,state:old?.state||'active',code:directive.id+'|'+aircraft.id};
 // Preserve approval-workflow provenance so stored records stay canonical-match the backup validator.
 if(raw.modifiedBy!==undefined)result.modifiedBy=raw.modifiedBy;
 if(raw.submittedBy!==undefined)result.submittedBy=raw.submittedBy;
 if(raw.reviewedBy!==undefined)result.reviewedBy=raw.reviewedBy;
 if(raw.approvedBy!==undefined)result.approvedBy=raw.approvedBy;
 // 0.18.0 optional per-tail planning fields — included only when the input provides them,
 // keeping 0.17.1 stored records canonical-match the backup validator unchanged.
 // Legacy fields keep their original validation so stored records stay canonical-match.
 // 0.56.0 — قراءات العدادات عند الامتثال (نمط normalizeAccomplishment في خطة الصيانة):
 // إلزامية عند الامتثال لتوجيه تكراري أساسه ساعات/دورات، واختيارية لبقية التوجيهات. القيمة
 // يجب ألا تتجاوز عدادات الطائرة الحالية وألا ترجع عن آخر قراءة مسجلة — تصحيح القراءات
 // عبر الإجراء المعتمد (طلب التصحيح الموثق) كما في حماية عدادات الطائرة. المحفوظ القديم
 // يُحفظ كما هو عند غياب القراءة من المدخل فلا يضيع عبر تعديل عرضي، والمفاتيح تُكتب فقط
 // عند وجود قيمة فتبقى السجلات الأقدم مطابقة canonical في مدقق النسخ الاحتياطي.
 const counterRead=(v:any,label:string,integer=false)=>{
  const s=String(v??'').trim();
  if(!s)return null;
  const n=Number(s);
  if(!Number.isFinite(n)||n<0||n>1e9||(integer&&!Number.isInteger(n)))throw Error(label+' غير صالحة');
  return Math.round(n*1e6)/1e6;
 };
 const aircraftHours=counterRead(aircraft?.data?.hours,'عداد ساعات الطائرة الحالي');
 const aircraftCycles=counterRead(aircraft?.data?.cycles,'عداد دورات الطائرة الحالي',true);
 const needsHours=directive?.data?.recurringIntervalHours!=null;
 const needsCycles=directive?.data?.recurringIntervalCycles!=null;
 const oldHours=old?.data?.complianceHours!=null&&String(old.data.complianceHours).trim()!==''?Number(old.data.complianceHours):null;
 const oldCycles=old?.data?.complianceCycles!=null&&String(old.data.complianceCycles).trim()!==''?Number(old.data.complianceCycles):null;
 const newHours=counterRead(raw.complianceHours,'قراءة الساعات عند الامتثال');
 const newCycles=counterRead(raw.complianceCycles,'قراءة الدورات عند الامتثال',true);
 const hours=(newHours!=null?newHours:oldHours);
 const cycles=(newCycles!=null?newCycles:oldCycles);
 if(status==='compliant'){
  if(needsHours&&hours==null)throw Error('قراءة ساعات الطائرة عند الامتثال مطلوبة (التوجيه التكراري بالساعات)');
  if(needsCycles&&cycles==null)throw Error('قراءة دورات الطائرة عند الامتثال مطلوبة (التوجيه التكراري بالدورات)');
 }
 if(hours!=null&&aircraftHours!=null&&hours>aircraftHours)throw Error('قراءة الساعات تتجاوز عداد الطائرة الحالي؛ وثّق التصحيح عبر الإجراء المعتمد');
 if(cycles!=null&&aircraftCycles!=null&&cycles>aircraftCycles)throw Error('قراءة الدورات تتجاوز عداد الطائرة الحالي؛ وثّق التصحيح عبر الإجراء المعتمد');
 if(newHours!=null&&oldHours!=null&&newHours<oldHours)throw Error('لا يمكن الرجوع بقراءة الساعات؛ وثّق التصحيح عبر الإجراء المعتمد');
 if(newCycles!=null&&oldCycles!=null&&newCycles<oldCycles)throw Error('لا يمكن الرجوع بقراءة الدورات؛ وثّق التصحيح عبر الإجراء المعتمد');
 if(hours!=null)result.complianceHours=hours;
 if(cycles!=null)result.complianceCycles=cycles;
 // Phase 3 (planning): auto-plan dates when requested and a field is empty.
 const autoPlan=raw?.autoPlan===true;
 let plannedDate='';
 let dueDate='';
 let hadPlanned=false;
 let hadDue=false;
 if(typeof raw.plannedDate==='string'){hadPlanned=true;plannedDate=raw.plannedDate.trim();if(plannedDate&&!validIsoDate(plannedDate))throw Error('التاريخ المخطط غير صالح')}
if(typeof raw.dueDate==='string'){hadDue=true;dueDate=raw.dueDate.trim();if(dueDate&&!validIsoDate(dueDate))throw Error('استحقاق الطائرة غير صالح')}
if(autoPlan&&(plannedDate===''||dueDate==='')){
  const computed=adPlanDates(directive);
  if(plannedDate===''&&computed.plannedDate)plannedDate=computed.plannedDate;
  if(dueDate===''&&computed.dueDate)dueDate=computed.dueDate;
  if((plannedDate&&computed.plannedDate)||(dueDate&&computed.dueDate))result.autoPlanned=true;
 }
 if(raw.autoPlanned===true)result.autoPlanned=true;
 if(hadPlanned&&plannedDate)result.plannedDate=plannedDate;
 if(hadDue&&dueDate)result.dueDate=dueDate;
 // 0.70.0 — قرار انطباق التوجيه على الطائرة (applicable/not_applicable/pending)
 if(typeof raw.applicability==='string'){const ap=raw.applicability.trim();if(ap&&!['applicable','not_applicable','pending','unverified'].includes(ap))throw Error('قرار الانطباق غير صالح');result.applicability=ap}
 const reasonRaw=typeof raw.applicabilityReason==='string'?raw.applicabilityReason.trim():'';
 if(result.applicability==='not_applicable'){if(!text(reasonRaw,3,2000))throw Error('مبرر عدم الانطباق مطلوب (3-2000 حرف) عند اختيار «غير منطبق»');result.applicabilityReason=reasonRaw}
 else if(result.applicability==='unverified'){if(!text(reasonRaw,3,2000))throw Error('مبرر عدم التحقق مطلوب (3-2000 حرف) عند اختيار «غير متحقق»');result.applicabilityReason=reasonRaw}
 else if(reasonRaw){if(!text(reasonRaw,3,2000))throw Error('مبرر عدم الانطباق غير صالح (3-2000 حرف)');result.applicabilityReason=reasonRaw}
 if(typeof raw.assessedBy==='string'){const ab=raw.assessedBy.trim();if(ab&&!text(ab,1,150))throw Error('المسؤول عن التقييم غير صالح');result.assessedBy=ab}
 if(typeof raw.assessedAt==='string'){const aa=raw.assessedAt.trim();if(aa&&!validIsoDate(aa))throw Error('تاريخ التقييم غير صالح');result.assessedAt=aa}
 if(raw.preliminary===true)result.preliminary=true;
 // 0.73.0 — Phase 1: applicability/compliance invariants (§4.0.1)
 const ap=typeof result.applicability==='string'?result.applicability:'';
 if(ap==='not_applicable')result.status='not_applicable';
 if(ap==='pending'||ap==='unverified')result.status='pending';
 if(ap==='applicable'&&result.status==='not_applicable')throw Error('تعارض: انطباق=منطبق مع حالة=غير منطبق');
 // 0.73.0 — Phase 1 new compliance fields
 const complianceMethodUsed=(typeof raw.complianceMethodUsed==='string'?raw.complianceMethodUsed.trim():'');
 if(complianceMethodUsed&&!text(complianceMethodUsed,1,200))throw Error('طريقة الامتثال المستخدمة غير صالحة');
 if(complianceMethodUsed)result.complianceMethodUsed=complianceMethodUsed;
 const workOrderReference=(typeof raw.workOrderReference==='string'?raw.workOrderReference.trim():'');
 if(workOrderReference&&!text(workOrderReference,1,200))throw Error('مرجع أمر العمل غير صالح');
 if(workOrderReference)result.workOrderReference=workOrderReference;
 const workOrderId=(typeof raw.workOrderId==='string'?raw.workOrderId.trim():'');
 if(workOrderId&&!text(workOrderId,1,100))throw Error('معرف أمر العمل غير صالح');
 if(workOrderId)result.workOrderId=workOrderId;
 const requiredPartNumber=(typeof raw.requiredPartNumber==='string'?raw.requiredPartNumber.trim():'');
 if(requiredPartNumber&&!text(requiredPartNumber,1,80))throw Error('رقم القطعة المطلوبة غير صالح');
 if(requiredPartNumber)result.requiredPartNumber=requiredPartNumber;
 const crsReference=(typeof raw.crsReference==='string'?raw.crsReference.trim():'');
 if(crsReference&&!text(crsReference,1,200))throw Error('مرجع CRS غير صالح');
 if(crsReference)result.crsReference=crsReference;
 const verifiedBy=(typeof raw.verifiedBy==='string'?raw.verifiedBy.trim():'');
 if(verifiedBy&&!text(verifiedBy,1,150))throw Error('المسؤول عن التحقق غير صالح');
 if(verifiedBy)result.verifiedBy=verifiedBy;
 const accomplishedPartsRaw=raw.accomplishedParts===undefined?old?.data?.accomplishedParts:raw.accomplishedParts;
 if(Array.isArray(accomplishedPartsRaw))result.accomplishedParts=accomplishedPartsRaw.filter((x:any)=>typeof x==='string'&&x.length<=200);
 if(Array.isArray(raw.evidenceVersionIds)){result.evidenceVersionIds=raw.evidenceVersionIds.filter((x:any)=>typeof x==='string'&&x.length<=200); if(!result.evidenceVersionId && result.evidenceVersionIds.length) result.evidenceVersionId=result.evidenceVersionIds[0]}
 if(raw.evidenceVersionId!=null&&raw.evidenceVersionId!=='')result.evidenceVersionId=raw.evidenceVersionId;
 return result;
}

// ─── 0.18.0 Compliance forecasting & lifecycle (international MRO model) ──
const isoDate=(v:any)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
export function addDays(iso:string,days:number):string{const t=Date.parse(iso);if(!Number.isFinite(t))return '';return new Date(t+days*86400000).toISOString().slice(0,10)}
export function daysBetween(fromIso:string,toIso:string):number{const f=Date.parse(fromIso),t=Date.parse(toIso);if(!Number.isFinite(f)||!Number.isFinite(t))return 0;return Math.round((t-f)/86400000)}

// ─── 0.58.0 Model effectivity (international MRO model) ───────────────────
// Model-token normalization: uppercase, strip separators (spaces, hyphens, dots,
// slashes) — 'A-320', 'a 320' and 'A320' collapse into the same token, so a
// hand-typed legacy model still matches the fleet spelling.
function modelToken(v:string):string{return String(v||'').trim().toUpperCase().replace(/[\s.\-/]/g,'')}
// Family-prefix match, one-way (narrower directive never widens): the directive
// token covers the aircraft token when the aircraft token equals it or continues
// it with a variant boundary — a letter (NEO/NG/MAX) or a digit (series -200).
// 'A320' covers 'A320NEO' and 'A320-200' but NOT 'A321' (a different model);
// '737' covers '737-800' and '737MAX'. The reverse direction never matches:
// a directive scoped to 'A320NEO' does not apply to a plain 'A320'.
function familyMatch(dirToken:string,aircraftToken:string):boolean{
 if(!dirToken||!aircraftToken)return false;
 if(!aircraftToken.startsWith(dirToken))return false;
 if(aircraftToken===dirToken)return true;
 return /[A-Z0-9]/.test(aircraftToken[dirToken.length]||'');
}
// 0.71.0 — one effectivity input: the aircraft card. Its `model` and `family` fields
// mirror the managed catalog (a saved card keeps the snapshot name equal to its
// field), so the card alone states the operator text, the family and the exact model;
// the variant reference stays on `catalogRefs.variant`.
export type AdScopeCard={name?:any;model?:any;family?:any;msn?:any;variantId?:any;catalogRefs?:Record<string,any>;configuration?:any};
export type AdScopeAircraft=(AdScopeCard&{data?:AdScopeCard})|null|undefined;

type AdScopeDirective={data?:{applicableModels?:string[];applicableModelRefs?:{id:string,name:string}[];msnFrom?:any;msnTo?:any;applicableTails?:string[];applicableConfigurations?:string[];applicabilityUnverified?:boolean}}|null|undefined;
/** Numeric MSN window of a directive, or null when it applies to every serial. */
export function adMsnRange(directive:AdScopeDirective):{from:number,to:number}|null{
 const from=directive?.data?.msnFrom,to=directive?.data?.msnTo;
 return typeof from==='number'&&typeof to==='number'&&Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&from<=to?{from,to}:null;
}

/** One-line effectivity summary for the matrix and the regulator CSV. */
export function adEffectivityLabel(directive:AdScopeDirective,wholeFleetLabel='كل الأسطول',unverifiedLabel='نطاق غير مُتحقق — راجع يدويًا'):string{
 if(directive?.data?.applicabilityUnverified===true)return unverifiedLabel;
 const models=Array.isArray(directive?.data?.applicableModels)?directive.data.applicableModels.filter(Boolean):[];
 const scope=models.length?models.join('، '):wholeFleetLabel;
 const range=adMsnRange(directive);
 return range?scope+' · MSN '+range.from+'–'+range.to:scope;
}

/**
 * Effectivity verdict for one directive × aircraft, with the reason a tail is outside
 * the published scope. `unverified` marks an in-scope decision that rests on a missing
 * MSN (the tail has no serial recorded), so the screen can ask for a manual check
 * instead of silently claiming compliance or applicability.
 */
export const AD_REASON_FALLBACK:Record<string,string>={
 'ad.reason.modelMismatch':'الطراز خارج نطاق التوجيه',
 'ad.reason.msnUnregistered':'MSN غير مسجل — تحقق من الانطباق يدوياً',
 'ad.reason.msnOutOfRange':'MSN {msn} خارج مجال {from}–{to}',
 'ad.reason.tailMismatch':'رقم الذيل خارج نطاق التوجيه',
 'ad.reason.configurationMismatch':'التكوين خارج نطاق التوجيه',
 'ad.reason.scopeUnverified':'نطاق الانطباق غير مُتحقق — راجع النطاق يدوياً',
};
export function adEffectivity(directive:AdScopeDirective,aircraft:AdScopeAircraft):{applicable:boolean,unverified:boolean,reason:string,reasonVars?:Record<string,any>}{
 // Imported complex applicability: never claim whole-fleet effectivity. Every tail
 // stays in scope but is marked unverified with an explicit manual-review reason.
 if(directive?.data?.applicabilityUnverified===true)return{applicable:true,unverified:true,reason:'ad.reason.scopeUnverified'};
 const card=(aircraft?.data||aircraft||{}) as AdScopeCard;
 const msn=String(card.msn??'').trim();
 // Model scope: an empty list applies to the whole fleet. 0.69.x — a stored variant
 // reference decides even after a rename; a model selected without a reference still
 // matches by name. 0.71.0 — the card family field is a claim too, so a family-scoped
 // directive reaches its variants without relying on the operator text.
 const models=Array.isArray(directive?.data?.applicableModels)?directive.data.applicableModels:[];
 if(models.length){
  const refs=Array.isArray(directive?.data?.applicableModelRefs)?directive.data.applicableModelRefs.filter((r:any)=>r&&typeof r.id==='string'&&typeof r.name==='string'):[];
  const variantId=String(card.variantId??card.catalogRefs?.variant??'');
  const referenced=refs.length&&variantId&&refs.some((r:any)=>r.id===variantId);
  if(!referenced){
   const names=[card.model,card.family].map(value=>modelToken(String(value??''))).filter(Boolean);
   const nameOnly=refs.length&&variantId?models.filter((m:string)=>!refs.some((r:any)=>r.name===m)):models;
   if(!nameOnly.some((m:string)=>names.some(token=>familyMatch(modelToken(m),token))))return{applicable:false,unverified:false,reason:'ad.reason.modelMismatch'};
  }
 }
 // Tail scope: an explicit list of tail numbers/registrations narrows applicability.
 const tails=Array.isArray(directive?.data?.applicableTails)?directive.data.applicableTails.filter(Boolean):[];
 if(tails.length){
  const cardName=String(card.name??'').trim();
  const tailCandidates=[cardName, String((aircraft as any)?.id??'').trim()].filter(Boolean);
  if(!tailCandidates.some(candidate=>tails.some((t:string)=>String(t).trim().toLowerCase()===candidate.toLowerCase())))return{applicable:false,unverified:false,reason:'ad.reason.tailMismatch'};
 }
 // Configuration scope: an explicit list of configurations (variant/family) narrows applicability.
 const configs=Array.isArray(directive?.data?.applicableConfigurations)?directive.data.applicableConfigurations.filter(Boolean):[];
 if(configs.length){
  const cfgCandidates=[card.variantId,card.catalogRefs?.variant,card.configuration,card.family].map(v=>String(v??'').trim()).filter(Boolean);
  if(!cfgCandidates.some(candidate=>configs.some((c:string)=>String(c).trim().toLowerCase()===candidate.toLowerCase())))return{applicable:false,unverified:false,reason:'ad.reason.configurationMismatch'};
 }
 // 0.60.0 — مجال MSN: يضيّق الانطباق داخل الطراز. غياب MSN عند الطائرة لا يُسقطها من
 // النطاق (الفحص يبقى مطلوباً حتى يثبت العكس)، والمقارنة رقمية صحيحة فقط.
 const range=adMsnRange(directive);
 if(!range)return{applicable:true,unverified:false,reason:''};
 if(!/^\d+$/.test(msn))return{applicable:true,unverified:true,reason:'ad.reason.msnUnregistered'};
 if(Number(msn)<range.from||Number(msn)>range.to)return{applicable:false,unverified:false,reason:'ad.reason.msnOutOfRange',reasonVars:{msn,from:range.from,to:range.to}};
 return{applicable:true,unverified:false,reason:''};
}

/** Calendar workload of the next 30/60/90 days (cumulative), overdue counted separately. */
// 0.73.0 — Phase 1: component-level applicability (§4.2). Returns {applicable, reason}.
export function adComponentApplicability(directive:any, component:any, installedAircraft:any):{applicable:boolean, reason:string}{
 const d=directive?.data||{};
 if(d.applicabilityUnverified===true) return {applicable:true, reason:'ad.reason.scopeUnverified'};
 const scope=d.applicabilityScope||'aircraft';
 const isEngine=component?.componentType==='engine';
 const scopeIncludesComponent = scope==='component'||scope==='all'||(scope==='engine'&&isEngine);
 const aircraftScopeWithComponentReq = scope==='aircraft' && (Array.isArray(d.applicableComponentTypes)&&d.applicableComponentTypes.length>0 || Array.isArray(d.applicablePartNumbers)&&d.applicablePartNumbers.length>0 || Array.isArray(d.applicableSerialNumbers)&&d.applicableSerialNumbers.length>0);
 if(!scopeIncludesComponent && !aircraftScopeWithComponentReq) return {applicable:false, reason:'ad.reason.scopeMismatch'};
 // type filter
 const types=Array.isArray(d.applicableComponentTypes)?d.applicableComponentTypes:[];
 if(types.length && !types.includes(component?.componentType)) return {applicable:false, reason:'ad.reason.componentTypeMismatch'};
 // part number filter
 const pns=Array.isArray(d.applicablePartNumbers)?d.applicablePartNumbers:[];
 if(pns.length && !pns.includes(component?.partNumber)) return {applicable:false, reason:'ad.reason.partNumberOutOfRange'};
 // serial number filter
 const sns=Array.isArray(d.applicableSerialNumbers)?d.applicableSerialNumbers:[];
 if(sns.length && !sns.includes(component?.serialNumber)) return {applicable:false, reason:'ad.reason.serialOutOfRange'};
 // installed on in-scope aircraft (unless component-only scope)
 if(scope!=='component' && scope!=='all' && scope!=='engine'){
  if(!installedAircraft) return {applicable:false, reason:'ad.reason.notInstalled'};
  // aircraft scope check delegated to adEffectivity
  const v=adEffectivity(directive, installedAircraft);
  if(!v.applicable) return {applicable:false, reason: v.reason||'ad.reason.notInstalled'};
 }
 return {applicable:true, reason:''};
}

export function adDueHorizon(matrix:{aircraft?:{forecast?:{nextDueDate?:any}}[]}[]|null|undefined,today:string):{d30:number,d60:number,d90:number}{
 let d30=0,d60=0,d90=0;
 for(const row of matrix||[])for(const cell of row?.aircraft||[]){
  const ref=cell?.forecast?.nextDueDate;
  if(typeof ref!=='string'||!isoDate(ref))continue;
  const diff=daysBetween(today,ref);
  if(diff<0)continue;
  if(diff<=30)d30++;
  else if(diff<=60)d60++;
  else if(diff<=90)d90++;
 }
 return{d30,d60:d30+d60,d90:d30+d60+d90};
}

/**
 * Computed due state for one directive×aircraft cell, independent of the stored
 * status so repetitive ADs and passed deadlines surface automatically:
 *  - compliant + repetitive → next due from last compliance date + interval;
 *  - open cell → per-tail dueDate, then plannedDate, then directive deadline.
 * Returns {dueState:'ok'|'due_soon'|'overdue'|null,nextDueDate,basis}.
 * 0.56.0 — repetitive ADs may also recur by FLIGHT HOURS / CYCLES (same three
 * dimensions as the maintenance-planning engine, lib/due.ts). The counter-based
 * next due is computed from the last compliance readings + the directive
 * intervals and compared against the aircraft's CURRENT counters (aircraft.data,
 * passed as the optional fourth argument). Worst state across all dimensions
 * wins; the counter dimension reports nextDueCounter (hours/cycles targets) for
 * display and CSV. Without the aircraft argument the counter dimension cannot
 * be evaluated and is skipped (calendar behavior unchanged).
 */
export type AdDueCounter={hours?:number,cycles?:number};
export function counterDueLabel(counter:AdDueCounter|null|undefined):string{
 if(!counter)return'';
 const parts:string[]=[];
 if(counter.hours!=null&&Number.isFinite(counter.hours))parts.push('عند '+counter.hours+' ساعة');
 if(counter.cycles!=null&&Number.isInteger(counter.cycles))parts.push('عند '+counter.cycles+' دورة');
 return parts.join(' / ');
}
interface AdForecastDirective { state?: string; data?: { recurring?: boolean; recurringIntervalDays?: number; recurringIntervalHours?: number; recurringIntervalCycles?: number; deadline?: string } }
interface AdForecastCompliance { status?: string; complianceDate?: string; complianceHours?: unknown; complianceCycles?: unknown; dueDate?: string; plannedDate?: string }
interface AdForecastAircraft { data?: { hours?: unknown; cycles?: unknown } }
export function complianceForecast(directive:AdForecastDirective,comp:AdForecastCompliance|null,today:string,aircraft?:AdForecastAircraft):{dueState:'ok'|'due_soon'|'overdue'|null,nextDueDate:string|null,basis:string,nextDueCounter?:AdDueCounter|null}{
 const due=(ref:string,label:string):{dueState:'ok'|'due_soon'|'overdue',nextDueDate:string|null,basis:string,nextDueCounter?:AdDueCounter|null}=>{
   const diff=daysBetween(today,ref);
   // The reference date stays visible even when overdue — regulators expect the missed date.
   if(diff<0)return{dueState:'overdue',nextDueDate:ref,basis:label};
   if(diff<=AD_DUE_SOON_DAYS)return{dueState:'due_soon',nextDueDate:ref,basis:label};
   return{dueState:'ok',nextDueDate:ref,basis:label};
  };
 const rank:{[k:string]:number}={ok:0,due_soon:1,overdue:2};
 const worst=(items:{dueState:'ok'|'due_soon'|'overdue',basis:string}[])=>{
  const w=items.reduce((a,b)=>rank[b.dueState]>rank[a.dueState]?b:a);
  return w.dueState;
 };
 const state=directive?.state||'active';
 const status=comp?.status||'';
 if(state!=='active')return{dueState:null,nextDueDate:null,basis:''};
 if(status==='not_applicable')return{dueState:null,nextDueDate:null,basis:''};
 if(status==='compliant'){
  const d=directive?.data||{};
  if(d.recurring===true){
   const items:{dueState:'ok'|'due_soon'|'overdue',basis:string}[]=[];
   let nextDueDate:string|null=null;
   let nextDueCounter:AdDueCounter|null=null;
   if(Number.isSafeInteger(d.recurringIntervalDays)&&isoDate(comp?.complianceDate)){
    const c=due(addDays(comp?.complianceDate as string,d.recurringIntervalDays as number),'تكراري — الدورة القادمة');
    items.push(c);nextDueDate=c.nextDueDate;
   }
   // Counter dimensions: last compliance reading + interval vs the aircraft's current counters.
   const counter=(v:any)=>{const n=Number(v);return v!=null&&String(v).trim()!==''&&Number.isFinite(n)&&n>=0?n:null};
   const lastHours=counter(comp?.complianceHours);
   const lastCycles=counter(comp?.complianceCycles);
   const nowHours=aircraft?counter(aircraft?.data?.hours):null;
   const nowCycles=aircraft?counter(aircraft?.data?.cycles):null;
   if(d.recurringIntervalHours!=null&&lastHours!=null){
    const target=Math.round((lastHours+d.recurringIntervalHours)*1e6)/1e6;
    nextDueCounter={...(nextDueCounter||{}),hours:target};
    const basis='تكراري — عند بلوغ ساعات الطيران';
    if(nowHours==null)items.push({dueState:'ok',basis});
    else{
     const left=target-nowHours;
     if(left<=0)items.push({dueState:'overdue',basis});
     else if(left<=AD_DUE_SOON_HOURS)items.push({dueState:'due_soon',basis});
     else items.push({dueState:'ok',basis});
    }
   }
   if(d.recurringIntervalCycles!=null&&lastCycles!=null){
    const target=lastCycles+d.recurringIntervalCycles;
    nextDueCounter={...(nextDueCounter||{}),cycles:target};
    const basis='تكراري — عند بلوغ الدورات';
    if(nowCycles==null)items.push({dueState:'ok',basis});
    else{
     const left=target-nowCycles;
     if(left<=0)items.push({dueState:'overdue',basis});
     else if(left<=AD_DUE_SOON_CYCLES)items.push({dueState:'due_soon',basis});
     else items.push({dueState:'ok',basis});
    }
   }
       if(items.length){
    const dueState=worst(items);
    const basis=items.find(x=>x.dueState===dueState)?.basis||items[0].basis;
    return{dueState,nextDueDate,basis,nextDueCounter};
    }
    // Repetitive with no evaluable dimension (legacy compliant record without readings
    // on a hours/cycles-only directive): neutral, exactly as pre-0.56.0 behavior.
   return{dueState:'ok',nextDueDate:null,basis:''};
   }
  return{dueState:'ok',nextDueDate:null,basis:''};
  }
 const dueDate=comp?.dueDate;if(typeof dueDate==='string'&&isoDate(dueDate))return due(dueDate,'استحقاق الطائرة');
 const deadline=directive?.data?.deadline;
 if(status==='in_progress'&&typeof deadline==='string'&&isoDate(deadline))return due(deadline,'الموعد النهائي');
 const plannedDate=comp?.plannedDate;if(typeof plannedDate==='string'&&isoDate(plannedDate))return due(plannedDate,'التاريخ المخطط');
 if(typeof deadline==='string'&&isoDate(deadline))return due(deadline,'الموعد النهائي');
 return{dueState:null,nextDueDate:null,basis:''};
}

/** Fleet-wide counters for the active matrix, matching the computed forecasts. */
export function adMatrixSummary(matrix:any[]):{total:number,compliant:number,partiallyComplied:number,inProgress:number,overdue:number,dueSoon:number,notApplicable:number,pending:number,archived:number}{
 let compliant=0,partiallyComplied=0,inProgress=0,overdue=0,dueSoon=0,notApplicable=0,pending=0,total=0;
 for(const row of matrix||[])for(const cell of row?.aircraft||[]){
  total++;
  const status=cell.compliance?.status||'';
  const f=cell.forecast||{dueState:null};
  if(status==='overdue'||f.dueState==='overdue')overdue++;
  else if(f.dueState==='due_soon')dueSoon++;
  else if(status==='compliant')compliant++;
  else if(status==='partially_complied')partiallyComplied++;
  else if(status==='in_progress')inProgress++;
  else if(status==='not_applicable')notApplicable++;
  else pending++;
 }
 const archived=(matrix||[]).filter((row:any)=>row.directive?.state&&row.directive.state!=='active').length;
 return{total,compliant,partiallyComplied,inProgress,overdue,dueSoon,notApplicable,pending,archived};
}

const csvCell=(v:any)=>{const s=String(v??'');return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};

/** Regulator-facing CSV of the compliance matrix (UTF-8 BOM, CRLF). */
export function adMatrixCsv(matrix:any[],aircraftList:any[],types:{id:string,label:string}[],categories:{id:string,label:string}[],lang:Lang='ar',today?:string):string{
 const todayStr=today||(new Date().toISOString().slice(0,10));
 const typeLabel=(id:string)=>types.find(t=>t.id===id)?.label||id;
 const categoryLabel=(id:string)=>categories.find(c=>c.id===id)?.label||id;
 const statusLabel=(id:string)=>adComplianceStates.find(s=>s.id===id)?.label||'';
 const dueLabel:(Record<string,string>)={overdue:'متجاوز الموعد',due_soon:'قريب الاستحقاق',ok:'منتظم'};
 const nameOf=(id:string)=>aircraftList.find((p:any)=>p.id===id)?.name||id;
 const modelOf=(id:string)=>aircraftList.find((p:any)=>p.id===id)?.model||'';
 const serialOf=(id:string)=>aircraftList.find((p:{id:string;msn?:string})=>p.id===id)?.msn||'';
 // 0.69.x — نفس مرجع الطراز المستخدم في المصفوفة، حتى يطابق تقرير المنظم الشاشة.
 // 0.70.x — regulator package names the catalog chain from one point (family and
 // exact variant) beside the operator's model text, using the aircraft card snapshot.
 const catalogNameOf=(id:string,type:'family'|'variant')=>{const p=aircraftList.find(x=>x.id===id);const snap=p?.data?.catalogSnapshot?.[type]??p?.catalogSnapshot?.[type];const ref=p?.data?.catalogRefs?.[type]??p?.catalogRefs?.[type];return String(snap?.name||ref||'')};
 // 0.60.0 — the regulator package states the effectivity verdict, not just the MSN value:
 // an out-of-scope tail must be auditable without re-deriving the model/MSN rule outside the system.
 const scopeOf=(directive:AdScopeDirective,id:string)=>{
  // 0.71.0 — the same aircraft card claims as the screen, family and exact model included.
  const verdict=adEffectivity(directive,aircraftList.find((p:any)=>p.id===id));
  const reasonText=verdict.reason?t(lang,verdict.reason,AD_REASON_FALLBACK[verdict.reason]||verdict.reason,verdict.reasonVars):'';
  const outOfScope=t(lang,'خارج النطاق','خارج النطاق');
  const inScope=t(lang,'داخل النطاق','داخل النطاق');
  const msnUnregistered=t(lang,'MSN غير مسجل','MSN غير مسجل');
  if(!verdict.applicable)return outOfScope+' — '+reasonText;
  return verdict.unverified?inScope+' · '+(verdict.reason==='ad.reason.scopeUnverified'?reasonText:msnUnregistered):inScope;
 };
 // 0.56.0 — counter-based recurring columns + compliance readings (hours/cycles).
 const header=['رقم التوجيه','النوع','الجهة المصدرة','الإصدار','فئة الامتثال','حل محل','تاريخ الإصدار','الموعد النهائي','تكراري','مدة التكرار (يوم)','فاصل الساعات','فاصل الدورات','الاستحقاق القادم','الاستحقاق القادم (تاريخ)','الاستحقاق القادم (ساعات)','الاستحقاق القادم (دورات)','المتبقي (أيام)','المتبقي (ساعات)','المتبقي (دورات)','نوع الهدف','الطائرة','المكوّن','الطراز','العائلة','الطراز الدقيق','MSN','الانطباق','حالة الامتثال','حالة الاستحقاق','تاريخ الامتثال','ساعات عند الامتثال','دورات عند الامتثال','التاريخ المخطط','استحقاق الطائرة','مرجع الامتثال','أمر العمل','الأدلة (versions)','الأجزاء المنجزة','ملاحظات'];
 const lines=[header.map(csvCell).join(',')];
 for(const row of matrix||[]){
  const d=row.directive?.data||{};
  const cells=[...(row?.aircraft||[]).map((c:any)=>({cell:c,target:'aircraft'})),...(row?.components||[]).map((c:any)=>({cell:c,target:'component'}))];
  for(const {cell,target} of cells){
   const comp=cell.compliance||{};
   const forecast=cell.forecast||{};
   const nextDue=forecast.nextDueDate||counterDueLabel(forecast.nextDueCounter)||'';
   const isComp=target==='component';
   const compInfo=isComp?cell.component||{}:{};
   const hostId=isComp?String(compInfo.currentAircraftId||''):String(cell.aircraft?.id||'');
   const a=aircraftList.find((p:any)=>p.id===hostId);
   const aHours=Number(a?.data?.hours??a?.hours);const aCycles=Number(a?.data?.cycles??a?.cycles);
   const nextDueDateVal=forecast.nextDueDate||'';
   const nextDueFHVal=forecast.nextDueCounter?.hours??'';
   const nextDueFCVal=forecast.nextDueCounter?.cycles??'';
   const remainingDaysVal=forecast.nextDueDate?daysBetween(todayStr,forecast.nextDueDate):'';
   const remainingFHVal=nextDueFHVal!==''&&Number.isFinite(aHours)?Math.round((Number(nextDueFHVal)-aHours)*1e6)/1e6:'';
   const remainingFCVal=nextDueFCVal!==''&&Number.isFinite(aCycles)?(Number(nextDueFCVal)-aCycles):'';
   const targetLabel=isComp?'مكوّن':'طائرة';
   const componentLabel=isComp?[compInfo.componentType,compInfo.partNumber,compInfo.serialNumber].filter(Boolean).join(' · '):'';
   const scopeText=isComp?(cell.scope?.applicable===false?'خارج النطاق — '+(cell.scope?.reason?t(lang,cell.scope.reason,AD_REASON_FALLBACK[cell.scope.reason]||cell.scope.reason,cell.scope.reasonVars):''):(cell.scope?.unverified?(cell.scope?.reason==='ad.reason.scopeUnverified'?'داخل النطاق · '+(t(lang,cell.scope.reason,AD_REASON_FALLBACK[cell.scope.reason]||cell.scope.reason)):'داخل النطاق · MSN غير مسجل'):'داخل النطاق')):scopeOf(row.directive,cell.aircraft?.id||'');
   lines.push([
    d.directiveNumber,typeLabel(d.directiveType),d.authority||'',d.revision||'',categoryLabel(d.complianceCategory||''),d.supersedesNumber||'',d.issueDate||'',d.deadline||'',
    d.recurring===true?'نعم':'لا',d.recurringIntervalDays??'',d.recurringIntervalHours??'',d.recurringIntervalCycles??'',nextDue,nextDueDateVal,nextDueFHVal,nextDueFCVal,remainingDaysVal,remainingFHVal,remainingFCVal,
    targetLabel,isComp?nameOf(hostId):nameOf(cell.aircraft?.id),componentLabel,
    isComp?'':modelOf(cell.aircraft?.id),isComp?'':catalogNameOf(cell.aircraft?.id||'','family'),isComp?'':catalogNameOf(cell.aircraft?.id||'','variant'),isComp?'':serialOf(cell.aircraft?.id),scopeText,
    statusLabel(comp.status),forecast.dueState?dueLabel[forecast.dueState]||'':'',
    comp.complianceDate||'',comp.complianceHours??'',comp.complianceCycles??'',comp.plannedDate||'',comp.dueDate||'',comp.complianceReference||'',comp.workOrderReference||'',Array.isArray(comp.evidenceVersionIds)?comp.evidenceVersionIds.join(';'): (comp.evidenceVersionId||''),Array.isArray(comp.accomplishedParts)?comp.accomplishedParts.join(';'):(comp.accomplishedParts||''),comp.notes||''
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
export const CERTIFICATES_REQUIRING_EXPIRY=['cofr','insurance','radio_license','arc'];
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

 export function normalizeCertificate(raw:any,old:any,aircraft:any,recordId?:string){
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
 if(issueDate){const issueErr=certificateIssueDateError(issueDate);if(issueErr)throw Error(issueErr);}
 const expiryDate=raw.expiryDate||'';
 if(expiryDate){const expiryErr=certificateExpiryDateError(expiryDate);if(expiryErr)throw Error(expiryErr);}
 if(issueDate&&expiryDate&&expiryDate<issueDate)throw Error('تاريخ الانتهاء قبل الإصدار');
 const issuingAuthority=(typeof raw.issuingAuthority==='string'?raw.issuingAuthority.trim():'');
 if(issuingAuthority&&!text(issuingAuthority,3,200))throw Error('جهة الإصدار غير صالحة');
 const notes=(typeof raw.notes==='string'?raw.notes.trim():'');
 if(notes&&!text(notes,3,2000))throw Error('الملاحظات طويلة جداً');
 const placeOfIssue=(typeof raw.placeOfIssue==='string'?raw.placeOfIssue.trim():(old?.data?.placeOfIssue||''));
 if(placeOfIssue&&!text(placeOfIssue,2,100))throw Error('مكان الإصدار غير صالح');
 const regulationReference=(typeof raw.regulationReference==='string'?raw.regulationReference.trim():(old?.data?.regulationReference||''));
 if(regulationReference&&!text(regulationReference,2,100))throw Error('المرجع التنظيمي غير صالح');
 const validityMonths=raw.validityMonths===undefined||raw.validityMonths===null||raw.validityMonths===''?(old?.data?.validityMonths||0):Number(raw.validityMonths);
 if(!Number.isInteger(validityMonths)||validityMonths<0||validityMonths>120)throw Error('مدة الصلاحية غير صالحة');
 const effectiveDate=(typeof raw.effectiveDate==='string'?raw.effectiveDate.trim():(old?.data?.effectiveDate||''));
 if(effectiveDate){const effectiveErr=certificateEffectiveDateError(effectiveDate);if(effectiveErr)throw Error(effectiveErr);}
 if(issueDate&&effectiveDate&&effectiveDate<issueDate)throw Error('تاريخ السريان قبل الإصدار');
 const rawIds=Array.isArray(raw.fileVersionIds)&&raw.fileVersionIds.length?raw.fileVersionIds:(raw.fileVersionId?[raw.fileVersionId]:[]);
 const oldIds=Array.isArray(old?.data?.fileVersionIds)&&old.data.fileVersionIds.length?old.data.fileVersionIds:(old?.data?.fileVersionId?[old.data.fileVersionId]:[]);
 const fileVersionIds=rawIds.length?rawIds:oldIds;
 const fileVersionId=fileVersionIds[0]??'';
 // Multiple independent certificates may exist for the same aircraft+type, so a new
 // record embeds its own record id in the unique code; edits keep the stored code.
 const code=old?.data?.code||(aircraft.id+'|'+certificateType+'|'+String(recordId||old?.data?.version||1));
 const result:any={aircraftId:aircraft.id,certificateType,certificateNumber,issueDate,expiryDate,issuingAuthority,notes,fileVersionId,fileVersionIds,state:old?.state||'active',code};
 if(placeOfIssue)result.placeOfIssue=placeOfIssue;
 if(regulationReference)result.regulationReference=regulationReference;
 if(validityMonths)result.validityMonths=validityMonths;
 if(effectiveDate)result.effectiveDate=effectiveDate;
 const reviewStates=['draft','submitted','approved','rejected'];
 const reviewState=reviewStates.includes(String(raw.reviewState||''))?String(raw.reviewState):(old?.data?.reviewState||'submitted');
 result.reviewState=reviewState;
 for(const k of ['submittedBy','submittedAt','reviewedBy','reviewedAt','approvedBy','approvedAt','rejectionReason']){
   const v=raw[k]!==undefined?raw[k]:old?.data?.[k];
   if(v)result[k]=v;
 }
 if(reviewState==='rejected'&&raw.rejectionReason)result.rejectionReason=String(raw.rejectionReason).trim();
 // Renewal chain links and supersede markers are optional so legacy rows and
 // existing backups keep validating unchanged. Preserve them on round-trips.
 for(const k of ['renewedFromId','renewedFromNumber','supersededBy']){
   const v=raw[k]!==undefined?raw[k]:old?.data?.[k];
   if(v===undefined||v===null||v==='')continue;
   if(typeof v!=='string'||!v.trim()||v.trim().length>100)throw Error('مرجع شهادة التجديد غير صالح');
   result[k]=v.trim();
 }
 for(const k of ['renewedFromExpiry','supersededAt']){
   const v=raw[k]!==undefined?raw[k]:old?.data?.[k];
   if(v===undefined||v===null||v==='')continue;
   if(typeof v!=='string')throw Error('تاريخ مرجع شهادة التجديد غير صالح');
   if(k==='renewedFromExpiry'){
     const err=certificateExpiryDateError(v);
     if(err)throw Error('تاريخ انتهاء الشهادة السابقة غير صالح');
   }else if(!Number.isFinite(Date.parse(v)))throw Error('وقت استبدال شهادة التجديد غير صالح');
   result[k]=v;
 }
 return result;
 }

// Ordered renewal chain (oldest first) for one certificate, built from the
// renewedFromId links stored on renewal records. Legacy rows without links
// return only themselves.
export function certificateRenewalHistory(items:any[],id:string):any[]{
 const certs=(items||[]).filter((r:any)=>r&&r.kind==='aircraft_certificate');
 const byId=new Map<string,any>(certs.map((r:any)=>[String(r.id),r]));
 if(!byId.has(id))return [];
 const chain:any[]=[];const seen=new Set<string>();
 let cur=byId.get(id);
 while(cur&&!seen.has(cur.id)){seen.add(cur.id);chain.unshift(cur);cur=cur.data?.renewedFromId?byId.get(String(cur.data.renewedFromId)):undefined}
 const queue=certs.filter((r:any)=>r.data?.renewedFromId===id&&!seen.has(r.id));
 while(queue.length){const next=queue.shift();if(!next||seen.has(next.id))continue;seen.add(next.id);chain.push(next);for(const child of certs)if(child.data?.renewedFromId===next.id&&!seen.has(child.id))queue.push(child)}
 return chain.map((x:any)=>({id:x.id,certificateNumber:x.data?.certificateNumber||'',issueDate:x.data?.issueDate||'',expiryDate:x.data?.expiryDate||'',reviewState:x.data?.reviewState||'approved',rejectedReason:x.data?.rejectionReason||'',supersededBy:x.data?.supersededBy||'',supersededAt:x.data?.supersededAt||'',created:x.created||'',updated:x.updated||''}));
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
