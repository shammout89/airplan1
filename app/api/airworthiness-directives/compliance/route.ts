import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,complianceForecast,adMatrixSummary,adEffectivity,adComponentApplicability,componentComplianceForecast} from '../../../../lib/fleet-compliance';
import {currentSetting} from '../../../../lib/settings';
import {readWriteBody} from '../../../../lib/payload';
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
 const cutoverSetting=await currentSetting(env.DB!,a.scope,'ad_migration','evidence');
 const cutover=!!cutoverSetting;
 const ceMap=new Map<string,string[]>();
 if(cutover){
  const ceRows=(await env.DB!.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='compliance_evidence'").bind(a.scope).all()).results||[];
  for(const ce of ceRows as unknown[]){let dd:unknown={};try{dd=JSON.parse(ce.data)}catch{};const cid=String(dd.complianceId||'');if(!cid)continue;if(!ceMap.has(cid))ceMap.set(cid,[]);ceMap.get(cid)!.push(String(dd.documentVersionId||''));}
 }
 const matrix=directives.map(d=>{
  const aircraftCells=aircraft.map(p=>{
   const comp=compliance.find(cr=>cr.data.directiveId===d.id&&cr.data.aircraftId===p.id);
   const record=comp?{id:comp.id,state:String(comp.state||''),status:String(comp.data.status||''),applicability:String(comp.data.applicability||'pending'),applicabilityReason:String(comp.data.applicabilityReason||''),assessedBy:String(comp.data.assessedBy||''),assessedAt:String(comp.data.assessedAt||''),complianceDate:String(comp.data.complianceDate||''),complianceReference:String(comp.data.complianceReference||''),evidenceVersionId:cutover?(ceMap.get(comp.id)||[])[0]||'':String(comp.data.evidenceVersionId||''),evidenceVersionIds:cutover?(ceMap.get(comp.id)||[]): (Array.isArray(comp.data.evidenceVersionIds)?comp.data.evidenceVersionIds:[]),accomplishedParts:Array.isArray(comp.data.accomplishedParts)?comp.data.accomplishedParts:[],notes:String(comp.data.notes||''),plannedDate:String(comp.data.plannedDate||''),dueDate:String(comp.data.dueDate||''),complianceHours:comp.data.complianceHours!=null?String(comp.data.complianceHours):'',complianceCycles:comp.data.complianceCycles!=null?String(comp.data.complianceCycles):''}:null;
   return {aircraft:p,compliance:record,forecast:complianceForecast(d,record,today,p),scope:adEffectivity(d,p)};
  });
  const componentCells=components.map(cp=>{
   const comp=componentCompliance.find(cr=>cr.data.directiveId===d.id&&cr.data.componentId===cp.id);
   const record=comp?{id:comp.id,state:String(comp.state||''),status:String(comp.data.status||''),applicability:String(comp.data.applicability||'pending'),applicabilityReason:String(comp.data.applicabilityReason||''),assessedBy:String(comp.data.assessedBy||''),assessedAt:String(comp.data.assessedAt||''),complianceDate:String(comp.data.complianceDate||''),complianceReference:String(comp.data.complianceReference||''),evidenceVersionId:cutover?(ceMap.get(comp.id)||[])[0]||'':String(comp.data.evidenceVersionId||''),evidenceVersionIds:cutover?(ceMap.get(comp.id)||[]): (Array.isArray(comp.data.evidenceVersionIds)?comp.data.evidenceVersionIds:[]),accomplishedParts:Array.isArray(comp.data.accomplishedParts)?comp.data.accomplishedParts:[],notes:String(comp.data.notes||''),plannedDate:String(comp.data.plannedDate||''),dueDate:String(comp.data.dueDate||''),complianceHours:comp.data.complianceHours!=null?String(comp.data.complianceHours):'',complianceCycles:comp.data.complianceCycles!=null?String(comp.data.complianceCycles):''}:null;
   // 0.73.x — a recurring AD on a component is evaluated against the counters of the
   // host aircraft the component is installed on (not against the last reading itself).
   const scope=adComponentApplicability(d,cp.data,aircraft.find(p=>p.id===String(cp.data?.currentAircraftId||'')));
   return {component:{id:cp.id,name:String(cp.data?.name||cp.id),componentType:String(cp.data?.componentType||''),partNumber:String(cp.data?.partNumber||''),serialNumber:String(cp.data?.serialNumber||''),currentAircraftId:String(cp.data?.currentAircraftId||'')},compliance:record,forecast:componentComplianceForecast(d,record,today,cp,aircraft),scope};
  });
  return {directive:d,aircraft:aircraftCells,components:componentCells};
 });
 return Response.json({matrix,states:adComplianceStates,types:adDirectiveTypes,categories:adComplianceCategories,directives,archived,summary:adMatrixSummary(matrix),aircraft:aircraft.map(p=>{const refs=(p.data.catalogRefs||{}) as Record<string,unknown>;const snapshots=(p.data.catalogSnapshot||{}) as Record<string,unknown>;return{id:p.id,name:String(p.data.name||''),model:String(p.data.model||''),msn:String(p.data.msn||''),variantId:String(refs.variant||''),catalogRefs:refs,catalogSnapshot:snapshots,hours:p.data.hours!=null&&String(p.data.hours).trim()!==''?String(p.data.hours):'',cycles:p.data.cycles!=null&&String(p.data.cycles).trim()!==''?String(p.data.cycles):''}})});
}catch(e){return failure(e)}}

