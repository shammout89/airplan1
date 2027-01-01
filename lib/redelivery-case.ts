import {newDependencies} from './domain';
import {buildTransitionReport} from './transition-report';
import {redeliveryCaseTypes,redeliveryStages,stageIndex,redeliveryDimensions,redeliveryDimensionStates,transitionTypes,leaseBasedTransitionTypes,legacyCaseTypeTransition,transitionTypeOf,partyRoles,contractScopeKinds,inspectionStatuses,findingClasses,findingSeverities,findingStates,recordAuditCategories,recordAuditApplicabilities,recordAuditStates,digitalVerificationStates,receivingAcceptanceStates,handoverChecklistStates,dimensionApplicability,type RedeliveryStage,type RedeliveryDimensionState} from './redelivery-case-model';

export {redeliveryCaseTypes,redeliveryStages,stageIndex,redeliveryDimensions,redeliveryDimensionStates,transitionTypes,leaseBasedTransitionTypes,legacyCaseTypeTransition,transitionTypeOf,partyRoles,contractScopeKinds,inspectionStatuses,findingClasses,findingSeverities,findingStates,recordAuditCategories,recordAuditApplicabilities,recordAuditStates,digitalVerificationStates,receivingAcceptanceStates,handoverChecklistStates,recordsAuditRequirements,dimensionApplicability} from './redelivery-case-model';
export type {RedeliveryStage,RedeliveryDimensionState} from './redelivery-case-model';

// Aircraft Redelivery Management — controlled redelivery case (kind `redelivery_case`).
// One case per redelivery circumstance (end of lease, early termination, transfer, ...).
// Historical cases stay stored as separate approved records; later cases never overwrite them.
// Source data (aircraft, lease contract, evidence) stays owned by its AeroPlan module.

const LIMIT = 1e12;
const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

function text(value: unknown, label: string, max = 200, required = true) {
  if (value === null || value === undefined) value = '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw Error('تحقق من ' + label);
  return value.trim();
}
function day(value: unknown, label: string, required = true) {
  if ((value === '' || value === null || value === undefined) && !required) return '';
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1900 || new Date(value + 'T00:00:00.000Z').toISOString().slice(0, 10) !== value) throw Error('تحقق من ' + label + ' بصيغة YYYY-MM-DD');
  return value;
}
function iso(value: unknown, label: string, required = true) {
  if ((value === '' || value === null || value === undefined) && !required) return '';
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw Error('تحقق من وقت ' + label);
  return value;
}
function amountOrNull(value: unknown, label: string) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > LIMIT) throw Error('تحقق من ' + label);
  return round(n);
}
function nonNegative(value: unknown, label: string) {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(n) || n < 0 || n > LIMIT) throw Error('تحقق من ' + label);
  return round(n);
}
const approverRoles = ['approver', 'admin', 'owner'];
const isApprover = (role?: string) => !!role && approverRoles.includes(role);

function initialDimensions() {
  const dims: Record<string, unknown> = {};
  for (const key of redeliveryDimensions) dims[key] = {state: 'PENDING', note: '', updatedAt: '', updatedBy: '', evidenceVersionIds: [], evidenceSnapshot: []};
  return dims;
}

function initialLessor() {
  return {state: 'not_submitted', decidedAt: '', decidedBy: '', note: '', conditions: [] as {id: string; text: string; resolved: boolean; resolvedAt: string; resolvedBy: string}[], evidenceVersionIds: [] as string[], evidenceSnapshot: [] as unknown[]};
}
function initialHandover() {
  return {state: 'pending', date: '', location: '', hours: null as number | null, cycles: null as number | null, fuel: '', lessorRep: '', lesseeRep: '', note: '', evidenceVersionIds: [] as string[], evidenceSnapshot: [] as unknown[], completedAt: '', completedBy: ''};
}
function initialFinancial() {
  return {state: 'pending', outstanding: null as number | null, note: '', evidenceVersionIds: [] as string[], evidenceSnapshot: [] as unknown[]};
}
function initialCustody() {
  return {state: 'with_lessee', transferredAt: '', location: '', note: '', evidenceVersionIds: [] as string[], evidenceSnapshot: [] as unknown[]};
}
function isLeaseCase(data: Record<string, any>) {
  const type = transitionTypeOf(data);
  return leaseBasedTransitionTypes.includes(type) || !!data?.contractId || !type;
}
function activeAcceptanceField(data: Record<string, any>): 'lessorAcceptance' | 'receivingAcceptance' {
  return isLeaseCase(data) ? 'lessorAcceptance' : 'receivingAcceptance';
}
function activeAcceptance(data: Record<string, any>) {
  return (data?.[activeAcceptanceField(data)] || {}) as Record<string, any>;
}

export type CaseParty = {role: string; organization: string; representative: string; note: string};
export type CaseContractScope = {kind: string; reference: string; description: string};

function normalizeParties(raw: unknown): CaseParty[] {
  if (!Array.isArray(raw)) throw Error('أطراف الحالة غير صالحة');
  if (raw.length > 30) throw Error('عدد أطراف الحالة يتجاوز الحد');
  return raw.map((row) => {
    const r = (row && typeof row === 'object' && !Array.isArray(row)) ? row as Record<string, unknown> : {};
    const role = text(r.role, 'دور الطرف', 40);
    if (!Object.prototype.hasOwnProperty.call(partyRoles, role)) throw Error('دور طرف غير صالح');
    return {
      role,
      organization: text(r.organization, 'جهة الطرف', 160),
      representative: text(r.representative || '', 'ممثل الطرف', 120, false),
      note: text(r.note || '', 'ملاحظة الطرف', 500, false),
    };
  });
}

function normalizeContractScope(raw: unknown): CaseContractScope[] {
  if (!Array.isArray(raw)) throw Error('نطاق العقود غير صالح');
  if (raw.length > 20) throw Error('عدد مراجع العقود يتجاوز الحد');
  return raw.map((row) => {
    const r = (row && typeof row === 'object' && !Array.isArray(row)) ? row as Record<string, unknown> : {};
    const kind = text(r.kind, 'نوع نطاق العقد', 40);
    if (!Object.prototype.hasOwnProperty.call(contractScopeKinds, kind)) throw Error('نوع نطاق العقد غير صالح');
    return {
      kind,
      reference: text(r.reference, 'مرجع نطاق العقد', 120),
      description: text(r.description || '', 'وصف نطاق العقد', 1000, false),
    };
  });
}

function aircraftSnapshotOf(planeData: Record<string, unknown>) {
  const pick = (key: string) => String(planeData?.[key] ?? '').trim();
  return {
    registration: pick('name'),
    msn: pick('msn'),
    model: pick('model'),
    owner: pick('owner'),
    operator: pick('operator'),
    authority: pick('authority'),
    registrationCountry: pick('registrationCountry'),
  };
}

export type RedeliveryCaseData = {
  schemaVersion?: number; transitionType?: string;
  aircraftSnapshot?: {registration: string; msn: string; model: string; owner: string; operator: string; authority: string; registrationCountry: string};
  parties?: CaseParty[]; contractScope?: CaseContractScope[]; relatedCaseIds?: string[]; concurrentJustification?: string;
  aircraftId: string; contractId: string; contractReference: string; contractEtag: string;
  contractAccrualStart: string; contractOriginalRedeliveryDate: string;
  caseType: string; caseReference: string; lessor: string; lessee: string;
  originalRedeliveryDate: string; effectiveRedeliveryDate: string; location: string; caseManager: string;
  responsibilities: {id?: string; role: string; person: string; organization?: string; dueDate: string; state?: string; note?: string}[];
  milestones: {id?: string; code: string; label: string; targetDate: string; completedDate: string; note?: string}[];
  stage: RedeliveryStage;
  dimensions: Record<string, any>;
  package: {digest: string; generatedAt: string; signed: boolean; manifest?: any[]; manifestDigest?: string} | null;
  lessorAcceptance: any; receivingAcceptance?: any; handover: any; financial: any; custody: any;
  exceptions: any[];
  inspections?: any[]; findings?: any[]; recordsAudit?: any[];
  regulatoryTransitionAssessment?: any | null; digitalHandover?: any | null; digitalHandoverHistory?: any[];
  packageHistory?: any[]; contractBasisHistory?: any[]; notifications?: any[]; finalReports?: any[];
  costs?: any[]; followUps?: any[];
  readinessSnapshots?: any[];
  history: {at: string; by: string; action: string; fromStage: string; toStage: string; note: string; details?: Record<string, unknown>}[];
  closure: {closedAt: string; closedBy: string; note: string} | null;
  reopenCount: number;
  evidenceVersionIds: string[];
  evidenceSnapshot: unknown[];
  notes: string;
};

