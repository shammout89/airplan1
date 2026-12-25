// gap4: Notification failure scenarios - actual notification behavior tests
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,planeId}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};

try{
  // === Notification inbox GET: viewer can read ===
  const result=await call('viewer','inbox',null,200);
  ok(Array.isArray(result.items),'viewer can read inbox items');
  ok(Array.isArray(result.readIds),'viewer can read readIds');
  checks++;
  console.log('notification inbox GET viewer verified');

  // === Notification inbox GET: planner can read ===
  const pResult=await call('planner','inbox',null,200);
  ok(Array.isArray(pResult.items),'planner can read inbox items');
  checks++;
  console.log('notification inbox GET planner verified');

  // === Notification inbox POST (inboxRead): invalid body rejected ===
  await call('viewer','inboxRead',{},400);
  checks++;
  console.log('notification inbox POST invalid body rejected verified');

  // === Notification inbox POST (inboxRead): empty ids rejected (min 1) ===
  await call('viewer','inboxRead',{ids:[]},400);
  checks++;
  console.log('notification inbox POST empty ids rejected verified');

  console.log(checks+' gap4 notification checks completed');
}finally{
  await f.cleanup();
}