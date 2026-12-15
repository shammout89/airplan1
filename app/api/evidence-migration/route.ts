import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {migrateEvidenceToComplianceEvidence, migrateLegacyComplianceStates} from '../../../lib/evidence-migration';
import {readWriteBody} from '../../../lib/payload';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    if (!a.isOwner) throw new AccessError('هجرة الأدلة متاحة لمالك مساحة العمل فقط');
    requirePermission(a, 'configure');
    lease = await acquireWrite(a, req);
    const db = env.DB!;
    const body = (await readWriteBody(req)) as Record<string, unknown>;
    const runId = body.runId ? String(body.runId) : undefined;
    const legacy = await migrateLegacyComplianceStates(db, a.scope, a.userId, runId);
    const evidence = await migrateEvidenceToComplianceEvidence(db, a.scope, a.userId, runId);
    await releaseWrite(lease);
    lease = null;
    return Response.json({ ...evidence, legacy });
  } catch (e) {
    return failure(e);
  } finally {
    if (lease) await releaseWrite(lease);
  }
}

export async function GET() {
  try {
    const a = await access();
    const db = env.DB!;
    const rows = (await db.prepare("SELECT id,code,state,data,created,updated FROM extension_items WHERE workspace_id=? AND kind IN ('compliance_evidence','ad_evidence_migration_exception','ad_migration_report') ORDER BY rowid DESC LIMIT 200").bind(a.scope).all()).results || [];
    const settings = (await db.prepare("SELECT data,created FROM settings_versions WHERE workspace_id=? AND kind='ad_migration' AND code='evidence' ORDER BY rowid DESC LIMIT 1").bind(a.scope).first()) as {data:string;created:string}|null;
    return Response.json({ items: rows.map((r: Record<string,unknown>) => ({ ...r, data: JSON.parse(String(r.data)) })), cutover: settings ? JSON.parse(settings.data) : null });
  } catch (e) {
    return failure(e);
  }
}
