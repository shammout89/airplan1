// Recommendation: AD/SB compliance and aircraft certificates — business logic.
// Uses the existing extension_items table (kind='ad_directive', 'ad_compliance', 'aircraft_certificate')
// and document_versions for certificate file storage. This follows the same pattern as
// defects, inventory, and quality items — backup/restore, access control, and audit
// trail work automatically.

import {AccessError} from './permissions';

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

export const certificateTypes:{id:string,label:string}[]=[
 {id:'cofa',label:'شهادة الصلاحية للطيران (CofA)'},
 {id:'cofr',label:'شهادة التسجيل (CofR)'},
 {id:'insurance',label:'وثيقة التأمين'},
 {id:'radio_license',label:'رخصة المحطة اللاسلكية'},
 {id:'noise',label:'شهادة الضوضاء'},
 {id:'other',label:'أخرى'},
];

// ─── Validation ───────────────────────────────────────────────────────────
const text=(v:any,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\x00-\x1f]/.test(v);
const CONTROL_CHARS=/[\x00-\x08\x0b\x0c\x0e-\x1f]/;

export function normalizeDirective(raw:any,old:any){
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
 return {directiveNumber,directiveType,issueDate,subject,applicableModels,complianceMethod,deadline,sourceReference,state:old?.state||'active',code:directiveNumber};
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
 return {directiveId:directive.id,aircraftId:aircraft.id,status,complianceDate,complianceReference,evidenceVersionId:raw.evidenceVersionId||'',notes,state:old?.state||'active',code:directive.id+'|'+aircraft.id};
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

 export function normalizeCertificate(raw:any,old:any,aircraft:any){
 if(!raw||typeof raw!=='object')throw Error('بيانات الشهادة غير صالحة');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 const certificateType=raw.certificateType;
 if(!certificateTypes.some(t=>t.id===certificateType))throw Error('نوع الشهادة غير صالح');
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

// Compute certificate status based on expiry date
export function certificateStatus(expiryDate:string):{id:string,label:string}{
 if(!expiryDate)return{id:'valid',label:'ساري'};
 const now=new Date().toISOString().slice(0,10);
 const daysUntil=(Date.parse(expiryDate)-Date.parse(now))/86400000;
 if(daysUntil<0)return{id:'expired',label:'منتهي'};
 if(daysUntil<=30)return{id:'expiring_soon',label:'قريب الانتهاء'};
 return{id:'valid',label:'ساري'};
}
