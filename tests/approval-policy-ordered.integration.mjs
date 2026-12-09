// Ordered-approver workflow regression: the next named approver must act,
// and each step queues a job for the next person only.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture(),{api,db,scope,planeId}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};

const as=who=>{globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'})};
async function post(fn,who,body){
 as(who);
 const r=await api[fn](new Request('https://test.local/api/'+fn,{method:'POST',headers:{origin:'https://test.local','Content-Type':'application/json'},body:JSON.stringify(body)}));
 return {status:r.status,json:await r.json()};
}
async function programRow(id){return db.prepare('SELECT state,reviewed_by,approved_by,etag FROM program_revisions WHERE id=?').bind(id).first()}
async function stepJobs(id){
 const rows=(await db.prepare("SELECT code,state,data FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND code LIKE ?").bind(scope,'approval-step-job:program:'+id+':%').all()).results;
 return rows.map(r=>({code:r.code,state:r.state,data:JSON.parse(r.data)}));
}
async function stepIncident(id){return db.prepare("SELECT state,data FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?").bind(scope,'approval-step:program:'+id).first()}
async function signoffs(id){const b=await db.prepare("SELECT data FROM approval_bindings WHERE workspace_id=? AND entity='program' AND target_id=? ORDER BY rowid DESC LIMIT 1").bind(scope,id).first();return b?(JSON.parse(b.data).signoffs||[]):[]}
async function mine(who){as(who);const r=await api.myApprovals(new Request('https://test.local/api/approvals/mine'));return (await r.json()).keys}
async function inboxOf(who){as(who);const r=await api.inbox(new Request('https://test.local/api/notifications/inbox'));return r.json()}
async function readAs(who,ids){as(who);const r=await api.inboxRead(new Request('https://test.local/api/notifications/inbox',{method:'POST',headers:{origin:'https://test.local','Content-Type':'application/json'},body:JSON.stringify({ids})}));return r.status}
async function managed(who){as(who);const r=await api.myApprovals(new Request('https://test.local/api/approvals/mine'));return (await r.json()).managed}
async function openInbox(id){const rows=(await db.prepare("SELECT state,data FROM extension_items WHERE workspace_id=? AND kind='user_notification' AND json_extract(data,'$.entity')='program' AND json_extract(data,'$.targetId')=? AND state='open'").bind(scope,id).all()).results;return rows.map(r=>({state:r.state,...JSON.parse(r.data)}))}
const makeProgram=code=>({
 code,name:'SYN '+code,revision:'01',sourceReference:'SYN-AMP',sourceRevision:'01',effectiveDate:'2026-01-01',approvalReference:'SYN-APP-'+code,aircraftIds:[planeId],
 tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],allAircraft:true,first:{hours:100,cycles:'',calendar:'',unit:'months'},repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],notes:''
});
const setPolicy=(approvers,previousId)=>post('settingsWrite','admin',{kind:'approval',code:'program',previousId,data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,mode:'three_person',changeReason:'SYNTHETIC ordered approver policy run',approvers}});

