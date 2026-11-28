import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeDirectiveAuthority,seedDefaultDirectiveAuthorities} from '../../../lib/directive-authorities';
import {readWriteBody} from '../../../lib/payload';
interface AuthorityBody { id?: string; etag?: string; name?: unknown; data?: { name?: unknown } }
interface DomainRow { id: string; kind: string; state: string; etag: string; data: { name?: string }; created?: string }
export const dynamic='force-dynamic';
export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 let items=c.items.filter((r: DomainRow)=>r.kind==='directive_authority'&&r.state==='active');
 // 0.57.0 — بذر كسول: مساحة عمل قائمة قبل هذا الإصدار تحصل على القائمة المعتمدة (18 جهة)
 // عند أول قراءة؛ البذر آمن للتزامن (معرفات حتمية + INSERT OR IGNORE) وكما في نمط المطارات.
 if(!items.length){await seedDefaultDirectiveAuthorities(env.DB!,a.scope);const c2=await domainContext(env.DB!,a.scope);items=c2.items.filter((r: DomainRow)=>r.kind==='directive_authority'&&r.state==='active')}
 return Response.json({authorities:items.map((r: DomainRow)=>({id:r.id,data:r.data,etag:r.etag}))});
}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'configure');lease=await acquireWrite(a,req);
 const db=env.DB!,b=(await readWriteBody(req)) as AuthorityBody;
 if(JSON.stringify(b).length>5000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const old=b.id?c.items.find((r: DomainRow)=>r.id===b.id&&r.kind==='directive_authority'):null;
 if(b.id&&!old)throw new AccessError('الجهة المصدرة غير موجودة',404);
 if(old&&b.etag!==old.etag)throw new AccessError('تغير السجل؛ حدّث الصفحة',409);
 const valid=normalizeDirectiveAuthority(b.data||b,old);
 // Duplicate name guard (same normalized name among active entries)
 const dup=c.items.find((r: DomainRow)=>r.kind==='directive_authority'&&r.state==='active'&&String(r.data?.name||'').trim()===valid.data.name&&r.id!==b.id);
 if(dup&&!old)throw Error(`الجهة المصدرة «${valid.data.name}» موجودة مسبقاً`);
 const result=await commitDomain(db,a,lock,old,'directive_authority',valid.code,valid.data,'active',{modified:a.userId},[],()=>[],`جهة مصدرة للتوجيهات: ${valid.data.name}`);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
export async function DELETE(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'configure');lease=await acquireWrite(a,req);
 const db=env.DB!,b=(await readWriteBody(req)) as AuthorityBody;
 if(!b.id)throw Error('معرف الجهة المصدرة مطلوب');
 const now=new Date().toISOString();
 await db.batch([db.prepare('DELETE FROM extension_items WHERE id=? AND workspace_id=? AND kind=?').bind(b.id,a.scope,'directive_authority'),db.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(),a.scope,`${a.email} — حذف جهة مصدرة`,now)]);
 return Response.json({ok:true});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
