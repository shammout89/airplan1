import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {readWriteBody} from '../../../lib/payload';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {base64Bytes,dispatchWebhooks,emitWebhookEvent,normalizeSubscription,webhookEvents,webhookMaxSubscriptions} from '../../../lib/webhooks';

export const dynamic='force-dynamic';

function decode(row:any){return {...row,data:typeof row.data==='string'?JSON.parse(row.data):row.data};}

function signingKey():Uint8Array|null{
  const source=env as unknown as Record<string,string|undefined>;
  const raw=source.WEBHOOK_SIGNING_KEY||source.AUDIT_SEAL_KEY;
  return raw?base64Bytes(raw):null;
}

export async function GET(){
  try{
    const a=await access(),db=env.DB!;
    const subscriptions=(await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='webhook_subscription' ORDER BY updated DESC,id").bind(a.scope).all()).results.map(decode);
    const deliveries=(await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='webhook_delivery' ORDER BY created DESC,id LIMIT 100").bind(a.scope).all()).results.map(decode).map((r:any)=>({id:r.id,state:r.state,type:r.data.type,subscriptionId:r.data.subscriptionId,eventId:r.data.eventId,attempts:r.data.attempts||0,lastStatus:r.data.lastStatus??null,lastError:r.data.lastError||'',occurredAt:r.data.occurredAt||r.created,deliveredAt:r.data.deliveredAt||null,lastAttemptAt:r.data.lastAttemptAt||null,nextAttemptAt:r.data.nextAttemptAt||null,exhausted:!!r.data.exhausted}));
    return Response.json({subscriptions,deliveries,events:webhookEvents,signingConfigured:!!signingKey()});
  }catch(e){return failure(e)}
}

export async function POST(req:Request){
  try{
    checkOrigin(req);
    const a=await access();requirePermission(a,'configure');
    const db=env.DB!;
    const b:any=await readWriteBody(req);
    if(JSON.stringify(b).length>200000)throw new Error('طلب كبير');
    if(b.action==='save'||b.action==='toggle'){
      const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
      const old=b.id?c.items.find((r:any)=>r.id===b.id&&r.kind==='webhook_subscription'):null;
      if(b.id&&!old)throw new AccessError('اشتراك Webhook غير موجود',404);
      if(old&&b.etag!==old.etag)throw new AccessError('تغير الاشتراك؛ حدّث الصفحة',409);
      if(!old){
        const count=(await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='webhook_subscription'").bind(a.scope).first()) as any;
        if(Number(count?.n||0)>=webhookMaxSubscriptions)throw new Error('بلغ الحد الأقصى لاشتراكات Webhook');
      }
      const valid=b.action==='toggle'?normalizeSubscription({...old.data,enabled:b.enabled!==false},old):normalizeSubscription(b,old);
      const code=old?.code||'WH-'+crypto.randomUUID().slice(0,8);
      const state=valid.data.enabled?'active':'disabled';
      const out=await commitDomain(db,a,lock,old,'webhook_subscription',code,valid.data,state,{modified:a.userId},[],()=>[],`Webhook ${valid.data.enabled?'enable':'disable'}: ${valid.data.name}`);
      return Response.json(out);
    }
    if(b.action==='dispatch'){
      const key=signingKey();
      if(!key)throw new Error('مفتاح توقيع Webhook غير مهيأ (WEBHOOK_SIGNING_KEY)');
      const result=await dispatchWebhooks(db,a.scope,{key});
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
