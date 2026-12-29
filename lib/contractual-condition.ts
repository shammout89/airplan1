import {newDependencies} from './domain';

// Contractual conditions matrix (supplemental S-07).
// A condition is a controlled record attached to an approved lease contract.
// It carries its clause, measurable threshold and unit, required evidence, and
// an optional waiver with its reason. Approval history is the controlled record's
// own approval workflow.

const LIMIT = 1e12;

type ConditionRow = {id: string; code: string; state?: string; kind?: string; etag?: string; data: Record<string, unknown>};
type ConditionContext = {items: ConditionRow[]; records?: ConditionRow[]};

export const contractualConditionCategories: Record<string, string> = {
  technical: 'فني',
  records: 'سجلات',
  financial: 'مالي',
  custody: 'حيازة',
  regulatory: 'تنظيمي',
  commercial: 'تجاري',
  other: 'أخرى',
};

export const contractualConditionComparators: Record<string, string> = {
  lte: 'أقل أو يساوي',
  gte: 'أكبر أو يساوي',
  eq: 'يساوي',
  range: 'ضمن مجال',
  none: 'بدون مقارنة',
};

export const contractualConditionUnits: Record<string, string> = {
  flight_hours: 'ساعات طيران',
  flight_cycles: 'دورات',
  calendar_days: 'أيام تقويمية',
  calendar_months: 'أشهر تقويمية',
  count: 'عدد',
  currency: 'مبلغ',
  percent: 'نسبة',
  none: 'بدون',
};

export type ContractualConditionData = {
  contractId: string;
  contractReference: string;
  aircraftId: string;
  code: string;
  clause: string;
  title: string;
  description: string;
  category: string;
  comparator: string;
  threshold: number | null;
  thresholdMax: number | null;
  unit: string;
  evidenceRequired: boolean;
  waived: boolean;
  waiverReason: string;
  supersedesId: string | null;
  evidenceVersionIds: string[];
  evidenceSnapshot: unknown[];
  context?: unknown;
};

function text(value: unknown, label: string, max = 200, required = true) {
  if (value === null || value === undefined) value = '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw Error('تحقق من ' + label);
  return value.trim();
}

function amount(value: unknown, label: string) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number < 0 || number > LIMIT) throw Error('تحقق من ' + label);
  return Math.round(number * 100) / 100;
}

function normalizeThresholds(source: Record<string, unknown>) {
  const comparator = text(source.comparator || 'none', 'مقارنة الشرط', 20);
  if (!Object.prototype.hasOwnProperty.call(contractualConditionComparators, comparator)) throw Error('مقارنة شرط غير صالحة');
  const category = text(source.category || 'other', 'فئة الشرط', 20);
  if (!Object.prototype.hasOwnProperty.call(contractualConditionCategories, category)) throw Error('فئة شرط غير صالحة');
  const unit = text(source.unit || 'none', 'وحدة الشرط', 20);
  if (!Object.prototype.hasOwnProperty.call(contractualConditionUnits, unit)) throw Error('وحدة شرط غير صالحة');

  if (comparator === 'none') {
    if (unit !== 'none') throw Error('شرط بدون مقارنة يستخدم وحدة بدون');
    return {comparator, category, unit, threshold: null, thresholdMax: null};
  }
  if (unit === 'none') throw Error('شرط قابل للقياس يحتاج إلى وحدة');
  const threshold = amount(source.threshold, 'حد الشرط');
  let thresholdMax: number | null = null;
  if (comparator === 'range') {
    thresholdMax = amount(source.thresholdMax, 'الحد الأعلى للشرط');
    if (thresholdMax < threshold) throw Error('الحد الأعلى يجب أن يكون أكبر من الحد الأدنى');
  }
  return {comparator, category, unit, threshold, thresholdMax};
}

