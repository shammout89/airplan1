import { env } from 'cloudflare:workers';
import { access, failure } from '../../../lib/access';
import { AccessError } from '../../../lib/permissions';
import { buildEvidenceBundle, sealEvidence } from '../../../lib/evidence';
import { evidencePdf } from '../../../lib/evidence-pdf';
export const dynamic = 'force-dynamic';

type Row = { id: string; kind: string; state?: string | null; data: string };

// The seal key is optional: without it the bundle is still hash-sealed and
// verifiable for integrity, and `sealed` tells the caller what they received.
function sealKey() {
  const raw = (env as unknown as Record<string, string | undefined>).AUDIT_SEAL_KEY;
  if (!raw) return null;
  const bytes = Uint8Array.from(atob(String(raw).trim()), (c) => c.charCodeAt(0));
  if (bytes.length !== 32) throw Error('مفتاح الختم يجب أن يكون 32 بايت Base64');
  return bytes;
}

export async function GET(req: Request) {
  try {
    const a = await access();
    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new AccessError('معرّف السجل مطلوب', 400);
    const row =
      (await env.DB!.prepare('SELECT id,kind,state,data FROM planning_items WHERE id=? AND workspace_id=?').bind(id, a.scope).first<Row>()) ||
      (await env.DB!.prepare('SELECT id,kind,state,data FROM extension_items WHERE id=? AND workspace_id=? AND kind IN (\'ad_compliance\',\'component_compliance\')').bind(id, a.scope).first<Row>()) ||
      (await env.DB!.prepare('SELECT id,kind,data FROM records WHERE id=? AND owner=?').bind(id, a.scope).first<Row>());
    if (!row) throw new AccessError('السجل غير موجود', 404);
    const data = JSON.parse(row.data) as Record<string, unknown>;
    let bundle = await buildEvidenceBundle({ id: row.id, kind: row.kind, state: row.state ?? undefined, data });
    const key = sealKey();
    if (key) bundle = await sealEvidence(bundle, key);
    if (new URL(req.url).searchParams.get('format') === 'pdf') {
      const pdf = evidencePdf(bundle);
      return new Response(pdf as unknown as BodyInit, { headers: { 'content-type': 'application/pdf', 'cache-control': 'private, no-store', 'content-disposition': `attachment; filename="evidence-${row.id}.pdf"` } });
    }
    return Response.json({ bundle, sealed: !!key, note: key ? 'حزمة مختومة' : 'حزمة موقّعة بالبصمة فقط — عيّن AUDIT_SEAL_KEY للختم' }, { headers: { 'cache-control': 'private, no-store', 'content-disposition': `attachment; filename="evidence-${row.id}.json"` } });
  } catch (e) {
    return failure(e);
  }
}
