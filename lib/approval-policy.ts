import {controlEntities} from './control-types';
import {AccessError,allowed,requirePermission} from './permissions';
import {currentSetting} from './settings';
import {kindApprovalLevel} from './correction-reasons';
import {approvalEntityLabel,approvalModuleStorage} from './approval-labels';

// Ordered approvers, when a policy names specific users, drive the chain:
// N=1 approves in one step; N>=2 requires review by each approver in order,
// then approval by the last one. An empty list keeps the role-based 2/3-person path.
export function orderedApproverGate(approvers:string[],state:string,reviewedBy:string|null|undefined,actor:string,action:string){
 const n=approvers.length;
 const expected=state==='submitted'?0:state==='reviewed'?(reviewedBy?approvers.indexOf(reviewedBy)+1:-1):-1;
 if(expected<0||expected>=n)throw new AccessError('لا يوجد اعتماد متوقع في هذه الحالة',409);
 if(approvers[expected]!==actor)throw new AccessError('الاعتماد بانتظار المعتمد التالي في الترتيب',403);
 if(n===1){if(action!=='approve'||state!=='submitted')throw new AccessError('هذا المسار يدمج المراجعة والاعتماد في خطوة واحدة',409);return {expected,next:null as string|null,final:true};}
 if(expected<n-1){if(action!=='review')throw new AccessError('الخطوة التالية مراجعة من المعتمد التالي',409);return {expected,next:approvers[expected+1],final:false};}
 if(action!=='approve')throw new AccessError('هذه الخطوة اعتماد نهائي',409);
 return {expected,next:null as string|null,final:true};
}

export async function assertApprovalReassignmentAudit(db:any,scope:string,entity:string,targetId:string,policy:any):Promise<void>{
 const events=Array.isArray(policy?.reassignments)?policy.reassignments:[];
 for(const event of events){
  const stepIndex=Number(event?.stepIndex),from=String(event?.fromApproverId||''),to=String(event?.toApproverId||''),
   actor=String(event?.actorId||''),eventId=String(event?.eventId||''),reason=String(event?.reason||''),
   sourceEtag=String(event?.sourceEtag||''),settingId=String(event?.policySettingId||'default'),
   createdAt=String(event?.createdAt||'');
  const action=`approval.reassigned ${entity}/${targetId} step=${stepIndex+1} from=${from} to=${to} actor=${actor} email=${String(event?.actorEmail||'')} role=${String(event?.actorRole||'')} event=${eventId} sourceEtag=${sourceEtag} targetEtag=${String(event?.targetEtag||'')} policy=${settingId} reason=${reason}`;
  const found=await db.prepare('SELECT id FROM audit WHERE owner=? AND action=? AND created=? LIMIT 1').bind(scope,action,createdAt).first();
  if(!found)throw new AccessError('سجل إعادة تعيين المعتمدين لا يطابق سجل التدقيق؛ أوقف الاعتماد وراجع السجل',409);
 }
}

export function effectiveApprovalApprovers(policy:any):string[]{
 const original:string[]=Array.isArray(policy?.approvers)?[...new Set<string>(policy.approvers.map((id:unknown)=>String(id)).filter(Boolean))]:[];
 const effective:string[]=[...original],events:any[]=Array.isArray(policy?.reassignments)?policy.reassignments:[];
 for(const event of events){
  const index=Number(event?.stepIndex),from=String(event?.fromApproverId||''),to=String(event?.toApproverId||'');
  if(!Number.isInteger(index)||index<0||index>=effective.length||!from||!to||effective[index]!==from||effective.includes(to)){
   throw new AccessError('سجل إعادة تعيين المعتمدين غير متسق؛ أوقف الاعتماد وراجع سجل التدقيق',409);
  }
  effective[index]=to;
 }
 return effective;
}

export function canManageApprovalReassignments(a:any):boolean{return !!a?.isOwner||(a?.role==='admin'&&allowed(a,'manage_members')&&a?.aircraftScope?.mode!=='restricted')}

const fallbackPolicy={reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false};