export function normalizeContractualCondition(raw: unknown, old: ConditionRow | null | undefined, c: ConditionContext, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات شرط تعاقدي غير صالحة');
  const source = raw as Record<string, unknown>;
  const dep = newDependencies();
  const contractId = text(source.contractId, 'عقد الإيجار', 100);
  const contract = dep.add('extension_items', (c.items || []).find((r) => r.id === contractId && r.kind === 'lease_contract'));
  if (contract.state !== 'approved') throw Error('الشروط تُسجل فقط لعقد إيجار معتمد');
  const aircraftId = String(contract.data.aircraftId || '');
  const plane = dep.add('records', (c.records || []).find((r: any) => r.kind === 'aircraft' && r.id === aircraftId));
  const oldData = old ? (old.data || {}) : null;
  if (oldData && (String(oldData.contractId) !== contractId || String(oldData.aircraftId) !== aircraftId)) throw Error('العقد والطائرة ثابتان بعد إنشاء الشرط');
  const code = text(source.code, 'رمز الشرط', 40);
  const existing = (c.items || []).filter((r) => r.kind === 'contractual_condition' && String(r.data?.contractId) === contractId);
  if (existing.some((r) => r.id !== old?.id && String(r.data?.code) === code)) throw Error('رمز الشرط مسجل بالفعل: ' + code);
  const clause = text(source.clause, 'البند/ال clause', 80);
  const title = text(source.title, 'عنوان الشرط', 200);
  const description = text(source.description || '', 'وصف الشرط', 2000, false);
  const thresholds = normalizeThresholds(source);
  const evidenceRequired = source.evidenceRequired === undefined ? true : !!source.evidenceRequired;
  const waived = !!source.waived;
  const waiverReason = waived ? text(source.waiverReason, 'سبب الإعفاء', 2000) : text(source.waiverReason || '', 'سبب الإعفاء', 2000, false);
  if (waived && waiverReason.length < 5) throw Error('سبب الإعفاء قصير جدًا');
  const supersedesIdRaw = source.supersedesId;
  let supersedesId: string | null = null;
  if (supersedesIdRaw !== null && supersedesIdRaw !== undefined && String(supersedesIdRaw).trim()) {
    supersedesId = text(supersedesIdRaw, 'الشرط المُلغى', 100);
    const target = (c.items || []).find((r) => r.id === supersedesId && r.kind === 'contractual_condition');
    if (!target) throw Error('الشرط المُلغى غير موجود');
    if (String(target.data?.contractId) !== contractId) throw Error('الشرط المُلغى يخص عقدًا آخر');
    if (target.id === old?.id) throw Error('لا يمكن إلغاء نفس الشرط');
  }
  const contractReference = String(contract.data.reference || contract.code || '').trim() || '—';
  const rawEvidence = Array.isArray(source.evidenceVersionIds) ? source.evidenceVersionIds : [];
  if (waived && !rawEvidence.length) throw Error('الإعفاء يتطلب شاهدًا منشورًا');
  return {
    checks: dep.checks,
    data: {
      contractId,
      contractReference,
      aircraftId,
      code,
      clause,
      title,
      description,
      category: thresholds.category,
      comparator: thresholds.comparator,
      threshold: thresholds.threshold,
      thresholdMax: thresholds.thresholdMax,
      unit: thresholds.unit,
      evidenceRequired,
      waived,
      waiverReason,
      supersedesId,
      evidenceVersionIds: rawEvidence,
      evidenceSnapshot: [],
    },
  };
}

