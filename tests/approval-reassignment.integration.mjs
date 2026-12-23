// Audited reassignment regression: frozen chain, effective actor routing, notifications and CAS.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {api,db,scope,planeId,call,row}=f;
let checks=0;
const same=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert(v,m);checks++};
const policy={
 reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],
 requireDocument:false,mode:'three_person',approvers:['reviewer','approver'],
 procedureReference:'SYN-PROC-REASSIGN',changeReason:'SYNTHETIC audited reassignment test'
};
const makeProgram=code=>({
 code,name:'SYN '+code,revision:'01',sourceReference:'SYN-AMP',sourceRevision:'01',
 effectiveDate:'2026-01-01',approvalReference:'SYN-APP-'+code,aircraftIds:[planeId],
 tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],allAircraft:true,
  first:{hours:100,cycles:'',calendar:'',unit:'months'},
  repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],
 notes:''
});
async function createProgram(code){
 const saved=await call('planner','program',{action:'save',data:makeProgram(code)});
 const id=saved.id;
 let current=await row(id,'program_revisions');
 await call('planner','program',{action:'submit',id,etag:current.etag});
 current=await row(id,'program_revisions');
 same(current.state,'submitted',code+' submitted');
 return id;
}
async function reassign(actor,id,expected,replacement,reason='SYNTHETIC documented approver unavailability'){
 const current=await row(id,'program_revisions');
 return call(actor,'reassignApprover',{action:'reassign',entity:'program',targetId:id,etag:current.etag,expectedApproverId:expected,replacementApproverId:replacement,reason});
}
async function myKeys(actor){
 return (await call(actor,'myApprovals')).keys;
}
async function rawReassign(body){
 globalThis.__headers=new Headers({'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'});
 const response=await api.reassignApprover(new Request('https://test.local/api/approvals/reassign',{
  method:'POST',headers:{origin:'https://test.local','Content-Type':'application/json'},body:JSON.stringify(body)
 }));
 return {status:response.status,body:await response.json()};
}

