// أماكن إصدار شهادات الطائرات — قائمة مُدارة من شاشة الإعدادات ومتزامنة مع نموذج
// «إضافة / تعديل / تجديد شهادة». النمط يوازي جهات الإصدار وأنواع الشهادات:
// قيم مدمجة حقيقية تُزرع كقائمة ابتدائية، ويُضاف إليها عناصر مخصصة من
// «تهيئة النظام» (نوع الإعداد places_of_issue / code list في settings_versions).
// لا حذف — التعطيل فقط لحماية الشهادات المسجلة، وكل حفظ ينشئ إصدارًا موثقًا.

export type PlaceOfIssueItem={id:string,label:string,active:boolean,builtin:boolean};

export const BUILTIN_PLACE_OF_ISSUE_ITEMS:PlaceOfIssueItem[]=[
 {id:'amman-carc',label:'Amman, Jordan (CARC)',active:true,builtin:true},
 {id:'abu-dhabi-gcaa',label:'Abu Dhabi, UAE (GCAA)',active:true,builtin:true},
 {id:'cologne-easa',label:'Cologne, Germany (EASA)',active:true,builtin:true},
 {id:'oklahoma-city-faa',label:'Oklahoma City, USA (FAA)',active:true,builtin:true},
 {id:'washington-faa',label:'Washington, DC, USA (FAA)',active:true,builtin:true},
 {id:'riyadh-gaca',label:'Riyadh, Saudi Arabia (GACA)',active:true,builtin:true},
 {id:'doha-qcaa',label:'Doha, Qatar (QCAA)',active:true,builtin:true},
 {id:'manama-bcaa',label:'Manama, Bahrain (BCAA)',active:true,builtin:true},
 {id:'muscat-oman',label:'Muscat, Oman (CAA)',active:true,builtin:true},
 {id:'kuwait-dgca',label:'Kuwait City, Kuwait (DGCA)',active:true,builtin:true},
 {id:'cairo-ecaa',label:'Cairo, Egypt (ECAA)',active:true,builtin:true},
 {id:'london-uk-caa',label:'London, UK (CAA)',active:true,builtin:true},
 {id:'norwich-uk-caa',label:'Norwich, UK (CAA)',active:true,builtin:true},
 {id:'ottawa-tcca',label:'Ottawa, Canada (TCCA)',active:true,builtin:true},
 {id:'canberra-casa',label:'Canberra, Australia (CASA)',active:true,builtin:true},
 {id:'beijing-caac',label:'Beijing, China (CAAC)',active:true,builtin:true},
 {id:'tokyo-jcab',label:'Tokyo, Japan (JCAB)',active:true,builtin:true},
 {id:'brasilia-anac',label:'Brasília, Brazil (ANAC)',active:true,builtin:true},
 {id:'mexico-city-afac',label:'Mexico City, Mexico (AFAC)',active:true,builtin:true},
 {id:'new-delhi-dgca',label:'New Delhi, India (DGCA)',active:true,builtin:true},
 {id:'singapore-caas',label:'Singapore (CAAS)',active:true,builtin:true},
 {id:'paris-dgac',label:'Paris, France (DGAC)',active:true,builtin:true},
 {id:'madrid-aesa',label:'Madrid, Spain (AESA)',active:true,builtin:true},
 {id:'dublin-iaa',label:'Dublin, Ireland (IAA)',active:true,builtin:true},
 {id:'geneva-foca',label:'Geneva, Switzerland (FOCA)',active:true,builtin:true},
 {id:'pretoria-sacaa',label:'Pretoria, South Africa (SACAA)',active:true,builtin:true},
 {id:'nairobi-kcaa',label:'Nairobi, Kenya (KCAA)',active:true,builtin:true},
 {id:'seoul-molit',label:'Seoul, South Korea (MOLIT)',active:true,builtin:true},
 {id:'hong-kong-cad',label:'Hong Kong (CAD)',active:true,builtin:true},
 {id:'wellington-caa-nz',label:'Wellington, New Zealand (CAA)',active:true,builtin:true},
 {id:'amsterdam-ilt',label:'Amsterdam, Netherlands (ILT)',active:true,builtin:true},
];

export const BUILTIN_PLACE_OF_ISSUE_IDS:string[]=[];BUILTIN_PLACE_OF_ISSUE_IDS.push(...BUILTIN_PLACE_OF_ISSUE_ITEMS.map(i=>i.id));
export const CUSTOM_PLACE_OF_ISSUE_PATTERN=/^custom_[A-Za-z0-9_-]{1,40}$/;
export const defaultPlaceOfIssueItems=BUILTIN_PLACE_OF_ISSUE_ITEMS;