// A frozen named-approver chain must not silently wait on a disabled or removed member.
// Validate only the outstanding part of the chain so a former reviewer who already signed
// does not block later steps.
export async function assertActiveApprovalApprovers(db:any,scope:string,approvers:string[],fromIndex=0):Promise<void>{
 const required=[...new Set(approvers.slice(Math.max(0,fromIndex)))];
 if(!required.length)return;
 const rows=await db.prepare(`SELECT user_id FROM members WHERE workspace_id=? AND state='active' AND user_id IN (${required.map(()=>'?').join(',')})`).bind(scope,...required).all();
 const active=new Set((rows.results||[]).map((m:any)=>String(m.user_id)));
 const inactive=required.filter(id=>!active.has(id));
 if(inactive.length)throw new AccessError('تعذر متابعة الاعتماد: يوجد معتمد محدد لم يعد عضواً نشطاً في مساحة العمل. يجب على مسؤول مساحة العمل معالجة قائمة المعتمدين قبل المتابعة.',409);
}

async function eligibleMembers(db:any,scope:string,roles:any[]):Promise<string[]>{
 if(!Array.isArray(roles)||!roles.length)return [];
 const rows=await db.prepare(`SELECT user_id FROM members WHERE workspace_id=? AND state='active' AND user_id IS NOT NULL AND role IN (${roles.map(()=>'?').join(',')}) ORDER BY user_id`).bind(scope,...roles).all();
 return [...new Set((rows.results||[]).map((m:any)=>String(m.user_id)).filter(Boolean))] as string[];
}