// Save-time validation: conditional on the transition type. Lease-based types need an
// approved lease contract for the same verified aircraft; other types never do.
// Aircraft is frozen after creation. Contract reference is frozen for lease-based cases.
export function normalizeRedeliveryCase(raw: Record<string, unknown>, old: Record<string, unknown> | null, c: Record<string, unknown>) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات حالة الإرجاع غير صالحة');
  const d = raw as Record<string, unknown>;
  const dep = newDependencies();
  const aircraftId = text(d.aircraftId, 'الطائرة', 100);
  const plane = dep.add('records', (c.records as any[]).find((p: any) => p.kind === 'aircraft' && p.id === aircraftId));
  if (plane.data.profileStatus !== 'verified') throw Error('أكمل بطاقة الطائرة والتحقق منها قبل فتح حالة إرجاع');
  const oldData = old ? (old.data as Record<string, unknown>) : null;
  if (oldData && oldData.aircraftId !== plane.id) throw Error('الطائرة والعقد ثابتتان بعد إنشاء الحالة');

  const rawCaseType = d.caseType === undefined || d.caseType === null || d.caseType === '' ? '' : text(d.caseType, 'نوع الحالة', 40);
  if (rawCaseType && !Object.prototype.hasOwnProperty.call(redeliveryCaseTypes, rawCaseType)) throw Error('نوع حالة إرجاع غير صالح');
  if (oldData && oldData.caseType && !Object.prototype.hasOwnProperty.call(redeliveryCaseTypes, String(oldData.caseType))) throw Error('نوع حالة إرجاع غير صالح');

  let transitionType = text(d.transitionType || '', 'نوع الانتقال', 60, false);
  if (transitionType && !Object.prototype.hasOwnProperty.call(transitionTypes, transitionType)) throw Error('نوع انتقال غير صالح');
  const oldType = oldData ? transitionTypeOf(oldData) : '';
  if (oldData) {
    const legacyUnconfirmed = oldData.caseType === 'aircraft_transfer' && !oldData.transitionType;
    if (!transitionType) transitionType = oldType;
    if (legacyUnconfirmed) {
      if (!transitionType) throw Error('حدد نوع الانتقال لحالة النقل الجوي القديمة');
      if (!['ownership_transfer', 'operator_transition'].includes(transitionType)) throw Error('نوع الانتقال لحالة النقل الجوي القديمة يجب أن يكون نقل الملكية أو انتقال المشغّل');
    } else if (oldType && transitionType && transitionType !== oldType) throw Error('نوع الانتقال ثابت بعد إنشاء الحالة');
    if (!transitionType) transitionType = legacyCaseTypeTransition[rawCaseType] || '';
  } else if (!transitionType) {
    if (rawCaseType === 'aircraft_transfer') throw Error('حدد نوع الانتقال (نقل الملكية أو انتقال المشغّل) لحالة النقل الجوي');
    transitionType = legacyCaseTypeTransition[rawCaseType] || '';
  }
  if (!transitionType) throw Error('نوع الانتقال غير صالح');
  const leaseBased = leaseBasedTransitionTypes.includes(transitionType);

  let caseType = oldData?.caseType ? String(oldData.caseType) : rawCaseType;
  if (!oldData) {
    if (transitionType === 'lease_redelivery') {
      if (rawCaseType && !['end_of_lease', 'early_termination', 'extension_redelivery'].includes(rawCaseType)) throw Error('نوع الحالة لا يطابق نوع الانتقال');
      caseType = rawCaseType || 'end_of_lease';
    } else if (transitionType === 'ownership_transfer') {
      if (rawCaseType && rawCaseType !== 'aircraft_transfer') throw Error('نوع الحالة لا يطابق نوع الانتقال');
      caseType = 'aircraft_transfer';
    } else if (transitionType === 'operator_transition') {
      if (rawCaseType && rawCaseType !== 'lessee_change') throw Error('نوع الحالة لا يطابق نوع الانتقال');
      caseType = 'lessee_change';
    } else if (transitionType === 'lessor_lessee_transition') {
      if (rawCaseType && !['lessor_change', 'lessee_change'].includes(rawCaseType)) throw Error('نوع الحالة لا يطابق نوع الانتقال');
      caseType = rawCaseType || 'lessor_change';
    } else {
      if (rawCaseType && rawCaseType !== 'other') throw Error('نوع الحالة لا يطابق نوع الانتقال');
      caseType = 'other';
    }
  } else if (rawCaseType) {
    caseType = rawCaseType;
  }
  // New validation: when editing an existing draft, caseType must match transitionType mapping unless it's a legacy row already handled
  const legacyUnconfirmed = !!oldData && oldData.caseType === 'aircraft_transfer' && !oldData.transitionType;
  const allowedCaseTypes: Record<string, string[]> = {
    lease_redelivery: ['end_of_lease', 'early_termination', 'extension_redelivery'],
    ownership_transfer: ['aircraft_transfer'],
    operator_transition: ['lessee_change'],
    lessor_lessee_transition: ['lessor_change', 'lessee_change'],
    other_contractual_transition: ['other'],
  };
  if (oldData && !legacyUnconfirmed && rawCaseType) {
    if (!(allowedCaseTypes[transitionType] || []).includes(rawCaseType)) throw Error('نوع الحالة لا يطابق نوع الانتقال');
  }
  if (!Object.prototype.hasOwnProperty.call(redeliveryCaseTypes, caseType)) throw Error('نوع حالة إرجاع غير صالح');

  const contractId = text(d.contractId || '', 'عقد الإيجار', 100, false);
  let contract: any = null;
  if (contractId) {
    contract = dep.add('extension_items', (c.items as any[]).find((r: any) => r.id === contractId && r.kind === 'lease_contract'));
    if (contract.state !== 'approved') throw Error('حالة الإرجاع تتطلب عقد إيجار معتمدًا');
    if (contract.data.aircraftId !== plane.id) throw Error('عقد الإيجار لا يخص هذه الطائرة');
  }
  if (leaseBased && !contract) throw Error('هذا النوع من الانتقال يتطلب عقد إيجار معتمدًا');
  if (oldData && String(oldData.contractId || '') !== contractId) throw Error('الطائرة والعقد ثابتتان بعد إنشاء الحالة');

  const contractScope = d.contractScope !== undefined ? normalizeContractScope(d.contractScope) : (Array.isArray(oldData?.contractScope) ? oldData.contractScope : []);
  const parties: CaseParty[] = d.parties !== undefined ? normalizeParties(d.parties) : (Array.isArray(oldData?.parties) ? normalizeParties(oldData.parties) : []);
  const planeData = (plane.data || {}) as Record<string, unknown>;
  const lessor = String(contract?.data?.lessor || text(d.lessor || '', 'المؤجر', 150, false)).trim();
  let lessee = text(d.lessee ?? oldData?.lessee ?? '', 'المستأجر / المشغل', 160, false);
  if (!parties.length) {
    if (lessor) parties.push({role: 'lessor', organization: lessor, representative: '', note: ''});
    if (lessee) parties.push({role: 'lessee', organization: lessee, representative: '', note: ''});
  }
  if (['ownership_transfer', 'operator_transition'].includes(transitionType)) {
    if (!parties.some((p) => p.role === 'owner') && String(planeData.owner || '').trim()) parties.push({role: 'owner', organization: String(planeData.owner).trim(), representative: '', note: ''});
    if (!parties.some((p) => p.role === 'operator') && String(planeData.operator || '').trim()) parties.push({role: 'operator', organization: String(planeData.operator).trim(), representative: '', note: ''});
  }
  const partyOrg = (role: string) => parties.find((p) => p.role === role)?.organization || '';
  if (!lessee && partyOrg('lessee')) lessee = partyOrg('lessee');
  const aircraftSnapshot = oldData?.aircraftSnapshot && typeof oldData.aircraftSnapshot === 'object'
    ? oldData.aircraftSnapshot as RedeliveryCaseData['aircraftSnapshot']
    : aircraftSnapshotOf(planeData);

  if (transitionType === 'ownership_transfer') {
    if (!partyOrg('receiving_owner')) throw Error('نقل الملكية يتطلب جهة المالك المستلم');
    if (!partyOrg('owner') && !String(aircraftSnapshot?.owner || '').trim()) throw Error('نقل الملكية يتطلب المالك الحالي');
  }
  if (transitionType === 'operator_transition') {
    if (!partyOrg('receiving_operator')) throw Error('انتقال المشغّل يتطلب جهة المشغّل المستلم');
    if (!partyOrg('operator') && !String(aircraftSnapshot?.operator || '').trim()) throw Error('انتقال المشغّل يتطلب المشغّل الحالي');
  }
  if (transitionType === 'lessor_lessee_transition' && !lessee && !partyOrg('lessee')) throw Error('تغيير المؤجر/المستأجر يتطلب جهة المستأجر');
  if (transitionType === 'other_contractual_transition' && !contractScope.length) throw Error('الانتقال التعاقدي الآخر يتطلب نطاقًا تعاقديًا موثقًا');

  const contractReference = String(contract?.data?.reference || contract?.code || d.contractReference || contractScope[0]?.reference || '').trim();
  const accrualStart = contract ? day(contract.data.accrualStart, 'بداية التراكم') : '';
  const contractOriginal = contract ? day(contract.data.redeliveryDate, 'تاريخ الإرجاع التعاقدي') : '';
  const effectiveRedeliveryDate = day(d.effectiveRedeliveryDate, 'تاريخ الإرجاع الفعلي المعتمد');
  if (accrualStart && effectiveRedeliveryDate < accrualStart) throw Error('تاريخ الإرجاع قبل بداية التراكم');
  const originalRedeliveryDate = contractOriginal || day(d.originalRedeliveryDate || effectiveRedeliveryDate, 'تاريخ الإرجاع التعاقدي');

  const responsibilities = Array.isArray(d.responsibilities) ? (d.responsibilities as unknown[]).map((row: unknown) => {
    const r = (row && typeof row === 'object' && !Array.isArray(row)) ? row as Record<string, unknown> : {};
    const state = r.state === undefined || r.state === '' ? 'open' : String(r.state);
    if (!['open', 'in_progress', 'done'].includes(state)) throw Error('حالة المسؤولية غير صالحة');
    return {id: text(r.id || '', 'معرف المسؤولية', 60, false) || ('resp-' + crypto.randomUUID().slice(0, 8)), role: text(r.role, 'الدور المسؤول', 80), person: text(r.person, 'الشخص المسؤول', 120), organization: text(r.organization || '', 'جهة المسؤول', 160, false), dueDate: day(r.dueDate, 'تاريخ الاستحقاق', false), state, note: text(r.note || '', 'ملاحظة المسؤولية', 1000, false)};
  }) : [];
  if (responsibilities.length > 60) throw Error('عدد المسؤوليات يتجاوز الحد');
  const milestones = Array.isArray(d.milestones) ? (d.milestones as unknown[]).map((row: unknown) => {
    const r = (row && typeof row === 'object' && !Array.isArray(row)) ? row as Record<string, unknown> : {};
    const targetDate = day(r.targetDate, 'تاريخ المعلم', false);
    const completedDate = day(r.completedDate, 'تاريخ إنجاز المعلم', false);
    if (completedDate && targetDate && completedDate < targetDate) throw Error('تاريخ إنجاز المعلم قبل تاريخه المستهدف');
    return {id: text(r.id || '', 'معرف المعلم', 60, false) || ('ms-' + crypto.randomUUID().slice(0, 8)), code: text(r.code, 'رمز المعلم', 60), label: text(r.label, 'اسم المعلم', 120), targetDate, completedDate, note: text(r.note || '', 'ملاحظة المعلم', 1000, false)};
  }) : [];
  if (milestones.length > 60) throw Error('عدد المعالم يتجاوز الحد');
  const evidenceVersionIds = Array.isArray(d.evidenceVersionIds) ? d.evidenceVersionIds : [];

  let relatedCaseIds = Array.isArray(oldData?.relatedCaseIds) ? oldData.relatedCaseIds.map(String).filter(Boolean) : [];
  let concurrentJustification = oldData?.concurrentJustification ? String(oldData.concurrentJustification) : '';
  if (!oldData) {
    const activeConflicts = (c.items as any[]).filter((r: any) => r.kind === 'redelivery_case' && r.id !== old?.id
      && String(r.data?.aircraftId || '') === plane.id && r.state !== 'rejected' && String(r.data?.stage || '') !== 'closed');
    if (activeConflicts.length) {
      const relatedId = text(d.relatedCaseId || '', 'الحالة النشطة ذات الصلة', 100, false);
      const justification = text(d.concurrentJustification || '', 'مبرر التزامن', 1000, false);
      if (!relatedId || !activeConflicts.some((r: any) => r.id === relatedId) || justification.length < 3) {
        throw Error('توجد حالة انتقال نشطة أخرى لهذه الطائرة؛ اربط الحالة بحالة ذات صلة مع مبرر');
      }
      relatedCaseIds = [relatedId];
      concurrentJustification = justification;
    }
  }

  const base = oldData || {};
  const referencePrefix = contractReference || String(planeData.name || plane.id).trim();
  const data = {
    ...base,
    schemaVersion: 2,
    transitionType,
    aircraftId: plane.id,
    contractId: contract?.id || '',
    contractReference,
    contractEtag: String(contract?.etag || ''),
    contractAccrualStart: accrualStart,
    contractOriginalRedeliveryDate: contractOriginal,
    caseType,
    caseReference: text(d.caseReference || (oldData?.caseReference) || `${referencePrefix} · ${redeliveryCaseTypes[caseType]}`, 'مرجع الحالة', 160),
    lessor,
    lessee,
    originalRedeliveryDate,
    effectiveRedeliveryDate,
    location: text(d.location || '', 'موقع الإرجاع', 160, false),
    caseManager: text(d.caseManager || '', 'مدير الحالة', 160, false),
    aircraftSnapshot,
    parties,
    contractScope,
    relatedCaseIds,
    concurrentJustification,
    responsibilities,
    milestones,
    stage: oldData?.stage || 'case_initiated',
    dimensions: oldData?.dimensions || initialDimensions(),
    package: oldData?.package ?? null,
    lessorAcceptance: oldData?.lessorAcceptance || initialLessor(),
    receivingAcceptance: oldData?.receivingAcceptance || initialLessor(),
    handover: oldData?.handover || initialHandover(),
    financial: oldData?.financial || initialFinancial(),
    custody: oldData?.custody || initialCustody(),
    exceptions: oldData?.exceptions || [],
    inspections: oldData?.inspections || [],
    findings: oldData?.findings || [],
    recordsAudit: oldData?.recordsAudit || [],
    regulatoryTransitionAssessment: oldData?.regulatoryTransitionAssessment ?? null,
    digitalHandover: oldData?.digitalHandover ?? null,
    digitalHandoverHistory: oldData?.digitalHandoverHistory || [],
    packageHistory: oldData?.packageHistory || [],
    contractBasisHistory: oldData?.contractBasisHistory || [],
    notifications: oldData?.notifications || [],
    finalReports: oldData?.finalReports || [],
    costs: oldData?.costs || [],
    followUps: oldData?.followUps || [],
    readinessSnapshots: oldData?.readinessSnapshots || [],
    history: oldData?.history || [],
    closure: oldData?.closure ?? null,
    reopenCount: oldData?.reopenCount ?? 0,
    evidenceVersionIds,
    notes: text(d.notes || '', 'ملاحظات', 2000, false),
  };
  return {checks: dep.checks, data};
}

