import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure} from '../../../../../lib/access';
import {AccessError} from '../../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../../lib/write-gate';
import {domainContext,domainLock} from '../../../../../lib/domain';
import {readWriteBody} from '../../../../../lib/payload';
import {isComplianceWorkflowAction,runComplianceWorkflow} from '../../../../../lib/compliance-workflow';
export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;code?:string;state:string;data:Record<string,unknown>;etag?:string;updated?:string;modified_by?:string;submitted_by?:string;reviewed_by?:string;approved_by?:string};

export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();lease=await acquireWrite(a,req);
 const db=env.DB!,b=await readWriteBody(req) as Record<string,unknown>;
 if(JSON.stringify(b).length>12000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const isComponent=!!b.componentId;
 const kind=isComponent?'component_compliance':'ad_compliance';
 const action=String(b.action||'');
 if(!isComplianceWorkflowAction(action))throw new AccessError('إجراء غير مدعوم',400);
 let old=(c.items as DomainRow[]).find(r=>r.id===b.id&&r.kind===kind);
 if(!old){
  if(isComponent) old=(c.items as DomainRow[]).find(r=>r.kind===kind&&r.data.directiveId===b.directiveId&&r.data.componentId===b.componentId);
  else old=(c.items as DomainRow[]).find(r=>r.kind===kind&&r.data.directiveId===b.directiveId&&r.data.aircraftId===b.aircraftId);
 }
 if(!old)throw new AccessError('سجل الامتثال غير موجود',404);
 if(b.etag&&b.etag!==old.etag)throw new AccessError('تغير السجل. حدّث الصفحة',409);
 const result=await runComplianceWorkflow({db,a,lock,old,kind,action,b,isComponent});
 await releaseWrite(lease);lease=null;
 return Response.json({... (result||{}), ok:true});
}catch(e){return failure(e)}finally{if(lease)await releaseWrite(lease)}}