// أنواع شهادات الطائرات — قائمة مُدارة من شاشة الإعدادات ومتزامنة مع نموذج «إضافة شهادة».
// النمط يوازي رموز سبب التصحيح: الأنواع المدمجة تُزرع كقائمة ابتدائية، ويُضاف إليها
// أنواع مخصصة من إعدادات «تهيئة النظام» (نوع الإعداد certificate_types / code list في
// settings_versions). لا حذف — التعطيل فقط لحماية الشهادات المسجلة، وكل حفظ ينشئ
// إصدارًا موثقًا في سجل الإعدادات.
// الأنواع الست المدمجة تحتفظ بسلوكها الثابت: وثائق التجديد الدوري (التسجيل / التأمين /
// رخصة اللاسلكي) تفرض تاريخ انتهاء، وCofA والضوضاء و«أخرى» تُبقيه اختياريًا.

export type CertificateTypeItem={id:string,label:string,active:boolean,requiresExpiry:boolean,builtin:boolean,defaultValidityMonths:number};

export const BUILTIN_CERTIFICATE_TYPE_ITEMS:CertificateTypeItem[]=[
 {id:'cofa',label:'شهادة الصلاحية للطيران (CofA)',active:true,requiresExpiry:false,builtin:true,defaultValidityMonths:0},
 {id:'cofr',label:'شهادة التسجيل (CofR)',active:true,requiresExpiry:true,builtin:true,defaultValidityMonths:0},
 {id:'insurance',label:'وثيقة التأمين',active:true,requiresExpiry:true,builtin:true,defaultValidityMonths:0},
 {id:'radio_license',label:'رخصة المحطة اللاسلكية',active:true,requiresExpiry:true,builtin:true,defaultValidityMonths:0},
 {id:'noise',label:'شهادة الضوضاء',active:true,requiresExpiry:false,builtin:true,defaultValidityMonths:0},
 {id:'arc',label:'شهادة مراجعة صلاحية الطيران (ARC)',active:true,requiresExpiry:true,builtin:true,defaultValidityMonths:0},
 {id:'weight_balance',label:'شهادة الوزن والتوازن',active:true,requiresExpiry:false,builtin:true,defaultValidityMonths:0},
 {id:'rvsm',label:'موافقة RVSM',active:true,requiresExpiry:false,builtin:true,defaultValidityMonths:0},
 {id:'etops',label:'موافقة ETOPS',active:true,requiresExpiry:false,builtin:true,defaultValidityMonths:0},
 {id:'engine_certificate',label:'شهادة المحرك',active:true,requiresExpiry:false,builtin:true,defaultValidityMonths:0},
 {id:'apu_certificate',label:'شهادة APU',active:true,requiresExpiry:false,builtin:true,defaultValidityMonths:0},
 {id:'other',label:'أخرى',active:true,requiresExpiry:false,builtin:true,defaultValidityMonths:0},
];

// حدود المدة الافتراضية للاقتراح التلقائي: من 0 (بلا اقتراح) إلى 120 شهرًا (عشر سنوات).
// المدة اقتراح فقط يعرضه النموذج عند إدخال تاريخ الإصدار ويبقى قابلًا للتعديل بحرية،
// وللأنواع المدمجة والمضافة على حد سواء — سلوك «يتطلب تاريخ انتهاء» المدمج لا يتأثر بها.
export const MAX_DEFAULT_VALIDITY_MONTHS=120;

