// Mounted Planning component: component obligations table button visibility per user.
// No browser pixels; DOM-level only.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{
    contents:`
      export {default as Planning} from './app/components/Planning';
      export {ApprovalAccessProvider} from './app/components/ApprovalAccess';
    `,
    resolveDir:process.cwd(),
    loader:'ts'
  },
  outfile:'.sites-runtime/comp-obligations-ui.mjs',
  bundle:true,
  platform:'node',
  format:'esm',
  jsx:'automatic',
  external:['react','react-dom','lucide-react']
});

const {Planning,ApprovalAccessProvider}=await import('../.sites-runtime/comp-obligations-ui.mjs');

const mkRow=(id,state,actors={})=>({
  id, state, code:'ad-1|comp-1', etag:'etag-'+id,
  directiveId:'ad-1', directiveNumber:'AD-2024-001',
  componentId:'comp-1', componentName:'Pump A', partNumber:'PN-1', serialNumber:'SN-1',
  aircraftId:'ac-1', aircraftName:'JY-AAA',
  applicability:'applicable', status:'pending', created:'2026-12-11T00:00:00.000Z',
  modifiedBy:actors.modifiedBy||'planner',
  submittedBy:actors.submittedBy||null,
  reviewedBy:actors.reviewedBy||null,
  approvedBy:actors.approvedBy||null,
});

const planning=(componentCompliance)=>({items:[],components:[],forecasts:[],componentCompliance});

const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal'])Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});globalThis.getComputedStyle=win.getComputedStyle.bind(win);

let fetchKeys=[];
let fetchManaged=[];
let fetchCalls=[];
globalThis.fetch=async(url,init)=>{
  fetchCalls.push({url:String(url),method:init?.method||'GET',body:init?.body?String(init.body):''});
  const u=String(url);
  if(u.includes('/api/approvals/mine'))return Response.json({keys:fetchKeys,managed:fetchManaged});
  if(u.includes('/api/assemblies'))return Response.json({components:[],items:[],evidence:[],aircraft:[]});
  if(u.includes('/api/control'))return Response.json({items:[],programs:[],evidence:[],total:0});
  if(u.includes('/api/component-documents'))return Response.json({file:null,editable:true,state:'draft',allowedFileTypes:['application/pdf'],maxFileSize:10485760});
  if(u.includes('/api/component-compliance'))return Response.json({ok:true,id:'x',state:'submitted',etag:'new'});
  if(u.includes('/api/planning'))return Response.json({items:[],forecasts:[],components:[],componentCompliance:[]});
  return Response.json({});
};

const {createRoot}=await import('react-dom/client');
const root=createRoot(win.document.getElementById('root'));

async function renderWith({rows,permissions,currentUserId,keys=[],managed=[]}){
  fetchKeys=keys;fetchManaged=managed;
  await act(async()=>{root.render(React.createElement(ApprovalAccessProvider,null,React.createElement(Planning,{mode:'components',planning:planning(rows),records:[],permissions,onChanged:async()=>{},currentUserId})))});
  // allow approval access load
  await act(async()=>{await new Promise(r=>setTimeout(r,30))});
  // trigger refresh
  window.dispatchEvent(new Event('approval-access-refresh'));
  await act(async()=>{await new Promise(r=>setTimeout(r,30))});
}

function buttons(){return [...win.document.querySelectorAll('.programactions button')].map(b=>b.textContent.trim());}
function hasBtn(label){return buttons().some(t=>t===label);}

const SUBMIT='إرسال للمراجعة';
const REVIEW='تأكيد المراجعة';
const APPROVE='اعتماد';
const APPLY='تطبيق';
const RETURN='إعادة مع سبب';

let checks=0;
const ok=(cond,msg)=>{assert.ok(cond,msg);checks++;};

