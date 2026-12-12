import {env} from 'cloudflare:workers';
import {access,failure,requireAircraftIdInScope} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {domainContext} from '../../../lib/domain';
import {readWriteBody} from '../../../lib/payload';
import {buildReturnPackage,signReturnPackage} from '../../../lib/return-package';
import {emitWebhookEvent} from '../../../lib/webhooks';

export const dynamic='force-dynamic';

async function generate(a:unknown,aircraftId:string,sign:boolean,signer:string){
  const db=env.DB!;
  const c:unknown=await domainContext(db,a.scope);
  const aircraft=c.records.find((r:unknown)=>r.id===aircraftId&&r.kind==='aircraft');
  if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
  await requireAircraftIdInScope(a,aircraftId);
  let pkg=await buildReturnPackage({
    aircraft,
    directives:c.items.filter((r:unknown)=>r.kind==='ad_directive'),
    compliance:c.items.filter((r:unknown)=>r.kind==='ad_compliance'),
    components:c.planning.filter((r:unknown)=>r.kind==='component'),
    defects:c.items.filter((r:unknown)=>['defect','deferral','defect_extension','rectification'].includes(r.kind)),
    tasks:c.records.filter((r:unknown)=>r.kind==='task'),
    completions:c.completions,
    assemblies:c.items.filter((r:unknown)=>r.kind==='assembly'),
    packages:c.planning.filter((r:unknown)=>r.kind==='package'),
    workCards:c.items.filter((r:unknown)=>r.kind==='work_card'),
    leaseContracts:c.items.filter((r:unknown)=>r.kind==='lease_contract'),
    settlements:c.items.filter((r:unknown)=>r.kind==='lease_settlement'),
    documents:c.items.filter((r:unknown)=>r.kind==='document'),
    versions:c.versions,
    flights:c.flights,
  });
  let signed=false;
  if(sign){
    const raw=(env as unknown as Record<string,string|undefined>).AUDIT_SEAL_KEY;
    if(raw){
      const bytes=Uint8Array.from(atob(String(raw).trim()),(ch)=>ch.charCodeAt(0));
      if(bytes.length!==32)throw new Error('مفتاح الختم يجب أن يكون 32 بايت Base64');
      pkg=await signReturnPackage(pkg,signer,bytes);
      signed=true;
    }
  }
  return {pkg,signed};
}

export async function GET(req:Request){
  try{
    const a=await access();
    const aircraftId=String(new URL(req.url).searchParams.get('aircraftId')||'').trim();
    if(!aircraftId)throw new Error('aircraftId مطلوب');
    const {pkg,signed}=await generate(a,aircraftId,false,a.userId);
    return Response.json({ok:true,signed,package:pkg});
  }catch(e){return failure(e)}
}

export async function POST(req:Request){
  try{
    const a=await access();
    const b:unknown=await readWriteBody(req).catch(()=>({}));
    const aircraftId=String(b?.aircraftId||'').trim();
    if(!aircraftId)throw new Error('aircraftId مطلوب');
    const {pkg,signed}=await generate(a,aircraftId,b.sign===true,b.signer||a.userId);
    let webhookQueued=false;
    if(signed){try{webhookQueued=(await emitWebhookEvent(env.DB!,a.scope,'return_package.signed',{aircraftId:pkg.aircraftId,digest:pkg.digest,generatedAt:pkg.generatedAt,leaseContractId:pkg.leaseContractId})).queued>0;}catch{webhookQueued=false;}}
    return Response.json({ok:true,signed,webhookQueued,package:pkg});
  }catch(e){return failure(e)}
}