export async function policyGate(db:any,a:any,entity:string,row:any,action:string){
 if(!['submit','review','approve','return'].includes(action)||!row)return;
 const source=typeof row.data==='string'?JSON.parse(row.data):row.data;
 const state=row.state||source.reviewState||'draft';
 const isComplianceEntity=entity==='ad_compliance'||entity==='component_compliance';
  const isRedeliveryCase=entity==='redelivery_case';
  const requesterId=row.submitted_by||source.submittedBy||source.submitted_by||null;
  if(action==='submit'&&state==='draft'){
  requirePermission(a,action);
  const setting=await currentSetting(db,a.scope,'approval',entity);
  if((isComplianceEntity||isRedeliveryCase)&&!setting)throw new AccessError('يلزم تهيئة سياسة الاعتماد لهذا الموديول',409);
  const policy=setting?.data||((isComplianceEntity||isRedeliveryCase)?null:fallbackPolicy);
  if(isRedeliveryCase&&!effectiveApprovalApprovers(policy).length)throw new AccessError('يلزم تهيئة سياسة الاعتماد لهذا الموديول',409);
  if(!policy)throw new AccessError('يلزم تهيئة سياسة الاعتماد لهذا الموديول',409);
  if(policy.requireDocument){let evidenceLinked=false;if([...controlEntities,'assembly','opening_status','schedule_variation','technical_revision','applicability','technical_execution','unit_classification','unit_usage','unit_correction','unit_service','deferral_rule','deferral','defect_extension','rectification','ad_compliance','component_compliance'].includes(entity)&&Array.isArray(source.evidenceVersionIds)&&source.evidenceVersionIds.length){const published=await db.prepare('SELECT id FROM document_versions WHERE workspace_id=? AND published IS NOT NULL').bind(a.scope).all();evidenceLinked=source.evidenceVersionIds.every((id:string)=>published.results.some((v:any)=>v.id===id))}const refs=await db.prepare("SELECT id FROM extension_items WHERE workspace_id=? AND kind='document' AND json_extract(data,'$.activeVersionId') IS NOT NULL AND EXISTS(SELECT 1 FROM json_each(json_extract(data,'$.activeLinks')) WHERE json_extract(value,'$.id')=? AND json_extract(value,'$.type')=?)").bind(a.scope,row.id,entity).all();if(!evidenceLinked&&!refs.results.length)throw Error('يلزم مستند منشور مرتبط قبل إرسال هذا السجل')}
  const mode=(policy.mode==='two_person'||policy.mode==='three_person')?policy.mode:(entity==='correction'?(kindApprovalLevel(row?.kind||source.kind)||'three_person'):'three_person');
    const approvers=effectiveApprovalApprovers(policy);
  if(approvers.includes(a.userId))throw new AccessError('لا يجوز إدراج مقدم الطلب ضمن قائمة المعتمدين',403);
  await assertActiveApprovalApprovers(db,a.scope,approvers);
  let notify:any=approvers.length?{final:false,pendingRecipientId:approvers[0],pendingIndex:0,infoRecipients:[],action:'submit',actorId:a.email,allApproverIds:approvers}:null;
  if(!approvers.length){const recipientRoles=mode==='two_person'?policy.approverRoles:policy.reviewerRoles;const rids=(await eligibleMembers(db,a.scope,recipientRoles)).filter((id:string)=>id!==a.userId);if(rids.length)notify={final:false,pendingRecipientId:rids[0],pendingIndex:0,infoRecipients:[],action:'submit',actorId:a.email,allApproverIds:[],recipients:rids};}
  return {entity,action,policy:{...policy,mode},settingId:setting?.id||'default',notify};
 }
 if(action==='review'||action==='approve'){
  const binding=await db.prepare('SELECT data FROM approval_bindings WHERE workspace_id=? AND entity=? AND target_id=? ORDER BY rowid DESC LIMIT 1').bind(a.scope,entity,row.id).first();
  if(entity==='redelivery_case'&&!binding)throw new AccessError('يلزم تهيئة سياسة الاعتماد لهذا الموديول',409);
  const policy=binding?JSON.parse(binding.data):{...fallbackPolicy,mode:'three_person'};
         const approvers=effectiveApprovalApprovers(policy);
  if(approvers.length){
   const step=orderedApproverGate(approvers,state,row.reviewed_by||source.reviewedBy,a.userId,action);
   await assertApprovalReassignmentAudit(db,a.scope,entity,String(row.id),policy);
   await assertActiveApprovalApprovers(db,a.scope,approvers,step.expected);
   const previous=approvers.slice(0,step.expected);
     const infoRecipients:any[]=[];
  if(requesterId&&requesterId!==a.userId)infoRecipients.push(requesterId);
   for(const id of previous){if(id!==a.userId&&!infoRecipients.includes(id))infoRecipients.push(id);}
   return {entity,action,policy:{...policy,mode:'three_person',approvers},settingId:policy.settingId||'default',notify:{final:step.final,pendingRecipientId:step.final?null:step.next,pendingIndex:step.final?null:step.expected+1,infoRecipients,action,actorId:a.email,allApproverIds:approvers}};
  }
  if(!isComplianceEntity)requirePermission(a,action);
  if((entity==='program'||entity==='correction')&&policy.mode==='two_person'&&action==='review')throw new AccessError('هذا المسار يدمج المراجعة والاعتماد في خطوة واحدة',409);
    const roles=action==='review'?policy.reviewerRoles:policy.approverRoles;
  if(!Array.isArray(roles)||!roles.includes(a.role))throw new AccessError('دورك غير مؤهل حسب مسار الموافقة المثبت عند الإرسال');
  let notify:any=null;
  if(action==='review'){
    const rids=(await eligibleMembers(db,a.scope,policy.approverRoles)).filter((id:string)=>id!==a.userId);
    const info=requesterId&&requesterId!==a.userId?[requesterId]:[];
    if(rids.length)notify={final:false,pendingRecipientId:rids[0],pendingIndex:0,infoRecipients:info,action:'review',actorId:a.email,allApproverIds:[],recipients:rids};
  }else{
    const info:string[]=[];
    if(requesterId&&requesterId!==a.userId)info.push(requesterId);
    for(const id of (await eligibleMembers(db,a.scope,policy.reviewerRoles))){if(id!==a.userId&&!info.includes(id))info.push(id);}
    if(info.length)notify={final:true,pendingRecipientId:null,pendingIndex:null,infoRecipients:info,action:'approve',actorId:a.email,allApproverIds:[]};
  }
  return {entity,action,policy,settingId:policy.settingId||'default',notify};
 }
 if(action==='return'){
  const binding=await db.prepare('SELECT data FROM approval_bindings WHERE workspace_id=? AND entity=? AND target_id=? ORDER BY rowid DESC LIMIT 1').bind(a.scope,entity,row.id).first();
  const policy=binding?JSON.parse(binding.data):null;
  await assertApprovalReassignmentAudit(db,a.scope,entity,String(row.id),policy);
  const approvers=effectiveApprovalApprovers(policy);
  const infoRecipients:string[]=[];
  if(requesterId&&requesterId!==a.userId)infoRecipients.push(requesterId);
  for(const id of approvers){if(id!==a.userId&&!infoRecipients.includes(id))infoRecipients.push(id);}
    // Role-based approval (no named approvers): notify active members with reviewer/approver roles.
  if(!approvers.length){const roles=[...new Set([...(Array.isArray(policy?.reviewerRoles)?policy.reviewerRoles:['reviewer']),...(Array.isArray(policy?.approverRoles)?policy.approverRoles:['approver'])])];for(const rid of await eligibleMembers(db,a.scope,roles)){if(rid!==a.userId&&!infoRecipients.includes(rid))infoRecipients.push(rid);}}
  if(!infoRecipients.length)return;
  return {entity,action,policy:policy||{approvers:[]},settingId:policy?.settingId||'default',notify:{final:true,pendingRecipientId:null,pendingIndex:null,infoRecipients,action:'return',actorId:a.email,allApproverIds:approvers}};
 }
}

