import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure} from '../../../../lib/access';
import {requirePermission,AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {readWriteBody} from '../../../../lib/payload';
import {WORKSPACE_ID} from '../../../../lib/workspace';
import {mintLessorPortalToken,lessorPortalTokenHash} from '../../../../lib/lessor-portal';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const a = await access();
    requirePermission(a, 'configure');
    if (a.role !== 'admin') throw new AccessError('إدارة رموز البوابة تتطلب مدير النظام', 403);
    const rows = await env.DB!.prepare("SELECT id,state,data,created,updated FROM extension_items WHERE workspace_id=? AND kind='lessor_portal_token' ORDER BY created DESC LIMIT 50").bind(a.scope).all();
    const tokens = (rows.results as {id: string; state: string; data: string; created: string; updated: string}[]).map((r) => {
      const d = JSON.parse(r.data);
      return {id: r.id, state: r.state, label: d.label, aircraftId: d.aircraftId, expiresAt: d.expiresAt || null, createdBy: d.createdBy, created: d.created || r.created, lastUsedAt: d.lastUsedAt || null, revokedAt: d.revokedAt || null};
    });
    return Response.json({tokens});
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    requirePermission(a, 'configure');
    if (a.role !== 'admin') throw new AccessError('إدارة رموز البوابة تتطلب مدير النظام', 403);
    const body = await readWriteBody(req) as Record<string, unknown>;
    const now = new Date().toISOString();
    if (body.action === 'revoke') {
      const id = String(body.id || '');
      const row = await env.DB!.prepare("SELECT data FROM extension_items WHERE id=? AND workspace_id=? AND kind='lessor_portal_token' AND state='active'").bind(id, a.scope).first() as {data: string} | null;
      if (!row) throw new AccessError('الرمز غير موجود أو ملغى مسبقًا', 404);
      const d = JSON.parse(row.data);
      await env.DB!.batch([
        env.DB!.prepare("UPDATE extension_items SET state='revoked',data=?,updated=? WHERE id=? AND workspace_id=? AND state='active'").bind(JSON.stringify({...d, revokedAt: now, revokedBy: a.email}), now, id, a.scope),
        env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — إلغاء رمز portal: ' + (d.label || id), now),
      ]);
      return Response.json({ok: true});
    }
    // create
    const label = String(body.label || '').trim();
    if (label.length < 2 || label.length > 80) throw new AccessError('اسم الرمز من 2 إلى 80 حرفًا', 400);
    const aircraftId = String(body.aircraftId || '').trim();
    if (!aircraftId) throw new AccessError('aircraftId مطلوب', 400);
    const plane = await env.DB!.prepare("SELECT id FROM records WHERE id=? AND owner=? AND kind='aircraft'").bind(aircraftId, a.scope).first();
    if (!plane) throw new AccessError('الطائرة غير موجودة', 404);
    const days = body.expiresInDays == null ? 90 : Number(body.expiresInDays);
    if (!Number.isInteger(days) || days < 0 || days > 3650) throw new AccessError('صلاحية الرمز بالأيام من 0 إلى 3650', 400);
    const expiresAt = days === 0 ? null : new Date(Date.now() + days * 86400000).toISOString();
    lease = await acquireWrite(a, req);
    const token = mintLessorPortalToken();
    const hash = await lessorPortalTokenHash(token);
    const id = crypto.randomUUID();
    const data = {tokenHash: hash, aircraftId, label, expiresAt, createdBy: a.email, created: now};
    await env.DB!.batch([
      env.DB!.prepare("INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id, a.scope, 'lessor_portal_token', id, 'active', JSON.stringify(data), id, a.email, now, now),
      env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — إصدار رمز portal: ' + label + (expiresAt ? ' (ينتهي ' + expiresAt.slice(0, 10) + ')' : ' (بلا انتهاء)'), now),
    ]);
    return Response.json({ok: true, id, label, token, aircraftId, expiresAt});
  } catch (e) {
    return failure(e);
  } finally {
    await releaseWrite(lease);
  }
}
