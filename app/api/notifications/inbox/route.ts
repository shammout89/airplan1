import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure} from '../../../../lib/access';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {readJson,notificationInboxSchema} from '../../../../lib/payload';
export const dynamic='force-dynamic';

export async function GET(){
 try{
  const a=await access(),db=env.DB!;
  const rows=(await db.prepare("SELECT id,state,data,created FROM extension_items WHERE workspace_id=? AND kind='user_notification' AND json_extract(data,'$.userId')=? ORDER BY created DESC,id DESC LIMIT 50").bind(a.scope,a.userId).all()).results as Record<string, unknown>[];
  const items=rows.map((r:Record<string,unknown>)=>{const d=JSON.parse(String(r.data)) as Record<string,unknown>;return {id:r.id,title:d.title||'إشعار',entity:d.entity||'',targetId:d.targetId||'',step:d.step??0,rejectionReason:d.rejectionReason||'',createdAt:d.createdAt||r.created,read:r.state!=='open'}});
  const readRows=(await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='notification_read' AND json_extract(data,'$.userId')=?").bind(a.scope,a.userId).all()).results as Record<string, unknown>[];
  const readIds=readRows.map((r:Record<string,unknown>)=>(JSON.parse(String(r.data)) as Record<string,unknown>).itemId);
  return Response.json({items,readIds,unread:items.filter((i:Record<string,unknown>)=>!i.read).length});
 }catch(e){return failure(e)}
}

export async function POST(req:Request){
 let lease:string|null=null;
 try{
  checkOrigin(req);
  const a=await access();
  lease=await acquireWrite(a,req);
  const b= await readJson(req,notificationInboxSchema,16384);
  const db=env.DB!,now=new Date().toISOString(),statements: D1PreparedStatement[]=[];
  for(const id of b.ids){
   // Only the owner of the notification can mark it read.
   statements.push(db.prepare("INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM extension_items WHERE workspace_id=? AND id=? AND kind='user_notification' AND json_extract(data,'$.userId')=?)").bind(crypto.randomUUID(),a.scope,'notification_read','notification-read:'+a.userId+':'+id,'read',JSON.stringify({userId:a.userId,itemId:id,readAt:now}),crypto.randomUUID(),a.email,now,now,a.scope,id,a.userId));
   statements.push(db.prepare("UPDATE extension_items SET state='read',etag=?,updated=? WHERE workspace_id=? AND id=? AND kind='user_notification' AND json_extract(data,'$.userId')=?").bind(crypto.randomUUID(),now,a.scope,id,a.userId));
  }
  await db.batch(statements);
  return Response.json({ok:true});
 }catch(e){return failure(e)}
 finally{await releaseWrite(lease)}
}
