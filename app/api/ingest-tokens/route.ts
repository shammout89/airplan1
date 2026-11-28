import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure} from '../../../lib/access';
import {requirePermission,AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {mintIngestToken,ingestTokenHash} from '../../../lib/ingest-auth';
import {readWriteBody} from '../../../lib/payload';

export const dynamic = 'force-dynamic';

// Ingest tokens are machine credentials, so only an administrator may issue or revoke
// them. The plaintext token is returned once, at creation, and never again.
function requireAdmin(a: any) {
  requirePermission(a, 'configure');
  if (a.role !== 'admin') throw new AccessError('إدارة رموز الاستقبال تتطلب مدير النظام', 403);
}

export async function GET() {
  try {
    const a = await access();
    requireAdmin(a);
    const rows = await env.DB!.prepare('SELECT id,label,created_by,created,revoked_by,revoked_at,last_used_at FROM ingest_tokens WHERE workspace_id=? ORDER BY created DESC LIMIT 50').bind(a.scope).all();
    return Response.json({tokens: rows.results});
  } catch (error) {
    return failure(error);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    requireAdmin(a);
    lease = await acquireWrite(a, req);
    const body: any = await readWriteBody(req);
    const now = new Date().toISOString();
    if (body.action === 'create') {
      const label = String(body.label || '').trim();
      if (label.length < 2 || label.length > 80 || /[\u0000-\u001f]/.test(label)) throw new AccessError('اسم الرمز من 2 إلى 80 حرفًا دون رموز تحكم', 400);
      const active: any = await env.DB!.prepare('SELECT COUNT(*) AS n FROM ingest_tokens WHERE workspace_id=? AND revoked_at IS NULL').bind(a.scope).first();
      if (Number(active.n) >= 10) throw new AccessError('الحد الأقصى 10 رموز استقبال فعّالة؛ ألغِ رمزًا غير مستخدم أولًا', 409);
      const token = mintIngestToken();
      const hash = await ingestTokenHash(token);
      const id = crypto.randomUUID();
      await env.DB!.batch([
        env.DB!.prepare('INSERT INTO ingest_tokens(id,workspace_id,label,token_hash,created_by,created) VALUES(?,?,?,?,?,?)').bind(id, a.scope, label, hash, a.email, now),
        env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — إصدار رمز استقبال OOOI: ' + label, now),
      ]);
      return Response.json({ok: true, id, label, token, created: now});
    }
    if (body.action === 'revoke') {
      const id = String(body.id || '');
      const row: any = await env.DB!.prepare('SELECT label FROM ingest_tokens WHERE id=? AND workspace_id=? AND revoked_at IS NULL').bind(id, a.scope).first();
      if (!row) throw new AccessError('الرمز غير موجود أو ملغى مسبقًا', 404);
      await env.DB!.batch([
        env.DB!.prepare('UPDATE ingest_tokens SET revoked_at=?,revoked_by=? WHERE id=? AND workspace_id=? AND revoked_at IS NULL').bind(now, a.email, id, a.scope),
        env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — إلغاء رمز استقبال OOOI: ' + row.label, now),
      ]);
      return Response.json({ok: true});
    }
    throw new AccessError('إجراء غير صالح', 400);
  } catch (error) {
    return failure(error);
  } finally {
    await releaseWrite(lease);
  }
}
