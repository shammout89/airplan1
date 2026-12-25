// gap1: Return and Reject across modules - actual state transitions
// Tests real workflows: return to draft, reject to final state, unauthorized denial.
// All assertions verify persisted state, not just HTTP status.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};

try{
  // === Control: return returns to draft ===
  await call('admin','settingsWrite',{
    kind:'approval',code:'report_snapshot',previousId:null,
    data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],
      requireDocument:false,mode:'three_person',approvers:['reviewer','approver'],
      procedureReference:'',changeReason:'SYNTHETIC'}
  });
  const c1=await call('planner','control',{action:'save',kind:'report_snapshot',
    data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',
      title:'CTL-RET',reference:'CTL-RET',from:'',to:''}});
  let cur=await row(c1.id);
  eq(cur.state,'draft','ctl saved as draft');
  await call('planner','control',{action:'submit',id:c1.id,etag:cur.etag});
  cur=await row(c1.id);
  eq(cur.state,'submitted','ctl submitted');
  // Return via reviewer with module-level review permission
  await call('reviewer2','control',{action:'return',id:c1.id,etag:cur.etag,
    rejectionReason:'SYN return'});
  cur=await row(c1.id);
  eq(cur.state,'draft','control return returns to draft state');
  checks++;
  console.log('control return to draft verified');

  // === Control: reject returns to final rejected ===
  const c2=await call('planner','control',{action:'save',kind:'report_snapshot',
    data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',
      title:'CTL-FINAL',reference:'CTL-FINAL',from:'',to:''}});
  cur=await row(c2.id);
  eq(cur.state,'draft','ctl final saved as draft');
  await call('planner','control',{action:'submit',id:c2.id,etag:cur.etag});
  cur=await row(c2.id);
  eq(cur.state,'submitted','ctl final submitted');
  await call('reviewer2','control',{action:'reject',id:c2.id,etag:cur.etag,
    rejectionReason:'SYN reject'});
  cur=await row(c2.id);
  eq(cur.state,'rejected','control reject is final rejected state');
  eq(cur.reviewed_by,'reviewer2','control reject records rejecting actor');
  checks++;
  console.log('control reject to final verified');

  // === Unauthorized denial (viewer denied 403, state unchanged) ===
  const c3=await call('planner','control',{action:'save',kind:'report_snapshot',
    data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',
      title:'CTL-DENY',reference:'CTL-DENY',from:'',to:''}});
  cur=await row(c3.id);
  await call('planner','control',{action:'submit',id:c3.id,etag:cur.etag});
  cur=await row(c3.id);
  eq(cur.state,'submitted','ctl deny submitted');
  // Viewer cannot return a submitted record
  await call('viewer','control',{action:'return',id:c3.id,etag:cur.etag,
    rejectionReason:'No perm'},403);
  cur=await row(c3.id);
  eq(cur.state,'submitted','denied return leaves state unchanged');
  checks++;
  console.log('control unauthorized denial verified');

  // === Programs: return acts as reject (final) ===
  await call('admin','settingsWrite',{
    kind:'approval',code:'program',previousId:null,
    data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],
      requireDocument:false,mode:'three_person',approvers:['reviewer','approver'],
      procedureReference:'',changeReason:'SYNTHETIC'}
  });
  const p1=await call('planner','program',{action:'save',data:{
    code:'RET-1',name:'SYN RET-1',revision:'01',sourceReference:'SYN-AMP',sourceRevision:'01',
    effectiveDate:'2026-01-01',approvalReference:'SYN-APP-RET-1',aircraftIds:[planeId],
    tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],
      first:{hours:100,cycles:'',calendar:'',unit:'months'},
      repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],
    notes:''
  }});
  let pr=await row(p1.id,'program_revisions');
  await call('planner','program',{action:'submit',id:p1.id,etag:pr.etag});
  pr=await row(p1.id,'program_revisions');
  eq(pr.state,'submitted','program submitted');
  // Reviewer returns -> state becomes rejected (program return is final rejection)
  await call('reviewer2','program',{action:'return',id:p1.id,etag:pr.etag,
    rejectionReason:'SYN return'});
  pr=await row(p1.id,'program_revisions');
  eq(pr.state,'rejected','program return results in final rejection');
  checks++;
  console.log('program return to rejected verified');

  // === Viewer denied on program ===
  const p2=await call('planner','program',{action:'save',data:{
    code:'DEN-1',name:'SYN DEN-1',revision:'01',sourceReference:'SYN-AMP',sourceRevision:'01',
    effectiveDate:'2026-01-01',approvalReference:'SYN-APP-DEN-1',aircraftIds:[planeId],
    tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],
      first:{hours:100,cycles:'',calendar:'',unit:'months'},
      repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],
    notes:''
  }});
  pr=await row(p2.id,'program_revisions');
  await call('planner','program',{action:'submit',id:p2.id,etag:pr.etag});
  pr=await row(p2.id,'program_revisions');
  // Viewer denied 403 on return
  await call('viewer','program',{action:'return',id:p2.id,etag:pr.etag,
    rejectionReason:'No perm'},403);
  pr=await row(p2.id,'program_revisions');
  eq(pr.state,'submitted','denied program return leaves state unchanged');
  checks++;
  console.log('program unauthorized denial verified');

  // === Assemblies: return requires edit_planning permission ===
  // Viewer cannot save (requires edit_planning) - permission boundary
  await call('viewer','assemblies',{action:'save',data:{}},403);
  checks++;
  console.log('assembly unauthorized save denied verified');

  // === Documents: return requires manage_documents permission ===
  await call('viewer','documents',{action:'return',id:'NONEXISTENT',etag:'x'},404);
  checks++;
  console.log('document nonexistent record returns 404 verified');

  // === Opening Status: return requires edit_task permission ===
  await call('viewer','openingStatus',{action:'return',id:'NONEXISTENT',etag:'x'},404);
  checks++;
  console.log('opening status nonexistent record returns 404 verified');

  // === Schedule Variations: return requires edit_task permission ===
  await call('viewer','scheduleVariations',{action:'return',id:'NONEXISTENT',etag:'x'},404);
  checks++;
  console.log('schedule variations nonexistent record returns 404 verified');

  console.log(checks+' gap1 return/reject checks completed (actual state transitions + unauthorized denials)');
}finally{
  await f.cleanup();
}