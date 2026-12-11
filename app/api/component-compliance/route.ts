import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock} from '../../../lib/domain';
import {readWriteBody} from '../../../lib/payload';
import {isComplianceWorkflowAction,runComplianceWorkflow} from '../../../lib/compliance-workflow';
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
 if(!old)throw new AccessError('سجل الامتثال غير موجود',404);
 if(b.etag&&b.etag!==old.etag)throw new AccessError('تغير السجل. حدّث الصفحة',409);
 const action=String(b.action||'');
 if(!isComplianceWorkflowAction(action))throw new AccessError('إجراء غير صالح',400);
 const result=await runComplianceWorkflow({db,a,lock,old,kind:'component_compliance',action,b,isComponent:true});
 await releaseWrite(lease);lease=null;
 return Response.json(result);
}catch(e){return failure(e)}finally{if(lease)await releaseWrite(lease)}}