export function normalizePlaceOfIssueList(raw:Record<string,unknown>,prior?:Record<string,unknown>):{items:PlaceOfIssueItem[]}{
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>60)throw Error('قائمة أماكن الإصدار غير صالحة');
 const items:PlaceOfIssueItem[]=raw.items.map((it:Record<string,unknown>,n:number)=>{
  const id=String(it?.id||'').trim(),label=String(it?.label||'').trim();
  const builtin=BUILTIN_PLACE_OF_ISSUE_IDS.includes(id);
  if(!builtin&&!CUSTOM_PLACE_OF_ISSUE_PATTERN.test(id))throw Error('معرّف مكان الإصدار رقم '+(n+1)+' غير صالح — العناصر المضافة تبدأ بـ custom_');
  if(!label||label.length>80||/[\x00-\x1f]/.test(label))throw Error('تسمية مكان الإصدار رقم '+(n+1)+' مطلوبة بحد 80 حرفًا دون رموز تحكم');
  return {id,label,active:it?.active!==false,builtin};
 });
 const ids=new Set<string>(),labels=new Set<string>();
 for(const it of items){
  if(ids.has(it.id))throw Error('معرّف مكان الإصدار مكرر: '+it.id);
  if(labels.has(it.label))throw Error('تسمية مكان الإصدار مكررة: '+it.label);
  ids.add(it.id);labels.add(it.label);
 }
 if(Array.isArray((prior as Record<string,unknown>)?.items)&&((prior as Record<string,unknown>).items as unknown[]).length){
  for(const oldItem of (prior as Record<string,unknown>).items as unknown[]){
   if(!items.find(i=>i.id===(oldItem as Record<string,unknown>)?.id))throw Error('لا يمكن حذف مكان إصدار قائم؛ استخدم التعطيل لحماية الشهادات المسجلة به');
  }
 }
 return {items};
}

// قراءة متسامحة للقائمة المُدارة عند العرض: تتجاهل العناصر التالفة بدل أن تفشل
// الشاشة، وتعود للقائمة الافتراضية عند غياب الإعداد أو إفراغه.
export function placeOfIssueItemsFromSetting(setting:Record<string,unknown>):PlaceOfIssueItem[]{
 const raw=(setting?.data as Record<string,unknown>)?.items;
 if(!Array.isArray(raw))return defaultPlaceOfIssueItems.map(i=>({...i}));
 const items:PlaceOfIssueItem[]=[],seen=new Set<string>();
 for(const it of raw){
  if(!it||typeof it!=='object')continue;
  const id=String(it.id||'').trim();
  const builtin=BUILTIN_PLACE_OF_ISSUE_IDS.includes(id);
  if(!builtin&&!CUSTOM_PLACE_OF_ISSUE_PATTERN.test(id))continue;
  if(seen.has(id))continue;
  seen.add(id);
  const label=String(it.label||'').trim().replace(/[\x00-\x1f]/g,'').slice(0,80);
  items.push({id,label:label||id,active:it.active!==false,builtin});
 }
 if(!items.length)return defaultPlaceOfIssueItems.map(i=>({...i}));
 return items;
}

// قاعدة الكتابة المعتمدة على مستوى API (تُفحص في مسار POST لشهادات الطائرات):
// - المكان إلزامي دائمًا للسجلات الجديدة والتعديل.
// - القيمة المطابقة للقيمة النصية المحفوظة في السجل القديم تُقبل عند التعديل دون تغييرها.
// - القيمة غير الموجودة تُرفض، والقيمة المعطّلة تُرفض للسجلات الجديدة وتُقبل عند تحديث سجل قائم بها.
export function placeOfIssueWriteError(placeOfIssue:string,items:PlaceOfIssueItem[],oldPlaceOfIssue?:string):string{
 const value=String(placeOfIssue||'').trim();
 if(!value)return'مكان الإصدار مطلوب. اختر مكان الإصدار من القائمة';
 const previous=String(oldPlaceOfIssue||'');
 if(value===previous)return'';
 const item=items.find(i=>i.id===value);
 if(!item)return'مكان الإصدار غير معتمد. أضفه أو فعّله من الإعدادات ← تهيئة النظام ← مكان الإصدار';
 if(!item.active)return'مكان الإصدار «'+item.label+'» معطّل في الإعدادات؛ فعّله من «مكان الإصدار» أو اختر مكانًا آخر';
 return'';
}
