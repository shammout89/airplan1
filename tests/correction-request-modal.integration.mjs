// Correction request modal contract (0.54.0) — owner-locked form.
// Change-detector: pins the sectioned chrome, the mandatory structured reason
// code, the bounded reason textarea, live deltas and the configured reason
// list; and — since 0.54.0 (owner-approved FULL replacement) — the mandatory
// supporting-document UPLOAD drop zone (PDF/JPG/PNG, 10MB) with no text/link
// field, client-side type rejection, the mandatory-attachment gate, the
// multipart save payload (action/kind/targetId/reason/file) and the
// detail-meta attachment link (absent on legacy text-only requests).
// Any structural edit to this form intentionally fails here until the owner
// re-approves it. DOM simulation with production components; no browser
// pixels are involved.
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
  fileVersionId:'ver-1',file:{name:'audit-report.pdf',size:12345,type:'application/pdf',digest:'synthetic-digest'},
  reason:'تصحيح قراءة عدادات موثق بمستند تدقيق معتمد',
  reasonCode:'audit_finding',
  aircraftId:'plane-1',
  before:{hours:121.5,cycles:46},
  proposed:{hours:130,cycles:48},
  impacts:[{message:'يتغير المتبقي للاستحقاق؛ حدود الصيانة نفسها لا تتغير',before:{hours:121.5,cycles:46},after:{hours:130,cycles:48}}],
  meta:{effectiveAsOf:'2026-11-20',rootCause:'Synthetic root cause',priority:'high',classification:'major',disposition:'partial',partialFields:['hours'],correctiveActionRef:'CAPA-TEST-1',targetRevision:'rev-9',regulatoryNotification:{required:true,reference:'GCAA-NOTIF-1',notifiedAt:'2026-11-21'},airworthinessImpact:{affected:true,reference:'AW-1'},relatedReferences:[{type:'defect',id:'DEF-1',label:'Synthetic defect'}],counterSnapshotAtEffective:{hours:121.5,cycles:46},submittedAt:'2026-11-22T08:00:00.000Z',reviewedAt:'',approvedAt:'',qualitySignOff:null,rejectionReason:'',rejectedBy:'',rejectedAt:'',supersedes:'corr-old',supersededBy:''}
 }
};
const legacyCorrection={id:'corr-0',kind:'counters',state:'draft',etag:'e0',target_id:'plane-1',data:{reference:'COR-TEST-000',reason:'مسودة قديمة قبل إضافة رمز السبب',aircraftId:'plane-1',before:{hours:121.5,cycles:46},proposed:{hours:122,cycles:46},impacts:[]}};

