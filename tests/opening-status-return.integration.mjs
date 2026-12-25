// Area A: Opening Status Return workflow behavioral coverage.
// Real persisted program/task/opening-status fixtures; submit, return from submitted
// and reviewed states, permissions, invalid actions, stale ETag, business-data
// isolation, audit, and completion after returns.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId,evidence}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};
const auditCount=async(fragment)=>{const r=await f.db.prepare('SELECT COUNT(*) n FROM audit WHERE owner=? AND action LIKE ?').bind(f.scope,'%'+fragment+'%').first();return Number(r.n)};
const recordRow=async(id)=>{const r=await f.db.prepare('SELECT * FROM records WHERE id=? AND owner=?').bind(id,f.scope).first();assert.ok(r,'record exists '+id);return {...r,data:JSON.parse(r.data)}};

try{
  const schedulePolicy={version:1,classification:'standard',basis:{hours:'accomplishment',cycles:'previous_due',calendar:'fixed_origin'},reference:'SYNTHETIC AMP 5',evidenceVersionIds:[evidence],variation:{enabled:false,hours:0,cycles:0,days:0}};
  const definition={code:'OPEN-1',title:'Synthetic opening task',ata:'05',reference:'SYNTHETIC MPD',aircraftIds:[],allAircraft:true,first:{hours:100,cycles:null,calendar:null,unit:'days'},repeat:{hours:100,cycles:null,calendar:null,unit:'days'},notes:'',schedulePolicy};
  const program={code:'OPEN-AMP',name:'Synthetic opening programme',revision:'01',sourceReference:'SYNTHETIC AMP',sourceRevision:'01',effectiveDate:'2026-01-01',approvalReference:'TEST ONLY',aircraftIds:[planeId],tasks:[definition],notes:''};
  const savedProgram=await call('planner','program',{action:'save',data:program});
  for(const [who,action] of [['planner','submit'],['reviewer','review'],['approver','approve']]){
    const r=await row(savedProgram.id,'program_revisions');
    await call(who,'program',{action,id:savedProgram.id,etag:r.etag});
  }
  eq((await row(savedProgram.id,'program_revisions')).state,'approved','program revision approved for opening fixture');

  await call('planner','data',{kind:'task',data:{name:'SYN OPEN TASK',aircraftId:planeId,reference:'SYN-OPEN-TASK',date:'',hours:1100,cycles:'',status:'open',programRevisionId:savedProgram.id,programTaskCode:'OPEN-1'}});
  const task=(await f.db.prepare("SELECT * FROM records WHERE owner=? AND kind='task' AND json_extract(data,'$.programTaskCode')='OPEN-1'").bind(f.scope).first());
  ok(task&&task.id,'opening task created');
  eq(JSON.parse(task.data).schedule,undefined,'opening task has no initialized schedule yet');

  const openingData={taskId:task.id,ordinal:3,reference:'SYN OPENING RETURN',lastDone:{date:'2026-11-01',hours:900,cycles:490},previousDue:{hours:'',cycles:'',date:''},nextDue:{hours:1000,cycles:'',date:''},evidenceVersionIds:[evidence],notes:'Synthetic opening return coverage'};
  const saved=await call('planner','openingStatus',{action:'save',data:openingData});
  let cur=await row(saved.id);
  eq(cur.state,'draft','opening status saved as draft');
  eq(cur.data.reference,'SYN OPENING RETURN','opening status persisted its reference');
  eq(cur.submitted_by,null,'new opening status has no submitter');
  const beforeData=structuredClone(cur.data);
  const taskBefore=await recordRow(task.id);
  const planeBefore=await recordRow(planeId);

  // Invalid reject action is not supported and must leave draft state unchanged.
  await call('planner','openingStatus',{action:'return',id:cur.id,etag:cur.etag},400);
  await call('planner','openingStatus',{action:'reject',id:cur.id,etag:cur.etag},400);
  cur=await row(cur.id);
  eq(cur.state,'draft','invalid return/reject keeps the draft unchanged');
  eq(cur.data,beforeData,'invalid actions do not modify stored opening data');

  // Submit to reviewer.
  await call('planner','openingStatus',{action:'submit',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'submitted','opening status submitted');
  eq(cur.submitted_by,'planner','submitted actor persisted');

  // Stale ETag and unauthorized returns must fail without changing state.
  await call('admin','openingStatus',{action:'return',id:cur.id,etag:'stale-etag-value'},409);
  cur=await row(cur.id);
  eq(cur.state,'submitted','stale etag return leaves state submitted');
  await call('viewer','openingStatus',{action:'return',id:cur.id,etag:cur.etag},403);
  await call('reviewer2','openingStatus',{action:'return',id:cur.id,etag:cur.etag},403);
  await call('approver','openingStatus',{action:'return',id:cur.id,etag:cur.etag},403);
  cur=await row(cur.id);
  eq(cur.state,'submitted','unauthorized returns keep state submitted');
  eq(cur.submitted_by,'planner','unauthorized returns keep submitter');

  // Return from submitted state by a module-permitted actor (admin has edit_task).
  await call('admin','openingStatus',{action:'return',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'draft','return from submitted moves opening status to draft');
  eq(cur.submitted_by,null,'return from submitted clears submitter');
  eq(cur.reviewed_by,null,'return from submitted has no reviewer');
  eq(cur.data,beforeData,'return preserves opening-status data exactly');
  eq((await recordRow(task.id)).data,taskBefore.data,'return does not modify the linked task');
  eq((await recordRow(task.id)).updated,taskBefore.updated,'return does not touch the linked task timestamp');
  eq((await recordRow(planeId)).data,planeBefore.data,'return does not modify aircraft counters/data');
  eq(await auditCount('حالة افتتاحية / return'),1,'return audit recorded once');
  await call('planner','openingStatus',{action:'return',id:cur.id,etag:cur.etag},400);
  cur=await row(cur.id);
  eq(cur.state,'draft','return on draft is rejected without changing state');

  // Resubmit, review, then return from reviewed state.
  await call('planner','openingStatus',{action:'submit',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  await call('reviewer','openingStatus',{action:'review',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'reviewed','opening status reviewed');
  eq(cur.reviewed_by,'reviewer','review actor persisted');
  await call('admin','openingStatus',{action:'return',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'draft','return from reviewed moves opening status to draft');
  eq(cur.submitted_by,null,'return from reviewed clears submitter');
  eq(cur.reviewed_by,null,'return from reviewed clears reviewer');
  eq(cur.data,beforeData,'return from reviewed preserves opening-status data');
  eq(await auditCount('حالة افتتاحية / return'),2,'second return audit recorded');
  eq((await recordRow(task.id)).data,taskBefore.data,'second return still does not modify the task');

  // Complete the resubmitted lifecycle to prove return did not damage business state.
  await call('planner','openingStatus',{action:'submit',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  await call('reviewer','openingStatus',{action:'review',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  await call('approver','openingStatus',{action:'approve',id:cur.id,etag:cur.etag});
  cur=await row(cur.id);
  eq(cur.state,'approved','resubmitted opening status approved after returns');
  eq(cur.data,beforeData,'approved opening status keeps the same imported data');
  const imported=await recordRow(task.id);
  eq(imported.data.hours,1000,'approval imports the opening counter limit into the task');
  eq(imported.data.openingStatusId,cur.id,'task links the approved opening status');
  eq(imported.data.schedule.opening.sourceId,cur.id,'task schedule links the opening source');
  eq(await auditCount('حالة افتتاحية / return'),2,'returns did not add further return audit rows');
  console.log('opening-status return lifecycle verified');

  console.log(checks+' opening-status return checks completed (save, submit, return from submitted/reviewed, permissions, stale ETag, invalid reject, data isolation, audit, post-return approval)');
}finally{
  await f.cleanup();
}
