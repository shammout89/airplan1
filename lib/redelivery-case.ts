import {newDependencies} from './domain';
import {redeliveryCaseTypes,redeliveryStages,stageIndex,redeliveryDimensions,redeliveryDimensionStates,type RedeliveryStage,type RedeliveryDimensionState} from './redelivery-case-model';

export {redeliveryCaseTypes,redeliveryStages,stageIndex,redeliveryDimensions,redeliveryDimensionStates} from './redelivery-case-model';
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

export type RedeliveryCaseData = {
  aircraftId: string; contractId: string; contractReference: string; contractEtag: string;
  contractAccrualStart: string; contractOriginalRedeliveryDate: string;
  caseType: string; caseReference: string; lessor: string; lessee: string;
  originalRedeliveryDate: string; effectiveRedeliveryDate: string; location: string; caseManager: string;
  responsibilities: {role: string; person: string; dueDate: string}[];
  milestones: {code: string; label: string; targetDate: string; completedDate: string}[];
  stage: RedeliveryStage;
  dimensions: Record<string, any>;
  package: {digest: string; generatedAt: string; signed: boolean} | null;
  lessorAcceptance: any; handover: any; financial: any; custody: any;
  exceptions: any[];
  history: {at: string; by: string; action: string; fromStage: string; toStage: string; note: string; details?: Record<string, unknown>}[];
  closure: {closedAt: string; closedBy: string; note: string} | null;
  reopenCount: number;
  evidenceVersionIds: string[];
  evidenceSnapshot: unknown[];
  notes: string;
};

// Save-time validation: only an approved lease contract of the same verified aircraft can
// govern the case (no arbitrary first contract). Aircraft and contract are frozen after creation.
export function normalizeRedeliveryCase(raw: Record<string, unknown>, old: Record<string, unknown> | null, c: Record<string, unknown>) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات حالة الإرجاع غير صالحة');
  const d = raw as Record<string, unknown>;
  const dep = newDependencies();
  const aircraftId = text(d.aircraftId, 'الطائرة', 100);
  const plane = dep.add('records', (c.records as any[]).find((p: any) => p.kind === 'aircraft' && p.id === aircraftId));
  if (plane.data.profileStatus !== 'verified') throw Error('أكمل بطاقة الطائرة والتحقق منها قبل فتح حالة إرجاع');
  const contractId = text(d.contractId, 'عقد الإيجار', 100);
  const contract = dep.add('extension_items', (c.items as any[]).find((r: any) => r.id === contractId && r.kind === 'lease_contract'));
  if (contract.state !== 'approved') throw Error('حالة الإرجاع تتطلب عقد إيجار معتمدًا');
  if (contract.data.aircraftId !== plane.id) throw Error('عقد الإيجار لا يخص هذه الطائرة');
  const oldData = old ? (old.data as Record<string, unknown>) : null;
  if (oldData && (oldData.aircraftId !== plane.id || oldData.contractId !== contractId)) throw Error('الطائرة والعقد ثابتتان بعد إنشاء الحالة');
  const caseType = text(d.caseType, 'نوع الحالة', 40);
  if (!Object.prototype.hasOwnProperty.call(redeliveryCaseTypes, caseType)) throw Error('نوع حالة إرجاع غير صالح');
  const contractReference = String(contract.data.reference || contract.code || '').trim();
  const accrualStart = day(contract.data.accrualStart, 'بداية التراكم');
  const originalRedeliveryDate = day(contract.data.redeliveryDate, 'تاريخ الإرجاع التعاقدي');
  const effectiveRedeliveryDate = day(d.effectiveRedeliveryDate, 'تاريخ الإرجاع الفعلي المعتمد');
  if (effectiveRedeliveryDate < accrualStart) throw Error('تاريخ الإرجاع قبل بداية التراكم');
  const responsibilities = Array.isArray(d.responsibilities) ? (d.responsibilities as unknown[]).map((row: unknown) => {
    const r = (row && typeof row === 'object' && !Array.isArray(row)) ? row as Record<string, unknown> : {};
    return {role: text(r.role, 'الدور المسؤول', 80), person: text(r.person, 'الشخص المسؤول', 120), dueDate: day(r.dueDate, 'تاريخ الاستحقاق', false)};
  }) : [];
  const milestones = Array.isArray(d.milestones) ? (d.milestones as unknown[]).map((row: unknown) => {
    const r = (row && typeof row === 'object' && !Array.isArray(row)) ? row as Record<string, unknown> : {};
    const targetDate = day(r.targetDate, 'تاريخ المعلم', false);
    const completedDate = day(r.completedDate, 'تاريخ إنجاز المعلم', false);
    if (completedDate && targetDate && completedDate < targetDate) throw Error('تاريخ إنجاز المعلم قبل تاريخه المستهدف');
    return {code: text(r.code, 'رمز المعلم', 60), label: text(r.label, 'اسم المعلم', 120), targetDate, completedDate};
  }) : [];
  if (milestones.length > 60) throw Error('عدد المعالم يتجاوز الحد');
  const evidenceVersionIds = Array.isArray(d.evidenceVersionIds) ? d.evidenceVersionIds : [];
  const base = oldData || {};
  const data = {
    ...base,
    aircraftId: plane.id,
    contractId: contract.id,
    contractReference,
    contractEtag: String(contract.etag || ''),
    contractAccrualStart: accrualStart,
    contractOriginalRedeliveryDate: originalRedeliveryDate,
    caseType,
    caseReference: text(d.caseReference || (oldData?.caseReference) || `${contractReference} · ${redeliveryCaseTypes[caseType]}`, 'مرجع الحالة', 160),
    lessor: String(contract.data.lessor || '').trim(),
    lessee: text(d.lessee || '', 'المستأجر / المشغل', 160, false),
    originalRedeliveryDate,
    effectiveRedeliveryDate,
    location: text(d.location || '', 'موقع الإرجاع', 160, false),
    caseManager: text(d.caseManager || '', 'مدير الحالة', 160, false),
    responsibilities,
    milestones,
    stage: oldData?.stage || 'case_initiated',
    dimensions: oldData?.dimensions || initialDimensions(),
    package: oldData?.package ?? null,
    lessorAcceptance: oldData?.lessorAcceptance || initialLessor(),
    handover: oldData?.handover || initialHandover(),
    financial: oldData?.financial || initialFinancial(),
    custody: oldData?.custody || initialCustody(),
    exceptions: oldData?.exceptions || [],
    history: oldData?.history || [],
    closure: oldData?.closure ?? null,
    reopenCount: oldData?.reopenCount ?? 0,
    evidenceVersionIds,
    notes: text(d.notes || '', 'ملاحظات', 2000, false),
  };
  return {checks: dep.checks, data};
}

