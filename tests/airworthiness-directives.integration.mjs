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
   export {normalizeDirective,normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,adDirectiveStates,complianceForecast,adMatrixSummary,adMatrixCsv,directiveApplies,addDays} from './lib/fleet-compliance';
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

const {AirworthinessDirectives,normalizeDirective,normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,adDirectiveStates,complianceForecast,adMatrixSummary,adMatrixCsv,directiveApplies,addDays}=await import('../.sites-runtime/ad-test.mjs');

// 1. Business logic checks
assert.throws(()=>normalizeCompliance({status:'compliant'},null,{id:'ad-1'},{id:'plane-1'}),/تاريخ الامتثال مطلوب/);
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-22'},null,{id:'ad-1'},{id:'plane-1'}),/مرجع الامتثال مطلوب/);
const validInProgress=normalizeCompliance({status:'in_progress'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(validInProgress.status,'in_progress');
const validCompliant=normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-2026-88',evidenceVersionId:'ver-1',notes:'تم الفحص بالموجات فوق الصوتية'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(validCompliant.status,'compliant');
assert.equal(validCompliant.evidenceVersionId,'ver-1');

// 0.18.0: directive management fields
const fullDirective=normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار الحقول الجديدة للتوجيه',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05',authority:'FAA',revision:'R2',complianceCategory:'inspection',recurring:true,recurringIntervalDays:200,supersedesNumber:'AD-2025-99',applicableModels:['A320']},null);
assert.equal(fullDirective.authority,'FAA');
assert.equal(fullDirective.revision,'R2');
assert.equal(fullDirective.complianceCategory,'inspection');
assert.equal(fullDirective.recurring,true);
assert.equal(fullDirective.recurringIntervalDays,200);
assert.equal(fullDirective.supersedesNumber,'AD-2025-99');
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار تكرار بلا مدة محددة',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05',recurring:true},null),/مدة التكرار مطلوبة/);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار مدة بلا تكرار للتوجيه',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05',recurringIntervalDays:'30'},null),/تكراري/);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار فئة غير صالحة للتوجيه',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05',complianceCategory:'unknown'},null),/فئة الامتثال غير صالحة/);
// Unknown lifecycle override is safely ignored (the API route validates b.state itself)
const ignoredOverride=normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار تجاهل حالة غير معروفة',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05'},null,'deleted');
assert.equal(ignoredOverride.state,'active');