function validateAssessmentStore(d: Record<string, unknown>) {
  const has = (map: Record<string, string>, key: unknown) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);
  if (d.costs !== undefined) {
    if (!Array.isArray(d.costs) || d.costs.length > 200) throw Error('بنود تكاليف الإرجاع غير صالحة');
    for (const raw of d.costs) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('بند تكلفة الإرجاع غير صالح');
      text(r.id, 'معرف بند التكلفة', 60); text(r.category, 'بند التكلفة', 160);
      const estimated = Number(r.estimated ?? 0), actual = Number(r.actual ?? 0);
      if (!Number.isFinite(estimated) || estimated < 0 || !Number.isFinite(actual) || actual < 0) throw Error('قيمة التكلفة غير صالحة');
      text(r.currency || 'USD', 'العملة', 8); text(r.note || '', 'ملاحظة التكلفة', 2000, false);
    }
  }
  if (d.followUps !== undefined) {
    if (!Array.isArray(d.followUps) || d.followUps.length > 200) throw Error('بنود متابعة الإرجاع غير صالحة');
    for (const raw of d.followUps) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('بند متابعة الإرجاع غير صالح');
      text(r.id, 'معرف بند المتابعة', 60); text(r.title, 'عنوان بند المتابعة', 200);
      text(r.note || '', 'ملاحظة بند المتابعة', 2000, false);
      day(r.dueDate || '', 'تاريخ استحقاق بند المتابعة', false);
      text(r.responsible || '', 'مسؤول بند المتابعة', 160, false);
      if (!has(findingStates, r.state || 'open')) throw Error('حالة بند المتابعة غير صالحة');
    }
  }
  if (d.inspections !== undefined) {
    if (!Array.isArray(d.inspections) || d.inspections.length > 60) throw Error('سجلات الفحص غير صالحة');
    for (const raw of d.inspections) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('سجل الفحص غير صالح');
      text(r.id, 'معرف الفحص', 60); text(r.scope, 'نطاق الفحص', 300); text(r.method || '', 'طريقة الفحص', 200, false);
      if (!has(inspectionStatuses, r.status)) throw Error('حالة الفحص غير صالحة');
      day(r.plannedDate || '', 'تاريخ الفحص المخطط', false); day(r.performedDate || '', 'تاريخ الفحص المنفذ', false);
      if (r.status === 'completed') {
        day(r.performedDate, 'تاريخ الفحص المنفذ');
        if (!Array.isArray(r.evidenceVersionIds) || !r.evidenceVersionIds.length) throw Error('الفحص المكتمل يتطلب شاهدًا منشورًا');
      }
      text(r.inspector || '', 'منفذ الفحص', 160, false); text(r.organization || '', 'جهة الفحص', 160, false);
      text(r.reference || '', 'مرجع الفحص', 200, false); text(r.note || '', 'ملاحظة الفحص', 2000, false);
    }
  }
  if (d.findings !== undefined) {
    if (!Array.isArray(d.findings) || d.findings.length > 200) throw Error('سجلات نتائج الفحص غير صالحة');
    for (const raw of d.findings) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('نتيجة الفحص غير صالحة');
      text(r.id, 'معرف النتيجة', 60); text(r.description, 'وصف النتيجة', 2000);
      if (!has(findingClasses, r.classification)) throw Error('تصنيف النتيجة غير صالح');
      if (!has(findingSeverities, r.severity)) throw Error('خطورة النتيجة غير صالحة');
      if (!has(findingStates, r.state)) throw Error('حالة النتيجة غير صالحة');
      if (r.classification === 'defect') text(r.linkedDefectId, 'بلاغ العطل المرتبط', 100);
      text(r.inspectionId || '', 'الفحص المرتبط', 60, false);
      text(r.linkedDefectId || '', 'بلاغ العطل المرتبط', 100, false);
      text(r.linkedWorkCardId || '', 'بطاقة العمل المرتبطة', 100, false);
      text(r.linkedTaskId || '', 'المهمة المرتبطة', 100, false);
      text(r.correctiveAction || '', 'الإجراء التصحيحي', 2000, false);
      text(r.responsible || '', 'المسؤول', 160, false); day(r.dueDate || '', 'تاريخ استحقاق النتيجة', false);
      text(r.note || '', 'ملاحظة النتيجة', 2000, false);
      text(r.lessorResponse || '', 'رد المؤجر على النتيجة', 2000, false);
      if (r.state === 'verified' || r.state === 'closed') {
        if (!Array.isArray(r.evidenceVersionIds) || !r.evidenceVersionIds.length) throw Error('التحقق من النتيجة أو إغلاقها يتطلب شاهدًا منشورًا');
      }
      if (r.reinspection !== undefined && r.reinspection !== null) {
        const ri = (r.reinspection && typeof r.reinspection === 'object' && !Array.isArray(r.reinspection)) ? r.reinspection as Record<string, unknown> : null;
        if (!ri) throw Error('بيانات إعادة الفحص غير صالحة');
        day(ri.date || '', 'تاريخ إعادة الفحص', false); text(ri.by || '', 'منفذ إعادة الفحص', 160, false); text(ri.result || '', 'نتيجة إعادة الفحص', 200, false); text(ri.note || '', 'ملاحظة إعادة الفحص', 1000, false);
      }
    }
  }
  if (d.recordsAudit !== undefined) {
    if (!Array.isArray(d.recordsAudit) || d.recordsAudit.length > 40) throw Error('سجلات تدقيق السجلات غير صالحة');
    for (const raw of d.recordsAudit) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('سجل تدقيق السجلات غير صالح');
      text(r.id, 'معرف تدقيق السجل', 60);
      if (!has(recordAuditCategories, r.category)) throw Error('فئة السجل غير صالحة');
      if (!has(recordAuditApplicabilities, r.applicability)) throw Error('انطباق تدقيق السجل غير صالح');
      if (!has(recordAuditStates, r.state)) throw Error('حالة تدقيق السجل غير صالحة');
      text(r.requirementSource || '', 'مصدر المتطلب', 200, false); text(r.reference || '', 'مرجع المتطلب', 300, false);
      text(r.note || '', 'ملاحظة التدقيق', 2000, false); text(r.findings || '', 'ملاحظات الفجوة', 2000, false);
      text(r.verifiedBy || '', 'مدقق السجل', 120, false); iso(r.verifiedAt || '', 'وقت التدقيق', false);
      if (r.state === 'complete' && (!Array.isArray(r.evidenceVersionIds) || !r.evidenceVersionIds.length)) throw Error('اكتمال تدقيق السجل يتطلب شاهدًا منشورًا');
      if (r.applicability === 'not_required') {
        if (String(r.note || '').trim().length < 3) throw Error('عدم الحاجة إلى السجل يتطلب مبررًا');
        if (!r.confirmedBy || !r.confirmedAt) throw Error('عدم الحاجة إلى السجل يتطلب تأكيد معتمد');
      }
    }
  }
  if (d.regulatoryTransitionAssessment !== undefined && d.regulatoryTransitionAssessment !== null) {
    const r = (d.regulatoryTransitionAssessment && typeof d.regulatoryTransitionAssessment === 'object' && !Array.isArray(d.regulatoryTransitionAssessment)) ? d.regulatoryTransitionAssessment as Record<string, unknown> : null;
    if (!r) throw Error('تقييم الانتقال التنظيمي غير صالح');
    text(r.fromAuthority, 'سلطة التسجيل الحالية', 160); text(r.fromCountry, 'دولة التسجيل الحالية', 100);
    text(r.toAuthority, 'سلطة التسجيل المستلمة', 160); text(r.toCountry, 'دولة التسجيل المستلمة', 100);
    text(r.summary, 'ملخص المتطلبات التنظيمية', 3000);
    if (!Array.isArray(r.sourceReferences) || !r.sourceReferences.length || r.sourceReferences.length > 20 || r.sourceReferences.some((x) => typeof x !== 'string' || !x.trim() || x.length > 500)) throw Error('المراجع التنظيمية غير صالحة');
    if (!Array.isArray(r.evidenceVersionIds) || !r.evidenceVersionIds.length) throw Error('تقييم الانتقال التنظيمي يتطلب شاهدًا منشورًا');
    text(r.confirmedBy, 'معتمد التقييم التنظيمي', 120); iso(r.confirmedAt, 'وقت اعتماد التقييم التنظيمي');
  }
  if (d.digitalHandover !== undefined && d.digitalHandover !== null) {
    const r = (d.digitalHandover && typeof d.digitalHandover === 'object' && !Array.isArray(d.digitalHandover)) ? d.digitalHandover as Record<string, unknown> : null;
    if (!r) throw Error('بيانات التسليم الرقمي غير صالحة');
    text(r.recipient, 'المستلم الرقمي', 200); text(r.recipientType || '', 'نوع المستلم', 100, false);
    text(r.packageDigest, 'بصمة الحزمة الرقمية', 64); iso(r.deliveredAt, 'وقت التسليم الرقمي'); iso(r.receiptAt || '', 'وقت إيصال الاستلام', false);
    if (!has(digitalVerificationStates, r.verification)) throw Error('حالة التحقق الرقمي غير صالحة');
    text(r.note || '', 'ملاحظة التسليم الرقمي', 2000, false);
    if (r.verification === 'verified' && !r.receiptAt) throw Error('التحقق الرقمي يتطلب وقت إيصال الاستلام');
    if ((r.verification === 'verified' || r.verification === 'failed') && (!Array.isArray(r.evidenceVersionIds) || !r.evidenceVersionIds.length)) throw Error('التسليم الرقمي يتطلب شاهدًا منشورًا');
    if (r.verification === 'failed' && String(r.note || '').trim().length < 3) throw Error('فشل التحقق الرقمي يتطلب سببًا');
  }
  if (d.receivingAcceptance !== undefined && d.receivingAcceptance !== null) {
    const r = (d.receivingAcceptance && typeof d.receivingAcceptance === 'object' && !Array.isArray(d.receivingAcceptance)) ? d.receivingAcceptance as Record<string, unknown> : null;
    if (!r) throw Error('حالة قبول الطرف المستلم غير صالحة');
    if (!has(receivingAcceptanceStates, r.state)) throw Error('حالة قبول الطرف المستلم غير صالحة');
    text(r.party || '', 'الطرف المستلم', 200, false); text(r.decidedBy || '', 'مسجل القرار', 120, false);
    day(r.decidedAt || '', 'تاريخ قرار الطرف المستلم', false); text(r.note || '', 'ملاحظة قرار الطرف المستلم', 2000, false);
    if (r.conditions !== undefined && !Array.isArray(r.conditions)) throw Error('شروط قبول الطرف المستلم غير صالحة');
    for (const raw of (Array.isArray(r.conditions) ? r.conditions : [])) {
      const c = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!c) throw Error('شرط قبول الطرف المستلم غير صالح');
      text(c.id, 'معرف الشرط', 20); text(c.text, 'شرط القبول', 500);
      if (typeof c.resolved !== 'boolean') throw Error('حالة شرط القبول غير صالحة');
      text(c.resolvedAt || '', 'وقت حل الشرط', 60, false); text(c.resolvedBy || '', 'محل الشرط', 120, false);
    }
    if (r.evidenceVersionIds !== undefined && !Array.isArray(r.evidenceVersionIds)) throw Error('شواهد قبول الطرف المستلم غير صالحة');
  }
  if (d.contractBasisHistory !== undefined) {
    if (!Array.isArray(d.contractBasisHistory) || d.contractBasisHistory.length > 200) throw Error('سجل الأساس التعاقدي غير صالح');
    for (const raw of d.contractBasisHistory) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('سجل الأساس التعاقدي غير صالح');
      text(r.capturedBy, 'مسجل الأساس التعاقدي', 120); iso(r.capturedAt, 'وقت الأساس التعاقدي'); text(r.action, 'إجراء الأساس التعاقدي', 60);
      if (r.amendments !== undefined && !Array.isArray(r.amendments)) throw Error('تعديلات الأساس التعاقدي غير صالحة');
      if (r.conditions !== undefined && !Array.isArray(r.conditions)) throw Error('شروط الأساس التعاقدي غير صالحة');
      text(r.contractId || '', 'العقد', 100, false); text(r.contractReference || '', 'مرجع العقد', 200, false); text(r.contractEtag || '', 'بصمة العقد', 80, false);
    }
  }
  if (d.notifications !== undefined) {
    if (!Array.isArray(d.notifications) || d.notifications.length > 200) throw Error('إشعارات الحالة غير صالحة');
    for (const raw of d.notifications) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('إشعار الحالة غير صالح');
      text(r.id, 'معرف الإشعار', 80); text(r.toUserId, 'مستلم الإشعار', 100); text(r.title, 'عنوان الإشعار', 200); text(r.message, 'نص الإشعار', 800); iso(r.createdAt, 'وقت الإشعار');
      text(r.createdBy || '', 'مرسل الإشعار', 120, false);
    }
  }
  const validateManifest = (raw: unknown) => {
    if (!Array.isArray(raw) || raw.length > 500) throw Error('بيان ملفات الحزمة غير صالح');
    for (const entry of raw) {
      const m = (entry && typeof entry === 'object' && !Array.isArray(entry)) ? entry as Record<string, unknown> : null;
      if (!m) throw Error('ملف البيان غير صالح');
      text(m.fileName, 'اسم ملف البيان', 240); text(m.versionId, 'إصدار مستند البيان', 100);
      text(m.documentId || '', 'مستند البيان', 100, false); text(m.revision || '', 'مراجعة ملف البيان', 60, false);
      if (typeof m.sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(m.sha256)) throw Error('بصمة ملف البيان يجب أن تكون SHA-256');
      if (typeof m.size !== 'number' || !Number.isFinite(m.size) || m.size < 0) throw Error('حجم ملف البيان غير صالح');
    }
  };
  if (d.package && typeof d.package === 'object' && (d.package as any).manifest !== undefined) {
    validateManifest((d.package as any).manifest);
    text((d.package as any).manifestDigest || '', 'بصمة بيان الحزمة', 64, false);
  }
  if (d.packageHistory !== undefined) {
    if (!Array.isArray(d.packageHistory) || d.packageHistory.length > 30) throw Error('سجل إصدارات الحزمة غير صالح');
    for (const raw of d.packageHistory) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('إصدار حزمة غير صالح');
      if (!validPackageDigest(r.digest)) throw Error('بصمة إصدار الحزمة يجب أن تكون SHA-256');
      iso(r.generatedAt, 'تاريخ توليد الحزمة'); iso(r.recordedAt || '', 'وقت تسجيل الحزمة', false);
      if (r.manifest !== undefined) validateManifest(r.manifest);
      text(r.manifestDigest || '', 'بصمة بيان الحزمة', 64, false);
    }
  }
  if (d.digitalHandoverHistory !== undefined) {
    if (!Array.isArray(d.digitalHandoverHistory) || d.digitalHandoverHistory.length > 100) throw Error('سجل التسليم الرقمي غير صالح');
    for (const raw of d.digitalHandoverHistory) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('سجل التسليم الرقمي غير صالح');
      text(r.recipient, 'المستلم الرقمي', 200); text(r.packageDigest, 'بصمة الحزمة الرقمية', 64); iso(r.deliveredAt, 'وقت التسليم الرقمي'); iso(r.recordedAt || '', 'وقت تسجيل التسليم الرقمي', false);
      if (!has(digitalVerificationStates, r.verification)) throw Error('حالة التحقق الرقمي غير صالحة');
      if (r.verification === 'verified' && !r.receiptAt) throw Error('التحقق الرقمي يتطلب وقت إيصال الاستلام');
      if ((r.verification === 'verified' || r.verification === 'failed') && (!Array.isArray(r.evidenceVersionIds) || !r.evidenceVersionIds.length)) throw Error('التسليم الرقمي يتطلب شاهدًا منشورًا');
      if (r.verification === 'failed' && String(r.note || '').trim().length < 3) throw Error('فشل التحقق الرقمي يتطلب سببًا');
    }
  }
  if (d.handover && typeof d.handover === 'object') {
    const h = d.handover as Record<string, unknown>;
    if (h.checklist !== undefined) {
      if (!Array.isArray(h.checklist) || h.checklist.length > 50) throw Error('قائمة تحقق التسليم غير صالحة');
      for (const raw of h.checklist) {
        const c = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
        if (!c) throw Error('بند قائمة تحقق التسليم غير صالح');
        text(c.item, 'بند قائمة التحقق', 200);
        if (!has(handoverChecklistStates, c.status)) throw Error('حالة بند قائمة التحقق غير صالحة');
        text(c.note || '', 'ملاحظة بند قائمة التحقق', 1000, false);
        if ((c.status === 'missing' || c.status === 'accepted_exception') && String(c.note || '').trim().length < 3) throw Error('البند المفقود أو المستثنى يتطلب ملاحظة');
      }
    }
    if (h.inventory !== undefined) {
      if (!Array.isArray(h.inventory) || h.inventory.length > 100) throw Error('جرد التسليم غير صالح');
      for (const raw of h.inventory) {
        const c = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
        if (!c) throw Error('بند جرد التسليم غير صالح');
        text(c.item, 'بند الجرد', 200); text(String(c.quantity ?? ''), 'كمية الجرد', 40, false); text(c.note || '', 'ملاحظة الجرد', 1000, false);
      }
    }
    text(h.configuration || '', 'تكوين الطائرة عند التسليم', 1000, false); text(h.condition || '', 'حالة الطائرة عند التسليم', 2000, false); text(h.keysDocuments || '', 'المفاتيح والمستندات المسلمة', 1000, false);
    if (h.time !== undefined && h.time !== '' && (typeof h.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(h.time))) throw Error('وقت التسليم غير صالح');
  }
  if (d.financial && typeof d.financial === 'object') {
    const fin = d.financial as Record<string, unknown>;
    if (fin.currency !== undefined && fin.currency !== '' && (typeof fin.currency !== 'string' || !/^[A-Z]{3}$/.test(fin.currency))) throw Error('عملة التسوية غير صالحة');
    if (fin.amounts !== undefined) {
      const a = (fin.amounts && typeof fin.amounts === 'object' && !Array.isArray(fin.amounts)) ? fin.amounts as Record<string, unknown> : null;
      if (!a) throw Error('مبالغ التسوية غير صالحة');
      for (const k of ['calculated', 'approved', 'disputed', 'settled']) {
        if (a[k] !== null && a[k] !== undefined) amountOrNull(a[k], 'مبلغ التسوية');
      }
    }
    text(fin.linkedSettlementId || '', 'سجل التسوية المرتبط', 100, false);
  }
  if (d.finalReports !== undefined) {
    if (!Array.isArray(d.finalReports) || d.finalReports.length > 20) throw Error('تقارير الانتقال النهائية غير صالحة');
    for (const raw of d.finalReports) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('تقرير الانتقال النهائي غير صالح');
      text(r.id, 'معرف التقرير النهائي', 80); iso(r.generatedAt, 'وقت التقرير النهائي'); text(r.generatedBy, 'منشئ التقرير النهائي', 120);
      if (!['manual', 'closure'].includes(String(r.trigger || ''))) throw Error('مصدر التقرير النهائي غير صالح');
      text(r.note || '', 'ملاحظة التقرير النهائي', 500, false);
      const rep = (r.report && typeof r.report === 'object' && !Array.isArray(r.report)) ? r.report as Record<string, unknown> : null;
      if (!rep) throw Error('محتوى التقرير النهائي غير صالح');
      const identity = (rep.identity && typeof rep.identity === 'object' && !Array.isArray(rep.identity)) ? rep.identity as Record<string, unknown> : null;
      if (!identity) throw Error('هوية التقرير النهائي غير صالحة');
      text(identity.transitionType, 'نوع انتقال التقرير النهائي', 60);
      text(rep.generatedBy || '', 'منشئ التقرير النهائي', 120, false);
    }
  }
  if (d.readinessSnapshots !== undefined) {
    if (!Array.isArray(d.readinessSnapshots) || d.readinessSnapshots.length > 30) throw Error('لقطات الجاهزية غير صالحة');
    for (const raw of d.readinessSnapshots) {
      const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!r) throw Error('لقطة الجاهزية غير صالحة');
      text(r.id, 'معرف لقطة الجاهزية', 60); iso(r.capturedAt, 'وقت لقطة الجاهزية'); text(r.capturedBy, 'ملتقط اللقطة', 120); text(r.reason, 'سبب اللقطة', 500);
      if (!(redeliveryDimensionStates as readonly string[]).includes(String(r.overall || ''))) throw Error('حالة لقطة الجاهزية غير صالحة');
      if (!Array.isArray(r.dimensions) || r.dimensions.length !== redeliveryDimensions.length) throw Error('أبعاد لقطة الجاهزية غير صالحة');
      const seen = new Set<string>();
      for (const row of r.dimensions) {
        const item = (row && typeof row === 'object' && !Array.isArray(row)) ? row as Record<string, unknown> : null;
        if (!item || !(redeliveryDimensions as readonly string[]).includes(String(item.key || '')) || seen.has(String(item.key))) throw Error('أبعاد لقطة الجاهزية غير صالحة');
        seen.add(String(item.key));
        if (!(redeliveryDimensionStates as readonly string[]).includes(String(item.state || ''))) throw Error('حالة بعد لقطة الجاهزية غير صالحة');
        if (item.sourceRefs !== undefined && (!Array.isArray(item.sourceRefs) || item.sourceRefs.length > 50 || item.sourceRefs.some((x) => typeof x !== 'string' || x.length > 200))) throw Error('مراجع مصادر لقطة الجاهزية غير صالحة');
      }
    }
  }
}

