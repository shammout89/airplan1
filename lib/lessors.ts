// الجهات المؤجرة (Lessors) — قائمة مُدارة من «الإعدادات ← تهيئة النظام» ومتزامنة
// مع حقل «الجهة المؤجرة» في نموذج عقد الإيجار، بالنمط ذاته الذي بُنيت به قائمة
// جهات إصدار الشهادات: نوع الإعداد lessors / code list في settings_versions.
// لا توجد قيم مدمجة: أطراف الإيجار خاصة بكل شركة، فلا تُفترض أسماء تجارية.
// لا حذف — التعطيل فقط لحماية العقود المسجلة، وكل حفظ ينشئ إصدارًا موثقًا.
// سجل العقد يحفظ تسمية الجهة وقت الحفظ (لا المعرّف)، فتبقى العقود القديمة
// معروضة ومقروءة كما حُفظت، ويُقبل تحريرها دون تغيير الجهة حتى لو عُطّلت لاحقًا.

export type LessorItem={id:string,label:string,active:boolean,builtin:boolean};
type LessorRawItem={id?:unknown,label?:unknown,active?:unknown};
type LessorRawList={items?:LessorRawItem[]};
type LessorSetting={data?:{items?:unknown}};

export const MAX_LESSORS=60;
export const MAX_LESSOR_LABEL=80;

// الجهات المضافة تحمل المفتاح البادئ custom_ ليتم تمييزها عن أي نص عشوائي على
// مسار القراءة المتسامحة والاستعادة، مع السماح بحروف وأرقام وشرطة فقط.
export const CUSTOM_LESSOR_PATTERN=/^custom_[A-Za-z0-9_-]{1,40}$/;

export const defaultLessorItems:LessorItem[]=[];

// قائمة الجهات المُدارة: إضافة وتعديل تسمية وتعطيل فقط — لا حذف ولا تغيير للمفتاح
// الثابت (حماية سلسلة التدقيق)، على النمط ذاته الذي في normalizeIssuingAuthorityList.
export function normalizeLessorList(raw:LessorRawList|undefined,prior?:LessorRawList):{items:LessorItem[]}{
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>MAX_LESSORS)throw Error('قائمة الجهات المؤجرة غير صالحة — أضف جهة واحدة على الأقل بحد '+MAX_LESSORS+' جهة');
 const items:LessorItem[]=raw.items.map((it,n:number)=>{
  const id=String(it?.id||'').trim(),label=String(it?.label||'').normalize('NFC').trim().replace(/\s+/g,' ');
  if(!CUSTOM_LESSOR_PATTERN.test(id))throw Error('معرّف الجهة المؤجرة رقم '+(n+1)+' غير صالح — الجهات المضافة تبدأ بـ custom_');
  if(!label||label.length>MAX_LESSOR_LABEL||/[\x00-\x1f\x7f]/.test(label))throw Error('تسمية الجهة المؤجرة رقم '+(n+1)+' مطلوبة بحد '+MAX_LESSOR_LABEL+' حرفًا دون رموز تحكم');
  return {id,label,active:it?.active!==false,builtin:false};
 });
 const ids=new Set<string>(),labels=new Set<string>();
 for(const it of items){
  if(ids.has(it.id))throw Error('معرّف الجهة المؤجرة مكرر: '+it.id);
  const key=it.label.toLocaleLowerCase('ar');
  if(labels.has(key))throw Error('تسمية الجهة المؤجرة مكررة: '+it.label);
  ids.add(it.id);labels.add(key);
 }
 if(Array.isArray(prior?.items)&&prior.items.length){
  for(const oldItem of prior.items){
   if(!items.find(i=>i.id===oldItem?.id))throw Error('لا يمكن حذف جهة مؤجرة قائمة؛ استخدم التعطيل لحماية العقود المسجلة بها');
  }
 }
 return {items};
}

// قراءة متسامحة للقائمة المُدارة عند العرض: تتجاهل العناصر التالفة بدل أن تفشل
// الشاشة، وتعود إلى قائمة فارغة عند غياب الإعداد أو إفراغه.
export function lessorItemsFromSetting(setting:LessorSetting|undefined):LessorItem[]{
 const raw=setting?.data?.items;
 if(!Array.isArray(raw))return defaultLessorItems.map(i=>({...i}));
 const items:LessorItem[]=[],ids=new Set<string>();
 for(const it of raw){
  if(!it||typeof it!=='object')continue;
  const id=String(it.id||'').trim();
  if(!CUSTOM_LESSOR_PATTERN.test(id)||ids.has(id))continue;
  ids.add(id);
  const label=String(it.label||'').normalize('NFC').trim().replace(/\s+/g,' ').replace(/[\x00-\x1f\x7f]/g,'').slice(0,MAX_LESSOR_LABEL);
  items.push({id,label:label||id,active:it.active!==false,builtin:false});
 }
 return items.slice(0,MAX_LESSORS);
}

// قاعدة الكتابة المعتمدة على مستوى API لنموذج عقد الإيجار:
// - القائمة غير المهيأة (فارغة) لا تقيّد الإدخال، حفاظًا على العقود والنسخ
//   الاحتياطية القديمة القادمة بنص حر.
// - بعد تهيئة القائمة: الجهة المطابقة لتسمية موجودة ومفعّلة تُقبل، وتُقبل أيضًا
//   القيمة النصية المحفوظة في السجل ذاته (تحرير عقد قديم دون تغيير الجهة).
// - تُرفض التسمية غير الموجودة أو الموجودة لكنها معطّلة، مع رسالة تُرشد إلى التبويب.
export function lessorWriteError(lessor:string,items:LessorItem[],oldLessor?:string):string{
 if(!lessor)return'الجهة المؤجرة مطلوبة';
 const previous=String(oldLessor||'');
 if(lessor===previous)return'';
 if(!items.length)return'';
 const item=items.find(i=>i.label===lessor);
 if(!item)return'الجهة المؤجرة غير معتمدة. أضفها من الإعدادات ← تهيئة النظام ← الجهات المؤجرة أو اختر جهة من القائمة';
 if(!item.active)return'الجهة المؤجرة «'+item.label+'» معطّلة في الإعدادات؛ فعّلها من «الجهات المؤجرة» أو اختر جهة أخرى';
 return'';
}
