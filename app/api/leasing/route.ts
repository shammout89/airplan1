import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,scopedAircraftSet,requireAircraftIdInScope} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {leasePortfolio} from '../../../lib/lease';
import {normalizeLessorPayment} from '../../../lib/lease-payment';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {readWriteBody} from '../../../lib/payload';

export const dynamic = 'force-dynamic';

// Lease portfolio (read) plus lessor-to-operator payment recording.
export async function GET(req: Request) {
  try {
    const a = await access(), c = await domainContext(env.DB!, a.scope), u = new URL(req.url), aircraftId = u.searchParams.get('aircraftId');
    if (aircraftId) await requireAircraftIdInScope(a, aircraftId);
    const allowed = await scopedAircraftSet(a, c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft'));
    const rows = c.items.filter((r: Record<string, unknown>) => r.kind === 'lease_contract' && (!aircraftId || String((r.data as Record<string, unknown>)?.aircraftId) === aircraftId) && (!allowed || allowed.has(String((r.data as Record<string, unknown>)?.aircraftId))));
    // Lessor statements stay separate from the contract so a claim never edits the record.
    const settlements = c.items.filter((r: {kind: string; data: {aircraftId: string}}) => r.kind === 'lease_settlement' && (!aircraftId || r.data.aircraftId === aircraftId) && (!allowed || allowed.has(r.data.aircraftId)));
    const lessorPayments = c.items.filter((r: any) => r.kind === 'lease_lessor_payment' && (!aircraftId || String(r.data?.aircraftId || '') === aircraftId) && (!allowed || allowed.has(String(r.data?.aircraftId || ''))))
      .map((r: any) => ({id: r.id, code: r.code, state: r.state, etag: r.etag, created: r.created, updated: r.updated, data: r.data}));
    return Response.json({
      ...leasePortfolio(rows, c, Date.now(), settlements),
      lessorPayments,
      aircraft: c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft' && (!allowed || allowed.has(String(r.id))) && (r.data as Record<string, unknown>)?.profileStatus === 'verified').map((r: Record<string, unknown>) => ({id: r.id, name: (r.data as Record<string, unknown>)?.name, hours: (r.data as Record<string, unknown>)?.hours, cycles: (r.data as Record<string, unknown>)?.cycles, profileStatus: (r.data as Record<string, unknown>)?.profileStatus})),
    });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    requirePermission(a, 'manage_technical');
    lease = await acquireWrite(a, req);
    const db = env.DB!;
    const b = await readWriteBody(req) as Record<string, any>;
    if (!['save-payment', 'delete-payment'].includes(String(b.action))) throw new AccessError('إجراء غير صالح', 400);
    const lock = await domainLock(db, a.scope), c = await domainContext(db, a.scope);
    const old = b.id ? c.items.find((r: any) => r.id === b.id && r.kind === 'lease_lessor_payment') : undefined;
    if (b.id && !old) throw new AccessError('دفعة المؤجر غير موجودة', 404);
    if (old && b.etag && b.etag !== old.etag) throw new AccessError('تغير السجل. حدّث الصفحة', 409);
    if (b.action === 'delete-payment') {
      if (!old) throw new AccessError('معرف الدفعة مطلوب', 400);
      const now = new Date().toISOString();
      const contract = c.items.find((r: any) => r.id === old.data?.contractId);
      await db.batch([
        db.prepare('DELETE FROM extension_items WHERE id=? AND workspace_id=?').bind(old.id, a.scope),
        db.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, `${a.email || a.userId} — حذف دفعة المؤجر ${old.code || old.id}: ${old.data?.currency} ${old.data?.amount} — عقد ${contract?.code || old.data?.contractId}`, now),
      ]);
      await releaseWrite(lease); lease = null;
      return Response.json({ ok: true, deleted: true, id: old.id });
    }
    const valid = normalizeLessorPayment(b.data || {}, old, c);
    const id = old?.id || crypto.randomUUID();
    const contract = c.items.find((r: any) => r.id === valid.data.contractId);
    const code = old?.code || ('LP-' + String(contract?.code || id.slice(0, 8)).replace(/[^A-Za-z0-9-]/g, '').slice(0, 30) + '-' + id.slice(0, 4).toUpperCase());
    const actors = old ? {modified: a.userId, approved: old.approved_by} : {modified: a.userId, approved: a.userId};
    await commitDomain(db, a, lock, old, 'lease_lessor_payment', code, valid.data, 'approved', actors, [], () => [], `تسجيل دفعة من المؤجر إلى المشغل: ${valid.data.currency} ${valid.data.amount} — ${valid.data.category}${valid.data.reference ? ' — ' + valid.data.reference : ''}`, old ? old.id : id);
    await releaseWrite(lease); lease = null;
    return Response.json({ok: true, id, code});
  } catch (e) {
    return failure(e);
  } finally {
    if (lease) await releaseWrite(lease);
  }
}
