// Phase 6 remediation: AD compliance date/reference field validation in the UI.
// DOM simulation with the production component; server validation remains strict.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{contents:`export {default as AirworthinessDirectives} from './app/components/AirworthinessDirectives';`,resolveDir:process.cwd(),loader:'ts'},
 outfile:'.sites-runtime/phase6-ad-validation.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react-dom','lucide-react']
});
const {AirworthinessDirectives}=await import('../.sites-runtime/phase6-ad-validation.mjs');
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','DragEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

const aircraft={id:'plane-1',data:{name:'JY-TEST',model:'A320',msn:'1500',hours:900,cycles:400}};
const directive={id:'ad-p6',kind:'ad_directive',code:'SYN-P6',state:'active',etag:'etag-p6',data:{directiveNumber:'SYN-P6',directiveType:'ad',issueDate:'2026-01-15',subject:'توجيه اختبار Phase 6',applicableModels:[],complianceMethod:'فحص دوري',sourceReference:'SYN-P6-SRC',authority:'FAA'}};
const payload={matrix:[{directive,aircraft:[{aircraft,compliance:null,forecast:null}]}],states:[{id:'compliant',label:'ممتثل'},{id:'partially_complied',label:'ممتثل جزئياً'},{id:'in_progress',label:'قيد التنفيذ'},{id:'overdue',label:'متجاوز الموعد'},{id:'due_soon',label:'قريب الاستحقاق'},{id:'not_applicable',label:'غير منطبق'},{id:'pending',label:'بانتظار التصنيف'}],types:[{id:'ad',label:'توجيه إلزامي'}],directives:[directive],archived:[],aircraft:[{id:aircraft.id,name:'JY-TEST',model:'A320',msn:'1500'}]};
const posts=[];
globalThis.fetch=async(url,init={})=>{
 const u=new URL(String(url),'https://test.local');
 const headers=init.headers instanceof Headers?init.headers:new Headers(init.headers||{});
 posts.push({path:u.pathname,method:init.method||'GET',body:init.body?JSON.parse(String(init.body)):null,contentType:headers.get('content-type')});
 if(u.pathname==='/api/directive-authorities')return Response.json({authorities:[{id:'auth-faa',data:{name:'FAA'},etag:'etag-a1'}]});
 if(u.pathname==='/api/aircraft-references')return Response.json({items:[]});
 if(u.pathname==='/api/documents')return Response.json({documents:[],versions:[]});
 if(u.pathname==='/api/airworthiness-directives/compliance'&&init.method!=='POST')return Response.json(payload);
 if(u.pathname==='/api/airworthiness-directives/compliance'&&init.method==='POST')return Response.json({ok:true});
 return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
let root=createRoot(win.document.getElementById('root'));
let checks=0;
const ok=(cond,msg)=>{if(!cond)throw Error('فشل تحقق: '+msg);checks++};

try{
 await act(async()=>{root.render(React.createElement(AirworthinessDirectives,{permissions:['read','manage_technical'],onChanged:async()=>{}}))});
 const showMatrixBtn=[...win.document.querySelectorAll('button')].find(b=>(b.textContent||'').includes('عرض المصفوفة'));
 if(showMatrixBtn)fireEvent.click(showMatrixBtn);
 await waitFor(()=>win.document.body.textContent.includes('SYN-P6'),'matrix loads');
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تفاصيل الامتثال SYN-P6 للطائرة JY-TEST'))});
 const dialog=await waitFor(()=>getByRole(win.document,'dialog'));
 const statusSelect=getByLabelText(dialog,/حالة الامتثال/);
 const dateInput=getByLabelText(dialog,/تاريخ الامتثال/);
 const refInput=getByLabelText(dialog,/مرجع الامتثال/);
 const notes= getByLabelText(dialog,'ملاحظات');
 const saveBtn=getByRole(dialog,'button',{name:'حفظ حالة الامتثال'});
 const compPosts=()=>posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives/compliance').length;
 await act(async()=>{fireEvent.change(notes,{target:{value:'SYN PRESERVED NOTES'}})});
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'compliant'}})});
 // C2: Compliant without date → field error, focus, aria-invalid, values kept, no POST.
 await act(async()=>{fireEvent.click(saveBtn)});
 ok(queryByRole(win.document,'dialog')!==null,'modal stays open on missing date');
 ok(dialog.textContent.includes('تاريخ الامتثال مطلوب عند حالة «ممتثل»'),'in-field date error is shown');
 ok(dateInput.getAttribute('aria-invalid')==='true','date input marked aria-invalid');
 ok(win.document.activeElement===dateInput,'focus moves to the missing date field');
 ok(notes.value==='SYN PRESERVED NOTES','entered notes are preserved after the date error');
 ok(compPosts()===0,'no server call while the date is missing');

 // Status change after the error clears the date error (no stale field message).
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'pending'}})});
 ok(!dialog.textContent.includes('تاريخ الامتثال مطلوب عند حالة «ممتثل»'),'date error clears when status changes away from Compliant');
 ok(dateInput.getAttribute('aria-invalid')==='false','aria-invalid resets after status change');
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'compliant'}})});

 // Invalid date: the control either accepts a syntactically invalid value (custom message)
 // or rejects it and the missing-date gate blocks saving; the server keeps its own rule.
 await act(async()=>{fireEvent.change(dateInput,{target:{value:'2026-13-45'}})});
 if(dateInput.value==='2026-13-45'){
  await act(async()=>{fireEvent.click(saveBtn)});
  ok(dialog.textContent.includes('تاريخ الامتثال غير صالح'),'invalid date shows its own message');
  ok(win.document.activeElement===dateInput,'focus stays on the invalid date field');
  ok(compPosts()===0,'no server call with an invalid date');
 }else{
  ok(dateInput.value==='','browser control rejects the malformed date value');
  ok(compPosts()===0,'malformed date never submits');
 }

 // C6: valid date but missing reference → separate reference error and focus; values kept.
 await act(async()=>{fireEvent.change(dateInput,{target:{value:'2026-12-01'}})});
 await act(async()=>{fireEvent.click(saveBtn)});
 ok(dialog.textContent.includes('مرجع الامتثال مطلوب عند حالة «ممتثل»'),'reference error is shown separately from the date error');
 ok(!dialog.textContent.includes('تاريخ الامتثال مطلوب عند حالة «ممتثل»'),'date error is gone once the date is valid');
 ok(refInput.getAttribute('aria-invalid')==='true','reference input marked aria-invalid');
 ok(win.document.activeElement===refInput,'focus moves to the missing reference field');
 ok(notes.value==='SYN PRESERVED NOTES','entered notes are preserved after the reference error');
 ok(dateInput.value==='2026-12-01','entered date is preserved');
 ok(compPosts()===0,'no server call while the reference is missing');

 // C1: valid date and reference → posts with all values preserved.
 await act(async()=>{fireEvent.change(refInput,{target:{value:'WO-P6-1'}})});
 await act(async()=>{fireEvent.click(saveBtn)});
 await waitFor(()=>{if(compPosts()===0)throw Error('compliance POST not captured')},'compliance save captured');
 const body=posts.filter(p=>p.method==='POST'&&p.path==='/api/airworthiness-directives/compliance').at(-1).body;
 ok(body.status==='compliant'&&body.complianceDate==='2026-12-01'&&body.complianceReference==='WO-P6-1','valid compliance payload posted');
 ok(body.notes==='SYN PRESERVED NOTES','notes carried through the successful save');
 console.log(`${checks} Phase 6 AD compliance validation checks passed (field-level date/reference errors, focus and aria-invalid, values preserved, status-change reset, server validation untouched). DOM simulation; no browser pixel claim.`);
}finally{
 await act(async()=>{root.unmount()});
 dom.window.close();
}
