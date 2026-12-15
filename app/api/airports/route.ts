import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeAirport} from '../../../lib/airports';
import {readWriteBody} from '../../../lib/payload';
export const dynamic='force-dynamic';
export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope,{flights:'none'});
 const airports=c.items.filter((r:Record<string,unknown>)=>r.kind==='airport'&&r.state==='active').map((r:Record<string,unknown>)=>({id:r.id,data:r.data,etag:r.etag}));
 return Response.json({airports});
}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'configure');lease=await acquireWrite(a,req);
 const db=env.DB!,b= await readWriteBody(req);
 if(JSON.stringify(b).length>5000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const old=b.id?c.items.find((r:Record<string,unknown>)=>r.id===b.id&&r.kind==='airport'):null;
 if(b.id&&!old)throw new AccessError('المطار غير موجود',404);
 if(old&&b.etag!==old.etag)throw new AccessError('تغير السجل؛ حدّث الصفحة',409);
 const valid=normalizeAirport(b.data||b,old);
 // Check for duplicate IATA code
 const dup=c.items.find((r:Record<string,unknown>)=>r.kind==='airport'&&r.state==='active'&&(r.data as Record<string,unknown>)?.iataCode===valid.data.iataCode&&r.id!==b.id);
 if(dup&&!old)throw Error(`رمز IATA ${valid.data.iataCode} موجود مسبقاً`);
 const result=await commitDomain(db,a,lock,old,'airport',valid.code,valid.data,'active',{modified:a.userId},[],()=>[],`مطار: ${valid.data.iataCode} — ${valid.data.name}`);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
export async function DELETE(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'configure');lease=await acquireWrite(a,req);
 const db=env.DB!,b= await readWriteBody(req);
 if(!b.id)throw Error('معرف المطار مطلوب');
 const now=new Date().toISOString();
 await db.batch([db.prepare('DELETE FROM extension_items WHERE id=? AND workspace_id=? AND kind=?').bind(b.id,a.scope,'airport'),db.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(),a.scope,`${a.email} — حذف مطار`,now)]);
 return Response.json({ok:true});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
