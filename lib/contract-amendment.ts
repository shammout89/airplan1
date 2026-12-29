import {newDependencies} from './domain';

// Contract and amendment version control (supplemental S-06).
// Each amendment is a controlled record on the existing three-stage approval path.
// Amendments never edit the approved contract; they record the new clause versions
// that take effect on a stated date.

const LIMIT = 1e12;
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

type AmendmentRow = {id: string; code: string; state?: string; kind?: string; etag?: string; data: Record<string, unknown>};
type AmendmentContext = {items: AmendmentRow[]; records?: AmendmentRow[]};

export const contractAmendmentTypes: Record<string, string> = {
  amendment: 'تعديل',
  extension: 'تمديد',
  side_letter: 'خطاب جانبي',
  restatement: 'إعادة صياغة',
};

export const contractAmendmentTypeKeys = Object.keys(contractAmendmentTypes);

export type ContractAmendmentClause = {
  clause: string;
  version: string;
  text: string;
  previousText: string;
};

export type ContractAmendmentData = {
  contractId: string;
  contractReference: string;
  aircraftId: string;
  reference: string;
  amendmentType: string;
  version: number;
  baseContractEtag: string;
  previousAmendmentId: string | null;
  previousAmendmentEtag: string;
  effectiveDate: string;
  signedDate: string;
  title: string;
  summary: string;
  clauses: ContractAmendmentClause[];
  notes: string;
  evidenceVersionIds: string[];
  evidenceSnapshot: unknown[];
  context?: unknown;
};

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

function normalizeClauses(raw: unknown): ContractAmendmentClause[] {
  if (!Array.isArray(raw) || !raw.length || raw.length > 100) throw Error('بنود التعديل غير صالحة');
  const clauses: ContractAmendmentClause[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw Error('بند تعديل غير صالح');
    const source = item as Record<string, unknown>;
    const clause = text(source.clause, 'رقم/عنوان البند', 80);
    if (seen.has(clause)) throw Error('بند مكرر في التعديل: ' + clause);
    seen.add(clause);
    const version = text(source.version, 'نسخة البند', 40);
    const clauseText = text(source.text, 'نص البند', 8000);
    const previousText = text(source.previousText || '', 'النص السابق للبند', 8000, false);
    clauses.push({clause, version, text: clauseText, previousText});
  }
  return clauses;
}

export function normalizeContractAmendment(raw: unknown, old: AmendmentRow | null | undefined, c: AmendmentContext, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات تعديل العقد غير صالحة');
  const source = raw as Record<string, unknown>;
  const dep = newDependencies();
  const contractId = text(source.contractId, 'عقد الإيجار', 100);
  const contract = dep.add('extension_items', (c.items || []).find((r) => r.id === contractId && r.kind === 'lease_contract'));
  if (contract.state !== 'approved') throw Error('التعديلات تُسجل فقط لعقد إيجار معتمد');
  const aircraftId = String(contract.data.aircraftId || '');
  const plane = dep.add('records', (c.records || []).find((r: any) => r.kind === 'aircraft' && r.id === aircraftId));
  const oldData = old ? (old.data || {}) : null;
  if (oldData && (String(oldData.contractId) !== contractId || String(oldData.aircraftId) !== aircraftId)) throw Error('العقد والطائرة ثابتان بعد إنشاء التعديل');
  const existing = (c.items || []).filter((r) => r.kind === 'contract_amendment' && String(r.data?.contractId) === contractId);
  const reference = text(source.reference, 'مرجع التعديل', 100);
  if (existing.some((r) => r.id !== old?.id && String(r.data?.reference) === reference)) throw Error('مرجع التعديل مسجل بالفعل: ' + reference);
  const amendmentType = text(source.amendmentType || 'amendment', 'نوع التعديل', 40);
  if (!Object.prototype.hasOwnProperty.call(contractAmendmentTypes, amendmentType)) throw Error('نوع تعديل غير صالح');
  const effectiveDate = day(source.effectiveDate, 'تاريخ سريان التعديل');
  const signedDate = day(source.signedDate, 'تاريخ توقيع التعديل', false);
  const title = text(source.title, 'عنوان التعديل', 200);
  const summary = text(source.summary || '', 'ملخص التعديل', 2000, false);
  const clauses = normalizeClauses(source.clauses);
  const notes = text(source.note || source.notes || '', 'ملاحظات التعديل', 2000, false);
  let version: number;
  if (oldData) {
    version = Number(oldData.version);
    if (!Number.isInteger(version) || version < 1) throw Error('نسخة تعديل غير صالحة');
  } else {
    const maxVersion = existing.reduce((max, r) => Math.max(max, Number(r.data?.version) || 0), 0);
    version = maxVersion + 1;
  }
  const baseContractEtag = oldData ? String(oldData.baseContractEtag || '') : String(contract.etag || '');
  if (!baseContractEtag) throw Error('بصمة العقد الأساسي غير صالحة');
  const approvedAmendments = existing.filter((r) => r.state === 'approved' && r.id !== old?.id).sort((a, b) => (Number(a.data?.version) || 0) - (Number(b.data?.version) || 0));
  const previous = approvedAmendments.length ? approvedAmendments[approvedAmendments.length - 1] : null;
  const previousAmendmentId = oldData ? (oldData.previousAmendmentId === null || oldData.previousAmendmentId === undefined ? null : String(oldData.previousAmendmentId)) : (previous ? previous.id : null);
  const previousAmendmentEtag = oldData ? String(oldData.previousAmendmentEtag || '') : String(previous?.etag || '');
  const contractReference = String(contract.data.reference || contract.code || '').trim() || '—';
  const rawEvidence = Array.isArray(source.evidenceVersionIds) ? source.evidenceVersionIds : [];
  return {
    checks: dep.checks,
    data: {
      contractId,
      contractReference,
      aircraftId,
      reference,
      amendmentType,
      version,
      baseContractEtag,
      previousAmendmentId,
      previousAmendmentEtag,
      effectiveDate,
      signedDate,
      title,
      summary,
      clauses,
      notes,
      evidenceVersionIds: rawEvidence,
      evidenceSnapshot: [],
    },
  };
}

