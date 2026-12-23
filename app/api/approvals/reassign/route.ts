import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainLock} from '../../../../lib/domain';
import {readWriteBody} from '../../../../lib/payload';
import {approvalEntityLabel,approvalModuleStorage} from '../../../../lib/approval-labels';
import {approvalStepWrite,assertApprovalReassignmentAudit,canManageApprovalReassignments,effectiveApprovalApprovers} from '../../../../lib/approval-policy';

export const dynamic='force-dynamic';

export async function GET(){
 try{
  const a=await access(),db=env.DB!;
  if(!canManageApprovalReassignments(a))throw new AccessError('إعادة تعيين المعتمد متاحة لمالك مساحة العمل أو المدير المخوّل فقط',403);
  const bindings=(await db.prepare(`SELECT entity,target_id,data FROM approval_bindings WHERE workspace_id=? AND rowid IN (SELECT MAX(rowid) FROM approval_bindings WHERE workspace_id=? GROUP BY entity,target_id)`).bind(a.scope,a.scope).all()).results as any[];
  const groups=new Map<string,any[]>();
  for(const binding of bindings){
   const entity=String(binding.entity||'');
   if(entity==='task')continue;
   const storage=approvalModuleStorage[entity];
   if(!storage)continue;
   const list=groups.get(storage.table)||[];
   list.push({...binding,entity,storage});
   groups.set(storage.table,list);
  }
  const rowsByKey=new Map<string,any>();
  for(const [table,entries] of groups){
   const storage=entries[0].storage as {scopeColumn:string};
   const ids=entries.map((entry:any)=>String(entry.target_id));
   for(let i=0;i<ids.length;i+=80){
    const chunk=ids.slice(i,i+80);
    const found=(await db.prepare(`SELECT id,state,reviewed_by,submitted_by,modified_by,etag,data FROM ${table} WHERE ${storage.scopeColumn}=? AND id IN (${chunk.map(()=>'?').join(',')})`).bind(a.scope,...chunk).all()).results as any[];
    for(const row of found)rowsByKey.set(table+':'+String(row.id),row);
   }
  }
  const activeMembers=(await db.prepare("SELECT user_id,email,role FROM members WHERE workspace_id=? AND state='active' AND user_id IS NOT NULL ORDER BY email").bind(a.scope).all()).results as any[];
  const memberById=new Map(activeMembers.map((member:any)=>[String(member.user_id),member]));
  const pending:any[]=[];
  for(const entries of groups.values())for(const binding of entries){
   const row=rowsByKey.get(binding.storage.table+':'+String(binding.target_id));
   if(!row)continue;
   const source:any=typeof row.data==='string'?JSON.parse(row.data):row.data||{};
   const state=String(row.state||source.reviewState||'draft');
   if(!['submitted','reviewed'].includes(state))continue;
   const policy=JSON.parse(String(binding.data||'{}'));
   await assertApprovalReassignmentAudit(db,a.scope,String(binding.entity),String(binding.target_id),policy);
   const effective=effectiveApprovalApprovers(policy);
   if(!effective.length)continue;
   const reviewedBy=String(row.reviewed_by||source.reviewedBy||'');
   const stepIndex=state==='submitted'?0:reviewedBy?effective.indexOf(reviewedBy)+1:-1;
   if(stepIndex<0||stepIndex>=effective.length)continue;
   const currentApproverId=effective[stepIndex];
   const requesterId=String(row.submitted_by||source.submittedBy||source.submitted_by||'');
   const modifierId=String(row.modified_by||source.modifiedBy||'');
   const signoffs=Array.isArray(policy.signoffs)?policy.signoffs:[];
   const blockedUserIds=[...new Set([requesterId,modifierId,a.userId,...signoffs.map((s:any)=>String(s.userId||'')),...effective].filter(Boolean))];
   const targetId=String(binding.target_id);
   pending.push({
    entity:binding.entity,targetId,etag:String(row.etag||''),state,stepIndex,
    action:effective.length===1||stepIndex===effective.length-1?'approve':'review',
    currentApproverId,currentApproverEmail:memberById.get(currentApproverId)?.email||null,
    submittedBy:requesterId,label:approvalEntityLabel(binding.entity,a.lang==='en'?'en':'ar'),
    targetLabel:String(source.title||source.name||source.code||source.reference||row.code||targetId),
    blockedUserIds
   });
  }
  pending.sort((x,y)=>String(x.label).localeCompare(String(y.label))||String(x.targetLabel).localeCompare(String(y.targetLabel)));
  return Response.json({pending:pending.slice(0,200),members:activeMembers.map((member:any)=>({userId:String(member.user_id),email:String(member.email||''),role:String(member.role||'')})),actorId:a.userId});
 }catch(e){return failure(e)}
}