export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();lease=await acquireWrite(a,req);
 const db=env.DB!,b=await readWriteBody(req) as Record<string,unknown>;
 if(JSON.stringify(b).length>12000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const isComponent=!!b.componentId;
 const kind=isComponent?'component_compliance':'ad_compliance';
 // Resolve old record
 let old=(c.items as DomainRow[]).find(r=>r.id===b.id&&r.kind===kind);
 if(!old){
  if(isComponent) old=(c.items as DomainRow[]).find(r=>r.kind===kind&&r.data.directiveId===b.directiveId&&r.data.componentId===b.componentId);
  else old=(c.items as DomainRow[]).find(r=>r.kind===kind&&r.data.directiveId===b.directiveId&&r.data.aircraftId===b.aircraftId);
 }

 // Upsert branch
 requirePermission(a,isComponent?'manage_components':'manage_technical');
 if(old&&b.etag&&b.etag!==old.etag)throw new AccessError('تغير السجل. حدّث الصفحة',409);
 if(!b.directiveId)throw new AccessError('directiveId مطلوب',400);
 const directive=(c.items as DomainRow[]).find(r=>r.kind==='ad_directive'&&r.id===b.directiveId);
 if(!directive)throw new AccessError('التوجيه غير موجود',404);
 let aircraft:unknown=null;
 let componentRecord:DomainRow|null=null;
 if(isComponent){
  componentRecord=(c.records as DomainRow[]).find(r=>r.kind==='component'&&r.id===b.componentId)||null;
  if(!componentRecord)throw new AccessError('المكوّن غير موجود',404);
 } else {
  aircraft=(c.records as DomainRow[]).find(r=>r.kind==='aircraft'&&r.id===b.aircraftId);
  if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 }
 let data:unknown;
 if(isComponent){
  // Same evidence contract as the aircraft path: `normalizeCompliance` validates the
  // status, the compliance date/reference and the counter rules. The host aircraft
  // supplies current counters; a stored component (no host) keeps the date/reference
  // rule and skips the counter comparison.
  const host=(c.records as DomainRow[]).find(r=>r.kind==='aircraft'&&r.id===String(componentRecord?.data?.currentAircraftId||''));
  const validated=normalizeCompliance({...b,status:String(b.status||'pending')},old,directive,host||{id:'component:'+String(b.componentId),data:{}}) as Record<string,unknown>;
  data={directiveId:b.directiveId,componentId:b.componentId,status:validated.status,complianceDate:validated.complianceDate,complianceReference:validated.complianceReference,notes:validated.notes,plannedDate:validated.plannedDate||'',dueDate:validated.dueDate||'',accomplishedParts:Array.isArray(validated.accomplishedParts)?validated.accomplishedParts:[],applicability:validated.applicability||'pending',applicabilityReason:validated.applicabilityReason||'',assessedBy:validated.assessedBy||'',assessedAt:validated.assessedAt||'',...(validated.complianceHours!=null?{complianceHours:validated.complianceHours}:{}),...(validated.complianceCycles!=null?{complianceCycles:validated.complianceCycles}:{})};
 } else {
  data=normalizeCompliance(b,old,directive,aircraft);
 }
 // cutover: legacy evidence fields read-only
 const cutover=await currentSetting(db,a.scope,'ad_migration','evidence');
 if(cutover){
  if(old){data.evidenceVersionId=old.data?.evidenceVersionId||'';data.evidenceVersionIds=Array.isArray(old.data?.evidenceVersionIds)?old.data.evidenceVersionIds:[];}
  else {data.evidenceVersionId='';data.evidenceVersionIds=[];}
 }
 const code=isComponent?String(b.directiveId)+'|'+String(b.componentId):String(b.directiveId)+'|'+String(b.aircraftId);
 const state=old?(old.state||'draft'):'draft';
 data.state=state;
 const actors={modified:old?.modified_by||a.userId,submitted:old?.submitted_by,reviewed:old?.reviewed_by,approved:old?.approved_by};
 const result=await commitDomain(db,a,lock,old,kind,code,data,state,actors,[],()=>[],`امتثال ${isComponent?'مكوّن':'توجيه'} ${isComponent?b.componentId:b.aircraftId}: حفظ`);
 await releaseWrite(lease);lease=null;
 return Response.json({ok:true,id:result.id,etag:result.etag,state});
}catch(e){return failure(e)}finally{if(lease)await releaseWrite(lease)}}