export function validateContractAmendmentData(raw: unknown): ContractAmendmentData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات تعديل العقد غير صالحة');
  const d = raw as Record<string, unknown>;
  text(d.contractId, 'عقد الإيجار', 100);
  text(d.contractReference, 'مرجع العقد', 100);
  text(d.aircraftId, 'الطائرة', 100);
  text(d.reference, 'مرجع التعديل', 100);
  const amendmentType = String(d.amendmentType || '');
  if (!Object.prototype.hasOwnProperty.call(contractAmendmentTypes, amendmentType)) throw Error('نوع تعديل غير صالح');
  const version = Number(d.version);
  if (!Number.isInteger(version) || version < 1 || version > 10000) throw Error('نسخة تعديل غير صالحة');
  text(d.baseContractEtag, 'بصمة العقد الأساسي', 200);
  if (d.previousAmendmentId !== null && d.previousAmendmentId !== undefined) text(d.previousAmendmentId, 'التعديل السابق', 100);
  text(d.previousAmendmentEtag || '', 'بصمة التعديل السابق', 200, false);
  day(d.effectiveDate, 'تاريخ سريان التعديل');
  day(d.signedDate, 'تاريخ توقيع التعديل', false);
  text(d.title, 'عنوان التعديل', 200);
  text(d.summary || '', 'ملخص التعديل', 2000, false);
  if (!Array.isArray(d.clauses) || !d.clauses.length || d.clauses.length > 100) throw Error('بنود التعديل غير صالحة');
  for (const item of d.clauses as unknown[]) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw Error('بند تعديل غير صالح');
    const c = item as Record<string, unknown>;
    text(c.clause, 'رقم/عنوان البند', 80);
    text(c.version, 'نسخة البند', 40);
    text(c.text, 'نص البند', 8000);
    text(c.previousText || '', 'النص السابق للبند', 8000, false);
  }
  text(d.notes || '', 'ملاحظات التعديل', 2000, false);
  if (!Array.isArray(d.evidenceVersionIds)) throw Error('قائمة الأدلة غير صالحة');
  return d as unknown as ContractAmendmentData;
}

export function contractAmendmentTimeline(rows: AmendmentRow[], asOfDate = new Date().toISOString().slice(0, 10)) {
  const amendments = (rows || [])
    .filter((r) => r.kind === 'contract_amendment')
    .slice()
    .sort((a, b) => (Number(a.data?.version) || 0) - (Number(b.data?.version) || 0));
  const approved = amendments.filter((r) => r.state === 'approved');
  const timeline = approved.map((r) => ({
    id: r.id,
    version: Number(r.data?.version) || 0,
    reference: String(r.data?.reference || r.code || ''),
    amendmentType: String(r.data?.amendmentType || 'amendment'),
    effectiveDate: String(r.data?.effectiveDate || ''),
    signedDate: String(r.data?.signedDate || ''),
    title: String(r.data?.title || ''),
    effective: String(r.data?.effectiveDate || '') <= asOfDate,
    clauses: Array.isArray(r.data?.clauses) ? r.data.clauses : [],
  }));
  const current = [...timeline].filter((r) => r.effective).sort((a, b) => b.version - a.version)[0] || null;
  return {amendments: timeline, currentVersion: current ? current.version : 0, current, future: timeline.filter((r) => !r.effective)};
}

export function contractVersionAsOf(rows: AmendmentRow[], asOfDate = new Date().toISOString().slice(0, 10)) {
  return contractAmendmentTimeline(rows, asOfDate);
}

// Aliases for compatibility with alternate naming.
export const normalizeAmendment = normalizeContractAmendment;
export const validateAmendmentData = validateContractAmendmentData;
export const amendmentTimeline = contractAmendmentTimeline;
export const contractAmendmentsTimeline = contractAmendmentTimeline;
export const contractAmendmentKind = 'contract_amendment';
export const contractAmendmentsKind = 'contract_amendment';
