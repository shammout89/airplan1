import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requireAircraftIdInScope,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {readWriteBody} from '../../../lib/payload';
import {buildReturnPackage,signReturnPackage,normalizeReturnPackageRecord,compareReturnPackages,returnPackagePdf,returnPackageStatuses,returnPackageFormat} from '../../../lib/return-package';
import {emitWebhookEvent} from '../../../lib/webhooks';

export const dynamic='force-dynamic';

function pdfResponse(pkg:any,aircraftId:string,version?:number){
  if(!pkg||typeof pkg!=='object'||pkg.format!==returnPackageFormat)throw new Error('محتوى الحزمة غير صالح');
  const name='return-package-'+aircraftId+(version?'-v'+version:'')+'.pdf';
  return new Response(returnPackagePdf(pkg) as BodyInit,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+name+'"'}});
}

async function generate(a:any,aircraftId:string,sign:boolean,signer:string){
  const db=env.DB!;
  const c:any=await domainContext(db,a.scope);
  const aircraft=c.records.find((r:any)=>r.id===aircraftId&&r.kind==='aircraft');
  if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
  await requireAircraftIdInScope(a,aircraftId);
  let pkg=await buildReturnPackage({
    aircraft,
    directives:c.items.filter((r:any)=>r.kind==='ad_directive'),
    compliance:c.items.filter((r:any)=>r.kind==='ad_compliance'),
    components:c.planning.filter((r:any)=>r.kind==='component'),
    defects:c.items.filter((r:any)=>['defect','deferral','defect_extension','rectification'].includes(r.kind)),
    tasks:c.records.filter((r:any)=>r.kind==='task'),
    completions:c.completions,
    assemblies:c.items.filter((r:any)=>r.kind==='assembly'),
    packages:c.planning.filter((r:any)=>r.kind==='package'),
    workCards:c.items.filter((r:any)=>r.kind==='work_card'),
    leaseContracts:c.items.filter((r:any)=>r.kind==='lease_contract'),
    settlements:c.items.filter((r:any)=>r.kind==='lease_settlement'),
    documents:c.items.filter((r:any)=>r.kind==='document'),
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
    const url=new URL(req.url);
    const aircraftId=String(url.searchParams.get('aircraftId')||'').trim();
    if(!aircraftId)throw new Error('aircraftId مطلوب');
    if(url.searchParams.get('records')==='1'){
      const c:any=await domainContext(env.DB!,a.scope,{flights:'none'});
      const records=c.items.filter((r:any)=>r.kind==='return_package'&&r.data?.aircraftId===aircraftId)
        .map((r:any)=>({id:r.id,code:r.code,etag:r.etag,data:r.data,created:r.created,updated:r.updated}))
        .sort((x:any,y:any)=>Number(y.data.version)-Number(x.data.version));
      return Response.json({ok:true,records,statuses:returnPackageStatuses});
    }
    if(url.searchParams.get('pdf')==='1'&&url.searchParams.get('id')){
      const c:any=await domainContext(env.DB!,a.scope,{flights:'none'});
      const row=c.items.find((r:any)=>r.id===url.searchParams.get('id')&&r.kind==='return_package'&&r.data?.aircraftId===aircraftId);
      if(!row)throw new AccessError('حزمة الإرجاع غير موجودة',404);
      return pdfResponse(row.data.payload,aircraftId,row.data.version);
    }
    const {pkg,signed}=await generate(a,aircraftId,false,a.userId);
    if(url.searchParams.get('pdf')==='1'){
      return pdfResponse(pkg,aircraftId);
    }
    return Response.json({ok:true,signed,package:pkg});
  }catch(e){return failure(e)}
}

export async function POST(req:Request){let lease:string|null=null;try{
  const a=await access();
  const b:any=await readWriteBody(req).catch(()=>({}));
  const aircraftId=String(b?.aircraftId||'').trim();
  const action=String(b?.action||'generate');
  if(action==='generate'){
    if(!aircraftId)throw new Error('aircraftId مطلوب');
    const {pkg,signed}=await generate(a,aircraftId,b.sign===true,b.signer||a.userId);
    let webhookQueued=false;
    if(signed){try{webhookQueued=(await emitWebhookEvent(env.DB!,a.scope,'return_package.signed',{aircraftId:pkg.aircraftId,digest:pkg.digest,generatedAt:pkg.generatedAt,leaseContractId:pkg.leaseContractId})).queued>0;}catch{webhookQueued=false;}}
    return Response.json({ok:true,signed,webhookQueued,package:pkg});
  }
  checkOrigin(req);
  if(action==='compare'){
    if(!aircraftId)throw new Error('aircraftId مطلوب');
    const c:any=await domainContext(env.DB!,a.scope,{flights:'none'});
    const records=c.items.filter((r:any)=>r.kind==='return_package'&&r.data?.aircraftId===aircraftId).sort((x:any,y:any)=>Number(y.data.version)-Number(x.data.version));
    const base=b.baselineId?records.find((r:any)=>r.id===b.baselineId):records.find((r:any)=>!b.currentId||r.id!==b.currentId);
    if(!base)throw new Error('لا توجد حزمة سابقة للمقارنة');
    const {pkg}=await generate(a,aircraftId,false,a.userId);
    return Response.json({ok:true,baselineId:base.id,baselineVersion:base.data.version,current: pkg,comparison:compareReturnPackages(base.data.payload,pkg)});
  }
  if(action==='pdf'){
    if(b.id){
      const c:any=await domainContext(env.DB!,a.scope,{flights:'none'});
      const row=c.items.find((r:any)=>r.id===b.id&&r.kind==='return_package'&&(!aircraftId||r.data?.aircraftId===aircraftId));
      if(!row)throw new AccessError('حزمة الإرجاع غير موجودة',404);
      return pdfResponse(row.data.payload,row.data.aircraftId,row.data.version);
    }
    if(!aircraftId)throw new Error('aircraftId مطلوب');
    const {pkg}=await generate(a,aircraftId,b.sign===true,b.signer||a.userId);
    return pdfResponse(pkg,aircraftId);
  }
  requirePermission(a,'manage_technical');
  lease=await acquireWrite(a,req);
  const db=env.DB!;
  if(action==='save'){
    if(!aircraftId)throw new Error('aircraftId مطلوب');
    const lock=await domainLock(db,a.scope),c:any=await domainContext(db,a.scope);
    const existing=c.items.filter((r:any)=>r.kind==='return_package'&&r.data?.aircraftId===aircraftId);
    const version=existing.reduce((m:number,r:any)=>Math.max(m,Number(r.data?.version)||0),0)+1;
    const {pkg}=await generate(a,aircraftId,b.sign===true,b.signer||a.userId);
    const data=normalizeReturnPackageRecord({aircraftId,version,status:'draft',payload:pkg});
    const result=await commitDomain(db,a,lock,null,'return_package','RP-'+aircraftId+'-v'+version,data,'active',{modified:a.userId},[],()=>[],`حزمة إرجاع ${pkg.aircraftName||aircraftId} — إصدار ${version}`);
    return Response.json(result);
  }
  if(!b.id)throw new Error('معرف الحزمة مطلوب');
  const lock=await domainLock(db,a.scope),c:any=await domainContext(db,a.scope);
  const old=c.items.find((r:any)=>r.id===b.id&&r.kind==='return_package');
  if(!old)throw new AccessError('حزمة الإرجاع غير موجودة',404);
  if(b.etag&&b.etag!==old.etag)throw new AccessError('تغير السجل؛ حدّث الصفحة',409);
  const newer=c.items.some((r:any)=>r.kind==='return_package'&&r.data?.aircraftId===old.data?.aircraftId&&Number(r.data?.version)>Number(old.data?.version||0));
  if(newer)throw new AccessError('يوجد إصدار أحدث من الحزمة؛ استخدم الإصدار الأحدث',409);
  const d=structuredClone(old.data);
  const now=new Date().toISOString();
  if(action==='submit'){if(!['draft','rejected'].includes(d.status))throw new Error('الحزمة ليست مسودة أو مرفوضة');d.status='submitted';d.submittedBy=a.userId;d.submittedAt=now;delete d.rejectedBy;delete d.rejectedAt;delete d.rejectionReason}
  else if(action==='approve'){if(d.status!=='submitted')throw new Error('الحزمة ليست مُرسلة للاعتماد');d.status='approved';d.approvedBy=a.userId;d.approvedAt=now}
  else if(action==='reject'){if(d.status!=='submitted')throw new Error('الحزمة ليست مُرسلة للاعتماد');const reason=String(b.reason||'').trim().slice(0,2000);if(!reason)throw new Error('أدخل سبب الرفض');d.status='rejected';d.rejectedBy=a.userId;d.rejectedAt=now;d.rejectionReason=reason}
  else if(action==='acknowledge'){if(!['approved','acknowledged'].includes(d.status))throw new Error('يلزم اعتماد الحزمة أولاً');d.status='acknowledged';d.lessorAck={receivedBy:String(b.receivedBy||'').trim().slice(0,150),receivedAt:now,note:String(b.note||'').trim().slice(0,1000)};if(!d.lessorAck.receivedBy)throw new Error('أدخل مستلم الحزمة من المؤجر')}
  else if(action==='deliver'){if(!['approved','acknowledged','delivered'].includes(d.status))throw new Error('يلزم اعتماد الحزمة أولاً');d.status='delivered';d.delivery={method:String(b.method||'').trim().slice(0,100),recipient:String(b.recipient||'').trim().slice(0,150),reference:String(b.reference||'').trim().slice(0,100),sentAt:now};if(!d.delivery.recipient)throw new Error('أدخل الجهة المستلمة')}
  else throw new Error('إجراء غير صالح');
  const data=normalizeReturnPackageRecord(d,old);
  const result=await commitDomain(db,a,lock,old,'return_package',old.code||('RP-'+aircraftId+'-v'+data.version),data,'active',{modified:a.userId},[],()=>[],`حزمة إرجاع ${aircraftId} — ${returnPackageStatuses[data.status]||data.status}`);
  return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
