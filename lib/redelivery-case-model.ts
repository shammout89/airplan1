// Shared transition case vocabulary used by the domain logic and the UI.
// Phase 1 of Aircraft Transition Management evolves the stored redelivery_case record
// in place. Legacy case types remain readable and map to one of five transition types.

export const transitionTypes: Record<string, string> = {
  lease_redelivery: 'Lease Redelivery',
  ownership_transfer: 'Ownership Transfer',
  operator_transition: 'Operator Transition',
  lessor_lessee_transition: 'Lessor / Lessee Transition',
  other_contractual_transition: 'Other Contractual Transition',
};

// Transition types that need an approved lease contract for the same aircraft.
export const leaseBasedTransitionTypes: readonly string[] = ['lease_redelivery', 'lessor_lessee_transition'];

// Legacy stored values. aircraft_transfer remains empty until the user confirms
// ownership_transfer or operator_transition at first edit.
export const legacyCaseTypeTransition: Record<string, string> = {
  end_of_lease: 'lease_redelivery',
  early_termination: 'lease_redelivery',
  extension_redelivery: 'lease_redelivery',
  aircraft_transfer: '',
  lessor_change: 'lessor_lessee_transition',
  lessee_change: 'lessor_lessee_transition',
  other: 'other_contractual_transition',
};

export const partyRoles: Record<string, string> = {
  owner: 'Owner',
  operator: 'Operator',
  lessor: 'Lessor',
  lessee: 'Lessee',
  receiving_owner: 'Receiving owner',
  receiving_operator: 'Receiving operator',
  camo: 'CAMO',
  amo: 'AMO / MRO',
  authority: 'Authority',
  technical_representative: 'Technical representative',
  finance: 'Finance',
  legal: 'Legal',
  other: 'Other party',
};

export const contractScopeKinds: Record<string, string> = {
  lease: 'Lease contract',
  sale: 'Sale / purchase agreement',
  operator_agreement: 'Operator agreement',
  transition_agreement: 'Transition agreement',
  other: 'Other contractual document',
};

// Resolve the transition type of an old or new case row. Returns '' when a legacy
// aircraft_transfer row still needs confirmation.
export function transitionTypeOf(data: {transitionType?: unknown; caseType?: unknown} | null | undefined): string {
  const explicit = String(data?.transitionType || '');
  if (Object.prototype.hasOwnProperty.call(transitionTypes, explicit)) return explicit;
  const legacy = String(data?.caseType || '');
  return legacyCaseTypeTransition[legacy] || '';
}

export const redeliveryCaseTypes: Record<string, string> = {
  end_of_lease: 'End-of-Lease Redelivery',
  early_termination: 'Early Lease Termination',
  extension_redelivery: 'Lease Extension Followed by Redelivery',
  aircraft_transfer: 'Aircraft Transfer',
  lessor_change: 'Change of Lessor',
  lessee_change: 'Change of Lessee or Operator',
  other: 'Other Contractual Transition',
};

// Ordered 17-stage lifecycle. Each advance moves exactly one stage forward.
export const redeliveryStages = [
  'case_initiated',
  'contract_scope_review',
  'redelivery_planning',
  'technical_assessment',
  'physical_inspection',
  'records_evidence_audit',
  'financial_reconciliation',
  'internal_readiness_review',
  'package_preparation',
  'package_submitted',
  'lessor_review',
  'lessor_decision',
  'outstanding_items_resolution',
  'handover_preparation',
  'physical_handover',
  'final_documentation_settlement',
  'closed',
] as const;

export type RedeliveryStage = (typeof redeliveryStages)[number];
export const stageIndex = (stage: string) => (redeliveryStages as readonly string[]).indexOf(stage);

// Independent readiness dimensions (§33). A missing dimension is PENDING, never PASS.
export const redeliveryDimensions = [
  'regulatory_compliance',
  'contractual_compliance',
  'aircraft_technical_condition',
  'engine_apu_condition',
  'landing_gear_llp',
  'component_status',
  'maintenance_forecast',
  'records_completeness',
  'evidence_verification',
  'physical_inspection',
  'reserve_reconciliation',
  'financial_settlement',
  'open_findings_exceptions',
  'lessor_review_acceptance',
  'regulatory_transition',
  'custody_transfer',
  'physical_handover',
  'digital_data_handover',
] as const;

export const redeliveryDimensionStates = ['PASS', 'FAIL', 'WARNING', 'PENDING', 'UNDER_REVIEW', 'NOT_APPLICABLE', 'WAIVED', 'BLOCKED'] as const;
export type RedeliveryDimensionState = (typeof redeliveryDimensionStates)[number];