export async function routePolicy(db:any,a:any,entity:string,body:any){if(!['submit','review','approve','return'].includes(body.action))return;let row:any;
 if(entity==='task')row=await db.prepare("SELECT * FROM records WHERE id=? AND owner=? AND kind='task'").bind(body.id,a.scope).first();
 else if(entity==='execution')row=await db.prepare('SELECT * FROM accomplishments WHERE task_id=? AND workspace_id=?').bind(body.taskId,a.scope).first();
 else{const table=({program:'program_revisions',correction:'corrections',planning:'planning_items'} as any)[entity];row=await db.prepare(`SELECT * FROM ${table} WHERE id=? AND workspace_id=?`).bind(body.id,a.scope).first();if(entity==='planning')entity=row?.kind||'package'}
 const _r=await policyGate(db,a,entity,row,body.action);if(_r?.notify&&body.action==='return'){const _reason=String(body.rejectionReason||'').trim();const _code=String(body.rejectionReasonCode||'').trim();(_r.notify as any).rejectionReason=_code?`${_code}: ${_reason}`:_reason;}return _r;
}

// One incident per entity+target, one queued job for the next approver per step,
// and resolution of the incident on the final approval. All statements carry the
// same record guard so nothing is written when the underlying update did not land.
export function approvalStepWrite(db:any,a:any,entity:string,targetId:string,notify:any,guard:{sql:string,args:any[]}){
 if(!notify)return [];
 const lang=(a as any)?.lang==='en'?'en':'ar';const now=new Date().toISOString(),code='approval-step:'+entity+':'+targetId,label=approvalEntityLabel(entity,lang),statements:any[]=[];
 // Each new step closes the open in-app notifications of the previous step(s) for this record.
 statements.push(db.prepare(`UPDATE extension_items SET state='read',etag=?,updated=? WHERE workspace_id=? AND kind='user_notification' AND state='open' AND json_extract(data,'$.entity')=? AND json_extract(data,'$.targetId')=? AND ${guard.sql}`).bind(crypto.randomUUID(),now,a.scope,entity,targetId,...guard.args));
 const infoTitle=(act:string)=>act==='reassign'?(lang==='en'?'Approver reassigned: ':'تم تغيير المعتمد: '):act==='review'?(lang==='en'?'Reviewed: ':'تمت المراجعة: '):act==='approve'?(lang==='en'?'Approved: ':'تم الاعتماد: '):act==='return'?(lang==='en'?'Returned: ':'أُعيدت: '):act==='reject'?(lang==='en'?'Rejected: ':'تم الرفض: '):(lang==='en'?'Update: ':'تحديث: ');
 if(notify.final){
  statements.push(db.prepare(`UPDATE extension_items SET state='resolved',etag=?,updated=? WHERE workspace_id=? AND kind='alert_incident' AND code=? AND ${guard.sql}`).bind(crypto.randomUUID(),now,a.scope,code,...guard.args));
  statements.push(db.prepare(`UPDATE extension_items SET state='cancelled',etag=?,updated=? WHERE workspace_id=? AND kind='notification_job' AND state IN ('queued','sending') AND json_extract(data,'$.incidentId')=(SELECT id FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?) AND ${guard.sql}`).bind(crypto.randomUUID(),now,a.scope,a.scope,code,...guard.args));
  // Informational notifications for requester and previous approvers.
  for(const rid of (notify.infoRecipients||[])){
   statements.push(db.prepare(`INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated)
    SELECT ?,?,?,?, 'open',
     json_object('userId',?,'title',?,'entity',?,'targetId',?,'step',?,'createdAt',?,'rejectionReason',?),
     ?, 'system:approvals', ?, ?
    WHERE ${guard.sql} AND EXISTS(SELECT 1 FROM members WHERE workspace_id=? AND user_id=? AND state='active')`)
    .bind(crypto.randomUUID(),a.scope,'user_notification','approval-inbox:'+entity+':'+targetId+':'+crypto.randomUUID(),rid,infoTitle(notify.action)+label+ (notify.actorId?' ('+notify.actorId+')':''),entity,targetId,-1,now,(notify.action==='return'||notify.action==='reject')?(notify as any).rejectionReason:null,crypto.randomUUID(),now,now,...guard.args,a.scope,rid));
  }
  return statements;
 }
 statements.push(db.prepare(`INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,?,?,?,?,?,?,?,? WHERE ${guard.sql}`).bind(crypto.randomUUID(),a.scope,'alert_incident',code,'open',JSON.stringify({title:(lang==='en'?'Approval required: ':'اعتماد مطلوب: ')+label,target:targetId,entity,targetId,roles:[],severity:'info',openedAt:now,lastSeenAt:now,cycle:crypto.randomUUID(),reminderHours:24,escalateAfterHours:2160,escalationRoles:[]}),crypto.randomUUID(),'system:approvals',now,now,...guard.args));
 if(notify.pendingIndex===0)statements.push(db.prepare(`UPDATE extension_items SET state='open',data=json_set(data,'$.cycle',?,'$.openedAt',?,'$.lastSeenAt',?),etag=?,updated=? WHERE workspace_id=? AND kind='alert_incident' AND code=? AND ${guard.sql}`).bind(crypto.randomUUID(),now,now,crypto.randomUUID(),now,a.scope,code,...guard.args));
 statements.push(db.prepare(`UPDATE extension_items SET state='cancelled',etag=?,updated=? WHERE workspace_id=? AND kind='notification_job' AND state='queued' AND json_extract(data,'$.incidentId')=(SELECT id FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?) AND ${guard.sql}`).bind(crypto.randomUUID(),now,a.scope,a.scope,code,...guard.args));
 if(notify.pendingRecipientId){
  const jobCode='approval-step-job:'+entity+':'+targetId+':'+notify.pendingIndex+':'+notify.pendingRecipientId+':'+crypto.randomUUID();
  statements.push(db.prepare(`INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated)
   SELECT ?,?,?,?, 'queued',
    json_object('incidentId',(SELECT id FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?),'cycle',(SELECT json_extract(data,'$.cycle') FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?),'recipientId',?,'to',(SELECT email FROM members WHERE workspace_id=? AND user_id=? AND state='active'),'title',?,'target',?,'entity',?,'targetId',?,'severity','info','escalated',0,'slot',0,'attempts',0,'nextAttemptAt',?,'messageId',?,'createdAt',?),
    ?, 'system:notifications', ?, ?
   WHERE ${guard.sql} AND EXISTS(SELECT 1 FROM members WHERE workspace_id=? AND user_id=? AND state='active' AND email LIKE '%_@_%._%')`)
   .bind(crypto.randomUUID(),a.scope,'notification_job',jobCode,a.scope,code,a.scope,code,notify.pendingRecipientId,a.scope,notify.pendingRecipientId,(lang==='en'?'Approval required: ':'اعتماد مطلوب: ')+label,targetId,entity,targetId,now,'<'+jobCode+'@aeroplan.invalid>',now,crypto.randomUUID(),now,now,...guard.args,a.scope,notify.pendingRecipientId));
  // In-app notifications for the users whose turn is next. The bell reads these rows.
  // Role-based policies notify every eligible member of the required role; ordered policies notify the named next approver only.
  const inboxRecipients=Array.isArray(notify.recipients)&&notify.recipients.length?notify.recipients:(notify.pendingRecipientId?[notify.pendingRecipientId]:[]);
  for(const rid of inboxRecipients){
   statements.push(db.prepare(`INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated)
    SELECT ?,?,?,?, 'open',
     json_object('userId',?,'title',?,'entity',?,'targetId',?,'step',?,'createdAt',?,'rejectionReason',?),
     ?, 'system:approvals', ?, ?
    WHERE ${guard.sql} AND EXISTS(SELECT 1 FROM members WHERE workspace_id=? AND user_id=? AND state='active')`)
    .bind(crypto.randomUUID(),a.scope,'user_notification','approval-inbox:'+entity+':'+targetId+':'+crypto.randomUUID(),rid,(lang==='en'?'Approval required: ':'اعتماد مطلوب: ')+label,entity,targetId,notify.pendingIndex,now,null,crypto.randomUUID(),now,now,...guard.args,a.scope,rid));
  }
 }
 // Informational notifications for requester and previous approvers on intermediate steps.
 for(const rid of (notify.infoRecipients||[])){
  statements.push(db.prepare(`INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated)
   SELECT ?,?,?,?, 'open',
    json_object('userId',?,'title',?,'entity',?,'targetId',?,'step',?,'createdAt',?,'rejectionReason',?),
    ?, 'system:approvals', ?, ?
   WHERE ${guard.sql} AND EXISTS(SELECT 1 FROM members WHERE workspace_id=? AND user_id=? AND state='active')`)
   .bind(crypto.randomUUID(),a.scope,'user_notification','approval-inbox:'+entity+':'+targetId+':'+crypto.randomUUID(),rid,infoTitle(notify.action)+label+ (notify.actorId?' ('+notify.actorId+')':''),entity,targetId,-1,now,(notify.action==='return'||notify.action==='reject')?(notify as any).rejectionReason:null,crypto.randomUUID(),now,now,...guard.args,a.scope,rid));
 }
 return statements;
}

