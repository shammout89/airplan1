// Phase 6 remediation: approval notification routing regression.
// Covers two_person actionable routing to approverRoles, three_person sequence,
// submitter/actor exclusion, separate Return and Reject notification titles with
// reasons, closure of stale notifications/jobs, and unchanged signoff/audit trail.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture(),{api,db,scope,planeId}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert(v,m);checks++};

const as=who=>{globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'})};
async function post(fn,who,body){
 as(who);
 const r=await api[fn](new Request('https://test.local/api/'+fn,{method:'POST',headers:{origin:'https://test.local','Content-Type':'application/json'},body:JSON.stringify(body)}));
 return {status:r.status,json:await r.json()};
}
async function setPolicy(code,data){
 const prior=await db.prepare("SELECT id FROM settings_versions WHERE workspace_id=? AND kind='approval' AND code=? ORDER BY rowid DESC LIMIT 1").bind(scope,code).first();
 const r=await post('settingsWrite','admin',{kind:'approval',code,previousId:prior?.id||null,data:{reviewerRoles:['reviewer'],approverRoles:['approver'],requireDocument:false,mode:'three_person',changeReason:'SYNTHETIC Phase 6 routing check',approvers:[],...data}});
 eq(r.status,200,'policy saved for '+code+': '+JSON.stringify(r.json));
}
async function row(id,table='extension_items'){const r=await db.prepare('SELECT * FROM '+table+' WHERE id=?').bind(id).first();assert.ok(r,'row exists '+id);return {...r,data:JSON.parse(r.data)}}
async function notifications(entity,id){
 const rows=(await db.prepare("SELECT id,state,data FROM extension_items WHERE workspace_id=? AND kind='user_notification' AND json_extract(data,'$.entity')=? AND json_extract(data,'$.targetId')=?").bind(scope,entity,id).all()).results;
 return rows.map(r=>({id:r.id,state:r.state,...JSON.parse(r.data)}));
}
async function openNotifs(entity,id){return (await notifications(entity,id)).filter(n=>n.state==='open')}
async function stepJobs(entity,id){
 const rows=(await db.prepare("SELECT code,state,data FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND code LIKE ?").bind(scope,'approval-step-job:'+entity+':'+id+':%').all()).results;
 return rows.map(r=>({code:r.code,state:r.state,...JSON.parse(r.data)}));
}
async function stepIncident(entity,id){return db.prepare("SELECT state,data FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?").bind(scope,'approval-step:'+entity+':'+id).first()}
async function signoffs(entity,id){const b=await db.prepare('SELECT data FROM approval_bindings WHERE workspace_id=? AND entity=? AND target_id=? ORDER BY rowid DESC LIMIT 1').bind(scope,entity,id).first();return b?(JSON.parse(b.data).signoffs||[]).map(s=>s.action):[]}
async function audits(fragment){return (await db.prepare('SELECT action FROM audit WHERE owner=? AND action LIKE ?').bind(scope,'%'+fragment+'%').all()).results}

const makeSnapshot=code=>({aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',title:'SYN '+code,reference:'SYN-REPORT-'+code,from:'',to:''});
async function createSnapshot(who,code){
 const saved=await post('control',who,{action:'save',kind:'report_snapshot',data:makeSnapshot(code)});
 eq(saved.status,200,'snapshot saved '+code);
 let current=await row(saved.json.id);
 const submitted=await post('control',who,{action:'submit',id:saved.json.id,etag:current.etag});
 eq(submitted.status,200,'snapshot submitted '+code);
 return saved.json.id;
}
const makeProgram=code=>({
 code,name:'SYN '+code,revision:'01',sourceReference:'SYN-AMP',sourceRevision:'01',effectiveDate:'2026-01-01',approvalReference:'SYN-APP-'+code,aircraftIds:[planeId],
 tasks:[{code:'T-1',title:'Task 1',ata:'05',reference:'MPD-1',aircraftIds:[],allAircraft:true,first:{hours:100,cycles:'',calendar:'',unit:'months'},repeat:{hours:'',cycles:'',calendar:'',unit:'months'},notes:''}],notes:''
});

try{
 // A. two_person role-based submit: actionable notification goes to approverRoles only.
 await setPolicy('report_snapshot',{mode:'two_person',reviewerRoles:['reviewer'],approverRoles:['approver']});
 const c1=await createSnapshot('planner','P6-TWO');
 let open=await openNotifs('report_snapshot',c1);
 eq(open.map(n=>n.userId),['approver'],'two_person submit notifies the eligible approver only');
 ok(open[0].title.startsWith('اعتماد مطلوب:'),'two_person actionable title is approval required');
 ok(!open.some(n=>n.userId==='reviewer'||n.userId==='reviewer2'),'non-approving reviewers get no actionable notification');
 ok(!open.some(n=>n.userId==='planner'||n.userId==='viewer'),'submitter, planner and viewer get no actionable notification');
 eq((await post('control','reviewer',{action:'approve',id:c1,etag:(await row(c1)).etag})).status,403,'reviewer cannot approve without permission even after routing change');
 eq((await post('control','viewer',{action:'approve',id:c1,etag:(await row(c1)).etag})).status,403,'viewer cannot approve');
 eq((await post('control','planner',{action:'approve',id:c1,etag:(await row(c1)).etag})).status,403,'submitter cannot self-approve');
 const approved1=await post('control','approver',{action:'approve',id:c1,etag:(await row(c1)).etag});
 eq(approved1.status,200,'eligible approver approves in two_person');
 eq((await row(c1)).state,'approved','two_person record approved');
 open=await openNotifs('report_snapshot',c1);
 ok(open.some(n=>n.userId==='planner')&&open.every(n=>n.title.startsWith('تم الاعتماد:')),'final approval informs requester and reviewers');
 ok(!open.some(n=>n.userId==='approver'),'approving actor gets no self notification');
 eq((await stepIncident('report_snapshot',c1)).state,'resolved','incident resolved on final approval');
 ok((await stepJobs('report_snapshot',c1)).every(j=>j.state!=='queued'),'no queued job remains after approval');

 // B. Submitter in an approver role is excluded from the actionable recipients.
 await setPolicy('report_snapshot',{mode:'two_person',reviewerRoles:['reviewer'],approverRoles:['admin','approver']});
 const c2=await createSnapshot('admin','P6-ADMIN');
 open=await openNotifs('report_snapshot',c2);
 eq(open.map(n=>n.userId),['approver'],'admin submitter is excluded; the other approver is notified');

 // C. three_person role-based sequence is preserved.
 await setPolicy('program',{mode:'three_person',reviewerRoles:['reviewer'],approverRoles:['approver']});
 const prog=(await post('program','planner',{action:'save',data:makeProgram('P6-THREE')})).json.id;
 let pr=await row(prog,'program_revisions');
 eq((await post('program','planner',{action:'submit',id:prog,etag:pr.etag})).status,200,'three_person program submitted');
 open=await openNotifs('program',prog);
 eq(open.map(n=>n.userId).sort(),['reviewer','reviewer2'],'three_person submit notifies eligible reviewers only');
 ok(open.every(n=>n.title.startsWith('اعتماد مطلوب:')),'submit notifications request review');
 await post('program','reviewer',{action:'review',id:prog,etag:(await row(prog,'program_revisions')).etag});
 open=await openNotifs('program',prog);
 eq(open.filter(n=>n.step!==-1).map(n=>n.userId),['approver'],'after review the next actionable notification goes to the approver');
 eq(open.filter(n=>n.step===-1).map(n=>n.userId),['planner'],'requester receives the reviewed information notification');
 ok(open.filter(n=>n.step!==-1)[0].title.startsWith('اعتماد مطلوب:'),'review step notification still requests approval');
 ok(open.find(n=>n.step===-1).title.startsWith('تمت المراجعة:'),'requester sees a reviewed title');
 ok(!open.some(n=>n.userId==='reviewer'),'reviewer actor gets no self notification');
 const oldPending=(await notifications('program',prog)).find(n=>n.userId==='reviewer'&&n.title.startsWith('اعتماد مطلوب:'));
 eq(oldPending.state,'read','previous step notification is closed after the transition');
 await post('program','approver',{action:'approve',id:prog,etag:(await row(prog,'program_revisions')).etag});
 eq((await row(prog,'program_revisions')).state,'approved','three_person program approved');
 open=await openNotifs('program',prog);
 ok(open.some(n=>n.userId==='planner'&&n.title.startsWith('تم الاعتماد:')),'requester informed of final approval');
 ok(!open.some(n=>n.userId==='approver'),'final approver gets no self notification');

 // D. Return keeps its own title and reason; previous action notification closes and queued job cancels.
 await setPolicy('report_snapshot',{mode:'two_person',reviewerRoles:['reviewer'],approverRoles:['approver']});
 const c3=await createSnapshot('planner','P6-RETURN');
 eq((await openNotifs('report_snapshot',c3)).map(n=>n.userId),['approver'],'pending approver notified before return');
 const ret=await post('control','reviewer2',{action:'return',id:c3,etag:(await row(c3)).etag,rejectionReason:'SYN return reason for correction'});
 eq(ret.status,200,'non-named reviewer with review permission can still return');
 eq((await row(c3)).state,'draft','control return keeps its draft state semantics');
 open=await openNotifs('report_snapshot',c3);
 ok(open.some(n=>n.title.startsWith('أُعيدت:')),'return notification uses the Returned title');
 ok(!open.some(n=>n.title.startsWith('تم الرفض:')),'return notification never uses the Rejected title');
 ok(open.every(n=>n.rejectionReason==='SYN return reason for correction'),'return reason is carried on the notification');
 ok(!open.some(n=>n.userId==='reviewer2'),'returning actor gets no self notification');
 ok(open.some(n=>n.userId==='planner')&&open.some(n=>n.userId==='approver'),'requester and approver are informed of the return');
 const prior=(await notifications('report_snapshot',c3)).find(n=>n.userId==='approver'&&n.title.startsWith('اعتماد مطلوب:'));
 eq(prior.state,'read','stale approval notification is closed after return');
 ok((await stepJobs('report_snapshot',c3)).every(j=>j.state==='cancelled'),'queued jobs are cancelled after return');
 eq((await stepIncident('report_snapshot',c3)).state,'resolved','step incident resolved after return');
 eq(await signoffs('report_snapshot',c3),['submit','return'],'sign-off trail keeps existing submit/return records');
 ok((await audits('report_snapshot / return')).length>=1,'audit trail records the return');

 // E. Reject keeps its own title and reason, distinct from Return.
 const c4=await createSnapshot('planner','P6-REJECT');
 const rej=await post('control','reviewer2',{action:'reject',id:c4,etag:(await row(c4)).etag,rejectionReason:'SYN reject reason final'});
 eq(rej.status,200,'non-named reviewer with review permission can still reject');
 eq((await row(c4)).state,'rejected','control reject keeps its rejected state semantics');
 open=await openNotifs('report_snapshot',c4);
 ok(open.some(n=>n.title.startsWith('تم الرفض:')),'reject notification uses the Rejected title');
 ok(!open.some(n=>n.title.startsWith('أُعيدت:')),'reject notification never uses the Returned title');
 ok(open.every(n=>n.rejectionReason==='SYN reject reason final'),'reject reason is carried on the notification');
 const priorRej=(await notifications('report_snapshot',c4)).find(n=>n.userId==='approver'&&n.title.startsWith('اعتماد مطلوب:'));
 eq(priorRej.state,'read','stale approval notification is closed after reject');
 eq((await stepIncident('report_snapshot',c4)).state,'resolved','step incident resolved after reject');
 ok((await stepJobs('report_snapshot',c4)).every(j=>j.state==='cancelled'),'queued jobs are cancelled after reject');
 eq(await signoffs('report_snapshot',c4),['submit','return'],'sign-off record semantics unchanged for control reject');
 ok((await audits('report_snapshot / reject')).length>=1,'audit trail records the reject');

 // F. Return and Reject permissions remain module-permission based and denied to viewers.
 const c5=await createSnapshot('planner','P6-DENIED');
 eq((await post('control','viewer',{action:'return',id:c5,etag:(await row(c5)).etag,rejectionReason:'No permission'})).status,403,'viewer return denied');
 eq((await post('control','viewer',{action:'reject',id:c5,etag:(await row(c5)).etag,rejectionReason:'No permission'})).status,403,'viewer reject denied');
 eq((await row(c5)).state,'submitted','denied return/reject leaves the record unchanged');

 console.log(`${checks} Phase 6 approval notification checks passed (two_person routes actions to approvers, three_person sequence preserved, actor/submitter excluded, Return and Reject titles and reasons distinct, stale notifications closed and jobs cancelled, permissions/signoffs/audit preserved).`);
}finally{
 await f.cleanup();
}