export function validateRedeliveryCaseData(raw: unknown): RedeliveryCaseData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات حالة الإرجاع غير صالحة');
  const d = raw as Record<string, unknown>;
  text(d.aircraftId, 'الطائرة', 100);
  const transitionType = String(d.transitionType || '');
  if (transitionType) {
    text(transitionType, 'نوع الانتقال', 60);
    if (!Object.prototype.hasOwnProperty.call(transitionTypes, transitionType)) throw Error('نوع انتقال غير صالح');
  }
  const resolvedTransitionType = transitionType || transitionTypeOf(d);
  if (leaseBasedTransitionTypes.includes(resolvedTransitionType)) text(d.contractId, 'عقد الإيجار', 100);
  else if (d.contractId) text(d.contractId, 'عقد الإيجار', 100);
  if (!Object.prototype.hasOwnProperty.call(redeliveryCaseTypes, String(d.caseType || ''))) throw Error('نوع حالة إرجاع غير صالح');
  if (stageIndex(String(d.stage || '')) < 0) throw Error('مرحلة حالة إرجاع غير صالحة');
  day(d.effectiveRedeliveryDate, 'تاريخ الإرجاع الفعلي المعتمد');
  day(d.originalRedeliveryDate, 'تاريخ الإرجاع التعاقدي');
  const dims = d.dimensions;
  if (!dims || typeof dims !== 'object' || Array.isArray(dims)) throw Error('أبعاد الجاهزية غير صالحة');
  for (const key of redeliveryDimensions) {
    const state = (dims as Record<string, any>)[key]?.state;
    if (!(redeliveryDimensionStates as readonly string[]).includes(String(state))) throw Error('بعد جاهزية غير صالح: ' + key);
  }
  const fin = d.financial as Record<string, unknown> | undefined;
  if (!fin || typeof fin !== 'object') throw Error('بيانات التسوية المالية غير صالحة');
  if (!['pending', 'reconciled', 'settled', 'disputed'].includes(String(fin.state))) throw Error('حالة التسوية المالية غير صالحة');
  amountOrNull(fin.outstanding, 'المبلغ المعلق');
  const lessor = d.lessorAcceptance as Record<string, unknown> | undefined;
  if (!lessor || !['not_submitted', 'under_review', 'accepted', 'conditionally_accepted', 'rejected'].includes(String(lessor.state))) throw Error('حالة قبول المؤجر غير صالحة');
  const receiving = d.receivingAcceptance as Record<string, unknown> | undefined;
  if (receiving !== undefined && receiving !== null && !Object.prototype.hasOwnProperty.call(receivingAcceptanceStates, String(receiving.state || ''))) throw Error('حالة قبول الطرف المستلم غير صالحة');
  const handover = d.handover as Record<string, unknown> | undefined;
  if (!handover || !['pending', 'completed'].includes(String(handover.state))) throw Error('حالة التسليم الفعلي غير صالحة');
  const custody = d.custody as Record<string, unknown> | undefined;
  if (!custody || !['with_lessee', 'transfer_pending', 'transferred'].includes(String(custody.state))) throw Error('حالة الحيازة غير صالحة');
  if (!Array.isArray(d.exceptions)) throw Error('قائمة الاستثناءات غير صالحة');
  if (!Array.isArray(d.history)) throw Error('سجل الحالة غير صالح');
  if (d.parties !== undefined) normalizeParties(d.parties);
  if (d.contractScope !== undefined) normalizeContractScope(d.contractScope);
  if (d.relatedCaseIds !== undefined && (!Array.isArray(d.relatedCaseIds) || d.relatedCaseIds.some((id) => typeof id !== 'string'))) throw Error('الحالات ذات الصلة غير صالحة');
  if (d.concurrentJustification !== undefined) text(String(d.concurrentJustification ?? ''), 'مبرر التزامن', 1000, false);
  validateAssessmentStore(d);
  if (d.closure !== null && d.closure !== undefined) {
    const cl = d.closure as Record<string, unknown>;
    iso(cl.closedAt, 'الإغلاق'); text(cl.closedBy, 'مغلق الحالة', 120, false);
  }
  return d as unknown as RedeliveryCaseData;
}

// Explainable readiness: FAIL/BLOCKED dominate, then pending/under-review, then warnings.
export function redeliveryReadiness(data: Record<string, any>) {
  const dims = redeliveryDimensions.map((key) => ({key, state: String(data?.dimensions?.[key]?.state || 'PENDING') as RedeliveryDimensionState}));
  const blocking = dims.filter((x) => x.state === 'FAIL' || x.state === 'BLOCKED').map((x) => x.key);
  const pending = dims.filter((x) => x.state === 'PENDING' || x.state === 'UNDER_REVIEW').map((x) => x.key);
  const warnings = dims.filter((x) => x.state === 'WARNING').map((x) => x.key);
  const overall: RedeliveryDimensionState = blocking.length ? 'FAIL' : pending.length ? 'PENDING' : warnings.length ? 'WARNING' : 'PASS';
  const reasons = [
    ...blocking.map((k) => `${k}: failed or blocked`),
    ...pending.map((k) => `${k}: pending or under review`),
    ...warnings.map((k) => `${k}: warning`),
  ];
  return {overall, dimensions: dims, blocking, pending, warnings, reasons};
}

function openExceptions(data: RedeliveryCaseData) {
  return (data.exceptions || []).filter((e: any) => e && e.state === 'open').length;
}
function unresolvedConditions(data: RedeliveryCaseData) {
  const la = activeAcceptance(data);
  if (la.state !== 'conditionally_accepted') return 0;
  return (la.conditions || []).filter((c: any) => !c.resolved).length;
}

type LiveDimension = {key?: string; state?: string};
type LiveReadiness = {overall?: string; dimensions?: LiveDimension[]};
const validPackageDigest = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

export function normalizePackageManifest(rawManifest: unknown): {fileName: string; versionId: string; documentId: string; revision: string; size: number; sha256: string}[] {
  if (!Array.isArray(rawManifest) || rawManifest.length > 500) throw Error('بيان ملفات الحزمة غير صالح');
  return rawManifest.map((raw) => {
    const m = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
    if (!m) throw Error('ملف البيان غير صالح');
    const sha = String(m.sha256 || '');
    if (!/^[0-9a-f]{64}$/i.test(sha)) throw Error('بصمة ملف البيان يجب أن تكون SHA-256');
    const size = Number(m.size);
    if (!Number.isFinite(size) || size < 0) throw Error('حجم ملف البيان غير صالح');
    return {
      fileName: text(m.fileName, 'اسم ملف البيان', 240),
      versionId: text(m.versionId, 'إصدار مستند البيان', 100),
      documentId: text(m.documentId || '', 'مستند البيان', 100, false),
      revision: text(m.revision || '', 'مراجعة ملف البيان', 60, false),
      size,
      sha256: sha.toLowerCase(),
    };
  });
}

// A live FAIL or BLOCKED can never be hidden by a recorded PASS. Package registration,
// physical handover and closure require the live overlay to be PASS as well.
function liveGate(live?: LiveReadiness | null): string | null {
  if (!live) return null;
  const dims = Array.isArray(live.dimensions) ? live.dimensions : [];
  const blocked = dims.filter((d) => d && (d.state === 'FAIL' || d.state === 'BLOCKED')).map((d) => String(d.key || 'dimension'));
  if (blocked.length) return 'الجاهزية الحية تمنع الإجراء: ' + blocked.join('، ');
  if (live.overall !== 'PASS') return 'الجاهزية الحية ليست PASS: ' + String(live.overall || 'PENDING');
  return null;
}
function readinessGate(data: RedeliveryCaseData, live: LiveReadiness | null | undefined, prefix = 'الجاهزية ليست PASS: '): string | null {
  const recorded = redeliveryReadiness(data);
  if (recorded.overall !== 'PASS') return prefix + recorded.overall;
  return liveGate(live);
}

// Conditional closure requirements by transition type. Lease-based and other contractual
// transitions keep the financial settlement gate; ownership and operator transitions may
// close without a financial settlement only when the dimension is explicitly resolved
// (for example an approver-confirmed N/A) and the overall readiness gate passes.
export function closureRequirements(data: Record<string, any>) {
  const type = transitionTypeOf(data);
  const leaseBased = leaseBasedTransitionTypes.includes(type) || !!data.contractId || !type;
  return {
    transitionType: type || 'legacy_unconfirmed', leaseBased,
    financialRequired: leaseBased || type === 'other_contractual_transition',
    acceptanceParty: leaseBased ? 'lessor' : 'receiving_party',
    handoverRequired: true, custodyRequired: true, digitalPackageRequired: true,
  };
}

export function advanceBlocker(data: RedeliveryCaseData, nextStage: string, live?: LiveReadiness | null): string | null {
  if (stageIndex(nextStage) < 0) return 'مرحلة غير صالحة';
  if (stageIndex(nextStage) !== stageIndex(data.stage) + 1) return 'الانتقال يتطلب المرحلة التالية فقط';
  if (data.stage === 'closed') return 'الحالة مغلقة';
  const la = activeAcceptance(data);
  const counterparty = isLeaseCase(data) ? 'المؤجر' : 'الطرف المستلم';
  if (nextStage === 'internal_readiness_review' && openExceptions(data) > 0) return 'توجد استثناءات مفتوحة';
  if (nextStage === 'package_preparation') {
    const readinessError = readinessGate(data, live, 'الجاهزية الداخلية ليست PASS: ');
    if (readinessError) return readinessError;
  }
  if (nextStage === 'package_submitted' && !validPackageDigest(data.package?.digest)) return 'يلزم تسجيل بصمة الحزمة المولدة أولًا';
  if (nextStage === 'lessor_decision' && !['accepted', 'conditionally_accepted', 'rejected'].includes(String(la.state))) return `يلزم تسجيل قرار ${counterparty} أولًا`;
  if (nextStage === 'outstanding_items_resolution' && !['accepted', 'conditionally_accepted', 'rejected'].includes(String(la.state))) return `يلزم قرار ${counterparty} قبل معالجة البنود المعلقة`;
  if (nextStage === 'handover_preparation') {
    if (la.state === 'rejected') return `${counterparty} رفض الحزمة؛ عالج البنود وأعد التقديم`;
    if (la.state === 'conditionally_accepted' && unresolvedConditions(data) > 0) return 'شروط القبول المشروط غير محلولة';
    if (la.state !== 'accepted' && la.state !== 'conditionally_accepted') return `قبول ${counterparty} غير مسجل`;
    if (openExceptions(data) > 0) return 'توجد استثناءات مفتوحة';
  }
  if (nextStage === 'physical_handover' && data.handover?.state !== 'completed') return 'التسليم الفعلي غير مسجل';
  if (nextStage === 'final_documentation_settlement') {
    if (data.handover?.state !== 'completed') return 'التسليم الفعلي غير مكتمل';
    const req = closureRequirements(data);
    if (req.financialRequired && data.financial?.state === 'pending') return 'التسوية المالية غير مسجلة';
  }
  if (nextStage === 'closed') {
    const readinessError = readinessGate(data, live);
    if (readinessError) return readinessError;
    if (!(la.state === 'accepted' || (la.state === 'conditionally_accepted' && unresolvedConditions(data) === 0))) return `قبول ${counterparty} النهائي غير مسجل`;
    if (openExceptions(data) > 0) return 'توجد استثناءات مفتوحة';
    if (data.handover?.state !== 'completed') return 'التسليم الفعلي غير مكتمل';
    if (data.custody?.state !== 'transferred') return 'نقل الحيازة غير مسجل';
    const req = closureRequirements(data);
    if (req.financialRequired && !(data.financial?.state === 'settled' && Number(data.financial?.outstanding ?? -1) === 0)) return 'التسوية المالية النهائية غير مسددة';
    if (!data.package?.digest) return 'لا حزمة إرجاع مسجلة';
  }
  return null;
}

type ActionCtx = {actor?: string; role?: string; at?: string; evidence?: any[]; live?: LiveReadiness | null; contractBasis?: any; manifestDigest?: string};

