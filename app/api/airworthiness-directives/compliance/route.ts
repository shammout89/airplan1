import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../../lib/access';
import {AccessError,workflowTransition} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,complianceForecast,adMatrixSummary} from '../../../../lib/fleet-compliance';
import {readWriteBody} from '../../../../lib/payload';
import {policyGate,policyWrites} from '../../../../lib/approval-policy';
export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;code?:string;state:string;data:Record<string,unknown>;etag?:string;updated?:string;modified_by?:string;submitted_by?:string;reviewed_by?:string;approved_by?:string};

export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 const directives=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state==='active');
 const archived=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state!=='active').map(r=>({id:r.id,state:r.state,data:r.data,etag:r.etag,updated:r.updated}));
 const aircraft=(c.records as DomainRow[]).filter(r=>r.kind==='aircraft');
 const compliance=(c.items as DomainRow[]).filter(r=>r.kind==='ad_compliance');
 const today=new Date().toISOString().slice(0,10);
 const matrix=directives.map(d=>({directive:d,aircraft:aircraft.map(p=>{const comp=compliance.find(cr=>cr.data.directiveId===d.id&&cr.data.aircraftId===p.id);const record=comp?{id:comp.id,state:String(comp.state||''),status:String(comp.data.status||''),applicability:String(comp.data.applicability||'pending'),applicabilityReason:String(comp.data.applicabilityReason||''),assessedBy:String(comp.data.assessedBy||''),assessedAt:String(comp.data.assessedAt||''),complianceDate:String(comp.data.complianceDate||''),complianceReference:String(comp.data.complianceReference||''),evidenceVersionId:String(comp.data.evidenceVersionId||''),evidenceVersionIds:Array.isArray(comp.data.evidenceVersionIds)?comp.data.evidenceVersionIds:[],accomplishedParts:Array.isArray(comp.data.accomplishedParts)?comp.data.accomplishedParts:[],notes:String(comp.data.notes||''),plannedDate:String(comp.data.plannedDate||''),dueDate:String(comp.data.dueDate||''),complianceHours:comp.data.complianceHours!=null?String(comp.data.complianceHours):'',complianceCycles:comp.data.complianceCycles!=null?String(comp.data.complianceCycles):''}:null;return{aircraft:p,compliance:record,forecast:complianceForecast(d,record,today,p)}})}));
 return Response.json({matrix,states:adComplianceStates,types:adDirectiveTypes,categories:adComplianceCategories,directives,archived,summary:adMatrixSummary(matrix),aircraft:aircraft.map(p=>{const refs=(p.data.catalogRefs||{}) as Record<string,unknown>;const snapshots=(p.data.catalogSnapshot||{}) as Record<string,unknown>;return{id:p.id,name:String(p.data.name||''),model:String(p.data.model||''),msn:String(p.data.msn||''),variantId:String(refs.variant||''),catalogRefs:refs,catalogSnapshot:snapshots,hours:p.data.hours!=null&&String(p.data.hours).trim()!==''?String(p.data.hours):'',cycles:p.data.cycles!=null&&String(p.data.cycles).trim()!==''?String(p.data.cycles):''}})});
}catch(e){return failure(e)}}

export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();lease=await acquireWrite(a,req);
 const db=env.DB!,b=await readWriteBody(req) as Record<string,unknown>;
 if(JSON.stringify(b).length>8000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const directive=(c.items as DomainRow[]).find(r=>r.id===b.directiveId&&r.kind==='ad_directive');
 if(!directive)throw new AccessError('التوجيه غير موجود',404);
 const aircraft=(c.records as DomainRow[]).find(r=>r.id===b.aircraftId&&r.kind==='aircraft');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 requireAircraftIdInScope(a,String(b.aircraftId||''));
 const old=(c.items as DomainRow[]).find(r=>r.kind==='ad_compliance'&&r.data.directiveId===b.directiveId&&r.data.aircraftId===b.aircraftId);
 const action=String(b.action||''),reason=action==='return'?String(b.rejectionReason||'').trim().slice(0,500):'';
 let state=old?.state||'draft',actors:any={modified:old?.modified_by||a.userId,submitted:old?.submitted_by,reviewed:old?.reviewed_by,approved:old?.approved_by},data:any,pending:any;

 if(!action){
  requirePermission(a,'manage_technical');
  data=normalizeCompliance(b,old,directive,aircraft);
  if(typeof b.applicability==='string'){data.assessedBy=a.userId;data.assessedAt=new Date().toISOString().slice(0,10)}
  actors.modified=a.userId;
 } else {
  if(!old)throw new AccessError('سجل الامتثال غير موجود',404);
  data=old.data;
  if(action==='apply'){
   requirePermission(a,'approve');
   if(state!=='approved')throw new AccessError('الاعتماد مطلوب قبل التطبيق',409);
   state='applied';
  } else if(action==='return'){
   requirePermission(a,'manage_technical');
   if(!['submitted','reviewed'].includes(state))throw new AccessError('لا يمكن إعادة هذه الحالة',409);
   state='draft';
  } else if(['submit','review','approve'].includes(action)){
   pending=await policyGate(db,a,'applicability',old,action);
   const next=workflowTransition({reviewState:state,modifiedBy:old.modified_by,submittedBy:old.submitted_by,reviewedBy:old.reviewed_by},action,a.userId,a.role,undefined,pending?.policy?.approvers);
   state=next.reviewState;
   actors={modified:old.modified_by,submitted:next.submittedBy,reviewed:next.reviewedBy,approved:next.approvedBy};
  } else throw new AccessError('إجراء غير صالح',400);
 }

 const code=old?.code||String(data.code||'');
 const result=await commitDomain(db,a,lock,old,'ad_compliance',code,data,state,actors,[],(w:any)=>policyWrites(db,a,pending,w.id,w.token),`امتثال توجيه ${String(directive.data.directiveNumber||'')} للطائرة ${String(aircraft.data.name||'')}: ${action||String(data.status||'')}${reason?' — '+reason:''}`);
 await releaseWrite(lease);lease=null;
 return Response.json(result);
}catch(e){return failure(e)}finally{if(lease)await releaseWrite(lease)}}