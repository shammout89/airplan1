import { env } from 'cloudflare:workers';
import { access, failure } from '../../../lib/access';
import { readWriteBody } from '../../../lib/payload';
import { buildAirworthinessBundle, BundleRecord } from '../../../lib/airworthiness-bundle';

export const dynamic = 'force-dynamic';

function decode(row: Record<string,unknown>) {
  return { ...row, data: typeof row.data === 'string' ? JSON.parse(String(row.data)) : row.data };
}

export async function POST(req: Request) {
  try {
    const a = await access();
    const db = env.DB!;
    const body = await readWriteBody(req).catch(() => ({})) as Record<string,unknown>;
    const aircraftId = String(body?.aircraftId || body?.id || '').trim();
    if (!aircraftId) throw new Error('aircraftId مطلوب');

    const planeRow = await db.prepare("SELECT * FROM records WHERE id=? AND owner=? AND kind='aircraft'").bind(aircraftId, a.scope).first() as BundleRecord | null;
    if (!planeRow) throw new Error('الطائرة غير موجودة');
    const aircraft = decode(planeRow as Record<string,unknown>) as BundleRecord;

    const allRecords: BundleRecord[] = (await db.prepare("SELECT * FROM records WHERE owner=?").bind(a.scope).all()).results.map((r) => decode(r as Record<string,unknown>) as BundleRecord);
    const tasks = allRecords.filter(r => r.kind === 'task' && (r.data as Record<string,unknown>)?.aircraftId === aircraftId);
    const certificates = allRecords.filter(r => r.kind === 'aircraft_certificate' && (r.data as Record<string,unknown>)?.aircraftId === aircraftId);

    let directives: BundleRecord[] = [];
    let compliance: BundleRecord[] = [];
    try {
      const items: BundleRecord[] = (await db.prepare("SELECT * FROM extension_items WHERE workspace_id=?").bind(a.scope).all()).results.map((r) => decode(r as Record<string,unknown>) as BundleRecord);
      directives = items.filter(r => r.kind === 'ad_directive');
      compliance = items.filter(r => r.kind === 'ad_compliance');
    } catch { /* extension_items may not exist in some envs */ }

    const bundle = await buildAirworthinessBundle({
      aircraft,
      tasks,
      certificates,
      directives,
      compliance,
      generatedAt: new Date().toISOString(),
    });

    return Response.json({ ok: true, bundle });
  } catch (e) {
    return failure(e);
  }
}

export async function GET(req: Request) {
  try {
    const a = await access();
    const url = new URL(req.url);
    const aircraftId = String(url.searchParams.get('aircraftId') || '').trim();
    if (!aircraftId) return Response.json({ error: 'aircraftId مطلوب' }, { status: 400 });
    // delegate to POST logic by re-running
    const db = env.DB!;
    const planeRow = await db.prepare("SELECT * FROM records WHERE id=? AND owner=? AND kind='aircraft'").bind(aircraftId, a.scope).first() as BundleRecord | null;
    if (!planeRow) return Response.json({ error: 'الطائرة غير موجودة' }, { status: 404 });
    const aircraft = decode(planeRow as Record<string,unknown>) as BundleRecord;
    const allRecords: BundleRecord[] = (await db.prepare("SELECT * FROM records WHERE owner=?").bind(a.scope).all()).results.map((r) => decode(r as Record<string,unknown>) as BundleRecord);
    const tasks = allRecords.filter(r => r.kind === 'task' && (r.data as Record<string,unknown>)?.aircraftId === aircraftId);
    const certificates = allRecords.filter(r => r.kind === 'aircraft_certificate' && (r.data as Record<string,unknown>)?.aircraftId === aircraftId);
    let directives: BundleRecord[] = [];
    let compliance: BundleRecord[] = [];
    try {
      const items: BundleRecord[] = (await db.prepare("SELECT * FROM extension_items WHERE workspace_id=?").bind(a.scope).all()).results.map((r) => decode(r as Record<string,unknown>) as BundleRecord);
      directives = items.filter(r => r.kind === 'ad_directive');
      compliance = items.filter(r => r.kind === 'ad_compliance');
    } catch {}
    const bundle = await buildAirworthinessBundle({ aircraft, tasks, certificates, directives, compliance, generatedAt: new Date().toISOString() });
    return Response.json({ ok: true, bundle });
  } catch (e) {
    return failure(e);
  }
}
