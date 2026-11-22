import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeDirective,adDirectiveTypes} from '../../../lib/fleet-compliance';
export const dynamic='force-dynamic';
export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 const directives=c.items.filter((r:any)=>r.kind==='ad_directive').map((r:any)=>({id:r.id,code:r.code,state:r.state,data:r.data,etag:r.etag,modifiedBy:r.modified_by,created:r.created,updated:r.updated}));
 const aircraft=c.records.filter((r:any)=>r.kind==='aircraft').map((r:any)=>({id:r.id,name:r.data.name,model:r.data.model}));
 return Response.json({directives,aircraft,types:adDirectiveTypes});
}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'manage_technical');lease=await acquireWrite(a,req);
 const db=env.DB!,b:any=await req.json();
 if(JSON.stringify(b).length>13000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const old=b.id?c.items.find((r:any)=>r.id===b.id&&r.kind==='ad_directive'):null;
 if(b.id&&!old)throw new AccessError('التوجيه غير موجود',404);
 if(old&&b.etag!==old.etag)throw new AccessError('تغير السجل؛ حدّث الصفحة',409);
 const valid=normalizeDirective(b.data||b,old);
 const state=old?.state||'active';
 const result=await commitDomain(db,a,lock,old,'ad_directive',valid.code,valid,state,{modified:a.userId},[],()=>[],`توجيه إلزامي: ${valid.directiveNumber} — ${valid.subject.slice(0,80)}`);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
