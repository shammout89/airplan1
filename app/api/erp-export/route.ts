import {env} from 'cloudflare:workers';
import {access, failure, scopedAircraftSet, requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {buildErpExport, erpExportCsv, normalizeErpExportType} from '../../../lib/erp-export';

export const dynamic = 'force-dynamic';

// Accounting export (CSV/JSON) for lease invoices, component reserves and lease/redelivery settlements.
// Read-only and scoped to the user's aircraft scope, matching the source leasing read APIs.
export async function GET(req: Request) {
  try {
    const a = await access(), u = new URL(req.url), c = await domainContext(env.DB!, a.scope);
    const aircraftId = u.searchParams.get('aircraftId');
    if (aircraftId) await requireAircraftIdInScope(a, aircraftId);
    const allowed = await scopedAircraftSet(a, c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft'));
    const type = normalizeErpExportType(u.searchParams.get('type'));
    const format = u.searchParams.get('format') === 'json' ? 'json' : 'csv';
    const lang = u.searchParams.get('lang') === 'ar' ? 'ar' : 'en';
    const result = buildErpExport(c as never, Date.now(), {type, aircraftId, allowed});
    if (format === 'json') {
      return Response.json(result, {headers: {'Cache-Control': 'no-store'}});
    }
    return new Response(erpExportCsv(result.rows, lang), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="AeroPlan-erp-export-${type}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    return failure(e);
  }
}