try{
 await call('admin','settingsWrite',{kind:'approval',code:'program',previousId:null,data:policy});

 // The management queue is available only to workspace governance actors.
 await call('reviewer2','reassignmentQueue',undefined,403);
 const initialQueue=await call('owner','reassignmentQueue');
 ok(Array.isArray(initialQueue.pending)&&Array.isArray(initialQueue.members),'owner can load pending named approvals and active replacement candidates');

 // Reassign both stages of a named chain while preserving the original frozen policy.
 const p1=await createProgram('REASSIGN-TWO-STEPS');
 let current=await row(p1,'program_revisions');
 same(await myKeys('reviewer'),[{targetId:p1,action:'review'}],'original reviewer sees first step');
 const first=await reassign('owner',p1,'reviewer','reviewer2');
 ok(first.ok,'workspace owner can reassign the pending approver');
 let binding=await db.prepare("SELECT data FROM approval_bindings WHERE workspace_id=? AND entity='program' AND target_id=? ORDER BY rowid DESC LIMIT 1").bind(scope,p1).first();
 let frozen=JSON.parse(binding.data);
 same(frozen.approvers,['reviewer','approver'],'original frozen chain remains unchanged');
 same(frozen.reassignments.length,1,'first reassignment event appended');
 same([frozen.reassignments[0].fromApproverId,frozen.reassignments[0].toApproverId,frozen.reassignments[0].stepIndex],['reviewer','reviewer2',0],'first event identifies original actor, replacement and step');
 same(await myKeys('reviewer'),[],'former approver no longer sees the pending action');
 same(await myKeys('reviewer2'),[{targetId:p1,action:'review'}],'replacement sees the pending review');
 let jobs=(await db.prepare("SELECT state,data FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND json_extract(data,'$.targetId')=?").bind(scope,p1).all()).results.map(r=>({...r,data:JSON.parse(r.data)}));
 ok(jobs.some(j=>j.data.recipientId==='reviewer'&&j.state==='cancelled'),'old pending notification is cancelled');
 ok(jobs.some(j=>j.data.recipientId==='reviewer2'&&j.state==='queued'),'replacement receives a queued notification');
 const audit=(await db.prepare("SELECT action FROM audit WHERE owner=? AND action LIKE ?").bind(scope,'%'+frozen.reassignments[0].eventId+'%').all()).results;
 same(audit.length,1,'reassignment is written to the append-only audit log');

 // The named replacement may act even without a reviewer role: the frozen chain is
 // the authority for this specific step, while membership must still be active.
 current=await row(p1,'program_revisions');
 await call('reviewer2','program',{action:'review',id:p1,etag:current.etag});
 current=await row(p1,'program_revisions');
 same([current.state,current.reviewed_by],['reviewed','reviewer2'],'replacement can complete the assigned review');

 // A completed reviewer cannot be reassigned into the next step.
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p1,etag:current.etag,expectedApproverId:'reviewer2',
  replacementApproverId:'admin',reason:'SYNTHETIC attempt to reuse completed reviewer'
 },409);
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p1,etag:current.etag,expectedApproverId:'approver',
  replacementApproverId:'reviewer2',reason:'SYNTHETIC attempt to reuse prior signoff actor'
 },409);

 // Reassign the second step to an administrator who is not a prior contributor.
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p1,etag:current.etag,expectedApproverId:'approver',
  replacementApproverId:'admin',reason:'SYNTHETIC second-step approver unavailable'
 });
 current=await row(p1,'program_revisions');
 same(await myKeys('approver'),[],'former final approver no longer sees the action');
 same(await myKeys('admin'),[{targetId:p1,action:'approve'}],'new final approver sees the action');
 await call('approver','program',{action:'approve',id:p1,etag:current.etag},403);
 await call('admin','program',{action:'approve',id:p1,etag:current.etag});
 current=await row(p1,'program_revisions');
 same(current.state,'approved','replacement final approver can complete the chain');
 binding=await db.prepare("SELECT data FROM approval_bindings WHERE workspace_id=? AND entity='program' AND target_id=? ORDER BY rowid DESC LIMIT 1").bind(scope,p1).first();
 frozen=JSON.parse(binding.data);
 same(frozen.approvers,['reviewer','approver'],'final binding still preserves original approvers');
 same(frozen.reassignments.map(e=>[e.stepIndex,e.fromApproverId,e.toApproverId]),[[0,'reviewer','reviewer2'],[1,'approver','admin']],'both reassignment events are retained in order');

 // Only owner/admin governance actors may reassign. Submitters, inactive members,
 // duplicate chain members, short reasons and stale expected actors are rejected.
 const p2=await createProgram('REASSIGN-VALIDATION');
 current=await row(p2,'program_revisions');
 await call('reviewer2','reassignApprover',{
  action:'reassign',entity:'program',targetId:p2,etag:current.etag,expectedApproverId:'reviewer',
  replacementApproverId:'viewer',reason:'SYNTHETIC unauthorized actor'
 },403);
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p2,etag:current.etag,expectedApproverId:'reviewer',
  replacementApproverId:'planner',reason:'SYNTHETIC submitter cannot be replacement'
 },409);
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p2,etag:current.etag,expectedApproverId:'reviewer',
  replacementApproverId:'approver',reason:'SYNTHETIC duplicate chain member'
 },409);
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p2,etag:current.etag,expectedApproverId:'wrong-user',
  replacementApproverId:'viewer',reason:'SYNTHETIC stale expected actor'
 },409);
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p2,etag:current.etag,expectedApproverId:'reviewer',
  replacementApproverId:'viewer',reason:'short'
 },400);
 await db.prepare("UPDATE members SET state='disabled' WHERE workspace_id=? AND user_id='viewer'").bind(scope).run();
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p2,etag:current.etag,expectedApproverId:'reviewer',
  replacementApproverId:'viewer',reason:'SYNTHETIC inactive replacement member'
 },409);
 await db.prepare("UPDATE members SET state='active' WHERE workspace_id=? AND user_id='viewer'").bind(scope).run();

 // Workspace administrators with the existing member-management permission can
 // reassign within their full aircraft scope; the named replacement may be a viewer.
 await call('admin','reassignApprover',{
  action:'reassign',entity:'program',targetId:p2,etag:current.etag,expectedApproverId:'reviewer',
  replacementApproverId:'viewer',reason:'SYNTHETIC administrator reassignment'
 });
 current=await row(p2,'program_revisions');
 same(await myKeys('viewer'),[{targetId:p2,action:'review'}],'active viewer named as replacement receives the step');
 await call('viewer','program',{action:'review',id:p2,etag:current.etag});
 current=await row(p2,'program_revisions');
 await call('approver','program',{action:'approve',id:p2,etag:current.etag});
 current=await row(p2,'program_revisions');
 same(current.state,'approved','named viewer replacement can review and original final approver can approve');

 // Two concurrent reassignment attempts against the same frozen binding and ETag:
 // exactly one compare-and-swap wins and only one event is appended.
 const p3=await createProgram('REASSIGN-CONCURRENCY');
 current=await row(p3,'program_revisions');
 const base={action:'reassign',entity:'program',targetId:p3,etag:current.etag,expectedApproverId:'reviewer',reason:'SYNTHETIC concurrent reassignment race'};
 const concurrent=await Promise.all([
  rawReassign({...base,replacementApproverId:'viewer'}),
  rawReassign({...base,replacementApproverId:'admin'})
 ]);
 same(concurrent.map(x=>x.status).sort((a,b)=>a-b),[200,409],'only one concurrent reassignment can win');
 binding=await db.prepare("SELECT data FROM approval_bindings WHERE workspace_id=? AND entity='program' AND target_id=? ORDER BY rowid DESC LIMIT 1").bind(scope,p3).first();
 frozen=JSON.parse(binding.data);
 same(frozen.reassignments.length,1,'concurrency leaves one reassignment event');
 ok(frozen.approvers.includes('reviewer'),'concurrency preserves the original frozen chain');

 // If the mutable binding payload is altered without a matching immutable audit
 // event, the workflow fails closed instead of trusting the substituted actor.
 const p4=await createProgram('REASSIGN-AUDIT-INTEGRITY');
 current=await row(p4,'program_revisions');
 await call('owner','reassignApprover',{
  action:'reassign',entity:'program',targetId:p4,etag:current.etag,
  expectedApproverId:'reviewer',replacementApproverId:'viewer',
  reason:'SYNTHETIC event used for audit integrity verification'
 });
 binding=await db.prepare("SELECT id,data FROM approval_bindings WHERE workspace_id=? AND entity='program' AND target_id=? ORDER BY rowid DESC LIMIT 1").bind(scope,p4).first();
 frozen=JSON.parse(binding.data);
 frozen.reassignments[0].reason='tampered without an audit event';
 await db.prepare('UPDATE approval_bindings SET data=? WHERE id=? AND workspace_id=?').bind(JSON.stringify(frozen),binding.id,scope).run();
 current=await row(p4,'program_revisions');
 await call('viewer','program',{action:'review',id:p4,etag:current.etag},409);
 current=await row(p4,'program_revisions');
 same(current.state,'submitted','audit mismatch blocks approval without changing workflow state');

 console.log(`${checks} audited approver reassignment checks passed (frozen chain, owner/admin gate, active replacement, step continuity, audit, notifications, effective UI actions and concurrency).`);
}finally{
 await f.cleanup();
}
