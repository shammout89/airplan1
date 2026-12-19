import {env} from 'cloudflare:workers';
import {access, checkOrigin, failure, requirePermission, scopedAircraftSet} from '../../../lib/access';
import {acquireWrite, releaseWrite} from '../../../lib/write-gate';
import {domainContext} from '../../../lib/domain';
import {normalizeHangarBooking, findHangarConflict, hangarTatHours} from '../../../lib/hangar-planning';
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
    await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, a.scope, 'hangar_booking', code, 'approved', JSON.stringify(data), crypto.randomUUID(), a.userId, now, now).run();
    return Response.json({ ok: true, id, code, data, tatHours: hangarTatHours(data.start, data.end) });
  } catch (e) {
    return failure(e);
  } finally {
    await releaseWrite(lease);
  }
}
