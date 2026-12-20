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
 outfile:'.sites-runtime/flight-detail-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {Operations}=await import('../.sites-runtime/flight-detail-test.mjs');
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/?tab=usage'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

const flight={
 id:'flight-1',
 aircraft_id:'plane-1',
 reference:'RJ101-20261122-AMM-AQJ',
 posted_by:'ops@example.test',
 created:'2026-11-22T09:15:00.000Z',
 correctionId:null,
 originalData:{flightNumber:'RJ101',reference:'RJ101-20261122-AMM-AQJ',from:'AMM',to:'AQJ',departure:'2026-11-22T08:00:00.000Z',durationMinutes:90,cycles:1},
 data:{
  flightNumber:'RJ101',
  reference:'RJ101-20261122-AMM-AQJ',
  from:'AMM',
  to:'AQJ',
  departure:'2026-11-22T08:00:00.000Z',
  durationMinutes:90,
  cycles:1,
  notes:'رحلة تجريبية مكتملة',
  counterBefore:{hours:120,cycles:45},
  counterAfter:{hours:121.5,cycles:46}
 }
};

globalThis.fetch=async(url)=>{
 const u=new URL(String(url),'https://test.local');
 if(u.pathname==='/api/airports')return Response.json({airports:[]});
 if(u.pathname==='/api/operations')return Response.json({flights:[flight],corrections:[],effectiveValues:[],paging:{limit:100,offset:0,total:1}});
 return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getAllByRole,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));

try{
 await act(async()=>{
  root.render(React.createElement(Operations,{
   mode:'usage',
   aircraft:[{id:'plane-1',data:{name:'JY-TEST',profileStatus:'verified',hours:121.5,cycles:46,counterConfirmed:true,fleetStatus:'in_service'}},{id:'plane-draft',data:{name:'JY-DRAFT',profileStatus:'draft',hours:0,cycles:0}}],
   flights:[flight],
   corrections:[],
   entries:[],
   records:[],
   permissions:['read','log_usage','request_correction'],
   onChanged:async()=>{}
  }));
 });

 assert(win.document.body.textContent.includes('JY-TEST'),'verified aircraft appears on usage screen');
 assert(!win.document.body.textContent.includes('JY-DRAFT'),'draft (not activated) aircraft is hidden on usage screen');
 const viewBtn=getByRole(win.document,'button',{name:/عرض/});
 assert.equal(queryByRole(win.document,'dialog'),null);

 // Click view button and verify flight detail modal actually opens!
 await act(async()=>{fireEvent.click(viewBtn)});
 const dialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(dialog.textContent.includes('تفاصيل الرحلة RJ101'));
 assert(dialog.textContent.includes('JY-TEST'));
 assert(dialog.textContent.includes('RJ101-20261122-AMM-AQJ'));
 assert(dialog.textContent.includes('AMM → AQJ'));
 assert(dialog.textContent.includes('90 دقيقة'));
 assert(dialog.textContent.includes('120'));
 assert(dialog.textContent.includes('121.5'));
 assert(dialog.textContent.includes('رحلة تجريبية مكتملة'));

 // Close via Escape
 await act(async()=>{fireEvent.keyDown(win.window,{key:'Escape'})});
 assert.equal(queryByRole(win.document,'dialog'),null);

 // Re-open and close via button
 await act(async()=>{fireEvent.click(viewBtn)});
 assert(getByRole(win.document,'dialog'));
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:'إغلاق',exact:true})[1])});
 assert.equal(queryByRole(win.document,'dialog'),null);

 console.log('12 flight detail modal UI checks passed: view button opens dialog, renders flight/counters/notes, closes via Escape and close button.');
}finally{
 await act(async()=>root.unmount());
 win.close();
}