const posts=[];
globalThis.fetch=async(url,init={})=>{
 const u=new URL(String(url),'https://test.local');
 if(u.pathname==='/api/airports')return Response.json({airports:[]});
 if(u.pathname==='/api/operations'&&init&&init.method==='POST'){posts.push(init.body);return Response.json({ok:true,id:'corr-new'})}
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

 // 1a) بيانات التدقيق: كل حقول الـmetadata المحفوظة تظهر في لوحة العرض لا في سطر ملخص فقط.
 const audit=win.document.querySelector('.corr-audit');
 assert(audit,'audit metadata panel renders for a correction carrying meta');
 for(const [label,value] of [['السبب الجذري (Root cause)','Synthetic root cause'],['مرجع إجراء تصحيحي (CAPA)','CAPA-TEST-1'],['مرجع السجل المستهدف (target revision)','rev-9'],['نقطة التأثير (effective as of)','2026-11-20'],['الحقول الجزئية','hours'],['إشعار الجهة الرقابية','GCAA-NOTIF-1'],['أثر صلاحية الطيران','AW-1'],['المراجع المتقاطعة','defect:DEF-1:Synthetic defect'],['لقطة العدادات عند نقطة التأثير','FH 121.5'],['طوابع الاعتماد','2026-11-22T08:00:00.000Z'],['سلسلة الاستبدال','corr-old']])assert(audit.textContent.includes(label)&&audit.textContent.includes(value),'audit panel shows '+label);

 // 1b) 0.54.0 — المستند المؤيد: رابط في تفاصيل الطلبات المرفقة، وغيابه عن الطلبات القديمة النصية.
 const metaLink=[...win.document.querySelectorAll('.corr-detail-meta a')].find(a=>a.getAttribute('href')==='/api/documents?version=ver-1');
 assert(metaLink&&metaLink.textContent==='audit-report.pdf','detail meta links the attached supporting document');
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/عرض القيم والأثر/})[1])});
 assert(![...win.document.querySelectorAll('.corr-detail-meta a')].some(a=>a.textContent==='audit-report.pdf'),'legacy text-only correction shows no attachment link');
 assert(!win.document.querySelector('.corr-audit'),'legacy correction without meta renders no audit panel');

 // 2) New correction request modal: sectioned form opens with live context
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/طلب تصحيح/}))});
 const dialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(dialog.textContent.includes('طلب تصحيح موثق'),'modal title');
 assert(dialog.textContent.includes('عند الحفظ بل بعد إرسال ومراجعة واعتماد مستقلين'),'modal explains controlled flow');
 assert(dialog.textContent.includes('نطاق التصحيح والسجل المستهدف'),'scope section heading');
 assert(dialog.textContent.includes('القيم المقترحة — تُقارن بالقيمة الحالية تلقائيًا'),'values section heading');
 assert(dialog.textContent.includes('التوثيق والسبب'),'documentation section heading');
 // 0.70.x — السجل المستهدف لا يُختار تلقائياً؛ يجب على المستخدم اختياره صراحة
 assert(!dialog.textContent.includes('الطائرة المستهدفة'),'no target auto-selected on open (target card absent until explicit selection)');
 assert(win.document.querySelector('.correction-modal'),'wide modal class applied');

 // 2b) 0.54.0 قفل المالك — حقل المستند المؤيد منطقة رفع حقيقية (استبدال كامل للنص/الربط).
 const dropZone=dialog.querySelector('.cert-file-upload');assert(dropZone,'certificate-style drop zone present');
 const fileInput=dropZone.querySelector('input[type=file]');assert(fileInput,'file input present');const acc=fileInput.getAttribute('accept')||'';assert(acc.includes('.pdf')&&acc.includes('application/pdf')&&acc.includes('.png'),'accept pins PDF/JPG/PNG');
 assert.equal(fileInput.getAttribute('aria-label'),'المستند المؤيد للتصحيح','accessible name pinned');
 assert(!dialog.querySelector('.doc-ref-field'),'text/link field fully replaced');
 assert(![...dialog.querySelectorAll('button')].some(b=>b.textContent.includes('ربط')),'library link button removed');
 assert(!dialog.querySelector('input[placeholder*="اكتب مرجعاً"]'),'no free-text reference input');
 assert(dialog.textContent.includes('اختر ملف المستند المؤيد (PDF/JPG/PNG، حد أقصى 10 ميجابايت)'),'drop zone label pinned');
 assert(dialog.textContent.includes('أو اسحب الملف وأفلته هنا'),'drag-and-drop hint pinned');

 // 3) Live delta chips while editing proposed values — select target explicitly first (no auto-pick)
 const targetSelect=[...getAllByRole(win.document,'combobox')].find(s=>s.options?.[0]?.textContent==='اختر السجل…');
 assert(targetSelect,'target select rendered with empty placeholder');
 await act(async()=>{fireEvent.change(targetSelect,{target:{value:'plane-1'}})});
 await waitFor(()=>dialog.textContent.includes('الطائرة المستهدفة'),'target card appears after explicit selection');
 assert(dialog.textContent.includes('121.5 FH · 46 FC'),'current balance shown in target card after selection');
 const spins=getAllByRole(win.document,'spinbutton');
 const hoursInput=spins.find(i=>String(i.value)==='121.5');
 const cyclesInput=spins.find(i=>String(i.value)==='46');
 assert(hoursInput&&cyclesInput,'proposed hours/cycles inputs populated after target selection');
 assert(dialog.textContent.includes('الحالي: 121.5'),'current value line under hours field after selection');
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

 // 4b) 0.54.0 — التحقق الواجهي وبوابة الإلزام وحمولة الحفظ multipart.
 await act(async()=>{fireEvent.change(reason,{target:{value:'Synthetic multipart save flow reason'}})});
 const submitBtn=[...dialog.querySelectorAll('.modalfoot button')].find(b=>b.className==='primary');assert(submitBtn,'primary save button inside the modal footer');
 const prePosts=posts.length;
 await act(async()=>{fireEvent.click(submitBtn)});
 assert(posts.length===prePosts,'no POST without an attached document');
 assert(win.document.body.textContent.includes('أرفق المستند المؤيد للتصحيح'),'mandatory-attachment gate message shown');
 await act(async()=>{Object.defineProperty(fileInput,'files',{value:[new File(['hello'],'note.txt',{type:'text/plain'})],configurable:true});fireEvent.change(fileInput)});
 assert(win.document.body.textContent.includes('نوع الملف غير مسموح'),'non-PDF/JPG/PNG rejected client-side');
 await act(async()=>{Object.defineProperty(fileInput,'files',{value:[new File(['%PDF-1.4 synthetic evidence'],'audit-report.pdf',{type:'application/pdf'})],configurable:true});fireEvent.change(fileInput)});
 assert(dialog.textContent.includes('الملف المختار: audit-report.pdf'),'chosen file name shown in the drop zone');
 await act(async()=>{fireEvent.click(submitBtn)});
 await waitFor(()=>{if(posts.length===prePosts)throw Error('multipart save not captured yet')});
 const mBody=posts[posts.length-1];assert(mBody instanceof FormData,'save posts multipart FormData');
 assert.equal(mBody.get('action'),'saveCorrection','action flag in multipart body');
 assert.equal(mBody.get('kind'),'counters','kind carried');
 assert.equal(mBody.get('targetId'),'plane-1','targetId carried');
 assert(String(mBody.get('reason')).includes('Synthetic multipart'),'reason carried');
 assert(mBody.get('file')&&mBody.get('file').name==='audit-report.pdf','supporting document attached to the multipart body');
 await waitFor(()=>{if(queryByRole(win.document,'dialog'))throw Error('modal still open')},'modal closes after multipart save');

 // 5) Cancel closes the modal without side effects (fresh modal — the multipart save closed the previous one)
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/طلب تصحيح/}))});
 await waitFor(()=>getByRole(win.document,'dialog'));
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

 console.log('Correction request modal contract checks passed (owner-locked 0.54.0): approval path stepper, delta chips in compare table, structured reason code badge with legacy fallback, detail meta reason code, sectioned request modal with mandatory reason code select, live current/proposed deltas, bounded reason textarea, cancel closes, admin-managed configured code list synchronization (custom CAMO codes in, deactivated codes out, custom label resolution), mandatory supporting-document UPLOAD drop zone with no text/link field, client-side type rejection and mandatory-attachment gate, multipart save payload with the attached file, and the detail-meta attachment link absent on legacy text-only requests, and the full metadata audit panel (root cause, CAPA, target revision, effectivity point, partial fields, regulatory notification, airworthiness impact, cross-references, counter snapshot, approval timestamps, supersession chain).');
}finally{
 await act(async()=>root.unmount());
 win.close();
}