export function validateRedeliveryCaseData(raw: unknown): RedeliveryCaseData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات حالة الإرجاع غير صالحة');
  const d = raw as Record<string, unknown>;
  text(d.aircraftId, 'الطائرة', 100); text(d.contractId, 'عقد الإيجار', 100);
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
  const handover = d.handover as Record<string, unknown> | undefined;
  if (!handover || !['pending', 'completed'].includes(String(handover.state))) throw Error('حالة التسليم الفعلي غير صالحة');
  const custody = d.custody as Record<string, unknown> | undefined;
  if (!custody || !['with_lessee', 'transfer_pending', 'transferred'].includes(String(custody.state))) throw Error('حالة الحيازة غير صالحة');
  if (!Array.isArray(d.exceptions)) throw Error('قائمة الاستثناءات غير صالحة');
  if (!Array.isArray(d.history)) throw Error('سجل الحالة غير صالح');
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
  const la = data.lessorAcceptance || {};
  if (la.state !== 'conditionally_accepted') return 0;
  return (la.conditions || []).filter((c: any) => !c.resolved).length;
}

type LiveDimension = {key?: string; state?: string};
type LiveReadiness = {overall?: string; dimensions?: LiveDimension[]};
const validPackageDigest = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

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

export function advanceBlocker(data: RedeliveryCaseData, nextStage: string, live?: LiveReadiness | null): string | null {
  if (stageIndex(nextStage) < 0) return 'مرحلة غير صالحة';
  if (stageIndex(nextStage) !== stageIndex(data.stage) + 1) return 'الانتقال يتطلب المرحلة التالية فقط';
  if (data.stage === 'closed') return 'الحالة مغلقة';
  const la = data.lessorAcceptance || {};
  if (nextStage === 'internal_readiness_review' && openExceptions(data) > 0) return 'توجد استثناءات مفتوحة';
  if (nextStage === 'package_preparation') {
    const readinessError = readinessGate(data, live, 'الجاهزية الداخلية ليست PASS: ');
    if (readinessError) return readinessError;
  }
  if (nextStage === 'package_submitted' && !validPackageDigest(data.package?.digest)) return 'يلزم تسجيل بصمة الحزمة المولدة أولًا';
  if (nextStage === 'lessor_decision' && !['accepted', 'conditionally_accepted', 'rejected'].includes(String(la.state))) return 'يلزم تسجيل قرار المؤجر أولًا';
  if (nextStage === 'outstanding_items_resolution' && !['accepted', 'conditionally_accepted', 'rejected'].includes(String(la.state))) return 'يلزم قرار المؤجر قبل معالجة البنود المعلقة';
  if (nextStage === 'handover_preparation') {
    if (la.state === 'rejected') return 'المؤجر رفض الحزمة؛ عالج البنود وأعد التقديم';
    if (la.state === 'conditionally_accepted' && unresolvedConditions(data) > 0) return 'شروط القبول المشروط غير محلولة';
    if (la.state !== 'accepted' && la.state !== 'conditionally_accepted') return 'قبول المؤجر غير مسجل';
    if (openExceptions(data) > 0) return 'توجد استثناءات مفتوحة';
  }
  if (nextStage === 'physical_handover' && data.handover?.state !== 'completed') return 'التسليم الفعلي غير مسجل';
  if (nextStage === 'final_documentation_settlement') {
    if (data.handover?.state !== 'completed') return 'التسليم الفعلي غير مكتمل';
    if (data.financial?.state === 'pending') return 'التسوية المالية غير مسجلة';
  }
  if (nextStage === 'closed') {
    const readinessError = readinessGate(data, live);
    if (readinessError) return readinessError;
    if (la.state !== 'accepted') return 'قبول المؤجر النهائي غير مسجل';
    if (openExceptions(data) > 0) return 'توجد استثناءات مفتوحة';
    if (data.handover?.state !== 'completed') return 'التسليم الفعلي غير مكتمل';
    if (data.custody?.state !== 'transferred') return 'نقل الحيازة غير مسجل';
    if (!(data.financial?.state === 'settled' && Number(data.financial?.outstanding ?? -1) === 0)) return 'التسوية المالية النهائية غير مسددة';
    if (!data.package?.digest) return 'لا حزمة إرجاع مسجلة';
  }
  return null;
}

