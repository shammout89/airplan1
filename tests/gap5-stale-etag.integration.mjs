// gap5: Stale ETag and reassignment retry - actual conflict and retry tests
// Tests complete stale-evidence scenario with conflict response and retry.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};

try{
  // === Setup: create a control record and submit it ===
  await call('admin','settingsWrite',{
    kind:'approval',code:'report_snapshot',previousId:null,
    data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],
      requireDocument:false,mode:'three_person',approvers:['reviewer','approver'],
      procedureReference:'',changeReason:'SYNTHETIC'}
  });
  const c1=await call('planner','control',{action:'save',kind:'report_snapshot',
    data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',
      title:'CTL-ETAG',reference:'CTL-ETAG',from:'',to:''}});
  let cur=await row(c1.id);
  eq(cur.state,'draft','ctl saved as draft');
  await call('planner','control',{action:'submit',id:c1.id,etag:cur.etag});
  cur=await row(c1.id);
  eq(cur.state,'submitted','ctl submitted');

  // === Stale ETag: return with stale etag returns 409 conflict ===
  await call('reviewer2','control',{action:'return',id:c1.id,etag:'stale-etag-value',
    rejectionReason:'test'},409);
  checks++;
  console.log('stale etag returns 409 conflict verified');

  // === Verify state unchanged after stale attempt ===
  cur=await row(c1.id);
  eq(cur.state,'submitted','stale etag attempt leaves state unchanged');

  // === Retry with current ETag succeeds ===
  await call('reviewer2','control',{action:'return',id:c1.id,etag:cur.etag,
    rejectionReason:'SYN return after refresh'});
  cur=await row(c1.id);
  eq(cur.state,'draft','retry with current etag returns to draft');
  checks++;
  console.log('retry with current etag succeeds verified');

  console.log(checks+' gap5 stale etag checks completed');
}finally{
  await f.cleanup();
}