export function policyWrites(db:any,a:any,pending:any,id:string,proof:string){if(!pending?.policy)return [];const entity=pending.entity;const storage=approvalModuleStorage[entity];if(!storage)throw Error('مسار موافقة غير مدعوم');const table=storage.table,scope=storage.scopeColumn,column=storage.proofColumn;const guard={sql:`EXISTS(SELECT 1 FROM ${table} WHERE id=? AND ${scope}=? AND ${column}=?)`,args:[id,a.scope,proof]};const statements:any[]=[];
 const now=new Date().toISOString();
 if(pending.action==='submit')statements.push(db.prepare(`INSERT OR IGNORE INTO approval_bindings(id,workspace_id,entity,target_id,source_etag,data,created) SELECT ?,?,?,?,?,?,? WHERE ${guard.sql}`).bind(crypto.randomUUID(),a.scope,entity,id,proof,JSON.stringify(pending.policy),now,...guard.args));
 statements.push(db.prepare(`UPDATE approval_bindings SET data=json_set(data,'$.signoffs',json_insert(COALESCE(json_extract(data,'$.signoffs'),json('[]')),'$[#]',json_object('userId',?,'action',?,'at',?))) WHERE id=(SELECT id FROM approval_bindings WHERE workspace_id=? AND entity=? AND target_id=? ORDER BY rowid DESC LIMIT 1) AND ${guard.sql}`).bind(a.userId,pending.action,now,a.scope,entity,id,...guard.args));
 statements.push(...approvalStepWrite(db,a,entity,id,pending.notify,guard));
 return statements;
}

