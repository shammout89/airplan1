// جهات إصدار شهادات الطائرات — قائمة مُدارة من شاشة الإعدادات ومتزامنة مع نموذج
// «إضافة / تجديد شهادة» بالنمط ذاته الذي بُني به تبويب «أنواع شهادات الطائرات»
// (0.25.0): القيم المدمجة تُزرع كقائمة ابتدائية، ويُضاف إليها جهات مخصصة من
// «تهيئة النظام» (نوع الإعداد issuing_authorities / code list في settings_versions).
// لا حذف — التعطيل فقط لحماية الشهادات المسجلة، وكل حفظ ينشئ إصدارًا موثقًا.
// سجلات الشهادات القديمة المحفوظة بنص حر تبقى معروضة بقيمتها الأصلية عند التعديل.

export type IssuingAuthorityItem={id:string,label:string,active:boolean,builtin:boolean};

export const BUILTIN_ISSUING_AUTHORITY_ITEMS:IssuingAuthorityItem[]=[
 {id:'carc',label:'هيئة تنظيم الطيران المدني الأردنية (CARC)',active:true,builtin:true},
 {id:'gcaa',label:'هيئة الطيران المدني العامة (GCAA)',active:true,builtin:true},
 {id:'easa',label:'الوكالة الأوروبية لسلامة الطيران (EASA)',active:true,builtin:true},
 {id:'faa',label:'الإدارة الفيدرالية للطيران (FAA)',active:true,builtin:true},
];

export const BUILTIN_ISSUING_AUTHORITY_IDS:string[]=[];BUILTIN_ISSUING_AUTHORITY_IDS.push(...BUILTIN_ISSUING_AUTHORITY_ITEMS.map(i=>i.id));

// الجهات المضافة من الإعدادات تحمل المفتاح البادئ custom_ ليتم تمييزها عن المدمجة
// على مسار الاستعادة المتسامح (backup) دون فتح الباب لأي نص عشوائي.
export const CUSTOM_ISSUING_AUTHORITY_PATTERN=/^custom_[A-Za-z0-9_-]{1,40}$/;

export const defaultIssuingAuthorityItems=BUILTIN_ISSUING_AUTHORITY_ITEMS;

// قائمة الجهات المُدارة: إضافة وتعديل تسمية وتعطيل فقط — لا حذف ولا تغيير المفتاح
// الثابت (حماية سلسلة التدقيق)، على النمط ذاته الذي في normalizeCertificateTypeList.
export function normalizeIssuingAuthorityList(raw:Record<string,unknown>,prior?:Record<string,unknown>):{items:IssuingAuthorityItem[]}{
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>60)throw Error('قائمة جهات إصدار الشهادات غير صالحة');
 const items:IssuingAuthorityItem[]=raw.items.map((it:Record<string,unknown>,n:number)=>{
  const id=String(it?.id||'').trim(),label=String(it?.label||'').trim();
  const builtin=BUILTIN_ISSUING_AUTHORITY_IDS.includes(id);
  if(!builtin&&!CUSTOM_ISSUING_AUTHORITY_PATTERN.test(id))throw Error('معرّف جهة الإصدار رقم '+(n+1)+' غير صالح — الجهات المضافة تبدأ بـ custom_');
  if(!label||label.length>80||/[\x00-\x1f]/.test(label))throw Error('تسمية جهة الإصدار رقم '+(n+1)+' مطلوبة بحد 80 حرفًا دون رموز تحكم');
  return {id,label,active:it?.active!==false,builtin};
 });
 const ids=new Set<string>(),labels=new Set<string>();
 for(const it of items){
  if(ids.has(it.id))throw Error('معرّف جهة الإصدار مكرر: '+it.id);
  if(labels.has(it.label))throw Error('تسمية جهة الإصدار مكررة: '+it.label);
  ids.add(it.id);labels.add(it.label);
 }
 if(Array.isArray((prior as Record<string,unknown>)?.items)&&((prior as Record<string,unknown>).items as unknown[]).length){
  for(const oldItem of (prior as Record<string,unknown>).items as unknown[]){
   if(!items.find(i=>i.id===(oldItem as Record<string,unknown>)?.id))throw Error('لا يمكن حذف جهة إصدار قائمة؛ استخدم التعطيل لحماية الشهادات المسجلة بها');
  }
 }
 return {items};
}

// قراءة متسامحة للقائمة المُدارة عند العرض: تتجاهل العناصر التالفة بدل أن تفشل
// الشاشة، وتعود للقائمة الافتراضية عند غياب الإعداد أو إفراغه.
export function issuingAuthorityItemsFromSetting(setting:Record<string,unknown>):IssuingAuthorityItem[]{
 const raw=(setting?.data as Record<string,unknown>)?.items;
 if(!Array.isArray(raw))return defaultIssuingAuthorityItems.map(i=>({...i}));
 const items:IssuingAuthorityItem[]=[],seen=new Set<string>();
 for(const it of raw){
  if(!it||typeof it!=='object')continue;
  const id=String(it.id||'').trim();
  const builtin=BUILTIN_ISSUING_AUTHORITY_IDS.includes(id);
  if(!builtin&&!CUSTOM_ISSUING_AUTHORITY_PATTERN.test(id))continue;
  if(seen.has(id))continue;
  seen.add(id);
  const label=String(it.label||'').trim().replace(/[\x00-\x1f]/g,'').slice(0,80);
  items.push({id,label:label||id,active:it.active!==false,builtin});
 }
 if(!items.length)return defaultIssuingAuthorityItems.map(i=>({...i}));
 return items;
}

// قاعدة الكتابة المعتمدة على مستوى API (تُفحص في مسار POST لشهادات الطائرات):
// - القيمة الفارغة مسموحة دائمًا (الحقل اختياري).
// - قيمة غير موجودة في القائمة المُدارة تُرفض للسجلات الجديدة، وتُقبل فقط إذا
//   طابقت القيمة النصية المحفوظة في السجل ذاته (تحرير سجل قديم دون تغييرها).
// - قيمة موجودة لكنها معطّلة تُرفض للسجلات الجديدة وتُقبل عند تحديث سجل قائم بها.
export function issuingAuthorityWriteError(authority:string,items:IssuingAuthorityItem[],oldAuthority?:string):string{
 if(!authority)return'';
 const previous=String(oldAuthority||'');
 if(authority===previous)return'';
 const item=items.find(i=>i.id===authority);
 if(!item)return'جهة الإصدار غير معتمدة. أضفها أو فعّلها من الإعدادات ← تهيئة النظام ← جهات إصدار الشهادات';
 if(!item.active)return'جهة الإصدار «'+item.label+'» معطّلة في الإعدادات؛ فعّلها من «جهات إصدار الشهادات» أو اختر جهة أخرى';
 return'';
}