try{
  // 1. Draft row: planner sees Submit, not Review/Approve/Apply/Return
  await renderWith({rows:[mkRow('r1','draft',{modifiedBy:'planner'})],permissions:['manage_components','submit'],currentUserId:'planner'});
  ok(hasBtn(SUBMIT),'planner sees Submit on draft');
  ok(!hasBtn(REVIEW),'no Review on draft');
  ok(!hasBtn(APPROVE),'no Approve on draft');
  ok(!hasBtn(APPLY),'no Apply on draft');
  ok(!hasBtn(RETURN),'no Return on draft');

  // 2. Submitted row by planner: planner (submitter) does NOT see Review (self-review blocked); Return shows (manage_components)
  await act(async()=>root.render(null));
  await renderWith({rows:[mkRow('r2','submitted',{modifiedBy:'planner',submittedBy:'planner'})],permissions:['manage_components','submit','review'],currentUserId:'planner'});
  ok(!hasBtn(REVIEW),'submitter does not see Review (self-review blocked)');
  ok(hasBtn(RETURN),'submitter with manage_components sees Return');

  // 3. Submitted row by planner: reviewer sees Review; Return only if manage_components (reviewer lacks it)
  await act(async()=>root.render(null));
  await renderWith({rows:[mkRow('r3','submitted',{modifiedBy:'planner',submittedBy:'planner'})],permissions:['review'],currentUserId:'reviewer'});
  ok(hasBtn(REVIEW),'reviewer sees Review on submitted');
  ok(!hasBtn(RETURN),'reviewer without manage_components does not see Return');

  // 4. Reviewed row: approver sees Approve
  await act(async()=>root.render(null));
  await renderWith({rows:[mkRow('r4','reviewed',{modifiedBy:'planner',submittedBy:'planner',reviewedBy:'reviewer'})],permissions:['approve'],currentUserId:'approver'});
  ok(hasBtn(APPROVE),'approver sees Approve on reviewed');

  // 5. Reviewed row: reviewer (who reviewed) does NOT see Approve (self-approval blocked)
  await act(async()=>root.render(null));
  await renderWith({rows:[mkRow('r5','reviewed',{modifiedBy:'planner',submittedBy:'planner',reviewedBy:'reviewer'})],permissions:['review','approve'],currentUserId:'reviewer'});
  ok(!hasBtn(APPROVE),'reviewer who reviewed does not see Approve (self-approval blocked)');

  // 6. Approved row: approver sees Apply
  await act(async()=>root.render(null));
  await renderWith({rows:[mkRow('r6','approved',{modifiedBy:'planner',submittedBy:'planner',reviewedBy:'reviewer',approvedBy:'approver'})],permissions:['approve'],currentUserId:'approver'});
  ok(hasBtn(APPLY),'approver sees Apply on approved');

  // 7. Named approver chain: reviewer sees Review via named key
  await act(async()=>root.render(null));
  await renderWith({rows:[mkRow('r7','submitted',{modifiedBy:'planner',submittedBy:'planner'})],permissions:[],currentUserId:'reviewer',keys:[{targetId:'r7',action:'review'}],managed:['r7']});
  ok(hasBtn(REVIEW),'named reviewer sees Review via approval key');

  // 8. Named approver chain: approver sees Approve after review via named key
  await act(async()=>root.render(null));
  await renderWith({rows:[mkRow('r8','reviewed',{modifiedBy:'planner',submittedBy:'planner',reviewedBy:'reviewer'})],permissions:[],currentUserId:'approver',keys:[{targetId:'r8',action:'approve'}],managed:['r8']});
  ok(hasBtn(APPROVE),'named approver sees Approve via approval key');

  // 9. Clicking Submit fires the component-compliance action
  await act(async()=>root.render(null));
  fetchCalls=[];
  await renderWith({rows:[mkRow('r9','draft',{modifiedBy:'planner'})],permissions:['manage_components','submit'],currentUserId:'planner'});
  const submitBtn=[...win.document.querySelectorAll('.programactions button')].find(b=>b.textContent.trim()===SUBMIT);
  ok(!!submitBtn,'submit button present for click test');
  await act(async()=>{submitBtn.click();});
  await act(async()=>{await new Promise(r=>setTimeout(r,30))});
  ok(fetchCalls.some(c=>c.url.includes('/api/component-compliance')&&c.method==='POST'),'submit click calls component-compliance API');
  const posted=fetchCalls.find(c=>c.url.includes('/api/component-compliance')&&c.method==='POST');
  ok(posted&&posted.body.includes('"action":"submit"'),'submit click sends action=submit');
  ok(posted&&posted.body.includes('"id":"r9"'),'submit click sends row id');

  console.log(`${checks} component obligations UI checks passed: per-user button visibility (submit/review/approve/apply/return, self-review & self-approval blocking, named approver keys).`);
}finally{
  await act(async()=>root.unmount());
  dom.window.close();
}
