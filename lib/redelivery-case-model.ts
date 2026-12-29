// Shared redelivery case vocabulary used by the domain logic and the UI.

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
