import {buildReturnPackage} from './return-package';
import {componentLife, forecastOne} from './planning';
import {componentStatus} from './component-status';
import {leaseAccrual} from './lease';
import {redeliveryDimensions, redeliveryReadiness} from './redelivery-case';

// Live redelivery readiness: derives the dimensions that have authoritative source data
// (AD compliance, component life, lease contract/return limits, reserve settlements,
// published evidence, open maintenance forecast, and the case's own acceptance/handover/
// custody/financial records) and combines them with the recorded dimension assessments.
// A live FAIL or BLOCKED can never be hidden by a recorded PASS. A recorded WAIVED or
// NOT_APPLICABLE stays visible together with the live result. Missing data is PENDING.

type DimState = 'PASS' | 'FAIL' | 'WARNING' | 'PENDING' | 'UNDER_REVIEW' | 'NOT_APPLICABLE' | 'WAIVED' | 'BLOCKED';
type Derived = {state: DimState; detail: string};

function groupState(rows: { state?: string }[], label: string): Derived {
  if (!rows.length) return {state: 'PENDING', detail: `No ${label} components recorded`};
  const expired = rows.filter((r) => r.state === 'expired').length;
  const critical = rows.filter((r) => r.state === 'critical').length;
  const error = rows.filter((r) => r.state === 'error').length;
  const noLimits = rows.filter((r) => r.state === 'no_limits').length;
  if (expired > 0) return {state: 'FAIL', detail: `${expired} ${label} component(s) at life limit`};
  if (error > 0) return {state: 'PENDING', detail: `${error} ${label} component(s) with unverified life data`};
  if (critical > 0) return {state: 'WARNING', detail: `${critical} ${label} component(s) near limit`};
  if (noLimits > 0) return {state: 'WARNING', detail: `${noLimits} ${label} component(s) without recorded life limits`};
  return {state: 'PASS', detail: `${rows.length} ${label} component(s) within limits`};
}

