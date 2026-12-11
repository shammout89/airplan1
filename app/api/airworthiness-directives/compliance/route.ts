import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../../lib/access';
import {AccessError,workflowTransition} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,complianceForecast,adMatrixSummary,adEffectivity,adComponentApplicability} from '../../../../lib/fleet-compliance';
import {readWriteBody} from '../../../../lib/payload';
import {policyGate,policyWrites} from '../../../../lib/approval-policy';
export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;code?:string;state:string;data:Record<string,unknown>;etag?:string;updated?:string;modified_by?:string;submitted_by?:string;reviewed_by?:string;approved_by?:string};

export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 const directives=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state==='active');
 const archived=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state!=='active').map(r=>({id:r.id,state:r.state,data:r.data,etag:r.etag,updated:r.updated}));
 const aircraft=(c.records as DomainRow[]).filter(r=>r.kind==='aircraft');
 const components=(c.records as DomainRow[]).filter(r=>r.kind==='component');
 const compliance=(c.items as DomainRow[]).filter(r=>r.kind==='ad_compliance');
 const componentCompliance=(c.items as DomainRow[]).filter(r=>r.kind==='component_compliance');
 const today=new Date().toISOString().slice(0,10);
 const matrix=directives.map(d=>{
  const aircraftCells=aircraft.map(p=>{
   const comp=compliance.find(cr=>cr.data.directiveId===d.id&&cr.data.aircraftId===p.id);
   const record=comp?{id:comp.id,state:String(comp.state||''),status:String(comp.data.status||''),applicability:String(comp.data.applicability||'pending'),applicabilityReason:String(comp.data.applicabilityReason||''),assessedBy:String(comp.data.assessedBy||''),assessedAt:String(comp.data.assessedAt||''),complianceDate:String(comp.data.complianceDate||''),complianceReference:String(comp.data.complianceReference||''),evidenceVersionId:String(comp.data.evidenceVersionId||''),evidenceVersionIds:Array.isArray(comp.data.evidenceVersionIds)?comp.data.evidenceVersionIds:[],accomplishedParts:Array.isArray(comp.data.accomplishedParts)?comp.data.accomplishedParts:[],notes:String(comp.data.notes||''),plannedDate:String(comp.data.plannedDate||''),dueDate:String(comp.data.dueDate||''),complianceHours:comp.data.complianceHours!=null?String(comp.data.complianceHours):'',complianceCycles:comp.data.complianceCycles!=null?String(comp.data.complianceCycles):''}:null;
   return {aircraft:p,compliance:record,forecast:complianceForecast(d,record,today,p),scope:adEffectivity(d,p)};
  });
  const componentCells=components.map(cp=>{
   const comp=componentCompliance.find(cr=>cr.data.directiveId===d.id&&cr.data.componentId===cp.id);
   const record=comp?{id:comp.id,state:String(comp.state||''),status:String(comp.data.status||''),applicability:String(comp.data.applicability||'pending'),applicabilityReason:String(comp.data.applicabilityReason||''),assessedBy:String(comp.data.assessedBy||''),assessedAt:String(comp.data.assessedAt||''),complianceDate:String(comp.data.complianceDate||''),complianceReference:String(comp.data.complianceReference||''),evidenceVersionId:String(comp.data.evidenceVersionId||''),evidenceVersionIds:Array.isArray(comp.data.evidenceVersionIds)?comp.data.evidenceVersionIds:[],accomplishedParts:Array.isArray(comp.data.accomplishedParts)?comp.data.accomplishedParts:[],notes:String(comp.data.notes||''),plannedDate:String(comp.data.plannedDate||''),dueDate:String(comp.data.dueDate||''),complianceHours:comp.data.complianceHours!=null?String(comp.data.complianceHours):'',complianceCycles:comp.data.complianceCycles!=null?String(comp.data.complianceCycles):''}:null;
   const pseudoAircraft={data:{hours:comp?.data?.complianceHours!=null?comp.data.complianceHours:cp.data?.hours,cycles:comp?.data?.complianceCycles!=null?comp.data.complianceCycles:cp.data?.cycles}};
   const scope=adComponentApplicability(d,cp.data,aircraft.find(p=>p.id===String(cp.data?.currentAircraftId||'')));
   return {component:{id:cp.id,name:String(cp.data?.name||cp.id),componentType:String(cp.data?.componentType||''),partNumber:String(cp.data?.partNumber||''),serialNumber:String(cp.data?.serialNumber||''),currentAircraftId:String(cp.data?.currentAircraftId||'')},compliance:record,forecast:complianceForecast(d,record,today,pseudoAircraft),scope};
  });
  return {directive:d,aircraft:aircraftCells,components:componentCells};
 });
 return Response.json({matrix,states:adComplianceStates,types:adDirectiveTypes,categories:adComplianceCategories,directives,archived,summary:adMatrixSummary(matrix),aircraft:aircraft.map(p=>{const refs=(p.data.catalogRefs||{}) as Record<string,unknown>;const snapshots=(p.data.catalogSnapshot||{}) as Record<string,unknown>;return{id:p.id,name:String(p.data.name||''),model:String(p.data.model||''),msn:String(p.data.msn||''),variantId:String(refs.variant||''),catalogRefs:refs,catalogSnapshot:snapshots,hours:p.data.hours!=null&&String(p.data.hours).trim()!==''?String(p.data.hours):'',cycles:p.data.cycles!=null&&String(p.data.cycles).trim()!==''?String(p.data.cycles):''}})});
}catch(e){return failure(e)}}