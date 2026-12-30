import {buildReturnPackage} from './return-package';
import {componentLife, forecastOne} from './planning';
import {componentStatus} from './component-status';
import {leaseAccrual} from './lease';
import {redeliveryDimensions, redeliveryReadiness, transitionTypeOf, leaseBasedTransitionTypes, dimensionApplicability, recordsAuditRequirements} from './redelivery-case';

type DynamicValue = ReturnType<typeof JSON.parse>;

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
  aircraft: Record<string, DynamicValue>;
  caseData: Record<string, DynamicValue>;
  directives?: Record<string, DynamicValue>[];
  compliance?: Record<string, DynamicValue>[];
  components?: Record<string, DynamicValue>[];
  componentReserves?: Record<string, DynamicValue>[];
  leaseContracts?: Record<string, DynamicValue>[];
  settlements?: Record<string, DynamicValue>[];
  documents?: Record<string, DynamicValue>[];
  versions?: Record<string, DynamicValue>[];
  tasks?: Record<string, DynamicValue>[];
  completions?: Record<string, DynamicValue>[];
  assemblies?: Record<string, DynamicValue>[];
  packages?: Record<string, DynamicValue>[];
  workCards?: Record<string, DynamicValue>[];
  defects?: Record<string, DynamicValue>[];
  flights?: Record<string, DynamicValue>[];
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
  const refOf = (row: DynamicValue): string => row ? `${String(row.id || '')}@${String(row.etag ?? row.updated ?? row.published ?? '').slice(0, 16)}` : '';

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
  // Non-lease transitions are never failed for the absence of a lease contract.
  const transitionType = transitionTypeOf(caseData);
  const leaseBased = leaseBasedTransitionTypes.includes(transitionType) || (!transitionType && !!caseData.contractId);
  const contract = (input.leaseContracts || []).find((r) => r.kind === 'lease_contract' && r.id === caseData.contractId);
  const contractFailure = leaseBased
    ? (!contract ? 'Contract locked on the case is missing'
      : contract.state !== 'approved' ? 'Lease contract is not approved'
      : caseData.contractEtag && String(contract.etag || '') !== String(caseData.contractEtag) ? 'Lease contract changed after the case locked its version'
      : null)
    : (contract && contract.state !== 'approved' ? 'Lease contract is not approved'
      : contract && caseData.contractEtag && String(contract.etag || '') !== String(caseData.contractEtag) ? 'Lease contract changed after the case locked its version'
      : null);
  let accrual = null;
  if (!contractFailure && contract && caseData.contractEtag) {
    try { accrual = leaseAccrual(contract, {records: [aircraft], flights: input.flights || [], planning: []}, now, (input.settlements || []) as DynamicValue[]); } catch { accrual = null; }
  }
  if (contractFailure) {
    derived.contractual_compliance = {state: 'FAIL', detail: contractFailure};
  } else if (!contract && !leaseBased) {
    derived.contractual_compliance = {state: 'PENDING', detail: 'No lease contract; contractual scope is recorded separately'};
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
  const assess = (rows: DynamicValue[]) => rows.map((row) => {
    try {
      const life = componentLife(row.data, aircraft.data || {});
      return {state: componentStatus({data: row.data, life} as DynamicValue).id};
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
    return links.some((link: DynamicValue) => link && link.type === 'aircraft' && String(link.id) === aircraftId);
  });
  if (!pkg) derived.evidence_verification = {state: 'PENDING', detail: 'Evidence could not be evaluated'};
  else if (linkedEvidence.length > 0) derived.evidence_verification = {state: 'PASS', detail: `${linkedEvidence.length} approved published evidence version(s) linked`};
  else derived.evidence_verification = {state: 'PENDING', detail: 'No approved published evidence linked to the aircraft'};
  sources.evidence_verification = ['document', 'document_versions'];

  // 4b. Technical records completeness: structural source presence plus the recorded
  // records audit. Missing source categories stay PENDING; audit gaps are never PASS.
  const caseInspections = Array.isArray(caseData.inspections) ? caseData.inspections : [];
  const caseFindings = Array.isArray(caseData.findings) ? caseData.findings : [];
  const caseAudit = Array.isArray(caseData.recordsAudit) ? caseData.recordsAudit : [];
  const aircraftData = (aircraft.data || {}) as Record<string, DynamicValue>;
  const structuralMissing: string[] = [];
  if (String(aircraftData.profileStatus || '') !== 'verified') structuralMissing.push('unverified aircraft card');
  const hasCounters = aircraftData.hours !== null && aircraftData.hours !== '' && aircraftData.hours !== undefined && Number.isFinite(Number(aircraftData.hours))
    && aircraftData.cycles !== null && aircraftData.cycles !== '' && aircraftData.cycles !== undefined && Number.isFinite(Number(aircraftData.cycles))
    && aircraftData.counterConfirmed === true && !!String(aircraftData.counterAsOf || '').trim();
  if (!hasCounters) structuralMissing.push('unconfirmed aircraft counters');
  if (!installed.length) structuralMissing.push('no installed component records');
  const aircraftTasks = (input.tasks || []).filter((t: DynamicValue) => t.kind === 'task' && t.data?.aircraftId === aircraftId);
  const aircraftTaskIds = new Set(aircraftTasks.map((t: DynamicValue) => String(t.id)));
  const completionCount = (input.completions || []).filter((r: DynamicValue) => aircraftTaskIds.has(String(r.task_id ?? r.taskId))).length;
  const workCardCount = (input.workCards || []).filter((r: DynamicValue) => r.kind === 'work_card' && aircraftTaskIds.has(String(r.data?.taskId))).length;
  if (!aircraftTasks.length || completionCount + workCardCount === 0) structuralMissing.push('no maintenance execution records');
  const aircraftCompliance = (input.compliance || []).filter((r: DynamicValue) => r.kind === 'ad_compliance' && r.data?.aircraftId === aircraftId).length;
  if (pkg && pkg.totals.adApplicable > 0 && aircraftCompliance === 0) structuralMissing.push('no AD compliance records');
  if (structuralMissing.length) {
    derived.records_completeness = {state: 'PENDING', detail: `Source records missing: ${structuralMissing.join(', ')}`};
  } else if (!caseAudit.length) {
    derived.records_completeness = {state: 'PENDING', detail: 'Source records present; technical records audit not recorded'};
  } else {
    const requiredCategories = recordsAuditRequirements(transitionType);
    const incomplete: string[] = [];
    const gaps: string[] = [];
    const checkEntry = (category: string, entry: DynamicValue) => {
      if (!entry) { incomplete.push(category); return; }
      if (entry.applicability === 'not_required') {
        if (!entry.confirmedBy || !entry.confirmedAt || String(entry.note || '').trim().length < 3) incomplete.push(`${category} (not-required confirmation missing)`);
        return;
      }
      if (entry.state === 'gap') { gaps.push(category); return; }
      if (entry.state !== 'complete') { incomplete.push(category); return; }
      if (!Array.isArray(entry.evidenceVersionIds) || !entry.evidenceVersionIds.length || !entry.verifiedBy) incomplete.push(`${category} (completion not verified)`);
    };
    for (const category of requiredCategories) checkEntry(category, caseAudit.find((e: DynamicValue) => e.category === category));
    for (const entry of caseAudit) {
      if (requiredCategories.includes(entry.category)) continue;
      if (entry.applicability === 'not_required') {
        if (!entry.confirmedBy || !entry.confirmedAt || String(entry.note || '').trim().length < 3) incomplete.push(`${entry.category} (not-required confirmation missing)`);
        continue;
      }
      if (entry.applicability === 'conditional' && !String(entry.requirementSource || '').trim() && !String(entry.reference || '').trim()) continue;
      checkEntry(entry.category, entry);
    }
    if (gaps.length) derived.records_completeness = {state: 'FAIL', detail: `Technical records audit gap(s): ${gaps.join(', ')}`};
    else if (incomplete.length) derived.records_completeness = {state: 'PENDING', detail: `Technical records audit incomplete: ${incomplete.join(', ')}`};
    else derived.records_completeness = {state: 'PASS', detail: `Technical records audit complete for ${requiredCategories.length} required category(ies); source records present`};
  }
  sources.records_completeness = ['aircraft', 'component', 'task', 'accomplishments', 'work_card', 'ad_compliance', 'redelivery_case.recordsAudit'];

  // 4c. Physical inspection: only recorded inspection events count; completion needs
  // a performance date and published evidence. No inspection record stays PENDING.
  if (!caseInspections.length) derived.physical_inspection = {state: 'PENDING', detail: 'No physical inspection recorded'};
  else {
    const completed = caseInspections.filter((x: DynamicValue) => x?.status === 'completed');
    const missingEvidence = completed.filter((x: DynamicValue) => !x.performedDate || (!(Array.isArray(x.evidenceVersionIds) && x.evidenceVersionIds.length) && !(Array.isArray(x.evidenceSnapshot) && x.evidenceSnapshot.length)));
    const open = caseInspections.filter((x: DynamicValue) => ['planned', 'in_progress'].includes(String(x?.status || '')));
    if (missingEvidence.length) derived.physical_inspection = {state: 'PENDING', detail: 'Completed inspection missing performance date or evidence'};
    else if (open.length) derived.physical_inspection = {state: 'PENDING', detail: `${open.length} inspection(s) planned or in progress`};
    else if (completed.length === caseInspections.length && completed.length > 0) derived.physical_inspection = {state: 'PASS', detail: `${completed.length} physical inspection(s) completed`};
    else derived.physical_inspection = {state: 'PENDING', detail: 'No completed inspection recorded'};
  }
  sources.physical_inspection = ['redelivery_case.inspections'];

  // 4d. Regulatory transition: no authority rules are hard-coded. A recorded,
  // approved assessment with source references and evidence is required to pass.
  const regAssessment = caseData.regulatoryTransitionAssessment || null;
  if (!regAssessment) {
    derived.regulatory_transition = {state: 'PENDING', detail: 'Regulatory transition assessment not recorded; no unverified authority rules are hard-coded'};
  } else if (!regAssessment.fromAuthority || !regAssessment.fromCountry || !regAssessment.toAuthority || !regAssessment.toCountry || !regAssessment.summary || !Array.isArray(regAssessment.sourceReferences) || !regAssessment.sourceReferences.length || !Array.isArray(regAssessment.evidenceVersionIds) || !regAssessment.evidenceVersionIds.length || !regAssessment.confirmedBy) {
    derived.regulatory_transition = {state: 'PENDING', detail: 'Regulatory transition assessment is incomplete or not approved'};
  } else {
    derived.regulatory_transition = {state: 'PASS', detail: `Recorded regulatory transition assessment: ${regAssessment.fromAuthority} → ${regAssessment.toAuthority} (${regAssessment.sourceReferences.length} source reference(s))`};
  }
  sources.regulatory_transition = ['redelivery_case.regulatoryTransitionAssessment', 'redelivery_case.aircraftSnapshot'];

  // 4e. Digital data handover: package registration alone is not handover. A matching
  // recipient receipt, verification outcome and evidence are required.
  const receiptHistory: DynamicValue[] = Array.isArray(caseData.digitalHandoverHistory) ? caseData.digitalHandoverHistory.filter((r: DynamicValue) => String(r?.packageDigest || '') === String(caseData.package?.digest || '')) : [];
  const digital = receiptHistory.length ? receiptHistory[receiptHistory.length - 1] : (caseData.digitalHandover || null);
  if (!caseData.package?.digest) derived.digital_data_handover = {state: 'PENDING', detail: 'No digital handover package registered'};
  else if (!digital) derived.digital_data_handover = {state: 'PENDING', detail: 'Package registered; delivery and recipient receipt not recorded'};
  else if (String(digital.packageDigest || '') !== String(caseData.package.digest)) derived.digital_data_handover = {state: 'PENDING', detail: 'Digital handover receipt refers to a different package version'};
  else if (digital.verification === 'failed') derived.digital_data_handover = {state: 'FAIL', detail: 'Recipient verification of the digital package failed'};
  else if (!digital.deliveredAt) derived.digital_data_handover = {state: 'PENDING', detail: 'Digital package delivery date not recorded'};
  else if (!digital.receiptAt) derived.digital_data_handover = {state: 'PENDING', detail: 'Digital package delivered; recipient receipt not recorded'};
  else if (digital.verification !== 'verified') derived.digital_data_handover = {state: 'PENDING', detail: 'Recipient verification outcome not verified'};
  else if (!Array.isArray(digital.evidenceVersionIds) || !digital.evidenceVersionIds.length) derived.digital_data_handover = {state: 'PENDING', detail: 'Digital receipt verification has no published evidence'};
  else derived.digital_data_handover = {state: 'PASS', detail: `Digital handover receipt verified for package ${String(caseData.package.digest).slice(0, 12)}…`};
  sources.digital_data_handover = ['redelivery_case.package', 'redelivery_case.digitalHandover'];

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
  const openTasks = (input.tasks || []).filter((t: DynamicValue) => t.kind === 'task' && t.data?.aircraftId === aircraftId && !['closed', 'cancelled', 'withdrawn', 'completed'].includes(String(t.data?.status || '').toLowerCase()));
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

  // 7. Dimensions owned by the case record: lessor / receiving-party acceptance, custody, handover, financial, exceptions.
  const useLessorAcceptance = leaseBased || !transitionType || !!caseData.contractId;
  const acceptanceField = useLessorAcceptance ? 'lessorAcceptance' : 'receivingAcceptance';
  const la = (caseData[acceptanceField] || {}) as Record<string, DynamicValue>;
  const counterpartyLabel = useLessorAcceptance ? 'Lessor' : 'Receiving party';
  if (la.state === 'accepted') derived.lessor_review_acceptance = {state: 'PASS', detail: useLessorAcceptance ? 'Lessor final acceptance recorded' : 'Receiving-party acceptance recorded'};
  else if (la.state === 'conditionally_accepted') {
    const open = (la.conditions || []).filter((c: DynamicValue) => !c.resolved).length;
    derived.lessor_review_acceptance = {state: 'WARNING', detail: open ? `Conditional acceptance: ${open} condition(s) unresolved` : 'Conditional acceptance: all conditions resolved'};
  } else if (la.state === 'rejected') derived.lessor_review_acceptance = {state: 'FAIL', detail: `${counterpartyLabel} rejected the package`};
  else if (la.state === 'further_info_required') derived.lessor_review_acceptance = {state: 'PENDING', detail: 'Receiving party requires further information'};
  else derived.lessor_review_acceptance = {state: 'PENDING', detail: `${counterpartyLabel} review not decided`};
  sources.lessor_review_acceptance = [`redelivery_case.${acceptanceField}`];

  const handover = caseData.handover || {};
  if (handover.state === 'completed') {
    const missingChecklist = Array.isArray(handover.checklist) ? handover.checklist.filter((c: DynamicValue) => c?.status === 'missing') : [];
    const acceptedChecklist = Array.isArray(handover.checklist) ? handover.checklist.filter((c: DynamicValue) => c?.status === 'accepted_exception') : [];
    derived.physical_handover = missingChecklist.length
      ? {state: 'WARNING', detail: `Physical handover recorded ${handover.date || ''}; ${missingChecklist.length} checklist item(s) missing`.trim()}
      : {state: 'PASS', detail: `Physical handover recorded ${handover.date || ''}${acceptedChecklist.length ? ` (${acceptedChecklist.length} accepted exception(s))` : ''}`.trim()};
  } else derived.physical_handover = {state: 'PENDING', detail: 'Physical handover not recorded'};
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

  const openExceptions = (caseData.exceptions || []).filter((e: DynamicValue) => e?.state === 'open').length;
  const approvedExceptions = (caseData.exceptions || []).filter((e: DynamicValue) => e?.state === 'approved').length;
  const openFindings = caseFindings.filter((f: DynamicValue) => ['open', 'rectified'].includes(String(f?.state || '')));
  const groundingFindings = openFindings.filter((f: DynamicValue) => f?.severity === 'grounding');
  if (groundingFindings.length) derived.open_findings_exceptions = {state: 'FAIL', detail: `${groundingFindings.length} open grounding finding(s)`};
  else if (openExceptions > 0 || openFindings.length > 0) {
    const parts: string[] = [];
    if (openExceptions > 0) parts.push(`${openExceptions} open exception(s)`);
    if (openFindings.length > 0) parts.push(`${openFindings.length} open finding(s)`);
    derived.open_findings_exceptions = {state: 'WARNING', detail: parts.join(' · ')};
  } else if (approvedExceptions > 0) derived.open_findings_exceptions = {state: 'PASS', detail: `${approvedExceptions} approved exception(s); no open items`};
  else derived.open_findings_exceptions = {state: 'PASS', detail: 'No exceptions or findings recorded'};
  sources.open_findings_exceptions = ['redelivery_case.exceptions', 'redelivery_case.findings'];

  // 7b. Compact source references with relevant row versions for traceable snapshots.
  const settlementRows = (input.settlements || []).filter((r: DynamicValue) => r.kind === 'lease_settlement' && r.data?.aircraftId === aircraftId);
  const sourceRefsByKey: Record<string, string[]> = {
    regulatory_compliance: [...(input.compliance || []).filter((r: DynamicValue) => r.data?.aircraftId === aircraftId).map(refOf), ...(input.directives || []).filter((r: DynamicValue) => r.kind === 'ad_directive' && r.state === 'active').map(refOf)].filter(Boolean),
    contractual_compliance: [contract ? refOf(contract) : '', ...(Array.isArray(caseData.contractBasisHistory) && caseData.contractBasisHistory.length ? [`contractBasis@${caseData.contractBasisHistory[caseData.contractBasisHistory.length - 1].capturedAt || ''}`] : []), ...settlementRows.map(refOf)].filter(Boolean),
    aircraft_technical_condition: installed.map(refOf).filter(Boolean),
    engine_apu_condition: engineApu.map(refOf).filter(Boolean),
    landing_gear_llp: gearLlp.map(refOf).filter(Boolean),
    component_status: installed.map(refOf).filter(Boolean),
    maintenance_forecast: [...openTasks.map(refOf), contract ? refOf(contract) : ''].filter(Boolean),
    records_completeness: [refOf(aircraft), ...installed.map(refOf), ...aircraftTasks.map(refOf), ...caseAudit.map((a: DynamicValue) => `${a.id || a.category}@${a.updatedAt || ''}`)].filter(Boolean),
    evidence_verification: linkedEvidence.map((v: DynamicValue) => `${v.id}@${String(v.published || '').slice(0, 16)}#${String(v.digest || '').slice(0, 12)}`).filter(Boolean),
    reserve_reconciliation: settlementRows.map(refOf).filter(Boolean),
    physical_inspection: caseInspections.map((x: DynamicValue) => `${x.id}@${x.updatedAt || ''}`).filter(Boolean),
    open_findings_exceptions: [...(caseData.exceptions || []).map((e: DynamicValue) => `${e.id}@${e.decidedAt || e.state || ''}`), ...caseFindings.map((f: DynamicValue) => `${f.id}@${f.updatedAt || f.state || ''}`)].filter(Boolean),
    lessor_review_acceptance: la?.decidedAt ? [`${acceptanceField}@${la.decidedAt}`] : [],
    custody_transfer: caseData.custody?.transferredAt ? [`custody@${caseData.custody.transferredAt}`] : [],
    physical_handover: caseData.handover?.completedAt ? [`handover@${caseData.handover.completedAt}`] : [],
    financial_settlement: caseData.financial ? [`financial@${caseData.financial.state || ''}`] : [],
    regulatory_transition: regAssessment ? [`regulatoryTransitionAssessment@${regAssessment.confirmedAt || ''}`, ...(regAssessment.evidenceVersionIds || [])] : [],
    digital_data_handover: [caseData.package?.digest ? `package@${String(caseData.package.digest).slice(0, 16)}` : '', digital ? `digitalHandover@${digital.recordedAt || ''}` : '', ...(Array.isArray(caseData.digitalHandoverHistory) && caseData.digitalHandoverHistory.length ? [`digitalHandoverHistory@${caseData.digitalHandoverHistory.length}`] : []), ...(digital?.evidenceVersionIds || [])].filter(Boolean),
  };

  // 8. Combine live and recorded assessments for the 18 dimensions.
  const applicability = dimensionApplicability(caseData);
  const caseRecordedBasis = new Set(['lessor_review_acceptance', 'physical_handover', 'custody_transfer', 'financial_settlement', 'open_findings_exceptions', 'physical_inspection', 'regulatory_transition', 'digital_data_handover']);
  const effective: Record<string, DynamicValue> = {};
  const dimensions: DynamicValue[] = [];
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
    const app = applicability[key] || {applicable: true, reason: ''};
    let liveBasis = caseRecordedBasis.has(key) ? 'case_recorded' : 'source_derived';
    if (key === 'records_completeness') liveBasis = 'source_and_recorded_audit';
    let basis = liveBasis;
    if (recordedState === 'WAIVED' || recordedState === 'NOT_APPLICABLE') basis = 'recorded_approval';
    else if (live.state === 'PENDING' && recordedState === state && recordedState !== 'PENDING') basis = 'recorded_assessment';
    dimensions.push({
      key,
      state,
      recorded: recordedState,
      live: hasLive ? live.state : null,
      derived: hasLive,
      basis,
      liveBasis,
      applicable: app.applicable,
      applicabilityReason: app.reason,
      detail: live.detail,
      source: sources[key] || [],
      sourceRefs: sourceRefsByKey[key] || [],
    });
  }
  const summary = redeliveryReadiness({dimensions: effective});
  return {overall: summary.overall, dimensions, blockers: summary.blocking, pending: summary.pending, warnings: summary.warnings, reasons: summary.reasons};
}

