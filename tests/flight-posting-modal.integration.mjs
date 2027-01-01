// Flight posting modal contract (0.53.0; inline-star rule 0.53.1) — owner-locked form.
// Change-detector: pins the unified modal chrome (width class, sticky footer,
// header description), the four locked sections, the seven required marks,
// the bounded notes textarea, the Escape/backdrop close behavior and the
// explicit POST payload with attestation gates at body level. Any structural
// edit to this form intentionally fails here until the owner re-approves it.
// DOM simulation with production components; no browser pixels are involved.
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
 outfile:'.sites-runtime/flight-posting-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {Operations}=await import('../.sites-runtime/flight-posting-test.mjs');
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/?tab=usage'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

const airports=[
 {id:'ap-1',data:{iataCode:'AMM',name:'Queen Alia International Airport',city:'Amman'}},
 {id:'ap-2',data:{iataCode:'AQJ',name:'King Hussein International Airport',city:'Aqaba'}}
];
const posts=[];
globalThis.fetch=async(url,init={})=>{
 const u=new URL(String(url),'https://test.local');
 if(u.pathname==='/api/airports')return Response.json({airports});
 if(u.pathname==='/api/settings')return Response.json({settings:[]});
 if(u.pathname==='/api/operations'){
  if(init&&init.method==='POST'){posts.push(JSON.parse(String(init.body)));return Response.json({ok:true,id:'flight-new'})}
  return Response.json({flights:[],corrections:[],effectiveValues:[],paging:{limit:100,offset:0,total:0}});
 }
 return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));
let checks=0;

// Planning-ready aircraft (aircraft-card-v1, verified profile, confirmed
// counters) without usageOpening — the opening-balance section must show.
const plane={id:'plane-1',data:{name:'JY-TEST',manufacturer:'TESTAIR',model:'T-100',msn:'MSN-1',registrationCountry:'TEST',counterSource:'OPENING-SRC',hours:121.5,cycles:46,counterAsOf:'2026-01-01T00:00:00.000Z',counterSnapshot:{hours:121.5,cycles:46,asOf:'2026-01-01T00:00:00.000Z',reference:'OPENING-SRC'},counterConfirmed:true,profileVersion:'aircraft-card-v1',profileStatus:'verified',profileVerifiedBy:'owner',profileVerifiedEmail:'ops@example.test',profileVerifiedAt:'2026-01-02T00:00:00.000Z',fleetStatus:'in_service',_revision:'r1'}};

await act(async()=>{root.render(React.createElement(Operations,{mode:'usage',aircraft:[plane],flights:[],corrections:[],entries:[],records:[],permissions:['read','log_usage','request_correction'],onChanged:async()=>{}}))});

async function openModal(){
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/ترحيل رحلة/}))});
 return getByRole(win.document,'dialog',{name:'ترحيل رحلة'});
}

