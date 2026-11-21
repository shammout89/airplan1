import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture(),{api,db,scope,planeId,call,row,eq}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};

try{
 await mkdir('.sites-runtime',{recursive:true});
 await build({
  stdin:{
   contents:`
    export {GET as programsGet,POST as programsPost} from './app/api/programs/route';
    export {GET as taskPolicyView,POST as taskPolicy} from './app/api/task-approval-policy/route';
    export {GET as settingsRead,POST as settingsWrite} from './app/api/settings/route';
    export {default as Policy} from './app/components/TaskApprovalPolicy';
    export {default as Programs} from './app/components/Programs';
    export {rolePermissions} from './lib/permissions';
   `,
   resolveDir:process.cwd(),
   loader:'ts'
  },
  outfile:'.sites-runtime/program-policy-test.mjs',
  bundle:true,
  platform:'node',
  format:'esm',
  jsx:'automatic',
  external:['react','react-dom','lucide-react'],
  plugins:[{
   name:'bindings',
   setup(b){
    b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'progtest'}));
    b.onLoad({filter:/.*/,namespace:'progtest'},a=>({
     contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',
     loader:'js'
    }));
   }
  }]
 });

 const mod=await import('../.sites-runtime/program-policy-test.mjs');
 const asActor=(who,email=who+'@example.test')=>{globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':email});};
 const req=async(who,fn,body=null,status=200,query='')=>{
  asActor(who);
  const r=await mod[fn](new Request('https://test.local/api/test'+query,{
   method:body?'POST':'GET',
   headers:{origin:'https://test.local','Content-Type':'application/json'},
   body:body?JSON.stringify(body):undefined
  }));
  const j=await r.json();
  assert.equal(r.status,status,fn+': '+JSON.stringify(j));
  checks++;
  return j;
 };

 // 1. Default program approval mode is three_person
 const initialPolicy=await req('owner','taskPolicyView');
 eq(initialPolicy.programPolicy.data.mode,'three_person');

 // 2. Non-owner admin cannot switch program approval mode to two_person
 await req('admin','settingsWrite',{kind:'approval',code:'program',previousId:null,data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,mode:'two_person'}},403);

 // 3. Owner switches program approval mode to two_person independently of tasks
 const savedTwo=await req('owner','taskPolicy',{target:'program',previousId:null,data:{mode:'two_person'}});
 eq(savedTwo.data.mode,'two_person');
 const afterSwitch=await req('owner','taskPolicyView');
 eq(afterSwitch.programPolicy.data.mode,'two_person');
 eq(afterSwitch.current.data.technicalMode,'three_person');

 // 4. Program created and submitted under two_person mode
 const makeProgram=(code,revision='01')=>({
  code,
  name:'SYN '+code,
  revision,
  sourceReference:'SYN-AMP',
  sourceRevision:'01',
  effectiveDate:'2026-01-01',
  approvalReference:'SYN-APP-'+code,
  aircraftIds:[planeId],
  tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],allAircraft:true,first:{hours:100,cycles:'',calendar:'',unit:'months'},repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],
  notes:''
 });

 const p1=(await req('planner','programsPost',{action:'save',data:makeProgram('PROG-TWO-1')})).id;
 const pInFlight=(await req('planner','programsPost',{action:'save',data:makeProgram('PROG-TWO-INFLIGHT')})).id;

 const draftList=await req('planner','programsGet',null,200,'?summary=1');
 eq(draftList.revisions.find(r=>r.id===p1).approvalMode,'two_person');

 let r1=await row(p1,'program_revisions');
 await req('planner','programsPost',{action:'submit',id:p1,etag:r1.etag});
 let r2=await row(pInFlight,'program_revisions');
 await req('planner','programsPost',{action:'submit',id:pInFlight,etag:r2.etag});

 // Preparer/submitter cannot self-approve
 r1=await row(p1,'program_revisions');
 await req('planner','programsPost',{action:'approve',id:p1,etag:r1.etag},403);

 // Separate review step is rejected in two_person mode
 await req('reviewer','programsPost',{action:'review',id:p1,etag:r1.etag},409);

 // Single independent approver reviews & approves in one step (no 3rd party needed)
 await req('approver','programsPost',{action:'approve',id:p1,etag:r1.etag});
 r1=await row(p1,'program_revisions');
 eq(r1.state,'approved');
 eq(r1.reviewed_by,'approver');
 eq(r1.approved_by,'approver');

 // 5. Owner switches program approval mode back to three_person
 const savedThree=await req('owner','settingsWrite',{kind:'approval',code:'program',previousId:savedTwo.id,data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,mode:'three_person'}});
 eq(savedThree.data.mode,'three_person');

 // Previously submitted PROG-TWO-INFLIGHT keeps its frozen two_person binding!
 const listAfterSwitch=await req('approver','programsGet',null,200,'?summary=1');
 eq(listAfterSwitch.revisions.find(r=>r.id===pInFlight).approvalMode,'two_person');
 r2=await row(pInFlight,'program_revisions');
 await req('approver','programsPost',{action:'approve',id:pInFlight,etag:r2.etag});
 eq((await row(pInFlight,'program_revisions')).state,'approved');

 // New program submitted under three_person requires review + distinct 3rd-party approve
 const p3=(await req('planner','programsPost',{action:'save',data:makeProgram('PROG-THREE-1')})).id;
 let r3=await row(p3,'program_revisions');
 await req('planner','programsPost',{action:'submit',id:p3,etag:r3.etag});
 r3=await row(p3,'program_revisions');
 await req('approver','programsPost',{action:'approve',id:p3,etag:r3.etag},409);
 await req('reviewer','programsPost',{action:'review',id:p3,etag:r3.etag});
 r3=await row(p3,'program_revisions');
 eq(r3.state,'reviewed');
 await req('approver','programsPost',{action:'approve',id:p3,etag:r3.etag});
 r3=await row(p3,'program_revisions');
 eq(r3.state,'approved');
 eq(r3.reviewed_by,'reviewer');
 eq(r3.approved_by,'approver');

 // 6. UI check: TaskApprovalPolicy independent program toggle + Programs combined action button
 const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/?settings=policy'});
 const win=dom.window;
 for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal']){
  Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
 }
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const {createRoot}=await import('react-dom/client');
 const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
 const root=createRoot(win.document.getElementById('root'));
 globalThis.fetch=async(url,init={})=>{
  asActor('owner');
  const u=new URL(String(url),'https://test.local');
  const body=init.body?JSON.parse(init.body):null;
  const r=new Request(u,{...init,headers:{origin:'https://test.local',...Object.fromEntries(new Headers(init.headers))}});
  if(u.pathname==='/api/task-approval-policy')return body?mod.taskPolicy(r):mod.taskPolicyView(r);
  throw Error('Unexpected '+u.pathname);
 };
 try{
  await act(async()=>{root.render(React.createElement(mod.Policy))});
  await waitFor(()=>assert(getByLabelText(win.document,'مسار اعتماد برامج الصيانة')));
  const sel=getByLabelText(win.document,'مسار اعتماد برامج الصيانة');
  eq(sel.value,'three_person');
  await act(async()=>{fireEvent.change(sel,{target:{value:'two_person'}})});
  await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'حفظ مسار برامج الصيانة'}))});
  await waitFor(()=>assert.equal(getByLabelText(win.document,'مسار اعتماد برامج الصيانة').value,'two_person'));
  ok(win.document.body.textContent.includes('حُفظ مسار اعتماد برامج الصيانة'));

  // Render Programs with one submitted two_person revision and verify combined button
  const twoSub={id:'rev-2p',code:'P2P',revision:'01',state:'submitted',approvalMode:'two_person',etag:'e1',data:makeProgram('P2P')};
  const threeSub={id:'rev-3p',code:'P3P',revision:'01',state:'submitted',approvalMode:'three_person',etag:'e2',data:makeProgram('P3P')};
  await act(async()=>{root.render(React.createElement(mod.Programs,{revisions:[twoSub,threeSub],aircraft:[],permissions:mod.rolePermissions.admin,onChanged:async()=>{}}))});
  await act(async()=>{fireEvent.click(win.document.querySelectorAll('.programcard')[0])});
  ok(getByRole(win.document,'button',{name:'مراجعة واعتماد الإصدار داخليًا'}));
  eq(queryByRole(win.document,'button',{name:'تأكيد المراجعة'}),null);
  await act(async()=>{fireEvent.click(win.document.querySelectorAll('.programcard')[1])});
  ok(getByRole(win.document,'button',{name:'تأكيد المراجعة'}));
  eq(queryByRole(win.document,'button',{name:'مراجعة واعتماد الإصدار داخليًا'}),null);
 }finally{
  await act(async()=>root.unmount());
  win.close();
 }

 console.log(`${checks} program approval policy checks passed (two_person single approver, three_person independent flow, owner-only mode switch, frozen in-flight bindings, and UI controls).`);
}finally{
 await f.cleanup();
}
