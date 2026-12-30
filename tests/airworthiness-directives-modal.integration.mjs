// Airworthiness directive modal contract (0.57.0) — owner-locked form.
// Change-detector: since 0.55.0 (owner-approved FULL replacement in the 0.54.0
// pattern) the «مرجع المصدر» field of the mandatory-directive form is a
// certificate-style UPLOAD drop zone (PDF/JPG/PNG, 10MB) with no text/link
// field; the request reference becomes the file name; the save posts multipart
// FormData when a document is attached and keeps the legacy JSON contract when
// editing without a replacement file; the matrix row links the stored source
// document; and the compliance modal keeps its own text/link field untouched.
// 0.56.0 (owner-approved «الأصالة الكاملة»): the repetitive directive gains
// counter-based recurrence dimensions (flight hours / cycles, same pattern as
// the maintenance-planning engine): two new optional interval fields enabled
// only when «توجيه تكراري» is checked, an at-least-one-dimension gate, and
// per-tail compliance readings (hours/cycles) in the compliance modal with a
// mandatory star only for directives whose basis includes that dimension.
// 0.57.0 (owner-approved «عاملها كما تعاملها البرامج العالمية المعتمدة»):
// «الجهة المصدرة» becomes a MANDATORY select fed by the settings-managed
// authorities list (الإعدادات ← الجهات المصدرة للتوجيهات، live sync on modal
// open, legacy values preserved as an out-of-list option), and «الطرازات
// المنطبقة» becomes a multi-select chip list read from the active fleet with
// an explicit «كل الأسطول» option on top (empty applicableModels array keeps
// the whole-fleet semantics; legacy stored models stay visible even when no
// longer in the fleet). Any structural edit to this form intentionally fails
// here until the owner re-approves it. DOM simulation with production
// components; no browser pixels are involved.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {default as AirworthinessDirectives} from './app/components/AirworthinessDirectives';
   export {counterDueLabel} from './lib/fleet-compliance';`,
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

const {AirworthinessDirectives,counterDueLabel}=await import('../.sites-runtime/ad-directive-modal-test.mjs');
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','DragEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

// Owner lock: the source carries the 0.57.0 lock comment pinning this contract.
const src=readFileSync(new URL('../app/components/AirworthinessDirectives.tsx',import.meta.url),'utf8');
assert(src.includes('قفل المالك 0.57.0'),'owner lock comment present in the directive form source');
assert(src.includes('tests/airworthiness-directives-modal.integration.mjs'),'lock comment pins this contract file');
assert(src.includes('0.69.x'),'lock comment records the owner-approved 0.69.x model master-data change');

const dirWithFile={
 id:'ad-2',kind:'ad_directive',code:'SYN-AD-DOC',state:'active',etag:'etag-2',
 data:{directiveNumber:'SYN-AD-DOC',directiveType:'ad',issueDate:'2026-03-01',subject:'توجيه بمستند مصدر مرفوع',applicableModels:['A320'],complianceMethod:'فحص وفق المستند المصدر المرفق',sourceReference:'ad-source.pdf',fileVersionId:'ver-ad-1',file:{name:'ad-source.pdf',size:2048,type:'application/pdf',digest:'digest-ad'},authority:'SYNTHETIC AUTHORITY X'}
};
const legacyDirective={
 id:'ad-1',kind:'ad_directive',code:'AD-2026-01',state:'active',etag:'etag-1',
 data:{directiveNumber:'AD-2026-01',directiveType:'ad',issueDate:'2026-01-15',subject:'فحص هيكل الجناح الرئيسي',applicableModels:[],complianceMethod:'فحص غير إتلافي كل 500 ساعة',sourceReference:'EASA AD 2026-0100',applicabilityUnverified:true}
};
const aircraft={id:'plane-1',data:{name:'JY-TEST',model:'A320',msn:'1500',hours:900,cycles:400}};
// 0.60.0 — directive whose published MSN window excludes the fleet tail above (2000–3000 vs 1500)
const msnDirective={
 id:'ad-4',kind:'ad_directive',code:'SYN-AD-MSN',state:'active',etag:'etag-4',
 data:{directiveNumber:'SYN-AD-MSN',directiveType:'ad',issueDate:'2026-02-01',subject:'توجيه بمجال MSN لا يشمل الطائرة التجريبية',applicableModels:[],msnFrom:2000,msnTo:3000,complianceMethod:'فحص وفق مجال الهياكل المنشور',sourceReference:'FAA AD 2026-0900',authority:'FAA'}
};
// 0.56.0 — hours-based repetitive directive with a stored compliant reading:
// target = 700 + 500 = 1200 FH vs the aircraft's 900 → left 300 > 100 → ok.
const hourlyDirective={
 id:'ad-3',kind:'ad_directive',code:'SYN-AD-HRS',state:'active',etag:'etag-3',
 data:{directiveNumber:'SYN-AD-HRS',directiveType:'ad',issueDate:'2026-04-01',subject:'توجيه تكراري بالساعات',applicableModels:[],complianceMethod:'فحص كل 500 ساعة طيران',sourceReference:'FAA AD 2026-0400',recurring:true,recurringIntervalHours:500,authority:'FAA'}
};
const adMatrix=[dirWithFile,legacyDirective].map(d=>({directive:d,aircraft:[{aircraft,compliance:null}]}));
adMatrix.push({directive:hourlyDirective,aircraft:[{aircraft,compliance:{status:'compliant',complianceDate:'2026-10-01',complianceReference:'WO-HRS-1',complianceHours:'700',complianceCycles:'300'},forecast:null}]});
adMatrix.push({directive:msnDirective,aircraft:[{aircraft,compliance:null}]});
const payload={
 matrix:adMatrix,
 states:[{id:'active',label:'ساري'},{id:'superseded',label:'مُستبدل بإصدار أحدث'},{id:'cancelled',label:'ملغى من الجهة المصدرة'}],
 types:[{id:'ad',label:'توجيه إلزامي'},{id:'sb_mandatory',label:'نشرة خدمة إلزامية'}],
 directives:[dirWithFile,legacyDirective,hourlyDirective,msnDirective],
 archived:[],
 aircraft:[{id:aircraft.id,name:'JY-TEST',model:'A320',msn:'1500'}]
};
const authorities=[
 {id:'auth-faa',data:{name:'FAA'},etag:'etag-a1'},
 {id:'auth-easa',data:{name:'EASA'},etag:'etag-a2'},
 {id:'auth-gaca',data:{name:'GACA (السعودية)'},etag:'etag-a3'}
];
const posts=[];
globalThis.fetch=async(url,init={})=>{
 const u=new URL(String(url),'https://test.local');
 const headers=init.headers instanceof Headers?init.headers:new Headers(init.headers||{});
 posts.push({path:u.pathname,method:init.method||'GET',body:init.body&&typeof init.body.get==='function'?init.body:(init.body?JSON.parse(String(init.body)):null),contentType:headers.get('content-type')});
 if(init.method==='POST'&&u.pathname==='/api/airworthiness-directives')return Response.json({ok:true,id:'ad-new'});
 if(u.pathname==='/api/directive-authorities')return Response.json({authorities});
 if(u.pathname==='/api/aircraft-references')return Response.json({items:[
  {id:'var-320',effectiveActive:true,data:{type:'variant',name:'A320',parentId:'fam-a320'}},
  {id:'var-321neo',effectiveActive:true,data:{type:'variant',name:'A321neo',parentId:'fam-a321'}},
  {id:'var-a318',effectiveActive:false,data:{type:'variant',name:'A318',parentId:'fam-a318'}}
 ]});
 if(u.pathname==='/api/airworthiness-directives/compliance'&&init.method!=='POST')return Response.json(payload);
 if(u.pathname==='/api/ad-feed-providers'&&init.method!=='POST')return Response.json({ok:true,id:'providers-1',providers:[
  {id:'prov-json',name:'EASA AD feed',authority:'EASA',url:'https://authority.example/easa.json',enabled:true,intervalHours:24,format:'json',state:{at:'2026-12-20T08:00:00Z',status:'ok',total:2,imported:1,skipped:1,failed:0}},
  {id:'prov-csv',name:'FAA CSV feed',authority:'FAA',url:'https://authority.example/faa.csv',enabled:true,intervalHours:12,format:'csv',state:null},
  {id:'prov-off',name:'Disabled feed',authority:'',url:'https://authority.example/off.json',enabled:false,intervalHours:24,format:'json',state:null}
 ]});
 if(u.pathname==='/api/airworthiness-directives/publications'){
  const body=JSON.parse(String(init.body||'{}'));
  if(body.action==='preview')return Response.json({ok:true,publication:{},directive:{directiveNumber:'AD-NEW'},match:{counts:{total:1,applicable:1,notApplicable:0,unverified:0},applicable:[{id:'plane-1',name:'JY-TEST',model:'A320',msn:'1500',applicable:true,unverified:false,reason:''}],notApplicable:[],unverified:[]},duplicate:null});
  if(body.action==='import')return Response.json({ok:true,id:'ad-imported'});
  if(body.action==='pull-preview'){const nums=[...Array.from({length:50},(_,i)=>i+2),1];const items=[...nums.map((n,i)=>({ok:true,index:i,directiveNumber:'AD-FEED-'+n,directive:{directiveNumber:'AD-FEED-'+n},publication:{authority:'EASA',revision:'R2'},match:{counts:{total:1,applicable:1,notApplicable:0,unverified:0}},duplicate:null})),{ok:false,index:51,error:'منشور غير صالح'}];return Response.json({ok:true,items,counts:{total:52,valid:51,invalid:1,duplicates:0,new:51}});}
  if(body.action==='fetch-publication')return Response.json({ok:true,payload:{authority:'FAA',directiveNumber:'AD-FETCH-1'},publication:{},directive:{directiveNumber:'AD-FETCH-1'},match:{counts:{total:1,applicable:1,notApplicable:0,unverified:0},applicable:[{id:'plane-1',name:'JY-TEST',model:'A320',msn:'1500',applicable:true,unverified:false,reason:''}],notApplicable:[],unverified:[]},duplicate:null});
  if(body.action==='pull-import')return Response.json({ok:true,imported:[{id:'ad-feed',directiveNumber:'AD-FEED-1'}],skipped:[],failed:[]});
  if(body.action==='csv-preview')return Response.json({ok:true,items:[{ok:true,row:2,directiveNumber:'AD-CSV-1',match:{counts:{applicable:1,notApplicable:0,unverified:0}}},{ok:false,row:3,error:'صف غير صالح'}],counts:{total:2,valid:1,invalid:1,duplicates:0,new:1}});
  if(body.action==='csv-import')return Response.json({ok:true,imported:[{id:'ad-csv',directiveNumber:'AD-CSV-1'}],skipped:[],failed:[]});
  if(body.action==='manual-import')return Response.json({ok:true,imported:[{id:'ad-pdf',directiveNumber:'2026-0133'}],skipped:[],failed:[]});
 }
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
 const showMatrixBtn=[...win.document.querySelectorAll('button')].find(b=>(b.textContent||'').includes('عرض المصفوفة'));
 if(showMatrixBtn) fireEvent.click(showMatrixBtn);
 await waitFor(()=>win.document.body.textContent.includes('SYN-AD-DOC'),'matrix loads');

 // 1) Matrix: attachment link only on the directive carrying a source file
 const attachLink=[...win.document.querySelectorAll('td a')].find(a=>a.getAttribute('href')==='/api/documents?version=ver-ad-1');
 ok(attachLink&&attachLink.getAttribute('aria-label')==='المستند المصدر المرفق للتوجيه SYN-AD-DOC','matrix links the stored source document');
 ok(![...win.document.querySelectorAll('td a')].some(a=>(a.getAttribute('aria-label')||'').includes('AD-2026-01')),'legacy text-only directive row shows no attachment link');

 // 1b) 0.60.0 — MSN effectivity verdicts and the 30/60/90-day horizon on the screen
 const outOfScopeBadge=[...win.document.querySelectorAll('span')].find(s=>s.getAttribute('aria-label')==='خارج النطاق: SYN-AD-MSN للطائرة JY-TEST');
 ok(outOfScopeBadge,'tail outside the published MSN window is marked خارج النطاق');
 ok(outOfScopeBadge.getAttribute('title')==='MSN 1500 خارج مجال 2000–3000','out-of-scope badge states the MSN reason');
 ok(![...win.document.querySelectorAll('select')].some(s=>(s.getAttribute('aria-label')||'').includes('SYN-AD-MSN')),'no compliance select on an out-of-scope tail');
 ok(win.document.body.textContent.includes('خارج النطاق'),'summary strip counts out-of-scope cells');
 // Imported complex applicability: stored flag shows in the matrix and asks for manual scope review.
 const unverifiedScopeBadge=[...win.document.querySelectorAll('span')].find(s=>s.getAttribute('aria-label')==='نطاق غير مُتحقق: AD-2026-01 للطائرة JY-TEST');
 ok(unverifiedScopeBadge,'unverified directive scope is marked per aircraft instead of whole-fleet applicable');
 ok(win.document.body.textContent.includes('تطبق على: نطاق غير مُتحقق — راجع يدويًا'),'matrix row shows the unverified scope label');
 ok(win.document.body.textContent.includes('نطاق غير مُتحقق'),'matrix row shows the unverified scope badge');
 const horizonStrip=win.document.querySelector('.ad-horizon');
 ok(horizonStrip&&horizonStrip.getAttribute('aria-label')==='أفق الاستحقاق القادم','30/60/90 horizon strip present');
 ok(horizonStrip.textContent.includes('خلال 30 يوماً')&&horizonStrip.textContent.includes('خلال 60 يوماً')&&horizonStrip.textContent.includes('خلال 90 يوماً'),'horizon windows labelled');

 // 1c) 0.60.0 — scope focus filter isolates out-of-scope work
 const scopeFilter=getByLabelText(win.document,'تصفية الانطباق');
 ok(scopeFilter,'scope filter present');
 const bodyRows=()=>[...win.document.querySelectorAll('tbody tr')].map(tr=>tr.textContent||'');
 await act(async()=>{fireEvent.change(scopeFilter,{target:{value:'out'}})});
 const outRows=bodyRows();
 ok(outRows.length===1&&outRows[0].includes('SYN-AD-MSN'),'out-of-scope focus shows only the excluded directive');
 ok(!outRows.some(t=>t.includes('SYN-AD-DOC')),'in-scope directives are hidden by the out-of-scope focus');
 await act(async()=>{fireEvent.change(scopeFilter,{target:{value:'all'}})});
 ok(bodyRows().some(t=>t.includes('SYN-AD-DOC')),'returning to all effectivity restores the matrix');
 // The edit modal shows the stored unverified state so a reviewer can clear it after review.
 const editUnverified=[...win.document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='تعديل التوجيه AD-2026-01');
 ok(editUnverified,'edit button for the unverified-scope directive is present');
 await act(async()=>{fireEvent.click(editUnverified)});
 const scopeDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 const scopeCheckbox=[...scopeDialog.querySelectorAll('label')].find(l=>l.textContent.includes('نطاق الانطباق غير مُتحقق — يتطلب مراجعة يدوية'))?.querySelector('input[type=checkbox]');
 ok(scopeCheckbox&&scopeCheckbox.checked,'edit modal shows the persisted unverified applicability state');
 const closeScopeDialog=[...scopeDialog.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='إغلاق');
 await act(async()=>{fireEvent.click(closeScopeDialog)});
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('scope dialog still open')},'scope dialog closes');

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

 // 2b) 0.57.0 — authority select fed by the settings-managed list (mandatory)
 const authoritySelect=getByLabelText(dialog,'الجهة المصدرة');
 ok(authoritySelect&&authoritySelect.tagName==='SELECT','issuing authority is a select (no free-text input)');
 ok(!dialog.querySelector('input[maxlength="150"]'),'free-text authority input is gone');
 await waitFor(()=>[...authoritySelect.querySelectorAll('option')].some(o=>o.value==='GACA (السعودية)'),'settings authorities arrive');
 const authValues=[...authoritySelect.querySelectorAll('option')].map(o=>o.value);
 ok(authValues.includes('FAA')&&authValues.includes('EASA')&&authValues.includes('GACA (السعودية)'),'settings-managed authorities listed');
 ok(authoritySelect.value==='','no default authority — conscious choice required');
 ok(authoritySelect.required||authoritySelect.getAttribute('required')!==null,'native mandatory gate on the authority select (international MRO practice)');
 ok(dialog.textContent.includes('تُدار من الإعدادات ← الجهات المصدرة للتوجيهات'),'settings hint pinned');

 // 2c) 0.57.0 — fleet model chips with the explicit «كل الأسطول» option on top
 const chipsGroup=dialog.querySelector('[role=group][aria-label="الطرازات المنطبقة"]');
 ok(chipsGroup,'model chips group present');
 const wholeFleetChip=getByLabelText(chipsGroup,'كل الأسطول');
 ok(wholeFleetChip&&wholeFleetChip.checked,'«كل الأسطول» chip present and default-checked');
 const modelChip=getByLabelText(chipsGroup,'الطراز A320');
 ok(modelChip&&modelChip.disabled,'fleet model chips disabled while «كل الأسطول» is checked');
 ok(dialog.textContent.includes('اختر «كل الأسطول» أو حدد الطرازات'),'fleet chips hint pinned');
 ok(!dialog.querySelector('input[placeholder="A320, A321"]'),'free-text comma models input is gone');
 // 0.69.x — 0.69.x model master data: catalog variants join the fleet models, and a
 // catalog chip carries the identity reference used for exact effectivity.
 await waitFor(()=>[...chipsGroup.querySelectorAll('label')].some(l=>l.textContent.includes('A321neo')),'catalog variants arrive in the chip list');
 ok(!chipsGroup.textContent.includes('A318'),'inactive catalog variants are not offered');
 const catalogChipLabel=getByLabelText(chipsGroup,'الطراز A320').closest('label');
 ok((catalogChipLabel.getAttribute('title')||'').includes('مرجع كتالوج الطراز'),'catalog chip is marked with its master-data reference');
 ok(dialog.textContent.includes('الطرازات من الكتالوج المُدار تُطابق بهوية الطراز'),'catalog matching hint pinned');

 // 2d) 0.60.0 — MSN window fields + live effectivity review before saving
 const msnFromInput=getByLabelText(dialog,/مجال MSN — من/);
 const msnToInput=getByLabelText(dialog,/مجال MSN — إلى/);
 ok(msnFromInput&&msnFromInput.type==='number','MSN from field present (numeric)');
 ok(msnToInput&&msnToInput.type==='number','MSN to field present (numeric)');
 ok(msnFromInput.value===''&&msnToInput.value==='','MSN window starts empty (whole serial range)');
 const preview=dialog.querySelector('.ad-effectivity-preview');
 ok(preview&&preview.getAttribute('role')==='status','effectivity review block is a live status region');
 ok(preview.textContent.includes('مراجعة الانطباق: 1 من 1 طائرة داخل النطاق'),'effectivity review counts the in-scope tails');
 ok(dialog.textContent.includes('يُكتب الحدّان معاً أو يُتركان فارغين'),'MSN pair hint pinned');

 // 2e) 0.60.0 — early duplicate-number warning (the server still rejects with 409)
 const numberInput=getByLabelText(dialog,/رقم التوجيه/);
 await act(async()=>{fireEvent.change(numberInput,{target:{value:'SYN-AD-DOC'}})});
 const duplicateWarning=dialog.querySelector('.ad-duplicate-warning');
 ok(duplicateWarning&&duplicateWarning.textContent.includes('رقم التوجيه مسجل بالفعل'),'duplicate number warns before save');
 ok(duplicateWarning.textContent.includes('نسخ كإصدار جديد'),'warning points to the revision-copy path');
 await act(async()=>{fireEvent.change(numberInput,{target:{value:''}})});
 ok(!dialog.querySelector('.ad-duplicate-warning'),'warning clears when the number changes');

 // 3) Mandatory-attachment gate: no POST without a file (the authority select is filled first
 // because the native required gate on the empty select blocks submit at the HTML level —
 // exactly like a real browser; the native gate itself is asserted in section 2b and the
 // server-side 400 in selfhost/http.test.mjs).
 const inputs=dialog.querySelectorAll('input');
 await act(async()=>{
  fireEvent.change(inputs[0],{target:{value:'AD-UPLOAD-01'}});
  fireEvent.change(inputs[1],{target:{value:'2026-06-01'}});
  fireEvent.change(inputs[3],{target:{value:'توجيه بمستند مرفوع عبر العقد'}});
  fireEvent.change(authoritySelect,{target:{value:'FAA'}});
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

 // 5b) 0.57.0 — whole-fleet gate: uncheck «كل الأسطول» with no model chip selected
 await act(async()=>{fireEvent.click(wholeFleetChip)});
 ok(!wholeFleetChip.checked&&!modelChip.disabled,'model chips enabled after unchecking «كل الأسطول»');
 await act(async()=>{fireEvent.click(submitBtn)});
 ok(posts.filter(p=>p.method==='POST').length===prePosts,'no POST without any model selection');
 ok(win.document.body.textContent.includes('اختر «كل الأسطول» أو طرازاً واحداً على الأقل'),'whole-fleet gate message shown');

 // 5c) 0.57.0 — select a fleet model chip and save
 await act(async()=>{fireEvent.click(modelChip)});
 ok(modelChip.checked,'fleet model chip selectable');

 // 5d) 0.60.0 — MSN window: live verdict, single-bound gate, then a complete window
 await act(async()=>{
  fireEvent.change(msnFromInput,{target:{value:'2000'}});
  fireEvent.change(msnToInput,{target:{value:'3000'}});
 });
 ok(preview.textContent.includes('مراجعة الانطباق: 0 من 1 طائرة داخل النطاق'),'review shows the tail falls outside the chosen window');
 ok(preview.textContent.includes('MSN 1500 خارج مجال 2000–3000'),'review names the tail and the reason');
 ok(preview.textContent.includes('لا طائرة في الأسطول الحالي داخل هذا النطاق'),'empty-scope warning shown before saving');
 await act(async()=>{fireEvent.change(msnToInput,{target:{value:''}})});
 await act(async()=>{fireEvent.click(submitBtn)});
 ok(posts.filter(p=>p.method==='POST').length===prePosts,'no POST with only one MSN bound');
 ok(win.document.body.textContent.includes('مجال MSN يحتاج الحدّين معاً'),'MSN pair gate message shown');
 await act(async()=>{fireEvent.change(msnToInput,{target:{value:'3000'}})});

 // 6) Save posts multipart FormData: payload JSON carries the directive fields, file rides along
 await act(async()=>{fireEvent.click(submitBtn)});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST').length===prePosts)throw Error('multipart save not captured yet')});
 const mBody=posts.filter(p=>p.method==='POST').at(-1);
 ok(mBody.body&&typeof mBody.body.get==='function','save posts multipart FormData');
 ok(mBody.contentType===null,'no forced JSON content-type on the multipart save');
 const mPayload=JSON.parse(mBody.body.get('payload'));
 ok(mPayload.data.directiveNumber==='AD-UPLOAD-01','directive number carried in the multipart payload');
 ok(mPayload.data.authority==='FAA','selected settings authority carried in the payload');
 ok(mPayload.data.sourceReference==='ad-source.pdf','request reference becomes the file name');
 ok(mPayload.state==='active','state carried');
 ok(JSON.stringify(mPayload.data.applicableModels)===JSON.stringify(['A320']),'selected fleet model carried (explicit multi-select)');
 ok(JSON.stringify(mPayload.data.applicableModelRefs)===JSON.stringify([{id:'var-320',name:'A320'}]),'selected catalog model carries its variant reference');
 ok(mPayload.data.msnFrom===2000&&mPayload.data.msnTo===3000,'MSN window carried numerically in the payload');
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
 // 0.57.0 — a stored authority outside the settings list stays selectable (legacy preserved)
 const editAuth=getByLabelText(editDialog,'الجهة المصدرة');
 ok(editAuth.value==='SYNTHETIC AUTHORITY X','stored out-of-list authority preloaded');
 ok([...editAuth.querySelectorAll('option')].some(o=>o.value==='SYNTHETIC AUTHORITY X'&&o.textContent.includes('خارج القائمة')),'out-of-list authority offered as a preserved option');
 const editWhole=getByLabelText(editDialog.querySelector('[role=group][aria-label="الطرازات المنطبقة"]'),'كل الأسطول');
 const editModelChip=getByLabelText(editDialog.querySelector('[role=group][aria-label="الطرازات المنطبقة"]'),'الطراز A320');
 ok(!editWhole.checked&&editModelChip.checked,'edit preselects the stored model chips');
 const editPostsBefore=posts.filter(p=>p.method==='POST').length;
 await act(async()=>{fireEvent.click([...editDialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST').length===editPostsBefore)throw Error('json edit save not captured yet')});
 const editBody=posts.filter(p=>p.method==='POST').at(-1);
 ok(editBody.contentType==='application/json','edit without replacement file keeps the JSON contract');
 ok(editBody.body.data.fileVersionId==='ver-ad-1'&&editBody.body.data.file.name==='ad-source.pdf','stored file link preserved through the JSON edit');
 ok(editBody.body.data.sourceReference==='ad-source.pdf','stored reference preserved');
 ok(editBody.body.data.authority==='SYNTHETIC AUTHORITY X','stored out-of-list authority preserved through the edit');
 ok(JSON.stringify(editBody.body.data.applicableModels)===JSON.stringify(['A320']),'stored models preserved through the edit');
 ok(!('applicableModelRefs' in editBody.body.data),'an edit that does not re-pick the model keeps the canonical record shape (no invented references)');
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('edit modal still open')},'edit modal closes after save');

 // 8) Edit mode for a legacy text-only directive: no attachment info, authority picked from the settings list
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تعديل التوجيه AD-2026-01'))});
 const legacyDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 ok(!legacyDialog.querySelector('.doc-ref-linked-info'),'legacy directive shows no attachment info');
 const legacyAuth=getByLabelText(legacyDialog,'الجهة المصدرة');
 ok(legacyAuth.value==='','legacy directive without an authority starts unselected');
 await act(async()=>{fireEvent.change(legacyAuth,{target:{value:'GACA (السعودية)'}})});
 const legacyPostsBefore=posts.filter(p=>p.method==='POST').length;
 await act(async()=>{fireEvent.click([...legacyDialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST').length===legacyPostsBefore)throw Error('legacy edit save not captured yet')});
 const legacyBody=posts.filter(p=>p.method==='POST').at(-1);
 ok(legacyBody.body.data.sourceReference==='EASA AD 2026-0100','legacy reference kept through the edit');
 ok(legacyBody.body.data.authority==='GACA (السعودية)','legacy directive gains the selected settings authority');
 ok(!legacyBody.body.data.fileVersionId,'legacy edit introduces no file link');
 await act(async()=>{fireEvent.click([...legacyDialog.querySelectorAll('.modalfoot button')].find(b=>b.textContent==='إلغاء'))});
 ok(queryByRole(win.document,'dialog')===null,'cancel closes the legacy edit modal');

 // 9) Scope isolation: the compliance modal keeps its own text/link field
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تفاصيل الامتثال SYN-AD-DOC للطائرة JY-TEST'))});
 const compDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 ok(compDialog.querySelector('.checksrow'),'compliance modal keeps its own evidence selector');
 ok(compDialog.textContent.includes('مرجع الامتثال'),'compliance reference label intact');
 // applicability justification gate: not-applicable without reason is blocked client-side
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تفاصيل الامتثال SYN-AD-DOC للطائرة JY-TEST'))});
 const appDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 const appSelect=getByLabelText(appDialog,/قرار الانطباق/);
 await act(async()=>{fireEvent.change(appSelect,{target:{value:'not_applicable'}})});
 await act(async()=>{fireEvent.click(getByRole(appDialog,'button',{name:'حفظ حالة الامتثال'}))});
 ok(appDialog.textContent.includes('مبرر عدم الانطباق مطلوب عند اختيار «غير منطبق»'),'not-applicable without justification is blocked');
 await act(async()=>{fireEvent.keyDown(win.window,{key:'Escape'})});
 ok(![...compDialog.querySelectorAll('label')].some(l=>l.textContent.includes('ساعات الطائرة عند الامتثال')&&l.querySelector('.required-mark')),'no mandatory star on readings for non-hourly directives');
 await act(async()=>{fireEvent.keyDown(win.window,{key:'Escape'})});
 ok(queryByRole(win.document,'dialog')===null,'escape closes the compliance dialog');

 // 10) 0.56.0 — recurring dimensions in the directive form (hours/cycles intervals)
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة توجيه'}))});
 const addDialog2=await waitFor(()=>getByRole(win.document,'dialog'));
 const hoursInput=getByLabelText(addDialog2,'فاصل الساعات (ساعة طيران)');
 const cyclesInput=getByLabelText(addDialog2,'فاصل الدورات');
 ok(hoursInput&&hoursInput.disabled,'hours interval disabled without the recurring flag');
 ok(cyclesInput&&cyclesInput.disabled,'cycles interval disabled without the recurring flag');
 ok(addDialog2.textContent.includes('التكراري يلزم بُعداً واحداً على الأقل'),'at-least-one-dimension hint pinned');
 const recurringCheckbox=getByLabelText(addDialog2,/توجيه تكراري/);
 await act(async()=>{fireEvent.click(recurringCheckbox)});
 ok(!hoursInput.disabled&&!cyclesInput.disabled,'counter intervals enabled when recurring');
 // Gate: recurring + all three dimensions empty → no POST, clear message
 // (the mandatory HTML fields are filled first so the submit actually reaches save()
 //  and the at-least-one-dimension gate — the intervals stay empty on purpose).
 await act(async()=>{
  fireEvent.change(getByLabelText(addDialog2,/رقم التوجيه/),{target:{value:'AD-RECUR-HRS'}});
  fireEvent.change(getByLabelText(addDialog2,/تاريخ الإصدار/),{target:{value:'2026-05-01'}});
  fireEvent.change(getByLabelText(addDialog2,/الموضوع \*/),{target:{value:'توجيه تكراري بالساعات عبر العقد'}});
  fireEvent.change(addDialog2.querySelector('textarea'),{target:{value:'فحص كل 500 ساعة طيران'}});
 });
 await act(async()=>{fireEvent.change(getByLabelText(addDialog2,'الجهة المصدرة'),{target:{value:'FAA'}})});
 const pdfFile2=new File(['%PDF-1.4 recurring synthetic'],'ad-recurring.pdf',{type:'application/pdf'});
 await act(async()=>{fireEvent.drop(addDialog2.querySelector('.cert-file-upload'),{dataTransfer:{files:[pdfFile2]}})});
 ok(addDialog2.textContent.includes('الملف المختار: ad-recurring.pdf'),'recurring test file attached');
 const gateBefore=posts.filter(p=>p.method==='POST').length;
 await act(async()=>{fireEvent.click([...addDialog2.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 ok(posts.filter(p=>p.method==='POST').length===gateBefore,'no POST for a recurring directive without any interval dimension');
 ok(win.document.body.textContent.includes('بُعد تكرار واحداً على الأقل'),'at-least-one-dimension gate message shown');
 // Fill the hours dimension → save → payload carries the counter intervals
 await act(async()=>{fireEvent.change(hoursInput,{target:{value:'500'}})});
 await act(async()=>{fireEvent.click([...addDialog2.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST').length===gateBefore)throw Error('recurring save not captured yet')},'recurring save captured');
 const rBody=posts.filter(p=>p.method==='POST').at(-1);
 ok(rBody.body&&typeof rBody.body.get==='function','recurring save posts multipart FormData');
 const rPayload=JSON.parse(rBody.body.get('payload'));
 ok(rPayload.data.recurring===true,'recurring flag carried');
 ok(rPayload.data.recurringIntervalHours===500,'hours interval carried');
 ok(rPayload.data.recurringIntervalDays===0&&rPayload.data.recurringIntervalCycles===0,'empty calendar/cycles intervals carried as 0');
 ok(rPayload.data.authority==='FAA','settings authority carried on the recurring save');
 ok(JSON.stringify(rPayload.data.applicableModels)==='[]','whole-fleet default carries an empty models array');
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('recurring modal still open')},'recurring modal closes after save');

 // 11) 0.56.0 — compliance modal readings: mandatory star only for hourly basis, counters hint, values carried
 ok(win.document.body.textContent.includes('عند 1200 ساعة'),'counter-based next-due shown in the matrix');
 ok(win.document.body.textContent.includes('تكراري 500س'),'recurring badge shows the hours dimension');
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تفاصيل الامتثال SYN-AD-HRS للطائرة JY-TEST'))});
 const hDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 const hInput=getByLabelText(hDialog,/ساعات الطائرة عند الامتثال/);
 const cInput=getByLabelText(hDialog,/دورات الطائرة عند الامتثال/);
 ok(hInput&&cInput,'compliance hours/cycles reading inputs present');
 const hLabel=[...hDialog.querySelectorAll('label')].find(l=>l.textContent.includes('ساعات الطائرة عند الامتثال'));
 const cLabel=[...hDialog.querySelectorAll('label')].find(l=>l.textContent.includes('دورات الطائرة عند الامتثال'));
 ok(hLabel.querySelector('.required-mark'),'mandatory star on the hours reading label for hourly directives');
 ok(!cLabel.querySelector('.required-mark'),'no star on cycles reading (directive recurs by hours only)');
 ok(hInput.value==='700','stored reading preloaded');
 ok(hDialog.textContent.includes('عدادات الطائرة الحالية'),'aircraft counters hint shown');
 ok(hDialog.textContent.includes('900 ساعة'),'current aircraft hours shown in the hint');
 await act(async()=>{fireEvent.change(hInput,{target:{value:'900'}})});
 const compPostsBefore=posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives/compliance').length;
 await act(async()=>{fireEvent.click([...hDialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives/compliance').length===compPostsBefore)throw Error('compliance save not captured yet')},'compliance save captured');
 const cBody=posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives/compliance').at(-1);
 ok(cBody.body.complianceHours==='900','updated hours reading carried');
 ok(cBody.body.complianceCycles==='300','stored cycles reading carried through');
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('compliance modal still open')},'compliance modal closes after save');

 // 12) 0.59.0 — supersession linking in the UI: read-only «عرض السلسلة» on the row, then
 // «نسخ كإصدار جديد» with the hybrid «يحل محل التوجيه» select (link by id or external number).
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'عرض سلسلة إصدارات التوجيه SYN-AD-HRS'))});
 const chainDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 ok(chainDialog.textContent.includes('سلسلة إصدارات SYN-AD-HRS'),'chain dialog names the directive series');
 ok(chainDialog.textContent.includes('1 إصدار مرتبط'),'chain dialog reports the linked revisions count');
 ok(chainDialog.textContent.includes('الحالي'),'chain dialog marks the selected revision as current');
 ok(!chainDialog.querySelector('input,select,textarea'),'chain dialog is read-only');
 await act(async()=>{fireEvent.click([...chainDialog.querySelectorAll('button')].find(b=>b.textContent==='إغلاق'))});
 ok(queryByRole(win.document,'dialog')===null,'chain dialog closes');
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'نسخ التوجيه SYN-AD-HRS كإصدار جديد'))});
 const copyDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 const copySelect=getByLabelText(copyDialog,'يحل محل التوجيه');
 const linkedOption=[...copySelect.querySelectorAll('option')].find(o=>o.value===copySelect.value);
 const priorId=copySelect.value;
 ok(!!priorId&&priorId!=='__ext__','copy preselects the prior directive for linking');
 ok(!!linkedOption&&linkedOption.textContent.includes('SYN-AD-HRS'),'the link is by record id of the copied directive, not by typed number');
 ok(getByLabelText(copyDialog,/الإصدار \(Revision\)/).value==='R1','copy bumps a missing revision to R1');
 ok(copyDialog.textContent.includes('يُحدّث حالتها إلى «مُستبدل»'),'auto-supersede hint pinned in the form');
 ok(getByLabelText(copyDialog,/يحل محل التوجيه/).value!==''&&!copyDialog.querySelector('input[placeholder="رقم التوجيه السابق (خارجي)"]'),'no external number input while linked by id');
 await act(async()=>{fireEvent.change(copySelect,{target:{value:'__ext__'}})});
 const externalInput=win.document.querySelector('input[placeholder="رقم التوجيه السابق (خارجي)"]');
 ok(externalInput,'external prior number input appears for out-of-system directives');
 await act(async()=>{fireEvent.change(copySelect,{target:{value:priorId}})});
 ok(!win.document.querySelector('input[placeholder="رقم التوجيه السابق (خارجي)"]'),'relinking by id hides the external input again');
 await act(async()=>{fireEvent.change(getByLabelText(copyDialog,'الجهة المصدرة'),{target:{value:'FAA'}})});
 await act(async()=>{fireEvent.drop(copyDialog.querySelector('.cert-file-upload'),{dataTransfer:{files:[new File(['%PDF-1.4 copy synthetic'],'ad-copy.pdf',{type:'application/pdf'})]}})});
 const copyPostsBefore=posts.filter(p=>p.method==='POST').length;
 await act(async()=>{fireEvent.click([...copyDialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary'))});
 await waitFor(()=>{if(posts.filter(p=>p.method==='POST').length===copyPostsBefore)throw Error('copy save not captured yet')},'copy save captured');
 const copyBody=posts.filter(p=>p.method==='POST').at(-1);
 const copyPayload=copyBody.body&&typeof copyBody.body.get==='function'?JSON.parse(copyBody.body.get('payload')):copyBody.body;
 ok(copyPayload.data.supersedesId===priorId,'copy payload links the prior directive by id');
 ok(copyPayload.data.supersedesNumber==='SYN-AD-HRS','copy payload carries the prior number for legacy readers');
 ok(copyPayload.data.revision==='R1','copy payload carries the bumped revision');
 ok(!copyPayload.id,'copy creates a new record (no id)');
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('copy modal still open')},'copy modal closes after save');

 // 0.70.x — the regulator CSV export and the AD publication import are back on the
 // screen: JSON preview + insert, and a controlled JSON feed pull with batch insert.
 ok(![...win.document.querySelectorAll('button')].some(b=>b.textContent.includes('تصدير CSV')),'CSV export button is removed from the screen');
 ok(![...win.document.querySelectorAll('button')].some(b=>b.textContent.trim()==='طباعة'),'Print button is removed from the screen');
 // Phase 3 simplification: extra filters stay collapsed and the toolbar has one import action.
 const moreFilters=win.document.querySelector('.ad-more-filters');
 ok(moreFilters&&!moreFilters.open,'extra filters are collapsed by default');
 ok(moreFilters.querySelector('summary').textContent.includes('مرشحات إضافية'),'extra filters summary is labelled');
 ok(![...win.document.querySelectorAll('button')].some(b=>b.textContent.includes('استيراد AD لجميع الطائرات')),'duplicate toolbar import button is removed');
 ok(win.document.querySelector('.ad-resultbar a.ad-export')?.getAttribute('href')==='/api/airworthiness-directives/compliance?format=csv','CSV export link moved to the result bar');
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'استيراد منشور AD'}))});
 const importDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 ok(importDialog.textContent.includes('استيراد منشور AD'),'import publication dialog opens');
 // Manual import (advanced): only AD/SP publication packages — CSV, Excel, PDF — with a file picker.
 ok(!importDialog.textContent.includes('رابط موجز المنشورات (JSON)')&&!importDialog.textContent.includes('رابط منشور AD (JSON)')&&!importDialog.textContent.includes('بيانات المنشور (JSON)'),'manual import menu hides the JSON options');
 const pkgCsv=getByLabelText(importDialog,'حزمة منشورات AD/SP (CSV)');
 const pkgXlsx=getByLabelText(importDialog,'حزمة منشورات AD/SP (Excel)');
 const pkgPdf=getByLabelText(importDialog,'حزمة منشورات AD/SP (PDF)');
 ok(pkgCsv&&pkgXlsx&&pkgPdf,'manual import offers CSV, Excel and PDF packages');
 const pkgFileInput=getByLabelText(importDialog,'ملف حزمة المنشورات');
 let pickerOpened=false;
 const originalClick=pkgFileInput.click.bind(pkgFileInput);
 pkgFileInput.click=()=>{pickerOpened=true};
 await act(async()=>{fireEvent.click([...importDialog.querySelectorAll('button')].find(b=>b.textContent==='إدراج CSV'))});
 ok(pickerOpened,'Import CSV opens the file picker');
 pkgFileInput.click=originalClick;
 const csvSample='authority,directiveNumber,directiveType,issueDate,subject,complianceMethod,sourceReference'+String.fromCharCode(10)+'EASA,AD-CSV-1,AD,2026-11-20,Subject,Method,REF';
 const csvFile=new win.File([csvSample],'pkg.csv',{type:'text/csv'});
 await act(async()=>{fireEvent.change(pkgFileInput,{target:{files:[csvFile]}})});
 await waitFor(()=>{if(!posts.some(p=>p.body?.action==='csv-preview'&&String(p.body?.csv||'').includes('AD-CSV-1')))throw Error('csv preview not posted')},'csv preview posted');
 await waitFor(()=>{if(!importDialog.textContent.includes('AD-CSV-1'))throw Error('csv preview not rendered')},'csv preview rendered');
 ok(importDialog.textContent.includes('غير صالح'),'invalid csv row is shown');
 ok(importDialog.textContent.includes('جديد'),'new csv row is shown');
 const confirmImport=[...importDialog.querySelectorAll('button')].find(b=>b.textContent==='تأكيد الاستيراد');
 ok(confirmImport&&!confirmImport.disabled,'confirm import is enabled after preview');
 await act(async()=>{fireEvent.click(confirmImport)});
 await waitFor(()=>{if(!posts.some(p=>p.body?.action==='csv-import'))throw Error('csv import not posted')},'csv import posted');
 ok(posts.filter(p=>p.body?.action==='csv-import').length===1,'confirm posts one import request');
 await act(async()=>{fireEvent.click(pkgXlsx)});
 ok(getByLabelText(importDialog,'ملف حزمة المنشورات').accept.includes('.xlsx'),'Excel option accepts xlsx files');
 await act(async()=>{fireEvent.click(pkgPdf)});
 ok(getByLabelText(importDialog,'ملف حزمة المنشورات').accept.includes('.pdf'),'PDF option accepts pdf files');
 const pdfLines=['EASA','Airworthiness Directive','AD No.: 2026-0133R1','Issued: 22 July 2026','Effective Date: 26 November 2026','ATA 53 - Fuselage - Inspection', 'Applicability: Airbus A318 and A320 aeroplanes, manufacturer serial numbers 1000 to 5000, except those on which Airbus modification 160000 has been embodied in production.','Required Action and Compliance Time:','Required as indicated:','1. Within 30 days, inspect the forward pressure bulkhead.'];
 const pdfContent=pdfLines.map((t,i)=>'BT /F1 12 Tf 1 0 0 1 60 '+(740-i*14)+' Tm ('+t+') Tj ET').join('\n');
 const pdfText='%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length '+pdfContent.length+' >>\nstream\n'+pdfContent+'\nendstream\nendobj\n5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n%%EOF';
 const pkgPdfFile=new win.File([pdfText],'easa-ad.pdf',{type:'application/pdf'});
 await act(async()=>{fireEvent.change(getByLabelText(importDialog,'ملف حزمة المنشورات'),{target:{files:[pkgPdfFile]}})});
 await waitFor(()=>{if(!importDialog.querySelector('input[type=date]'))throw Error('pdf review form not shown')},'pdf review form shown');
 ok([...importDialog.querySelectorAll('label')].some(l=>l.textContent.includes('رقم التوجيه')&&l.querySelector('input')?.value==='2026-0133'),'parsed directive number is shown for manual review');
 ok(importDialog.textContent.includes('بلا التزامات'),'review form states that no obligations are created');
 const easaScopeField=[...importDialog.querySelectorAll('label')].find(l=>l.textContent.includes('فقرة الانطباق')&&l.querySelector('textarea'));
 ok(easaScopeField&&easaScopeField.querySelector('textarea').value.includes('Airbus A318 and A320 aeroplanes'),'EASA extracted applicability paragraph is shown for review');
 const easaScopeSummary=[...importDialog.querySelectorAll('[aria-label]')].find(el=>el.getAttribute('aria-label')==='نطاق الانطباق المستخرج');
 ok(easaScopeSummary&&easaScopeSummary.textContent.includes('A318, A320'),'EASA extracted models are shown in the review form');
 ok(easaScopeSummary&&easaScopeSummary.textContent.includes('1000–5000'),'EASA extracted MSN range is shown in the review form');
 ok(easaScopeSummary&&easaScopeSummary.textContent.includes('Airbus modification 160000'),'EASA extracted exclusion is shown in the review form');
 const confirmPdf=[...importDialog.querySelectorAll('button')].find(b=>b.textContent==='تأكيد الاستيراد بلا التزامات');
 ok(confirmPdf&&confirmPdf.disabled,'EASA import is blocked until the unverified applicability review is confirmed');
 const easaReview=[...importDialog.querySelectorAll('label')].find(l=>l.textContent.includes('راجعت فقرة الانطباق'))?.querySelector('input[type=checkbox]');
 ok(easaReview,'EASA unverified applicability requires a review checkbox');
 await act(async()=>{fireEvent.click(easaReview)});
 ok(confirmPdf&&!confirmPdf.disabled,'confirm PDF import is enabled after the EASA review checkbox');
 await act(async()=>{fireEvent.click(confirmPdf)});
 await waitFor(()=>{if(!posts.some(p=>p.body?.action==='manual-import'))throw Error('manual-import not posted')},'manual-import posted');
 const pdfPost=posts.filter(p=>p.body?.action==='manual-import')[0];
 ok(pdfPost.body.publication.directiveNumber==='2026-0133'&&pdfPost.body.publication.revision==='R1','manual-import sends the reviewed fields');
 ok(pdfPost.body.publication.complianceMethod.includes('Within 30 days'),'manual-import sends the parsed compliance method');
 ok(pdfPost.body.publication.applicabilityUnverified===true,'manual-import persists EASA extracted applicability as unverified');
 ok(String(pdfPost.body.publication.applicabilityDetails||'').includes('Airbus A318 and A320 aeroplanes'),'manual-import sends the EASA applicability paragraph');
 ok(Array.isArray(pdfPost.body.publication.applicableModels)&&pdfPost.body.publication.applicableModels.includes('A318')&&pdfPost.body.publication.applicableModels.includes('A320'),'manual-import sends extracted EASA models');
 // FAA AD PDF: fields are parsed, complex applicability stays unverified and requires review.
 const faaLines=['Federal Register / Vol. 91, No. 227 / Friday, November 20, 2026 / Rules and Regulations','DEPARTMENT OF TRANSPORTATION','Federal Aviation Administration','14 CFR Part 39','[Docket No. FAA-2026-3876; Amendment 39-23522; AD 2026-23-05]','Airworthiness Directives; The Boeing Company Airplanes','DATES: This AD is effective December 28, 2026.','This AD applies to The Boeing Company Model 757-200 and 757-300 airplanes, certificated in any category, as identified in Boeing Alert Requirements Bulletin 757-53A0129 RB, dated December 8, 2025.','Comply with this AD within the compliance times specified, unless already done.'];
 const faaContent=faaLines.map((t,i)=>'BT /F1 12 Tf 1 0 0 1 60 '+(700-i*14)+' Tm ('+t+') Tj ET').join('\n');
 const faaText='%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length '+faaContent.length+' >>\nstream\n'+faaContent+'\nendstream\nendobj\n5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n%%EOF';
 const faaFile=new win.File([faaText],'faa-ad.pdf',{type:'application/pdf'});
 await act(async()=>{fireEvent.change(getByLabelText(importDialog,'ملف حزمة المنشورات'),{target:{files:[faaFile]}})});
 await waitFor(()=>{if(![...importDialog.querySelectorAll('label')].some(l=>l.textContent.includes('رقم التوجيه')&&l.querySelector('input')?.value==='2026-23-05'))throw Error('FAA review form not shown')},'FAA review form shown');
 ok([...importDialog.querySelectorAll('label')].some(l=>l.textContent.includes('تاريخ النشر')&&l.querySelector('input[type=date]')?.value==='2026-11-20'),'FAA publication date is shown for review');
 ok([...importDialog.querySelectorAll('label')].some(l=>l.textContent.includes('وقت الامتثال')),'FAA compliance time field is shown');
 const faaApplicability=[...importDialog.querySelectorAll('label')].find(l=>l.textContent.includes('فقرة الانطباق')&&l.querySelector('textarea'));
 ok(faaApplicability&&faaApplicability.querySelector('textarea').value.includes('as identified in Boeing Alert Requirements Bulletin'),'FAA applicability paragraph is shown for review');
 const faaCheckbox=importDialog.querySelector('input[type=checkbox]');
 ok(faaCheckbox&&importDialog.textContent.includes('راجعت فقرة الانطباق'),'unverified applicability requires a review checkbox');
 const confirmFaa=[...importDialog.querySelectorAll('button')].find(b=>b.textContent==='تأكيد الاستيراد بلا التزامات');
 ok(confirmFaa&&confirmFaa.disabled,'FAA import is blocked until the reviewer confirms the unverified applicability');
 await act(async()=>{fireEvent.click(faaCheckbox)});
 ok(confirmFaa&&!confirmFaa.disabled,'FAA import is enabled after the review checkbox is checked');
 await act(async()=>{fireEvent.click(confirmFaa)});
 await waitFor(()=>{if(posts.filter(p=>p.body?.action==='manual-import').length<2)throw Error('FAA manual-import not posted')},'FAA manual-import posted');
 const faaPost=posts.filter(p=>p.body?.action==='manual-import').at(-1);
 ok(faaPost.body.publication.authority==='FAA'&&faaPost.body.publication.directiveNumber==='2026-23-05','manual-import sends the FAA number and authority');
 ok(String(faaPost.body.publication.applicabilityDetails||'').includes('as identified in Boeing Alert Requirements Bulletin'),'manual-import sends the applicability paragraph');
 ok(faaPost.body.publication.applicableModels===undefined,'unverified complex applicability sends no guessed model scope');
 ok(faaPost.body.publication.applicabilityUnverified===true,'manual-import persists the unverified applicability state on the directive');

 // feed section: HTTPS JSON feed pull, new/duplicate/invalid counts, batch insert
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'استيراد منشور AD'}))});
 const feedDialog=await waitFor(()=>getByRole(win.document,'dialog'));

 // Phase 3: the feed section is now a picker over enabled Settings-managed sources.
 const sourceSelect=getByLabelText(feedDialog,'مصدر منشورات AD');
 ok(sourceSelect&&sourceSelect.tagName==='SELECT'&&sourceSelect.value==='prov-json','source picker defaults to the first enabled managed source');
 ok([...sourceSelect.querySelectorAll('option')].some(o=>o.value==='prov-csv')&&![...sourceSelect.querySelectorAll('option')].some(o=>o.value==='prov-off'),'source picker lists enabled sources only');
 ok(feedDialog.textContent.includes('2026-12-20 08:00')&&feedDialog.textContent.includes('EASA'),'selected source shows authority and last scheduled run');
 ok(!feedDialog.textContent.includes('حفظ الجدولة')&&!feedDialog.textContent.includes('سحب دوري على الخادم'),'old manual scheduling controls are removed from the AD screen');
 await act(async()=>{fireEvent.click([...feedDialog.querySelectorAll('button')].find(b=>b.textContent==='سحب ومعاينة'))});
 await waitFor(()=>{if(!posts.some(p=>p.body?.action==='pull-preview'&&p.body?.feedUrl==='https://authority.example/easa.json'))throw Error('source preview not posted')},'source preview posted');
 ok(posts.filter(p=>p.body?.action==='pull-preview').at(-1).body.format==='json','JSON source preview sends format json');
 await act(async()=>{fireEvent.change(sourceSelect,{target:{value:'prov-csv'}})});
 await waitFor(()=>{if(!feedDialog.querySelector('.ad-provider-actions'))throw Error('source actions missing')});
 await act(async()=>{fireEvent.click(feedDialog.querySelector('.ad-provider-actions .secondary'))});
 await waitFor(()=>{if(!posts.some(p=>p.body?.action==='pull-preview'&&p.body?.feedUrl==='https://authority.example/faa.csv'))throw Error('csv source preview not posted')},'csv source preview posted');
 ok(posts.filter(p=>p.body?.action==='pull-preview').at(-1).body.format==='csv','CSV source preview sends format csv');
 await act(async()=>{fireEvent.change(sourceSelect,{target:{value:'prov-json'}})});
 await waitFor(()=>{if(!feedDialog.textContent.includes('EASA AD feed'))throw Error('source picker not ready')});
 await act(async()=>{fireEvent.click(feedDialog.querySelector('.ad-provider-actions .secondary'))});
 await waitFor(()=>{if(!feedDialog.textContent.includes('AD-FEED-1'))throw Error('feed rows not rendered')},'feed preview renders');
 ok(feedDialog.textContent.includes('جديد')&&feedDialog.textContent.includes('غير صالح'),'feed preview separates new and invalid rows');
 ok(feedDialog.textContent.includes('EASA')&&feedDialog.textContent.includes('R2')&&feedDialog.textContent.includes('منطبق 1'),'feed preview shows the fetched authority, revision and effectivity summary');
 const feedImport=[...feedDialog.querySelectorAll('button')].find(b=>b.textContent==='إدراج المنشورات الجديدة');
 ok(feedImport&&!feedImport.disabled,'new publications can be inserted');
 await act(async()=>{fireEvent.click(feedImport)});
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('feed modal still open')},'feed dialog closes after batch insert');
 const batchPosts=posts.filter(p=>p.body?.action==='pull-import');
 ok(batchPosts.length===2,'51 new publications are imported in two pull-import requests');
 ok(batchPosts[0].body.publications.length===50,'first pull-import batch carries 50 publications');
 ok(batchPosts[1].body.publications.length===1,'second pull-import batch carries the remaining 1 publication');
 const batchPost=batchPosts.at(-1);
 ok(batchPost&&batchPost.body.publications.length===1&&batchPost.body.publications[0].directiveNumber==='AD-FEED-1','batch insert sends only the new publication');

 console.log(`Airworthiness directive modal contract checks passed (owner-locked 0.57.0): ${checks} checks — matrix attachment link with legacy fallback, certificate-style upload drop zone with no text/link field, client-side type/size rejection and mandatory-attachment gate, drag-and-drop attach, multipart save payload (payload+file) with the file-name reference, JSON edit preserving the stored file link, legacy text-only edit unchanged, the compliance modal's own text/link field untouched, recurring counter dimensions (hours/cycles intervals with the at-least-one-dimension gate), per-tail compliance readings with basis-aware mandatory stars, the mandatory settings-managed authority select (legacy out-of-list values preserved), and the explicit «كل الأسطول» fleet-model multi-select chips.`, 'counterDueLabel', counterDueLabel({hours:1200}));
}finally{
 await act(async()=>root.unmount());
 win.close();
}