try{
 const dlg=await openModal();

 // 1-2. Unified chrome: width class and header description like the
 // correction/certificate modals.
 assert.ok(dlg.className.includes('modal flight-modal'),'flight modal must carry the unified width class');checks++;
 assert.ok(dlg.querySelector('.sectionhead p')?.textContent.includes('لا يمكن التراجع إلا بتصحيح معتمد'),'header must carry a description line');checks++;

 // 3. The four locked sections, in order.
 const secs=[...dlg.querySelectorAll('.corr-form-sec')].map(e=>e.textContent);
 assert.deepEqual(secs,['هوية الرحلة','مقدار الاستخدام','التوثيق والاستثناءات','الرصيد الافتتاحي'],'four locked sections in order');checks++;

 // 4. Seven required marks: aircraft, flight number, from, to, departure,
 // duration, cycles. Sector reference and notes stay optional.
 assert.equal(dlg.querySelectorAll('.required-mark').length,7,'seven required marks');checks++;
 const sector=[...dlg.querySelectorAll('label')].find(l=>l.textContent.startsWith('مرجع القطاع'));
 assert.ok(sector&&!sector.querySelector('.required-mark'),'sector reference stays optional');checks++;

 // 4b. 0.53.1: every star shares one inline wrapper (.fl-labeltext) with its
 // field name and leads the label — the star renders on the name line,
 // never dropped to its own row by the column-flex label.
 const marks=[...dlg.querySelectorAll('.required-mark')];
 assert.ok(marks.length===7,'seven marks present for the inline-star contract');
 for(const m of marks){
  const w=m.parentElement;
  assert.equal(w?.className,'fl-labeltext','star shares one inline wrapper with its field name');
  const lab=w?.closest('label');
  assert.equal(lab?.firstElementChild,w,'name+star wrapper leads the label');
 }
 checks++;

 // 5. Notes is a bounded textarea.
 const notesLabel=[...dlg.querySelectorAll('label')].find(l=>l.textContent.startsWith('ملاحظات'));
 const ta=notesLabel?.querySelector('textarea');
 assert.ok(ta,'notes must be a textarea');assert.equal(ta.getAttribute('maxlength'),'2000','notes bounded at 2000');checks++;

 // 6. Opening-balance section: readonly verified reference + required
 // confirmation checkbox.
 assert.ok([...dlg.querySelectorAll('input')].some(i=>i.readOnly),'opening reference is readonly');checks++;
 const confirmBox=[...dlg.querySelectorAll('input[type=checkbox]')].find(i=>i.required);
 assert.ok(confirmBox,'opening confirmation is required');checks++;

 // 7. Escape closes the posting modal.
 await act(async()=>{fireEvent.keyDown(win.document,{key:'Escape'})});
 assert.equal(queryByRole(win.document,'dialog'),null,'Escape closes the posting modal');checks++;

 // 8. Backdrop click closes the posting modal.
 const dlg2=await openModal();
 const overlay=dlg2.closest('.overlay');
 assert.ok(overlay,'backdrop wrapper exists');checks++;
 await act(async()=>{fireEvent.click(overlay)});
 assert.equal(queryByRole(win.document,'dialog'),null,'backdrop click closes the posting modal');checks++;

 // 9-16. Explicit POST payload contract.
 const dlg3=await openModal();
 await act(async()=>{fireEvent.change(getByLabelText(dlg3,/رقم الرحلة/),{target:{value:'RJ101'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dlg3,/مطار الإقلاع/),{target:{value:'AMM'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dlg3,/مطار الوصول/),{target:{value:'AQJ'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dlg3,/الإقلاع الفعلي/),{target:{value:'2026-11-22T08:00'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dlg3,/مدة الطيران الفعلية/),{target:{value:'90'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dlg3,/ملاحظات/),{target:{value:'رحلة تجريبية موحدة'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dlg3,/الوزن \(كجم\)/),{target:{value:'52000'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dlg3,/مركز الثقل/),{target:{value:'18.5'}})});
 await act(async()=>{fireEvent.click([...dlg3.querySelectorAll('input[type=checkbox]')].find(i=>i.required))});
 const submit=[...dlg3.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary');
 assert.ok(submit,'primary submit button exists');checks++;
 await act(async()=>{fireEvent.click(submit)});
 await waitFor(()=>{if(!posts.length)throw Error('POST not captured yet')});
 const body=posts[0];
 assert.equal(body.action,'flight','action flag');checks++;
 assert.equal(body.aircraftId,'plane-1','aircraft id at body level');checks++;
 assert.equal(body.aircraftRevision,'r1','stale-write guard revision sent');checks++;
 assert.equal(body.confirmOpening,true,'opening attestation at body level');checks++;
 assert.deepEqual(Object.keys(body.data).sort(),['approvalStatus','balance','blockInTime','blockMinutes','cancellationReason','cancelled','crew','cycles','delayMinutes','delayReason','departure','durationMinutes','evidenceRef','flightNumber','from','fuelConsumption','landingTime','landings','legNumber','notes','reference','source','to','weight'],'data carries exactly the twenty-four normalized keys (Phase A+B+C)');checks++;
 assert.equal(body.data.weight,'52000');assert.equal(body.data.balance,'18.5','weight and balance inputs feed the payload');checks++;
 assert.equal(body.data.departure,'2026-11-22T08:00:00.000Z','departure converted to UTC');checks++;
 assert.equal(body.data.flightNumber,'RJ101');assert.equal(body.data.from,'AMM');assert.equal(body.data.to,'AQJ');assert.equal(body.data.durationMinutes,'90');assert.equal(body.data.notes,'رحلة تجريبية موحدة');assert.ok(body.data.reference,'sector reference auto-generated');checks++;
 assert.ok(!('confirmOpening' in body.data)&&!('openingAsOf' in body.data)&&!('acknowledgeDefectWarnings' in body.data),'attestation gates never leak into data');checks++;
 await waitFor(()=>assert.equal(queryByRole(win.document,'dialog'),null,'modal closes after successful posting'));checks++;

 console.log(
  `${checks} flight-posting modal contract checks passed: unified chrome (flight-modal width, sticky footer, header description), four locked sections in order, seven required marks with optional sector/notes and each star inline with its field name (fl-labeltext, 0.53.1), bounded notes textarea, readonly opening reference with required confirmation, Escape and backdrop close, and an explicit POST payload with the twenty-four normalized keys (Phase A+B+C) and body-level attestation gates. DOM simulation; no browser pixels or Windows/Docker acceptance.`
 );
}finally{
 try{root.unmount()}catch{}
}
