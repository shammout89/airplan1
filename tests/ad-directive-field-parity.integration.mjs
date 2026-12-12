// AD directive field parity (0.73.x fix) — the directive form values must equal
// the values the server contract accepts, and an edit must keep the stored scope.
// Guards the defects fixed here: applicabilityScope sent aircraft_only/component_only/both
// while normalizeDirective accepted aircraft/engine/component/all; adCategory was a free
// text field while the server accepted emergency/non_emergency; mandatoryLevel offered
// «optional» that the server rejected; and gracePeriod was a dead modal field that the
// save never carried. The test drives the production modal in JSDOM, inspects the real
// save payload, and runs that payload through normalizeDirective (the server validator).
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {default as AirworthinessDirectives} from './app/components/AirworthinessDirectives';
   export {normalizeDirective} from './lib/fleet-compliance';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/ad-field-parity-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {AirworthinessDirectives,normalizeDirective}=await import('../.sites-runtime/ad-field-parity-test.mjs');

// 1) Server contract: every value the form now offers is accepted and preserved.
const norm=(extra)=>normalizeDirective({directiveNumber:'AD-PARITY',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار تكافؤ حقول التوجيه',complianceMethod:'فحص تفصيلي وفق النشرة',sourceReference:'FAA AD 2026-1',authority:'FAA',...extra},null);
for(const scope of ['aircraft','engine','component','all'])assert.equal(norm({applicabilityScope:scope}).applicabilityScope,scope,`applicabilityScope ${scope} is accepted and kept`);
for(const category of ['emergency','non_emergency'])assert.equal(norm({adCategory:category}).adCategory,category,`adCategory ${category} is accepted and kept`);
for(const level of ['mandatory','recommended'])assert.equal(norm({mandatoryLevel:level}).mandatoryLevel,level,`mandatoryLevel ${level} is accepted and kept`);

const gracePeriod=[{value:10,unit:'days',source:'AMC 20-1'},{value:50,unit:'hours',source:'AMC 20-1'},{value:5,unit:'cycles',source:'AMC 20-1'}];
const stored=norm({applicabilityScope:'component',adCategory:'emergency',mandatoryLevel:'recommended',gracePeriod});
assert.equal(stored.gracePeriod.length,3,'gracePeriod array is accepted and kept');
// Re-normalizing the stored record (the edit path) must keep all four fields.
const round=normalizeDirective(stored,null);
for(const key of ['applicabilityScope','adCategory','mandatoryLevel'])assert.equal(round[key],stored[key],`round-trip keeps ${key}`);
assert.deepEqual(round.gracePeriod,stored.gracePeriod,'round-trip keeps gracePeriod');
// A stale client that still sends the old values cannot save silently.
for(const legacy of ['aircraft_only','component_only','both'])assert.throws(()=>norm({applicabilityScope:legacy}),/نطاق الانطباق غير صالح/,`old scope value ${legacy} is refused`);
assert.throws(()=>norm({mandatoryLevel:'optional'}),/مستوى الإلزام غير صالح/,'the removed optional level is refused');

// 2) UI parity: drive the production modal and inspect the real save payload.
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','DragEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

const storedDirective={
 id:'ad-scope',kind:'ad_directive',code:'AD-SCOPE',state:'active',etag:'etag-scope',
 data:{
  directiveNumber:'AD-SCOPE',directiveType:'ad',issueDate:'2026-01-01',subject:'توجيه منشور بنطاق مكوّن',
  complianceMethod:'فحص تفصيلي وفق النشرة المنشورة',sourceReference:'FAA AD 2026-0001',applicableModels:[],
  authority:'FAA',applicabilityScope:'component',adCategory:'emergency',mandatoryLevel:'recommended',
  gracePeriod:[{value:10,unit:'days',source:'AMC 20-1'}]
 }
};
const payload={
 matrix:[{directive:storedDirective,aircraft:[]}],
 states:[{id:'compliant',label:'ممتثل'}],
 types:[{id:'ad',label:'توجيه إلزامي'}],
 directives:[storedDirective],
 archived:[],
 aircraft:[]
};
const posts=[];
globalThis.fetch=async(url,init={})=>{
 const u=new URL(String(url),'https://test.local');
 const headers=init.headers instanceof Headers?init.headers:new Headers(init.headers||{});
 posts.push({path:u.pathname,method:init.method||'GET',body:init.body&&typeof init.body.get==='function'?init.body:(init.body?JSON.parse(String(init.body)):null),contentType:headers.get('content-type')});
 if(init.method==='POST'&&u.pathname==='/api/airworthiness-directives')return Response.json({ok:true,id:'ad-new'});
 if(u.pathname==='/api/directive-authorities')return Response.json({authorities:[{id:'auth-faa',data:{name:'FAA'}}]});
 if(u.pathname==='/api/aircraft-references')return Response.json({items:[]});
 if(u.pathname==='/api/airworthiness-directives/compliance'&&init.method!=='POST')return Response.json(payload);
 if(u.pathname==='/api/documents')return Response.json({documents:[],versions:[]});
 return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));
let checks=0;
const ok=(cond,msg)=>{if(!cond)throw Error('فشل تحقق: '+msg);checks++};
const lastPayload=()=>{const p=posts.filter(x=>x.method==='POST'&&x.path==='/api/airworthiness-directives').at(-1);return p.body&&typeof p.body.get==='function'?JSON.parse(p.body.get('payload')):p.body};

try{
 await act(async()=>{
  root.render(React.createElement(AirworthinessDirectives,{permissions:['read','manage_technical'],onChanged:async()=>{}}));
 });
 await waitFor(()=>win.document.body.textContent.includes('AD-SCOPE'),'matrix loads');

 // Add modal: the option values are exactly the server contract.
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة توجيه'}))});
 const addDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 const scopeSelect=getByLabelText(addDialog,'نطاق الانطباق');
 const scopeValues=[...scopeSelect.querySelectorAll('option')].map(o=>o.value).filter(Boolean);
 assert.deepEqual(scopeValues,['aircraft','engine','component','all'],'applicabilityScope options equal the server values');
 assert.equal(scopeSelect.value,'aircraft','the add form defaults to aircraft, the documented server default');
 ok(!scopeValues.includes('aircraft_only')&&!scopeValues.includes('component_only')&&!scopeValues.includes('both'),'legacy mismatched scope values are gone');
 const categorySelect=getByLabelText(addDialog,'تصنيف التوجيه');
 assert.deepEqual([...categorySelect.querySelectorAll('option')].map(o=>o.value).filter(Boolean),['emergency','non_emergency'],'adCategory options equal the server values');
 const levelSelect=getByLabelText(addDialog,'مستوى الإلزام');
 const levelValues=[...levelSelect.querySelectorAll('option')].map(o=>o.value).filter(Boolean);
 assert.deepEqual(levelValues,['mandatory','recommended'],'mandatoryLevel options equal the server values (no optional)');
 ok(!!getByLabelText(addDialog,'فترة السماح — أيام'),'grace days input is wired');
 ok(!!getByLabelText(addDialog,'فترة السماح — ساعات'),'grace hours input is wired');
 ok(!!getByLabelText(addDialog,'فترة السماح — دورات'),'grace cycles input is wired');
 ok(!!getByLabelText(addDialog,'مصدر فترة السماح'),'grace source input is wired');

 // Save a directive with all these fields from the UI and inspect the payload.
 await act(async()=>{
  fireEvent.change(getByLabelText(addDialog,/رقم التوجيه/),{target:{value:'AD-PARITY-UI'}});
  fireEvent.change(getByLabelText(addDialog,/تاريخ الإصدار/),{target:{value:'2026-06-01'}});
  fireEvent.change(getByLabelText(addDialog,/الموضوع \*/),{target:{value:'توجيه يثبت تكافؤ الحقول بين الواجهة والخادم'}});
  fireEvent.change(addDialog.querySelector('textarea'),{target:{value:'فحص تفصيلي وفق النشرة المنشورة'}});
  fireEvent.change(getByLabelText(addDialog,'الجهة المصدرة'),{target:{value:'FAA'}});
  fireEvent.change(scopeSelect,{target:{value:'all'}});
  fireEvent.change(categorySelect,{target:{value:'non_emergency'}});
  fireEvent.change(levelSelect,{target:{value:'mandatory'}});
  fireEvent.change(getByLabelText(addDialog,'فترة السماح — أيام'),{target:{value:'5'}});
  fireEvent.change(getByLabelText(addDialog,'مصدر فترة السماح'),{target:{value:'AMC 20-2'}});
 });
 await act(async()=>{fireEvent.drop(addDialog.querySelector('.cert-file-upload'),{dataTransfer:{files:[new File(['%PDF-1.4 parity'],'ad-parity.pdf',{type:'application/pdf'})]}})});
 const saveButton=()=>[...addDialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary');
 const addPosts=()=>posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives').length;
 const postsBefore=addPosts();
 // The grace source gate: a unit without a source, or with a 2-character source,
 // must block the save (the server needs 3+ characters).
 const graceSourceInput=getByLabelText(addDialog,'مصدر فترة السماح');
 const attemptSave=async()=>{await act(async()=>{fireEvent.click(saveButton())});await new Promise(r=>setTimeout(r,50))};
 await act(async()=>{fireEvent.change(graceSourceInput,{target:{value:''}})});
 await attemptSave();
 assert.equal(addPosts(),postsBefore,'no save without a grace source');
 assert.ok(addDialog.querySelector('.error'),'the grace gate shows an error');
 await act(async()=>{fireEvent.change(graceSourceInput,{target:{value:'AB'}})});
 await attemptSave();
 assert.equal(addPosts(),postsBefore,'no save with a 2-character grace source');
 await act(async()=>{fireEvent.change(graceSourceInput,{target:{value:'AMC 20-2'}})});
 await act(async()=>{fireEvent.click(saveButton())});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives').length===postsBefore)throw Error('add save not captured')},'add save captured');
 const addPayload=lastPayload();
 assert.equal(addPayload.data.applicabilityScope,'all','UI sends the server scope value');
 assert.equal(addPayload.data.adCategory,'non_emergency','UI sends the server category value');
 assert.equal(addPayload.data.mandatoryLevel,'mandatory','UI sends the server level value');
 assert.deepEqual(addPayload.data.gracePeriod,[{value:5,unit:'days',source:'AMC 20-2'}],'UI carries the grace period array');
 const normalizedAdd=normalizeDirective(addPayload.data,null);
 assert.equal(normalizedAdd.applicabilityScope,'all','server accepts the UI save payload');
 assert.deepEqual(normalizedAdd.gracePeriod,[{value:5,unit:'days',source:'AMC 20-2'}],'server keeps the UI grace period');
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('add modal still open')},'add modal closes');

 // Edit: the stored scope/category/level/grace are preloaded and kept on save.
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تعديل التوجيه AD-SCOPE'))});
 const editDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert.equal(getByLabelText(editDialog,'نطاق الانطباق').value,'component','edit preloads the stored scope (no blank select)');
 assert.equal(getByLabelText(editDialog,'تصنيف التوجيه').value,'emergency','edit preloads the stored category');
 assert.equal(getByLabelText(editDialog,'مستوى الإلزام').value,'recommended','edit preloads the stored level');
 assert.equal(getByLabelText(editDialog,'فترة السماح — أيام').value,'10','edit preloads the stored grace days');
 assert.equal(getByLabelText(editDialog,'مصدر فترة السماح').value,'AMC 20-1','edit preloads the stored grace source');
 const editBefore=posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives').length;
 await act(async()=>{fireEvent.click([...editDialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives').length===editBefore)throw Error('edit save not captured')},'edit save captured');
 const editPayload=lastPayload();
 assert.equal(editPayload.data.applicabilityScope,'component','edit does not lose the stored scope');
 assert.equal(editPayload.data.adCategory,'emergency','edit keeps the stored category');
 assert.equal(editPayload.data.mandatoryLevel,'recommended','edit keeps the stored level');
 assert.deepEqual(editPayload.data.gracePeriod,[{value:10,unit:'days',source:'AMC 20-1'}],'edit keeps the stored grace period');
 const normalizedEdit=normalizeDirective(editPayload.data,storedDirective);
 assert.equal(normalizedEdit.applicabilityScope,'component','server accepts the edit payload and keeps the scope');

 console.log(`AD directive field parity: ${checks} checks — server contract accepts the UI values, the modal preloads and re-saves the stored applicabilityScope/adCategory/mandatoryLevel/gracePeriod, and the edit payload keeps the component scope.`);
}finally{
 await act(async()=>root.unmount());
 win.close();
}
