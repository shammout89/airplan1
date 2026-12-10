import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,complianceForecast,adMatrixSummary} from '../../../../lib/fleet-compliance';
import {readWriteBody} from '../../../../lib/payload';
export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;code?:string;state:string;data:Record<string,unknown>;etag?:string;updated?:string};

export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 const directives=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state==='active');
 const archived=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state!=='active').map(r=>({id:r.id,state:r.state,data:r.data,etag:r.etag,updated:r.updated}));
 const aircraft=(c.records as DomainRow[]).filter(r=>r.kind==='aircraft');
 const compliance=(c.items as DomainRow[]).filter(r=>r.kind==='ad_compliance');
 const today=new Date().toISOString().slice(0,10);
 // Build the compliance matrix: for each directive × aircraft, find the compliance record.
 // 0.18.0: every cell carries a computed forecast (dueState/nextDueDate/basis) so repetitive
 // ADs and passed deadlines surface automatically without touching stored statuses.
 const matrix=directives.map(d=>({directive:d,aircraft:aircraft.map(p=>{const comp=compliance.find(cr=>cr.data.directiveId===d.id&&cr.data.aircraftId===p.id);const record=comp?{id:comp.id,status:String(comp.data.status||''),applicability:String(comp.data.applicability||'pending'),applicabilityReason:String(comp.data.applicabilityReason||''),assessedBy:String(comp.data.assessedBy||''),assessedAt:String(comp.data.assessedAt||''),complianceDate:String(comp.data.complianceDate||''),complianceReference:String(comp.data.complianceReference||''),evidenceVersionId:String(comp.data.evidenceVersionId||''),notes:String(comp.data.notes||''),plannedDate:String(comp.data.plannedDate||''),dueDate:String(comp.data.dueDate||''),complianceHours:comp.data.complianceHours!=null?String(comp.data.complianceHours):'',complianceCycles:comp.data.complianceCycles!=null?String(comp.data.complianceCycles):''}:null;return{aircraft:p,compliance:record,forecast:complianceForecast(d,record,today,p)}})}));
 return Response.json({matrix,states:adComplianceStates,types:adDirectiveTypes,categories:adComplianceCategories,directives,archived,summary:adMatrixSummary(matrix),aircraft:aircraft.map(p=>{const refs=(p.data.catalogRefs||{}) as Record<string,unknown>;const snapshots=(p.data.catalogSnapshot||{}) as Record<string,unknown>;return{id:p.id,name:String(p.data.name||''),model:String(p.data.model||''),msn:String(p.data.msn||''),variantId:String(refs.variant||''),catalogRefs:refs,catalogSnapshot:snapshots,hours:p.data.hours!=null&&String(p.data.hours).trim()!==''?String(p.data.hours):'',cycles:p.data.cycles!=null&&String(p.data.cycles).trim()!==''?String(p.data.cycles):''}})});
}catch(e){return failure(e)}}

export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'manage_technical');lease=await acquireWrite(a,req);
 const db=env.DB!,b=await readWriteBody(req) as Record<string,unknown>;
 if(JSON.stringify(b).length>8000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const directive=(c.items as DomainRow[]).find(r=>r.id===b.directiveId&&r.kind==='ad_directive');
 if(!directive)throw new AccessError('التوجيه غير موجود',404);
 const aircraft=(c.records as DomainRow[]).find(r=>r.id===b.aircraftId&&r.kind==='aircraft');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 requireAircraftIdInScope(a,String(b.aircraftId||''));
 const old=(c.items as DomainRow[]).find(r=>r.kind==='ad_compliance'&&r.data.directiveId===b.directiveId&&r.data.aircraftId===b.aircraftId);
 const valid=normalizeCompliance(b,old,directive,aircraft);
 if(typeof b.applicability==='string'){valid.assessedBy=a.userId;valid.assessedAt=new Date().toISOString().slice(0,10)}
 const result=await commitDomain(db,a,lock,old,'ad_compliance',valid.code,valid,'active',{modified:a.userId},[],()=>[],`امتثال توجيه ${String(directive.data.directiveNumber||'')} للطائرة ${String(aircraft.data.name||'')}: ${valid.status}`);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