export function validateContractualConditionData(raw: unknown): ContractualConditionData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات شرط تعاقدي غير صالحة');
  const d = raw as Record<string, unknown>;
  text(d.contractId, 'عقد الإيجار', 100);
  text(d.contractReference, 'مرجع العقد', 100);
  text(d.aircraftId, 'الطائرة', 100);
  text(d.code, 'رمز الشرط', 40);
  text(d.clause, 'البند/ال clause', 80);
  text(d.title, 'عنوان الشرط', 200);
  text(d.description || '', 'وصف الشرط', 2000, false);
  const category = String(d.category || '');
  if (!Object.prototype.hasOwnProperty.call(contractualConditionCategories, category)) throw Error('فئة شرط غير صالحة');
  const comparator = String(d.comparator || '');
  if (!Object.prototype.hasOwnProperty.call(contractualConditionComparators, comparator)) throw Error('مقارنة شرط غير صالحة');
  const unit = String(d.unit || '');
  if (!Object.prototype.hasOwnProperty.call(contractualConditionUnits, unit)) throw Error('وحدة شرط غير صالحة');
  if (comparator === 'none') {
    if (d.threshold !== null && d.threshold !== undefined && d.threshold !== '') throw Error('شرط بدون مقارنة لا يملك حدًا');
    if (d.thresholdMax !== null && d.thresholdMax !== undefined && d.thresholdMax !== '') throw Error('شرط بدون مقارنة لا يملك حدًا أعلى');
    if (unit !== 'none') throw Error('شرط بدون مقارنة يستخدم وحدة بدون');
  } else {
    const t = Number(d.threshold);
    if (!Number.isFinite(t) || t < 0 || t > LIMIT) throw Error('تحقق من حد الشرط');
    if (unit === 'none') throw Error('شرط قابل للقياس يحتاج إلى وحدة');
    if (comparator === 'range') {
      const max = Number(d.thresholdMax);
      if (!Number.isFinite(max) || max < t) throw Error('الحد الأعلى يجب أن يكون أكبر من الحد الأدنى');
    }
  }
  if (typeof d.evidenceRequired !== 'boolean') throw Error('متطلب الشاهد غير صالح');
  if (typeof d.waived !== 'boolean') throw Error('حالة الإعفاء غير صالحة');
  if (d.waived) {
    const reason = String(d.waiverReason || '');
    if (reason.trim().length < 5) throw Error('سبب الإعفاء قصير جدًا');
  }
  if (d.supersedesId !== null && d.supersedesId !== undefined && d.supersedesId !== '') text(d.supersedesId, 'الشرط المُلغى', 100);
  if (!Array.isArray(d.evidenceVersionIds)) throw Error('قائمة الأدلة غير صالحة');
  return d as unknown as ContractualConditionData;
}

export function contractualConditionsMatrix(rows: ConditionRow[], asOfDate = new Date().toISOString().slice(0, 10)) {
  const conditions = (rows || []).filter((r) => r.kind === 'contractual_condition');
  const supersededIds = new Set(conditions.map((r) => String(r.data?.supersedesId || '')).filter(Boolean));
  const matrix = conditions.map((r) => {
    const waived = !!r.data?.waived;
    const state = String(r.state || '');
    let status = 'pending';
    if (state === 'rejected') status = 'failed';
    else if (state === 'approved') status = waived ? 'waived' : 'compliant';
    else if (state === 'reviewed' || state === 'submitted') status = 'under_review';
    else if (supersededIds.has(r.id)) status = 'superseded';
    return {
      id: r.id,
      code: String(r.data?.code || r.code || ''),
      clause: String(r.data?.clause || ''),
      title: String(r.data?.title || ''),
      category: String(r.data?.category || 'other'),
      comparator: String(r.data?.comparator || 'none'),
      threshold: r.data?.threshold ?? null,
      thresholdMax: r.data?.thresholdMax ?? null,
      unit: String(r.data?.unit || 'none'),
      waived,
      waiverReason: String(r.data?.waiverReason || ''),
      evidenceRequired: !!r.data?.evidenceRequired,
      state,
      status,
      superseded: supersededIds.has(r.id),
      effective: true,
    };
  });
  const summary = {
    total: matrix.length,
    compliant: matrix.filter((r) => r.status === 'compliant').length,
    waived: matrix.filter((r) => r.status === 'waived').length,
    pending: matrix.filter((r) => r.status === 'pending' || r.status === 'under_review').length,
    failed: matrix.filter((r) => r.status === 'failed').length,
  };
  return {conditions: matrix, summary};
}

export function conditionMatrix(rows: ConditionRow[], asOfDate?: string) {
  return contractualConditionsMatrix(rows, asOfDate);
}

export function evaluateContractualConditions(rows: ConditionRow[], asOfDate?: string) {
  return contractualConditionsMatrix(rows, asOfDate);
}

// Aliases for compatibility with alternate naming.
export const normalizeCondition = normalizeContractualCondition;
export const normalizeContractualConditionRecord = normalizeContractualCondition;
export const validateConditionData = validateContractualConditionData;
export const contractualConditionMatrix = contractualConditionsMatrix;
export const conditionsMatrix = contractualConditionsMatrix;
export const contractualConditionKind = 'contractual_condition';
export const contractualConditionsKind = 'contractual_condition';