// Rights for the screen: a named approver must see the action buttons even when
// their role lacks the review or approve permission. Each submitted record keeps
// its frozen approver list in approval_bindings, so the expected user and the
// expected action come from that list and the record state. Keys are targetId|action.
export async function myApprovalSteps(db:any,a:any){
 const bindings=(await db.prepare(`SELECT entity,target_id,data FROM approval_bindings WHERE workspace_id=? AND rowid IN (SELECT MAX(rowid) FROM approval_bindings WHERE workspace_id=? GROUP BY entity,target_id)`).bind(a.scope,a.scope).all()).results as any[];
 const tables:Record<string,string>={program:'program_revisions',execution:'accomplishments',correction:'corrections',package:'planning_items',component:'planning_items',movement:'planning_items',component_opening:'planning_items'};
 const mine:any[]=[];
 for(const b of bindings.filter((item:any)=>item.entity!=='task')){
  let d:any={};try{d=JSON.parse(String(b.data||'{}'))}catch{}
  await assertApprovalReassignmentAudit(db,a.scope,String(b.entity),String(b.target_id),d);
  const approvers=effectiveApprovalApprovers(d);
  if(approvers.includes(a.userId))mine.push({...b,approvers});
 }
 const idsByTable:Record<string,string[]>={};
 for(const b of mine){const table=tables[b.entity]||'extension_items';(idsByTable[table]||(idsByTable[table]=[])).push(b.target_id)}
 const stateById:Record<string,{state:string,reviewed_by:string|null}>={};
 for(const [table,ids] of Object.entries(idsByTable)){
  for(let i=0;i<ids.length;i+=80){const chunk=ids.slice(i,i+80);const found=(await db.prepare(`SELECT id,state,reviewed_by FROM ${table} WHERE workspace_id=? AND id IN (${chunk.map(()=>'?').join(',')})`).bind(a.scope,...chunk).all()).results as any[];for(const r of found)stateById[r.id]={state:r.state,reviewed_by:r.reviewed_by}}
 }
 const keys:{targetId:string,action:'review'|'approve'}[]=[];
 for(const b of mine){
  const row=stateById[b.target_id];if(!row)continue;
  const n=b.approvers.length,expected=row.state==='submitted'?0:row.state==='reviewed'?(row.reviewed_by?b.approvers.indexOf(row.reviewed_by)+1:-1):-1;
  if(expected<0||expected>=n||b.approvers[expected]!==a.userId)continue;
  keys.push({targetId:b.target_id,action:expected===n-1?'approve':'review'});
 }
 return keys;
}

