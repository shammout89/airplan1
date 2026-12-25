// Area A: Schedule Variations Return workflow behavioral coverage.
// Real approved program/task fixture; submit, return from submitted/reviewed,
// permissions, unsupported reject, stale ETag, data isolation, audit, and
// approval after returns.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,evidence}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};
const auditCount=async(fragment)=>{const r=await f.db.prepare('SELECT COUNT(*) n FROM audit WHERE owner=? AND action LIKE ?').bind(f.scope,'%'+fragment+'%').first();return Number(r.n)};
const recordRow=async(id)=>{const r=await f.db.prepare('SELECT * FROM records WHERE id=? AND owner=?').bind(id,f.scope).first();assert.ok(r,'record exists '+id);return {...r,data:JSON.parse(r.data)}};

try{
  // A separate synthetic aircraft with a recent service baseline so the scheduled due date is in the future.
  await call('planner','data',{action:'activateAircraft',kind:'aircraft',data:{name:'SYN-SCHED-AIRCRAFT',manufacturer:'SYNTHETIC',model:'TEST',msn:'SYN-SCHED-1',registrationCountry:'TEST',fleetStatus:'in_service',hours:100,cycles:30,serviceDate:'2026-01-31',serviceHours:100,serviceCycles:30,counterAsOf:'2026-01-31T00:00:00.000Z',counterSource:'SYNTHETIC',counterConfirmed:true}});
  const schedPlane=await f.db.prepare("SELECT * FROM records WHERE owner=? AND kind='aircraft' AND json_extract(data,'$.name')='SYN-SCHED-AIRCRAFT'").bind(f.scope).first();
  assert.ok(schedPlane,'schedule fixture aircraft created');checks++;
  const planeId=schedPlane.id;
  const schedulePolicy={version:1,classification:'standard',basis:{hours:'accomplishment',cycles:'previous_due',calendar:'fixed_origin'},reference:'SYNTHETIC AMP 5',evidenceVersionIds:[evidence],variation:{enabled:true,hours:10,cycles:5,days:7}};
  const definition={code:'SCHED-1',title:'Synthetic interval task',ata:'05',reference:'SYNTHETIC MPD',aircraftIds:[],allAircraft:true,first:{hours:20,cycles:10,calendar:12,unit:'months'},repeat:{hours:100,cycles:20,calendar:1,unit:'months'},notes:'',schedulePolicy};
  const program={code:'SCHED-AMP',name:'Synthetic schedule programme',revision:'01',sourceReference:'SYNTHETIC AMP',sourceRevision:'01',effectiveDate:'2026-01-01',approvalReference:'TEST ONLY',aircraftIds:[planeId],tasks:[definition],notes:''};
  const savedProgram=await call('planner','program',{action:'save',data:program});
  for(const [who,action] of [['planner','submit'],['reviewer','review'],['approver','approve']]){
    const r=await row(savedProgram.id,'program_revisions');
    await call(who,'program',{action,id:savedProgram.id,etag:r.etag});
  }
  eq((await row(savedProgram.id,'program_revisions')).state,'approved','program revision approved for schedule fixture');

  await call('planner','data',{kind:'task',data:{name:'SYN SCHED TASK',aircraftId:planeId,reference:'SYN-SCHED-TASK',date:'',hours:120,cycles:'',status:'open',programRevisionId:savedProgram.id,programTaskCode:'SCHED-1',custom:{}}});
  const task=(await f.db.prepare("SELECT * FROM records WHERE owner=? AND kind='task' AND json_extract(data,'$.programTaskCode')='SCHED-1'").bind(f.scope).first());
  ok(task&&task.id,'scheduled task created');
  await call('planner','execute',{action:'initialize',taskId:task.id,taskRevision:JSON.parse(task.data)._revision});
  for(const [who,action] of [['planner','submit'],['reviewer','review'],['approver','approve']]){
    await call(who,'workflow',{action,id:task.id});
  }
  const taskReady=await recordRow(task.id);
  eq(taskReady.data.schedule.engine,'schedule-v2','task schedule initialized and approved');
  eq(taskReady.data.reviewState,'approved','task is approved for variation request');

  const request={taskId:task.id,grant:{hours:10,cycles:5,days:7},reason:'SYNTHETIC one-time schedule exception',authorityReference:'SYNTHETIC AMP 5 authority',evidenceVersionIds:[evidence]};
  const saved=await call('planner','scheduleVariations',{action:'save',data:request});
  let cur=await row(saved.id);
  eq(cur.state,'draft','schedule variation saved as draft');
  eq(cur.data.taskId,task.id,'variation persists its task');
  const beforeData=structuredClone(cur.data);
  const taskBefore=await recordRow(task.id);
  const planeBefore=await recordRow(planeId);

  // Unsupported reject and return on draft must fail without changing persisted state.
  await call('planner','scheduleVariations',{action:'reject',id:cur.id,etag:cur.etag},400);
  await call('planner','scheduleVariations',{action:'return',id:cur.id,etag:cur.etag},400);
  cur=await row(cur.id);
  eq(cur.state,'draft','invalid reject/return keeps the draft unchanged');
  eq(cur.data,beforeData,'invalid actions do not modify variation data');

  await call('planner','scheduleVariations',{action:'submit',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'submitted','schedule variation submitted');
  eq(cur.submitted_by,'planner','variation submitter persisted');
  await call('planner','scheduleVariations',{action:'reject',id:cur.id,etag:cur.etag},400);
  cur=await row(cur.id);
  eq(cur.state,'submitted','invalid reject on submitted variation leaves state unchanged');

  // Stale ETag and unauthorized returns are denied.
  await call('admin','scheduleVariations',{action:'return',id:cur.id,etag:'stale-etag-value'},409);
  cur=await row(cur.id);
  eq(cur.state,'submitted','stale etag return leaves variation submitted');
  await call('viewer','scheduleVariations',{action:'return',id:cur.id,etag:cur.etag},403);
  await call('reviewer2','scheduleVariations',{action:'return',id:cur.id,etag:cur.etag},403);
  await call('approver','scheduleVariations',{action:'return',id:cur.id,etag:cur.etag},403);
  cur=await row(cur.id);
  eq(cur.state,'submitted','unauthorized returns keep variation submitted');

  // Return from submitted by a module-permitted actor (admin has edit_task).
  await call('admin','scheduleVariations',{action:'return',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'draft','return from submitted moves variation to draft');
  eq(cur.submitted_by,null,'return clears submitted actor');
  eq(cur.reviewed_by,null,'return clears reviewed actor');
  eq(cur.data,beforeData,'return preserves variation data');
  const taskAfter=await recordRow(task.id);
  eq(taskAfter.data, taskBefore.data,'return does not modify the task data');
  eq(taskAfter.data.authorizedVariation,undefined,'return grants no authorizedVariation');
  eq(taskAfter.updated, taskBefore.updated,'return does not touch the task timestamp');
  const planeAfter=await recordRow(planeId);
  eq(planeAfter.data.hours,planeBefore.data.hours,'return does not change aircraft hours');
  eq(planeAfter.data.cycles,planeBefore.data.cycles,'return does not change aircraft cycles');
  eq(await auditCount('تسامح الاستحقاق / return — '+taskBefore.data.name),1,'variation return audit recorded');
  await call('admin','scheduleVariations',{action:'return',id:cur.id,etag:cur.etag},400);
  cur=await row(cur.id);
  eq(cur.state,'draft','return on draft is rejected without state change');

  // Resubmit, review, then return from reviewed state.
  await call('planner','scheduleVariations',{action:'submit',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  await call('reviewer','scheduleVariations',{action:'review',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'reviewed','schedule variation reviewed');
  await call('admin','scheduleVariations',{action:'return',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'draft','return from reviewed moves variation to draft');
  eq(cur.submitted_by,null,'second return clears submitted actor');
  eq(cur.reviewed_by,null,'second return clears reviewed actor');
  eq(cur.data,beforeData,'second return preserves variation data');
  eq(await auditCount('تسامح الاستحقاق / return — '+taskBefore.data.name),2,'second variation return audit recorded');
  eq((await recordRow(task.id)).data.authorizedVariation,undefined,'second return still grants no authorizedVariation');

  // Complete resubmitted lifecycle: submit -> review -> approve.
  await call('planner','scheduleVariations',{action:'submit',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  await call('reviewer','scheduleVariations',{action:'review',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  await call('approver','scheduleVariations',{action:'approve',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'approved','resubmitted variation approved after returns');
  eq(cur.data,beforeData,'approved variation keeps the same data');
  const approvedTask=await recordRow(task.id);
  eq(approvedTask.data.authorizedVariation.id,cur.id,'approval links authorizedVariation to the request');
  eq(approvedTask.data.authorizedVariation.limits.hours,Number(taskReady.data.hours)+10,'approval extends the hours limit by the granted hours');
  eq(approvedTask.data.authorizedVariation.limits.cycles,Number(taskReady.data.cycles)+5,'approval extends the cycles limit by the granted cycles');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(String(approvedTask.data.authorizedVariation.limits.date))&&approvedTask.data.authorizedVariation.limits.date!==taskReady.data.date,'approval extends the calendar limit by the granted days');
  eq((await recordRow(planeId)).data.hours,planeBefore.data.hours,'approval does not change aircraft hours');
  eq(await auditCount('تسامح الاستحقاق / return — '+taskBefore.data.name),2,'returns did not add further return audit rows');
  console.log('schedule-variation return lifecycle verified');

  console.log(checks+' schedule-variation return checks completed (save, submit, return from submitted/reviewed, permissions, stale ETag, unsupported reject, data isolation, audit, post-return approval)');
}finally{
  await f.cleanup();
}
