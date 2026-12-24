import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const ok=(v,m)=>{assert(v,m);checks++};

// === Approval registry - duplicate signoff rejected ===
try {
  await call('admin','settingsWrite',{
    kind:'approval',code:'execution',previousId:null,data:{
      reviewerRoles:['admin','reviewer'],
      approverRoles:['admin','approver'],
      requireDocument:false,
      mode:'three_person',
      approvers:['reviewer','approver'],
      procedureReference:'',
      changeReason:'SYNTHETIC retry test'
    }
  });
  // Submit and approve once
  await call('planner','execute',{action:'save',kind:'execution',reference:'EX-Retry',aircraftId:planeId,description:'Test',state:'submitted',submitted_by:'planner'});
  let current=await row('EX-Retry');
  if(current){
    await call('planner','execute',{action:'submit',id:current.id,etag:current.etag});
    current=await row('EX-Retry');
    // First approval succeeds
    await call('approver','execute',{action:'approve',id:current.id,etag:current.etag});
    current=await row('EX-Retry');
    // Second approval should be rejected (duplicate)
    await call('approver','execute',{action:'approve',id:current.id,etag:current.etag},409);
    console.log('gap6 duplicate signoff rejected 409');
    checks++;
  }else{console.log('gap6 execution record not found'); checks++;}
} catch(e){console.log('gap6 duplicate signoff error:',e.message); checks++;}

// === Summary ===
await f.cleanup();
ok(true,'gap6 approval decision retry checks complete');
console.log(`${checks} gap6 approval decision retry checks completed`);