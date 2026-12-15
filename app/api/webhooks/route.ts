import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {readWriteBody} from '../../../lib/payload';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {base64Bytes,dispatchWebhooks,emitWebhookEvent,normalizeSubscription,publicSubscription,sealWebhookSecret,webhookEvents,webhookKeyId,webhookMaxSubscriptions,webhookSecret} from '../../../lib/webhooks';

export const dynamic='force-dynamic';

function decode(row:Record<string,unknown>){return {...row,data:typeof row.data==='string'?JSON.parse(String(row.data)):row.data};}

function signingKey():Uint8Array|null{
  const source=env as unknown as Record<string,string|undefined>;
  const raw=source.WEBHOOK_SIGNING_KEY||source.AUDIT_SEAL_KEY;
  return raw?base64Bytes(raw):null;
}

export async function GET(){
  try{
    const a=await access(),db=env.DB!;
    const subscriptions=(await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='webhook_subscription' ORDER BY updated DESC,id").bind(a.scope).all()).results.map(decode).map(publicSubscription);
    const deliveries=(await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='webhook_delivery' ORDER BY created DESC,id LIMIT 100").bind(a.scope).all()).results.map(decode).map((r:Record<string,unknown>)=>{const d=r.data as Record<string,unknown>;return {id:r.id,state:r.state,type:d.type,subscriptionId:d.subscriptionId,eventId:d.eventId,attempts:d.attempts||0,lastStatus:d.lastStatus??null,lastError:d.lastError||'',occurredAt:d.occurredAt||r.created,deliveredAt:d.deliveredAt||null,lastAttemptAt:d.lastAttemptAt||null,nextAttemptAt:d.nextAttemptAt||null,exhausted:!!d.exhausted};});
    return Response.json({subscriptions,deliveries,events:webhookEvents,signingConfigured:!!signingKey()});
  }catch(e){return failure(e)}
}

export async function POST(req:Request){
  try{
    checkOrigin(req);
    const a=await access();requirePermission(a,'configure');
    const db=env.DB!;
    const b= await readWriteBody(req);
    if(JSON.stringify(b).length>200000)throw new Error('طلب كبير');
    if(b.action==='save'||b.action==='toggle'){
      const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
      const old=b.id?c.items.find((r:Record<string,unknown>)=>r.id===b.id&&r.kind==='webhook_subscription'):null;
      if(b.id&&!old)throw new AccessError('اشتراك Webhook غير موجود',404);
      if(old&&b.etag!==old.etag)throw new AccessError('تغير الاشتراك؛ حدّث الصفحة',409);
      if(!old){
        const count=(await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='webhook_subscription'").bind(a.scope).first()) as Record<string,unknown>;
        if(Number(count?.n||0)>=webhookMaxSubscriptions)throw new Error('بلغ الحد الأقصى لاشتراكات Webhook');
      }
      const valid=b.action==='toggle'?normalizeSubscription({...old.data,enabled:b.enabled!==false},old):normalizeSubscription(b,old);
      // A subscription cannot be signed without its own secret; the master key seals it
      // at rest and is never sent to the browser.
      const master=signingKey();
      if(!master)throw new Error('المفتاح الرئيسي لأسرار Webhook غير مهيأ (WEBHOOK_SIGNING_KEY)');
      let issued='';
      if(!valid.data.secretSealed){
        issued=webhookSecret();
        valid.data.secretSealed=await sealWebhookSecret(master,issued);
        valid.data.secretKeyId=await webhookKeyId(base64Bytes(issued));
      }
      const code=old?.code||'WH-'+crypto.randomUUID().slice(0,8);
      const state=valid.data.enabled?'active':'disabled';
      const out=await commitDomain(db,a,lock,old,'webhook_subscription',code,valid.data,state,{modified:a.userId},[],()=>[],`Webhook ${valid.data.enabled?'enable':'disable'}: ${valid.data.name}`);
      return Response.json(issued?{...out,secret:issued,secretKeyId:valid.data.secretKeyId}:out);
    }
    if(b.action==='rotate'){
      const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
      const old=c.items.find((r:Record<string,unknown>)=>r.id===b.id&&r.kind==='webhook_subscription');
      if(!old)throw new AccessError('اشتراك Webhook غير موجود',404);
      if(b.etag!==old.etag)throw new AccessError('تغير الاشتراك؛ حدّث الصفحة',409);
      const master=signingKey();
      if(!master)throw new Error('المفتاح الرئيسي لأسرار Webhook غير مهيأ (WEBHOOK_SIGNING_KEY)');
      const secret=webhookSecret();
      const valid=normalizeSubscription({...old.data,secretSealed:await sealWebhookSecret(master,secret),secretKeyId:await webhookKeyId(base64Bytes(secret))},old);
      const out=await commitDomain(db,a,lock,old,'webhook_subscription',old.code,valid.data,old.state,{modified:a.userId},[],()=>[],`Webhook secret rotation: ${valid.data.name}`);
      return Response.json({...out,secret,secretKeyId:valid.data.secretKeyId});
    }
    if(b.action==='dispatch'){
      const key=signingKey();
      if(!key)throw new Error('مفتاح توقيع Webhook غير مهيأ (WEBHOOK_SIGNING_KEY)');
      const result=await dispatchWebhooks(db,a.scope,{masterKey:key});
      return Response.json({ok:true,...result});
    }
    if(b.action==='emit'){
      if(!(webhookEvents as readonly string[]).includes(String(b.type)))throw new Error('نوع حدث Webhook غير مدعوم');
      if(JSON.stringify(b.data??{}).length>32000)throw new Error('بيانات حدث Webhook كبيرة');
      const result=await emitWebhookEvent(db,a.scope,String(b.type),b.data??{});
      return Response.json({ok:true,...result});
    }
    throw new Error('إجراء غير صالح');
  }catch(e){return failure(e)}
}
