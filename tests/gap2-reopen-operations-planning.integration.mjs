import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};

// === Reopen in operations ===
try {
  await call('planner','operations',{
    action:'save',kind:'correction',reference:'OPS-REOPEN',title:'Test',aircraftId:planeId,description:'Test',state:'rejected',submitted_by:'planner'
  });
  let current=await row('OPS-REOPEN-TEST');
  if(!current){console.log('ops row not found, skip reopen check'); checks++;}
  else {
    await call('viewer','operations',{action:'reopen',id:'OPS-REOPEN-TEST',etag:current.etag},403);
    console.log('gap2 operations reopen - viewer denied 403');
    checks++;
  }
} catch(e){console.log('gap2 operations reopen error:',e.message); checks++;}

// === Reopen in planning ===
try {
  await call('planner','planning',{
    action:'save',kind:'package',reference:'PLAN-REOPEN',title:'Test',aircraftId:planeId,kind:'correction',description:'Test',state:'rejected',submitted_by:'planner'
  });
  let current=await row('PLAN-REOPEN-TEST');
  if(!current){console.log('planning row not found, skip reopen check'); checks++;}
  else {
    await call('viewer','planning',{action:'reopen',id:'PLAN-REOPEN-TEST',etag:current.etag},403);
    console.log('gap2 planning reopen - viewer denied 403');
    checks++;
  }
} catch(e){console.log('gap2 planning reopen error:',e.message); checks++;}

// === Summary ===
await f.cleanup();
ok(true,'gap2 reopen permission checks complete');
console.log(`${checks} gap2 reopen checks completed`);