export function applyRedeliveryCaseAction(oldData: RedeliveryCaseData, body: Record<string, unknown>, ctx: ActionCtx = {}): RedeliveryCaseData {
  const data: RedeliveryCaseData = validateRedeliveryCaseData(structuredClone(oldData));
  const action = String(body?.action || '');
  const actor = String(ctx.actor || '').trim() || 'system';
  const at = ctx.at || new Date().toISOString();
  const evidence = Array.isArray(ctx.evidence) ? ctx.evidence : [];
  const evIds = evidence.map((e: any) => String(e.versionId));
  const push = (entryAction: string, fromStage: string, toStage: string, note = '', details?: Record<string, unknown>) => {
    data.history = [...(data.history || []), {at, by: actor, action: entryAction, fromStage, toStage, note, ...(details ? {details} : {})}];
  };
  const captureBasis = (actionName: string, overrides: Record<string, unknown> = {}) => {
    if (!ctx.contractBasis) return;
    data.contractBasisHistory = [...(Array.isArray(data.contractBasisHistory) ? data.contractBasisHistory : []), {id: 'basis-' + crypto.randomUUID().slice(0, 8), capturedAt: at, capturedBy: actor, action: actionName, ...ctx.contractBasis, ...overrides}].slice(-200);
  };

  if (action === 'advance') {
    const next = redeliveryStages[stageIndex(data.stage) + 1];
    if (!next && data.stage !== 'closed') throw Error('مرحلة غير صالحة');
    if (data.stage === 'closed') throw Error('الحالة مغلقة؛ استخدم إعادة الفتح المصرح بها');
    const blocker = advanceBlocker(data, next, ctx.live);
    if (blocker) throw Error(blocker);
    const from = data.stage;
    data.stage = next;
    if (next === 'lessor_review') {
      if (isLeaseCase(data) && data.lessorAcceptance.state === 'not_submitted') data.lessorAcceptance = {...data.lessorAcceptance, state: 'under_review'};
      if (!isLeaseCase(data) && data.receivingAcceptance?.state === 'not_submitted') data.receivingAcceptance = {...data.receivingAcceptance, state: 'under_review'};
    }
    if (next === 'closed') {
      data.closure = {closedAt: at, closedBy: actor, note: ''};
      const reportNote = String(body.note || '').trim().slice(0, 500);
      const report = buildTransitionReport(data, ctx.live, {generatedAt: at, generatedBy: actor, trigger: 'closure'});
      data.finalReports = [...(Array.isArray(data.finalReports) ? data.finalReports : []), {id: 'rpt-' + crypto.randomUUID().slice(0, 8), generatedAt: at, generatedBy: actor, trigger: 'closure', note: reportNote, report}].slice(-20);
    }
    push('advance', from, next, String(body.note || '').trim().slice(0, 2000));
    return data;
  }

  if (action === 'return_for_correction') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة؛ استخدم إعادة الفتح المصرح بها');
    const target = String(body.targetStage || '');
    if (stageIndex(target) < 0) throw Error('مرحلة التصحيح غير صالحة');
    if (stageIndex(target) >= stageIndex(data.stage)) throw Error('الإعادة للتصحيح تتجه إلى مرحلة سابقة فقط');
    const note = text(body.note, 'سبب الإعادة للتصحيح', 2000);
    const from = data.stage;
    data.stage = target as RedeliveryStage;
    if (stageIndex(target) < stageIndex('package_submitted')) {
      data.package = null;
      data.lessorAcceptance = initialLessor();
      data.receivingAcceptance = initialLessor();
      data.handover = initialHandover();
      data.financial = initialFinancial();
    } else {
      if (['accepted', 'conditionally_accepted', 'rejected'].includes(String(data.lessorAcceptance.state))) data.lessorAcceptance = {...data.lessorAcceptance, state: 'under_review', decidedAt: '', decidedBy: '', note: ''};
      if (['accepted', 'conditionally_accepted', 'rejected', 'further_info_required'].includes(String(data.receivingAcceptance?.state))) data.receivingAcceptance = {...data.receivingAcceptance, state: 'under_review', decidedAt: '', decidedBy: '', note: ''};
    }
    push('return_for_correction', from, target, note);
    return data;
  }

  if (action === 'reopen') {
    if (data.stage !== 'closed') throw Error('إعادة الفتح متاحة للحالة المغلقة فقط');
    if (!isApprover(ctx.role)) throw Error('إعادة فتح الحالة تتطلب صلاحية معتمد');
    const note = text(body.note, 'سبب إعادة الفتح', 2000);
    const previousClosure = data.closure;
    data.stage = 'final_documentation_settlement';
    data.closure = null;
    data.reopenCount = Number(data.reopenCount || 0) + 1;
    push('reopen', 'closed', 'final_documentation_settlement', note, {previousClosure});
    return data;
  }

  if (action === 'dimension') {
    const key = String(body.key || '');
    if (!(redeliveryDimensions as readonly string[]).includes(key)) throw Error('بعد جاهزية غير معروف');
    const state = String(body.state || '');
    if (!(redeliveryDimensionStates as readonly string[]).includes(state)) throw Error('حالة بعد جاهزية غير صالحة');
    const note = text(body.note || '', 'ملاحظة البعد', 2000, false);
    if (state === 'WAIVED' && !isApprover(ctx.role)) throw Error('الإعفاء يتطلب صلاحية معتمد');
    if (state === 'NOT_APPLICABLE' && !isApprover(ctx.role)) throw Error('عدم الانطباق يتطلب تأكيد معتمد');
    if (state === 'WAIVED' && note.length < 3) throw Error('الإعفاء يتطلب سببًا موثقًا');
    if (state === 'NOT_APPLICABLE' && note.length < 3) throw Error('عدم الانطباق يتطلب مبررًا');
    if ((state === 'PASS' || state === 'WAIVED') && evidence.length < 1) throw Error('هذه الحالة تتطلب شاهدًا منشورًا');
    const previous = data.dimensions[key];
    data.dimensions = {...data.dimensions, [key]: {
      state, note, updatedAt: at, updatedBy: actor, evidenceVersionIds: evIds, evidenceSnapshot: evidence,
      ...((state === 'WAIVED' || state === 'NOT_APPLICABLE') ? {confirmedBy: actor, confirmedAt: at} : {}),
    }};
    push('dimension', data.stage, data.stage, note, {key, state, previous: previous ? {state: previous.state, note: previous.note, updatedAt: previous.updatedAt, updatedBy: previous.updatedBy, evidenceVersionIds: previous.evidenceVersionIds || [], evidenceSnapshot: previous.evidenceSnapshot || []} : null});
    return data;
  }

  if (action === 'package') {
    if (stageIndex(data.stage) < stageIndex('package_preparation') || data.stage === 'closed') throw Error('تسجيل الحزمة متاح في مرحلة تحضير الحزمة وما بعدها');
    const readinessError = readinessGate(data, ctx.live);
    if (readinessError) throw Error(readinessError);
    const digest = text(body.digest, 'بصمة الحزمة', 64);
    if (!validPackageDigest(digest)) throw Error('بصمة الحزمة يجب أن تكون SHA-256');
    const generatedAt = iso(body.generatedAt, 'تاريخ توليد الحزمة');
    let manifest: {fileName: string; versionId: string; documentId: string; revision: string; size: number; sha256: string}[] | undefined;
    if (body.manifest !== undefined) {
      manifest = normalizePackageManifest(body.manifest);
    }
    let manifestDigest = '';
    if (manifest && manifest.length) {
      manifestDigest = String(ctx.manifestDigest || '');
      if (!validPackageDigest(manifestDigest)) throw Error('تعذر احتساب بصمة بيان الحزمة');
    }
    data.package = {digest, generatedAt, signed: body.signed === true, ...(manifest ? {manifest, manifestDigest} : {})};
    data.packageHistory = [...(Array.isArray(data.packageHistory) ? data.packageHistory : []), {digest, generatedAt, signed: body.signed === true, ...(manifest ? {manifest, manifestDigest} : {}), recordedAt: at, recordedBy: actor}].slice(-30);
    captureBasis('package');
    push('package', data.stage, data.stage, '', {digest, signed: body.signed === true, ...(manifest ? {manifestDigest, files: manifest.length} : {})});
    return data;
  }

  if (action === 'lessor') {
    if (stageIndex(data.stage) < stageIndex('lessor_review') || data.stage === 'closed') throw Error('قرار المؤجر متاح في مراجعة المؤجر وما بعدها');
    const state = String(body.state || '');
    if (!['accepted', 'conditionally_accepted', 'rejected'].includes(state)) throw Error('قرار المؤجر غير صالح');
    const decidedAt = day(body.decidedAt, 'تاريخ قرار المؤجر');
    const note = text(body.note || '', 'ملاحظة قرار المؤجر', 2000, state === 'rejected' ? true : false);
    if (evidence.length < 1) throw Error('قرار المؤجر يتطلب شاهدًا منشورًا');
    let conditions: any[] = [];
    if (state === 'conditionally_accepted') {
      if (!Array.isArray(body.conditions)) throw Error('القبول المشروط يتطلب بنودًا');
      conditions = (body.conditions as unknown[]).map((c: unknown, i: number) => ({id: 'c' + (i + 1), text: text(c, 'شرط القبول', 500), resolved: false, resolvedAt: '', resolvedBy: ''}));
      if (!conditions.length) throw Error('القبول المشروط يتطلب بندًا واحدًا على الأقل');
    }
    data.lessorAcceptance = {state, decidedAt, decidedBy: actor, note, conditions, evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    captureBasis('lessor_decision');
    push('lessor_decision', data.stage, data.stage, note, {state, conditions: conditions.map((c) => c.text)});
    return data;
  }

  if (action === 'receiving_acceptance') {
    if (stageIndex(data.stage) < stageIndex('lessor_review') || data.stage === 'closed') throw Error('قبول الطرف المستلم متاح في مرحلة المراجعة وما بعدها');
    if (isLeaseCase(data)) throw Error('قبول المؤجر يُسجل عبر إجراء قرار المؤجر');
    const state = String(body.state || '');
    if (!['accepted', 'conditionally_accepted', 'rejected', 'further_info_required'].includes(state)) throw Error('قرار الطرف المستلم غير صالح');
    const decidedAt = day(body.decidedAt, 'تاريخ قرار الطرف المستلم');
    const note = text(body.note || '', 'ملاحظة قرار الطرف المستلم', 2000, state === 'rejected' || state === 'further_info_required');
    if (state === 'rejected' && note.length < 3) throw Error('رفض الطرف المستلم يتطلب سببًا');
    if (state === 'further_info_required' && note.length < 3) throw Error('طلب معلومات إضافية يتطلب بيان المطلوب');
    if (evidence.length < 1) throw Error('قرار الطرف المستلم يتطلب شاهدًا منشورًا');
    const party = text(body.party || data.parties?.find((p: any) => ['receiving_owner', 'receiving_operator', 'receiving_party'].includes(String(p.role)))?.organization || '', 'الطرف المستلم', 200);
    let conditions: any[] = [];
    if (state === 'conditionally_accepted') {
      if (!Array.isArray(body.conditions)) throw Error('القبول المشروط يتطلب بنودًا');
      conditions = (body.conditions as unknown[]).map((c: unknown, i: number) => ({id: 'c' + (i + 1), text: text(c, 'شرط القبول', 500), resolved: false, resolvedAt: '', resolvedBy: ''}));
      if (!conditions.length) throw Error('القبول المشروط يتطلب بندًا واحدًا على الأقل');
    }
    data.receivingAcceptance = {state, party, decidedAt, decidedBy: actor, note, conditions, evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    captureBasis('receiving_acceptance');
    push('receiving_acceptance', data.stage, data.stage, note, {state, party, conditions: conditions.map((c) => c.text)});
    return data;
  }

  if (action === 'condition_resolve') {
    const id = text(body.id, 'معرف الشرط', 20);
    const field = activeAcceptanceField(data);
    const la = (data as any)[field];
    if (!la || la.state !== 'conditionally_accepted') throw Error('لا يوجد قبول مشروط مسجل');
    const idx = (la.conditions || []).findIndex((c: any) => c.id === id);
    if (idx < 0) throw Error('الشرط غير موجود');
    if (evidence.length < 1) throw Error('إغلاق الشرط يتطلب شاهدًا منشورًا');
    const conditions = la.conditions.map((c: any, i: number) => i === idx ? {...c, resolved: true, resolvedAt: at, resolvedBy: actor} : c);
    (data as any)[field] = {...la, conditions, evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    push('condition_resolve', data.stage, data.stage, '', {id});
    return data;
  }

  if (action === 'handover') {
    if (stageIndex(data.stage) < stageIndex('handover_preparation') || data.stage === 'closed') throw Error('التسليم الفعلي متاح في مرحلة تحضير التسليم وما بعدها');
    const readinessError = readinessGate(data, ctx.live);
    if (readinessError) throw Error(readinessError);
    const date = day(body.date, 'تاريخ التسليم الفعلي');
    const location = text(body.location, 'موقع التسليم', 160);
    const hours = nonNegative(body.hours, 'ساعات الطائرة عند التسليم');
    const cycles = nonNegative(body.cycles, 'دورات الطائرة عند التسليم');
    const lessorRep = text(body.lessorRep, 'ممثل المؤجر', 160);
    const lesseeRep = text(body.lesseeRep, 'ممثل المستأجر', 160);
    if (evidence.length < 1) throw Error('التسليم الفعلي يتطلب شاهدًا منشورًا');
    const time = text(body.time || '', 'وقت التسليم', 5, false);
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('وقت التسليم غير صالح');
    const checklist = Array.isArray(body.checklist) ? (body.checklist as unknown[]).map((raw) => {
      const c = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!c) throw Error('بند قائمة تحقق التسليم غير صالح');
      const status = String(c.status || '');
      if (!Object.prototype.hasOwnProperty.call(handoverChecklistStates, status)) throw Error('حالة بند قائمة التحقق غير صالحة');
      const note = text(c.note || '', 'ملاحظة بند قائمة التحقق', 1000, false);
      if ((status === 'missing' || status === 'accepted_exception') && note.length < 3) throw Error('البند المفقود أو المستثنى يتطلب ملاحظة');
      return {item: text(c.item, 'بند قائمة التحقق', 200), status, note};
    }) : undefined;
    if (checklist && checklist.length > 50) throw Error('قائمة تحقق التسليم غير صالحة');
    const inventory = Array.isArray(body.inventory) ? (body.inventory as unknown[]).map((raw) => {
      const c = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : null;
      if (!c) throw Error('بند جرد التسليم غير صالح');
      return {item: text(c.item, 'بند الجرد', 200), quantity: text(String(c.quantity ?? ''), 'كمية الجرد', 40, false), note: text(c.note || '', 'ملاحظة الجرد', 1000, false)};
    }) : undefined;
    if (inventory && inventory.length > 100) throw Error('جرد التسليم غير صالح');
    data.handover = {state: 'completed', date, location, time, hours, cycles, fuel: text(body.fuel || '', 'حالة الوقود', 120, false), configuration: text(body.configuration || '', 'تكوين الطائرة عند التسليم', 1000, false), condition: text(body.condition || '', 'حالة الطائرة عند التسليم', 2000, false), keysDocuments: text(body.keysDocuments || '', 'المفاتيح والمستندات المسلمة', 1000, false), ...(checklist ? {checklist} : {}), ...(inventory ? {inventory} : {}), lessorRep, lesseeRep, note: text(body.note || '', 'ملاحظة التسليم', 2000, false), evidenceVersionIds: evIds, evidenceSnapshot: evidence, completedAt: at, completedBy: actor};
    captureBasis('physical_handover');
    push('physical_handover', data.stage, data.stage, '', {date, time, location, hours, cycles, ...(checklist ? {checklistItems: checklist.length} : {})});
    return data;
  }

  if (action === 'financial') {
    if (stageIndex(data.stage) < stageIndex('financial_reconciliation') || data.stage === 'closed') throw Error('التسوية المالية متاحة في مرحلة التسوية المالية وما بعدها');
    const state = String(body.state || '');
    if (!['reconciled', 'settled', 'disputed'].includes(state)) throw Error('حالة التسوية المالية غير صالحة');
    const outstanding = amountOrNull(body.outstanding, 'المبلغ المعلق');
    if (outstanding === null) throw Error('المبلغ المعلق مطلوب؛ المعلومة الناقصة لا تُعامل صفرًا');
    if (state === 'settled' && outstanding !== 0) throw Error('التسوية النهائية تتطلب مبلغًا معلقًا صفرًا');
    if (evidence.length < 1) throw Error('التسوية المالية تتطلب شاهدًا منشورًا');
    const currency = text(body.currency || '', 'عملة التسوية', 3, false).toUpperCase();
    if (currency && !/^[A-Z]{3}$/.test(currency)) throw Error('عملة التسوية غير صالحة');
    const amountKeys = ['calculatedAmount', 'approvedAmount', 'disputedAmount', 'settledAmount'];
    const hasAmounts = amountKeys.some((k) => body[k] !== undefined && body[k] !== null && body[k] !== '');
    if (hasAmounts && !currency) throw Error('مبالغ التسوية تتطلب عملة');
    if (body.currency && !/^[A-Z]{3}$/.test(String(body.currency || '').trim().toUpperCase())) throw Error('عملة التسوية غير صالحة');
    const amounts = hasAmounts ? {
      calculated: amountOrNull(body.calculatedAmount, 'المبلغ المحتسب'), approved: amountOrNull(body.approvedAmount, 'المبلغ المعتمد'),
      disputed: amountOrNull(body.disputedAmount, 'المبلغ المتنازع عليه'), settled: amountOrNull(body.settledAmount, 'المبلغ المسدد'),
    } : null;
    if (amounts && amounts.disputed !== null && amounts.disputed > 0 && state === 'settled') throw Error('لا يمكن تسوية مبلغ متنازع عليه دون حل النزاع');
    const linkedSettlementId = text(body.linkedSettlementId || '', 'سجل التسوية المرتبط', 100, false);
    data.financial = {state, outstanding, note: text(body.note || '', 'ملاحظة التسوية المالية', 2000, false), ...(currency ? {currency} : {}), ...(amounts ? {amounts} : {}), ...(linkedSettlementId ? {linkedSettlementId} : {}), evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    captureBasis('financial');
    push('financial', data.stage, data.stage, '', {state, outstanding, ...(amounts ? {currency, amounts} : {}), ...(linkedSettlementId ? {linkedSettlementId} : {})});
    return data;
  }

  if (action === 'custody') {
    const state = String(body.state || '');
    if (!['transfer_pending', 'transferred'].includes(state)) throw Error('حالة الحيازة غير صالحة');
    const transferredAt = state === 'transferred' ? day(body.transferredAt, 'تاريخ نقل الحيازة') : day(body.transferredAt || '', 'تاريخ نقل الحيازة', false);
    if (state === 'transferred' && evidence.length < 1) throw Error('نقل الحيازة يتطلب شاهدًا منشورًا');
    const physicalPossession = text(body.physicalPossession || '', 'الحيازة الفعلية', 160, false);
    const operationalResponsibility = text(body.operationalResponsibility || '', 'المسؤولية التشغيلية', 160, false);
    const riskResponsibility = text(body.riskResponsibility || '', 'مسؤولية المخاطر', 160, false);
    const insuranceResponsibility = text(body.insuranceResponsibility || '', 'مسؤولية التأمين', 160, false);
    const effectiveAt = iso(body.effectiveAt || '', 'وقت سريان الحيازة', false);
    data.custody = {state, transferredAt, location: text(body.location || '', 'موقع التسليم', 160, false), note: text(body.note || '', 'ملاحظة الحيازة', 2000, false), ...(physicalPossession ? {physicalPossession} : {}), ...(operationalResponsibility ? {operationalResponsibility} : {}), ...(riskResponsibility ? {riskResponsibility} : {}), ...(insuranceResponsibility ? {insuranceResponsibility} : {}), ...(effectiveAt ? {effectiveAt} : {}), evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    captureBasis('custody');
    push('custody', data.stage, data.stage, '', {state, ...(effectiveAt ? {effectiveAt} : {})});
    return data;
  }

  if (action === 'exception_add') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const id = 'ex-' + crypto.randomUUID().slice(0, 8);
    const item = {
      id, ref: text(body.ref, 'المرجع التعاقدي أو الفني', 200), description: text(body.description, 'وصف الاستثناء', 1000), reason: text(body.reason, 'السبب', 1000),
      responsible: text(body.responsible || '', 'المسؤول', 160, false), dueDate: day(body.dueDate || '', 'تاريخ الاستحقاق', false),
      state: 'open', decisionNote: '', decidedBy: '', decidedAt: '', evidenceVersionIds: [] as string[],
    };
    data.exceptions = [...(data.exceptions || []), item];
    push('exception_add', data.stage, data.stage, item.description, {id, ref: item.ref});
    return data;
  }

  if (action === 'exception_decide') {
    const id = text(body.id, 'معرف الاستثناء', 40);
    const decision = String(body.decision || '');
    if (!['approved', 'rejected', 'closed'].includes(decision)) throw Error('قرار الاستثناء غير صالح');
    const idx = (data.exceptions || []).findIndex((e: any) => e.id === id);
    if (idx < 0) throw Error('الاستثناء غير موجود');
    const note = text(body.note, 'ملاحظة القرار', 1000, decision !== 'closed');
    if (decision === 'approved' && !isApprover(ctx.role)) throw Error('اعتماد الاستثناء يتطلب صلاحية معتمد');
    if (evidence.length < 1) throw Error('قرار الاستثناء يتطلب شاهدًا منشورًا');
    const exceptions = data.exceptions.map((e: any, i: number) => i === idx ? {...e, state: decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'closed', decisionNote: note, decidedBy: actor, decidedAt: at, evidenceVersionIds: evIds} : e);
    data.exceptions = exceptions;
    push('exception_decide', data.stage, data.stage, note, {id, decision});
    return data;
  }

  if (action === 'inspection_save') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.inspections) ? data.inspections : [];
    const id = String(body.id || '').trim();
    const existing = id ? list.find((x: any) => x.id === id) : null;
    if (id && !existing) throw Error('سجل الفحص غير موجود');
    if (!existing && list.length >= 60) throw Error('بلغ عدد سجلات الفحص الحد');
    const status = String(body.status || existing?.status || 'planned');
    if (!Object.prototype.hasOwnProperty.call(inspectionStatuses, status)) throw Error('حالة الفحص غير صالحة');
    const scope = text(body.scope ?? existing?.scope, 'نطاق الفحص', 300);
    const method = text(body.method ?? existing?.method ?? '', 'طريقة الفحص', 200, false);
    const plannedDate = day(body.plannedDate ?? existing?.plannedDate ?? '', 'تاريخ الفحص المخطط', false);
    const performedDate = day(body.performedDate ?? existing?.performedDate ?? '', 'تاريخ الفحص المنفذ', false);
    const inspector = text(body.inspector ?? existing?.inspector ?? '', 'منفذ الفحص', 160, false);
    const organization = text(body.organization ?? existing?.organization ?? '', 'جهة الفحص', 160, false);
    const reference = text(body.reference ?? existing?.reference ?? '', 'مرجع الفحص', 200, false);
    const note = text(body.note ?? existing?.note ?? '', 'ملاحظة الفحص', 2000, false);
    const snap = evidence.length ? evidence : (existing?.evidenceSnapshot || []);
    const snapIds = evidence.length ? evIds : (existing?.evidenceVersionIds || []);
    if (status === 'completed') {
      if (!performedDate) throw Error('الفحص المكتمل يتطلب تاريخ التنفيذ');
      if (evidence.length < 1) throw Error('الفحص المكتمل يتطلب شاهدًا منشورًا');
    }
    const record = {id: existing?.id || 'ins-' + crypto.randomUUID().slice(0, 8), scope, method, plannedDate, performedDate, inspector, organization, reference, status, note, evidenceVersionIds: snapIds, evidenceSnapshot: snap, updatedAt: at, updatedBy: actor, createdAt: existing?.createdAt || at, createdBy: existing?.createdBy || actor};
    data.inspections = existing ? list.map((x: any) => x.id === existing.id ? record : x) : [...list, record];
    push('inspection_save', data.stage, data.stage, note, {id: record.id, status, previous: existing ? {status: existing.status, performedDate: existing.performedDate} : null});
    return data;
  }

  if (action === 'finding_add') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.findings) ? data.findings : [];
    if (list.length >= 200) throw Error('بلغ عدد نتائج الفحص الحد');
    const classification = String(body.classification || '');
    if (!Object.prototype.hasOwnProperty.call(findingClasses, classification)) throw Error('تصنيف النتيجة غير صالح');
    const severity = String(body.severity || '');
    if (!Object.prototype.hasOwnProperty.call(findingSeverities, severity)) throw Error('خطورة النتيجة غير صالحة');
    const description = text(body.description, 'وصف النتيجة', 2000);
    const inspectionId = text(body.inspectionId || '', 'الفحص المرتبط', 60, false);
    if (inspectionId && !(data.inspections || []).some((x: any) => x.id === inspectionId)) throw Error('الفحص المرتبط غير موجود');
    const linkedDefectId = text(body.linkedDefectId || '', 'بلاغ العطل المرتبط', 100, classification === 'defect');
    const linkedWorkCardId = text(body.linkedWorkCardId || '', 'بطاقة العمل المرتبطة', 100, false);
    const linkedTaskId = text(body.linkedTaskId || '', 'المهمة المرتبطة', 100, false);
    const correctiveAction = text(body.correctiveAction || '', 'الإجراء التصحيحي', 2000, false);
    const responsible = text(body.responsible || '', 'المسؤول', 160, false);
    const dueDate = day(body.dueDate || '', 'تاريخ استحقاق النتيجة', false);
    const note = text(body.note || '', 'ملاحظة النتيجة', 2000, false);
    const record = {id: 'fnd-' + crypto.randomUUID().slice(0, 8), inspectionId, classification, severity, description, linkedDefectId, linkedWorkCardId, linkedTaskId, correctiveAction, responsible, dueDate, state: 'open', note, evidenceVersionIds: evIds, evidenceSnapshot: evidence, reinspection: null, createdAt: at, createdBy: actor, updatedAt: at, updatedBy: actor};
    data.findings = [...list, record];
    push('finding_add', data.stage, data.stage, description, {id: record.id, classification, severity, linkedDefectId});
    return data;
  }

  if (action === 'finding_update') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const id = text(body.id, 'معرف النتيجة', 60);
    const list = Array.isArray(data.findings) ? data.findings : [];
    const existing = list.find((x: any) => x.id === id);
    if (!existing) throw Error('نتيجة الفحص غير موجودة');
    if (!['open', 'rectified'].includes(String(existing.state))) throw Error('النتيجة مغلقة أو متحققة؛ استخدم إجراء التحقق');
    const nextState = String(body.state || existing.state || 'rectified');
    if (!['open', 'rectified'].includes(nextState)) throw Error('حالة النتيجة غير صالحة');
    const correctiveAction = text(body.correctiveAction ?? existing.correctiveAction ?? '', 'الإجراء التصحيحي', 2000, false);
    if (nextState === 'rectified' && !correctiveAction) throw Error('توثيق الإصلاح يتطلب إجراءً تصحيحيًا');
    const snap = evidence.length ? evidence : (existing.evidenceSnapshot || []);
    const snapIds = evidence.length ? evIds : (existing.evidenceVersionIds || []);
    if (nextState === 'rectified' && !snap.length) throw Error('توثيق الإصلاح يتطلب شاهدًا منشورًا');
    const linkedWorkCardId = text(body.linkedWorkCardId ?? existing.linkedWorkCardId ?? '', 'بطاقة العمل المرتبطة', 100, false);
    const linkedTaskId = text(body.linkedTaskId ?? existing.linkedTaskId ?? '', 'المهمة المرتبطة', 100, false);
    const responsible = text(body.responsible ?? existing.responsible ?? '', 'المسؤول', 160, false);
    const dueDate = day(body.dueDate ?? existing.dueDate ?? '', 'تاريخ استحقاق النتيجة', false);
    const note = text(body.note ?? existing.note ?? '', 'ملاحظة النتيجة', 2000, false);
    const lessorResponse = body.lessorResponse !== undefined ? text(body.lessorResponse || '', 'رد المؤجر على النتيجة', 2000, false) : (existing.lessorResponse || '');
    const record = {...existing, correctiveAction, linkedWorkCardId, linkedTaskId, responsible, dueDate, state: nextState, note, lessorResponse, evidenceVersionIds: snapIds, evidenceSnapshot: snap, updatedAt: at, updatedBy: actor};
    data.findings = list.map((x: any) => x.id === id ? record : x);
    push('finding_update', data.stage, data.stage, note, {id, state: nextState, previous: {state: existing.state, correctiveAction: existing.correctiveAction || ''}});
    return data;
  }

  if (action === 'finding_verify') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    if (!isApprover(ctx.role)) throw Error('التحقق من النتيجة أو إغلاقها يتطلب صلاحية معتمد');
    const id = text(body.id, 'معرف النتيجة', 60);
    const list = Array.isArray(data.findings) ? data.findings : [];
    const existing = list.find((x: any) => x.id === id);
    if (!existing) throw Error('نتيجة الفحص غير موجودة');
    if (existing.state === 'closed') throw Error('النتيجة مغلقة');
    const nextState = String(body.state || 'verified');
    if (!['verified', 'closed'].includes(nextState)) throw Error('حالة التحقق غير صالحة');
    if (nextState === 'closed' && existing.state !== 'verified') throw Error('الإغلاق يتطلب التحقق من النتيجة أولًا');
    if (evidence.length < 1) throw Error('التحقق من النتيجة يتطلب شاهدًا منشورًا');
    const hasReinspection = body.reinspectionDate || body.reinspectionBy || body.reinspectionResult || body.reinspectionNote;
    const reinspection = hasReinspection ? {
      date: day(body.reinspectionDate || '', 'تاريخ إعادة الفحص', false),
      by: text(body.reinspectionBy || '', 'منفذ إعادة الفحص', 160, false),
      result: text(body.reinspectionResult || '', 'نتيجة إعادة الفحص', 200, false),
      note: text(body.reinspectionNote || '', 'ملاحظة إعادة الفحص', 1000, false),
    } : (existing.reinspection || null);
    const note = text(body.note || '', 'ملاحظة التحقق', 2000, nextState === 'closed');
    const record = {...existing, state: nextState, note: note || existing.note || '', reinspection, evidenceVersionIds: evIds, evidenceSnapshot: evidence, verifiedBy: actor, verifiedAt: at, updatedAt: at, updatedBy: actor};
    data.findings = list.map((x: any) => x.id === id ? record : x);
    push('finding_verify', data.stage, data.stage, note, {id, state: nextState});
    return data;
  }

  if (action === 'records_audit_save') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const category = text(body.category, 'فئة السجل', 60);
    if (!Object.prototype.hasOwnProperty.call(recordAuditCategories, category)) throw Error('فئة السجل غير صالحة');
    const list = Array.isArray(data.recordsAudit) ? data.recordsAudit : [];
    const existing = list.find((x: any) => x.category === category) || null;
    if (!existing && list.length >= 40) throw Error('بلغ عدد سجلات التدقيق الحد');
    const applicability = String(body.applicability || existing?.applicability || 'required');
    if (!Object.prototype.hasOwnProperty.call(recordAuditApplicabilities, applicability)) throw Error('انطباق تدقيق السجل غير صالح');
    const state = String(body.state || existing?.state || 'pending');
    if (!Object.prototype.hasOwnProperty.call(recordAuditStates, state)) throw Error('حالة تدقيق السجل غير صالحة');
    const requirementSource = text(body.requirementSource ?? existing?.requirementSource ?? '', 'مصدر المتطلب', 200, false);
    const reference = text(body.reference ?? existing?.reference ?? '', 'مرجع المتطلب', 300, false);
    const note = text(body.note ?? existing?.note ?? '', 'ملاحظة التدقيق', 2000, false);
    const findings = text(body.findings ?? existing?.findings ?? '', 'ملاحظات الفجوة', 2000, false);
    const snap = evidence.length ? evidence : (existing?.evidenceSnapshot || []);
    const snapIds = evidence.length ? evIds : (existing?.evidenceVersionIds || []);
    if (applicability === 'not_required') {
      if (!isApprover(ctx.role)) throw Error('عدم الحاجة إلى السجل يتطلب صلاحية معتمد');
      if (note.length < 3) throw Error('عدم الحاجة إلى السجل يتطلب مبررًا');
    }
    if (state === 'complete' && !snap.length) throw Error('اكتمال تدقيق السجل يتطلب شاهدًا منشورًا');
    if (state === 'gap' && findings.length < 3 && note.length < 3) throw Error('فجوة السجل تتطلب وصفًا');
    const record = {
      id: existing?.id || 'aud-' + crypto.randomUUID().slice(0, 8), category, applicability, requirementSource, reference, state, note, findings,
      evidenceVersionIds: snapIds, evidenceSnapshot: snap,
      verifiedBy: state === 'complete' ? actor : '', verifiedAt: state === 'complete' ? at : '',
      confirmedBy: applicability === 'not_required' ? actor : '', confirmedAt: applicability === 'not_required' ? at : '',
      updatedAt: at, updatedBy: actor,
    };
    data.recordsAudit = existing ? list.map((x: any) => x.category === category ? record : x) : [...list, record];
    push('records_audit_save', data.stage, data.stage, note || findings, {id: record.id, category, state, applicability});
    return data;
  }

  if (action === 'regulatory_assessment') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    if (!isApprover(ctx.role)) throw Error('اعتماد تقييم الانتقال التنظيمي يتطلب صلاحية معتمد');
    const fromAuthority = text(body.fromAuthority, 'سلطة التسجيل الحالية', 160);
    const fromCountry = text(body.fromCountry, 'دولة التسجيل الحالية', 100);
    const toAuthority = text(body.toAuthority, 'سلطة التسجيل المستلمة', 160);
    const toCountry = text(body.toCountry, 'دولة التسجيل المستلمة', 100);
    const summary = text(body.summary, 'ملخص المتطلبات التنظيمية', 3000);
    const refs = Array.isArray(body.sourceReferences) ? body.sourceReferences.map((x: unknown) => text(x, 'المرجع التنظيمي', 500)) : [];
    if (!refs.length || refs.length > 20) throw Error('أدخل مرجعًا تنظيميًا واحدًا على الأقل');
    if (evidence.length < 1) throw Error('تقييم الانتقال التنظيمي يتطلب شاهدًا منشورًا');
    data.regulatoryTransitionAssessment = {fromAuthority, fromCountry, toAuthority, toCountry, summary, sourceReferences: refs, confirmedBy: actor, confirmedAt: at, evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    captureBasis('regulatory_assessment');
    push('regulatory_assessment', data.stage, data.stage, summary.slice(0, 500), {fromAuthority, toAuthority, sourceReferences: refs});
    return data;
  }

  if (action === 'digital_receipt') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    if (!data.package?.digest) throw Error('سجّل حزمة الإرسال الرقمي أولًا');
    const recipient = text(body.recipient, 'المستلم الرقمي', 200);
    const recipientType = text(body.recipientType || '', 'نوع المستلم', 100, false);
    const deliveredAt = iso(body.deliveredAt, 'وقت التسليم الرقمي');
    const receiptAt = iso(body.receiptAt || '', 'وقت إيصال الاستلام', false);
    const verification = String(body.verification || 'pending');
    if (!Object.prototype.hasOwnProperty.call(digitalVerificationStates, verification)) throw Error('حالة التحقق الرقمي غير صالحة');
    const note = text(body.note || '', 'ملاحظة التسليم الرقمي', 2000, false);
    if (verification === 'verified' && !receiptAt) throw Error('التحقق الرقمي يتطلب وقت إيصال الاستلام');
    if ((verification === 'verified' || verification === 'failed') && evidence.length < 1) throw Error('التسليم الرقمي يتطلب شاهدًا منشورًا');
    if (verification === 'failed' && note.length < 3) throw Error('فشل التحقق الرقمي يتطلب سببًا');
    const receipt = {recipient, recipientType, packageDigest: data.package.digest, deliveredAt, receiptAt, verification, note, recordedBy: actor, recordedAt: at, evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    data.digitalHandover = receipt;
    data.digitalHandoverHistory = [...(Array.isArray(data.digitalHandoverHistory) ? data.digitalHandoverHistory : []), receipt].slice(-100);
    captureBasis('digital_receipt');
    push('digital_receipt', data.stage, data.stage, note, {verification, packageDigest: data.package.digest, attempt: data.digitalHandoverHistory.length});
    return data;
  }

  if (action === 'readiness_snapshot') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const reason = text(body.reason, 'سبب لقطة الجاهزية', 500);
    const snaps = Array.isArray(data.readinessSnapshots) ? data.readinessSnapshots : [];
    if (snaps.length >= 30) throw Error('بلغ عدد لقطات الجاهزية الحد');
    const liveDims = Array.isArray(ctx.live?.dimensions) && ctx.live.dimensions.length === redeliveryDimensions.length ? ctx.live.dimensions : null;
    const applicabilityMap = dimensionApplicability(data);
    const dims = redeliveryDimensions.map((key) => {
      const recorded = String(data.dimensions?.[key]?.state || 'PENDING');
      const lv: any = liveDims?.find((d: any) => d.key === key);
      const liveState = lv && (redeliveryDimensionStates as readonly string[]).includes(String(lv.state)) ? String(lv.state) : null;
      return {
        key, state: liveState || recorded, recorded, live: liveState, derived: !!lv?.derived, basis: lv?.basis || 'recorded_assessment',
        applicable: lv ? lv.applicable !== false : applicabilityMap[key]?.applicable !== false,
        detail: String(lv?.detail || ''), source: Array.isArray(lv?.source) ? lv.source : [],
        sourceRefs: Array.isArray(lv?.sourceRefs) ? lv.sourceRefs.slice(0, 30) : [],
      };
    });
    const effective: Record<string, {state: string}> = Object.fromEntries(dims.map((d) => [d.key, {state: d.state}]));
    const summary = redeliveryReadiness({dimensions: effective});
    const snapshot = {id: 'snap-' + crypto.randomUUID().slice(0, 8), capturedAt: at, capturedBy: actor, stage: data.stage, reason, overall: summary.overall, dimensions: dims, blockers: summary.blocking, pending: summary.pending, warnings: summary.warnings, contractBasis: ctx.contractBasis ? structuredClone(ctx.contractBasis) : null};
    data.readinessSnapshots = [...snaps, snapshot];
    push('readiness_snapshot', data.stage, data.stage, reason, {id: snapshot.id, overall: snapshot.overall});
    return data;
  }

  if (action === 'contract_scope_save') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.contractScope) ? data.contractScope : [];
    const hasIndex = body.index !== undefined && body.index !== null && body.index !== '';
    const idx = hasIndex ? Number(body.index) : -1;
    if (hasIndex && (!Number.isInteger(idx) || idx < 0 || idx >= list.length)) throw Error('مرجع نطاق العقد غير موجود');
    const existing: any = idx >= 0 ? list[idx] : {};
    const entry = normalizeContractScope([{kind: body.kind ?? existing.kind, reference: body.reference ?? existing.reference, description: body.description ?? existing.description ?? ''}])[0];
    const nextList = idx >= 0 ? list.map((x: any, i: number) => i === idx ? entry : x) : [...list, entry];
    if (nextList.length > 20) throw Error('عدد مراجع العقود يتجاوز الحد');
    data.contractScope = nextList;
    captureBasis('contract_scope_save', {contractScope: nextList, parties: data.parties});
    push('contract_scope_save', data.stage, data.stage, entry.reference, {kind: entry.kind, reference: entry.reference, description: entry.description});
    return data;
  }

  if (action === 'party_save') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.parties) ? data.parties : [];
    const hasIndex = body.index !== undefined && body.index !== null && body.index !== '';
    const idx = hasIndex ? Number(body.index) : -1;
    if (hasIndex && (!Number.isInteger(idx) || idx < 0 || idx >= list.length)) throw Error('طرف الحالة غير موجود');
    const existing: any = idx >= 0 ? list[idx] : {};
    const entry = normalizeParties([{role: body.role ?? existing.role, organization: body.organization ?? existing.organization, representative: body.representative ?? existing.representative ?? '', note: body.note ?? existing.note ?? ''}])[0];
    const nextList = idx >= 0 ? list.map((x: any, i: number) => i === idx ? entry : x) : [...list, entry];
    if (nextList.length > 30) throw Error('عدد أطراف الحالة يتجاوز الحد');
    data.parties = nextList;
    captureBasis('party_save', {parties: nextList});
    push('party_save', data.stage, data.stage, entry.organization, {role: entry.role, organization: entry.organization});
    return data;
  }

  if (action === 'responsibility_save') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.responsibilities) ? data.responsibilities : [];
    const id = text(body.id || '', 'معرف المسؤولية', 60, false);
    const existing = id ? list.find((x: any) => x.id === id) : null;
    if (id && !existing) throw Error('المسؤولية غير موجودة');
    if (!existing && list.length >= 60) throw Error('عدد المسؤوليات يتجاوز الحد');
    const state = String(body.state || existing?.state || 'open');
    if (!['open', 'in_progress', 'done'].includes(state)) throw Error('حالة المسؤولية غير صالحة');
    const record = {
      id: existing?.id || ('resp-' + crypto.randomUUID().slice(0, 8)),
      role: text(body.role ?? existing?.role, 'الدور المسؤول', 80),
      person: text(body.person ?? existing?.person, 'الشخص المسؤول', 120),
      organization: text(body.organization ?? existing?.organization ?? '', 'جهة المسؤول', 160, false),
      dueDate: day(body.dueDate ?? existing?.dueDate ?? '', 'تاريخ الاستحقاق', false),
      state, note: text(body.note ?? existing?.note ?? '', 'ملاحظة المسؤولية', 1000, false),
    };
    data.responsibilities = existing ? list.map((x: any) => x.id === existing.id ? record : x) : [...list, record];
    push('responsibility_save', data.stage, data.stage, record.role + ' — ' + record.person, {id: record.id, state, dueDate: record.dueDate});
    return data;
  }

  if (action === 'milestone_save') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.milestones) ? data.milestones : [];
    const id = text(body.id || '', 'معرف المعلم', 60, false);
    const existing = id ? list.find((x: any) => x.id === id) : null;
    if (id && !existing) throw Error('المعلم غير موجود');
    if (!existing && list.length >= 60) throw Error('عدد المعالم يتجاوز الحد');
    const targetDate = day(body.targetDate ?? existing?.targetDate ?? '', 'تاريخ المعلم', false);
    const completedDate = day(body.completedDate ?? existing?.completedDate ?? '', 'تاريخ إنجاز المعلم', false);
    if (completedDate && targetDate && completedDate < targetDate) throw Error('تاريخ إنجاز المعلم قبل تاريخه المستهدف');
    const record = {
      id: existing?.id || ('ms-' + crypto.randomUUID().slice(0, 8)),
      code: text(body.code ?? existing?.code, 'رمز المعلم', 60), label: text(body.label ?? existing?.label, 'اسم المعلم', 120),
      targetDate, completedDate, note: text(body.note ?? existing?.note ?? '', 'ملاحظة المعلم', 1000, false),
    };
    data.milestones = existing ? list.map((x: any) => x.id === existing.id ? record : x) : [...list, record];
    push('milestone_save', data.stage, data.stage, record.label, {id: record.id, code: record.code, targetDate, completedDate});
    return data;
  }

  if (action === 'final_report') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة؛ التقرير النهائي يُنشأ تلقائيًا عند الإغلاق');
    const list = Array.isArray(data.finalReports) ? data.finalReports : [];
    if (list.length >= 20) throw Error('بلغ عدد التقارير النهائية الحد');
    const note = text(body.note || '', 'ملاحظة التقرير النهائي', 500, false);
    const report = buildTransitionReport(data, ctx.live, {generatedAt: at, generatedBy: actor, trigger: 'manual'});
    const record = {id: 'rpt-' + crypto.randomUUID().slice(0, 8), generatedAt: at, generatedBy: actor, trigger: 'manual', note, report};
    data.finalReports = [...list, record].slice(-20);
    push('final_report', data.stage, data.stage, note, {id: record.id, overall: report.current.readiness.overall});
    return data;
  }

  if (action === 'notify') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.notifications) ? data.notifications : [];
    if (list.length >= 200) throw Error('بلغ عدد إشعارات الحالة الحد');
    const toUserId = text(body.toUserId, 'مستلم الإشعار', 100);
    const title = text(body.title, 'عنوان الإشعار', 200);
    const message = text(body.message, 'نص الإشعار', 800);
    const record = {id: 'ntf-' + crypto.randomUUID().slice(0, 8), toUserId, title, message, createdAt: at, createdBy: actor};
    data.notifications = [...list, record];
    push('notify', data.stage, data.stage, title, {id: record.id, toUserId});
    return data;
  }

  if (action === 'cost_add') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.costs) ? data.costs : [];
    if (list.length >= 200) throw Error('بلغ عدد بنود تكاليف الإرجاع الحد');
    const category = text(body.category, 'بند التكلفة', 160);
    const estimated = Number(body.estimated ?? 0), actual = Number(body.actual ?? 0);
    if (!Number.isFinite(estimated) || estimated < 0 || !Number.isFinite(actual) || actual < 0) throw Error('قيمة التكلفة غير صالحة');
    const currency = text(body.currency || 'USD', 'العملة', 8);
    const note = text(body.note || '', 'ملاحظة التكلفة', 2000, false);
    const record = {id: 'cost-' + crypto.randomUUID().slice(0, 8), category, estimated, actual, currency, note, createdAt: at, createdBy: actor};
    data.costs = [...list, record];
    push('cost_add', data.stage, data.stage, category, {id: record.id, estimated, actual, currency});
    return data;
  }

  if (action === 'follow_up_add') {
    if (data.stage === 'closed') throw Error('الحالة مغلقة');
    const list = Array.isArray(data.followUps) ? data.followUps : [];
    if (list.length >= 200) throw Error('بلغ عدد بنود المتابعة الحد');
    const title = text(body.title, 'عنوان بند المتابعة', 200);
    const note = text(body.note || '', 'ملاحظة بند المتابعة', 2000, false);
    const dueDate = day(body.dueDate || '', 'تاريخ استحقاق بند المتابعة', false);
    const responsible = text(body.responsible || '', 'مسؤول بند المتابعة', 160, false);
    const record = {id: 'ful-' + crypto.randomUUID().slice(0, 8), title, note, dueDate, responsible, state: 'open', createdAt: at, createdBy: actor};
    data.followUps = [...list, record];
    push('follow_up_add', data.stage, data.stage, title, {id: record.id, dueDate});
    return data;
  }

  throw Error('إجراء حالة إرجاع غير صالح');
}

