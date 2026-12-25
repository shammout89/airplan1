// gap3: Release Acceptance specialized engine - actual workflow tests
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,planeId}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};

try{
  // === Acceptance GET: admin can read ===
  const st=await call('admin','acceptance',null,200);
  ok(typeof st==='object','acceptance GET returns state object');
  checks++;
  console.log('acceptance GET admin verified');

  // === Acceptance GET: viewer can read ===
  const vst=await call('viewer','acceptance',null,200);
  ok(typeof vst==='object','viewer can read acceptance state');
  checks++;
  console.log('acceptance GET viewer verified');

  // === Acceptance POST: viewer denied (record_acceptance required) ===
  await call('viewer','acceptance',{
    action:'result',caseId:'smoke',result:'passed',
    evidenceType:'company_case',engineeringReviewed:true,
    observed:'test observation text',reference:'test-ref'
  },403);
  checks++;
  console.log('acceptance POST viewer denied verified');

  // === Acceptance POST: invalid result code rejected (400) ===
  // Need valid release and definitions to get past the 409 guard
  await call('admin','acceptance',{
    release:st.release||'0.72.0',
    definitions:st.definitions,
    action:'result',caseId:'smoke',result:'invalid_value',
    evidenceType:'company_case',engineeringReviewed:true,
    observed:'test observation text long enough',reference:'test-ref'
  },400);
  checks++;
  console.log('acceptance POST invalid result rejected verified');

  // === Acceptance POST: short observed text rejected (400) ===
  await call('admin','acceptance',{
    release:st.release||'0.72.0',
    definitions:st.definitions,
    action:'result',caseId:'smoke',result:'passed',
    evidenceType:'company_case',engineeringReviewed:true,
    observed:'short',reference:'test-ref'
  },400);
  checks++;
  console.log('acceptance POST short observed rejected verified');

  console.log(checks+' gap3 release acceptance checks completed');
}finally{
  await f.cleanup();
}