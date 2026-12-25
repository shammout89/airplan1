// gap6: Approval decision retries and concurrency - actual workflow tests
// Tests duplicate decision rejection, state consistency, and unauthorized denial
// on a real existing record (HTTP 403), plus persisted-state immutability.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,newTask,completeTask}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};

try{
  // === Setup approval policy for execution module ===
  await call('admin','settingsWrite',{
    kind:'approval',code:'execution',previousId:null,
    data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],
      requireDocument:false,mode:'three_person',approvers:['reviewer','approver'],
      procedureReference:'',changeReason:'SYNTHETIC retry test'}
  });

  // === Task 1: fully completed → 'approved' state (for duplicate approval test) ===
  const taskId1=await newTask('EX-RETRY');
  await completeTask(taskId1,'2026-11-10');
  const execRows1=await f.db.prepare("SELECT id,etag,state FROM accomplishments WHERE task_id=?").bind(taskId1).all();
  const execId1=execRows1.results[0]?.id;
  const execEtag1=execRows1.results[0]?.etag;

  // === Retry approval on already-approved record: should be rejected ===
  // Duplicate approval should return 409 Conflict
  assert.ok(execId1, 'execution record created for duplicate test');
  checks++;
  await call('approver','execute',{action:'approve',id:execId1,taskId:taskId1,etag:execEtag1},409);
  checks++;
  console.log('duplicate approval rejected 409 verified');

  // === Task 2: only submitted → 'submitted' state (for unauthorized test) ===
  const taskId2=await newTask('EX-UNAUTH');
  await call('planner','execute',{action:'save',taskId:taskId2,data:{date:'2026-11-10',hours:990,cycles:495,reference:'SYN-UNAUTH',performedBy:'SYN ENGINEER',method:'external',organisation:'SYN MRO',evidenceVersionIds:[f.evidence]}});
  const r1=await f.db.prepare('SELECT etag FROM accomplishments WHERE task_id=?').bind(taskId2).first();
  await call('planner','execute',{action:'submit',taskId:taskId2,etag:r1.etag});
  const execRows2=await f.db.prepare("SELECT id,etag,state FROM accomplishments WHERE task_id=?").bind(taskId2).all();
  const execId2=execRows2.results[0]?.id;
  const execEtag2=execRows2.results[0]?.etag;

  // === Unauthorized: viewer cannot approve an existing record ===
  // Use a real existing execution record (not NONEXISTENT);
  // viewer role lacks 'approve' permission and is not the expected approver → 403
  assert.ok(execId2, 'execution record created for unauthorized test');
  checks++;
  await call('viewer','execute',{action:'approve',id:execId2,taskId:taskId2,etag:execEtag2},403);
  checks++;
  console.log('unauthorized approval denied 403 verified on existing record');

  // === State consistency: submitted record stays submitted after unauthorized attempt ===
  // The denied request must not change the persisted record.
  const r2=await f.db.prepare("SELECT state FROM accomplishments WHERE id=?").bind(execId2).first();
  eq(r2.state,'submitted','execution record remains submitted after unauthorized attempt');

  // === State consistency: approved record stays approved ===
  const r=await f.db.prepare("SELECT state FROM accomplishments WHERE id=?").bind(execId1).first();
  eq(r.state,'approved','execution record remains approved');

  console.log(checks+' gap6 approval retry checks completed');
}finally{
  await f.cleanup();
}