// Server-side reference integrity for findings that reuse existing maintenance records.
// A defect finding must point at an existing defect for the same aircraft, and a defect
// finding cannot be closed while the authoritative defect record is still open/deferred.
function validatePackageManifestFiles(manifest: any, data: RedeliveryCaseData, c: any) {
  if (!Array.isArray(manifest)) return;
  const versions = Array.isArray(c?.versions) ? c.versions : [];
  for (const m of manifest) {
    const id = String(m?.versionId || '');
    const v = versions.find((x: any) => x.id === id);
    if (!v) throw Error('إصدار مستند البيان غير موجود');
    if (!v.published) throw Error('ملف البيان يتطلب مستندًا منشورًا');
    if (String(v.digest || '').toLowerCase() !== String(m.sha256 || '').toLowerCase()) throw Error('بصمة ملف البيان لا تطابق المستند المنشور');
    if (m.documentId && String(v.document_id || '') !== String(m.documentId)) throw Error('مستند البيان لا يطابق الإصدار المنشور');
    if (m.fileName && v.file_name && String(v.file_name) !== String(m.fileName)) throw Error('اسم ملف البيان لا يطابق المستند المنشور');
    if (v.size !== undefined && v.size !== null && Number(v.size) !== Number(m.size)) throw Error('حجم ملف البيان لا يطابق المستند المنشور');
    if (data.aircraftId && String(v.workspace_id || '') && c?.workspaceId && v.workspace_id !== c.workspaceId) throw Error('مستند البيان خارج مساحة العمل');
  }
}

