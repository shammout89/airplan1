import {env} from 'cloudflare:workers';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {members,audit} from '../../../db/schema';
import {and,eq} from 'drizzle-orm';
import {roleLabels,AccessError} from '../../../lib/permissions';
import {readJson,teamWriteSchema} from '../../../lib/payload';
export const dynamic='force-dynamic';
type LocalAuth = { directory: (user: unknown) => Promise<unknown>; user: (id: string) => Promise<Record<string,unknown>>; updateAccount: (actor: unknown, payload: Record<string,unknown>) => Promise<unknown>; resetEnrollment: (actor: unknown, accountId: unknown) => Promise<{token?: string; user?: unknown}>; invite: (...args: unknown[]) => Promise<{token?: string; user?: unknown}>; createAccount: (...args: unknown[]) => Promise<{token?: string; user?: unknown}> };
function localAuth(){const auth=(env as Record<string,unknown>).LOCAL_AUTH;if(!auth)throw new AccessError('تعذر الوصول إلى إدارة المستخدمين المحلية',503);return auth as LocalAuth}
export async function GET(){try{const a=await access();requirePermission(a,'manage_members');if(env.AUTH_PROVIDER==='local'){const auth=localAuth();return Response.json({members:await auth.directory(await auth.user(a.userId)),ownerUserId:a.workspace.ownerUserId,local:true,canCreate:a.isOwner})}return Response.json({members:await a.db.select().from(members).where(eq(members.workspaceId,a.scope)),ownerUserId:a.workspace.ownerUserId})}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{checkOrigin(req);const a=await access();requirePermission(a,'manage_members');lease=await acquireWrite(a,req);const body=await readJson(req,teamWriteSchema,16384) as Record<string,unknown>;const now=new Date().toISOString();
 if(env.AUTH_PROVIDER==='local'){
  const auth=localAuth(),actor=await auth.user(a.userId),action=String(body.action||(body.id?'update':'create'));
  if(!['create','invite','update','reset'].includes(action))throw new Error('إجراء غير صالح');
  if(action==='update'){await auth.updateAccount(actor,{id:body.id,accountId:body.accountId,role:body.role,state:body.state||'active'});return Response.json({ok:true,message:'تم حفظ الدور وحالة المستخدم'})}
  if(!a.isOwner)throw new AccessError('إنشاء الحسابات وإعادة ضبط كلمات المرور متاحان لمالك المساحة فقط');
  let result;
  if(action==='reset')result=await auth.resetEnrollment(actor,body.accountId);
  else{
   if(!Object.hasOwn(roleLabels,String(body.role))||!['active','disabled'].includes(String(body.state||'active')))throw new Error('دور أو حالة غير صحيحة');
   if(action==='invite')result=await auth.invite(actor,body.email,body.name,body.role,body.state||'active');
   else{
    if(body.password!==body.confirm)throw new Error('كلمتا المرور غير متطابقتين');
    const run=(env as Record<string,unknown>).LOCAL_PASSWORD_OPERATION as ((fn: () => Promise<unknown>) => Promise<unknown>) | undefined;if(!run)throw new AccessError('تعذر إنشاء الحساب الآن؛ أعد المحاولة',503);
    try{result=await run(()=>auth.createAccount(actor,body.email,body.name,body.role,body.password,body.state||'active'))}catch(e: unknown){const err=e as {status?:number;message?:string}; if(err.status===429)throw new AccessError(err.message||'rate limited',429);throw e}
   }
  }
  return Response.json({ok:true,message:action==='reset'?'تم إصدار رابط إعادة ضبط كلمة المرور':action==='invite'?'تم إنشاء المستخدم ورابط تفعيله':'تم إنشاء المستخدم',...((result as {token?:string}).token?{activationURL:new URL('/auth/activate?token='+(result as {token?:string}).token,String((env as Record<string,unknown>).LOCAL_PUBLIC_ORIGIN||new URL(req.url).origin)).href}:{}),user:(result as {user?:unknown}).user});
 }
 const role=body.role,state=body.state||'active';if(!Object.hasOwn(roleLabels,String(role))||!['active','disabled'].includes(String(state)))throw new Error('دور أو حالة غير صحيحة');
 let member;if(body.id){member=(await a.db.select().from(members).where(and(eq(members.workspaceId,a.scope),eq(members.id,String(body.id))))) [0];if(!member)throw new AccessError('العضو غير موجود',404);if(member.userId===a.workspace.ownerUserId)throw new AccessError('صلاحيات المالك محمية ولا يمكن تعطيله أو تغيير دوره');}
 const email=member?.email||String(body.email||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw new Error('أدخل بريدًا إلكترونيًا صحيحًا');
 const same=(await a.db.select().from(members).where(and(eq(members.workspaceId,a.scope),eq(members.email,email))))[0];if(!body.id&&same)throw new Error('هذا البريد موجود بالفعل');
 const write=member?a.db.update(members).set({role:String(role),state:String(state),updated:now}).where(and(eq(members.id,member.id),eq(members.workspaceId,a.scope))):a.db.insert(members).values({id:crypto.randomUUID(),workspaceId:a.scope,email,userId:null,role:String(role),state:String(state),created:now,updated:now});
 await a.db.batch([write,a.db.insert(audit).values({id:crypto.randomUUID(),owner:a.scope,action:`${a.email} — ${member?'تحديث عضوية':'إضافة عضوية'}: ${email} / ${roleLabels[String(role)]} / ${state}`,created:now})]);return Response.json({ok:true});
 }catch(e){return failure(e)}finally{await releaseWrite(lease)}}
