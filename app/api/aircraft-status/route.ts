import {env} from 'cloudflare:workers';
import {access, failure} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {aircraftStatusReport} from '../../../lib/aircraft-status-report';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const a = await access();
    const u = new URL(req.url);
    const c = await domainContext(env.DB!, a.scope, { flights: 'none' });
    const result = aircraftStatusReport(c.records);
    const status = u.searchParams.get('status');
    if (status) result.aircraft = result.aircraft.filter((r) => r.fleetStatus === status);
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return failure(e);
  }
}