// Phase 2 technical assessment vocabulary.
export const inspectionStatuses: Record<string, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const findingClasses: Record<string, string> = {
  defect: 'Defect (must link an existing defect record)',
  observation: 'Observation',
  documentation: 'Documentation finding',
  physical: 'Physical condition finding',
};

export const findingSeverities: Record<string, string> = {
  grounding: 'Grounding',
  major: 'Major',
  minor: 'Minor',
  observation: 'Observation',
};

export const findingStates: Record<string, string> = {
  open: 'Open',
  rectified: 'Rectified, awaiting verification',
  verified: 'Verified',
  closed: 'Closed',
};

export const recordAuditCategories: Record<string, string> = {
  aircraft_logbooks: 'Aircraft logbooks',
  maintenance_records: 'Maintenance records',
  ad_sb_records: 'AD / SB compliance records',
  component_histories: 'Component histories',
  llp_records: 'Life-limited part records',
  engine_apu_records: 'Engine and APU records',
  modifications_repairs: 'Modifications and repairs',
  certificates_approvals: 'Certificates and approvals',
  maintenance_program: 'Maintenance program information',
  operational_documents: 'Operational and regulatory documents',
  other: 'Other transition record',
};

export const recordAuditApplicabilities: Record<string, string> = {
  required: 'Required',
  conditional: 'Conditional (required only when a contract, regulation or configuration makes it applicable)',
  not_required: 'Not required (needs approver confirmation)',
};

export const recordAuditStates: Record<string, string> = {
  pending: 'Pending',
  complete: 'Complete and verified',
  gap: 'Gap or deficiency',
};

export const digitalVerificationStates: Record<string, string> = {
  pending: 'Pending',
  verified: 'Verified by recipient',
  failed: 'Failed verification',
};

export const receivingAcceptanceStates: Record<string, string> = {
  not_submitted: 'Not submitted',
  under_review: 'Under review',
  accepted: 'Accepted',
  conditionally_accepted: 'Conditionally accepted',
  rejected: 'Rejected',
  further_info_required: 'Further information required',
};

export const handoverChecklistStates: Record<string, string> = {
  ok: 'OK',
  missing: 'Missing',
  accepted_exception: 'Accepted exception',
  not_applicable: 'Not applicable',
};

// Suggested required record categories per transition type. These are conditional
// defaults, not a universal checklist: a category can be recorded as not required
// only with a documented reason and approver confirmation.
export const recordsAuditDefaults: Record<string, string[]> = {
  lease_redelivery: ['aircraft_logbooks', 'maintenance_records', 'ad_sb_records', 'component_histories', 'llp_records', 'engine_apu_records', 'modifications_repairs', 'certificates_approvals', 'maintenance_program'],
  ownership_transfer: ['aircraft_logbooks', 'maintenance_records', 'ad_sb_records', 'component_histories', 'modifications_repairs', 'certificates_approvals'],
  operator_transition: ['aircraft_logbooks', 'maintenance_records', 'ad_sb_records', 'component_histories', 'engine_apu_records', 'certificates_approvals', 'maintenance_program', 'operational_documents'],
  lessor_lessee_transition: ['aircraft_logbooks', 'maintenance_records', 'ad_sb_records', 'component_histories', 'certificates_approvals', 'maintenance_program'],
  other_contractual_transition: ['aircraft_logbooks', 'maintenance_records', 'ad_sb_records', 'certificates_approvals'],
};

export function recordsAuditRequirements(transitionType: string): string[] {
  return recordsAuditDefaults[transitionType] || ['aircraft_logbooks', 'maintenance_records', 'ad_sb_records', 'certificates_approvals'];
}

// Applicability guidance for the 18 readiness dimensions. A dimension that is not
// applicable by this rule is NOT automatically PASS or NOT_APPLICABLE: the case must
// record NOT_APPLICABLE with a justification and approver confirmation.
export function dimensionApplicability(data: {transitionType?: unknown; contractId?: unknown} | null | undefined): Record<string, {applicable: boolean; reason: string}> {
  const type = transitionTypeOf(data);
  const leaseBased = leaseBasedTransitionTypes.includes(type) || !!String(data?.contractId || '').trim();
  const excluded: Record<string, string> = {};
  if (!leaseBased) {
    excluded.reserve_reconciliation = 'No lease contract or maintenance reserve basis for this transition type';
  }
  const out: Record<string, {applicable: boolean; reason: string}> = {};
  for (const key of redeliveryDimensions) {
    out[key] = excluded[key] ? {applicable: false, reason: excluded[key]} : {applicable: true, reason: ''};
  }
  return out;
}
