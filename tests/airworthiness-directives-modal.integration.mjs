// Airworthiness directive modal contract (0.55.0) — owner-locked form.
// Change-detector: since 0.55.0 (owner-approved FULL replacement in the 0.54.0
// pattern) the «مرجع المصدر» field of the mandatory-directive form is a
// certificate-style UPLOAD drop zone (PDF/JPG/PNG, 10MB) with no text/link
// field; the request reference becomes the file name; the save posts multipart
// FormData when a document is attached and keeps the legacy JSON contract when
// editing without a replacement file; the matrix row links the stored source
// document; and the compliance modal keeps its own text/link field untouched.
// Any structural edit to this form intentionally fails here until the owner
// re-approves it. DOM simulation with production components; no browser
// pixels are involved.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {default as AirworthinessDirectives} from './app/components/AirworthinessDirectives';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/ad-directive-modal-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {AirworthinessDirectives}=await import('../.sites-runtime/ad-directive-modal-test.mjs');
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','DragEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

// Owner lock: the source carries the 0.55.0 lock comment pinning this contract.
const src=readFileSync(new URL('../app/components/AirworthinessDirectives.tsx',import.meta.url),'utf8');
assert(src.includes('قفل المالك 0.55.0'),'owner lock comment present in the directive form source');
assert(src.includes('tests/airworthiness-directives-modal.integration.mjs'),'lock comment pins this contract file');

