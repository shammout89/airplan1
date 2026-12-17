import {env} from 'cloudflare:workers';
import {access, failure, scopedAircraftSet, requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {redeliverySettlementPortfolio} from '../../../lib/redelivery-settlement';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const a = await access(), c = await domainContext(env.DB!, a.scope), u = new URL(req.url), aircraftId = u.searchParams.get('aircraftId'), contractId = u.searchParams.get('contractId');
    if (aircraftId) await requireAircraftIdInScope(a, aircraftId);
    const allowed = await scopedAircraftSet(a, c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft'));
    const rows = c.items.filter((r: Record<string, unknown>) => r.kind === 'redelivery_settlement' && (!aircraftId || String((r.data as Record<string, unknown>)?.aircraftId) === aircraftId) && (!contractId || String((r.data as Record<string, unknown>)?.contractId) === contractId) && (!allowed || allowed.has(String((r.data as Record<string, unknown>)?.aircraftId))));
    return Response.json({
      ...redeliverySettlementPortfolio(rows, c, Date.now()),
      aircraft: c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft' && (!allowed || allowed.has(String(r.id)))).map((r: Record<string, unknown>) => ({id: r.id, name: (r.data as Record<string, unknown>)?.name})),
      contracts: c.items.filter((r: Record<string, unknown>) => r.kind === 'lease_contract').map((r: Record<string, unknown>) => ({id: r.id, code: r.code, aircraftId: (r.data as Record<string, unknown>)?.aircraftId})),
    });
  } catch (e) {
    return failure(e);
  }
}
