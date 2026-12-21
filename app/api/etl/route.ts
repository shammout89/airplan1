import {env} from 'cloudflare:workers';
import {access, checkOrigin, failure, requirePermission, requireAircraftIdInScope, scopedAircraftSet} from '../../../lib/access';
import {AccessError,workflowTransition} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeEtlEntry,validateEtlLinks,etlKind,signRts} from '../../../lib/etl';
import {policyGate,policyWrites} from '../../../lib/approval-policy';
import {readWriteBody} from '../../../lib/payload';
import {emitWebhookEvent} from '../../../lib/webhooks';
export const dynamic='force-dynamic';

export async function GET(req:Request){
  try{
    const a=await access(),c=await domainContext(env.DB!,a.scope);
    const allowed=await scopedAircraftSet(a,c.records.filter((r:any)=>r.kind==='aircraft'));
    const items=c.items.filter((r:any)=>r.kind===etlKind).filter((r:any)=>!allowed||allowed.has(r.data?.aircraftId));
    return Response.json({items,aircraft:c.records.filter((r:any)=>r.kind==='aircraft'&&(!allowed||allowed.has(r.id))&&(r.data?.profileStatus==='verified'))});
  }catch(e){return failure(e)}
}

export async function POST(req:Request){
  let lease:string|null=null;
  try{
    checkOrigin(req);
    const a=await access(),db=env.DB!;
    lease=await acquireWrite(a,req);
    const b= await readWriteBody(req);
    if(JSON.stringify(b).length>130000)throw new Error('حجم السجل كبير');
    const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
    const old=b.id?c.items.find((r:any)=>r.id===b.id&&r.kind===etlKind):null;
    if(b.id&&!old)throw new AccessError('السجل غير موجود',404);
    if(old&&b.etag!==old.etag)throw new AccessError('تغير السجل؛ حدّث الصفحة',409);
    let state=old?.state||'draft',valid:any,actors:any={modified:old?.modified_by||a.userId},pending:any;
    const linkDeps=(data:any)=>[...new Set<string>([...(data.defects||[]),...(data.deferrals||[])])].flatMap((id:string)=>{const it=c.items.find((r:any)=>r.id===id);return it?[{table:'extension_items',column:'etag',scopeColumn:'workspace_id',id,proof:it.etag}]:[];});
    if(b.action==='save'){
      requirePermission(a,'manage_technical');
      // Offline drafts replay with the key they were saved under; a lost response must not create
      // a second record for the same entry.
      const idempotencyKey=typeof b.idempotencyKey==='string'?b.idempotencyKey.trim().slice(0,100):'';
      if(idempotencyKey){
        const prior=c.items.find((r:any)=>r.kind===etlKind&&r.data?.clientRequestId===idempotencyKey);
        if(prior)return Response.json({id:prior.id,etag:prior.etag,state:prior.state,duplicate:true});
      }
      if(old&&state!=='draft')throw new Error('السجل مقفل؛ استخدم الإجراء المناسب');
      valid=normalizeEtlEntry(b.data,old);
      if(valid.data.aircraftId) await requireAircraftIdInScope(a,valid.data.aircraftId);
      validateEtlLinks(valid.data,c.items);
      state='draft';actors={modified:a.userId};
      const out=await commitDomain(db,a,lock,old,etlKind,valid.code,valid.data,state,actors,linkDeps(valid.data),w=>[],`etl ${b.action}: ${valid.data.flightReference}`);
      return Response.json(out);
    }
    if(b.action==='submit'||b.action==='review'||b.action==='approve'){
      if(!old)throw new Error('السجل غير موجود');
      valid=normalizeEtlEntry(old.data,old);
      if(valid.data.aircraftId) await requireAircraftIdInScope(a,valid.data.aircraftId);
      validateEtlLinks(valid.data,c.items);
      pending=await policyGate(db,a,etlKind,old,b.action);
      const next=workflowTransition({reviewState:state,modifiedBy:old.modified_by,submittedBy:old.submitted_by,reviewedBy:old.reviewed_by},b.action,a.userId,a.role,pending?.policy?.mode,pending?.policy?.approvers);
      state=next.reviewState;actors={modified:old.modified_by,submitted:next.submittedBy,reviewed:next.reviewedBy,approved:next.approvedBy};
      const extra:any[]=[];
      if(state==='approved'){
        const statement = (typeof b.rtsStatement==='string' && b.rtsStatement.trim()) ? b.rtsStatement.trim() : (valid.data.rts?.statement || 'Release to service per approved ETL');
        const signer = a.userId;
        const raw = (env as unknown as Record<string, string | undefined>).AUDIT_SEAL_KEY;
        let key: Uint8Array | null = null;
        if (raw) {
          const bytes = Uint8Array.from(atob(String(raw).trim()), (c) => c.charCodeAt(0));
          if (bytes.length !== 32) throw new Error('مفتاح الختم يجب أن يكون 32 بايت Base64');
          key = bytes;
        }
        const base: unknown = { statement, signer, signedAt: new Date().toISOString() };
        if (key) {
          valid.data = await signRts({ ...valid.data, rts: base }, signer, statement, key);
        } else {
          valid.data.rts = base;
        }
      }
      const out=await commitDomain(db,a,lock,old,etlKind,valid.code,valid.data,state,actors,linkDeps(valid.data),w=>[...policyWrites(db,a,pending,w.id,w.token),...extra],`etl ${b.action}: ${valid.data.flightReference}`);
      let webhookQueued=false;
      if(state==='approved'){
        try{webhookQueued=(await emitWebhookEvent(db,a.scope,'etl.approved',{id:out.id,aircraftId:valid.data.aircraftId,flightReference:valid.data.flightReference,flightDate:valid.data.flightDate,rtsSigned:!!valid.data.rts?.signature})).queued>0;}catch{webhookQueued=false;}
      }
      return Response.json({...out,webhookQueued});
    }
    throw new Error('إجراء غير صالح');
  }catch(e){return failure(e)}finally{await releaseWrite(lease)}
}
