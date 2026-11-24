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
eq(projected,{id:'ver-9',name:'ATL-18422.pdf',size:1024,type:'application/pdf',uploadedBy:'eng@x.com',uploadedAt:'2026-11-24T10:00:00Z',revision:'ver-9'},'projection shape');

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
   {id:'ver-1',name:'ATL-18422.pdf',size:1024,type:'application/pdf',uploadedBy:'eng@x.com',uploadedAt:'2026-11-24T10:00:00Z',revision:'ver-1'},
   {id:'ver-2',name:'ADSR-2026-46.png',size:204800,type:'image/png',uploadedBy:'eng@x.com',uploadedAt:'2026-11-23T08:30:00Z',revision:'ver-2'},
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
ok(win.document.querySelector('input[value="سجل الطائرة الفني ATL #18422"]')||win.document.body.textContent.includes('سجل الطائرة الفني ATL #18422'),'counterSource text field preserved alongside upload UI');

// 6c. Delete button on each file + calls DELETE
const delButtons=win.document.querySelectorAll('.aircraft-evidence-del');
eq(delButtons.length,2,'delete button per file');
let deleteCall=null;
globalThis.fetch=async(url,init)=>{
 fetchCalls.push({url:String(url),method:init?.method||'GET',body:init?.body});
 if(String(url).includes('/api/aircraft-opening-balance')&&init?.method==='DELETE'){
  deleteCall=JSON.parse(init.body);
  return Response.json({ok:true,aircraftId:'p1',versionId:'ver-1'});
 }
 if(String(url).includes('/api/aircraft-opening-balance'))return Response.json({aircraftId:'p1',files:[{id:'ver-2',name:'ADSR-2026-46.png',size:204800,type:'image/png',uploadedBy:'eng@x.com',uploadedAt:'2026-11-23T08:30:00Z',revision:'ver-2'}],maxFiles:10});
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

console.log('opening-balance-documents.integration.mjs — '+checks+' checks passed');
process.exit(0);
