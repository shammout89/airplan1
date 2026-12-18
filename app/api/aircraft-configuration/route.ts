import {env} from 'cloudflare:workers';
import {access, checkOrigin, failure, requireAircraftIdInScope, requirePermission, scopedAircraftSet} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite, releaseWrite} from '../../../lib/write-gate';
import {planningContext, validatePlanning} from '../../../lib/planning-context';
import {componentAircraftId} from '../../../lib/component-tree';
import {buildAircraftConfiguration, configurationCsv} from '../../../lib/aircraft-configuration';
import {readWriteBody} from '../../../lib/payload';

export const dynamic = 'force-dynamic';

// GET: installation trees for every aircraft in scope, with optional CSV export.
export async function GET(req: Request) {
  try {
    const a = await access(), db = env.DB!, u = new URL(req.url);
    const aircraftId = u.searchParams.get('aircraftId');
    if (aircraftId) await requireAircraftIdInScope(a, aircraftId);
    const c = await planningContext(db, a.scope);
    const allowed = await scopedAircraftSet(a, c.records.filter((r: any) => r.kind === 'aircraft'));
    if (aircraftId) {
      const plane = c.records.find((r: any) => r.kind === 'aircraft' && r.id === aircraftId);
      if (!plane || (allowed && !allowed.has(aircraftId))) throw new AccessError('الطائرة غير موجودة', 404);
    }
    const result = buildAircraftConfiguration(c, {allowed, aircraftId});
    if (u.searchParams.get('format') === 'csv') {
      return new Response(configurationCsv(result), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="AeroPlan-aircraft-configuration.csv"',
          'Cache-Control': 'no-store',
        },
      });
    }
    return Response.json(result, {headers: {'Cache-Control': 'no-store'}});
  } catch (e) {
    return failure(e);
  }
}

// POST: create a draft movement request (install / remove / transfer / condition) for
// the existing movement approval workflow. Approval still happens in /api/planning,
// which re-validates the movement and applies the component counter/installation update.
export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access(), db = env.DB!;
    lease = await acquireWrite(a, req);
    requirePermission(a, 'edit_planning');
    requirePermission(a, 'manage_components');
    const body: any = await readWriteBody(req);
    if (JSON.stringify(body).length > 140000) throw Error('حجم الطلب كبير');
    await db.prepare('INSERT OR IGNORE INTO planning_mutex(workspace_id,version) VALUES(?,?)').bind(a.scope, crypto.randomUUID()).run();
    const lock: any = await db.prepare('SELECT version FROM planning_mutex WHERE workspace_id=?').bind(a.scope).first();
    const c = await planningContext(db, a.scope);
    const component = c.items.find((i: any) => i.kind === 'component' && i.state === 'approved' && i.id === body.componentId);
    if (!component) throw new AccessError('اختر مكوّنًا معتمدًا', 404);
    const valid = validatePlanning(c, 'movement', body);
    const currentAircraft = componentAircraftId(component, c.items);
    if (currentAircraft) await requireAircraftIdInScope(a, currentAircraft);
    if (valid.data.aircraftId) await requireAircraftIdInScope(a, valid.data.aircraftId);
    const id = crypto.randomUUID(), now = new Date().toISOString(), token = crypto.randomUUID();
    const proof = 'EXISTS(SELECT 1 FROM planning_items WHERE id=? AND workspace_id=? AND etag=?)';
    const result = await db.batch([
      db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM planning_mutex WHERE workspace_id=? AND version=?)')
        .bind(id, a.scope, 'movement', valid.code, 'draft', JSON.stringify(valid.data), token, a.userId, now, now, a.scope, lock.version),
      db.prepare('UPDATE planning_mutex SET version=? WHERE workspace_id=? AND ' + proof).bind(token, a.scope, id, a.scope, token),
      db.prepare('INSERT INTO audit(id,owner,action,created) SELECT ?,?,?,? WHERE ' + proof)
        .bind(crypto.randomUUID(), a.scope, `${a.email} — تخطيط movement / save: ${valid.code}`, now, id, a.scope, token),
    ]);
    if (!result[0].meta.changes) throw new AccessError('تغيرت بيانات التخطيط أثناء العملية. حدّث الصفحة', 409);
    return Response.json({ok: true, id, state: 'draft', etag: token});
  } catch (e) {
    return failure(e);
  } finally {
    if (lease) await releaseWrite(lease);
  }
}