// Targets whose submitted record carries a named approver list. The bell uses
// this to hide a role-based action from users who are not the next approver.
export async function managedApprovalTargets(db:any,a:any){
 const rows=(await db.prepare(`SELECT entity,target_id,data FROM approval_bindings WHERE workspace_id=? AND rowid IN (SELECT MAX(rowid) FROM approval_bindings WHERE workspace_id=? GROUP BY entity,target_id)`).bind(a.scope,a.scope).all()).results as any[];
 const targets:string[]=[];
 for(const b of rows.filter((item:any)=>item.entity!=='task')){
  let d:any={};try{d=JSON.parse(String(b.data||'{}'))}catch{}
  await assertApprovalReassignmentAudit(db,a.scope,String(b.entity),String(b.target_id),d);
  if(effectiveApprovalApprovers(d).length)targets.push(String(b.target_id));
 }
 return targets;
}

export async function programApprovalMode(db:any,scope:string,targetId:string):Promise<'two_person'|'three_person'>{const binding=await db.prepare('SELECT data FROM approval_bindings WHERE workspace_id=? AND entity=? AND target_id=? ORDER BY rowid DESC LIMIT 1').bind(scope,'program',targetId).first();const policy=binding?JSON.parse(binding.data):null;return policy?.mode==='two_person'?'two_person':'three_person';}
