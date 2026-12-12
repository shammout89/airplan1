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
    const allowed = await scopedAircraftSet(a, c.records.filter((r: unknown) => r.kind === 'aircraft'));
    const rows = c.items.filter((r: unknown) => r.kind === 'lease_contract' && (!aircraftId || r.data.aircraftId === aircraftId) && (!allowed || allowed.has(r.data.aircraftId)));
    // Lessor statements stay separate from the contract so a claim never edits the record.
    const settlements = c.items.filter((r: {kind: string; data: {aircraftId: string}}) => r.kind === 'lease_settlement' && (!aircraftId || r.data.aircraftId === aircraftId) && (!allowed || allowed.has(r.data.aircraftId)));
    return Response.json({
      ...leasePortfolio(rows, c, Date.now(), settlements),
      aircraft: c.records.filter((r: unknown) => r.kind === 'aircraft' && (!allowed || allowed.has(r.id))).map((r: unknown) => ({id: r.id, name: r.data.name, hours: r.data.hours, cycles: r.data.cycles})),
    });
  } catch (e) {
    return failure(e);
  }
}
