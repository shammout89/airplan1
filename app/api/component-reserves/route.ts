import {env} from 'cloudflare:workers';
import {access, failure, scopedAircraftSet, requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {componentReservePortfolio} from '../../../lib/component-reserve';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const a = await access(), c = await domainContext(env.DB!, a.scope), u = new URL(req.url), aircraftId = u.searchParams.get('aircraftId'), componentId = u.searchParams.get('componentId');
    if (aircraftId) await requireAircraftIdInScope(a, aircraftId);
    const allowed = await scopedAircraftSet(a, c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft'));
    const rows = c.items.filter((r: Record<string, unknown>) => r.kind === 'component_reserve' && (!aircraftId || String((r.data as Record<string, unknown>)?.aircraftId) === aircraftId) && (!componentId || String((r.data as Record<string, unknown>)?.componentId) === componentId) && (!allowed || allowed.has(String((r.data as Record<string, unknown>)?.aircraftId))));
    return Response.json({
      ...componentReservePortfolio(rows, c, Date.now()),
      aircraft: c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft' && (!allowed || allowed.has(String(r.id)))).map((r: Record<string, unknown>) => ({id: r.id, name: (r.data as Record<string, unknown>)?.name})),
    });
  } catch (e) {
    return failure(e);
  }
}
