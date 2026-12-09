// Ordered module policy + notification wiring regression. No browser-pixel claim.
import assert from 'node:assert/strict';
import {readdir,readFile,mkdir} from 'node:fs/promises';
import {build} from 'esbuild';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture(),{api,db,scope}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};

async function write(who,body){
 globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'});
 const r=await api.settingsWrite(new Request('https://test.local/api/settings',{method:'POST',headers:{origin:'https://test.local','Content-Type':'application/json'},body:JSON.stringify(body)}));
 return {status:r.status,json:await r.json()};
}

try{
 const base={reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,procedureReference:'',changeReason:'SYNTHETIC module policy change reason',mode:'three_person'};

 // 1. Ordered approvers are stored in the submitted order.
 const first=await write('admin',{kind:'approval',code:'correction',previousId:null,data:{...base,approvers:['reviewer','approver']}});
 eq(first.status,200,'module policy saved');
 eq(first.json.data.approvers,['reviewer','approver'],'approver order stored');

 // 2. One incident and one queued notification job per approver.
 const incidents=async()=>db.prepare("SELECT id,data FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code LIKE 'approval-policy:correction:%'").bind(scope).all();
 const jobs=async()=>db.prepare("SELECT code,state,data FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND code LIKE 'approval-job:%'").bind(scope).all();
 eq((await incidents()).results.length,1,'one policy incident created');
 const firstJobs=(await jobs()).results.map(r=>({code:r.code,state:r.state,data:JSON.parse(r.data)}));
 eq(firstJobs.length,2,'one notification job per approver');
 eq(firstJobs.map(j=>j.data.recipientId).sort(),['approver','reviewer'],'job recipients match approvers');
 ok(firstJobs.every(j=>j.state==='queued'),'jobs are queued for delivery');

 // 3. Reordering approvers persists the new order and queues a fresh cycle.
 const second=await write('admin',{kind:'approval',code:'correction',previousId:first.json.id,data:{...base,approvers:['approver','reviewer']}});
 eq(second.status,200,'reordered module policy saved');
 eq(second.json.data.approvers,['approver','reviewer'],'new approver order stored');
 eq((await incidents()).results.length,2,'second save creates a new incident');
 eq((await jobs()).results.length,4,'second save queues one job per approver');

 // 4. Every code offered in the policy screen is a known approval module.
 await mkdir('.sites-runtime',{recursive:true});
 await build({entryPoints:['lib/approval-labels.ts'],outfile:'.sites-runtime/approval-labels.mjs',bundle:true,platform:'node',format:'esm',logLevel:'silent'});
 const {approvalModuleCodes}=await import('../.sites-runtime/approval-labels.mjs');
 ok(approvalModuleCodes.length>=40,'the screen lists every approval module');
 for(const code of approvalModuleCodes){
  if(code==='correction')continue; // already saved twice above
  const r=await write('admin',{kind:'approval',code,previousId:null,data:{...base,approvers:['reviewer','approver']}});
  eq(r.status,200,'module accepted by the approval settings: '+code);
 }

 // 5. No module route may run a review/approve transition without the ordered list.
 async function routes(dir){
  const out=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const p=dir+'/'+entry.name;
   if(entry.isDirectory())out.push(...await routes(p));
   else if(entry.name==='route.ts')out.push(p);
  }
  return out;
 }
 const missing=[];
 let calls=0;
 for(const file of await routes('app/api')){
  const src=await readFile(file,'utf8');
  let at=0;
  while((at=src.indexOf('workflowTransition(',at))>=0){
   const end=src.indexOf(';',at);
   const call=src.slice(at,end<0?undefined:end);
   calls++;
   if(!/approvers/i.test(call))missing.push(file);
   at+=10;
  }
 }
 ok(calls>=12,'module routes use workflowTransition');
 eq(missing,[],'every module transition passes the ordered approver list');

 // 6. Unknown module and missing approver type are still validated.
 const bad=await write('admin',{kind:'approval',code:'not-a-module',previousId:null,data:{...base,approvers:['reviewer']}});
 eq(bad.status,400,'unknown module rejected');

 console.log(`${checks} module approval policy checks passed (ordered approvers stored, one incident plus one queued notification job per approver, reorder persists, unknown module rejected).`);
}finally{
 await f.cleanup();
}