export async function deriveLiveReadiness(input: {
  aircraft: Record<string, any>;
  caseData: Record<string, any>;
  directives?: Record<string, any>[];
  compliance?: Record<string, any>[];
  components?: Record<string, any>[];
  componentReserves?: Record<string, any>[];
  leaseContracts?: Record<string, any>[];
  settlements?: Record<string, any>[];
  documents?: Record<string, any>[];
  versions?: Record<string, any>[];
  tasks?: Record<string, any>[];
  completions?: Record<string, any>[];
  assemblies?: Record<string, any>[];
  packages?: Record<string, any>[];
  workCards?: Record<string, any>[];
  defects?: Record<string, any>[];
  flights?: Record<string, any>[];
  now?: number;
  today?: string;
}) {
  const aircraft = input.aircraft || {};
  const aircraftId = String(aircraft.id || input.caseData?.aircraftId || '');
  const now = input.now ?? Date.now();
  const today = input.today || new Date(now).toISOString().slice(0, 10);
  const caseData = input.caseData || {};
  const derived: Record<string, Derived> = {};
  const sources: Record<string, string[]> = {};

  // Authoritative package totals (AD compliance, installed components, reserve and evidence).
  const pkg = await buildReturnPackage({
    aircraft,
    directives: input.directives || [],
    compliance: input.compliance || [],
    components: input.components || [],
    defects: input.defects || [],
    tasks: input.tasks || [],
    completions: input.completions || [],
    assemblies: input.assemblies || [],
    packages: input.packages || [],
    workCards: input.workCards || [],
    leaseContracts: input.leaseContracts || [],
    settlements: input.settlements || [],
    documents: input.documents || [],
    versions: input.versions || [],
    flights: input.flights || [],
    now,
    generatedAt: new Date(now).toISOString(),
  }).catch(() => null);

  // 1. Regulatory compliance (AD) from the package totals.
  const activeDirectives = (input.directives || []).filter((d) => d.kind === 'ad_directive' && d.state === 'active');
  if (!pkg) {
    derived.regulatory_compliance = {state: 'PENDING', detail: 'AD compliance could not be derived'};
  } else if (pkg.totals.adOverdue > 0) {
    derived.regulatory_compliance = {state: 'FAIL', detail: `${pkg.totals.adOverdue} applicable AD(s) overdue`};
  } else if (pkg.totals.adPending > 0) {
    derived.regulatory_compliance = {state: 'PENDING', detail: `${pkg.totals.adPending} applicable AD(s) pending or unverified`};
  } else if (!pkg.totals.adApplicable) {
    derived.regulatory_compliance = activeDirectives.length
      ? {state: 'NOT_APPLICABLE', detail: 'No applicable AD for this aircraft'}
      : {state: 'PENDING', detail: 'No active AD directives recorded'};
  } else if (pkg.totals.adDueSoon > 0) {
    derived.regulatory_compliance = {state: 'WARNING', detail: `${pkg.totals.adDueSoon} AD(s) due soon`};
  } else {
    derived.regulatory_compliance = {state: 'PASS', detail: `${pkg.totals.adCompliant} applicable AD(s) compliant`};
  }
  sources.regulatory_compliance = ['ad_directive', 'ad_compliance'];

  // 2. Contractual compliance: explicit case contract, return limits forecast and status.
  const contract = (input.leaseContracts || []).find((r) => r.kind === 'lease_contract' && r.id === caseData.contractId);
  const contractFailure = !contract ? 'Contract locked on the case is missing'
    : contract.state !== 'approved' ? 'Lease contract is not approved'
    : caseData.contractEtag && String(contract.etag || '') !== String(caseData.contractEtag) ? 'Lease contract changed after the case locked its version'
    : null;
  let accrual = null;
  if (!contractFailure && contract && caseData.contractEtag) {
    try { accrual = leaseAccrual(contract, {records: [aircraft], flights: input.flights || [], planning: []}, now, (input.settlements || []) as any[]); } catch { accrual = null; }
  }
  if (contractFailure) {
    derived.contractual_compliance = {state: 'FAIL', detail: contractFailure};
  } else if (!accrual) {
    derived.contractual_compliance = {state: 'PENDING', detail: 'Contractual return limits could not be derived'};
  } else {
    const hours = accrual.projection?.returnLimits?.hours?.state;
    const cycles = accrual.projection?.returnLimits?.cycles?.state;
    const states = [hours, cycles];
    if (states.includes('exceeded')) derived.contractual_compliance = {state: 'FAIL', detail: 'Projected utilization exceeds a contractual return limit'};
    else if (states.includes('due')) derived.contractual_compliance = {state: 'WARNING', detail: 'Projected utilization is near a contractual return limit'};
    else if (states.includes('unset') || states.includes('unknown')) derived.contractual_compliance = {state: 'PENDING', detail: 'Contractual return limits or forecast data are not recorded'};
    else derived.contractual_compliance = {state: 'PASS', detail: 'Contract return limits satisfied within the forecast'};
  }
  sources.contractual_compliance = ['lease_contract', 'flights', 'lease_settlement'];

  // 3. Component dimensions from installed components and life status.
  const installed = (input.components || []).filter((r) => r?.data?.installation?.aircraftId === aircraftId);
  const reserveTypeByComponent = new Map<string, string>();
  for (const cr of input.componentReserves || []) {
    if (cr?.kind === 'component_reserve' && cr?.data?.aircraftId === aircraftId && cr?.data?.componentId) {
      reserveTypeByComponent.set(String(cr.data.componentId), String(cr.data.componentType || ''));
    }
  }
  const assess = (rows: any[]) => rows.map((row) => {
    try {
      const life = componentLife(row.data, aircraft.data || {});
      return {state: componentStatus({data: row.data, life} as any).id};
    } catch {
      return {state: 'error'};
    }
  });
  const engineApu = installed.filter((r) => ['engine', 'apu'].includes(reserveTypeByComponent.get(String(r.id)) || ''));
  const gearLlp = installed.filter((r) => r?.data?.category === 'LLP' || reserveTypeByComponent.get(String(r.id)) === 'landing_gear');
  const excluded = new Set([...engineApu, ...gearLlp].map((r) => String(r.id)));
  const airframe = installed.filter((r) => !excluded.has(String(r.id)));
  derived.component_status = groupState(assess(installed), 'installed');
  derived.aircraft_technical_condition = groupState(assess(airframe), 'airframe');
  derived.engine_apu_condition = groupState(assess(engineApu), 'engine/APU');
  derived.landing_gear_llp = groupState(assess(gearLlp), 'landing gear/LLP');
  for (const key of ['component_status', 'aircraft_technical_condition', 'engine_apu_condition', 'landing_gear_llp']) {
    sources[key] = ['component', 'component_reserve'];
  }

  // 4. Evidence verification: only published evidence linked to the aircraft by an approved/active document.
  const approvedDocuments = new Map((input.documents || [])
    .filter((d) => d.kind === 'document' && ['approved', 'active'].includes(String(d.state || '')))
    .map((d) => [String(d.id), d]));
  const linkedEvidence = (input.versions || []).filter((v) => {
    if (!v.published) return false;
    const doc = approvedDocuments.get(String(v.document_id ?? v.documentId));
    if (!doc) return false;
    const links = Array.isArray(doc.data?.activeLinks) ? doc.data.activeLinks : [];
    return links.some((link: any) => link && link.type === 'aircraft' && String(link.id) === aircraftId);
  });
  if (!pkg) derived.evidence_verification = {state: 'PENDING', detail: 'Evidence could not be evaluated'};
  else if (linkedEvidence.length > 0) derived.evidence_verification = {state: 'PASS', detail: `${linkedEvidence.length} approved published evidence version(s) linked`};
  else derived.evidence_verification = {state: 'PENDING', detail: 'No approved published evidence linked to the aircraft'};
  sources.evidence_verification = ['document', 'document_versions'];

  // 5. Reserve reconciliation from the lease settlement summary.
  if (!accrual) derived.reserve_reconciliation = {state: 'PENDING', detail: 'Reserve settlements could not be evaluated'};
  else {
    const overdue = Number(accrual.settlement?.overdue || 0);
    const outstanding = Number(accrual.settlement?.outstanding || 0);
    const disputed = Number(accrual.settlement?.disputed || 0);
    if (overdue > 0) derived.reserve_reconciliation = {state: 'FAIL', detail: `${overdue} settlement period(s) overdue`};
    else if (outstanding > 0.005) derived.reserve_reconciliation = {state: 'WARNING', detail: `Outstanding reserve credited amount: ${outstanding}`};
    else if (disputed > 0) derived.reserve_reconciliation = {state: 'WARNING', detail: `${disputed} unmatched lessor claim(s)`};
    else derived.reserve_reconciliation = {state: 'PASS', detail: 'Reserve settlement periods reconciled'};
  }
  sources.reserve_reconciliation = ['lease_settlement', 'flights'];

  // 6. Maintenance forecast: open aircraft tasks due now or forecast before redelivery.
  const openTasks = (input.tasks || []).filter((t: any) => t.kind === 'task' && t.data?.aircraftId === aircraftId && !['closed', 'cancelled', 'withdrawn', 'completed'].includes(String(t.data?.status || '').toLowerCase()));
  const redeliveryDate = String(caseData.effectiveRedeliveryDate || contract?.data?.redeliveryDate || '');
  if (!openTasks.length) derived.maintenance_forecast = {state: 'PENDING', detail: 'No open maintenance tasks recorded for the aircraft'};
  else {
    const planned = contract?.data?.plannedUtilization || {};
    const rates = Number(planned.hoursPerDay) > 0 || Number(planned.cyclesPerDay) > 0 ? {hoursPerDay: Number(planned.hoursPerDay) || 0, cyclesPerDay: Number(planned.cyclesPerDay) || 0} : null;
    let dueNow = 0, before = 0, after = 0, unknown = 0;
    for (const task of openTasks) {
      const forecast = forecastOne(task.data, aircraft.data || {}, rates, today);
      if (!forecast.date) { unknown++; continue; }
      if (forecast.overdue || forecast.date <= today) dueNow++;
      else if (redeliveryDate && forecast.date <= redeliveryDate) before++;
      else after++;
    }
    if (dueNow > 0) derived.maintenance_forecast = {state: 'FAIL', detail: `${dueNow} open task(s) due now`};
    else if (before > 0) derived.maintenance_forecast = {state: 'WARNING', detail: `${before} task(s) forecast due before redelivery`};
    else if (after > 0) derived.maintenance_forecast = {state: 'PASS', detail: `${after} open task(s) forecast after redelivery`};
    else derived.maintenance_forecast = {state: 'PENDING', detail: `${unknown} open task(s) without forecast data`};
  }
  sources.maintenance_forecast = ['task', 'lease_contract', 'flights'];

  // 7. Dimensions owned by the case record: lessor acceptance, custody, handover, financial, exceptions.
  const la = caseData.lessorAcceptance || {};
  if (la.state === 'accepted') derived.lessor_review_acceptance = {state: 'PASS', detail: 'Lessor final acceptance recorded'};
  else if (la.state === 'conditionally_accepted') {
    const open = (la.conditions || []).filter((c: any) => !c.resolved).length;
    derived.lessor_review_acceptance = {state: 'WARNING', detail: open ? `Conditional acceptance: ${open} condition(s) unresolved` : 'Conditional acceptance: all conditions resolved'};
  } else if (la.state === 'rejected') derived.lessor_review_acceptance = {state: 'FAIL', detail: 'Lessor rejected the package'};
  else derived.lessor_review_acceptance = {state: 'PENDING', detail: 'Lessor review not decided'};
  sources.lessor_review_acceptance = ['redelivery_case.lessorAcceptance'];

  const handover = caseData.handover || {};
  derived.physical_handover = handover.state === 'completed'
    ? {state: 'PASS', detail: `Physical handover recorded ${handover.date || ''}`.trim()}
    : {state: 'PENDING', detail: 'Physical handover not recorded'};
  sources.physical_handover = ['redelivery_case.handover'];

  const custody = caseData.custody || {};
  derived.custody_transfer = custody.state === 'transferred'
    ? {state: 'PASS', detail: `Custody transferred ${custody.transferredAt || ''}`.trim()}
    : custody.state === 'transfer_pending' ? {state: 'PENDING', detail: 'Custody transfer pending'} : {state: 'PENDING', detail: 'Aircraft still in lessee custody'};
  sources.custody_transfer = ['redelivery_case.custody'];

  const financial = caseData.financial || {};
  const finOutstanding = financial.outstanding;
  if (financial.state === 'settled' && Number(finOutstanding) === 0) derived.financial_settlement = {state: 'PASS', detail: 'Final financial settlement recorded with zero balance'};
  else if (financial.state === 'pending' || finOutstanding == null) derived.financial_settlement = {state: 'PENDING', detail: 'Financial settlement not recorded'};
  else if (financial.state === 'disputed') derived.financial_settlement = {state: 'WARNING', detail: `Disputed financial amount: ${finOutstanding}`};
  else derived.financial_settlement = {state: 'WARNING', detail: `Outstanding financial amount: ${finOutstanding}`};
  sources.financial_settlement = ['redelivery_case.financial'];

  const openExceptions = (caseData.exceptions || []).filter((e: any) => e?.state === 'open').length;
  const approvedExceptions = (caseData.exceptions || []).filter((e: any) => e?.state === 'approved').length;
  derived.open_findings_exceptions = openExceptions > 0
    ? {state: 'WARNING', detail: `${openExceptions} open exception(s)`}
    : approvedExceptions > 0 ? {state: 'PASS', detail: `${approvedExceptions} approved exception(s); no open items`} : {state: 'PASS', detail: 'No exceptions recorded'};
  sources.open_findings_exceptions = ['redelivery_case.exceptions'];

  // 8. Combine live and recorded assessments for the 18 dimensions.
  const effective: Record<string, any> = {};
  const dimensions: any[] = [];
  for (const key of redeliveryDimensions) {
    const recordedState = String(caseData.dimensions?.[key]?.state || 'PENDING');
    const hasLive = Object.prototype.hasOwnProperty.call(derived, key);
    const live = hasLive ? derived[key] : {state: 'PENDING' as DimState, detail: 'No live derivation; recorded assessment required'};
    let state: string;
    if (recordedState === 'WAIVED' || recordedState === 'NOT_APPLICABLE') state = recordedState;
    else if (live.state === 'FAIL' || live.state === 'BLOCKED') state = live.state;
    else if (live.state === 'PENDING' || live.state === 'NOT_APPLICABLE') state = recordedState;
    else if (live.state === 'WARNING') state = ['FAIL', 'BLOCKED'].includes(recordedState) ? recordedState : 'WARNING';
    // A live PASS is authoritative (from source records); only a stricter recorded finding stays.
    else state = ['FAIL', 'BLOCKED', 'UNDER_REVIEW', 'WARNING'].includes(recordedState) ? recordedState : 'PASS';
    effective[key] = {state};
    dimensions.push({
      key,
      state,
      recorded: recordedState,
      live: hasLive ? live.state : null,
      derived: hasLive,
      detail: live.detail,
      source: sources[key] || [],
    });
  }
  const summary = redeliveryReadiness({dimensions: effective});
  return {overall: summary.overall, dimensions, blockers: summary.blocking, pending: summary.pending, warnings: summary.warnings, reasons: summary.reasons};
}