// Single source for the live overlay over a domain context. Used by the portfolio
// endpoint and by case actions before package, handover and closure gates.
export async function caseLiveReadiness(c: DynamicValue, aircraft: Record<string, DynamicValue>, caseData: Record<string, DynamicValue>) {
  const items = Array.isArray(c?.items) ? c.items : [];
  const planning = Array.isArray(c?.planning) ? c.planning : [];
  const records = Array.isArray(c?.records) ? c.records : [];
  return deriveLiveReadiness({
    aircraft,
    caseData,
    directives: items.filter((r: DynamicValue) => r.kind === 'ad_directive'),
    compliance: items.filter((r: DynamicValue) => r.kind === 'ad_compliance'),
    components: planning.filter((r: DynamicValue) => r.kind === 'component'),
    componentReserves: [...items, ...planning].filter((r: DynamicValue) => r.kind === 'component_reserve'),
    leaseContracts: items.filter((r: DynamicValue) => r.kind === 'lease_contract'),
    settlements: items.filter((r: DynamicValue) => r.kind === 'lease_settlement'),
    documents: items.filter((r: DynamicValue) => r.kind === 'document'),
    versions: c?.versions || [],
    tasks: records.filter((r: DynamicValue) => r.kind === 'task'),
    completions: c?.completions || [],
    assemblies: items.filter((r: DynamicValue) => r.kind === 'assembly'),
    packages: planning.filter((r: DynamicValue) => r.kind === 'package'),
    workCards: items.filter((r: DynamicValue) => r.kind === 'work_card'),
    defects: items.filter((r: DynamicValue) => ['defect', 'deferral', 'defect_extension', 'rectification'].includes(r.kind)),
    flights: c?.flights || [],
  });
}
