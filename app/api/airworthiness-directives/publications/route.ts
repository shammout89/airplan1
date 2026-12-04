import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {readWriteBody} from '../../../../lib/payload';
import {matchAdPublication,normalizeAdPublication} from '../../../../lib/ad-publications';

export const dynamic='force-dynamic';

export async function POST(req:Request){
  let lease:string|null=null;
  try{
    checkOrigin(req);
    const a=await access();requirePermission(a,'manage_technical');
    const b:any=await readWriteBody(req);
    if(JSON.stringify(b).length>64000)throw Error('منشور AD كبير');
    if(b.action!=='preview'&&b.action!=='import')throw Error('إجراء منشور AD غير صالح');
    const {directive,publication}=normalizeAdPublication(b.publication??b);
    const db=env.DB!;
    const c=await domainContext(db,a.scope);
    const aircraft=c.records.filter((r:any)=>r.kind==='aircraft');
    const match=matchAdPublication(directive,aircraft);
    const duplicate=c.items.find((r:any)=>r.kind==='ad_directive'&&String(r.data?.directiveNumber||'').trim().toLowerCase()===directive.directiveNumber.trim().toLowerCase())||null;
    if(b.action==='preview')return Response.json({ok:true,publication,directive,match,duplicate:duplicate?{id:duplicate.id,revision:duplicate.data?.revision||'',state:duplicate.state}:null});
    if(duplicate)throw new AccessError('رقم التوجيه مسجل بالفعل ('+(duplicate.data?.revision||'بلا إصدار')+')؛ أضف الإصدار الجديد من شاشة التوجيهات ليربط السابق',409);
    lease=await acquireWrite(a,req);
    const lock=await domainLock(db,a.scope);
    const result=await commitDomain(db,a,lock,null,'ad_directive',directive.directiveNumber,directive,'active',{modified:a.userId},[],()=>[],`استيراد منشور AD ${directive.directiveNumber} من ${publication.authority}: ${directive.subject.slice(0,80)} — منطبق ${match.counts.applicable} / غير منطبق ${match.counts.notApplicable} / MSN غير مسجل ${match.counts.unverified}`);
    return Response.json({ok:true,id:result.id,publication,directive,match});
  }catch(e){return failure(e)}
  finally{await releaseWrite(lease)}
}