const dirWithFile={
 id:'ad-2',kind:'ad_directive',code:'SYN-AD-DOC',state:'active',etag:'etag-2',
 data:{directiveNumber:'SYN-AD-DOC',directiveType:'ad',issueDate:'2026-03-01',subject:'توجيه بمستند مصدر مرفوع',applicableModels:['A320'],complianceMethod:'فحص وفق المستند المصدر المرفق',sourceReference:'ad-source.pdf',fileVersionId:'ver-ad-1',file:{name:'ad-source.pdf',size:2048,type:'application/pdf',digest:'digest-ad'}}
};
const legacyDirective={
 id:'ad-1',kind:'ad_directive',code:'AD-2026-01',state:'active',etag:'etag-1',
 data:{directiveNumber:'AD-2026-01',directiveType:'ad',issueDate:'2026-01-15',subject:'فحص هيكل الجناح الرئيسي',applicableModels:[],complianceMethod:'فحص غير إتلافي كل 500 ساعة',sourceReference:'EASA AD 2026-0100'}
};
const aircraft={id:'plane-1',data:{name:'JY-TEST',model:'A320'}};
const payload={
 matrix:[dirWithFile,legacyDirective].map(d=>({directive:d,aircraft:[{aircraft,compliance:null}]})),
 states:[{id:'active',label:'ساري'},{id:'superseded',label:'مُستبدل بإصدار أحدث'},{id:'cancelled',label:'ملغى من الجهة المصدرة'}],
 types:[{id:'ad',label:'توجيه إلزامي'},{id:'sb_mandatory',label:'نشرة خدمة إلزامية'}],
 directives:[dirWithFile,legacyDirective],
 archived:[],
 aircraft:[{id:aircraft.id,name:'JY-TEST',model:'A320'}]
};
const posts=[];
globalThis.fetch=async(url,init={})=>{
 const u=new URL(String(url),'https://test.local');
 const headers=init.headers instanceof Headers?init.headers:new Headers(init.headers||{});
 posts.push({path:u.pathname,method:init.method||'GET',body:init.body&&typeof init.body.get==='function'?init.body:(init.body?JSON.parse(String(init.body)):null),contentType:headers.get('content-type')});
 if(init.method==='POST'&&u.pathname==='/api/airworthiness-directives')return Response.json({ok:true,id:'ad-new'});
 if(u.pathname==='/api/airworthiness-directives/compliance'&&init.method!=='POST')return Response.json(payload);
 return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
let root=createRoot(win.document.getElementById('root'));
let checks=0;
const ok=(cond,msg)=>{if(!cond)throw Error('فشل تحقق: '+msg);checks++};

try{
 await act(async()=>{
  root.render(React.createElement(AirworthinessDirectives,{permissions:['read','manage_technical'],onChanged:async()=>{}}));
 });
 await waitFor(()=>win.document.body.textContent.includes('SYN-AD-DOC'),'matrix loads');

 // 1) Matrix: attachment link only on the directive carrying a source file
 const attachLink=[...win.document.querySelectorAll('td a')].find(a=>a.getAttribute('href')==='/api/documents?version=ver-ad-1');
 ok(attachLink&&attachLink.getAttribute('aria-label')==='المستند المصدر المرفق للتوجيه SYN-AD-DOC','matrix links the stored source document');
 ok(![...win.document.querySelectorAll('td a')].some(a=>(a.getAttribute('aria-label')||'').includes('AD-2026-01')),'legacy text-only directive row shows no attachment link');

 // 2) Add modal: the source reference is a certificate-style upload zone (full replacement)
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة توجيه'}))});
 const dialog=await waitFor(()=>getByRole(win.document,'dialog'));
 ok(dialog.textContent.includes('توجيه إلزامي جديد'),'add modal opens');
 const dropZone=dialog.querySelector('.cert-file-upload');
 ok(dropZone,'certificate-style drop zone present');
 const fileInput=dropZone.querySelector('input[type=file]');
 ok(fileInput,'file input present');
 const acc=fileInput.getAttribute('accept')||'';
 ok(acc.includes('.pdf')&&acc.includes('application/pdf')&&acc.includes('.png'),'accept pins PDF/JPG/PNG');
 ok(fileInput.getAttribute('aria-label')==='مستند مصدر التوجيه','accessible name pinned');
 ok(dropZone.querySelector('.required-mark'),'required mark stays on the label line');
 ok(!dialog.querySelector('.doc-ref-field'),'text/link field fully replaced');
 ok(![...dialog.querySelectorAll('button')].some(b=>b.textContent.includes('ربط')),'library link button removed');
 ok(!dialog.querySelector('input[placeholder*="اكتب مرجعاً"]'),'no free-text reference input');
 ok(dialog.textContent.includes('اختر ملف المستند المصدر (PDF/JPG/PNG، حد أقصى 10 ميجابايت)'),'drop zone label pinned');
 ok(dialog.textContent.includes('أو اسحب الملف وأفلته هنا'),'drag-and-drop hint pinned');

 // 3) Mandatory-attachment gate: no POST without a file
 const inputs=dialog.querySelectorAll('input');
 await act(async()=>{
  fireEvent.change(inputs[0],{target:{value:'AD-UPLOAD-01'}});
  fireEvent.change(inputs[1],{target:{value:'2026-06-01'}});
  fireEvent.change(inputs[3],{target:{value:'توجيه بمستند مرفوع عبر العقد'}});
 });
 await act(async()=>{fireEvent.change(dialog.querySelector('textarea'),{target:{value:'فحص وفق المستند المصدر المرفق'}})});
 const submitBtn=[...dialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary');
 ok(submitBtn,'primary save button inside the modal footer');
 const prePosts=posts.filter(p=>p.method==='POST').length;
 await act(async()=>{fireEvent.click(submitBtn)});
 ok(posts.filter(p=>p.method==='POST').length===prePosts,'no POST without an attached source document');
 ok(win.document.body.textContent.includes('أرفق ملف المستند المصدر'),'mandatory-attachment gate message shown');

 // 4) Client-side validation: type then size
 await act(async()=>{Object.defineProperty(fileInput,'files',{value:[new File(['hello'],'note.txt',{type:'text/plain'})],configurable:true});fireEvent.change(fileInput)});
 ok(win.document.body.textContent.includes('نوع الملف غير مسموح'),'non-PDF/JPG/PNG rejected client-side');
 await act(async()=>{Object.defineProperty(fileInput,'files',{value:[new File([new Uint8Array(10485761)],'big.pdf',{type:'application/pdf'})],configurable:true});fireEvent.change(fileInput)});
 ok(win.document.body.textContent.includes('حجم الملف يتجاوز 10 ميجابايت'),'oversized file rejected client-side');

 // 5) Drag and drop attaches the file
 const pdfFile=new File(['%PDF-1.4 synthetic directive source'],'ad-source.pdf',{type:'application/pdf'});
 await act(async()=>{fireEvent.drop(dropZone,{dataTransfer:{files:[pdfFile]}})});
 ok(dialog.textContent.includes('الملف المختار: ad-source.pdf'),'drag-and-drop shows the chosen file name');

 // 6) Save posts multipart FormData: payload JSON carries the directive fields, file rides along
 await act(async()=>{fireEvent.click(submitBtn)});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST').length===prePosts)throw Error('multipart save not captured yet')});
 const mBody=posts.filter(p=>p.method==='POST').at(-1);
 ok(mBody.body&&typeof mBody.body.get==='function','save posts multipart FormData');
 ok(mBody.contentType===null,'no forced JSON content-type on the multipart save');
 const mPayload=JSON.parse(mBody.body.get('payload'));
 ok(mPayload.data.directiveNumber==='AD-UPLOAD-01','directive number carried in the multipart payload');
 ok(mPayload.data.sourceReference==='ad-source.pdf','request reference becomes the file name');
 ok(mPayload.state==='active','state carried');
 ok(mBody.body.get('file')&&mBody.body.get('file').name==='ad-source.pdf','source document attached to the multipart body');
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('modal still open')},'modal closes after multipart save');

 // 7) Edit mode with a stored file: current attachment shown, JSON save without replacement keeps the link
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تعديل التوجيه SYN-AD-DOC'))});
 const editDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 ok(editDialog.textContent.includes('اختر ملفًا جديدًا لاستبدال المستند الحالي (اختياري عند التعديل)'),'edit label offers optional replacement');
 const info=editDialog.querySelector('.doc-ref-linked-info');
 ok(info&&info.textContent.includes('ad-source.pdf'),'current attachment shown in edit mode');
 ok(info.querySelector('a')&&info.querySelector('a').getAttribute('href')==='/api/documents?version=ver-ad-1','attachment info links the stored version');
 ok(editDialog.textContent.includes('2 كيلوبايت'),'attachment size shown');
 const editPostsBefore=posts.filter(p=>p.method==='POST').length;
 await act(async()=>{fireEvent.click([...editDialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST').length===editPostsBefore)throw Error('json edit save not captured yet')});
 const editBody=posts.filter(p=>p.method==='POST').at(-1);
 ok(editBody.contentType==='application/json','edit without replacement file keeps the JSON contract');
 ok(editBody.body.data.fileVersionId==='ver-ad-1'&&editBody.body.data.file.name==='ad-source.pdf','stored file link preserved through the JSON edit');
 ok(editBody.body.data.sourceReference==='ad-source.pdf','stored reference preserved');
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('edit modal still open')},'edit modal closes after save');

 // 8) Edit mode for a legacy text-only directive: no attachment info, reference kept as-is
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تعديل التوجيه AD-2026-01'))});
 const legacyDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 ok(!legacyDialog.querySelector('.doc-ref-linked-info'),'legacy directive shows no attachment info');
 const legacyPostsBefore=posts.filter(p=>p.method==='POST').length;
 await act(async()=>{fireEvent.click([...legacyDialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST').length===legacyPostsBefore)throw Error('legacy edit save not captured yet')});
 const legacyBody=posts.filter(p=>p.method==='POST').at(-1);
 ok(legacyBody.body.data.sourceReference==='EASA AD 2026-0100','legacy reference kept through the edit');
 ok(!legacyBody.body.data.fileVersionId,'legacy edit introduces no file link');
 await act(async()=>{fireEvent.click([...legacyDialog.querySelectorAll('.modalfoot button')].find(b=>b.textContent==='إلغاء'))});
 ok(queryByRole(win.document,'dialog')===null,'cancel closes the legacy edit modal');

 // 9) Scope isolation: the compliance modal keeps its own text/link field
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تفاصيل الامتثال SYN-AD-DOC للطائرة JY-TEST'))});
 const compDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 ok(compDialog.querySelector('.doc-ref-field'),'compliance modal keeps the shared text/link field');
 ok(compDialog.textContent.includes('مرجع الامتثال'),'compliance reference label intact');
 ok([...compDialog.querySelectorAll('button')].some(b=>b.textContent.includes('ربط')),'compliance library link button intact');
 await act(async()=>{fireEvent.keyDown(win.window,{key:'Escape'})});
 ok(queryByRole(win.document,'dialog')===null,'escape closes the compliance dialog');

 console.log(`Airworthiness directive modal contract checks passed (owner-locked 0.55.0): ${checks} checks — matrix attachment link with legacy fallback, certificate-style upload drop zone with no text/link field, client-side type/size rejection and mandatory-attachment gate, drag-and-drop attach, multipart save payload (payload+file) with the file-name reference, JSON edit preserving the stored file link, legacy text-only edit unchanged, and the compliance modal's own text/link field untouched.`);
}finally{
 await act(async()=>root.unmount());
 win.close();
}
