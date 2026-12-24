// Phase 6 remediation: Aircraft References Add button disabled reason and retry.
// DOM simulation with the production component and catalog store; no browser pixel claim.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{contents:`import React from 'react';import {AircraftCatalogProvider} from './app/components/AircraftCatalogProvider';import AircraftReferences from './app/components/AircraftReferences';import {referencePermissions} from './lib/aircraft-reference-types';export {referencePermissions};export function Probe({permissions}){return <AircraftCatalogProvider identity="admin" epoch="initial"><AircraftReferences permissions={permissions} onChanged={()=>{}}/></AircraftCatalogProvider>}`,resolveDir:process.cwd(),loader:'tsx'},
 outfile:'.sites-runtime/phase6-aircraft-references.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react-dom'],banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}
});
const {Probe,referencePermissions}=await import('../.sites-runtime/phase6-aircraft-references.mjs');
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal','Storage'])Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

let phase='pending',firstResolve,firstReject,catalogCalls=0;
globalThis.fetch=(url,init={})=>{
 if(String(url).startsWith('/api/aircraft-references')&&(!init.method||init.method==='GET')){
  catalogCalls++;
  if(phase==='pending')return new Promise((resolve,reject)=>{firstResolve=resolve;firstReject=reject});
  if(phase==='fail')return Promise.reject(Error('SYN offline'));
  return Promise.resolve(Response.json({items:[]}));
 }
 throw Error('Unexpected fixture URL '+url);
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getAllByRole,queryByRole,waitFor}=await import('@testing-library/dom');
let checks=0;
const ok=(cond,msg)=>{if(!cond)throw Error('Phase 6 check failed: '+msg);checks++};
const root=createRoot(win.document.getElementById('root'));
const addButton=()=>[...win.document.querySelectorAll('button')].find(b=>(b.textContent||'').trim().startsWith('إضافة '));
try{
 await act(async()=>{root.render(React.createElement(Probe,{permissions:referencePermissions}))});
 // Loading state: Add disabled with a clear loading reason.
 await waitFor(()=>win.document.body.textContent.includes('جارٍ تحميل التعريفات…'),'loading hint shown');
 ok(addButton().disabled===true,'Add is disabled while the catalog is loading');
 ok(win.document.body.textContent.includes('جارٍ تحميل التعريفات…'),'loading reason explained next to the action area');
 ok(catalogCalls===1,'catalog request started once');
 // Failure state: Add disabled, sync error message and retry are visible.
 phase='fail';
 await act(async()=>{firstReject(Error('SYN offline'))});
 await waitFor(()=>win.document.body.textContent.includes('تعذر تحميل التعريفات؛ أعد المزامنة.'),'failure reason shown');
 ok(addButton().disabled===true,'Add stays disabled after the catalog failure');
 ok(win.document.body.textContent.includes('تعذرت مزامنة القوائم: SYN offline'),'sync failure message shows the cause');
 const retryButtons=getAllByRole(win.document.body,'button',{name:'تحديث القوائم'});
 ok(retryButtons.length>=2,'retry control is present both in the action area and the sync bar');
 ok(retryButtons.every(b=>!b.disabled),'retry controls are enabled when not refreshing');
 // Retry success: same page, no reload; Add becomes available and opens the form.
 phase='ok';
 const before=catalogCalls;
 await act(async()=>{retryButtons[0].click()});
 await waitFor(()=>addButton().disabled===false,'Add enabled after successful retry');
 ok(catalogCalls>before,'retry called catalog.refresh(true)');
 await act(async()=>{addButton().click()});
 ok(queryByRole(win.document.body,'button',{name:'حفظ التعريف'})!==null,'Add opens the new-definition form after sync');
 ok(win.document.body.textContent.includes('تعريف جديد'),'new-definition form is rendered without reloading the page');
 // Permission behavior unchanged: a user with no reference permission still sees the permission message.
 await act(async()=>{root.unmount()});
 const root2=createRoot(win.document.getElementById('root'));
 await act(async()=>{root2.render(React.createElement(Probe,{permissions:['read']}))});
 ok(win.document.body.textContent.includes('لا توجد صلاحية لإدارة هذه القائمة.'),'permission message is unchanged');
 ok(queryByRole(win.document.body,'button',{name:'حفظ التعريف'})===null,'no reference editing form without permission');
 await act(async()=>{root2.unmount()});
 console.log(`${checks} Phase 6 Aircraft References checks passed (loading reason, failure reason and retry with catalog.refresh(true), Add disabled until ready then enabled without reload, permission message unchanged). DOM simulation; no browser pixel claim.`);
}finally{
 dom.window.close();
}
