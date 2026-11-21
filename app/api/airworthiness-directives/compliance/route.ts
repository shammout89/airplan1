import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {normalizeCompliance,adComplianceStates} from '../../../../lib/fleet-compliance';
export const dynamic='force-dynamic';
export async function GET(req:Request){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 const directives=c.items.filter((r:any)=>r.kind==='ad_directive'&&r.state==='active');
 const aircraft=c.records.filter((r:any)=>r.kind==='aircraft');
 const compliance=c.items.filter((r:any)=>r.kind==='ad_compliance');
 // Build the compliance matrix: for each directive × aircraft, find the compliance record
 const matrix=directives.map((d:any)=>({directive:d,aircraft:aircraft.map((p:any)=>{const comp=compliance.find((cr:any)=>cr.data.directiveId===d.id&&cr.data.aircraftId===p.id);return{aircraft:p,compliance:comp?{id:comp.id,status:comp.data.status,complianceDate:comp.data.complianceDate,complianceReference:comp.data.complianceReference,notes:comp.data.notes}:null}})}));
 return Response.json({matrix,states:adComplianceStates,directives,aircraft:aircraft.map((p:any)=>({id:p.id,name:p.data.name,model:p.data.model}))});
}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'manage_technical');lease=await acquireWrite(a,req);
 const db=env.DB!,b:any=await req.json();
 if(JSON.stringify(b).length>8000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const directive=c.items.find((r:any)=>r.id===b.directiveId&&r.kind==='ad_directive');
 if(!directive)throw new AccessError('التوجيه غير موجود',404);
 const aircraft=c.records.find((r:any)=>r.id===b.aircraftId&&r.kind==='aircraft');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 requireAircraftIdInScope(a,b.aircraftId);
 const old=c.items.find((r:any)=>r.kind==='ad_compliance'&&r.data.directiveId===b.directiveId&&r.data.aircraftId===b.aircraftId);
 const valid=normalizeCompliance(b,old,directive,aircraft);
 const result=await commitDomain(db,a,lock,old,'ad_compliance',valid.code,valid,'active',{modified:a.userId},[],()=>[],`امتثال توجيه ${directive.data.directiveNumber} للطائرة ${aircraft.data.name}: ${valid.status}`);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
