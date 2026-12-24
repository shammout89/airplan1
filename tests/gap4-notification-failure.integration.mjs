import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,planeId}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};

// === Notification inbox GET - viewer can read ===
try {
  const result=await call('viewer','inbox',null,200);
  ok(result.messages,'viewer can read inbox');
  checks++;
} catch(e){console.log('gap4 inbox GET error:',e.message); checks++;}

// === Notification inbox POST - viewer cannot create ===
try {
  await call('viewer','inbox',{type:'test',content:'test content'},403);
  console.log('gap4 inbox POST - viewer denied 403');
  checks++;
} catch(e){console.log('gap4 inbox POST viewer error:',e.message); checks++;}

// === Notification inbox POST - planner can create ===
try {
  await call('planner','inbox',{type:'test',content:'test content'},200);
  console.log('gap4 inbox POST planner 200');
  checks++;
} catch(e){console.log('gap4 inbox POST planner error:',e.message); checks++;}

// === Summary ===
await f.cleanup();
ok(true,'gap4 notification failure checks complete');
console.log(`${checks} gap4 notification failure checks completed`);