// إضافة أشهر كاملة إلى تاريخ بصيغة ISO (YYYY-MM-DD) مع تثبيت اليوم في نهاية الشهر
// (31 كانون الثاني + شهر = 28/29 شباط حسب السنة الكبيسة). تُرجع '' عند إدخال غير صالح.
export function addMonthsISO(iso:string,months:number):string{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(iso||'')))return'';
 const m=Number(months);
 if(!Number.isInteger(m)||m<1||m>MAX_DEFAULT_VALIDITY_MONTHS)return'';
 const [y,mm,dd]=String(iso).split('-').map(Number);
 if(mm<1||mm>12||dd<1||dd>31)return'';
 const base=new Date(Date.UTC(y,mm-1,dd));
 if(base.getUTCMonth()!==mm-1||base.getUTCDate()!==dd)return'';
 const offset=mm-1+m;
 const targetYear=y+Math.floor(offset/12);
 const targetMonth=(offset%12)+1;
 const daysInTarget=new Date(Date.UTC(targetYear,targetMonth,0)).getUTCDate();
 const day=Math.min(dd,daysInTarget);
 return `${String(targetYear).padStart(4,'0')}-${String(targetMonth).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}

export const BUILTIN_CERTIFICATE_TYPE_IDS:string[]=BUILTIN_CERTIFICATE_TYPE_ITEMS.map(i=>i.id);
const builtinExpiry=(id:string)=>!!BUILTIN_CERTIFICATE_TYPE_ITEMS.find(i=>i.id===id)?.requiresExpiry;

// الأنواع المضافة من الإعدادات تحمل المفتاح البادئ custom_ ليتم تمييزها عن المدمجة
// على مسار الاستعادة المتسامح (backup) دون فتح الباب لأي نص عشوائي.
export const CUSTOM_CERTIFICATE_TYPE_PATTERN=/^custom_[A-Za-z0-9_-]{1,40}$/;

export const defaultCertificateTypeItems=BUILTIN_CERTIFICATE_TYPE_ITEMS;

// Saved managed lists from older releases can miss built-in types added later.
// Keep the saved items and customizations, then append the missing built-ins.
const withMissingBuiltins=(items:CertificateTypeItem[]):CertificateTypeItem[]=>{
 const seen=new Set(items.map(i=>i.id));
 return [...items,...defaultCertificateTypeItems.filter(i=>!seen.has(i.id)).map(i=>({...i}))];
};

// قائمة الأنواع المُدارة: إضافة وتعديل تسمية وتعطيل فقط — لا حذف ولا تغيير المفتاح
// الثابت (حماية سلسلة التدقيق)، وسلوك «يتطلب تاريخ انتهاء» للأنواع المدمجة ثابت.
export function normalizeCertificateTypeList(raw:Record<string,unknown>,prior?:Record<string,unknown>):{items:CertificateTypeItem[]}{
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>60)throw Error('قائمة أنواع شهادات الطائرات غير صالحة');
 const items:CertificateTypeItem[]=withMissingBuiltins(raw.items.map((it:Record<string,unknown>,n:number)=>{
  const id=String(it?.id||'').trim(),label=String(it?.label||'').trim();
  const builtin=BUILTIN_CERTIFICATE_TYPE_IDS.includes(id);
  if(!builtin&&!CUSTOM_CERTIFICATE_TYPE_PATTERN.test(id))throw Error('معرّف نوع الشهادة رقم '+(n+1)+' غير صالح — الأنواع المضافة تبدأ بـ custom_');
  if(!label||label.length>80||/[\x00-\x1f]/.test(label))throw Error('تسمية نوع الشهادة رقم '+(n+1)+' مطلوبة بحد 80 حرفًا دون رموز تحكم');
  const rawMonths=it?.defaultValidityMonths;
  const months=rawMonths===undefined||rawMonths===null||rawMonths===''?0:Number(rawMonths);
  if(!Number.isInteger(months)||months<0||months>MAX_DEFAULT_VALIDITY_MONTHS)throw Error('المدة الافتراضية لتجديد نوع الشهادة رقم '+(n+1)+' يجب أن تكون عدد أشهر صحيحًا من 0 إلى '+MAX_DEFAULT_VALIDITY_MONTHS+' (0 = بلا اقتراح)');
  return {id,label,active:it?.active!==false,requiresExpiry:builtin?builtinExpiry(id):it?.requiresExpiry===true,builtin,defaultValidityMonths:months};
 }));
 if(items.length>60)throw Error('قائمة أنواع شهادات الطائرات غير صالحة');
 const ids=new Set<string>(),labels=new Set<string>();
 for(const it of items){
  if(ids.has(it.id))throw Error('معرّف نوع الشهادة مكرر: '+it.id);
  if(labels.has(it.label))throw Error('تسمية نوع الشهادة مكررة: '+it.label);
  ids.add(it.id);labels.add(it.label);
 }
 if(Array.isArray((prior as Record<string,unknown>)?.items)&&((prior as Record<string,unknown>).items as unknown[]).length){
  for(const oldItem of (prior as Record<string,unknown>).items as unknown[]){
   if(!items.find(i=>i.id===(oldItem as Record<string,unknown>)?.id))throw Error('لا يمكن حذف نوع شهادة قائم؛ استخدم التعطيل لحماية الشهادات المسجلة به');
  }
 }
 return {items};
}

// قراءة متسامحة للقائمة المُدارة عند العرض: تتجاهل العناصر التالفة بدل أن تفشل
// الشاشة، وتعود للقائمة الافتراضية عند غياب الإعداد أو إفراغه.
export function certificateItemsFromSetting(setting:Record<string,unknown>):CertificateTypeItem[]{
 const raw=(setting?.data as Record<string,unknown>)?.items;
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
  const m=Number(it.defaultValidityMonths);
  const months=Number.isInteger(m)&&m>=0&&m<=MAX_DEFAULT_VALIDITY_MONTHS?m:0;
  items.push({id,label:label||id,active:it.active!==false,requiresExpiry:builtin?builtinExpiry(id):it.requiresExpiry===true,builtin,defaultValidityMonths:months});
 }
 // Existing saved lists keep working while new built-in types still appear.
 return withMissingBuiltins(items);
}

// معرفات الأنواع التي يفرض نموذج الإدخال عليها تاريخ انتهاء (تشمل الأنواع المخصصة
// المعلَّمة بذلك؛ المعطل يبقى مفروضًا لأن طبيعة الوثيقة لا تتغير بتعطيل القائمة).
export function certificateExpiryRequiredIds(items:CertificateTypeItem[]):string[]{return items.filter(i=>i.requiresExpiry).map(i=>i.id)}
