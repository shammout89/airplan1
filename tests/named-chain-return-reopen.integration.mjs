// Area B: explicit named approver chain x module permissions x role fallback
// for Return, Reject and Reopen. Preserves existing permissions exactly:
// named-chain approval steps stay ordered, while return/reject/reopen remain
// governed by existing module permissions and ownership rules.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};

const auditTotal=async()=>Number((await f.db.prepare('SELECT COUNT(*) n FROM audit WHERE owner=?').bind(f.scope).first()).n);
const auditCount=async(fragment)=>Number((await f.db.prepare('SELECT COUNT(*) n FROM audit WHERE owner=? AND action LIKE ?').bind(f.scope,'%'+fragment+'%').first()).n);
const latestAudit=async()=>{const r=await f.db.prepare('SELECT action FROM audit WHERE owner=? ORDER BY rowid DESC LIMIT 1').bind(f.scope).first();return r?.action||''};
const binding=async(entity,targetId)=>{const r=await f.db.prepare('SELECT data FROM approval_bindings WHERE workspace_id=? AND entity=? AND target_id=? ORDER BY rowid DESC LIMIT 1').bind(f.scope,entity,targetId).first();return r?JSON.parse(r.data):null};
const bindingCount=async(entity,targetId)=>Number((await f.db.prepare('SELECT COUNT(*) n FROM approval_bindings WHERE workspace_id=? AND entity=? AND target_id=?').bind(f.scope,entity,targetId).first()).n);
const incident=async(entity,targetId)=>{const r=await f.db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?").bind(f.scope,'approval-step:'+entity+':'+targetId).first();return r?{...r,data:JSON.parse(r.data)}:null};
const jobCount=async(entity,targetId,state)=>Number((await f.db.prepare("SELECT COUNT(*) n FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND code LIKE ?"+(state?' AND state=?':'')).bind(f.scope,'approval-step-job:'+entity+':'+targetId+':%',...(state?[state]:[])).first()).n);
const latestJob=async(entity,targetId,state)=>{const r=await f.db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND code LIKE ?"+(state?' AND state=?':'')+' ORDER BY rowid DESC LIMIT 1').bind(f.scope,'approval-step-job:'+entity+':'+targetId+':%',...(state?[state]:[])).first();return r?{...r,data:JSON.parse(r.data)}:null};
const notifCount=async(entity,targetId,titleFragment)=>Number((await f.db.prepare("SELECT COUNT(*) n FROM extension_items WHERE workspace_id=? AND kind='user_notification' AND json_extract(data,'$.entity')=? AND json_extract(data,'$.targetId')=? AND state='open' AND json_extract(data,'$.title') LIKE ?").bind(f.scope,entity,targetId,'%'+titleFragment+'%').first()).n);
const corrRow=async(id)=>{const r=await f.db.prepare('SELECT * FROM corrections WHERE id=? AND workspace_id=?').bind(id,f.scope).first();assert.ok(r,'correction exists');return {...r,data:JSON.parse(r.data)}};
const planRow=async(id)=>{const r=await f.db.prepare('SELECT * FROM planning_items WHERE id=? AND workspace_id=?').bind(id,f.scope).first();assert.ok(r,'planning row exists');return {...r,data:JSON.parse(r.data)}};

const namedPolicy=(code,approvers)=>({reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,mode:'three_person',approvers,procedureReference:'',changeReason:'SYNTHETIC Phase B named chain coverage '+code});
async function setPolicy(code,approvers){
  const prior=await f.db.prepare("SELECT id FROM settings_versions WHERE workspace_id=? AND kind='approval' AND code=? ORDER BY rowid DESC LIMIT 1").bind(f.scope,code).first();
  const saved=await call('admin','settingsWrite',{kind:'approval',code,previousId:prior?.id??null,data:namedPolicy(code,approvers)});
  eq(saved.data.approvers,approvers,code+' policy approvers persisted ('+approvers.join(',')+')');
}
const makeProgram=code=>({code,name:'SYN '+code,revision:'01',sourceReference:'SYN-AMP',sourceRevision:'01',effectiveDate:'2026-01-01',approvalReference:'SYN-APP-'+code,aircraftIds:[planeId],tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],allAircraft:true,first:{hours:100,cycles:'',calendar:'',unit:'months'},repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],notes:''});
async function createProgram(code){
  const saved=await call('planner','program',{action:'save',data:makeProgram(code)});
  let r=await row(saved.id,'program_revisions');
  await call('planner','program',{action:'submit',id:saved.id,etag:r.etag});
  r=await row(saved.id,'program_revisions');
  eq(r.state,'submitted',code+' program submitted');
  return saved.id;
}
const makeSnapshot=code=>({aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',title:'SYN '+code,reference:'SYN-REPORT-'+code,from:'',to:''});
async function createSnapshot(code){
  const saved=await call('planner','control',{action:'save',kind:'report_snapshot',data:makeSnapshot(code)});
  let r=await row(saved.id);
  await call('planner','control',{action:'submit',id:saved.id,etag:r.etag});
  r=await row(saved.id);
  eq(r.state,'submitted',code+' snapshot submitted');
  return saved.id;
}

try{
  // ============ 1. Named chain on program: return -> reopen -> resubmit -> ordered review/approve ============
  await setPolicy('program',['reviewer','approver']);
  const p1=await createProgram('NC-PROG');
  let cur=await row(p1,'program_revisions');
  let b=await binding('program',p1);
  eq(b.approvers,['reviewer','approver'],'program binding freezes the named approver chain');
  const p1Setting=b.settingId;
  eq(b.signoffs.map(s=>s.action).join(','),'submit','program binding records only the submit signoff');
  eq((await incident('program',p1)).state,'open','program approval incident is open');
  let job=await latestJob('program',p1,'queued');
  ok(job,'program submission queues a named approval job');
  eq(job.data.recipientId,'reviewer','program job targets the first named approver');
  const p1BindingsBefore=await bindingCount('program',p1);

  // Non-named reviewer with review permission can return (final rejection in this module).
  const p1AuditBefore=await auditTotal();
  await call('reviewer2','program',{action:'return',id:p1,etag:cur.etag,rejectionReason:'Synthetic non-named program return'});
  cur=await row(p1,'program_revisions');
  eq(cur.state,'rejected','non-named reviewer return keeps program rejected semantics');
  eq(cur.data.rejectedBy,'reviewer2','program records the non-named rejecting actor');
  ok((await auditTotal())>p1AuditBefore,'program return audit appended');
  ok((await latestAudit()).includes('reviewer2@example.test'),'program return audit records actor');
  ok((await latestAudit()).includes('Synthetic non-named program return'),'program return audit records reason');
  b=await binding('program',p1);
  eq(b.approvers,['reviewer','approver'],'program return does not alter the frozen named chain');
  eq(b.settingId,p1Setting,'program return does not alter the frozen policy setting');
  eq(await bindingCount('program',p1),p1BindingsBefore,'program return creates no extra binding');
  eq((await incident('program',p1)).state,'resolved','program return resolves the approval incident');
  eq(await jobCount('program',p1,'cancelled'),1,'program return cancels the queued approval job');
  ok((await notifCount('program',p1,'أُعيدت'))>=2,'program return notifies requester and named approvers');
  eq(await jobCount('program',p1,'queued'),0,'program return leaves no queued approval job');

  // Reopen remains submitter + edit_program; named approvers cannot reopen.
  await call('approver','program',{action:'reopen',id:p1,etag:cur.etag},403);
  await call('reviewer2','program',{action:'reopen',id:p1,etag:cur.etag},403);
  cur=await row(p1,'program_revisions');
  eq(cur.state,'rejected','denied program reopen leaves state rejected');
  const p1ReopenAudit=await auditCount('reopen: NC-PROG');
  await call('planner','program',{action:'reopen',id:p1,etag:cur.etag});
  cur=await row(p1,'program_revisions');
  eq(cur.state,'draft','program submitter reopens rejected request to draft');
  eq(cur.submitted_by,null,'program reopen clears submitter');
  ok((await auditCount('reopen: NC-PROG'))>p1ReopenAudit,'program reopen audit appended');

  // Resubmit creates a new binding; ordered named chain is still enforced.
  await call('planner','program',{action:'submit',id:p1,etag:cur.etag});
  cur=await row(p1,'program_revisions');
  eq(await bindingCount('program',p1),p1BindingsBefore+1,'program resubmission creates a new frozen binding');
  b=await binding('program',p1);
  eq(b.approvers,['reviewer','approver'],'resubmitted program binding keeps the same named chain');
  job=await latestJob('program',p1,'queued');
  ok(job,'resubmitted program queues a new named approval job');
  eq(job.data.recipientId,'reviewer','resubmitted program targets the first named approver');
  eq((await incident('program',p1)).state,'open','resubmitted program reopens an approval incident');
  await call('reviewer2','program',{action:'review',id:p1,etag:cur.etag},403);
  await call('reviewer','program',{action:'review',id:p1,etag:cur.etag});
  cur=await row(p1,'program_revisions');
  eq(cur.state,'reviewed','named reviewer performs review');
  await call('reviewer2','program',{action:'approve',id:p1,etag:cur.etag},403);
  await call('approver','program',{action:'approve',id:p1,etag:cur.etag});
  cur=await row(p1,'program_revisions');
  eq(cur.state,'approved','named chain completes approval after return and reopen');
  b=await binding('program',p1);
  eq(b.approvers,['reviewer','approver'],'completed named chain binding preserves approvers');
  eq(b.signoffs.map(s=>s.action).join(','),'submit,review,approve','completed program binding records ordered signoffs only');
  eq((await incident('program',p1)).state,'resolved','final named approval resolves the incident');
  console.log('named-chain program return/reopen/approve verified');

  // ============ 2. Named chain on control: return -> draft; reject -> final; no pending approval ============
  await setPolicy('report_snapshot',['reviewer','approver']);
  const c1=await createSnapshot('NC-CONTROL-RET');
  cur=await row(c1);
  b=await binding('report_snapshot',c1);
  eq(b.approvers,['reviewer','approver'],'control binding freezes the named chain');
  job=await latestJob('report_snapshot',c1,'queued');
  eq(job.data.recipientId,'reviewer','control job targets the first named approver');
  await call('viewer','control',{action:'return',id:c1,etag:cur.etag,rejectionReason:'No permission'},403);
  cur=await row(c1);
  eq(cur.state,'submitted','viewer return denied without state change');
  const c1Audit=await auditTotal();
  await call('reviewer2','control',{action:'return',id:c1,etag:cur.etag,rejectionReason:'Synthetic non-named control return'});
  cur=await row(c1);
  eq(cur.state,'draft','non-named reviewer return moves control record to draft');
  eq(cur.reviewed_by,null,'control return does not record a reviewer decision');
  ok((await auditTotal())>c1Audit,'control return audit appended');
  ok((await latestAudit()).includes('Synthetic non-named control return')||(await latestAudit()).includes('report_snapshot'),'control return audit records the return context');
  b=await binding('report_snapshot',c1);
  eq(b.approvers,['reviewer','approver'],'control return does not alter frozen named chain');
  eq((await incident('report_snapshot',c1)).state,'resolved','control return resolves the approval incident');
  eq(await jobCount('report_snapshot',c1,'queued'),0,'control return leaves no queued approval job');
  ok((await notifCount('report_snapshot',c1,'أُعيدت'))>=2,'control return notifies requester and named approvers');

  // Resubmit, named reviewer reviews, then non-named reviewer rejects the reviewed record.
  await call('planner','control',{action:'submit',id:c1,etag:cur.etag});
  cur=await row(c1);
  await call('reviewer2','control',{action:'review',id:c1,etag:cur.etag},403);
  await call('reviewer','control',{action:'review',id:c1,etag:cur.etag});
  cur=await row(c1);
  eq(cur.state,'reviewed','named reviewer reviews resubmitted control record');
  const c1RejectAudit=await auditTotal();
  await call('reviewer2','control',{action:'reject',id:c1,etag:cur.etag,rejectionReason:'Synthetic non-named control reject'});
  cur=await row(c1);
  eq(cur.state,'rejected','non-named reviewer reject is final in control');
  eq(cur.reviewed_by,'reviewer2','control reject records the rejecting actor');
  ok((await auditTotal())>c1RejectAudit,'control reject audit appended');
  b=await binding('report_snapshot',c1);
  eq(b.approvers,['reviewer','approver'],'control reject does not alter frozen named chain');
  eq((await incident('report_snapshot',c1)).state,'resolved','control reject resolves the approval incident');
  ok((await notifCount('report_snapshot',c1,'تم الرفض'))>=2,'control reject notifies requester and named approvers with rejection title');
  await call('approver','control',{action:'approve',id:c1,etag:cur.etag},409);
  cur=await row(c1);
  eq(cur.state,'rejected','pending named approver cannot approve a rejected record');

  const c2=await createSnapshot('NC-CONTROL-REJ');
  cur=await row(c2);
  await call('reviewer2','control',{action:'reject',id:c2,etag:cur.etag,rejectionReason:'Synthetic direct non-named control reject'});
  cur=await row(c2);
  eq(cur.state,'rejected','non-named reviewer can reject from submitted state');
  eq(cur.reviewed_by,'reviewer2','direct reject records rejected actor');
  eq((await binding('report_snapshot',c2)).approvers,['reviewer','approver'],'direct reject keeps named chain frozen');
  console.log('named-chain control return/reject verified');

  // ============ 3. Role-based fallback policy: return/review/reject remain role-permission based ============
  await setPolicy('report_snapshot',[]);
  const c3=await createSnapshot('NC-FALLBACK');
  cur=await row(c3);
  b=await binding('report_snapshot',c3);
  eq(b.approvers,[],'fallback binding has no named approver chain');
  job=await latestJob('report_snapshot',c3,'queued');
  ok(job,'fallback submission queues a role-based job');
  eq(job.data.recipientId,'admin','fallback job targets the first eligible role member');
  await call('reviewer2','control',{action:'return',id:c3,etag:cur.etag,rejectionReason:'Synthetic fallback return'});
  cur=await row(c3);
  eq(cur.state,'draft','fallback return moves record to draft');
  eq((await incident('report_snapshot',c3)).state,'resolved','fallback return resolves incident');
  eq(await jobCount('report_snapshot',c3,'queued'),0,'fallback return cancels queued job');
  await call('planner','control',{action:'submit',id:c3,etag:cur.etag});
  cur=await row(c3);
  await call('reviewer2','control',{action:'review',id:c3,etag:cur.etag});
  cur=await row(c3);
  eq(cur.state,'reviewed','fallback reviewer2 can review under role policy');
  await call('reviewer2','control',{action:'reject',id:c3,etag:cur.etag,rejectionReason:'Synthetic fallback reject'});
  cur=await row(c3);
  eq(cur.state,'rejected','fallback reviewer2 can reject under role policy');
  eq((await binding('report_snapshot',c3)).approvers,[],'fallback reject keeps empty named chain');
  console.log('role-fallback return/reject verified');

  // ============ 4. Named chain on operations correction: return -> reopen -> ordered review/approve ============
  await setPolicy('correction',['reviewer','approver']);
  const corrSaved=await call('planner','operations',{action:'saveCorrection',kind:'counters',targetId:planeId,proposed:{hours:1005,cycles:505},reason:'Synthetic correction for named chain coverage',reference:'NC-CORR'});
  let corr=await corrRow(corrSaved.id);
  await call('planner','operations',{action:'submit',id:corr.id,etag:corr.etag});
  corr=await corrRow(corr.id);
  eq(corr.state,'submitted','named-chain correction submitted');
  b=await binding('correction',corr.id);
  eq(b.approvers,['reviewer','approver'],'correction binding freezes named chain');
  job=await latestJob('correction',corr.id,'queued');
  eq(job.data.recipientId,'reviewer','correction job targets first named approver');
  await call('reviewer2','operations',{action:'return',id:corr.id,etag:corr.etag,rejectionReason:'Synthetic non-named correction return'});
  corr=await corrRow(corr.id);
  eq(corr.state,'rejected','non-named reviewer return rejects correction');
  eq(corr.data.rejectedBy,'reviewer2','correction records non-named rejecting actor');
  eq((await binding('correction',corr.id)).approvers,['reviewer','approver'],'correction return keeps named chain frozen');
  eq((await incident('correction',corr.id)).state,'resolved','correction return resolves approval incident');
  eq(await jobCount('correction',corr.id,'queued'),0,'correction return cancels queued job');
  ok((await auditCount('تصحيح return / counters / NC-CORR'))>=1,'correction return audit recorded');
  await call('approver','operations',{action:'reopen',id:corr.id,etag:corr.etag},403);
  await call('reviewer2','operations',{action:'reopen',id:corr.id,etag:corr.etag},403);
  corr=await corrRow(corr.id);
  eq(corr.state,'rejected','denied correction reopen leaves rejected state');
  await call('planner','operations',{action:'reopen',id:corr.id,etag:corr.etag});
  corr=await corrRow(corr.id);
  eq(corr.state,'draft','correction submitter reopens to draft');
  eq(corr.submitted_by,null,'correction reopen clears submitted actor');
  ok((await auditCount('تصحيح reopen / counters / NC-CORR'))>=1,'correction reopen audit recorded');
  await call('planner','operations',{action:'submit',id:corr.id,etag:corr.etag});
  corr=await corrRow(corr.id);
  await call('reviewer2','operations',{action:'review',id:corr.id,etag:corr.etag},403);
  await call('reviewer','operations',{action:'review',id:corr.id,etag:corr.etag});
  corr=await corrRow(corr.id);
  eq(corr.state,'reviewed','named reviewer reviews correction');
  await call('reviewer2','operations',{action:'approve',id:corr.id,etag:corr.etag},403);
  await call('approver','operations',{action:'approve',id:corr.id,etag:corr.etag});
  corr=await corrRow(corr.id);
  eq(corr.state,'approved','named chain approves correction after return and reopen');
  eq((await binding('correction',corr.id)).approvers,['reviewer','approver'],'approved correction keeps frozen named chain');
  console.log('named-chain operations return/reopen/approve verified');

  // ============ 5. Named chain on planning package: module permission + submitter reopen + ordered approval ============
  await setPolicy('package',['reviewer','approver']);
  const res=await call('planner','planning',{action:'save',kind:'resource',data:{code:'NC-RES',name:'SYN Named Chain Resource',type:'manpower',capacity:2,reference:'SYN RES REF'}});
  eq((await planRow(res.id)).state,'active','named-chain planning resource active');
  const taskId=await f.newTask('NC-PKG');
  const start=new Date(Date.now()+86400000);start.setUTCHours(8,0,0,0);
  const end=new Date(start.getTime()+4*3600000);
  const pkgData={code:'NC-PKG',name:'SYN Named Chain Package',aircraftId:planeId,start:start.toISOString(),end:end.toISOString(),taskIds:[taskId],resources:[{resourceId:res.id,quantity:1}],plannedManHours:2,station:'AMM',reference:'SYN NC PKG REF',riskReference:'Synthetic risk acceptance for named chain coverage',notes:''};
  const pkgSaved=await call('planner','planning',{action:'save',kind:'package',data:pkgData});
  let pkg=await planRow(pkgSaved.id);
  await call('planner','planning',{action:'submit',id:pkg.id,etag:pkg.etag});
  pkg=await planRow(pkg.id);
  eq(pkg.state,'submitted','named-chain planning package submitted');
  b=await binding('package',pkg.id);
  eq(b.approvers,['reviewer','approver'],'package binding freezes named chain');
  job=await latestJob('package',pkg.id,'queued');
  eq(job.data.recipientId,'reviewer','package job targets first named approver');
  // Named approvers lack edit_planning; module-permitted non-named admin can still return.
  await call('reviewer','planning',{action:'return',id:pkg.id,etag:pkg.etag,rejectionReason:'Named reviewer lacks edit_planning'},403);
  await call('approver','planning',{action:'return',id:pkg.id,etag:pkg.etag,rejectionReason:'Named approver lacks edit_planning'},403);
  pkg=await planRow(pkg.id);
  eq(pkg.state,'submitted','named approvers without edit_planning cannot return planning package');
  await call('admin','planning',{action:'return',id:pkg.id,etag:pkg.etag,rejectionReason:'Synthetic module-permitted planning return'});
  pkg=await planRow(pkg.id);
  eq(pkg.state,'rejected','admin with edit_planning returns planning package');
  eq(pkg.data.rejectedBy,'admin','planning rejection records admin actor');
  eq((await binding('package',pkg.id)).approvers,['reviewer','approver'],'planning return keeps named chain frozen');
  eq((await incident('package',pkg.id)).state,'resolved','planning return resolves incident');
  eq(await jobCount('package',pkg.id,'queued'),0,'planning return cancels queued job');
  ok((await auditCount('تخطيط package / return: NC-PKG'))>=1,'planning return audit recorded');
  await call('approver','planning',{action:'reopen',id:pkg.id,etag:pkg.etag},403);
  await call('admin','planning',{action:'reopen',id:pkg.id,etag:pkg.etag},403);
  pkg=await planRow(pkg.id);
  eq(pkg.state,'rejected','named approver and non-submitter admin cannot reopen planning package');
  await call('planner','planning',{action:'reopen',id:pkg.id,etag:pkg.etag});
  pkg=await planRow(pkg.id);
  eq(pkg.state,'draft','planning submitter reopens package to draft');
  eq(pkg.data.rejectionReason,undefined,'planning reopen clears rejection reason');
  ok((await auditCount('تخطيط package / reopen: NC-PKG'))>=1,'planning reopen audit recorded');
  await call('planner','planning',{action:'submit',id:pkg.id,etag:pkg.etag});
  pkg=await planRow(pkg.id);
  await call('reviewer2','planning',{action:'review',id:pkg.id,etag:pkg.etag},403);
  await call('reviewer','planning',{action:'review',id:pkg.id,etag:pkg.etag});
  pkg=await planRow(pkg.id);
  eq(pkg.state,'reviewed','named reviewer reviews resubmitted planning package');
  await call('reviewer2','planning',{action:'approve',id:pkg.id,etag:pkg.etag},403);
  await call('approver','planning',{action:'approve',id:pkg.id,etag:pkg.etag});
  pkg=await planRow(pkg.id);
  eq(pkg.state,'approved','named chain approves planning package after return and reopen');
  eq((await binding('package',pkg.id)).approvers,['reviewer','approver'],'approved planning package keeps named chain frozen');
  console.log('named-chain planning return/reopen/approve verified');

  console.log(checks+' named-chain return/reject/reopen checks completed (program, control, role fallback, operations correction, planning package)');
}finally{
  await f.cleanup();
}
