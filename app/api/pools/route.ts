import {env} from 'cloudflare:workers';
import {access,failure,scopedAircraftSet,requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {repairPoolsReport} from '../../../lib/repair-pools-view';

export const dynamic = 'force-dynamic';

// Read-only repair orders, pools and loans, scoped to the user's aircraft.
export async function GET(req: Request) {
  try {
    const a = await access(), c = await domainContext(env.DB!, a.scope), u = new URL(req.url), aircraftId = u.searchParams.get('aircraftId');
    if (aircraftId) await requireAircraftIdInScope(a, aircraftId);
    const allowed = await scopedAircraftSet(a, c.records.filter((r: unknown) => r.kind === 'aircraft'));
    const pick = (kind: string) => c.items.filter((r: unknown) => r.kind === kind
      && (!r.data?.aircraftId || !allowed || allowed.has(r.data.aircraftId))
      && (!aircraftId || r.data?.aircraftId === aircraftId));
    const report = repairPoolsReport({
      orders: pick('repair_order'),
      receipts: pick('repair_receipt'),
      pools: c.items.filter((r: unknown) => r.kind === 'component_pool'),
      loans: pick('pool_loan'),
    }, c);
    return Response.json({
      ...report,
      aircraft: report.aircraft.filter((plane: unknown) => !allowed || allowed.has(plane.id)),
      components: report.components.filter((component: unknown) => !allowed || !component.aircraftId || allowed.has(component.aircraftId)),
    });
  } catch (e) {
    return failure(e);
  }
}
