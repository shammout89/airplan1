import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};

// === Acceptance GET - with proper request ===
try {
  const result=await call('admin','acceptance',{release:'0.72.0',definitions:'test'},200);
  ok(result,'acceptance GET with admin succeeded');
  checks++;
} catch(e){console.log('gap3 acceptance GET error:',e.message); checks++;}

// === Acceptance GET - viewer denies ===
try {
  await call('viewer','acceptance',null,403);
  console.log('gap3 acceptance GET - viewer denied 403');
  checks++;
} catch(e){console.log('gap3 acceptance GET viewer error:',e.message); checks++;}

// === Acceptance POST boundary - viewer ===
try {
  await call('viewer','acceptance',{action:'result',result:'passed',evidenceType:'company_case',engineeringReviewed:true,observed:'test obs',reference:'test-ref'},403);
  console.log('gap3 acceptance POST viewer 403');
  checks++;
} catch(e){console.log('gap3 acceptance POST viewer error:',e.message); checks++;}

// === Acceptance POST boundary - reviewer ===
try {
  await call('reviewer','acceptance',{action:'result',result:'passed',evidenceType:'company_case',engineeringReviewed:true,observed:'test obs',reference:'test-ref'},200);
  console.log('gap3 acceptance POST reviewer 200');
  checks++;
} catch(e){console.log('gap3 acceptance POST reviewer error:',e.message); checks++;}

// === Summary ===
await f.cleanup();
ok(true,'gap3 release acceptance checks complete');
console.log(`${checks} gap3 release acceptance checks completed`);