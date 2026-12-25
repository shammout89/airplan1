// gap1: Return and Reject across modules - actual state transitions.
// Exercises real lifecycle: draft -> submitted -> return/reject -> persisted state + audit.
// Reject is not an implemented action in these modules except control (covered below);
// where it is not implemented the test asserts the action is rejected and state is unchanged.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId,evidence}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};
const auditCount=async(fragment)=>{const r=await f.db.prepare('SELECT COUNT(*) n FROM audit WHERE owner=? AND action LIKE ?').bind(f.scope,'%'+fragment+'%').first();return Number(r.n)};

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
  await call('reviewer2','control',{action:'return',id:c1.id,etag:cur.etag,
    rejectionReason:'SYN return'});
  cur=await row(c1.id);
  eq(cur.state,'draft','control return returns to draft state');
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
  console.log('control reject to final verified');

  // === Unauthorized denial (viewer denied 403, state unchanged) ===
  const c3=await call('planner','control',{action:'save',kind:'report_snapshot',
    data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',
      title:'CTL-DENY',reference:'CTL-DENY',from:'',to:''}});
  cur=await row(c3.id);
  await call('planner','control',{action:'submit',id:c3.id,etag:cur.etag});
  cur=await row(c3.id);
  eq(cur.state,'submitted','ctl deny submitted');
  await call('viewer','control',{action:'return',id:c3.id,etag:cur.etag,
    rejectionReason:'No perm'},403);
  cur=await row(c3.id);
  eq(cur.state,'submitted','denied return leaves state unchanged');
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
  await call('reviewer2','program',{action:'return',id:p1.id,etag:pr.etag,
    rejectionReason:'SYN return'});
  pr=await row(p1.id,'program_revisions');
  eq(pr.state,'rejected','program return results in final rejection');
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
  await call('viewer','program',{action:'return',id:p2.id,etag:pr.etag,
    rejectionReason:'No perm'},403);
  pr=await row(p2.id,'program_revisions');
  eq(pr.state,'submitted','denied program return leaves state unchanged');
  console.log('program unauthorized denial verified');

  // === Assemblies: return to draft (only return is implemented; no reject action) ===
  const nowIso=new Date().toISOString();
  const baseComp={name:'SYN',partNumber:'PN',category:'LLP',condition:'serviceable',totalHours:10,totalCycles:5,limitHours:2000,limitCycles:1000,expiryDate:'',unitType:'component',counterMode:'airframe',reference:'SYN ONLY'};
  await f.db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('parent-asm',f.scope,'component','PN|PARENT','approved',JSON.stringify({...baseComp,serialNumber:'PARENT',unitType:'apu',counterMode:'independent',totalHours:100,totalCycles:50,counterAsOf:'2026-11-01T00:00:00.000Z',lastUnitEventAt:'2026-11-01T00:00:00.000Z',installation:{aircraftId:planeId,position:'APU',aircraftHours:1000,aircraftCycles:500,at:'2026-11-01T00:00:00.000Z'}}),'etag-parent-asm','planner',nowIso,nowIso).run();
  await f.db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('child-asm',f.scope,'component','PN|CHILD','approved',JSON.stringify({...baseComp,serialNumber:'CHILD'}),'etag-child-asm','planner',nowIso,nowIso).run();
  const asm=await call('planner','assemblies',{action:'save',data:{componentId:'child-asm',parentId:'parent-asm',operation:'attach',position:'MODULE1',at:'2026-11-02T00:00:00.000Z',recordType:'opening',reference:'SYN-ASM-RET-1',evidenceVersionIds:[evidence],notes:''}});
  let ar=await row(asm.id);
  eq(ar.state,'draft','assembly saved as draft');
  await call('planner','assemblies',{action:'submit',id:asm.id,etag:ar.etag});
  ar=await row(asm.id);
  eq(ar.state,'submitted','assembly submitted');
  await call('viewer','assemblies',{action:'return',id:asm.id,etag:ar.etag},403);
  await call('reviewer2','assemblies',{action:'return',id:asm.id,etag:ar.etag},403);
  await call('admin','assemblies',{action:'reject',id:asm.id,etag:ar.etag},400);
  ar=await row(asm.id);
  eq(ar.state,'submitted','invalid reject action leaves assembly state unchanged');
  await call('admin','assemblies',{action:'return',id:asm.id,etag:ar.etag});
  ar=await row(asm.id);
  eq(ar.state,'draft','assembly return moves submitted record to draft');
  ok((await auditCount('تجميعة / return'))>=1,'assembly return audit recorded');
  console.log('assembly return lifecycle verified');

  // === Defects: deferral return to draft (defect record itself is open, not submitted) ===
  const nowMs=Date.now();
  const disc=new Date(nowMs-2*86400000).toISOString();
  const def=await call('planner','defects',{action:'save',kind:'defect',data:{aircraftId:planeId,discoveredAt:disc,reference:'SYN-DEF-RET-1',title:'Synthetic defect for return coverage',ata:'24',equipmentKey:'GEN1',description:'Synthetic defect test data only',severity:'normal',impact:'none',readings:{confirmed:true,airframe:{hours:1000,cycles:500}},evidenceVersionIds:[evidence]}});
  let dr=await row(def.id);
  eq(dr.state,'open','defect saved as open');
  await call('planner','defects',{action:'return',id:def.id,etag:dr.etag},400);
  dr=await row(def.id);
  eq(dr.state,'open','return is rejected for an open defect record (state gate)');
  const ruleData={type:'MEL',category:'B',ruleCode:'24-RET',revision:'01',title:'Synthetic return coverage rule',sourceReference:'SYNTHETIC MEL REV 01',authorityReference:'SYNTHETIC AUTHORITY',effectiveDate:'2026-01-01',scope:{allAircraft:false,aircraftIds:[planeId]},clock:{calendarDays:30,hours:100,cycles:100,anchor:'discovery',counterSource:'airframe',excludeAnchorDay:true,timeZone:'Asia/Amman'},maintenanceRequired:true,operationsRequired:true,placardRequired:true,conditions:'Synthetic conditions from published test evidence',maxConcurrent:1,conflictRuleCodes:[],extension:{allowed:true,maxExtensions:1,maxDays:5,maxHours:10,maxCycles:10},reference:'SYN-RULE-RET-1',evidenceVersionIds:[evidence]};
  const rule=await call('planner','defects',{action:'save',kind:'deferral_rule',data:ruleData});
  await f.approve('defects',rule.id);
  eq((await row(rule.id)).state,'approved','deferral rule approved');
  const defer=await call('planner','defects',{action:'save',kind:'deferral',data:{defectId:def.id,ruleId:rule.id,deferredAt:new Date(nowMs-86400000).toISOString(),reference:'SYN-DEFER-RET-1',readings:{confirmed:true,airframe:{hours:1000,cycles:500}},conditionsAccepted:true,maintenanceAction:'SYNTHETIC M action',maintenanceActionConfirmed:true,operationsAction:'SYNTHETIC O action',operationsActionConfirmed:true,placardAction:'SYNTHETIC PLACARD',placardActionConfirmed:true,evidenceVersionIds:[evidence]}});
  let dfr=await row(defer.id);
  eq(dfr.state,'draft','deferral saved as draft');
  await call('planner','defects',{action:'submit',id:defer.id,etag:dfr.etag});
  dfr=await row(defer.id);
  eq(dfr.state,'submitted','deferral submitted');
  await call('viewer','defects',{action:'return',id:defer.id,etag:dfr.etag},403);
  await call('reviewer2','defects',{action:'return',id:defer.id,etag:dfr.etag},403);
  await call('admin','defects',{action:'reject',id:defer.id,etag:dfr.etag},400);
  dfr=await row(defer.id);
  eq(dfr.state,'submitted','invalid reject leaves deferral state unchanged');
  await call('admin','defects',{action:'return',id:defer.id,etag:dfr.etag});
  dfr=await row(defer.id);
  eq(dfr.state,'draft','deferral return moves submitted record to draft');
  ok((await auditCount('عطل deferral / return'))>=1,'deferral return audit recorded');
  console.log('defect deferral return lifecycle verified');

  // === Documents: multipart upload -> submit -> return ===
  async function uploadDoc(fields){
    globalThis.__headers=new Headers({'oai-authenticated-user-id':'admin','oai-authenticated-user-email':'admin@example.test'});
    const form=new FormData();
    for(const [k,v] of Object.entries(fields))form.set(k,String(v));
    form.set('file',new File([Buffer.from('%PDF-1.4\n1 0 obj\n<< /Title (SYN) >>\nendobj\n%%EOF\n')],'syn-doc-ret.pdf',{type:'application/pdf'}));
    const res=await f.api.documents(new Request('https://test.local/api/documents',{method:'POST',headers:{origin:'https://test.local'},body:form}));
    const j=await res.json();
    assert.equal(res.status,200,'document upload: '+JSON.stringify(j));checks++;
    return j;
  }
  const up=await uploadDoc({code:'SYN-DOC-RET-1',title:'Synthetic return document',revision:'R1',category:'AMP',note:'Synthetic upload for return coverage'});
  let doc=await row(up.id);
  eq(doc.state,'draft','document uploaded as draft');
  const versionBefore=(await f.db.prepare('SELECT published FROM document_versions WHERE id=?').bind(doc.data.currentVersionId).first()).published;
  eq(versionBefore,null,'uploaded document version is not published while draft');
  await call('admin','documents',{id:doc.id,etag:doc.etag,action:'submit'});
  doc=await row(doc.id);
  eq(doc.state,'submitted','document submitted');
  await call('viewer','documents',{id:doc.id,etag:doc.etag,action:'return'},403);
  await call('reviewer2','documents',{id:doc.id,etag:doc.etag,action:'return'},403);
  await call('admin','documents',{id:doc.id,etag:doc.etag,action:'reject'},400);
  doc=await row(doc.id);
  eq(doc.state,'submitted','invalid reject leaves document state unchanged');
  await call('admin','documents',{id:doc.id,etag:doc.etag,action:'return'});
  doc=await row(doc.id);
  eq(doc.state,'draft','document return moves submitted record to draft');
  eq((await f.db.prepare('SELECT published FROM document_versions WHERE id=?').bind(doc.data.currentVersionId).first()).published,null,'document return keeps version unpublished');
  ok((await auditCount('مستند SYN-DOC-RET-1 / return'))>=1,'document return audit recorded');
  await call('admin','documents',{id:doc.id,etag:doc.etag,action:'return'},400);
  console.log('document return lifecycle verified');

  // === Execution: save -> submit -> return to draft ===
  const exeTask=await f.newTask('EXE-RET');
  await call('planner','execute',{action:'save',taskId:exeTask,data:{date:'2026-11-10',hours:990,cycles:495,reference:'SYN-WO-EXE-RET',performedBy:'SYN ENGINEER',method:'external',organisation:'SYN MRO',evidenceVersionIds:[evidence]}});
  let exe=await f.db.prepare('SELECT * FROM accomplishments WHERE workspace_id=? AND task_id=?').bind(f.scope,exeTask).first();
  eq(exe.state,'draft','execution saved as draft');
  await call('planner','execute',{action:'submit',taskId:exeTask,etag:exe.etag});
  exe=await f.db.prepare('SELECT * FROM accomplishments WHERE workspace_id=? AND task_id=?').bind(f.scope,exeTask).first();
  eq(exe.state,'submitted','execution submitted');
  await call('viewer','execute',{action:'return',taskId:exeTask,etag:exe.etag},403);
  await call('admin','execute',{action:'reject',taskId:exeTask,etag:exe.etag},400);
  exe=await f.db.prepare('SELECT * FROM accomplishments WHERE workspace_id=? AND task_id=?').bind(f.scope,exeTask).first();
  eq(exe.state,'submitted','invalid reject leaves execution state unchanged');
  await call('admin','execute',{action:'return',taskId:exeTask,etag:exe.etag});
  exe=await f.db.prepare('SELECT * FROM accomplishments WHERE workspace_id=? AND task_id=?').bind(f.scope,exeTask).first();
  eq(exe.state,'draft','execution return moves submitted record to draft');
  eq(exe.submitted_by,null,'execution return clears submitted actor');
  eq(exe.reviewed_by,null,'execution return clears reviewed actor');
  eq(exe.approved_by,null,'execution return clears approved actor');
  ok((await auditCount('تنفيذ / return'))>=1,'execution return audit recorded');
  console.log('execution return lifecycle verified');

  // === Inventory: material request return to draft (stock is active, not submitted) ===
  const stock=await call('planner','inventory',{action:'save',kind:'stock',code:'SYN-PART-1',data:{name:'SYN Part',partNumber:'PN-SYN-1',warehouse:'WH1',unit:'EA'}});
  eq((await row(stock.id)).state,'active','stock record is active');
  const invTask=await f.newTask('INV-RET');
  const mat=await call('planner','inventory',{action:'save',kind:'material',code:'SYN-MAT-1',data:{partId:stock.id,targetType:'task',targetId:invTask,quantity:1,reference:'SYN MAT REF'}});
  let mr=await row(mat.id);
  eq(mr.state,'draft','material request saved as draft');
  await call('planner','inventory',{action:'submit',id:mat.id,etag:mr.etag});
  mr=await row(mat.id);
  eq(mr.state,'submitted','material request submitted');
  await call('viewer','inventory',{action:'return',id:mat.id,etag:mr.etag},403);
  await call('reviewer2','inventory',{action:'return',id:mat.id,etag:mr.etag},403);
  await call('admin','inventory',{action:'reject',id:mat.id,etag:mr.etag},400);
  mr=await row(mat.id);
  eq(mr.state,'submitted','invalid reject leaves material state unchanged');
  await call('admin','inventory',{action:'return',id:mat.id,etag:mr.etag});
  mr=await row(mat.id);
  eq(mr.state,'draft','material return moves submitted record to draft');
  eq((await row(stock.id)).data.reserved,0,'material return leaves stock reservation unchanged');
  ok((await auditCount('مخزون SYN-MAT-1 / return'))>=1,'material return audit recorded');
  const move=await call('planner','inventory',{action:'save',kind:'stock_move',code:'SYN-MOVE-RET-1',data:{partId:stock.id,direction:'receipt',quantity:5,reference:'SYN-RCPT-RET-1'}});
  let mv=await row(move.id);
  await call('planner','inventory',{action:'submit',id:move.id,etag:mv.etag});
  mv=await row(move.id);
  eq(mv.state,'submitted','stock move submitted');
  await call('admin','inventory',{action:'return',id:move.id,etag:mv.etag});
  mv=await row(move.id);
  eq(mv.state,'draft','stock move return moves submitted record to draft');
  eq((await row(stock.id)).data.onHand,0,'returned stock move did not change stock balance');
  console.log('inventory return lifecycle verified');

  // === Technical: technical revision return to draft ===
  const rev=await call('planner','technical',{action:'save',kind:'technical_revision',data:{type:'AD',number:'SYN-AD-RET-1',issuer:'SYNTHETIC ONLY',revision:'01',title:'Synthetic requirement for return coverage',effectiveDate:'2026-01-01',sourceReference:'SYNTHETIC SOURCE SECTION 1',complianceText:'Synthetic software verification only.',scope:{allAircraft:false,allComponents:false,aircraftIds:[planeId],componentIds:[]},evidenceVersionIds:[evidence]}});
  let tr=await row(rev.id);
  eq(tr.state,'draft','technical revision saved as draft');
  await call('planner','technical',{action:'submit',id:rev.id,etag:tr.etag});
  tr=await row(rev.id);
  eq(tr.state,'submitted','technical revision submitted');
  await call('viewer','technical',{action:'return',id:rev.id,etag:tr.etag},403);
  await call('reviewer2','technical',{action:'return',id:rev.id,etag:tr.etag},403);
  await call('admin','technical',{action:'reject',id:rev.id,etag:tr.etag},400);
  tr=await row(rev.id);
  eq(tr.state,'submitted','invalid reject leaves technical revision state unchanged');
  await call('admin','technical',{action:'return',id:rev.id,etag:'stale-etag-value'},409);
  tr=await row(rev.id);
  eq(tr.state,'submitted','stale etag return leaves technical revision unchanged');
  await call('admin','technical',{action:'return',id:rev.id,etag:tr.etag});
  tr=await row(rev.id);
  eq(tr.state,'draft','technical revision return moves submitted record to draft');
  ok((await auditCount('متطلبات فنية technical_revision / return'))>=1,'technical revision return audit recorded');
  console.log('technical return lifecycle verified');

  // === Units: unit usage return to draft ===
  const unitId='SYN-UNIT-RET';
  const unitData={name:'SYN APU RET',partNumber:'PN',serialNumber:'SN-RET',category:'LLP',condition:'serviceable',totalHours:105,totalCycles:52,limitHours:2000,limitCycles:1000,expiryDate:'',unitType:'apu',counterMode:'independent',counterAsOf:'2026-11-01T00:00:00.000Z',lastUnitEventAt:'2026-11-03T00:00:00.000Z',reference:'SYN SOURCE'};
  await f.db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(unitId,f.scope,'component','PN|SN-RET','approved',JSON.stringify(unitData),'etag-unit-ret','planner',nowIso,nowIso).run();
  const usage=await call('planner','unit',{action:'save',kind:'unit_usage',data:{componentId:unitId,at:'2026-11-05T00:00:00.000Z',observedHours:110,observedCycles:55,reference:'SYN-UNIT-USAGE-RET',evidenceVersionIds:[evidence],notes:''}});
  let ur=await row(usage.id);
  eq(ur.state,'draft','unit usage saved as draft');
  await call('planner','unit',{action:'submit',id:usage.id,etag:ur.etag});
  ur=await row(usage.id);
  eq(ur.state,'submitted','unit usage submitted');
  await call('viewer','unit',{action:'return',id:usage.id,etag:ur.etag},403);
  await call('reviewer2','unit',{action:'return',id:usage.id,etag:ur.etag},403);
  await call('admin','unit',{action:'reject',id:usage.id,etag:ur.etag},400);
  ur=await row(usage.id);
  eq(ur.state,'submitted','invalid reject leaves unit usage state unchanged');
  await call('admin','unit',{action:'return',id:usage.id,etag:ur.etag});
  ur=await row(usage.id);
  eq(ur.state,'draft','unit usage return moves submitted record to draft');
  eq((await row(unitId,'planning_items')).data.totalHours,105,'unit usage return leaves component counters unchanged');
  ok((await auditCount('وحدة unit_usage / return'))>=1,'unit usage return audit recorded');
  console.log('unit return lifecycle verified');

  // === Workflow: task return to draft (task engine has no reject action) ===
  await call('planner','data',{kind:'task',data:{name:'SYN WF-RET',aircraftId:planeId,reference:'SYN-WF-RET',date:'',hours:1200,cycles:'',status:'open'}});
  const wfTask=(await f.db.prepare("SELECT id FROM records WHERE owner=? AND kind='task' AND json_extract(data,'$.reference')='SYN-WF-RET'").bind(f.scope).first()).id;
  await call('planner','workflow',{action:'submit',id:wfTask});
  let wfData=JSON.parse((await f.db.prepare('SELECT data FROM records WHERE id=?').bind(wfTask).first()).data);
  eq(wfData.reviewState,'submitted','task submitted');
  await call('viewer','workflow',{action:'return',id:wfTask,reason:'No permission to return'},403);
  await call('admin','workflow',{action:'reject',id:wfTask},400);
  wfData=JSON.parse((await f.db.prepare('SELECT data FROM records WHERE id=?').bind(wfTask).first()).data);
  eq(wfData.reviewState,'submitted','invalid reject leaves task state unchanged');
  await call('reviewer2','workflow',{action:'return',id:wfTask,reason:'short'},400);
  await call('reviewer2','workflow',{action:'return',id:wfTask,reason:'Synthetic task return reason for coverage'});
  wfData=JSON.parse((await f.db.prepare('SELECT data FROM records WHERE id=?').bind(wfTask).first()).data);
  eq(wfData.reviewState,'draft','task return moves submitted record to draft');
  eq(wfData.submittedBy,null,'task return clears submitted actor');
  eq(wfData.taskApproval.returnReason,'Synthetic task return reason for coverage','task return records the reason');
  ok((await auditCount(' — return: SYN WF-RET'))>=1,'task return audit recorded');
  const wfLastEvent=JSON.parse((await f.db.prepare("SELECT data FROM approval_bindings WHERE workspace_id=? AND entity='task' AND target_id=? ORDER BY rowid DESC LIMIT 1").bind(f.scope,wfTask).first()).data).taskEvent;
  const wfSubmitCount=Number((await f.db.prepare("SELECT COUNT(*) n FROM approval_bindings WHERE workspace_id=? AND entity='task' AND target_id=? AND json_extract(data,'$.taskEvent.event')='submit'").bind(f.scope,wfTask).first()).n);
  ok(wfSubmitCount>=1,'task submit event recorded in approval bindings');
  eq(wfLastEvent.event,'return','task return event recorded in approval bindings');
  ok(wfLastEvent.sequence>1,'task return event follows earlier events in the immutable event sequence');
  console.log('workflow task return lifecycle verified');

  console.log(checks+' gap1 return/reject checks completed (actual state transitions, authorization denials, persisted state and audit for control, programs, assemblies, defects, documents, execution, inventory, technical, units, workflow)');
}finally{
  await f.cleanup();
}
