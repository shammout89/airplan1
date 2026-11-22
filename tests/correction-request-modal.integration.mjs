import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {default as Operations} from './app/components/Operations';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/correction-request-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {Operations}=await import('../.sites-runtime/correction-request-test.mjs');
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/?tab=corrections'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

const aircraft={id:'plane-1',data:{name:'JY-TEST',hours:121.5,cycles:46,counterConfirmed:true,fleetStatus:'in_service',counterAsOf:'2026-11-22T08:00:00.000Z'}};
const correction={
 id:'corr-1',kind:'counters',state:'submitted',etag:'e1',target_id:'plane-1',
 data:{
  reference:'COR-TEST-001',
  reason:'تصحيح قراءة عدادات موثق بمستند تدقيق معتمد',
  reasonCode:'audit_finding',
  aircraftId:'plane-1',
  before:{hours:121.5,cycles:46},
  proposed:{hours:130,cycles:48},
  impacts:[{message:'يتغير المتبقي للاستحقاق؛ حدود الصيانة نفسها لا تتغير',before:{hours:121.5,cycles:46},after:{hours:130,cycles:48}}]
 }
};
const legacyCorrection={id:'corr-0',kind:'counters',state:'draft',etag:'e0',target_id:'plane-1',data:{reference:'COR-TEST-000',reason:'مسودة قديمة قبل إضافة رمز السبب',aircraftId:'plane-1',before:{hours:121.5,cycles:46},proposed:{hours:122,cycles:46},impacts:[]}};

globalThis.fetch=async(url)=>{
 const u=new URL(String(url),'https://test.local');
 if(u.pathname==='/api/airports')return Response.json({airports:[]});
 return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getAllByRole,queryByRole,queryAllByText,fireEvent,waitFor}=await import('@testing-library/dom');
let root=createRoot(win.document.getElementById('root'));

