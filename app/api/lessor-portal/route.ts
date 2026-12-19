import {env} from 'cloudflare:workers';
import {WORKSPACE_ID} from '../../../lib/workspace';
import {domainContext} from '../../../lib/domain';
import {buildReturnPackage} from '../../../lib/return-package';
import {lessorPortalTokenHash,lessorPortalTokenRegex} from '../../../lib/lessor-portal';
import {failure} from '../../../lib/access';

export const dynamic = 'force-dynamic';

async function resolveToken(req: Request) {
  const url = new URL(req.url);
  let token = String(url.searchParams.get('token') || '').trim();
  if (!token) {
    const header = (req.headers.get('authorization') || '').trim();
    const m = /^Bearer (.+)$/.exec(header);
    if (m) token = m[1].trim();
  }
  if (!lessorPortalTokenRegex().test(token)) throw new Error('رمز البوابة غير صالح');
  const hash = await lessorPortalTokenHash(token);
  const row = await env.DB!.prepare("SELECT id,data FROM extension_items WHERE workspace_id=? AND kind='lessor_portal_token' AND state='active'").bind(WORKSPACE_ID).all();
  const match = (row.results as {id: string; data: string}[]).map((r) => ({id: r.id, data: JSON.parse(r.data)})).find((r) => r.data.tokenHash === hash);
  if (!match) throw new Error('رمز البوابة غير صالح أو أُلغي');
  const now = new Date().toISOString();
  if (match.data.expiresAt && String(match.data.expiresAt) <= now) throw new Error('انتهت صلاحية رمز البوابة');
  await env.DB!.prepare("UPDATE extension_items SET updated=? WHERE id=? AND workspace_id=?").bind(now, match.id, WORKSPACE_ID).run();
  return {id: match.id, aircraftId: String(match.data.aircraftId), label: String(match.data.label || '')};
}

function toCsv(pkg: any) {
  const rows: string[] = [];
  rows.push('section,state,summary');
  for (const sec of pkg.sections || []) {
    for (const item of sec.items || []) {
      rows.push([sec.kind, item.state, String(item.summary || '').replace(/"/g, '""')].map((v) => `"${v}"`).join(','));
    }
  }
  rows.push('');
  rows.push('total,key,value');
  for (const [k, v] of Object.entries(pkg.totals || {})) rows.push(`totals,${k},${v}`);
  return rows.join('\n');
}

export async function GET(req: Request) {
  try {
    const {aircraftId} = await resolveToken(req);
    const c: any = await domainContext(env.DB!, WORKSPACE_ID);
    const aircraft = c.records.find((r: any) => r.id === aircraftId && r.kind === 'aircraft');
    if (!aircraft) throw new Error('الطائرة غير موجودة');
    const pkg = await buildReturnPackage({
      aircraft,
      directives: c.items.filter((r: any) => r.kind === 'ad_directive'),
      compliance: c.items.filter((r: any) => r.kind === 'ad_compliance'),
      components: c.planning.filter((r: any) => r.kind === 'component'),
      defects: c.items.filter((r: any) => ['defect', 'deferral', 'defect_extension', 'rectification'].includes(r.kind)),
      tasks: c.records.filter((r: any) => r.kind === 'task'),
      completions: c.completions,
      assemblies: c.items.filter((r: any) => r.kind === 'assembly'),
      packages: c.planning.filter((r: any) => r.kind === 'package'),
      workCards: c.items.filter((r: any) => r.kind === 'work_card'),
      leaseContracts: c.items.filter((r: any) => r.kind === 'lease_contract'),
      settlements: c.items.filter((r: any) => r.kind === 'lease_settlement'),
      documents: c.items.filter((r: any) => r.kind === 'document'),
      versions: c.versions,
      flights: c.flights,
    });
    const url = new URL(req.url);
    if (url.searchParams.get('format') === 'csv') {
      return new Response(toCsv(pkg), {headers: {'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="return-package-${aircraftId}.csv"`}});
    }
    return Response.json({ok: true, package: pkg});
  } catch (e) {
    return failure(e);
  }
}