type ActionCtx = {actor?: string; role?: string; at?: string; evidence?: any[]; live?: LiveReadiness | null};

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

  if (action === 'advance') {
    const next = redeliveryStages[stageIndex(data.stage) + 1];
    if (!next && data.stage !== 'closed') throw Error('مرحلة غير صالحة');
    if (data.stage === 'closed') throw Error('الحالة مغلقة؛ استخدم إعادة الفتح المصرح بها');
    const blocker = advanceBlocker(data, next, ctx.live);
    if (blocker) throw Error(blocker);
    const from = data.stage;
    data.stage = next;
    if (next === 'lessor_review' && data.lessorAcceptance.state === 'not_submitted') data.lessorAcceptance = {...data.lessorAcceptance, state: 'under_review'};
    if (next === 'closed') data.closure = {closedAt: at, closedBy: actor, note: ''};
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
      data.handover = initialHandover();
      data.financial = initialFinancial();
    } else if (['accepted', 'conditionally_accepted', 'rejected'].includes(String(data.lessorAcceptance.state))) {
      data.lessorAcceptance = {...data.lessorAcceptance, state: 'under_review', decidedAt: '', decidedBy: '', note: ''};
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
    if (state === 'WAIVED' && note.length < 3) throw Error('الإعفاء يتطلب سببًا موثقًا');
    if (state === 'NOT_APPLICABLE' && note.length < 3) throw Error('عدم الانطباق يتطلب مبررًا');
    if ((state === 'PASS' || state === 'WAIVED') && evidence.length < 1) throw Error('هذه الحالة تتطلب شاهدًا منشورًا');
    data.dimensions = {...data.dimensions, [key]: {state, note, updatedAt: at, updatedBy: actor, evidenceVersionIds: evIds, evidenceSnapshot: evidence}};
    push('dimension', data.stage, data.stage, note, {key, state});
    return data;
  }

  if (action === 'package') {
    if (stageIndex(data.stage) < stageIndex('package_preparation') || data.stage === 'closed') throw Error('تسجيل الحزمة متاح في مرحلة تحضير الحزمة وما بعدها');
    const readinessError = readinessGate(data, ctx.live);
    if (readinessError) throw Error(readinessError);
    const digest = text(body.digest, 'بصمة الحزمة', 64);
    if (!validPackageDigest(digest)) throw Error('بصمة الحزمة يجب أن تكون SHA-256');
    const generatedAt = iso(body.generatedAt, 'تاريخ توليد الحزمة');
    data.package = {digest, generatedAt, signed: body.signed === true};
    push('package', data.stage, data.stage, '', {digest, signed: body.signed === true});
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
    push('lessor_decision', data.stage, data.stage, note, {state, conditions: conditions.map((c) => c.text)});
    return data;
  }

  if (action === 'condition_resolve') {
    const id = text(body.id, 'معرف الشرط', 20);
    const la = data.lessorAcceptance;
    if (!la || la.state !== 'conditionally_accepted') throw Error('لا يوجد قبول مشروط مسجل');
    const idx = (la.conditions || []).findIndex((c: any) => c.id === id);
    if (idx < 0) throw Error('الشرط غير موجود');
    if (evidence.length < 1) throw Error('إغلاق الشرط يتطلب شاهدًا منشورًا');
    const conditions = la.conditions.map((c: any, i: number) => i === idx ? {...c, resolved: true, resolvedAt: at, resolvedBy: actor} : c);
    data.lessorAcceptance = {...la, conditions, evidenceVersionIds: evIds, evidenceSnapshot: evidence};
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
    data.handover = {state: 'completed', date, location, hours, cycles, fuel: text(body.fuel || '', 'حالة الوقود', 120, false), lessorRep, lesseeRep, note: text(body.note || '', 'ملاحظة التسليم', 2000, false), evidenceVersionIds: evIds, evidenceSnapshot: evidence, completedAt: at, completedBy: actor};
    push('physical_handover', data.stage, data.stage, '', {date, location, hours, cycles});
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
    data.financial = {state, outstanding, note: text(body.note || '', 'ملاحظة التسوية المالية', 2000, false), evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    push('financial', data.stage, data.stage, '', {state, outstanding});
    return data;
  }

  if (action === 'custody') {
    const state = String(body.state || '');
    if (!['transfer_pending', 'transferred'].includes(state)) throw Error('حالة الحيازة غير صالحة');
    const transferredAt = state === 'transferred' ? day(body.transferredAt, 'تاريخ نقل الحيازة') : day(body.transferredAt || '', 'تاريخ نقل الحيازة', false);
    if (state === 'transferred' && evidence.length < 1) throw Error('نقل الحيازة يتطلب شاهدًا منشورًا');
    data.custody = {state, transferredAt, location: text(body.location || '', 'موقع التسليم', 160, false), note: text(body.note || '', 'ملاحظة الحيازة', 2000, false), evidenceVersionIds: evIds, evidenceSnapshot: evidence};
    push('custody', data.stage, data.stage, '', {state});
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

  throw Error('إجراء حالة إرجاع غير صالح');
}

export function redeliveryCaseSummary(row: any) {
  const data = (row?.data || {}) as RedeliveryCaseData;
  const readiness = redeliveryReadiness(data);
  const open = openExceptions(data);
  return {
    id: row.id, code: row.code, state: row.state, etag: row.etag,
    caseReference: data.caseReference, aircraftId: data.aircraftId, contractId: data.contractId, contractReference: data.contractReference,
    caseType: data.caseType, lessor: data.lessor, lessee: data.lessee,
    effectiveRedeliveryDate: data.effectiveRedeliveryDate, originalRedeliveryDate: data.originalRedeliveryDate,
    stage: data.stage, readiness: readiness.overall, dimensions: readiness.dimensions, reasons: readiness.reasons,
    lessorState: data.lessorAcceptance?.state || 'not_submitted',
    custodyState: data.custody?.state || 'with_lessee',
    handoverState: data.handover?.state || 'pending',
    financialState: data.financial?.state || 'pending',
    financialOutstanding: data.financial?.outstanding ?? null,
    openExceptions: open, resolvedExceptions: (data.exceptions || []).length - open,
    reopenCount: data.reopenCount || 0, closed: data.stage === 'closed',
  };
}