export function validateTransitionCaseReferences(data: RedeliveryCaseData, c: any) {
  const items = Array.isArray(c?.items) ? c.items : [];
  const tasks = Array.isArray(c?.records) ? c.records.filter((r: any) => r.kind === 'task') : [];
  const planeId = String(data.aircraftId || '');
  if (data.package?.manifest) validatePackageManifestFiles(data.package.manifest, data, c);
  for (const entry of data.packageHistory || []) {
    if (entry?.manifest) validatePackageManifestFiles(entry.manifest, data, c);
  }
  const linkedSettlementId = String(data.financial?.linkedSettlementId || '');
  if (linkedSettlementId) {
    const settlement = items.find((r: any) => r.id === linkedSettlementId && ['lease_settlement', 'redelivery_settlement', 'financial_settlement'].includes(String(r.kind || '')));
    if (!settlement) throw Error('سجل التسوية المالي المرتبط غير موجود');
    if (settlement.data?.aircraftId && String(settlement.data.aircraftId) !== planeId) throw Error('سجل التسوية المالي المرتبط لا يخص هذه الطائرة');
  }
  for (const finding of data.findings || []) {
    if (finding.linkedDefectId) {
      const defect = items.find((r: any) => r.id === finding.linkedDefectId && r.kind === 'defect');
      if (!defect) throw Error('بلاغ العطل المرتبط غير موجود');
      if (String(defect.data?.aircraftId || '') !== planeId) throw Error('بلاغ العطل المرتبط لا يخص هذه الطائرة');
      if (finding.state === 'closed' && !['closed', 'void'].includes(String(defect.state || ''))) throw Error('لا يمكن إغلاق نتيجة عطل قبل إغلاق بلاغ العطل المرتبط');
    }
    if (finding.linkedWorkCardId) {
      const wc = items.find((r: any) => r.id === finding.linkedWorkCardId && r.kind === 'work_card');
      if (!wc) throw Error('بطاقة العمل المرتبطة غير موجودة');
    }
    if (finding.linkedTaskId) {
      if (!tasks.some((r: any) => r.id === finding.linkedTaskId && String(r.data?.aircraftId || '') === planeId)) throw Error('المهمة المرتبطة غير موجودة أو لا تخص هذه الطائرة');
    }
  }
  return data;
}

