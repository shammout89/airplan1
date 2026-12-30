import {env} from 'cloudflare:workers';
import {access, failure, scopedAircraftSet, requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {redeliveryCaseSummary} from '../../../lib/redelivery-case';
import {transitionTypes, partyRoles, contractScopeKinds, inspectionStatuses, findingClasses, findingSeverities, findingStates, recordAuditCategories, recordAuditApplicabilities, recordAuditStates, recordsAuditDefaults, digitalVerificationStates, receivingAcceptanceStates, handoverChecklistStates} from '../../../lib/redelivery-case-model';
import {caseLiveReadiness} from '../../../lib/redelivery-readiness';

type DynamicValue = ReturnType<typeof JSON.parse>;

export const dynamic = 'force-dynamic';

// Read-only redelivery case portfolio. Case actions (lifecycle, dimensions, lessor decision,
// handover, financial, custody, exceptions) run through /api/control kind=redelivery_case.
// Each case carries a live readiness overlay derived from authoritative modules (AD compliance,
// component life, lease return limits, reserve settlements, forecast tasks, published evidence)
// and the case's own acceptance/handover/custody/financial records.
export async function GET(req: Request) {
  try {
    const a = await access(), c = await domainContext(env.DB!, a.scope), u = new URL(req.url), aircraftId = u.searchParams.get('aircraftId');
    if (aircraftId) await requireAircraftIdInScope(a, aircraftId);
    const allowed = await scopedAircraftSet(a, c.records.filter((r: Record<string, unknown>) => r.kind === 'aircraft'));
    const rows = c.items.filter((r: DynamicValue) => r.kind === 'redelivery_case' && (!aircraftId || String(r.data?.aircraftId) === aircraftId) && (!allowed || allowed.has(String(r.data?.aircraftId))));
    const cases = [];
    for (const row of rows) {
      const summary = redeliveryCaseSummary(row);
      const aircraft = c.records.find((r: DynamicValue) => r.kind === 'aircraft' && r.id === row.data?.aircraftId);
      const liveReadiness = !aircraft
        ? {overall: 'PENDING', dimensions: [], error: 'Aircraft not found'}
        : await caseLiveReadiness(c, aircraft, row.data).catch(() => ({overall: 'PENDING', dimensions: [], error: 'Live readiness could not be derived'}));
      cases.push({...summary, data: row.data || {}, liveReadiness});
    }
    return Response.json({
      cases,
      aircraft: c.records.filter((r: DynamicValue) => r.kind === 'aircraft' && (!allowed || allowed.has(String(r.id)))).map((r: DynamicValue) => ({id: r.id, name: r.data?.name, msn: r.data?.msn, model: r.data?.model, owner: r.data?.owner, operator: r.data?.operator, authority: r.data?.authority, registrationCountry: r.data?.registrationCountry})),
      transitionTypes, partyRoles, contractScopeKinds,
      inspectionStatuses, findingClasses, findingSeverities, findingStates,
      recordAuditCategories, recordAuditApplicabilities, recordAuditStates, recordsAuditDefaults, digitalVerificationStates, receivingAcceptanceStates, handoverChecklistStates,
      notifyRecipients: ((await env.DB!.prepare("SELECT user_id,role,email FROM members WHERE workspace_id=? AND state='active' AND user_id IS NOT NULL AND role IN ('admin','owner','approver','reviewer','planner') ORDER BY role,email").bind(a.scope).all()).results || []).map((m: DynamicValue) => ({userId: m.user_id, role: m.role, email: m.email})),
      contracts: c.items.filter((r: DynamicValue) => r.kind === 'lease_contract').map((r: DynamicValue) => ({id: r.id, code: r.code, state: r.state, reference: r.data?.reference, aircraftId: r.data?.aircraftId, lessor: r.data?.lessor})),
      contractAmendments: c.items.filter((r: DynamicValue) => r.kind === 'contract_amendment' && (!allowed || allowed.has(String(r.data?.aircraftId)))).map((r: DynamicValue) => ({id: r.id, code: r.code, state: r.state, etag: r.etag, data: r.data})),
      contractualConditions: c.items.filter((r: DynamicValue) => r.kind === 'contractual_condition' && (!allowed || allowed.has(String(r.data?.aircraftId)))).map((r: DynamicValue) => ({id: r.id, code: r.code, state: r.state, etag: r.etag, data: r.data})),
    });
  } catch (e) {
    return failure(e);
  }
}
