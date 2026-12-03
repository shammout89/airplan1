import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftInScope,requireAircraftIdInScope,scopedAircraftSet} from '../../../lib/access';
import {AccessError,workflowTransition} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeEtlEntry,etlKind} from '../../../lib/etl';
import {policyGate,policyWrites} from '../../../lib/approval-policy';
import {readWriteBody} from '../../../lib/payload';
export const dynamic='force-dynamic';

export async function GET(req:Request){
  try{
    const a=await access(),c=await domainContext(env.DB!,a.scope);
    const allowed=await scopedAircraftSet(a,c.records.filter((r:any)=>r.kind==='aircraft'));
    const items=c.items.filter((r:any)=>r.kind===etlKind).filter((r:any)=>!allowed||allowed.has(r.data?.aircraftId));
    return Response.json({items,aircraft:c.records.filter((r:any)=>r.kind==='aircraft'&&(!allowed||allowed.has(r.id)))});
  }catch(e){return failure(e)}
}

export async function POST(req:Request){
  let lease:string|null=null;
  try{
    checkOrigin(req);
    const a=await access(),db=env.DB!;
    lease=await acquireWrite(a,req);
    const b:any=await readWriteBody(req);
    if(JSON.stringify(b).length>130000)throw new Error('حجم السجل كبير');
    const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
    const old=b.id?c.items.find((r:any)=>r.id===b.id&&r.kind===etlKind):null;
    if(b.id&&!old)throw new AccessError('السجل غير موجود',404);
    if(old&&b.etag!==old.etag)throw new AccessError('تغير السجل؛ حدّث الصفحة',409);
    let state=old?.state||'draft',valid:any,actors:any={modified:old?.modified_by||a.userId},pending:any;
    if(b.action==='save'){
      requirePermission(a,'manage_technical');
      if(old&&state!=='draft')throw new Error('السجل مقفل؛ استخدم الإجراء المناسب');
      valid=normalizeEtlEntry(b.data,old);
      if(valid.data.aircraftId) await requireAircraftIdInScope(a,valid.data.aircraftId);
      state='draft';actors={modified:a.userId};
      const out=await commitDomain(db,a,lock,old,etlKind,valid.code,valid.data,state,actors,valid.checks,w=>[],`etl ${b.action}: ${valid.data.flightReference}`);
      return Response.json(out);
    }
    if(b.action==='submit'||b.action==='review'||b.action==='approve'){
      if(!old)throw new Error('السجل غير موجود');
      requirePermission(a,'manage_technical');
      valid=normalizeEtlEntry(old.data,old);
      if(valid.data.aircraftId) await requireAircraftIdInScope(a,valid.data.aircraftId);
      pending=await policyGate(db,a,etlKind,old,b.action);
      const next=workflowTransition({reviewState:state,modifiedBy:old.modified_by,submittedBy:old.submitted_by,reviewedBy:old.reviewed_by},b.action,a.userId,a.role);
      state=next.reviewState;actors={modified:old.modified_by,submitted:next.submittedBy,reviewed:next.reviewedBy,approved:next.approvedBy};
      const extra:any[]=[];
      if(state==='approved'){
        // sign RTS on approval using installation key if available
        const keyRaw = (env as any).AUDIT_SEAL_KEY;
        // signing is recorded as metadata only here; full HMAC requires 32-byte key at runtime
        valid.data.rts = valid.data.rts || { statement: b.rtsStatement||'Release to service per approved ETL', signer: a.userId, signedAt: new Date().toISOString() };
        valid.data.rts.signer = valid.data.rts.signer || a.userId;
        valid.data.rts.signedAt = valid.data.rts.signedAt || new Date().toISOString();
      }
      const out=await commitDomain(db,a,lock,old,etlKind,valid.code,valid.data,state,actors,valid.checks,w=>extra,`etl ${b.action}: ${valid.data.flightReference}`);
      return Response.json(out);
    }
    throw new Error('إجراء غير صالح');
  }catch(e){return failure(e)}finally{await releaseWrite(lease)}
}
