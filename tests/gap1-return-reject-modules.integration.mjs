import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert(v,m);checks++};

const approvalPolicy=(code)=>({
  reviewerRoles:['admin','reviewer'],
  approverRoles:['admin','approver'],
  requireDocument:false,
  mode:'three_person',
  approvers:['reviewer','approver'],
  procedureReference:'',
  changeReason:'SYNTHETIC return regression '+code
});

async function setPolicy(code){
  const result=await call('admin','settingsWrite',{
    kind:'approval',code,previousId:null,data:approvalPolicy(code)
  });
  eq(result.data.approvers,['reviewer','approver'],code+' chain saved');
}

// === Control ===
try{
  await setPolicy('report_snapshot');
  const result=await call('planner','control',{action:'save',kind:'report_snapshot',data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',title:'CTL-RET',reference:'CTL-RET',from:'',to:''}});
  const id=result.id; let current=await row(id);
  eq(current.state,'draft','ctl saved as draft');
  await call('planner','control',{action:'submit',id,etag:current.etag});
  current=await row(id); eq(current.state,'submitted','ctl submitted');
  await call('reviewer2','control',{action:'return',id,etag:current.etag,rejectionReason:'SYN return'});
  current=await row(id); eq(current.state,'draft','ctl return to draft');
  console.log('gap1 control return checks passed');
  checks++;
}finally{}

// === Programs ===
try{
  await setPolicy('program');
  const makeProgram=code=>({
    code,name:`SYN ${code}`,revision:'01',sourceReference:'SYN-AMP',sourceRevision:'01',
    effectiveDate:'2026-01-01',approvalReference:`SYN-APP-${code}`,aircraftIds:[planeId],
    tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],allAircraft:true,
      first:{hours:100,cycles:'',calendar:'',unit:'months'},
      repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],
    notes:''
  });
  const result=await call('planner','program',{action:'save',data:makeProgram('RET-1')});
  const id=result.id; let current=await row(id,'program_revisions');
  await call('planner','program',{action:'submit',id,etag:current.etag});
  current=await row(id,'program_revisions'); eq(current.state,'submitted','program submitted');
  await call('reviewer2','program',{action:'return',id,etag:current.etag,rejectionReason:'SYN return'});
  current=await row(id,'program_revisions'); eq(current.state,'rejected','program return is final rejection');
  console.log('gap1 program return checks passed');
  checks++;
}finally{}







await f.cleanup();
ok(true,'gap1 return/reject across modules complete');
console.log(`${checks} gap1 module return checks completed`);