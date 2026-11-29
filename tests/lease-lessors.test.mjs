// 0.58.0 — قائمة الجهات المؤجرة المُدارة من «الإعدادات ← تهيئة النظام» والمتزامنة
// مع نموذج عقد الإيجار. يغطي هذا الملف مُطبّع القائمة وقراءتها المتسامحة وقاعدة
// الكتابة على مستوى API وربط نوع الإعداد الجديد (lessors / list) في normalizeSetting.
// فحص وحداتي فقط؛ تفاعل الشاشة في tests/lease-lessor-sync.integration.mjs.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {defaultLessorItems,normalizeLessorList,lessorItemsFromSetting,lessorWriteError,CUSTOM_LESSOR_PATTERN,MAX_LESSORS,MAX_LESSOR_LABEL} from './lib/lessors';export {normalizeSetting} from './lib/settings';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/lease-lessors-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm'
});

const {defaultLessorItems,normalizeLessorList,lessorItemsFromSetting,lessorWriteError,CUSTOM_LESSOR_PATTERN,MAX_LESSORS,MAX_LESSOR_LABEL,normalizeSetting}=await import('../.sites-runtime/lease-lessors-test.mjs');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++},throws=(fn,m)=>{assert.throws(fn,Error,m);checks++};

// 1) لا تُفترض أسماء تجارية: القائمة تبدأ فارغة ويضيفها العميل بنفسه.
eq(defaultLessorItems,[]);
eq(MAX_LESSORS,60);
eq(CUSTOM_LESSOR_PATTERN.test('custom_aer-cap_01'),true);
eq(CUSTOM_LESSOR_PATTERN.test('aer-cap'),false);

// 2) التطبيع: تثبيت المسافات، إبقاء المفتاح، وتفعيل افتراضي.
const list=normalizeLessorList({items:[
 {id:'custom_cap',label:'  AerCap   Ireland ',active:true},
 {id:'custom_avolon',label:'Avolon',active:false},
 {id:'custom_alc',label:'Air   Lease  Corporation'}
]});
eq(list.items,[
 {id:'custom_cap',label:'AerCap Ireland',active:true,builtin:false},
 {id:'custom_avolon',label:'Avolon',active:false,builtin:false},
 {id:'custom_alc',label:'Air Lease Corporation',active:true,builtin:false}
]);

// 3) رفض المدخلات التالفة والحدود.
throws(()=>normalizeLessorList(null),'missing payload');
throws(()=>normalizeLessorList({items:[]}),'empty list');
throws(()=>normalizeLessorList({items:Array.from({length:MAX_LESSORS+1},(_,i)=>({id:'custom_'+i,label:'L'+i}))}),'too many lessors');
throws(()=>normalizeLessorList({items:[{id:'acme',label:'ACME'}]}),'id without custom_ prefix');
throws(()=>normalizeLessorList({items:[{id:'custom_a',label:'   '}]}),'blank label');
throws(()=>normalizeLessorList({items:[{id:'custom_a',label:'x'.repeat(MAX_LESSOR_LABEL+1)}]}),'long label');
throws(()=>normalizeLessorList({items:[{id:'custom_a',label:'A\u0000B'}]}),'control characters');
throws(()=>normalizeLessorList({items:[{id:'custom_a',label:'ACME'},{id:'custom_a',label:'OTHER'}]}),'duplicate id');
throws(()=>normalizeLessorList({items:[{id:'custom_a',label:'ACME'},{id:'custom_b',label:'acme'}]}),'duplicate label ignoring case');

// 4) لا حذف: كل مفتاح سابق يجب أن يبقى موجودًا (تعطيله مسموح).
const prior={items:[{id:'custom_a',label:'ACME',active:true},{id:'custom_b',label:'BETA',active:true}]};
eq(normalizeLessorList({items:[{id:'custom_a',label:'ACME'},{id:'custom_b',label:'BETA',active:false}]},prior).items[1].active,false);
throws(()=>normalizeLessorList({items:[{id:'custom_a',label:'ACME'}]},prior),'delete is refused');

// 5) القراءة المتسامحة للعرض: غياب الإعداد = قائمة فارغة، والعناصر التالفة تُتجاهل.
eq(lessorItemsFromSetting(null),[]);
eq(lessorItemsFromSetting({data:{}}),[]);
eq(lessorItemsFromSetting({data:{items:[{id:'free text',label:'FREE'},{id:'custom_ok',label:'  ACME  ',active:false},{id:'custom_ok',label:'DUPLICATE'},null]}}),[{id:'custom_ok',label:'ACME',active:false,builtin:false}]);

// 6) قاعدة الكتابة: القائمة الفارغة لا تقيّد (توافق النسخ والعقود القديمة)، وبعد
//    التهيئة تُقبل التسمية المفعّلة فقط أو القيمة المحفوظة في السجل نفسه.
const items=[{id:'custom_a',label:'ACME',active:true,builtin:false},{id:'custom_b',label:'BETA',active:false,builtin:false}];
eq(lessorWriteError('',items),'الجهة المؤجرة مطلوبة');
eq(lessorWriteError('ANY TEXT',[]),'');
eq(lessorWriteError('ACME',items),'');
eq(lessorWriteError('OTHER',items).includes('غير معتمدة'),true);
eq(lessorWriteError('BETA',items).includes('معطّلة'),true);
eq(lessorWriteError('BETA',items,'BETA'),'');
eq(lessorWriteError('ACME',items,'BETA'),'');
eq(lessorWriteError('ACME',items,'ACME'),'');

// 7) ربط نوع الإعداد الجديد في normalizeSetting كما في القوائم الأخرى.
const wired=normalizeSetting('lessors','list',{items:[{id:'custom_a',label:'ACME',active:true}]},[]);
eq(wired.items,[{id:'custom_a',label:'ACME',active:true,builtin:false}]);
throws(()=>normalizeSetting('lessors','other',{items:[{id:'custom_a',label:'ACME'}]},[]),'code must be list');
const priorSetting={items:[{id:'custom_a',label:'ACME',active:true}]};
throws(()=>normalizeSetting('lessors','list',{items:[{id:'custom_b',label:'BETA'}]},[],priorSetting),'normalizeSetting enforces no-delete');
ok(Array.isArray(wired.items));

console.log(`${checks} lessor-list checks passed: empty-by-default managed list, custom_ ids, label normalization, no-delete on the prior version, tolerant reading and the active/legacy write rule.`);
