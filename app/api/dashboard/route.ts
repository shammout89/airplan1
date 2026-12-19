import {env} from 'cloudflare:workers';
import {access, failure, scopedAircraftSet} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {buildDashboard} from '../../../lib/dashboard';

export const dynamic = 'force-dynamic';

// P0-4: single dashboard KPI source. Read-only, scoped to the user's aircraft access.
export async function GET(req: Request) {
  try {
    const a = await access(), u = new URL(req.url);
    const days = Math.min(365, Math.max(1, Math.trunc(Number(u.searchParams.get('days')) || 30)));
    const since = new Date(Date.now() - days * 86400000).toISOString();
    const c = await domainContext(env.DB!, a.scope, {flightsSince: since});
    const allowed = await scopedAircraftSet(a, c.records.filter((r: any) => r.kind === 'aircraft'));
    return Response.json(buildDashboard(c, {allowed, days}), {headers: {'Cache-Control': 'no-store'}});
  } catch (e) {
    return failure(e);
  }
}
