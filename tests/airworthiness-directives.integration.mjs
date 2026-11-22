import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`
   export {default as AirworthinessDirectives} from './app/components/AirworthinessDirectives';
   export {normalizeDirective,normalizeCompliance,adComplianceStates,adDirectiveTypes} from './lib/fleet-compliance';
  `,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/ad-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {AirworthinessDirectives,normalizeDirective,normalizeCompliance,adComplianceStates,adDirectiveTypes}=await import('../.sites-runtime/ad-test.mjs');

// 1. Business logic checks
assert.throws(()=>normalizeCompliance({status:'compliant'},null,{id:'ad-1'},{id:'plane-1'}),/تاريخ الامتثال مطلوب/);
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-22'},null,{id:'ad-1'},{id:'plane-1'}),/مرجع الامتثال مطلوب/);
const validInProgress=normalizeCompliance({status:'in_progress'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(validInProgress.status,'in_progress');
const validCompliant=normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-2026-88',evidenceVersionId:'ver-1',notes:'تم الفحص بالموجات فوق الصوتية'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(validCompliant.status,'compliant');
assert.equal(validCompliant.evidenceVersionId,'ver-1');

// 2. Full UI + API payload flow in JSDOM
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/?tab=ad_directives'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

const directives=[{
 id:'ad-1',
 kind:'ad_directive',
 code:'AD-2026-01',
 state:'active',
 data:{
  directiveNumber:'AD-2026-01',
  directiveType:'ad',
  issueDate:'2026-10-01',
  deadline:'2026-12-31',
  subject:'فحص هيكل الجناح الرئيسي',
  applicableModels:[],
  complianceMethod:'فحص غير إتلافي كل 500 ساعة',
  sourceReference:'EASA AD 2026-0100'
 }
}];
const aircraft=[{id:'plane-1',data:{name:'JY-TEST',model:'A320'}}];
const complianceStore=new Map();
const requests=[];

function buildCompliancePayload(){
 return {
  matrix:directives.map(d=>({
   directive:d,
   aircraft:aircraft.map(p=>{
    const comp=complianceStore.get(d.id+'|'+p.id)||null;
    return {aircraft:p,compliance:comp};
   })
  })),
  states:adComplianceStates,
  types:adDirectiveTypes,
  directives,
  aircraft:aircraft.map(p=>({id:p.id,name:p.data.name,model:p.data.model}))
 };
}

globalThis.fetch=async(url,init)=>{
 const u=new URL(String(url),'https://test.local');
 requests.push({method:init?.method||'GET',path:u.pathname,body:init?.body?JSON.parse(String(init.body)):null});
 if(u.pathname==='/api/documents'){
  return Response.json({documents:[{id:'doc-1',code:'DOC-AD',data:{title:'ملف التوجيه'}}],versions:[{id:'ver-1',document_id:'doc-1',revision:'R1',file_name:'easa-ad.pdf',published:'2026-10-01',digest:'abc'}]});
 }
 if(u.pathname==='/api/airworthiness-directives/compliance'&&(init?.method||'GET')==='GET'){
  return Response.json(buildCompliancePayload());
 }
 if(u.pathname==='/api/airworthiness-directives/compliance'&&init?.method==='POST'){
  const body=JSON.parse(String(init.body));
  const d=directives.find(x=>x.id===body.directiveId);
  const p=aircraft.find(x=>x.id===body.aircraftId);
  const normalized=normalizeCompliance(body,null,d,p);
  complianceStore.set(normalized.code,{
   id:'comp-1',
   status:normalized.status,
   complianceDate:normalized.complianceDate,
   complianceReference:normalized.complianceReference,
   evidenceVersionId:normalized.evidenceVersionId,
   notes:normalized.notes
  });
  return Response.json({ok:true});
 }
 if(u.pathname==='/api/airworthiness-directives'&&init?.method==='POST'){
  const body=JSON.parse(String(init.body));
  const valid=normalizeDirective(body.data||body,null);
  directives.push({id:'ad-'+(directives.length+1),kind:'ad_directive',code:valid.code,state:'active',data:valid});
  return Response.json({ok:true});
 }
 throw Error('Unexpected request: '+u.pathname);
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));

try{
 // Render with manage_technical permission and an existing directive — previously crashed because view.matrix was undefined!
 await act(async()=>{
  root.render(React.createElement(AirworthinessDirectives,{
   permissions:['read','manage_technical'],
   onChanged:async()=>{}
  }));
 });

 await waitFor(()=>{
  assert(win.document.body.textContent.includes('AD-2026-01'));
 });
 assert(win.document.body.textContent.includes('توجيه إلزامي (AD)'));
 assert(win.document.body.textContent.includes('JY-TEST'));
 assert(requests.some(r=>r.method==='GET'&&r.path==='/api/airworthiness-directives/compliance'));

 // Quick change to in_progress -> posts directly without modal
 const statusSelect=getByLabelText(win.document,'حالة امتثال AD-2026-01 للطائرة JY-TEST');
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'in_progress'}})});
 await waitFor(()=>{
  assert.equal(statusSelect.value,'in_progress');
 });

 // Change to compliant -> must NOT post prematurely; must open modal to collect date & reference
 const postCountBefore=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives/compliance').length;
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'compliant'}})});
 const compDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(compDialog.textContent.includes('امتثال التوجيه AD-2026-01'));
 assert.equal(requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives/compliance').length,postCountBefore);

 const dateInput=compDialog.querySelector('input[type="date"]');
 const refInput=getByLabelText(compDialog,'مرجع الامتثال');
 const notesInput=compDialog.querySelector('textarea');
 await act(async()=>{
  fireEvent.change(dateInput,{target:{value:'2026-11-22'}});
  fireEvent.change(refInput,{target:{value:'WO-2026-99'}});
  fireEvent.change(notesInput,{target:{value:'اكتمل الفحص بنجاح'}});
 });
 await act(async()=>{
  fireEvent.click(getByRole(compDialog,'button',{name:'حفظ حالة الامتثال'}));
 });
 await waitFor(()=>{
  assert.equal(queryByRole(win.document,'dialog'),null);
 });
 await waitFor(()=>{
  assert.equal(statusSelect.value,'compliant');
 });
 const lastCompPost=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives/compliance').at(-1);
 assert.equal(lastCompPost.body.status,'compliant');
 assert.equal(lastCompPost.body.complianceDate,'2026-11-22');
 assert.equal(lastCompPost.body.complianceReference,'WO-2026-99');
 assert.equal(lastCompPost.body.notes,'اكتمل الفحص بنجاح');

 // Add a new directive via modal and verify matrix reloads cleanly
 await act(async()=>{
  fireEvent.click(getByRole(win.document,'button',{name:'إضافة توجيه'}));
 });
 const addDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 const inputs=addDialog.querySelectorAll('input');
 await act(async()=>{
  fireEvent.change(inputs[0],{target:{value:'SB-2026-07'}});
  fireEvent.change(addDialog.querySelector('select'),{target:{value:'sb_mandatory'}});
  fireEvent.change(inputs[1],{target:{value:'2026-11-01'}});
  fireEvent.change(inputs[3],{target:{value:'تحديث برمجية وحدة التحكم'}});
  fireEvent.change(getByLabelText(addDialog,'مرجع المصدر'),{target:{value:'Airbus SB A320-27-1234'}});
  fireEvent.change(addDialog.querySelector('textarea'),{target:{value:'تحديث برمجي خلال التوقف المجدول'}});
 });
 await act(async()=>{
  fireEvent.click(getByRole(addDialog,'button',{name:'حفظ التوجيه'}));
 });
 await waitFor(()=>{
  assert.equal(queryByRole(win.document,'dialog'),null);
  assert(win.document.body.textContent.includes('SB-2026-07'));
 });

 // Read-only user can inspect compliance details in modal, cannot save
 await act(async()=>{
  root.render(React.createElement(AirworthinessDirectives,{
   permissions:['read'],
   onChanged:async()=>{}
  }));
 });
 assert.equal(win.document.querySelector('button.primary'),null);
 const detailsBtn=getByLabelText(win.document,'تفاصيل الامتثال AD-2026-01 للطائرة JY-TEST');
 await act(async()=>{fireEvent.click(detailsBtn)});
 const roDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(roDialog.textContent.includes('اكتمل الفحص بنجاح'));
 await act(async()=>{fireEvent.keyDown(win.window,{key:'Escape'})});
 assert.equal(queryByRole(win.document,'dialog'),null);

 console.log('18 AirworthinessDirectives checks passed: matrix load, compliant modal validation, directive creation, and read-only inspection.');
}finally{
 await act(async()=>root.unmount());
 win.close();
}
