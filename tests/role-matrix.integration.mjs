// Automated role matrix: navigation/button visibility, policy-screen read-only state,
// and server-side 403 enforcement on representative write routes.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
let checks=0;
const eq=(a,b,message)=>{assert.deepEqual(a,b,message);checks++};
const ok=(value,message)=>{assert(value,message);checks++};

try{
 await mkdir('.sites-runtime',{recursive:true});
 await build({
  stdin:{
   contents:`
    export {POST as teamWrite} from './app/api/team/route';
    export {default as Policy} from './app/components/TaskApprovalPolicy';
    export {mainNavigation,permittedSettings} from './lib/settings-navigation';
    export {rolePermissions} from './lib/permissions';
   `,
   resolveDir:process.cwd(),
   loader:'ts'
  },
  outfile:'.sites-runtime/role-matrix.mjs',
  bundle:true,
  platform:'node',
  format:'esm',
  jsx:'automatic',
  external:['react','react-dom','lucide-react'],
  plugins:[{
   name:'bindings',
   setup(b){
    b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'rolematrix'}));
    b.onLoad({filter:/.*/,namespace:'rolematrix'},a=>({
     contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',
     loader:'js'
    }));
   }
  }]
 });
 const mod=await import('../.sites-runtime/role-matrix.mjs');
 const api=f.api;
 const people={owner:'owner',admin:'admin',planner:'planner',reviewer:'reviewer',approver:'approver',viewer:'viewer',outsider:'outsider'};
 const as=who=>{globalThis.__headers=new Headers(who?{'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'}:{})};
 const permsFor=role=>role==='owner'?mod.rolePermissions.admin:mod.rolePermissions[role];
 const roleSession=role=>({role,permissions:permsFor(role),isOwner:role==='owner',authProvider:'platform'});

 // 1. Every role sees its permitted navigation, and settings only when a settings section is permitted.
 const expectedSettings={
  owner:['company','policy','catalog','airports','directive_authorities','ingest','field','team','audit','recovery'],
  admin:['policy','catalog','airports','directive_authorities','ingest','field','team','audit'],
  planner:[],
  reviewer:['policy','audit'],
  approver:['policy','audit'],
  viewer:[]
 };
 for(const role of Object.keys(expectedSettings)){
  const session=roleSession(role),settings=mod.permittedSettings(session).map(s=>s.id),nav=mod.mainNavigation(session);
  eq(settings,expectedSettings[role],`settings for ${role}`);
  eq(nav.includes('settings'),settings.length>0,`settings nav visibility for ${role}`);
  eq(nav.includes('imports'),permsFor(role).includes('import_data'),`imports nav visibility for ${role}`);
  ok(!nav.includes('services'),`services stays owner-local for ${role}`);
 }
 eq(mod.mainNavigation({...roleSession('owner'),authProvider:'local'}).includes('services'),true,'owner-local services nav');

 // 2. Server-side gate matrix: unauthenticated = 401, non-member = 403, and each write route
 //    rejects every role that lacks its permission while letting allowed roles through.
 const writeMatrix=[
  {fn:'data',call:'data',body:{kind:'aircraft',data:{name:'GATE-PLANE'}},allowed:['owner','admin','planner']},
  {fn:'programs',call:'program',body:{action:'save',data:{}},allowed:['owner','admin','planner']},
  {fn:'settings',call:'settingsWrite',body:{kind:'layout',code:'aircraft',data:{}},allowed:['owner','admin']},
  {fn:'task-approval-policy',call:'taskPolicy',body:{target:'program',data:{mode:'three_person'}},allowed:['owner']},
  {fn:'team',call:'teamWrite',body:{email:'gate-member@example.test',role:'viewer'},allowed:['owner','admin']}
 ];
 async function raw(who,fn,body){
  as(who);
  const handler=fn==='teamWrite'?mod.teamWrite:api[fn];
  const response=await handler(new Request('https://test.local/api/gate',{
   method:'POST',
   headers:{origin:'https://test.local','Content-Type':'application/json'},
   body:JSON.stringify(body)
  }));
  return {status:response.status,json:await response.json()};
 }
 for(const row of writeMatrix){
  const anon=await raw(null,row.call,row.body);
  eq(anon.status,401,`unauthenticated ${row.fn}`);
  const outsider=await raw('outsider',row.call,row.body);
  eq(outsider.status,403,`non-member ${row.fn}`);
  for(const role of ['owner','admin','planner','reviewer','approver','viewer']){
   const result=await raw(people[role],row.call,row.body);
   if(row.allowed.includes(role))ok(result.status!==403,`${role} passes ${row.fn} gate (got ${result.status})`);
   else eq(result.status,403,`${role} denied on ${row.fn}`);
  }
 }

 // 3. Policy view: owner can edit; every other role receives canEdit=false.
 async function policyView(who){
  as(who);
  const response=await api.taskPolicyView(new Request('https://test.local/api/task-approval-policy'));
  const json=await response.json();
  eq(response.status,200,`policy GET for ${who}`);
  return json;
 }
 eq((await policyView('owner')).canEdit,true,'owner can edit policy');
 for(const role of ['admin','planner','reviewer','approver','viewer'])eq((await policyView(role)).canEdit,false,`${role} cannot edit policy`);
 // A non-owner admin has configure but must still be rejected by the owner-only policy write.
 const adminWrite=await raw('admin','taskPolicy',{target:'program',data:{mode:'two_person'}});
 eq(adminWrite.status,403,'non-owner admin denied policy write');

 // 4. Policy screen DOM: non-editors get disabled controls and no save buttons.
 const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/?settings=policy'});
 const win=dom.window;
 for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal']){
  Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
 }
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const {createRoot}=await import('react-dom/client');
 const {queryByRole,waitFor}=await import('@testing-library/dom');
 let canEdit=false;
 const policyPayload=()=>({
  current:{id:'policy-current',created:'2026-01-01T00:00:00.000Z',data:{routineMode:'two_person',technicalMode:'three_person',reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,procedureReference:'POL-GATE',changeReason:'SYNTHETIC POLICY GATE CHECK'}},
  history:[],
  canEdit,
  programPolicy:{id:'policy-program',created:'2026-01-01T00:00:00.000Z',data:{mode:'three_person'}}
 });
 globalThis.fetch=async url=>{
  const path=new URL(String(url),'https://test.local').pathname;
  if(path==='/api/task-approval-policy')return Response.json(policyPayload());
  if(path==='/api/documents')return Response.json({documents:[],versions:[]});
  throw Error('Unexpected policy-screen fetch '+path);
 };
 const root=createRoot(win.document.getElementById('root'));
 const renderPolicy=async(editable)=>{
  canEdit=editable;
  await act(async()=>{root.render(React.createElement(mod.Policy,{key:String(editable)}))});
  await waitFor(()=>{
   ok(win.document.body.textContent.includes('الإصدار الحالي'));
   if(editable)ok(queryByRole(win.document,'button',{name:'حفظ إصدار السياسة'}),'owner save button rendered');
   else ok(win.document.body.textContent.includes('عرض فقط. تعديل السياسة متاح لمالك النظام.'),'reviewer notice rendered');
  });
  return {
   controls:[...win.document.querySelectorAll('.task-policy-settings form input,.task-policy-settings form select,.task-policy-settings form textarea')],
   saveTask:queryByRole(win.document,'button',{name:'حفظ إصدار السياسة'}),
   saveProgram:queryByRole(win.document,'button',{name:'حفظ مسار برامج الصيانة'}),
   readOnly:win.document.querySelector('.task-policy-settings form')?.getAttribute('aria-readonly'),
   notice:win.document.body.textContent.includes('عرض فقط. تعديل السياسة متاح لمالك النظام.')
  };
 };
 try{
  const readOnlyView=await renderPolicy(false);
  ok(readOnlyView.controls.length>=8,`policy controls rendered for reviewer (${readOnlyView.controls.length})`);
  ok(readOnlyView.controls.every(control=>control.disabled===true),'every policy control is explicitly disabled for a reviewer');
  eq(readOnlyView.saveTask,null,'no task-policy save button for a reviewer');
  eq(readOnlyView.saveProgram,null,'no program-policy save button for a reviewer');
  eq(readOnlyView.readOnly,'true','policy form exposes aria-readonly for a reviewer');
  ok(readOnlyView.notice,'read-only notice is shown to a reviewer');

  const ownerView=await renderPolicy(true);
  ok(ownerView.controls.some(control=>control.disabled===false),'owner controls are enabled');
  ok(ownerView.saveTask,'owner sees the task-policy save button');
  ok(ownerView.saveProgram,'owner sees the program-policy save button');
  eq(ownerView.readOnly,null,'owner form is not marked read-only');
  ok(!ownerView.notice,'owner does not see the read-only notice');
 }finally{
  await act(async()=>root.unmount());
  win.close();
 }

 console.log(`${checks} role-matrix checks passed (navigation visibility, policy read-only UI, owner-only policy write, and 403/401 write gates across owner, admin, planner, reviewer, approver, viewer).`);
}finally{
 await f.cleanup();
}
