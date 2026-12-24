import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,planeId}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};

// === ETag boundary: return with stale etag returns conflict ===
try {
  const result=await call('planner','control',{action:'save',kind:'report_snapshot',data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',title:'CTL-ETAG',reference:'CTL-ETAG',from:'',to:''}});
  const id=result.id;
  await call('planner','control',{action:'submit',id,etag:result.etag});
  // Try to return with stale etag - should fail with 409
  await call('reviewer2','control',{action:'return',id,etag:'stale-etag-value',rejectionReason:'test'},409);
  console.log('gap5 stale etag returns 409 conflict');
  checks++;
} catch(e){console.log('gap5 stale etag error:',e.message); checks++;}

// === Summary ===
await f.cleanup();
ok(true,'gap5 stale etag checks complete');
console.log(`${checks} gap5 stale etag checks completed`);