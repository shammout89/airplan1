// Settings «مصادر منشورات AD» manager: list, create, edit with last-run state,
// delete confirmation and payloads sent to /api/ad-feed-providers.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{contents:`export {default as AdFeedProviders} from './app/components/AdFeedProviders';`,resolveDir:process.cwd(),loader:'ts'},
 outfile:'.sites-runtime/ad-feed-providers-settings.mjs',
 bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react-dom','lucide-react']
});
const {AdFeedProviders}=await import('../.sites-runtime/ad-feed-providers-settings.mjs');

const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

let providers=[],version=null,seq=0,changed=0;
const posts=[];
globalThis.fetch=async(input,init={})=>{
 const url=String(input),method=(init.method||'GET').toUpperCase();
 if(url==='/api/directive-authorities')return Response.json({authorities:[{id:'a1',data:{name:'EASA'}},{id:'a2',data:{name:'FAA'}}]});
 if(url==='/api/ad-feed-providers'&&method==='GET')return Response.json({ok:true,id:version,providers});
 if(url==='/api/ad-feed-providers'&&method==='POST'){
  const body=JSON.parse(String(init.body||'{}'));posts.push(body);
  if(body.action==='save'){
   const p=body.provider,id=p.id||'prov-1',hasRun=posts.filter(x=>x.action==='save').length>=2;
   const state=hasRun?{at:'2026-12-20T10:00:00.000Z',url:p.url,status:'partial',total:4,imported:2,skipped:1,failed:1,error:'صف غير صالح'}:null;
   providers=[{...p,id,state}];version='ver-'+(++seq);
   return Response.json({ok:true,id:version,providers});
  }
  if(body.action==='delete'){
   providers=providers.filter(p=>p.id!==body.id);version='ver-'+(++seq);
   return Response.json({ok:true,id:version,providers});
  }
 }
 return Response.json({error:'unexpected request'},{status:400});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,within,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));
let checks=0;
const ok=(cond,msg)=>{if(!cond)throw Error('check failed: '+msg);checks++};
const sleep=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));

try{
 await act(async()=>{root.render(React.createElement(AdFeedProviders,{onChanged:async()=>{changed++}}))});
 await waitFor(()=>win.document.body.textContent.includes('لا توجد مصادر بعد'),'empty list loads');
 ok(win.document.body.textContent.includes('مصادر منشورات AD'),'section heading is rendered');
 ok([...win.document.querySelectorAll('button')].some(b=>b.textContent.includes('إضافة مصدر')),'add button is rendered');

 // 1. create a CSV source with an approved default authority.
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/إضافة مصدر/}))});
 let dialog=win.document.querySelector('[role="dialog"]');
 ok(dialog&&dialog.getAttribute('aria-label')==='مصدر منشورات AD جديد','new source dialog opens');
 const scope=within(dialog);
 await act(async()=>{
  fireEvent.change(scope.getByLabelText(/اسم المصدر/),{target:{value:'EASA AD'}});
  fireEvent.change(scope.getByLabelText(/الجهة الافتراضية/),{target:{value:'EASA'}});
  fireEvent.change(scope.getByLabelText(/الصيغة/),{target:{value:'csv'}});
  fireEvent.change(scope.getByLabelText(/رابط الموجز/),{target:{value:'https://easa.example/feed.csv'}});
  fireEvent.change(scope.getByLabelText(/فاصل السحب/),{target:{value:'6'}});
 });
 ok(scope.getByLabelText('مفعّل').checked===true,'new source is enabled by default');
 await act(async()=>{fireEvent.click(scope.getByRole('button',{name:'حفظ'}));await sleep(20)});
 await waitFor(()=>!win.document.querySelector('[role="dialog"]'),'dialog closes after save');
 assert.deepEqual(posts[0],{action:'save',previousId:null,provider:{name:'EASA AD',authority:'EASA',url:'https://easa.example/feed.csv',intervalHours:6,enabled:true,format:'csv'}});
 ok(win.document.body.textContent.includes('EASA AD')&&win.document.body.textContent.includes('https://easa.example/feed.csv'),'new source appears in the table');
 ok(win.document.body.textContent.includes('CSV')&&win.document.body.textContent.includes('لم يُسحب بعد'),'format and never-pulled status are shown');
 ok(changed===1,'parent refresh callback runs after save');
 checks++;

 // 2. edit: interval, enabled flag, optimistic previousId and last-run state rendering.
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تعديل مصدر المنشورات EASA AD'}))});
 dialog=win.document.querySelector('[role="dialog"]');
 ok(dialog&&dialog.getAttribute('aria-label')==='تعديل مصدر المنشورات','edit dialog opens');
 const editScope=within(dialog);
 ok(editScope.getByLabelText(/اسم المصدر/).value==='EASA AD','edit form is prefilled');
 await act(async()=>{
  fireEvent.change(editScope.getByLabelText(/فاصل السحب/),{target:{value:'12'}});
  fireEvent.click(editScope.getByLabelText('مفعّل'));
 });
 await act(async()=>{fireEvent.click(editScope.getByRole('button',{name:'حفظ'}));await sleep(20)});
 await waitFor(()=>!win.document.querySelector('[role="dialog"]'),'edit dialog closes');
 assert.deepEqual(posts[1],{action:'save',previousId:'ver-1',provider:{id:'prov-1',name:'EASA AD',authority:'EASA',url:'https://easa.example/feed.csv',intervalHours:12,enabled:false,format:'csv'}});
 ok(win.document.body.textContent.includes('معطّل'),'disabled state is shown');
 ok(win.document.body.textContent.includes('جزئي')&&win.document.body.textContent.includes('مستورد 2')&&win.document.body.textContent.includes('مكرر 1')&&win.document.body.textContent.includes('فاشل 1'),'last-run counts are shown');
 ok(win.document.body.textContent.includes('2026-12-20 10:00'),'last-run time is shown');
 ok(win.document.body.textContent.includes('صف غير صالح'),'last-run error is shown');
 ok(changed===2,'parent refresh callback runs after edit');
 checks++;

 // 3. delete asks for confirmation, sends the delete action and shows the empty state.
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'حذف مصدر المنشورات EASA AD'}))});
 dialog=win.document.querySelector('[role="dialog"]');
 ok(dialog&&dialog.getAttribute('aria-label')==='تأكيد حذف مصدر المنشورات EASA AD','delete confirmation opens');
 ok(dialog.textContent.includes('يتوقف سحبه المجدول'),'delete note explains the scheduled pull stops');
 await act(async()=>{fireEvent.click(within(dialog).getByRole('button',{name:'حذف المصدر'}));await sleep(20)});
 await waitFor(()=>win.document.body.textContent.includes('لا توجد مصادر بعد'),'empty list returns after delete');
 assert.deepEqual(posts[2],{action:'delete',id:'prov-1',previousId:'ver-2'});
 ok(changed===3,'parent refresh callback runs after delete');
 checks++;

 console.log(`${checks} AD publication source settings UI checks passed: empty list, create payload, edit with previousId and last-run state, delete confirmation; DOM simulation only.`);
}finally{
 await act(async()=>root.unmount());
 dom.window.close();
}
