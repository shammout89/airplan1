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
  aircraftId:'plane-1',
  before:{hours:121.5,cycles:46},
  proposed:{hours:130,cycles:48},
  impacts:[{message:'يتغير المتبقي للاستحقاق؛ حدود الصيانة نفسها لا تتغير',before:{hours:121.5,cycles:46},after:{hours:130,cycles:48}}]
 }
};

globalThis.fetch=async(url)=>{
 const u=new URL(String(url),'https://test.local');
 if(u.pathname==='/api/airports')return Response.json({airports:[]});
 return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getAllByRole,queryByRole,queryAllByText,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));

try{
 await act(async()=>{
  root.render(React.createElement(Operations,{
   mode:'corrections',
   aircraft:[aircraft],
   flights:[],
   corrections:[correction],
   entries:[],
   records:[],
   permissions:['read','request_correction','submit','review','approve'],
   onChanged:async()=>{}
  }));
 });

 // 1) Detail panel: approval path stepper and delta chips in compare table
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/عرض القيم والأثر/}))});
 await waitFor(()=>win.document.querySelector('.corr-steps'));
 const steps=[...win.document.querySelectorAll('.corr-step')];
 assert.equal(steps.length,4,'approval path renders four steps');
 assert(steps.some(s=>s.className.includes('now')&&s.textContent.includes('إرسال للمراجعة')),'current step highlighted');
 assert(win.document.querySelector('.corr-detail-meta')?.textContent.includes('JY-TEST'),'target meta shows aircraft');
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

 // 4) Reason field is a bounded textarea
 const reason=getByRole(win.document,'textbox',{name:/سبب التصحيح/});
 assert.equal(reason.tagName,'TEXTAREA','reason rendered as textarea');
 assert.equal(reason.getAttribute('maxlength'),'2000','reason bounded to server-side limit');

 // 5) Cancel closes the modal without side effects
 const cancel=[...getAllByRole(win.document,'button')].find(b=>b.textContent==='إلغاء');
 await act(async()=>{fireEvent.click(cancel)});
 assert.equal(queryByRole(win.document,'dialog'),null,'cancel closes modal');

 console.log('18 correction request modal UI checks passed: approval path stepper, delta chips in compare table, sectioned request modal with target context card, live current/proposed deltas, bounded reason textarea, cancel closes.');
}finally{
 await act(async()=>root.unmount());
 win.close();
}
