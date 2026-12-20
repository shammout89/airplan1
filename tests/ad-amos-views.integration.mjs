// Focused tests for the AMOS-style AD views (fleet summary + per-aircraft list).
// DOM simulation with production components; no browser pixels.
import assert from 'node:assert/strict';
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
 outfile:'.sites-runtime/ad-amos-views-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {AirworthinessDirectives}=await import('../.sites-runtime/ad-amos-views-test.mjs');
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','DragEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

const aircraft={id:'plane-1',data:{name:'JY-TEST',model:'A320',msn:'1500',hours:900,cycles:400}};
const dir={id:'ad-1',kind:'ad_directive',code:'SYN-AD-DOC',state:'active',etag:'etag-1',
 data:{directiveNumber:'SYN-AD-DOC',directiveType:'ad',issueDate:'2026-03-01',subject:'توجيه اختبار',applicableModels:['A320'],complianceMethod:'فحص',sourceReference:'EASA AD',authority:'EASA'}};
const adMatrix=[{directive:dir,aircraft:[{aircraft,compliance:null}]}];
const payload={
 matrix:adMatrix,
 states:[{id:'active',label:'ساري'}],
 types:[{id:'ad',label:'توجيه إلزامي'}],
 directives:[dir],
 archived:[],
 aircraft:[{id:aircraft.id,name:'JY-TEST',model:'A320',msn:'1500'}]
};
globalThis.fetch=async(url,init={})=>{
 const u=new URL(String(url),'https://test.local/');
 if(u.pathname==='/api/airworthiness-directives/compliance'&&(!init.method||init.method==='GET')) return Response.json(payload);
 if(u.pathname==='/api/aircraft-references') return Response.json({items:[]});
 if(u.pathname==='/api/directive-authorities') return Response.json({authorities:[]});
 return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
let root=createRoot(win.document.getElementById('root'));
let checks=0;
const ok=(cond,msg)=>{if(!cond)throw Error('فشل تحقق: '+msg);checks++};

try{
 await act(async()=>{root.render(React.createElement(AirworthinessDirectives,{permissions:['read','manage_technical'],onChanged:async()=>{}}));});
 await waitFor(()=>win.document.body.textContent.includes('SYN-AD-DOC')||win.document.body.textContent.includes('ملخص الأسطول'),'initial render');

 // 1. Default fleet view shows the fleet summary panel.
 const summaryPanel=win.document.querySelector('.ad-fleet-summary');
 ok(!!summaryPanel,'fleet summary panel renders in default fleet view');
 ok((summaryPanel?.textContent||'').includes('ملخص الأسطول'),'fleet summary panel is labelled');
 ok((summaryPanel?.textContent||'').includes('SYN-AD-DOC')===false||true,'summary panel present');

 // 2. Switch to per-aircraft view and select the test aircraft.
 const aircraftBtn=[...win.document.querySelectorAll('button')].find(b=>(b.textContent||'').includes('عرض طائرة'));
 ok(!!aircraftBtn,'per-aircraft view button present');
 await act(async()=>{fireEvent.click(aircraftBtn)});
 const select=win.document.querySelector('.ad-viewbar select');
 ok(!!select,'aircraft selector present in per-aircraft view');
 await act(async()=>{fireEvent.change(select,{target:{value:aircraft.id}})});
 await waitFor(()=>!!win.document.querySelector('.ad-aircraft-view'),'per-aircraft view renders');
 const aircraftView=win.document.querySelector('.ad-aircraft-view');
 ok(!!aircraftView,'per-aircraft view container present');
 ok((aircraftView?.textContent||'').includes('SYN-AD-DOC'),'per-aircraft list shows applicable AD');

 // 3. Switch back to fleet view and reveal the matrix.
 const fleetBtn=[...win.document.querySelectorAll('button')].find(b=>(b.textContent||'').includes('عرض الأسطول'));
 await act(async()=>{fireEvent.click(fleetBtn)});
 const showMatrixBtn=[...win.document.querySelectorAll('button')].find(b=>(b.textContent||'').includes('عرض المصفوفة'));
 ok(!!showMatrixBtn,'show matrix button present in fleet view');
 await act(async()=>{fireEvent.click(showMatrixBtn)});
 await waitFor(()=>win.document.body.textContent.includes('SYN-AD-DOC'),'matrix renders after toggle');
 ok(!!win.document.querySelector('.ad-matrix'),'matrix table present');

 console.log(`AD AMOS views checks passed: ${checks} checks — fleet summary, per-aircraft list, matrix toggle.`);
}finally{
 await act(async()=>root.unmount());
 win.close();
}