try{
 // Two-step chain: reviewer then approver.
 const policy=await setPolicy(['reviewer','approver'],null);
 eq(policy.status,200,'ordered policy saved');

 const p1=(await post('program','planner',{action:'save',data:makeProgram('ORD-2')})).json.id;
 let r=await programRow(p1);
 await post('program','planner',{action:'submit',id:p1,etag:r.etag});
 r=await programRow(p1);
 eq(r.state,'submitted','program submitted');
 eq((await signoffs(p1)).map(s=>s.action),['submit'],'sign-off log records the submit');

 // Submit queues only the first named approver.
 let jobs=await stepJobs(p1);
 eq(jobs.length,1,'one job after submit');
 eq(jobs[0].state,'queued','first job is queued');
 eq(jobs[0].data.recipientId,'reviewer','first job goes to the first approver');
 eq((await stepIncident(p1)).state,'open','step incident is open');
 eq((await openInbox(p1)).map(n=>n.userId),['reviewer'],'submit queues one in-app notification for the first approver');
 eq(await mine('reviewer'),[{targetId:p1,action:'review'}],'first approver sees the review action without a role check');
 eq(await mine('approver'),[],'second approver has no action while the first step is pending');
 eq(await mine('planner'),[],'a user outside the list gets no approval action');
 const reviewerInbox=await inboxOf('reviewer'),approverInbox=await inboxOf('approver'),plannerInbox=await inboxOf('planner');
 eq(reviewerInbox.items.map(i=>i.targetId),[p1],'the bell of the next approver holds this record');
 eq(reviewerInbox.unread,1,'the step is unread for its owner');
 eq(approverInbox.items.length,0,'the second approver gets no notification before their turn');
 eq(plannerInbox.items.length,0,'a user outside the list gets no notification');
 eq(await managed('planner'),[p1],'the record is flagged as a named-approver record');
 eq(await readAs('approver',[reviewerInbox.items[0].id]),200,'another user cannot mark the step read');
 eq((await inboxOf('reviewer')).unread,1,'the owner still sees the step as unread');
 eq(await readAs('reviewer',[reviewerInbox.items[0].id]),200,'the owner marks the step read');
 eq((await inboxOf('reviewer')).unread,0,'the owner read state is stored');

 // The second approver cannot jump the queue.
 eq((await post('program','approver',{action:'review',id:p1,etag:r.etag})).status,403,'second approver cannot review first');
 eq((await post('program','approver',{action:'approve',id:p1,etag:r.etag})).status,403,'second approver cannot approve first');

 // The first approver moves it to reviewed and queues the second.
 eq((await post('program','reviewer',{action:'review',id:p1,etag:r.etag})).status,200,'first approver reviews');
 r=await programRow(p1);
 eq(r.state,'reviewed','state advanced to reviewed');
 eq(r.reviewed_by,'reviewer','first approver recorded');
 eq((await signoffs(p1)).map(s=>s.action),['submit','review'],'sign-off log records the first review');
 eq((await signoffs(p1))[1].userId,'reviewer','sign-off log names the first approver');
 jobs=await stepJobs(p1);
 eq(jobs.find(j=>j.state==='queued').data.recipientId,'approver','next job goes to the second approver');
 ok(jobs.filter(j=>j.state==='cancelled').length>=1,'previous queued job cancelled');
 eq((await openInbox(p1)).map(n=>n.userId).sort(),['approver','planner'],'the in-app notification moves to the second approver and notifies the requester');
 eq(await mine('approver'),[{targetId:p1,action:'approve'}],'second approver sees the approve action');
 eq(await mine('reviewer'),[],'first approver has no action after the review');
 eq((await inboxOf('approver')).items.map(i=>i.targetId),[p1],'the bell moves to the second approver');
 eq((await inboxOf('reviewer')).unread,0,'the first approver has no unread step after the review');

 // The first approver cannot approve in place of the second.
 eq((await post('program','reviewer',{action:'approve',id:p1,etag:r.etag})).status,403,'first approver cannot approve next');
 eq((await post('program','approver',{action:'approve',id:p1,etag:r.etag})).status,200,'second approver approves');
 r=await programRow(p1);
 eq(r.state,'approved','program approved');
 eq(r.approved_by,'approver','second approver recorded');
 eq((await signoffs(p1)).map(s=>s.action),['submit','review','approve'],'sign-off log records the final approval');
 eq((await signoffs(p1))[2].userId,'approver','sign-off log names the final approver');
 eq((await stepIncident(p1)).state,'resolved','step incident resolved on final approval');
 eq((await stepJobs(p1)).filter(j=>j.state==='queued').length,0,'no job left queued after approval');
 eq((await openInbox(p1)).map(n=>n.userId).sort(),['planner','reviewer'],'final approval leaves informational notifications for requester and previous approvers');
 eq(await mine('approver'),[],'no approval action remains after final approval');

 // One-user chain: the single approver approves in one step.
 const single=await setPolicy(['reviewer'],policy.json.id);
 eq(single.status,200,'single-approver policy saved');
 const p3=(await post('program','planner',{action:'save',data:makeProgram('ORD-1')})).json.id;
 let r3=await programRow(p3);
 await post('program','planner',{action:'submit',id:p3,etag:r3.etag});
 r3=await programRow(p3);
 eq(await mine('reviewer'),[{targetId:p3,action:'approve'}],'single approver sees approve on a submitted record');
 eq((await post('program','reviewer',{action:'review',id:p3,etag:r3.etag})).status,409,'single approver cannot send a separate review step');
 eq((await post('program','reviewer',{action:'approve',id:p3,etag:r3.etag})).status,200,'single approver approves in one step');
 r3=await programRow(p3);
 eq(r3.state,'approved','single approver reaches final approval');

 // Three-step chain: reviewer, reviewer2, approver.
 const second=await setPolicy(['reviewer','reviewer2','approver'],single.json.id);
 eq(second.status,200,'three-step policy saved');
 const p2=(await post('program','planner',{action:'save',data:makeProgram('ORD-3')})).json.id;
 let q=await programRow(p2);
 await post('program','planner',{action:'submit',id:p2,etag:q.etag});
 q=await programRow(p2);
 eq((await post('program','reviewer',{action:'review',id:p2,etag:q.etag})).status,200,'step 1 review');
 q=await programRow(p2);
 eq((await post('program','approver',{action:'review',id:p2,etag:q.etag})).status,403,'step 2 cannot be skipped');
 eq((await openInbox(p2)).map(n=>n.userId).sort(),['planner','reviewer2'],'three-step chain notifies the next reviewer and the requester');
 eq(await mine('reviewer2'),[{targetId:p2,action:'review'}],'middle approver sees a review action');
 eq((await post('program','reviewer2',{action:'review',id:p2,etag:q.etag})).status,200,'step 2 review');
 q=await programRow(p2);
 eq(await mine('approver'),[{targetId:p2,action:'approve'}],'last approver sees the approve action');
 eq((await post('program','approver',{action:'approve',id:p2,etag:q.etag})).status,200,'step 3 approval');
 q=await programRow(p2);
 eq(q.state,'approved','three-step program approved');
 eq(q.reviewed_by,'reviewer2','last reviewer recorded');

 console.log(`${checks} ordered-approver checks passed (next approver must act, skipped steps rejected, one notification job and one in-app bell notification per step, previous entries closed, final approval resolves the incident).`);
}finally{
 await f.cleanup();
}
