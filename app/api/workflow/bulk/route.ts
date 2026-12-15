// Recommendation 5: Bulk workflow transitions for multiple tasks at once.
// Accepts {ids: string[], action: 'submit'|'review'|'approve', reviewConfirmations?, reviewNote?}
// and applies the same transition to each task independently. Per-task results are returned
// so the client can show which succeeded and which failed (e.g., independence violations).
//
// Safety properties preserved:
//   - Each task is transitioned in its own UPDATE with the same data=? guard as single-task.
//   - The actor's permissions, role, and contributor-independence are checked per-task.
//   - If a task was modified concurrently (stale revision), it fails with 409 but others proceed.
//   - Two_person combined approve still requires the 3 confirmations + review note; the same
//     note is recorded for each task in the batch.
import {env} from 'cloudflare:workers';
import {requireAircraftReady} from '../../../../lib/aircraft';
import {taskLimits} from '../../../../lib/task-validation';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {access,checkOrigin,failure,requireAircraftInScope} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {transitionTask} from '../../../../lib/task-approval';
import {workflowTaskSnapshot,checkTaskEvidence,evidenceGuard,taskEventWrites,taskActorGuard} from '../../../../lib/task-approval-store';
import {readWriteBody} from '../../../../lib/payload';

export const dynamic='force-dynamic';

export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();lease=await acquireWrite(a,req);const body=await readWriteBody(req);
 if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>100)throw Error('حدد من 1 إلى 100 مهمة');
 if(!['submit','review','approve'].includes(body.action as string))throw Error('الإجراء الجماعي متاح للإرسال والمراجعة والاعتماد فقط');
 const db=env.DB!;
 const results:Record<string,unknown>[]=[];
 let succeeded=0,failed=0;
 // Process each task sequentially within the same write lease. Sequential (not parallel) avoids
 // SQLite write contention and keeps the audit trail in a deterministic order.
 for(const id of body.ids){
  try{
   const row=await db.prepare("SELECT * FROM records WHERE id=? AND owner=? AND kind='task'").bind(String(id),a.scope).first() as Record<string,unknown>|null;
   if(!row){results.push({id,ok:false,error:'المهمة غير موجودة',status:404});failed++;continue;}
   const original=JSON.parse(String(row.data));
   const plane=await db.prepare("SELECT data FROM records WHERE id=? AND owner=? AND kind='aircraft'").bind(String(original.aircraftId),a.scope).first() as Record<string,unknown>|null;
   requireAircraftInScope(a,plane?{id:String(original.aircraftId),...JSON.parse(String(plane.data))}:null);
   if(original.status==='withdrawn'){results.push({id,ok:false,error:'المهمة مسحوبة بخطة انتقال',status:409});failed++;continue;}
   if(original.status==='closed'){results.push({id,ok:false,error:'المهمة مغلقة',status:409});failed++;continue;}
   // For non-return actions the aircraft must be ready and limits valid.
   requireAircraftReady(plane?JSON.parse(String(plane.data)):null);
   taskLimits(original);
   // Use the single-task transition logic with the bulk body (action + confirmations + note).
   const taskBody={...body,action:body.action as string,id,expectedRevision:original._revision,expectedAircraftRevision:plane?JSON.parse(String(plane.data))._revision:undefined};
   let prepared=await workflowTaskSnapshot(db,a,String(row.id),original);
   prepared=await checkTaskEvidence(db,a,String(row.id),prepared,taskBody.action);
   let data=transitionTask(prepared,taskBody,a);
   data._revision=crypto.randomUUID();
   const now=new Date().toISOString(),encoded=JSON.stringify(data);
   const documents=evidenceGuard(a.scope,String(row.id),data);
   const actor=taskActorGuard(a);
   const updateResults=await db.batch([
    db.prepare('UPDATE records SET data=?,updated=? WHERE id=? AND owner=? AND data=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND owner=? AND data=?)'+documents.sql+actor.sql).bind(encoded,now,String(row.id),a.scope,row.data,String(original.aircraftId),a.scope,plane?.data,...documents.args,...actor.args),
    ...taskEventWrites(db,a,String(row.id),encoded,data,taskBody.action,{}),
    db.prepare('INSERT INTO audit(id,owner,action,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND owner=? AND data=?)').bind(crypto.randomUUID(),a.scope,`${a.email} — bulk ${taskBody.action}: ${data.name}; ${data.taskApproval.mode}; ${data.taskApproval.requestId}`,now,String(row.id),a.scope,encoded)
   ]);
   if(!updateResults[0].meta.changes){results.push({id,ok:false,error:'تغيرت المهمة أو الطائرة أو صلاحياتك أثناء العملية',status:409});failed++;continue;}
   results.push({id,ok:true,reviewState:data.reviewState,revision:data._revision});
   succeeded++;
  }catch(e:unknown){
   const status=e instanceof AccessError?e.status:400;
   results.push({id,ok:false,error:(e as {message?:string})?.message,status});failed++;
  }
 }
 return Response.json({ok:succeeded>0,results,summary:{total:body.ids.length,succeeded,failed}});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
