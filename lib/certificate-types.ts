// أنواع شهادات الطائرات — قائمة مُدارة من شاشة الإعدادات ومتزامنة مع نموذج «إضافة شهادة».
// النمط يوازي رموز سبب التصحيح: الأنواع المدمجة تُزرع كقائمة ابتدائية، ويُضاف إليها
// أنواع مخصصة من إعدادات «تهيئة النظام» (نوع الإعداد certificate_types / code list في
// settings_versions). لا حذف — التعطيل فقط لحماية الشهادات المسجلة، وكل حفظ ينشئ
// إصدارًا موثقًا في سجل الإعدادات.
// الأنواع الست المدمجة تحتفظ بسلوكها الثابت: وثائق التجديد الدوري (التسجيل / التأمين /
// رخصة اللاسلكي) تفرض تاريخ انتهاء، وCofA والضوضاء و«أخرى» تُبقيه اختياريًا.

export type CertificateTypeItem={id:string,label:string,active:boolean,requiresExpiry:boolean,builtin:boolean};

export const BUILTIN_CERTIFICATE_TYPE_ITEMS:CertificateTypeItem[]=[
 {id:'cofa',label:'شهادة الصلاحية للطيران (CofA)',active:true,requiresExpiry:false,builtin:true},
 {id:'cofr',label:'شهادة التسجيل (CofR)',active:true,requiresExpiry:true,builtin:true},
 {id:'insurance',label:'وثيقة التأمين',active:true,requiresExpiry:true,builtin:true},
 {id:'radio_license',label:'رخصة المحطة اللاسلكية',active:true,requiresExpiry:true,builtin:true},
 {id:'noise',label:'شهادة الضوضاء',active:true,requiresExpiry:false,builtin:true},
 {id:'other',label:'أخرى',active:true,requiresExpiry:false,builtin:true},
];

export const BUILTIN_CERTIFICATE_TYPE_IDS:string[]=[];BUILTIN_CERTIFICATE_TYPE_IDS.push(...BUILTIN_CERTIFICATE_TYPE_ITEMS.map(i=>i.id));
const builtinExpiry=(id:string)=>!!BUILTIN_CERTIFICATE_TYPE_ITEMS.find(i=>i.id===id)?.requiresExpiry;

// الأنواع المضافة من الإعدادات تحمل المفتاح البادئ custom_ ليتم تمييزها عن المدمجة
// على مسار الاستعادة المتسامح (backup) دون فتح الباب لأي نص عشوائي.
export const CUSTOM_CERTIFICATE_TYPE_PATTERN=/^custom_[A-Za-z0-9_-]{1,40}$/;

export const defaultCertificateTypeItems=BUILTIN_CERTIFICATE_TYPE_ITEMS;

// قائمة الأنواع المُدارة: إضافة وتعديل تسمية وتعطيل فقط — لا حذف ولا تغيير المفتاح
// الثابت (حماية سلسلة التدقيق)، وسلوك «يتطلب تاريخ انتهاء» للأنواع المدمجة ثابت.
export function normalizeCertificateTypeList(raw:any,prior?:any):{items:CertificateTypeItem[]}{
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>60)throw Error('قائمة أنواع شهادات الطائرات غير صالحة');
 const items:CertificateTypeItem[]=raw.items.map((it:any,n:number)=>{
  const id=String(it?.id||'').trim(),label=String(it?.label||'').trim();
  const builtin=BUILTIN_CERTIFICATE_TYPE_IDS.includes(id);
  if(!builtin&&!CUSTOM_CERTIFICATE_TYPE_PATTERN.test(id))throw Error('معرّف نوع الشهادة رقم '+(n+1)+' غير صالح — الأنواع المضافة تبدأ بـ custom_');
  if(!label||label.length>80||/[\x00-\x1f]/.test(label))throw Error('تسمية نوع الشهادة رقم '+(n+1)+' مطلوبة بحد 80 حرفًا دون رموز تحكم');
  return {id,label,active:it?.active!==false,requiresExpiry:builtin?builtinExpiry(id):it?.requiresExpiry===true,builtin};
 });
 const ids=new Set<string>(),labels=new Set<string>();
 for(const it of items){
  if(ids.has(it.id))throw Error('معرّف نوع الشهادة مكرر: '+it.id);
  if(labels.has(it.label))throw Error('تسمية نوع الشهادة مكررة: '+it.label);
  ids.add(it.id);labels.add(it.label);
 }
 if(Array.isArray(prior?.items)&&prior.items.length){
  for(const oldItem of prior.items){
   if(!items.find(i=>i.id===oldItem?.id))throw Error('لا يمكن حذف نوع شهادة قائم؛ استخدم التعطيل لحماية الشهادات المسجلة به');
  }
 }
 return {items};
}

// قراءة متسامحة للقائمة المُدارة عند العرض: تتجاهل العناصر التالفة بدل أن تفشل
// الشاشة، وتعود للقائمة الافتراضية عند غياب الإعداد أو إفراغه.
export function certificateItemsFromSetting(setting:any):CertificateTypeItem[]{
 const raw=setting?.data?.items;
 if(!Array.isArray(raw))return defaultCertificateTypeItems.map(i=>({...i}));
 const items:CertificateTypeItem[]=[],seen=new Set<string>();
 for(const it of raw){
  if(!it||typeof it!=='object')continue;
  const id=String(it.id||'').trim();
  const builtin=BUILTIN_CERTIFICATE_TYPE_IDS.includes(id);
  if(!builtin&&!CUSTOM_CERTIFICATE_TYPE_PATTERN.test(id))continue;
  if(seen.has(id))continue;
  seen.add(id);
  const label=String(it.label||'').trim().replace(/[\x00-\x1f]/g,'').slice(0,80);
  items.push({id,label:label||id,active:it.active!==false,requiresExpiry:builtin?builtinExpiry(id):it.requiresExpiry===true,builtin});
 }
 if(!items.length)return defaultCertificateTypeItems.map(i=>({...i}));
 return items;
}

// معرفات الأنواع التي يفرض نموذج الإدخال عليها تاريخ انتهاء (تشمل الأنواع المخصصة
// المعلَّمة بذلك؛ المعطل يبقى مفروضًا لأن طبيعة الوثيقة لا تتغير بتعطيل القائمة).
export function certificateExpiryRequiredIds(items:CertificateTypeItem[]):string[]{return items.filter(i=>i.requiresExpiry).map(i=>i.id)}
