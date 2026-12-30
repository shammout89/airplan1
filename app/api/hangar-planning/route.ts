import {env} from 'cloudflare:workers';
import {access, checkOrigin, failure, requirePermission, scopedAircraftSet} from '../../../lib/access';
import {workflowTransition} from '../../../lib/permissions';
import {acquireWrite, releaseWrite} from '../../../lib/write-gate';
import {domainContext} from '../../../lib/domain';
import {normalizeHangarBooking, findHangarConflict, hangarTatHours} from '../../../lib/hangar-planning';
import {policyGate, policyWrites} from '../../../lib/approval-policy';
import {readWriteBody} from '../../../lib/payload';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const a = await access();
    const c = await domainContext(env.DB!, a.scope, { flights: 'none' });
    const allowed = await scopedAircraftSet(a, c.records.filter((r: any) => r.kind === 'aircraft'));
    const url = new URL(req.url);
    const aircraftId = url.searchParams.get('aircraftId') || '';
    let bookings = c.items.filter((r: any) => r.kind === 'hangar_booking');
    if (allowed) bookings = bookings.filter((r: any) => allowed.has(r.data.aircraftId));
    if (aircraftId) bookings = bookings.filter((r: any) => r.data.aircraftId === aircraftId);
    const rows = bookings.map((r: any) => ({ ...r, tatHours: hangarTatHours(r.data.start, r.data.end) }));
    const aircraft = c.records.filter((r: any) => r.kind === 'aircraft' && (!allowed || allowed.has(r.id)));
    return Response.json({ bookings: rows, aircraft });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    lease = await acquireWrite(a, req);
    const b: any = await readWriteBody(req);
    if (JSON.stringify(b).length > 100000) throw new Error('حجم السجل كبير');
    const db = env.DB!;
    const c = await domainContext(db, a.scope, { flights: 'none' });
    const allowed = await scopedAircraftSet(a, c.records.filter((r: any) => r.kind === 'aircraft'));

    if (b.action === 'cancel') {
      requirePermission(a, 'edit_planning');
      const id = String(b.id || '');
      const old = c.items.find((r: any) => r.id === id && r.kind === 'hangar_booking');
      if (!old) throw new Error('الحجز غير موجود');
      if (allowed && !allowed.has(old.data.aircraftId)) throw new Error('خارج نطاق الطائرات');
      const now = new Date().toISOString();
      await db.prepare("UPDATE extension_items SET state='cancelled',etag=?,updated=? WHERE id=? AND workspace_id=?").bind(crypto.randomUUID(), now, id, a.scope).run();
      return Response.json({ ok: true, id });
    }

    // Approval workflow actions
    if (['submit', 'review', 'approve', 'return'].includes(b.action)) {
      requirePermission(a, 'edit_planning');
      const id = String(b.id || '');
      const old = c.items.find((r: any) => r.id === id && r.kind === 'hangar_booking');
      if (!old) throw new Error('الحجز غير موجود');
      if (allowed && !allowed.has(old.data.aircraftId)) throw new Error('خارج نطاق الطائرات');

      let state = old.state || 'draft';
      let pending: any = null;
      const actors: any = { modified: old.modified_by, submitted: old.submitted_by, reviewed: old.reviewed_by, approved: old.approved_by };

      if (b.action === 'return') {
        if (!['submitted', 'reviewed'].includes(state)) throw new Error('لا يمكن إعادة هذا الحجز');
        pending = await policyGate(db, a, 'hangar_booking', old, 'return');
        state = 'draft';
        actors.modified = old.modified_by;
      } else {
        if (!['submit', 'review', 'approve'].includes(b.action)) throw new Error('إجراء غير صالح');
        pending = await policyGate(db, a, 'hangar_booking', old, b.action);
        const n = workflowTransition(
          { reviewState: state, modifiedBy: old.modified_by, submittedBy: old.submitted_by, reviewedBy: old.reviewed_by },
          b.action, a.userId, a.role, pending?.policy?.mode, pending?.policy?.approvers
        );
        state = n.reviewState;
        actors.submitted = n.submittedBy;
        actors.reviewed = n.reviewedBy;
        actors.approved = n.approvedBy;
      }

      const now = new Date().toISOString();
      const etag = crypto.randomUUID();
      await db.prepare("UPDATE extension_items SET state=?,etag=?,modified_by=?,submitted_by=?,reviewed_by=?,approved_by=?,updated=? WHERE id=? AND workspace_id=?")
        .bind(state, etag, actors.modified, actors.submitted, actors.reviewed, actors.approved, now, id, a.scope).run();

      const writes = policyWrites(db, a, pending, id, etag);
      if (writes.length) await db.batch(writes);

      return Response.json({ ok: true, id, state });
    }

    // Create new booking
    requirePermission(a, 'edit_planning');
    const { data } = normalizeHangarBooking(b.data || b, null);
    if (allowed && !allowed.has(data.aircraftId)) throw new Error('خارج نطاق الطائرات');
    const plane = c.records.find((r: any) => r.kind === 'aircraft' && r.id === data.aircraftId);
    if (!plane) throw new Error('الطائرة غير موجودة');

    const existing = c.items
      .filter((r: any) => r.kind === 'hangar_booking' && r.state !== 'cancelled')
      .map((r: any) => ({ id: r.id, data: r.data }));
    const conflict = findHangarConflict(existing, data);
    if (conflict) throw new Error('تعارض مع حجز قائم: ' + conflict.id);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const code = 'HANGAR-' + id.slice(0, 8).toUpperCase();
    await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, a.scope, 'hangar_booking', code, 'draft', JSON.stringify(data), crypto.randomUUID(), a.userId, now, now).run();
    return Response.json({ ok: true, id, code, data, tatHours: hangarTatHours(data.start, data.end) });
  } catch (e) {
    return failure(e);
  } finally {
    await releaseWrite(lease);
  }
}
