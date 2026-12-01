import {newDependencies} from './domain';
import {leaseSettlementPeriods} from './lease';

// Lessor maintenance-reserve statements (0.61.0).
// A settlement records what the lessor claimed and credited for one contract period;
// the system-accrued amount and the variance are derived at read time from the flight
// journal, never stored, so a statement can never overwrite the recorded usage.
const LIMIT = 1e12;
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

type SettlementRow = {id: string; code: string; state?: string; kind?: string; data: {contractId?: unknown; periodIndex?: unknown; aircraftId?: unknown}};
type SettlementContext = {items: SettlementRow[]};

function text(value: unknown, label: string, max = 200, required = true) {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw Error('تحقق من ' + label);
  return value.trim();
}

function day(value: unknown, label: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1900 || new Date(value + 'T00:00:00.000Z').toISOString().slice(0, 10) !== value) throw Error('تحقق من ' + label + ' بصيغة YYYY-MM-DD');
  return value;
}

function amount(value: unknown, label: string) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number < 0 || number > LIMIT) throw Error('تحقق من ' + label);
  return round(number);
}

const todayISO = (now: number) => new Date(now).toISOString().slice(0, 10);

// Structural contract shared by the record normalizer and the backup reader.
export function validateLeaseSettlementData(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات تسوية الاحتياطي غير صالحة');
  const source = raw as Record<string, unknown>;
  const contractId = text(source.contractId, 'عقد الإيجار', 100);
  const periodIndex = Number(source.periodIndex);
  if (!Number.isInteger(periodIndex) || periodIndex < 0 || periodIndex > 239) throw Error('فترة التسوية غير صالحة');
  const statementReference = text(source.statementReference, 'مرجع كشف المؤجر', 100);
  const statementDate = day(source.statementDate, 'تاريخ كشف المؤجر');
  const claimed = amount(source.claimed, 'المبلغ المطالب به في الكشف');
  const credited = source.credited === '' || source.credited === null || source.credited === undefined ? 0 : amount(source.credited, 'الائتمان المسجل من المؤجر');
  if (credited > claimed) throw Error('الائتمان المسجل يتجاوز المطالبة في الكشف');
  return {contractId, periodIndex, statementReference, statementDate, claimed, credited, note: text(source.note || '', 'ملاحظات التسوية', 1000, false)};
}

export function normalizeLeaseSettlement(raw: unknown, old: SettlementRow | null | undefined, c: SettlementContext, now = Date.now()) {
  const dep = newDependencies();
  const data = validateLeaseSettlementData(raw);
  const contract = dep.add('extension_items', c.items.find((r) => r.id === data.contractId && r.kind === 'lease_contract'));
  if (contract.state !== 'approved') throw Error('لا تُسجل تسويات الاحتياطي إلا لعقد إيجار معتمد');
  if (old && (old.data.contractId !== data.contractId || old.data.periodIndex !== data.periodIndex)) throw Error('العقد وفترة التسوية ثابتان بعد الإنشاء');
  const period = leaseSettlementPeriods(contract.data)[data.periodIndex];
  if (!period) throw Error('فترة التسوية خارج نافذة عقد الإيجار');
  const today = todayISO(now);
  if (data.statementDate < period.from) throw Error('تاريخ كشف المؤجر قبل بداية الفترة');
  if (data.statementDate > today) throw Error('تاريخ كشف المؤجر لا يتجاوز اليوم');
  if (period.to >= today) throw Error('تُسجل تسوية الفترة بعد نهايتها (' + period.to + ') حتى تُطابق على استحقاق مكتمل');
  const clash = c.items.find((r) => r.id !== old?.id && r.kind === 'lease_settlement' && r.data.contractId === data.contractId && Number(r.data.periodIndex) === data.periodIndex);
  if (clash) throw Error('تسوية هذه الفترة مسجلة بالفعل: ' + clash.code + ' — عدّل السجل القائم بدل إنشاء تسوية ثانية');
  return {
    checks: dep.checks,
    data: {
      ...data,
      aircraftId: contract.data.aircraftId,
      periodFrom: period.from,
      periodTo: period.to,
      periodDue: period.dueDate,
    },
  };
}
