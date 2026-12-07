// 0.37.0 — Opening balance evidence documents.
// Validates business logic + DOM rendering of the upload UI inside AircraftFields.
// Pattern mirrors certificates.integration.mjs: pure-logic checks first, then a
// JSDOM render pass that asserts the upload button, file list, download links
// and delete buttons render correctly across the saved/unsaved/locked states.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
// Bindings plugin stubs cloudflare:workers and next/headers so lib/access.ts
// (pulled in transitively through AircraftFields) does not fail to resolve.
const bindings={name:'bindings',setup(b){
 b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers||new Headers()}':'export const env=globalThis.__env||{}',loader:'js'}));
}};
await build({
 stdin:{
  contents:`
   export {default as AircraftFields} from './app/components/AircraftFields';
   export {AircraftCatalogProvider} from './app/components/AircraftCatalogProvider';
   export {
    validateOpeningBalanceFile,
    openingBalanceDocumentId,
    openingBalanceStorageKey,
    projectOpeningBalanceFile,
    assertUnderFileCap,
    OPENING_BALANCE_DOC_TYPES,
    OPENING_BALANCE_REQUIRED_TYPES,
    DEFAULT_OPENING_BALANCE_DOC_TYPE,
    openingBalanceDocTypeKnown,
    openingBalanceDocTypeLabel,
    openingBalanceNoteForType,
    openingBalanceTypeFromNote,
    missingOpeningBalanceTypes,
    openingBalanceCoverage,
    ALLOWED_OPENING_BALANCE_FILE_TYPES,
    ALLOWED_OPENING_BALANCE_FILE_EXTENSIONS,
    MAX_OPENING_BALANCE_FILE_SIZE,
    MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT,
   } from './lib/opening-balance-files';
  `,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/opening-balance-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react'],
 plugins:[bindings],
 banner:{js:"import {createRequire as __apCreateRequire} from 'node:module';const require=__apCreateRequire(import.meta.url);"}
});

const {
 AircraftFields,
 AircraftCatalogProvider,
 validateOpeningBalanceFile,
 openingBalanceDocumentId,
 openingBalanceStorageKey,
 projectOpeningBalanceFile,
assertUnderFileCap,
 OPENING_BALANCE_DOC_TYPES,
 OPENING_BALANCE_REQUIRED_TYPES,
 DEFAULT_OPENING_BALANCE_DOC_TYPE,
 openingBalanceDocTypeKnown,
 openingBalanceDocTypeLabel,
 openingBalanceNoteForType,
 openingBalanceTypeFromNote,
 missingOpeningBalanceTypes,
 openingBalanceCoverage,
 ALLOWED_OPENING_BALANCE_FILE_TYPES,
 ALLOWED_OPENING_BALANCE_FILE_EXTENSIONS,
 MAX_OPENING_BALANCE_FILE_SIZE,
 MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT,
}=await import('../.sites-runtime/opening-balance-test.mjs');

let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};

// ─── 1. Constants ─────────────────────────────────────────────────────────
eq(MAX_OPENING_BALANCE_FILE_SIZE,10*1024*1024,'10 MiB cap');
eq(MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT,10,'max 10 files per aircraft');
eq(ALLOWED_OPENING_BALANCE_FILE_EXTENSIONS,['.pdf','.jpg','.jpeg','.png','.docx','.xlsx'],'extension allowlist');
ok(ALLOWED_OPENING_BALANCE_FILE_TYPES.includes('application/pdf'),'PDF allowed');
ok(ALLOWED_OPENING_BALANCE_FILE_TYPES.includes('image/png'),'PNG allowed');
ok(ALLOWED_OPENING_BALANCE_FILE_TYPES.includes('image/jpeg'),'JPEG allowed');
ok(ALLOWED_OPENING_BALANCE_FILE_TYPES.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document'),'DOCX allowed');
ok(ALLOWED_OPENING_BALANCE_FILE_TYPES.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),'XLSX allowed');
ok(!ALLOWED_OPENING_BALANCE_FILE_TYPES.includes('application/x-msdownload'),'EXE blocked');