// 0.18.0: backward compatibility — a 0.17.1 record normalizes to exactly the same keys,
// so the backup validator canonical check stays green for existing data.
const legacyShape={directiveNumber:'AD-2026-01',directiveType:'ad',issueDate:'2026-10-01',deadline:'2026-12-31',subject:'فحص هيكل الجناح الرئيسي',applicableModels:[],complianceMethod:'فحص غير إتلافي كل 500 ساعة',sourceReference:'EASA AD 2026-0100',state:'active',code:'AD-2026-01'};
const renormalized=normalizeDirective(legacyShape,{state:'active'});
assert.equal(JSON.stringify(Object.keys(renormalized).sort()),JSON.stringify(Object.keys(legacyShape).sort()));
const legacyCompliance={directiveId:'ad-1',aircraftId:'plane-1',status:'compliant',complianceDate:'2026-02-20',complianceReference:'WO-1',evidenceVersionId:'ver-1',notes:'',state:'active',code:'ad-1|plane-1'};
const renormalizedCompliance=normalizeCompliance(legacyCompliance,{state:'active'},{id:'ad-1'},{id:'plane-1'});
assert.equal(JSON.stringify(Object.keys(renormalizedCompliance).sort()),JSON.stringify(Object.keys(legacyCompliance).sort()));
// New optional per-tail planning fields validate and persist when provided
const planned=normalizeCompliance({status:'in_progress',plannedDate:'2026-12-01',dueDate:'2026-12-15'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(planned.plannedDate,'2026-12-01');
assert.equal(planned.dueDate,'2026-12-15');
assert.throws(()=>normalizeCompliance({status:'in_progress',plannedDate:'13/12/2026'},null,{id:'ad-1'},{id:'plane-1'}),/التاريخ المخطط غير صالح/);

// 0.18.0: lifecycle + forecasting engine (international MRO model)
const T='2026-11-22';
const recurringDirective=state=>({state,data:{recurring:true,recurringIntervalDays:100,deadline:'2027-12-31'}});
let forecast=complianceForecast(recurringDirective('active'),{status:'compliant',complianceDate:addDays(T,-101)},T);
assert.equal(forecast.dueState,'overdue'); // next due = T-1 → passed
assert.equal(forecast.nextDueDate,addDays(T,-1)); // missed date stays visible for regulators
forecast=complianceForecast(recurringDirective('active'),{status:'compliant',complianceDate:addDays(T,-80)},T);
assert.equal(forecast.dueState,'due_soon'); // next due = T+20
assert.equal(forecast.nextDueDate,addDays(T,20));
assert.equal(forecast.basis,'تكراري — الدورة القادمة');
forecast=complianceForecast(recurringDirective('active'),{status:'compliant',complianceDate:addDays(T,-50)},T);
assert.equal(forecast.dueState,'ok'); // next due = T+50
forecast=complianceForecast({state:'active',data:{}},{status:'compliant',complianceDate:T},T);
assert.equal(forecast.dueState,'ok');assert.equal(forecast.nextDueDate,null);
forecast=complianceForecast({state:'active',data:{deadline:'2026-01-01'}},null,T);
assert.equal(forecast.dueState,'overdue');assert.equal(forecast.basis,'الموعد النهائي');
forecast=complianceForecast({state:'active',data:{deadline:addDays(T,10)}},null,T);
assert.equal(forecast.dueState,'due_soon');
forecast=complianceForecast({state:'active',data:{}},{plannedDate:'2026-11-01'},T);
assert.equal(forecast.dueState,'overdue');assert.equal(forecast.basis,'التاريخ المخطط');
forecast=complianceForecast({state:'active',data:{deadline:'2027-06-01'}},{status:'in_progress',dueDate:'2027-01-15'},T);
assert.equal(forecast.dueState,'ok');assert.equal(forecast.basis,'استحقاق الطائرة');
forecast=complianceForecast({state:'active',data:{deadline:'2026-01-01'}},{status:'not_applicable'},T);
assert.equal(forecast.dueState,null);
forecast=complianceForecast({state:'superseded',data:{deadline:'2026-01-01'}},null,T);
assert.equal(forecast.dueState,null);

// 0.18.0: summary counters
const sampleMatrix=[{directive:{state:'active',data:{}},aircraft:[
 {aircraft:{id:'p1'},compliance:{status:'compliant'},forecast:{dueState:'ok'}},
 {aircraft:{id:'p1'},compliance:{status:'in_progress'},forecast:{dueState:null}},
 {aircraft:{id:'p1'},compliance:null,forecast:{dueState:'overdue'}},
 {aircraft:{id:'p1'},compliance:null,forecast:{dueState:'due_soon'}},
]}];
const summaryCounts=adMatrixSummary(sampleMatrix);
assert.equal(summaryCounts.total,4);assert.equal(summaryCounts.compliant,1);assert.equal(summaryCounts.inProgress,1);
assert.equal(summaryCounts.overdue,1);assert.equal(summaryCounts.dueSoon,1);assert.equal(summaryCounts.pending,0);
assert.equal(adMatrixSummary([]).total,0);

// 0.18.0: model effectivity
assert.equal(directiveApplies({data:{applicableModels:['A320']}},'a320'),true);
assert.equal(directiveApplies({data:{applicableModels:['A320']}},'B737'),false);
assert.equal(directiveApplies({data:{applicableModels:[]}},'any model'),true);
assert.equal(directiveApplies({data:{applicableModels:['A320']}},''),false);

// 0.18.0: regulator CSV export
const csvMatrix=[{directive:{state:'active',data:{directiveNumber:'AD-2026-01',directiveType:'ad',authority:'EASA',revision:'R1',complianceCategory:'inspection',issueDate:'2026-10-01',deadline:'2026-12-31'}},aircraft:[{aircraft:{id:'p1'},compliance:{status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-9',notes:'تم الفحص, OK'},forecast:{dueState:'ok',nextDueDate:null,basis:''}}]}];
const csv=adMatrixCsv(csvMatrix,[{id:'p1',name:'JY-TEST',model:'A320'}],adDirectiveTypes,adComplianceCategories);
assert.ok(csv.startsWith('\uFEFF'));
assert.ok(csv.includes('رقم التوجيه'));
assert.ok(csv.includes('JY-TEST'));
assert.ok(csv.includes('"تم الفحص, OK"')); // ASCII comma is quoted
assert.ok(csv.includes('ممتثل'));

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
 etag:'etag-1',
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
let etagSeq=2;

complianceStore.set('ad-1|plane-1',{id:'comp-1',status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-2026-88',evidenceVersionId:'ver-1',notes:''});

function buildCompliancePayload(){
 const active=directives.filter(d=>d.state==='active');
 const archivedDirectives=directives.filter(d=>d.state!=='active');
 return {
  matrix:active.map(d=>({
   directive:d,
   aircraft:aircraft.map(p=>{
    const comp=complianceStore.get(d.id+'|'+p.id)||null;
    return {aircraft:p,compliance:comp};
   })
  })),
  states:adComplianceStates,
  types:adDirectiveTypes,
  directives:active,
  archived:archivedDirectives.map(d=>({id:d.id,state:d.state,data:d.data,etag:d.etag,updated:'2026-11-22T00:00:00.000Z'})),
  aircraft:aircraft.map(p=>({id:p.id,name:p.data.name,model:p.data.model}))
 };
}

globalThis.fetch=async(url,init)=>{
 const u=new URL(String(url),'https://test.local');
 requests.push({method:init?.method||'GET',path:u.pathname,body:init&&init.body&&typeof init.body?.get==='function'?{form:true,payload:JSON.parse(init.body.get('payload')||'{}'),file:init.body.get('file')?.name||null}:init.body?JSON.parse(String(init.body)):null});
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
   notes:normalized.notes,
   plannedDate:normalized.plannedDate,
   dueDate:normalized.dueDate
  });
  return Response.json({ok:true});
 }
 if(u.pathname==='/api/airworthiness-directives'&&init?.method==='POST'){
  // 0.55.0 — الـ stub يحاكي الخادم: فك multipart عند وجود ملف وتسجيل بيانات النسخة، أو عقد JSON القديم كما هو
  const isForm=init.body&&typeof init.body.get==='function';
  const body=isForm?JSON.parse(init.body.get('payload')||'{}'):JSON.parse(String(init.body));
  if(body.id){
   const d=directives.find(x=>x.id===body.id);
   assert.ok(d,'editing a missing directive must fail');
   assert.equal(body.etag,d.etag,'stale etag must not be accepted by the mock');
   const valid=normalizeDirective(body.data,d,body.state);
   d.data=valid;d.state=valid.state;d.etag='etag-'+(etagSeq++);
   return Response.json({ok:true,id:d.id});
  }
  const valid=normalizeDirective(body.data||body,null,body.state);
  const created={id:'ad-'+(directives.length+1),kind:'ad_directive',code:valid.code,state:valid.state,etag:'etag-'+(etagSeq++),data:valid};
  if(isForm)created.data={...valid,fileVersionId:'ver-ad-'+created.id,file:{name:init.body.get('file')?.name||'source.pdf',size:37,type:'application/pdf',digest:'synthetic-ad-digest'}};
  directives.push(created);
  return Response.json({ok:true,id:created.id});
 }
 throw Error('Unexpected request: '+u.pathname);
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,queryByLabelText,fireEvent,waitFor}=await import('@testing-library/dom');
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

 // 0.18.0: KPI summary cards render from the computed matrix
 assert(win.document.body.textContent.includes('إجمالي الخلايا'));
 assert(win.document.body.textContent.includes('قريب الاستحقاق'));
 assert(win.document.body.textContent.includes('متجاوز الموعد'));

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
 // 0.18.0: per-tail planning dates — compliance date stays the FIRST date input
 const compDateInputs=compDialog.querySelectorAll('input[type="date"]');
 assert.equal(compDateInputs.length,3);
 await act(async()=>{
  fireEvent.change(compDateInputs[1],{target:{value:'2026-12-01'}});
  fireEvent.change(compDateInputs[2],{target:{value:'2026-12-15'}});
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
 assert.equal(lastCompPost.body.plannedDate,'2026-12-01');
 assert.equal(lastCompPost.body.dueDate,'2026-12-15');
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
 });
 // 0.18.0: fill the new management fields
 await act(async()=>{
  fireEvent.change(getByLabelText(addDialog,'الجهة المصدرة'),{target:{value:'Airbus'}});
  fireEvent.change(getByLabelText(addDialog,'فئة الامتثال'),{target:{value:'modification'}});
  fireEvent.change(getByLabelText(addDialog,/الطرازات المنطبقة/),{target:{value:'A320, A321'}});
 });
 await act(async()=>{
  fireEvent.change(getByLabelText(addDialog,'مستند مصدر التوجيه'),{target:{files:[new File(['%PDF-1.4 synthetic directive source document'],'sb-source.pdf',{type:'application/pdf'})]}});
  fireEvent.change(addDialog.querySelector('textarea'),{target:{value:'تحديث برمجي خلال التوقف المجدول'}});
 });
 await act(async()=>{
  fireEvent.click(getByRole(addDialog,'button',{name:'حفظ التوجيه'}));
 });
 await waitFor(()=>{
  assert.equal(queryByRole(win.document,'dialog'),null);
  assert(win.document.body.textContent.includes('SB-2026-07'));
 });
 // 0.55.0 — الحفظ يمر عبر multipart عند وجود ملف: حمولة payload نصية والملف مرفق باسمه
 const sbPost=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives'&&!(r.body&&(r.body.id||(r.body.payload&&r.body.payload.id)))).at(-1);
 assert.equal(sbPost.body.file,'sb-source.pdf');
 assert.equal(sbPost.body.payload.data.authority,'Airbus');
 assert.equal(sbPost.body.payload.data.complianceCategory,'modification');
 assert.deepEqual(sbPost.body.payload.data.applicableModels,['A320','A321']);
 assert.equal(sbPost.body.payload.state,'active');
 assert.equal(sbPost.body.payload.data.sourceReference,'sb-source.pdf');

 
// 0.18.0: search filter hides the non-matching directive row
 const searchInput=getByLabelText(win.document,'بحث في التوجيهات');
 await act(async()=>{fireEvent.change(searchInput,{target:{value:'SB-2026-07'}})});
 assert(!win.document.body.textContent.includes('فحص هيكل الجناح الرئيسي'));
 await act(async()=>{fireEvent.change(searchInput,{target:{value:''}})});
 assert(win.document.body.textContent.includes('فحص هيكل الجناح الرئيسي'));

 // 0.18.0: type filter
 const typeFilter=getByLabelText(win.document,'تصفية النوع');
 await act(async()=>{fireEvent.change(typeFilter,{target:{value:'sb_mandatory'}})});
 assert(!win.document.body.textContent.includes('فحص هيكل الجناح الرئيسي'));
 await act(async()=>{fireEvent.change(typeFilter,{target:{value:'all'}})});
 assert(win.document.body.textContent.includes('فحص هيكل الجناح الرئيسي'));

 
// 0.18.0: edit directive — new revision metadata and lifecycle (supersede → archive → restore)
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تعديل التوجيه AD-2026-01'))});
 const editDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(editDialog.textContent.includes('تعديل التوجيه'));
 const editSelects=editDialog.querySelectorAll('select');
 await act(async()=>{
  fireEvent.change(getByLabelText(editDialog,'الجهة المصدرة'),{target:{value:'EASA'}});
  fireEvent.change(editSelects[2],{target:{value:'superseded'}});
 });
 await act(async()=>{
  fireEvent.click(getByRole(editDialog,'button',{name:'حفظ التغييرات'}));
 });
 await waitFor(()=>{
  assert.equal(queryByRole(win.document,'dialog'),null);
  assert(win.document.body.textContent.includes('الأرشيف (1)'));
 });
 const editPost=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives'&&r.body.id).at(-1);
 assert.equal(editPost.body.id,'ad-1');
 assert.equal(editPost.body.etag,'etag-1');
 assert.equal(editPost.body.state,'superseded');
 assert.equal(editPost.body.data.authority,'EASA');
 assert(!win.document.body.textContent.includes('فحص هيكل الجناح الرئيسي'));

 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'الأرشيف (1)'}))});
 assert(win.document.body.textContent.includes('مُستبدل بإصدار أحدث'));
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'إعادة تفعيل التوجيه AD-2026-01'))});
 await waitFor(()=>{
  assert(win.document.body.textContent.includes('فحص هيكل الجناح الرئيسي'));
 });
 const restorePost=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives'&&r.body.id).at(-1);
 assert.equal(restorePost.body.state,'active');

 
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

 
console.log('33 AirworthinessDirectives checks passed (0.55.0 source-document upload): matrix load, compliant modal validation, directive creation with management fields, forecasting KPIs, filters, lifecycle supersede/restore, and read-only inspection.');
}finally{
 await act(async()=>root.unmount());
 win.close();
}