export async function POST(req:Request){
 let lease:string|null=null;
 try{
  checkOrigin(req);
  const a=await access(),db=env.DB!;
  lease=await acquireWrite(a,req);
  if(!canManageApprovalReassignments(a))throw new AccessError('إعادة تعيين المعتمد متاحة لمالك مساحة العمل أو المدير المخوّل فقط',403);
  const b=await readWriteBody(req) as {
   action?:string;entity?:string;targetId?:string;etag?:string;expectedApproverId?:string;
   replacementApproverId?:string;reason?:string;
  };
  if(b.action!=='reassign')throw new AccessError('الإجراء غير مدعوم',400);
  const entity=String(b.entity||''),targetId=String(b.targetId||''),etag=String(b.etag||''),
   expectedApproverId=String(b.expectedApproverId||''),replacementApproverId=String(b.replacementApproverId||''),
   reason=String(b.reason||'').trim().replace(/\s+/g,' ');
  const storage=approvalModuleStorage[entity];
  if(!storage||entity==='task')throw new AccessError('وحدة الموافقة غير مدعومة لإعادة التعيين',400);
  if(!targetId||!etag||!expectedApproverId||!replacementApproverId)throw new AccessError('بيانات إعادة التعيين غير مكتملة',400);
  if(reason.length<10||reason.length>1000)throw new AccessError('سبب إعادة التعيين يجب أن يكون بين 10 و1000 حرف',400);
  if(replacementApproverId===expectedApproverId||replacementApproverId===a.userId)throw new AccessError('اختر معتمداً بديلاً مختلفاً عن المعتمد الحالي ومنفذ الإجراء',409);

  const lock=await domainLock(db,a.scope);
  const row=await db.prepare(`SELECT * FROM ${storage.table} WHERE id=? AND ${storage.scopeColumn}=?`).bind(targetId,a.scope).first();
  if(!row)throw new AccessError('سجل الموافقة غير موجود',404);
  if(row.etag!==etag)throw new AccessError('تغير السجل؛ حدّث الصفحة قبل إعادة تعيين المعتمد',409);
  const source=typeof row.data==='string'?JSON.parse(row.data):row.data||{};
  const state=String(row.state||source.reviewState||'draft');
  if(!['submitted','reviewed'].includes(state))throw new AccessError('لا يمكن إعادة تعيين معتمد إلا لطلب قيد المراجعة أو الاعتماد',409);

  const binding=await db.prepare('SELECT id,source_etag,data FROM approval_bindings WHERE workspace_id=? AND entity=? AND target_id=? ORDER BY rowid DESC LIMIT 1').bind(a.scope,entity,targetId).first();
  if(!binding)throw new AccessError('لا توجد سياسة موافقة مثبتة لهذا السجل',409);
  const policy=JSON.parse(String(binding.data||'{}'));
  const original=Array.isArray(policy.approvers)?policy.approvers.map((id:any)=>String(id)):[];
  if(!original.length)throw new AccessError('إعادة التعيين متاحة لسلاسل المعتمدين المحددة فقط',409);
  await assertApprovalReassignmentAudit(db,a.scope,entity,targetId,policy);
  const effective=effectiveApprovalApprovers(policy);
  const reviewedBy=String(row.reviewed_by||source.reviewedBy||'');
  const stepIndex=state==='submitted'?0:reviewedBy?effective.indexOf(reviewedBy)+1:-1;
  if(stepIndex<0||stepIndex>=effective.length)throw new AccessError('تعذر تحديد خطوة الاعتماد المنتظرة',409);
  const currentApprover=effective[stepIndex];
  if(currentApprover!==expectedApproverId)throw new AccessError('تغير المعتمد المنتظر؛ حدّث الصفحة قبل إعادة المحاولة',409);

  const requesterId=String(row.submitted_by||source.submittedBy||source.submitted_by||'');
  const modifierId=String(row.modified_by||source.modifiedBy||'');
  const signoffs=Array.isArray(policy.signoffs)?policy.signoffs:[];
  const priorActors=signoffs.map((s:any)=>String(s.userId||'')).filter(Boolean);
  const forbidden=new Set([requesterId,modifierId,a.userId,...priorActors,...effective].filter(Boolean));
  if(forbidden.has(replacementApproverId))throw new AccessError('المعتمد البديل لا يجوز أن يكون مقدم الطلب أو معدّ السجل أو مشاركاً سابقاً أو عضواً آخر في السلسلة',409);
  const replacement=await db.prepare("SELECT user_id,email FROM members WHERE workspace_id=? AND user_id=? AND state='active'").bind(a.scope,replacementApproverId).first();
  if(!replacement)throw new AccessError('المعتمد البديل يجب أن يكون عضواً نشطاً في مساحة العمل',409);

  const now=new Date().toISOString(),eventId=crypto.randomUUID();
  const event={
   eventId,sequence:(Array.isArray(policy.reassignments)?policy.reassignments.length:0)+1,
   stepIndex,fromApproverId:currentApprover,toApproverId:replacementApproverId,
   actorId:a.userId,actorEmail:a.email,actorRole:a.role,reason,createdAt:now,
   sourceEtag:String(binding.source_etag||''),targetEtag:etag,policySettingId:String(policy.settingId||'default')
  };
  const reassignments=[...(Array.isArray(policy.reassignments)?policy.reassignments:[]),event];
  const nextPolicy={...policy,reassignments};
  const nextData=JSON.stringify(nextPolicy);
  const nextEffective=effectiveApprovalApprovers(nextPolicy);
  const nextLock=crypto.randomUUID();
  const auditAction=`approval.reassigned ${entity}/${targetId} step=${stepIndex+1} from=${currentApprover} to=${replacementApproverId} actor=${a.userId} email=${a.email} role=${a.role} event=${eventId} sourceEtag=${event.sourceEtag} targetEtag=${etag} policy=${event.policySettingId} reason=${reason}`;

  const updateBinding=db.prepare(`UPDATE approval_bindings SET data=? WHERE id=? AND workspace_id=? AND data=? AND EXISTS(SELECT 1 FROM ${storage.table} WHERE id=? AND ${storage.scopeColumn}=? AND ${storage.proofColumn}=? AND state=?) AND EXISTS(SELECT 1 FROM planning_mutex WHERE workspace_id=? AND version=?)`)
   .bind(nextData,binding.id,a.scope,binding.data,targetId,a.scope,etag,state,a.scope,lock.version);
  const updateMutex=db.prepare('UPDATE planning_mutex SET version=? WHERE workspace_id=? AND version=? AND EXISTS(SELECT 1 FROM approval_bindings WHERE id=? AND workspace_id=? AND data=?)')
   .bind(nextLock,a.scope,lock.version,binding.id,a.scope,nextData);
  const insertAudit=db.prepare('INSERT INTO audit(id,owner,action,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM approval_bindings WHERE id=? AND workspace_id=? AND data=?) AND EXISTS(SELECT 1 FROM planning_mutex WHERE workspace_id=? AND version=?)')
   .bind(crypto.randomUUID(),a.scope,auditAction,now,binding.id,a.scope,nextData,a.scope,nextLock);

  const infoRecipients=[...new Set([requesterId,currentApprover,...effective.slice(0,stepIndex)].filter((id:string)=>!!id&&id!==replacementApproverId))];
  const notify={
   final:false,pendingRecipientId:replacementApproverId,pendingIndex:stepIndex,
   infoRecipients,action:'reassign',actorId:a.email,allApproverIds:nextEffective
  };
  const guard={
   sql:`EXISTS(SELECT 1 FROM ${storage.table} WHERE id=? AND ${storage.scopeColumn}=? AND ${storage.proofColumn}=? AND state=?) AND EXISTS(SELECT 1 FROM approval_bindings WHERE id=? AND workspace_id=? AND data=?) AND EXISTS(SELECT 1 FROM planning_mutex WHERE workspace_id=? AND version=?)`,
   args:[targetId,a.scope,etag,state,binding.id,a.scope,nextData,a.scope,nextLock]
  };
  const notifications=approvalStepWrite(db,a,entity,targetId,notify,guard);
  const result=await db.batch([updateBinding,updateMutex,insertAudit,...notifications]);
  if(!result[0]?.meta?.changes||!result[1]?.meta?.changes||!result[2]?.meta?.changes)throw new AccessError('تغير الطلب أو سلسلة الموافقة أثناء إعادة التعيين؛ حدّث الصفحة وأعد المحاولة',409);
  return Response.json({ok:true,eventId,entity,targetId,stepIndex,fromApproverId:currentApprover,toApproverId:replacementApproverId});
 }catch(e){return failure(e)}finally{await releaseWrite(lease)}
}
