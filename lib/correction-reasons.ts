// رموز سبب التصحيح — توافق مفهوم Adjustment Reason Code في أنظمة CAMO العالمية (AMOS/TRAX).
// الرموز الستة الافتراضية تُزرع كقائمة ابتدائية، ويمكن لمدير النظام إضافة رموز جديدة من شاشة الإعدادات
// (نوع الإعداد: correction_reasons / code: list في settings_versions) تظهر فورًا في نموذج طلب التصحيح.
// يُخزَّن الرمز المختار داخل حقل data في جدول corrections بوصفه reasonCode، دون تغيير مخطط قاعدة البيانات.
export const correctionReasonCodes:Record<string,string>={
 data_entry:'خطأ إدخال بيانات',
 reading_error:'خطأ قراءة عداد / مؤشر',
 maintenance_effect:'أثر صيانة أو عمرة',
 audit_finding:'نتيجة تدقيق داخلي أو جهة رقابية',
 system_migration:'تسوية ترحيل من نظام سابق',
 other:'أخرى — تُوضَّح تفصيلًا في السبب'
};
export function reasonCodeLabel(code:any):string{return correctionReasonCodes[code]||'غير محدد'}
export function isValidReasonCode(v:any):boolean{return typeof v==='string'&&Object.prototype.hasOwnProperty.call(correctionReasonCodes,v)}
export type ReasonItem={id:string,code:string,label:string,active:boolean,builtin:boolean};
export const defaultReasonItems:ReasonItem[]=Object.entries(correctionReasonCodes).map(([code,label])=>({id:'builtin-'+code,code,label,active:true,builtin:true}));
// قائمة الرموز المُدارة: إضافة وتعديل تسمية وتعطيل فقط — لا حذف ولا تغيير المفتاح الثابت (حماية سلسلة التدقيق).
export function normalizeReasonList(raw:any,prior?:any):{items:ReasonItem[]}{
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>60)throw Error('قائمة رموز سبب التصحيح غير صالحة');
 const items:ReasonItem[]=raw.items.map((it:any,n:number)=>{
  const code=String(it?.code||'').trim(),label=String(it?.label||'').trim();
  if(!/^[A-Za-z0-9_-]{1,40}$/.test(code))throw Error('مفتاح رمز السبب رقم '+(n+1)+' غير صالح');
  if(!label||label.length>80)throw Error('تسمية رمز السبب رقم '+(n+1)+' مطلوبة بحد 80 حرفًا');
  return {id:String(it?.id||'code-'+code),code,label,active:it?.active!==false,builtin:it?.builtin===true};
 });
 const codes=new Set<string>(),labels=new Set<string>();
 for(const it of items){
  if(codes.has(it.code))throw Error('مفتاح رمز السبب مكرر: '+it.code);
  if(labels.has(it.label))throw Error('تسمية رمز السبب مكررة: '+it.label);
  codes.add(it.code);labels.add(it.label);
 }
 if(Array.isArray(prior?.items)&&prior.items.length){
  for(const old of prior.items){
   const kept=items.find((i:ReasonItem)=>i.id===old.id||i.code===old.code);
   if(!kept)throw Error('لا يمكن حذف رمز سبب قائم؛ استخدم التعطيل لحماية الطلبات السابقة');
   if(kept.code!==old.code)throw Error('لا يمكن تغيير المفتاح الثابت لرمز السبب؛ عدّل التسمية فقط');
  }
 }
 return {items};
}