// ─── 2. validateOpeningBalanceFile: accept cases ──────────────────────────
eq(validateOpeningBalanceFile({name:'ATL-18422.pdf',type:'application/pdf',size:1024}).name,'ATL-18422.pdf');
eq(validateOpeningBalanceFile({name:'ADSR-2026-46.pdf',type:'application/pdf',size:5_000_000}).ext,'pdf');
eq(validateOpeningBalanceFile({name:'work-card.PNG',type:'image/png',size:2048}).ext,'png');
eq(validateOpeningBalanceFile({name:'photo.JPEG',type:'image/jpeg',size:300_000}).ext,'jpeg');
eq(validateOpeningBalanceFile({name:'report.docx',type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',size:9000}).ext,'docx');
eq(validateOpeningBalanceFile({name:'hours.xlsx',type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',size:5000}).ext,'xlsx');
eq(validateOpeningBalanceFile({name:'../../etc/passwd.pdf',type:'application/pdf',size:10}).name,'.etcpasswd.pdf','path separators stripped + dots collapsed');
eq(validateOpeningBalanceFile({name:'../../evil.pdf',type:'application/pdf',size:10}).name,'.evil.pdf','matches validateCertFile pattern');
eq(validateOpeningBalanceFile({name:'a..b.pdf',type:'application/pdf',size:10}).name,'a.b.pdf','double dots collapsed');
ok(validateOpeningBalanceFile({name:'atl page.pdf',type:'application/pdf',size:10}).name.includes('atl page.pdf'),'spaces preserved');

// ─── 3. validateOpeningBalanceFile: reject cases ───────────────────────────
const rejections=[
 ['extension not allowed',{name:'malware.exe',type:'application/pdf',size:10},/الأنواع المسموحة/],
 ['content-type mismatch',{name:'cert.pdf',type:'application/x-msdownload',size:10},/نوع المحتوى غير مسموح/],
 ['oversize',{name:'big.pdf',type:'application/pdf',size:MAX_OPENING_BALANCE_FILE_SIZE+1},/ميجابايت/],
 ['empty file',{name:'empty.pdf',type:'application/pdf',size:0},/الملف فارغ/],
 ['missing name',{name:'',type:'application/pdf',size:10},/اسم الملف غير صالح/],
 ['name too long',{name:'x'.repeat(201)+'.pdf',type:'application/pdf',size:10},/اسم الملف غير صالح أو طويل جداً/],
 ['unsupported extension only',{name:'file.txt',type:'application/pdf',size:10},/الأنواع المسموحة/],
];
for(const [name,bad,rx] of rejections){assert.throws(()=>validateOpeningBalanceFile(bad),rx,name);checks++}

// ─── 4. Helpers: documentId, storageKey, projection ────────────────────────
eq(openingBalanceDocumentId('plane-7'),'plane-7|opening_balance','documentId convention');
eq(openingBalanceStorageKey('ws-1','plane-7','ver-9'),'opening-balance/ws-1/plane-7/ver-9','storageKey scoped by workspace + aircraft');
ok(!openingBalanceStorageKey('ws-a','plane-7','ver-9').includes('ws-b'),'storageKey does not leak across workspaces');

const projected=projectOpeningBalanceFile({
 id:'ver-9',file_name:'ATL-18422.pdf',content_type:'application/pdf',size:'1024',
 digest:'abc',uploaded_by:'eng@x.com',created:'2026-11-24T10:00:00Z',revision:'ver-9',
});
eq(projected,{id:'ver-9',name:'ATL-18422.pdf',size:1024,type:'application/pdf',docType:'other',uploadedBy:'eng@x.com',uploadedAt:'2026-11-24T10:00:00Z',revision:'ver-9'},'projection shape');

// ─── 4b. Document taxonomy for the opening-balance evidence bundle ──────────
// Mirrors the handover pack used by approved CAMO systems: two required records
// (signed status statement + last ATL page) and five optional supporting ones.
eq(OPENING_BALANCE_REQUIRED_TYPES,['status_report','atl_page'],'two required document types');
eq(OPENING_BALANCE_DOC_TYPES.length,7,'seven document types in the catalogue');
eq(DEFAULT_OPENING_BALANCE_DOC_TYPE,'other','default type for unattributed files');
ok(OPENING_BALANCE_DOC_TYPES.filter(t=>t.required).length===2,'only two types are required');
for(const ty of OPENING_BALANCE_DOC_TYPES){ok(ty.ar.length>0&&ty.en.length>0,'bilingual label for '+ty.code);ok(openingBalanceDocTypeKnown(ty.code),'known code '+ty.code)}
ok(!openingBalanceDocTypeKnown('exe'),'unknown type code rejected');
eq(openingBalanceNoteForType('atl_page'),'opening_balance:atl_page','type stored in the document note');
eq(openingBalanceNoteForType('not-a-type'),'opening_balance:other','unknown type normalises to other');
eq(openingBalanceTypeFromNote('opening_balance:llp_status'),'llp_status','note round-trip');
eq(openingBalanceTypeFromNote('مستند دليل الرصيد الافتتاحي'),'other','legacy free-text note reads as other');
eq(openingBalanceTypeFromNote('opening_balance:bogus'),'other','unknown code falls back to other');
eq(openingBalanceTypeFromNote(''),'other','empty note falls back to other');
eq(openingBalanceDocTypeLabel('status_report','en'),'Signed status/delivery statement showing FH/FC at transfer','english label');
ok(openingBalanceDocTypeLabel('atl_page','ar').includes('ATL'),'arabic label for ATL page');
ok(openingBalanceDocTypeLabel('atl_page','en').includes('ATL'),'english label for ATL page');
eq(missingOpeningBalanceTypes({},['v1']),['status_report','atl_page'],'empty map misses both required types');
eq(missingOpeningBalanceTypes({'v1':'status_report'},['v1']),['atl_page'],'ATL page still missing');
eq(missingOpeningBalanceTypes({'v1':'status_report','v2':'atl_page'},['v1','v2']),[],'required types covered');
eq(missingOpeningBalanceTypes({'v1':'status_report','v2':'atl_page'},['v1']),['atl_page'],'a deleted file no longer covers its type');
eq(missingOpeningBalanceTypes({'stray':'status_report','v2':'atl_page'},['v2']),['status_report'],'map entries outside the file list are ignored');
eq(missingOpeningBalanceTypes(undefined,[]),['status_report','atl_page'],'legacy aircraft shows both types as missing');
eq(missingOpeningBalanceTypes({'v1':'weight_balance'},['v1']),['status_report','atl_page'],'optional types do not satisfy a required one');
const coverage=openingBalanceCoverage({'v1':'atl_page'},['v1','v2']);
eq(coverage.filter((c)=>c.required).map((c)=>c.code+':'+c.count),['status_report:0','atl_page:1'],'coverage counts per required type');
eq(coverage.find((c)=>c.code==='other').count,1,'unattributed file counts as other');

// ─── 5. assertUnderFileCap ─────────────────────────────────────────────────
assert.doesNotThrow(()=>assertUnderFileCap(0),'zero files allowed');
assert.doesNotThrow(()=>assertUnderFileCap(MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT-1),'one below cap allowed');
assert.throws(()=>assertUnderFileCap(MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT),/الحد الأقصى 10 مستندات/,'at cap rejected');
assert.throws(()=>assertUnderFileCap(MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT+5),/الحد الأقصى 10 مستندات/,'above cap rejected');
checks+=2;

// ─── 6. DOM: AircraftFields renders the evidence upload UI ─────────────────
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','HTMLFieldSetElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal'])Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
globalThis.getComputedStyle=win.getComputedStyle.bind(win);
globalThis.confirm=()=>true;
let fetchCalls=[];
globalThis.fetch=async(url,init)=>{
 fetchCalls.push({url:String(url),method:init?.method||'GET'});
 if(String(url).includes('/api/aircraft-opening-balance')){
  return Response.json({aircraftId:'p1',files:[
   {id:'ver-1',name:'ATL-18422.pdf',size:1024,type:'application/pdf',docType:'status_report',uploadedBy:'eng@x.com',uploadedAt:'2026-11-24T10:00:00Z',revision:'ver-1'},
   {id:'ver-2',name:'ADSR-2026-46.png',size:204800,type:'image/png',docType:'atl_page',uploadedBy:'eng@x.com',uploadedAt:'2026-11-23T08:30:00Z',revision:'ver-2'},
  ],allowedFileTypes:ALLOWED_OPENING_BALANCE_FILE_TYPES,allowedFileExtensions:['.pdf','.jpg','.jpeg','.png','.docx','.xlsx'],maxFileSize:MAX_OPENING_BALANCE_FILE_SIZE,maxFiles:MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT});
 }
 if(String(url).includes('/api/documents'))return Response.json({documents:[],versions:[]});
 if(String(url).includes('/api/aircraft-references'))return Response.json({items:[]});
 return Response.json({});
};
const {createRoot}=await import('react-dom/client');
const {fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));

// 6a. Aircraft NOT saved yet (no id)
let onChangeCalls=[];
await act(async()=>{root.render(React.createElement(AircraftCatalogProvider,{identity:'admin',epoch:'test'},React.createElement(AircraftFields,{
 data:{name:'JY-AAA',counterSource:'',hours:100,cycles:50,counterAsOf:'2026-11-24T00:00:00Z',fleetStatus:'active'},
 onChange:(d)=>{onChangeCalls.push(d)},
 id:undefined,
})))});
await waitFor(()=>win.document.querySelector('.aircraft-evidence-documents'),{timeout:3000});
ok(win.document.querySelector('.aircraft-evidence-empty'),'unsaved aircraft shows the empty hint');
ok(!win.document.querySelector('.aircraft-evidence-upload-btn'),'unsaved aircraft has no upload button');
ok(win.document.body.textContent.includes('احفظ الطائرة أولًا'),'save-first hint visible');

// 6b. Aircraft saved (id present) — upload button + file list render.
fetchCalls=[];onChangeCalls=[];
await act(async()=>{root.render(React.createElement(AircraftCatalogProvider,{identity:'admin',epoch:'test'},React.createElement(AircraftFields,{
 data:{name:'JY-AAA',counterSource:'سجل الطائرة الفني ATL #18422',hours:100,cycles:50,counterAsOf:'2026-11-24T00:00:00Z',fleetStatus:'active',counterEvidenceFileIds:['ver-1','ver-2']},
 onChange:(d)=>{onChangeCalls.push(d)},
 id:'p1',
})))});
await waitFor(()=>win.document.querySelector('.aircraft-evidence-upload-btn'),{timeout:3000});
ok(win.document.querySelector('.aircraft-evidence-upload-btn'),'upload button rendered for saved aircraft');
ok(win.document.querySelector('.aircraft-evidence-list'),'file list rendered');
const items=win.document.querySelectorAll('.aircraft-evidence-item');
eq(items.length,2,'two evidence files rendered');
const link=win.document.querySelector('.aircraft-evidence-name');
ok(link.href.includes('/api/documents?version=ver-1'),'download link points to documents API');
eq(link.textContent,'ATL-18422.pdf','file name shown');
ok(win.document.body.textContent.includes('KB')||win.document.body.textContent.includes('B'),'file size shown');
// 0.69.x — explicit view action opens the stored bytes inline (not attachment).
const viewLink=win.document.querySelector('.aircraft-evidence-view');
ok(viewLink,'view button rendered per file');
ok(viewLink.href.includes('/api/documents?version=ver-1')&&viewLink.href.includes('disp=inline'),'view button requests inline disposition');
eq(viewLink.getAttribute('target'),'_blank','view button opens in a new tab');
eq(viewLink.textContent.trim(),'استعراض','view button label');
// 0.69.x — document taxonomy: per-file type picker, upload picker and coverage.
// The card in this render carries no type map, so the server-stored types fill it.
eq(win.document.querySelectorAll('.aircraft-evidence-type').length,2,'type picker per file');
eq(win.document.querySelector('.aircraft-evidence-type').value,'status_report','file type select shows the stored type');
const uploadPicker=win.document.querySelector('.aircraft-evidence-type-pick select');
ok(uploadPicker,'upload type picker rendered');
eq(uploadPicker.value,'other','upload type falls back to other when required types are covered');
eq(win.document.querySelectorAll('.aircraft-evidence-coverage li.missing').length,0,'required coverage complete from stored types');
ok(!win.document.querySelector('.aircraft-evidence-missing'),'no missing-type warning when coverage is complete');
ok(win.document.body.textContent.includes('تغطية المستندات المطلوبة قبل التفعيل'),'coverage checklist title rendered');
const typeSelect=win.document.querySelector('.aircraft-evidence-type');
await act(async()=>{fireEvent.change(typeSelect,{target:{value:'llp_status'}})});
ok(onChangeCalls.some(d=>d.counterEvidenceTypes&&d.counterEvidenceTypes['ver-1']==='llp_status'),'changing a file type updates counterEvidenceTypes');
ok(onChangeCalls.some(d=>d.counterConfirmed===false),'changing a file type resets counterConfirmed');
ok(win.document.querySelector('input[value="سجل الطائرة الفني ATL #18422"]')||win.document.body.textContent.includes('سجل الطائرة الفني ATL #18422'),'counterSource text field preserved alongside upload UI');

// 6c. Delete button on each file + calls DELETE
const delButtons=win.document.querySelectorAll('.aircraft-evidence-del');
eq(delButtons.length,2,'delete button per file');
let deleteCall=null,postedType=null;
globalThis.fetch=async(url,init)=>{
 fetchCalls.push({url:String(url),method:init?.method||'GET',body:init?.body});
 if(String(url).includes('/api/aircraft-opening-balance')&&init?.method==='DELETE'){
  deleteCall=JSON.parse(init.body);
  return Response.json({ok:true,aircraftId:'p1',versionId:'ver-1'});
 }
 if(String(url).includes('/api/aircraft-opening-balance')&&init?.method==='POST'){
  postedType=init.body?.get?.('type')??null;
  return Response.json({ok:true,aircraftId:'p1',versionId:'ver-new',file:{id:'ver-new',name:'ATL-test.pdf',size:20,type:'application/pdf',docType:postedType,uploadedBy:'eng@x.com',uploadedAt:'2026-11-24T10:00:00Z',revision:'ver-new'}});
 }
 if(String(url).includes('/api/aircraft-opening-balance'))return Response.json({aircraftId:'p1',files:[{id:'ver-2',name:'ADSR-2026-46.png',size:204800,type:'image/png',docType:'atl_page',uploadedBy:'eng@x.com',uploadedAt:'2026-11-23T08:30:00Z',revision:'ver-2'}],maxFiles:10});
 if(String(url).includes('/api/aircraft-references'))return Response.json({items:[]});
 return Response.json({});
};
await act(async()=>{fireEvent.click(delButtons[0])});
await waitFor(()=>{onChangeCalls.length>0},{timeout:3000});
ok(deleteCall&&deleteCall.aircraftId==='p1'&&deleteCall.versionId==='ver-1','DELETE call has correct payload');
ok(onChangeCalls.some(d=>Array.isArray(d.counterEvidenceFileIds)&&d.counterEvidenceFileIds.length===1&&!d.counterEvidenceFileIds.includes('ver-1')),'counterEvidenceFileIds updated after delete');
ok(onChangeCalls.some(d=>d.counterConfirmed===false),'counterConfirmed reset to false after delete (re-verification required)');

// 6d. sourceLocked hides upload + delete
fetchCalls=[];onChangeCalls=[];
await act(async()=>{root.render(React.createElement(AircraftCatalogProvider,{identity:'admin',epoch:'test'},React.createElement(AircraftFields,{
 data:{name:'JY-AAA',counterSource:'سجل الطائرة الفني ATL #18422',hours:100,cycles:50,counterAsOf:'2026-11-24T00:00:00Z',fleetStatus:'active',counterEvidenceFileIds:['ver-1','ver-2'],counterConfirmed:true,profileStatus:'verified'},
 onChange:(d)=>{onChangeCalls.push(d)},
 id:'p1',
 readOnlyCounters:true,
 previous:{counterSnapshot:{hours:'100',cycles:'50',asOf:'2026-11-24T00:00:00Z',reference:'ATL #18422'}},
})))});
await waitFor(()=>win.document.querySelector('.aircraft-evidence-documents'),{timeout:3000});
const lockedUploadBtn=win.document.querySelector('.aircraft-evidence-upload-btn');
ok(lockedUploadBtn&&lockedUploadBtn.disabled,'upload button disabled when sourceLocked');
const lockedDelBtns=win.document.querySelectorAll('.aircraft-evidence-del');
ok(Array.from(lockedDelBtns).every(b=>b.disabled),'delete buttons disabled when sourceLocked');

// 6e. Accept attribute on the file input restricts to allowed types
await act(async()=>{root.render(React.createElement(AircraftCatalogProvider,{identity:'admin',epoch:'test'},React.createElement(AircraftFields,{
 data:{name:'JY-AAA',counterSource:'',hours:0,cycles:0,counterAsOf:'2026-11-24T00:00:00Z',fleetStatus:'active'},
 onChange:()=>{},
 id:'p1',
})))});
await waitFor(()=>win.document.querySelector('input[type=file]'),{timeout:3000});
const fileInput=win.document.querySelector('input[type=file]');
ok(fileInput.accept.includes('.pdf'),'file input accepts PDF');
ok(fileInput.accept.includes('.docx'),'file input accepts DOCX');
ok(fileInput.accept.includes('.xlsx'),'file input accepts XLSX');
ok(fileInput.accept.includes('.png'),'file input accepts PNG');

// 6f. Aircraft NOT saved (no id) BUT onSaveDraft IS provided — the upload
//     button must render (not hidden), and the autosave hint must appear.
//     This is Solution 1: the user clicks upload → auto-save → upload.
let onSaveDraftCalls=0;
const onSaveDraftStub=async()=>{onSaveDraftCalls++;return 'p1-auto-saved'};
await act(async()=>{root.render(React.createElement(AircraftCatalogProvider,{identity:'admin',epoch:'test'},React.createElement(AircraftFields,{
 data:{name:'JY-AUTOSAVE',counterSource:'',hours:0,cycles:0,counterAsOf:'2026-11-24T00:00:00Z',fleetStatus:'active'},
 onChange:()=>{},
 id:undefined,
 onSaveDraft:onSaveDraftStub,
})))});
await waitFor(()=>win.document.querySelector('.aircraft-evidence-upload-btn'),{timeout:3000});
ok(win.document.querySelector('.aircraft-evidence-upload-btn'),'upload button rendered when onSaveDraft is provided even without id');
ok(win.document.querySelector('.aircraft-evidence-autosave-hint'),'autosave hint shown when onSaveDraft is provided without id');
ok(win.document.querySelector('.aircraft-evidence-autosave-hint').textContent.includes('سيُحفض تلقائيًا')||win.document.querySelector('.aircraft-evidence-autosave-hint').textContent.includes('سيُحفظ تلقائيًا'),'autosave hint text');
ok(!win.document.body.textContent.includes('احفظ الطائرة أولًا لتفعيل رفع المستندات'),'save-first hint NOT shown when onSaveDraft is provided');
// Click the upload button → should trigger a hidden file input click. We cannot
// open the native file picker in JSDOM, but we can verify onSaveDraft is called
// when a file is provided via the input onChange (simulated).
const hiddenInput=win.document.querySelector('input[type=file]');
ok(hiddenInput,'file input rendered even before aircraft is saved (onSaveDraft path)');
// Simulate selecting a file: create a real File object and dispatch change.
const fakeFile=new win.File(['%PDF-1.4 fake pdf body'],'ATL-test.pdf',{type:'application/pdf'});
Object.defineProperty(hiddenInput,'files',{value:[fakeFile],configurable:true});
await act(async()=>{fireEvent.change(hiddenInput,{target:{files:[fakeFile]}})});
await waitFor(()=>{onSaveDraftCalls>0},{timeout:3000});
ok(onSaveDraftCalls>=1,'onSaveDraft called when user picks a file on an unsaved aircraft');
await waitFor(()=>postedType!==null,{timeout:3000});
eq(postedType,'status_report','upload posts the selected document type');

// 6g. Evidence attached without any known type: both required types are
//     reported missing, so activation is blocked and the user is told what to
//     attach (legacy files read as «other»).
globalThis.fetch=async(url,init)=>{
 fetchCalls.push({url:String(url),method:init?.method||'GET'});
 if(String(url).includes('/api/aircraft-opening-balance'))return Response.json({aircraftId:'p1',files:[{id:'ver-9',name:'LEGACY.pdf',size:900,type:'application/pdf',docType:'other',uploadedBy:'eng@x.com',uploadedAt:'2026-11-20T09:00:00Z',revision:'ver-9'}],maxFiles:10});
 if(String(url).includes('/api/documents'))return Response.json({documents:[],versions:[]});
 if(String(url).includes('/api/aircraft-references'))return Response.json({items:[]});
 return Response.json({});
};
await act(async()=>{root.render(React.createElement(AircraftCatalogProvider,{identity:'admin',epoch:'test'},React.createElement(AircraftFields,{
 data:{name:'JY-LEGACY',counterSource:'',hours:10,cycles:5,counterAsOf:'2026-11-20T00:00:00Z',fleetStatus:'active',counterEvidenceFileIds:['ver-9']},
 onChange:()=>{},
 id:'p1',
})))});
await waitFor(()=>win.document.querySelector('.aircraft-evidence-type'),{timeout:3000});
eq(win.document.querySelectorAll('.aircraft-evidence-coverage li.missing').length,2,'both required types reported missing');
eq(win.document.querySelector('.aircraft-evidence-type-pick select').value,'status_report','upload type defaults to the first missing required type');
ok(win.document.querySelector('.aircraft-evidence-missing').textContent.includes('ينقص مستند من نوع'),'missing-type warning names the requirement');

console.log('opening-balance-documents.integration.mjs — '+checks+' checks passed');
process.exit(0);
