// Correction request metadata — fields aligned with world-class CAMO/maintenance systems
// (AMOS/TRAX/Swiss-AS style). All stored inside the existing `corrections.data` JSON
// column (no schema migration), consistent with phases A/B/C and reasonCode.

export type CorrectionPriority = 'normal' | 'high' | 'critical';
export type CorrectionClassification = 'minor' | 'major' | 'critical';
export type CorrectionDisposition = 'full' | 'partial';

export interface RegulatoryNotification {
  required: boolean;
  reference: string;
  notifiedAt: string;
}

export interface AirworthinessImpact {
  affected: boolean;
  reference: string;
}

export interface RelatedReference {
  type: string; // defect | ad_sb | work_order | technical_record | occurrence | other
  id: string;
  label: string;
}

export interface CorrectionAttachment {
  fileVersionId: string;
  name: string;
  type: string;
  size: number;
  digest: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface QualitySignOff {
  userId: string;
  at: string;
}

export interface CorrectionMeta {
  // 1. effectivity point
  effectiveAsOf: string; // flight reference / counter value / date (text)
  // 2. root cause
  rootCause: string;
  // 3. priority
  priority: CorrectionPriority;
  // 4. regulatory notification
  regulatoryNotification: RegulatoryNotification;
  // 5. airworthiness impact
  airworthinessImpact: AirworthinessImpact;
  // 6. cross-references
  relatedReferences: RelatedReference[];
  // 7. corrective action link
  correctiveActionRef: string;
  // 8. attachments handled separately (fileVersionId kept for compat)
  // 9. approval timestamps (set by server)
  submittedAt: string;
  reviewedAt: string;
  approvedAt: string;
  // 10. target record revision
  targetRevision: string;
  // 11. disposition
  disposition: CorrectionDisposition;
  partialFields: string[];
  // 12. classification
  classification: CorrectionClassification;
  [key: string]: unknown;
  // 13. counter snapshot at effective point
  counterSnapshotAtEffective: { hours: number | null; cycles: number | null };
  // 14. quality sign-off
  qualitySignOff: QualitySignOff | null;
  // 15. rejection
  rejectedBy: string;
  rejectedAt: string;
  rejectionReason: string;
  // 16. superseding chain
  supersedes: string;
  supersededBy: string;
  // 17. SLA (0.70.x)
  reviewDueAt: string;
  approvedDueAt: string;
  // 18. risk score (0.70.x)
  riskScore: number;
  riskLevel: string;
  // 19. electronic seal (0.70.x)
  electronicSeal: string;
  sealAlgorithm: string;
  sealedAt: string;
  sealBy: string;
  sealByEmail: string;
  // 20. delegation (0.70.x)
  delegateTo: string;
  delegatedBy: string;
  delegatedAt: string;
}

export const CORRECTION_PRIORITIES: CorrectionPriority[] = ['normal', 'high', 'critical'];
export const CORRECTION_CLASSIFICATIONS: CorrectionClassification[] = ['minor', 'major', 'critical'];
export const CORRECTION_DISPOSITIONS: CorrectionDisposition[] = ['full', 'partial'];
export const RELATED_REFERENCE_TYPES = ['defect', 'ad_sb', 'work_order', 'technical_record', 'occurrence', 'other'];

export function defaultCorrectionMeta(): CorrectionMeta {
  return {
    effectiveAsOf: '',
    rootCause: '',
    priority: 'normal',
    regulatoryNotification: { required: false, reference: '', notifiedAt: '' },
    airworthinessImpact: { affected: false, reference: '' },
    relatedReferences: [],
    correctiveActionRef: '',
    submittedAt: '',
    reviewedAt: '',
    approvedAt: '',
    targetRevision: '',
    disposition: 'full',
    partialFields: [],
    classification: 'minor',
    counterSnapshotAtEffective: { hours: null, cycles: null },
    qualitySignOff: null,
    rejectedBy: '',
    rejectedAt: '',
    rejectionReason: '',
    supersedes: '',
    supersededBy: '',
    reviewDueAt: '',
    approvedDueAt: '',
    riskScore: 0,
    riskLevel: 'low',
    electronicSeal: '',
    sealAlgorithm: '',
    sealedAt: '',
    sealBy: '',
    sealByEmail: '',
    delegateTo: '',
    delegatedBy: '',
    delegatedAt: '',
  };
}

function str(v: unknown): string { return v == null ? '' : String(v).trim(); }
function bool(v: unknown): boolean { return v === true || v === 'true' || v === 1; }
function numOrNull(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function normalizeCorrectionMeta(raw: Record<string, unknown>): CorrectionMeta {
  const d = defaultCorrectionMeta();
  if (!raw || typeof raw !== 'object') return d;
  const priority = CORRECTION_PRIORITIES.includes(raw.priority as CorrectionPriority) ? (raw.priority as CorrectionPriority) : d.priority;
  const classification = CORRECTION_CLASSIFICATIONS.includes(raw.classification as CorrectionClassification) ? (raw.classification as CorrectionClassification) : d.classification;
  const disposition = CORRECTION_DISPOSITIONS.includes(raw.disposition as CorrectionDisposition) ? (raw.disposition as CorrectionDisposition) : d.disposition;
  const rn = (raw.regulatoryNotification && typeof raw.regulatoryNotification === 'object' ? raw.regulatoryNotification : {}) as Record<string, unknown>;
  const ai = (raw.airworthinessImpact && typeof raw.airworthinessImpact === 'object' ? raw.airworthinessImpact : {}) as Record<string, unknown>;
  const cs = (raw.counterSnapshotAtEffective && typeof raw.counterSnapshotAtEffective === 'object' ? raw.counterSnapshotAtEffective : {}) as Record<string, unknown>;
  const qs = (raw.qualitySignOff && typeof raw.qualitySignOff === 'object' ? raw.qualitySignOff : null) as Record<string, unknown> | null;
  const related = Array.isArray(raw.relatedReferences)
    ? raw.relatedReferences
        .filter((r: unknown) => r && typeof r === 'object')
        .map((r: unknown) => ({ type: str((r as Record<string, unknown>).type) || 'other', id: str((r as Record<string, unknown>).id), label: str((r as Record<string, unknown>).label) }))
        .filter((r: unknown) => (r as Record<string, unknown>).id || (r as Record<string, unknown>).label)
        .slice(0, 50)
    : [];
  const partial = Array.isArray(raw.partialFields) ? raw.partialFields.map((x: unknown) => str(x)).filter(Boolean).slice(0, 50) : [];
  return {
    effectiveAsOf: str(raw.effectiveAsOf),
    rootCause: str(raw.rootCause).slice(0, 2000),
    priority,
    regulatoryNotification: {
      required: bool(rn.required),
      reference: str(rn.reference).slice(0, 200),
      notifiedAt: str(rn.notifiedAt),
    },
    airworthinessImpact: {
      affected: bool(ai.affected),
      reference: str(ai.reference).slice(0, 200),
    },
    relatedReferences: related,
    correctiveActionRef: str(raw.correctiveActionRef).slice(0, 200),
    submittedAt: str(raw.submittedAt),
    reviewedAt: str(raw.reviewedAt),
    approvedAt: str(raw.approvedAt),
    targetRevision: str(raw.targetRevision).slice(0, 200),
    disposition,
    partialFields: partial,
    classification,
    counterSnapshotAtEffective: {
      hours: numOrNull(cs.hours),
      cycles: numOrNull(cs.cycles),
    },
    qualitySignOff: qs ? { userId: str(qs.userId), at: str(qs.at) } : null,
    rejectedBy: str(raw.rejectedBy),
    rejectedAt: str(raw.rejectedAt),
    rejectionReason: str(raw.rejectionReason).slice(0, 2000),
    supersedes: str(raw.supersedes),
    supersededBy: str(raw.supersededBy),
    reviewDueAt: str(raw.reviewDueAt),
    approvedDueAt: str(raw.approvedDueAt),
    riskScore: typeof raw.riskScore === 'number' ? raw.riskScore : 0,
    riskLevel: str(raw.riskLevel) || 'low',
    electronicSeal: str(raw.electronicSeal),
    sealAlgorithm: str(raw.sealAlgorithm),
    sealedAt: str(raw.sealedAt),
    sealBy: str(raw.sealBy),
    sealByEmail: str(raw.sealByEmail),
    delegateTo: str(raw.delegateTo),
    delegatedBy: str(raw.delegatedBy),
    delegatedAt: str(raw.delegatedAt),
  };
}
