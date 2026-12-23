// Regression coverage for the product-owner decision to preserve current module-specific
// return/reject permissions, including actors who are not in the frozen named-approver chain.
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
  changeReason:'SYNTHETIC Phase B return/reject regression policy '+code
});
const makeProgram=code=>({
  code,name:'SYN '+code,revision:'01',sourceReference:'SYN-AMP',sourceRevision:'01',
  effectiveDate:'2026-01-01',approvalReference:'SYN-APP-'+code,aircraftIds:[planeId],
  tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],allAircraft:true,
    first:{hours:100,cycles:'',calendar:'',unit:'months'},
    repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],
  notes:''
});
async function setPolicy(code){
  const result=await call('admin','settingsWrite',{
    kind:'approval',code,previousId:null,data:approvalPolicy(code)
  });
  eq(result.data.approvers,['reviewer','approver'],code+' named approver chain saved');
}
async function createProgram(code){
  const result=await call('planner','program',{action:'save',data:makeProgram(code)});
  const id=result.id;
  let current=await row(id,'program_revisions');
  await call('planner','program',{action:'submit',id,etag:current.etag});
  current=await row(id,'program_revisions');
  eq(current.state,'submitted',code+' submitted');
  return id;
}
const makeSnapshot=code=>({
  aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',
  title:'SYN '+code,reference:'SYN-REPORT-'+code,from:'',to:''
});
async function createSnapshot(code){
  const result=await call('planner','control',{action:'save',kind:'report_snapshot',data:makeSnapshot(code)});
  const id=result.id;
  let current=await row(id);
  eq(current.state,'draft',code+' report snapshot saved as draft');
  await call('planner','control',{action:'submit',id,etag:current.etag});
  current=await row(id);
  eq(current.state,'submitted',code+' report snapshot submitted');
  return id;
}

try{
  // Program return is a final rejection in this module. A reviewer with the existing
  // review permission can do it even when not named in the frozen chain.
  await setPolicy('program');
  const p1=await createProgram('RET-NAMED-CHAIN');
  let current=await row(p1,'program_revisions');
  const returned=await call('reviewer2','program',{
    action:'return',id:p1,etag:current.etag,
    rejectionReason:'SYNTHETIC reviewer with module review permission'
  });
  eq(returned.ok,true,'non-named reviewer can return/reject a program');
  current=await row(p1,'program_revisions');
  eq(current.state,'rejected','program return keeps its current rejected state semantics');
  eq(current.data.rejectedBy,'reviewer2','non-named reviewer is recorded as the rejecting actor');

  // Reopen remains restricted to the submitter (or workspace owner) and edit_program.
  eq((await call('reviewer2','program',{action:'reopen',id:p1,etag:current.etag},403)).error!==undefined,true,
    'non-submitter reviewer cannot reopen the rejected program');
  await call('planner','program',{action:'reopen',id:p1,etag:current.etag});
  current=await row(p1,'program_revisions');
  eq(current.state,'draft','submitter can reopen their rejected program');
  eq(current.submitted_by,null,'reopen clears the submitted actor');

  // A viewer outside the named chain and without module permission remains denied.
  const p2=await createProgram('RET-DENIED');
  current=await row(p2,'program_revisions');
  await call('viewer','program',{action:'return',id:p2,etag:current.etag,rejectionReason:'No permission'},403);
  current=await row(p2,'program_revisions');
  eq(current.state,'submitted','denied program return leaves the record unchanged');

  // Control records preserve both return-to-draft and final reject as separate actions.
  await setPolicy('report_snapshot');
  const c1=await createSnapshot('RETURN-TO-DRAFT');
  current=await row(c1);
  await call('reviewer2','control',{action:'return',id:c1,etag:current.etag,rejectionReason:'SYNTHETIC module reviewer return'});
  current=await row(c1);
  eq(current.state,'draft','control return still returns the record to draft');

  const c2=await createSnapshot('FINAL-REJECT');
  current=await row(c2);
  await call('reviewer2','control',{action:'reject',id:c2,etag:current.etag,rejectionReason:'SYNTHETIC module reviewer reject'});
  current=await row(c2);
  eq(current.state,'rejected','control reject remains a final rejection');
  eq(current.reviewed_by,'reviewer2','control records the non-named rejecting actor in the workflow actor field');

  const c3=await createSnapshot('RETURN-DENIED');
  current=await row(c3);
  await call('viewer','control',{action:'return',id:c3,etag:current.etag,rejectionReason:'No permission'},403);
  current=await row(c3);
  eq(current.state,'submitted','denied control return leaves the record unchanged');

  ok(true,'return/reject actions are authorized by the existing module permissions, not the named-approver position');
  console.log(`${checks} return/reject permission regression checks passed (non-named reviewer, viewer denial, program reopen ownership, control return-to-draft, and final reject).`);
}finally{
  await f.cleanup();
}