// Single source for the live overlay over a domain context. Used by the portfolio
// endpoint and by case actions before package, handover and closure gates.
export async function caseLiveReadiness(c: any, aircraft: Record<string, any>, caseData: Record<string, any>) {
  const items = Array.isArray(c?.items) ? c.items : [];
  const planning = Array.isArray(c?.planning) ? c.planning : [];
  const records = Array.isArray(c?.records) ? c.records : [];
  return deriveLiveReadiness({
    aircraft,
    caseData,
    directives: items.filter((r: any) => r.kind === 'ad_directive'),
    compliance: items.filter((r: any) => r.kind === 'ad_compliance'),
    components: planning.filter((r: any) => r.kind === 'component'),
    componentReserves: [...items, ...planning].filter((r: any) => r.kind === 'component_reserve'),
    leaseContracts: items.filter((r: any) => r.kind === 'lease_contract'),
    settlements: items.filter((r: any) => r.kind === 'lease_settlement'),
    documents: items.filter((r: any) => r.kind === 'document'),
    versions: c?.versions || [],
    tasks: records.filter((r: any) => r.kind === 'task'),
    completions: c?.completions || [],
    assemblies: items.filter((r: any) => r.kind === 'assembly'),
    packages: planning.filter((r: any) => r.kind === 'package'),
    workCards: items.filter((r: any) => r.kind === 'work_card'),
    defects: items.filter((r: any) => ['defect', 'deferral', 'defect_extension', 'rectification'].includes(r.kind)),
    flights: c?.flights || [],
  });
}
