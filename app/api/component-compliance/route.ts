import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError,workflowTransition} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {policyGate,policyWrites} from '../../../lib/approval-policy';
import {readWriteBody} from '../../../lib/payload';

export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;code?:string;state:string;data:Record<string,unknown>;etag?:string;updated?:string;modified_by?:string;submitted_by?:string;reviewed_by?:string;approved_by?:string};

export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 const rows=(c.items as DomainRow[]).filter(r=>r.kind==='component_compliance');
 return Response.json({items:rows.map(r=>({id:r.id,state:r.state,code:r.code,data:r.data,etag:r.etag,modifiedBy:r.modified_by,submittedBy:r.submitted_by,reviewedBy:r.reviewed_by,approvedBy:r.approved_by,updated:r.updated}))});
}catch(e){return failure(e)}}

export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();lease=await acquireWrite(a,req);
 const db=env.DB!,b=await readWriteBody(req) as Record<string,unknown>;
 if(JSON.stringify(b).length>8000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const old=(c.items as DomainRow[]).find(r=>r.id===b.id&&r.kind==='component_compliance');
 const now=new Date().toISOString();
 if(!old)throw new AccessError('سجل الامتثال غير موجود',404);
 if(b.etag&&b.etag!==old.etag)throw new AccessError('تغير السجل. حدّث الصفحة',409);
 let state=old.state||'draft',actors:any={modified:old.modified_by||a.userId,submitted:old.submitted_by,reviewed:old.reviewed_by,approved:old.approved_by},data:any=old.data,pending:any;
 const action=String(b.action||'');
 if(action==='update'){
  requirePermission(a,'manage_components');
  if(!['draft',''].includes(state))throw new AccessError('التحديث متاح للمسودات فقط',409);
  const nextStatus=String(b.status||data.status||'pending');
  if(!['compliant','partially_complied','in_progress','overdue','not_applicable','pending'].includes(nextStatus))throw new AccessError('حالة امتثال غير صالحة',400);
  data={...data,status:nextStatus};
  if(typeof b.notes==='string')data.notes=b.notes;
 } else if(!['submit','review','approve','apply','return'].includes(action))throw new AccessError('إجراء غير صالح',400);
 if(action==='apply'){
  requirePermission(a,'approve');
  if(state!=='approved')throw new AccessError('الاعتماد مطلوب قبل التطبيق',409);
  state='applied';
  data={...data,status:'compliant'};
 } else if(action==='return'){
  requirePermission(a,'manage_components');
  if(!['submitted','reviewed'].includes(state))throw new AccessError('لا يمكن إعادة هذه الحالة',409);
  const reason=String(b.rejectionReason||'').trim();
  if(reason.length<5)throw new AccessError('سبب الإعادة (5 أحرف على الأقل)',400);
  state='draft';
  data={...data,rejectedBy:a.userId,rejectedReason:reason};
  actors.submitted=null;actors.reviewed=null;actors.approved=null;
 } else if(action!=='update') {
  pending=await policyGate(db,a,'component_compliance',old,action);
  if(action==='submit')requirePermission(a,'manage_components');
  const next=workflowTransition({reviewState:state,modifiedBy:old.modified_by,submittedBy:old.submitted_by,reviewedBy:old.reviewed_by},action,a.userId,a.role,undefined,pending?.policy?.approvers);
  state=next.reviewState;
  actors={modified:old.modified_by,submitted:next.submittedBy,reviewed:next.reviewedBy,approved:next.approvedBy};
 }
 const code=old.code||String(old.id);
 const result=await commitDomain(db,a,lock,old,'component_compliance',code,data,state,actors,[],(w:any)=>policyWrites(db,a,pending,w.id,w.token),`امتثال مكوّن ${String(old.data.componentId||'')}: ${action}`);
 // Append an immutable evaluation row (idempotent by operationId).
 const operationId=typeof b.operationId==='string'&&b.operationId?b.operationId:crypto.randomUUID();
 const idempotencyKey=action+':'+operationId;
 const existingHist=await db.prepare("SELECT id FROM extension_items WHERE workspace_id=? AND kind='component_compliance_history' AND json_extract(data,'$.idempotencyKey')=?").bind(a.scope,idempotencyKey).first();
 if(!existingHist){
  const seqRow:any=await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='component_compliance_history' AND json_extract(data,'$.directiveId')=? AND json_extract(data,'$.componentId')=?").bind(a.scope,old.data.directiveId,old.data.componentId).first();
  const seq=Number(seqRow?.n||0)+1;
  const histCode=String(old.data.directiveId)+'|'+String(old.data.componentId)+':'+seq;
  const histData={directiveId:old.data.directiveId,componentId:old.data.componentId,installationContextId:data.installationContextId??old.data.installationContextId,evaluatedAt:now,evaluatedBy:a.userId,applicability:data.applicability,applicabilityReason:data.applicabilityReason,statusSnapshot:data.status,previousStatus:old.data.status??null,changeReason:action,countersSnapshot:{hours:null,cycles:null},aircraftIdAtTime:data.aircraftIdAtTime??old.data.aircraftIdAtTime,workflowStateSnapshot:state,workflowStage:action,idempotencyKey,operationId};
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),a.scope,'component_compliance_history',histCode,'recorded',JSON.stringify(histData),crypto.randomUUID(),a.userId,now,now).run();
 }
 await releaseWrite(lease);lease=null;
 return Response.json(result);
}catch(e){return failure(e)}finally{if(lease)await releaseWrite(lease)}}