try{
 await act(async()=>{
  root.render(React.createElement(Operations,{
   mode:'corrections',
   aircraft:[aircraft],
   flights:[],
   corrections:[correction,legacyCorrection],
   entries:[],
   records:[],
   permissions:['read','request_correction','submit','review','approve'],
   onChanged:async()=>{}
  }));
 });

 // 1) Detail panel: approval path stepper and delta chips in compare table
 assert(win.document.body.textContent.includes('نتيجة تدقيق داخلي أو جهة رقابية'),'structured reason code badge renders in requests table');
 assert(win.document.body.textContent.includes('غير محدد'),'legacy row without reason code shows غير محدد fallback');
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/عرض القيم والأثر/})[0])});
 await waitFor(()=>win.document.querySelector('.corr-steps'));
 const steps=[...win.document.querySelectorAll('.corr-step')];
 assert.equal(steps.length,4,'approval path renders four steps');
 assert(steps.some(s=>s.className.includes('now')&&s.textContent.includes('إرسال للمراجعة')),'current step highlighted');
 assert(win.document.querySelector('.corr-detail-meta')?.textContent.includes('JY-TEST'),'target meta shows aircraft');
 assert(win.document.querySelector('.corr-detail-meta')?.textContent.includes('رمز السبب: نتيجة تدقيق داخلي أو جهة رقابية'),'detail meta shows structured reason code');
 assert(win.document.body.textContent.includes('+8.5 FH'),'compare table shows FH delta chip');
 assert(win.document.body.textContent.includes('+2 FC'),'compare table shows FC delta chip');
 assert(win.document.body.textContent.includes('الأثر على الأصل عند الاعتماد فقط'),'detail describes independent approval');

 // 2) New correction request modal: sectioned form opens with live context
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/طلب تصحيح/}))});
 const dialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(dialog.textContent.includes('طلب تصحيح موثق'),'modal title');
 assert(dialog.textContent.includes('عند الحفظ بل بعد إرسال ومراجعة واعتماد مستقلين'),'modal explains controlled flow');
 assert(dialog.textContent.includes('نطاق التصحيح والسجل المستهدف'),'scope section heading');
 assert(dialog.textContent.includes('القيم المقترحة — تُقارن بالقيمة الحالية تلقائيًا'),'values section heading');
 assert(dialog.textContent.includes('التوثيق والسبب'),'documentation section heading');
 assert(dialog.textContent.includes('الطائرة المستهدفة'),'target context card');
 assert(dialog.textContent.includes('121.5 FH · 46 FC'),'current balance shown in target card');
 assert(dialog.textContent.includes('الحالي: 121.5'),'current value line under hours field');
 assert(win.document.querySelector('.correction-modal'),'wide modal class applied');

 // 3) Live delta chips while editing proposed values
 const spins=getAllByRole(win.document,'spinbutton');
 const hoursInput=spins.find(i=>String(i.value)==='121.5');
 const cyclesInput=spins.find(i=>String(i.value)==='46');
 assert(hoursInput&&cyclesInput,'proposed hours/cycles inputs prefilled with current values');
 await act(async()=>{fireEvent.change(hoursInput,{target:{value:'130'}})});
 await waitFor(()=>dialog.textContent.includes('+8.5 FH'),'live FH delta appears while typing');
 await act(async()=>{fireEvent.change(cyclesInput,{target:{value:'48'}})});
 await waitFor(()=>dialog.textContent.includes('+2 FC'),'live FC delta appears while typing');

 // 4) Reason field is a bounded textarea, structured reason code select is mandatory
 const reason=getByRole(win.document,'textbox',{name:/سبب التصحيح/});
 assert.equal(reason.tagName,'TEXTAREA','reason rendered as textarea');
 assert.equal(reason.getAttribute('maxlength'),'2000','reason bounded to server-side limit');
 const reasonSelect=[...getAllByRole(win.document,'combobox')].find(s=>s.options?.[0]?.textContent==='اختر الرمز من القائمة المعتمدة…');
 assert(reasonSelect,'reason code select rendered in documentation section');
 assert.equal(reasonSelect.options.length,7,'six standard reason codes plus placeholder');
 assert.equal(reasonSelect.getAttribute('required'),'','reason code is mandatory');
 await act(async()=>{fireEvent.change(reasonSelect,{target:{value:'data_entry'}})});
 assert.equal(reasonSelect.value,'data_entry','reason code selectable');

 // 5) Cancel closes the modal without side effects
 const cancel=[...getAllByRole(win.document,'button')].find(b=>b.textContent==='إلغاء');
 await act(async()=>{fireEvent.click(cancel)});
 assert.equal(queryByRole(win.document,'dialog'),null,'cancel closes modal');

 // 6) Admin-managed reason codes from settings replace the defaults (synchronization)
 const configuredItems=[
  ...Object.entries({data_entry:'خطأ إدخال بيانات',reading_error:'خطأ قراءة عداد / مؤشر',maintenance_effect:'أثر صيانة أو عمرة',audit_finding:'نتيجة تدقيق داخلي أو جهة رقابية',system_migration:'تسوية ترحيل من نظام سابق',other:'أخرى — تُوضَّح تفصيلًا في السبب'}).map(([code,label])=>({id:'builtin-'+code,code,label,active:code!=='data_entry',builtin:true})),
  {id:'custom-1',code:'camo_acars_2024',label:'انقطاع بيانات ACARS — قرار دائرة الكاموا',active:true,builtin:false},
  {id:'custom-2',code:'camo_doc_2024',label:'مستند ناقص من دائرة الكاموا',active:true,builtin:false}
 ];
 const camoCorrection={id:'corr-2',kind:'counters',state:'draft',etag:'e2',target_id:'plane-1',data:{reference:'COR-TEST-002',reason:'تصحيح بسبب انقطاع بيانات ACARS',reasonCode:'camo_acars_2024',aircraftId:'plane-1',before:{hours:121.5,cycles:46},proposed:{hours:122,cycles:46},impacts:[]}};
 globalThis.fetch=async(url)=>{
  const u=new URL(String(url),'https://test.local');
  if(u.pathname==='/api/airports')return Response.json({airports:[]});
  if(u.pathname==='/api/settings')return Response.json({settings:[{id:'s1',kind:'correction_reasons',code:'list',data:{items:configuredItems}}]});
  return Response.json({});
 };
 await act(async()=>root.unmount());
 root=createRoot(win.document.getElementById('root'));
 await act(async()=>{root.render(React.createElement(Operations,{mode:'corrections',aircraft:[aircraft],flights:[],corrections:[camoCorrection,correction,legacyCorrection],entries:[],records:[],permissions:['read','request_correction','submit','review','approve'],onChanged:async()=>{}}))});
 await waitFor(()=>win.document.body.textContent.includes('انقطاع بيانات ACARS — قرار دائرة الكاموا'),'configured CAMO label loads from settings into requests table');
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/عرض القيم والأثر/})[0])});
 await waitFor(()=>win.document.querySelector('.corr-steps'));
 assert(win.document.querySelector('.corr-detail-meta')?.textContent.includes('رمز السبب: انقطاع بيانات ACARS — قرار دائرة الكاموا'),'detail meta resolves custom configured code');
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/طلب تصحيح/}))});
 const dialog2=await waitFor(()=>getByRole(win.document,'dialog'));
 const reasonSelect2=[...getAllByRole(win.document,'combobox')].find(s=>s.options?.[0]?.textContent==='اختر الرمز من القائمة المعتمدة…');
 assert(reasonSelect2,'reason code select rendered with configured list');
 await waitFor(()=>reasonSelect2.options.length===8,'configured list replaces defaults');
 assert.equal(reasonSelect2.options.length,8,'configured list drives options: placeholder + 5 active built-ins + 2 custom codes');
 assert([...reasonSelect2.options].some(o=>o.textContent==='انقطاع بيانات ACARS — قرار دائرة الكاموا'),'admin-added CAMO code appears in the form');
 assert(![...reasonSelect2.options].some(o=>o.textContent==='خطأ إدخال بيانات'),'deactivated built-in code is excluded from new requests');
 const cancel2=[...getAllByRole(win.document,'button')].find(b=>b.textContent==='إلغاء');
 await act(async()=>{fireEvent.click(cancel2)});
 assert.equal(queryByRole(win.document,'dialog'),null,'cancel closes modal after configured render');

 console.log('36 correction request modal UI checks passed: approval path stepper, delta chips in compare table, structured reason code badge with legacy fallback, detail meta reason code, sectioned request modal with mandatory reason code select, live current/proposed deltas, bounded reason textarea, cancel closes, and admin-managed configured code list synchronization (custom CAMO codes in, deactivated codes out, custom label resolution).');
}finally{
 await act(async()=>root.unmount());
 win.close();
}
