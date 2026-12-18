import {env} from 'cloudflare:workers';
import {access,failure,scopedAircraftSet,requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {leasePortfolio} from '../../../lib/lease';

export const dynamic = 'force-dynamic';

// Read-only lease portfolio: maintenance-reserve accrual and redelivery forecast for approved contracts.
export async function GET(req: Request) {
  try {
    const a = await access(), c = await domainContext(env.DB!, a.scope), u = new URL(req.url), aircraftId = u.searchParams.get('aircraftId');
    if (aircraftId) await requireAircraftIdInScope(a, aircraftId);
    const allowed = await scopedAircraftSet(a, c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft'));
    const rows = c.items.filter((r: Record<string, unknown>) => r.kind === 'lease_contract' && (!aircraftId || String((r.data as Record<string, unknown>)?.aircraftId) === aircraftId) && (!allowed || allowed.has(String((r.data as Record<string, unknown>)?.aircraftId))));
    // Lessor statements stay separate from the contract so a claim never edits the record.
    const settlements = c.items.filter((r: {kind: string; data: {aircraftId: string}}) => r.kind === 'lease_settlement' && (!aircraftId || r.data.aircraftId === aircraftId) && (!allowed || allowed.has(r.data.aircraftId)));
    return Response.json({
      ...leasePortfolio(rows, c, Date.now(), settlements),
      aircraft: c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft' && (!allowed || allowed.has(String(r.id))) && (r.data as Record<string, unknown>)?.profileStatus === 'verified').map((r: Record<string, unknown>) => ({id: r.id, name: (r.data as Record<string, unknown>)?.name, hours: (r.data as Record<string, unknown>)?.hours, cycles: (r.data as Record<string, unknown>)?.cycles, profileStatus: (r.data as Record<string, unknown>)?.profileStatus})),
    });
  } catch (e) {
    return failure(e);
  }
}
