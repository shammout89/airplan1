import {redeliveryDimensions, transitionTypes, redeliveryCaseTypes, transitionTypeOf, leaseBasedTransitionTypes} from './redelivery-case-model';
import type {RedeliveryCaseData} from './redelivery-case';

// Final transition report appropriate to the transition type. Current case and live values
// stay separate from historical snapshots, package/receipt history and closure history.
// The report does not invent values: absent data is reported as absent/PENDING.

const overallOf = (states: string[]) => {
  if (states.some((s) => s === 'FAIL' || s === 'BLOCKED')) return 'FAIL';
  if (states.some((s) => s === 'PENDING' || s === 'UNDER_REVIEW')) return 'PENDING';
  if (states.some((s) => s === 'WARNING')) return 'WARNING';
  return 'PASS';
};

type ReportLiveDimension = {key?: string; state?: string; applicable?: boolean; basis?: string; detail?: string};
type ReportLive = {dimensions?: ReportLiveDimension[]};

export function buildTransitionReport(data: RedeliveryCaseData, live?: ReportLive | null, meta: {generatedAt?: string; generatedBy?: string; trigger?: string} = {}) {
  const type = transitionTypeOf(data);
  const leaseBased = leaseBasedTransitionTypes.includes(type) || !!data.contractId;
  const liveDims: ReportLiveDimension[] = Array.isArray(live?.dimensions) ? live.dimensions : [];
  const dimensions = redeliveryDimensions.map((key) => {
    const rec = data.dimensions?.[key] || {};
    const lv = liveDims.find((d) => d && d.key === key);
    return {
      key,
      current: lv ? lv.state : (rec.state || 'PENDING'),
      recorded: rec.state || 'PENDING',
      live: lv ? lv.state : null,
      applicable: lv ? lv.applicable !== false : null,
      basis: lv?.basis || 'recorded_assessment',
      detail: String(lv?.detail || rec.note || ''),
    };
  });
  const currentOverall = overallOf(dimensions.map((d) => String(d.current || 'PENDING')));
  const recordedOverall = overallOf(dimensions.map((d) => String(d.recorded || 'PENDING')));
  const inspections = Array.isArray(data.inspections) ? data.inspections : [];
  const findings = Array.isArray(data.findings) ? data.findings : [];
  const audit = Array.isArray(data.recordsAudit) ? data.recordsAudit : [];
  const exceptions = Array.isArray(data.exceptions) ? data.exceptions : [];
  const snapshots = Array.isArray(data.readinessSnapshots) ? data.readinessSnapshots : [];
  const latestSnapshot = snapshots.length ? snapshots[snapshots.length - 1] : null;
  const basisHistory = Array.isArray(data.contractBasisHistory) ? data.contractBasisHistory : [];
  const latestBasis = basisHistory.length ? basisHistory[basisHistory.length - 1] : null;
  const packageHistory = Array.isArray(data.packageHistory) ? data.packageHistory : [];
  const receiptHistory = Array.isArray(data.digitalHandoverHistory) ? data.digitalHandoverHistory : [];
  const activeAcceptance = leaseBased ? (data.lessorAcceptance || {}) : (data.receivingAcceptance || {});

  return {
    schemaVersion: 1,
    generatedAt: meta.generatedAt || new Date().toISOString(),
    generatedBy: meta.generatedBy || '',
    trigger: meta.trigger || 'manual',
    identity: {
      caseReference: data.caseReference || '',
      transitionType: type || 'legacy_unconfirmed',
      transitionTypeLabel: transitionTypes[type] || '',
      caseType: data.caseType || '',
      caseTypeLabel: redeliveryCaseTypes[String(data.caseType || '')] || '',
      leaseBased,
      aircraft: data.aircraftSnapshot || { aircraftId: data.aircraftId || '' },
      contractId: data.contractId || '',
      contractReference: data.contractReference || '',
      contractEtag: data.contractEtag || '',
    },
    parties: Array.isArray(data.parties) ? data.parties : [],
    contractScope: Array.isArray(data.contractScope) ? data.contractScope : [],
    coordination: {
      responsibilities: Array.isArray(data.responsibilities) ? data.responsibilities : [],
      milestones: Array.isArray(data.milestones) ? data.milestones : [],
      openResponsibilities: (Array.isArray(data.responsibilities) ? data.responsibilities : []).filter((r) => r?.state !== 'done').length,
      milestonesCompleted: (Array.isArray(data.milestones) ? data.milestones : []).filter((m) => !!m?.completedDate).length,
    },
    current: {
      stage: data.stage || '',
      readiness: { overall: currentOverall, recordedOverall, dimensions },
      inspections: { total: inspections.length, completed: inspections.filter((x) => x?.status === 'completed').length, records: inspections },
      findings: { total: findings.length, open: findings.filter((x) => ['open', 'rectified'].includes(String(x?.state || ''))).length, records: findings },
      recordsAudit: { total: audit.length, gaps: audit.filter((x) => x?.state === 'gap' && x?.applicability !== 'not_required').length, records: audit },
      regulatoryTransitionAssessment: data.regulatoryTransitionAssessment || null,
      acceptance: {
        leaseBased,
        activeParty: activeAcceptance.party || activeAcceptance.decidedBy || '',
        state: activeAcceptance.state || 'not_submitted',
        lessorAcceptance: data.lessorAcceptance || null,
        receivingAcceptance: data.receivingAcceptance || null,
      },
      handover: data.handover || null,
      custody: data.custody || null,
      financial: data.financial || null,
      package: data.package || null,
      digitalHandover: data.digitalHandover || null,
      exceptions: { open: exceptions.filter((e) => e?.state === 'open').length, approved: exceptions.filter((e) => e?.state === 'approved').length, records: exceptions },
      evidenceVersionIds: Array.isArray(data.evidenceVersionIds) ? data.evidenceVersionIds : [],
    },
    historical: {
      latestReadinessSnapshot: latestSnapshot,
      readinessSnapshotCount: snapshots.length,
      latestContractBasis: latestBasis,
      contractBasisCount: basisHistory.length,
      packageVersions: packageHistory,
      digitalReceiptHistory: receiptHistory,
      closure: data.closure || null,
      reopenCount: Number(data.reopenCount || 0),
      history: Array.isArray(data.history) ? data.history : [],
    },
  };
}