// Contract basis snapshot bound to decisions: the lease contract (when one applies),
// its approved amendments and conditions, and non-lease contractual scope and parties.
// Later amendments never rewrite these historical snapshots.
export function redeliveryContractBasis(c: any, caseData: Record<string, any>) {
  const items = Array.isArray(c?.items) ? c.items : [];
  const type = transitionTypeOf(caseData);
  const leaseCase = leaseBasedTransitionTypes.includes(type) || !!caseData.contractId;
  const contractId = String(caseData.contractId || '');
  const contract = leaseCase && contractId ? items.find((r: any) => r.id === contractId && r.kind === 'lease_contract') : null;
  const amendments = leaseCase && contractId ? items.filter((r: any) => r.kind === 'contract_amendment' && String(r.data?.contractId || '') === contractId && r.state === 'approved')
    .map((r: any) => ({id: r.id, reference: String(r.data?.reference || ''), version: Number(r.data?.version) || null, effectiveDate: String(r.data?.effectiveDate || ''), etag: String(r.etag || '')}))
    .sort((a: any, b: any) => (a.version || 0) - (b.version || 0)) : [];
  const conditions = leaseCase && contractId ? items.filter((r: any) => r.kind === 'contractual_condition' && String(r.data?.contractId || '') === contractId && r.state === 'approved')
    .map((r: any) => ({id: r.id, code: String(r.data?.code || ''), clause: String(r.data?.clause || ''), title: String(r.data?.title || ''), waived: !!r.data?.waived, etag: String(r.etag || '')})) : [];
  return {
    transitionType: type || 'legacy_unconfirmed', leaseBased: leaseCase,
    contractId: contract ? String(contract.id) : '', contractReference: String(contract?.data?.reference || caseData.contractReference || ''),
    contractEtag: String(contract?.etag || ''), contractApproved: contract ? contract.state === 'approved' : false,
    amendments, conditions,
    contractScope: Array.isArray(caseData.contractScope) ? caseData.contractScope : [],
    parties: Array.isArray(caseData.parties) ? caseData.parties : [],
  };
}

// Case-scoped in-app notifications: emitted as user_notification rows only for the
// explicit recipient stored on the case. The approval workflow keeps its own channel.
export function redeliveryCaseEffects(db: any, scope: string, data: any, w: any) {
  const list = Array.isArray(data?.notifications) ? data.notifications : [];
  const now = String(w?.now || new Date().toISOString());
  const caseId = String(w?.id || '');
  return list.map((n: any) => {
    const id = 'case-notif:' + caseId + ':' + String(n.id || '');
    return db.prepare('INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(id, scope, 'user_notification', 'case-transition:' + id, 'open', JSON.stringify({userId: String(n.toUserId || ''), title: String(n.title || ''), body: String(n.message || ''), entity: 'redelivery_cases', targetId: caseId, step: -1, createdAt: String(n.createdAt || now)}), crypto.randomUUID(), 'system:transition', now, now);
  });
}

export function redeliveryCaseSummary(row: any) {
  const data = (row?.data || {}) as RedeliveryCaseData;
  const readiness = redeliveryReadiness(data);
  const open = openExceptions(data);
  const inspections = Array.isArray(data.inspections) ? data.inspections : [];
  const findings = Array.isArray(data.findings) ? data.findings : [];
  const audit = Array.isArray(data.recordsAudit) ? data.recordsAudit : [];
  const snapshots = Array.isArray(data.readinessSnapshots) ? data.readinessSnapshots : [];
  const latestSnapshot = snapshots.length ? snapshots[snapshots.length - 1] : null;
  const transitionType = transitionTypeOf(data);
  const legacyTransitionUnconfirmed = data.caseType === 'aircraft_transfer' && !data.transitionType;
  return {
    id: row.id, code: row.code, state: row.state, etag: row.etag,
    caseReference: data.caseReference, aircraftId: data.aircraftId, contractId: data.contractId, contractReference: data.contractReference,
    caseType: data.caseType, transitionType: transitionType || 'legacy_unconfirmed', legacyTransitionUnconfirmed,
    parties: Array.isArray(data.parties) ? data.parties : [], lessor: data.lessor, lessee: data.lessee,
    effectiveRedeliveryDate: data.effectiveRedeliveryDate, originalRedeliveryDate: data.originalRedeliveryDate,
    stage: data.stage, readiness: readiness.overall, dimensions: readiness.dimensions, reasons: readiness.reasons,
    lessorState: data.lessorAcceptance?.state || 'not_submitted',
    receivingState: data.receivingAcceptance?.state || 'not_submitted',
    acceptanceState: activeAcceptance(data).state || 'not_submitted',
    contractBasisCount: Array.isArray(data.contractBasisHistory) ? data.contractBasisHistory.length : 0,
    packageVersionCount: Array.isArray(data.packageHistory) ? data.packageHistory.length : 0,
    manifestFileCount: Array.isArray(data.package?.manifest) ? data.package.manifest.length : 0,
    milestoneTotal: Array.isArray(data.milestones) ? data.milestones.length : 0,
    milestoneCompleted: Array.isArray(data.milestones) ? data.milestones.filter((m: any) => !!m?.completedDate).length : 0,
    responsibilitiesOpen: Array.isArray(data.responsibilities) ? data.responsibilities.filter((r: any) => r?.state !== 'done').length : 0,
    notificationsTotal: Array.isArray(data.notifications) ? data.notifications.length : 0,
    finalReportCount: Array.isArray(data.finalReports) ? data.finalReports.length : 0,
    latestFinalReport: Array.isArray(data.finalReports) && data.finalReports.length ? {id: data.finalReports[data.finalReports.length - 1].id, generatedAt: data.finalReports[data.finalReports.length - 1].generatedAt, generatedBy: data.finalReports[data.finalReports.length - 1].generatedBy, trigger: data.finalReports[data.finalReports.length - 1].trigger} : null,
    custodyState: data.custody?.state || 'with_lessee',
    handoverState: data.handover?.state || 'pending',
    financialState: data.financial?.state || 'pending',
    financialOutstanding: data.financial?.outstanding ?? null,
    openExceptions: open, resolvedExceptions: (data.exceptions || []).length - open,
    inspectionsTotal: inspections.length, inspectionsCompleted: inspections.filter((x: any) => x?.status === 'completed').length,
    findingsTotal: findings.length, openFindings: findings.filter((x: any) => ['open', 'rectified'].includes(String(x?.state || ''))).length,
    recordsAuditEntries: audit.length, recordsAuditGaps: audit.filter((x: any) => x?.state === 'gap' && x?.applicability !== 'not_required').length,
    readinessSnapshotCount: snapshots.length, latestReadinessSnapshot: latestSnapshot ? {id: latestSnapshot.id, capturedAt: latestSnapshot.capturedAt, overall: latestSnapshot.overall, reason: latestSnapshot.reason} : null,
    reopenCount: data.reopenCount || 0, closed: data.stage === 'closed',
  };
}
