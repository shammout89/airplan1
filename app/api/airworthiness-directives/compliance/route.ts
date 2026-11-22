import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {normalizeCompliance,adComplianceStates,adDirectiveTypes} from '../../../../lib/fleet-compliance';
export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;code?:string;state:string;data:Record<string,unknown>};

export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 const directives=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state==='active');
 const aircraft=(c.records as DomainRow[]).filter(r=>r.kind==='aircraft');
 const compliance=(c.items as DomainRow[]).filter(r=>r.kind==='ad_compliance');
 // Build the compliance matrix: for each directive × aircraft, find the compliance record
 const matrix=directives.map(d=>({directive:d,aircraft:aircraft.map(p=>{const comp=compliance.find(cr=>cr.data.directiveId===d.id&&cr.data.aircraftId===p.id);return{aircraft:p,compliance:comp?{id:comp.id,status:String(comp.data.status||''),complianceDate:String(comp.data.complianceDate||''),complianceReference:String(comp.data.complianceReference||''),evidenceVersionId:String(comp.data.evidenceVersionId||''),notes:String(comp.data.notes||'')}:null}})}));
 return Response.json({matrix,states:adComplianceStates,types:adDirectiveTypes,directives,aircraft:aircraft.map(p=>({id:p.id,name:String(p.data.name||''),model:String(p.data.model||'')}))});
}catch(e){return failure(e)}}

export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'manage_technical');lease=await acquireWrite(a,req);
 const db=env.DB!,b=await req.json() as Record<string,unknown>;
 if(JSON.stringify(b).length>8000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const directive=(c.items as DomainRow[]).find(r=>r.id===b.directiveId&&r.kind==='ad_directive');
 if(!directive)throw new AccessError('التوجيه غير موجود',404);
 const aircraft=(c.records as DomainRow[]).find(r=>r.id===b.aircraftId&&r.kind==='aircraft');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 requireAircraftIdInScope(a,String(b.aircraftId||''));
 const old=(c.items as DomainRow[]).find(r=>r.kind==='ad_compliance'&&r.data.directiveId===b.directiveId&&r.data.aircraftId===b.aircraftId);
 const valid=normalizeCompliance(b,old,directive,aircraft);
 const result=await commitDomain(db,a,lock,old,'ad_compliance',valid.code,valid,'active',{modified:a.userId},[],()=>[],`امتثال توجيه ${String(directive.data.directiveNumber||'')} للطائرة ${String(aircraft.data.name||'')}: ${valid.status}`);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
