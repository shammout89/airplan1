import {newDependencies} from './domain';
import {leaseAccrual} from './lease';
import {completeMonths} from './lease';

// End-of-lease redelivery settlement: compensation, deductions, credits, sign-off.
// Stored as controlled kind `redelivery_settlement` in extension_items.

const LIMIT = 1e12;
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

function text(value: unknown, label: string, max = 200, required = true) {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw Error('تحقق من ' + label);
  return value.trim();
}
function day(value: unknown, label: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1900 || new Date(value + 'T00:00:00.000Z').toISOString().slice(0, 10) !== value) throw Error('تحقق من ' + label + ' بصيغة YYYY-MM-DD');
  return value;
}
function amount(value: unknown, label: string, min = 0, max = LIMIT) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number < min || number > max) throw Error('تحقق من ' + label);
  return round(number);
}
function blank(value: unknown) { return value === '' || value === null || value === undefined; }

export const redeliveryDeductionCodes: Record<string, string> = {
  condition_unmet: 'شرط إرجاع غير محقق',
  damage: 'ضرر / إصلاح مطلوب',
  missing_records: 'سجلات ناقصة',
  other: 'أخرى',
};

export const redeliveryCreditCodes: Record<string, string> = {
  overpaid_reserve: 'احتياطي مدفوع زائد',
  unused_reserve: 'احتياطي غير مستخدم',
  other: 'أخرى',
};

export function validateRedeliverySettlementData(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات تسوية الإرجاع غير صالحة');
  const d = raw as Record<string, unknown>;
  const aircraftId = text(d.aircraftId, 'الطائرة', 100);
  const contractId = text(d.contractId, 'عقد الإيجار', 100);
  const redeliveryDate = day(d.redeliveryDate, 'تاريخ إعادة التسليم الفعلي');
  const openingBalance = blank(d.openingBalance) ? 0 : amount(d.openingBalance, 'رصيد افتتاحي', 0);
  const compensation = blank(d.compensation) ? 0 : amount(d.compensation, 'تعويض', 0);
  // Deductions
  if (!Array.isArray(d.deductions)) throw Error('قائمة الخصومات غير صالحة');
  const deductions = (d.deductions as unknown[]).map((line: unknown) => {
    const rec = (line && typeof line === 'object' && !Array.isArray(line)) ? (line as Record<string, unknown>) : {};
    const code = String(rec.code || '');
    if (!Object.prototype.hasOwnProperty.call(redeliveryDeductionCodes, code)) throw Error('نوع خصم غير صالح');
    const description = text(rec.description || '', 'وصف الخصم', 200, false);
    const amt = amount(rec.amount, 'مبلغ الخصم', 0);
    return {code, description, amount: amt};
  });
  // Credits
  if (!Array.isArray(d.credits)) throw Error('قائمة الاعتمادات غير صالحة');
  const credits = (d.credits as unknown[]).map((line: unknown) => {
    const rec = (line && typeof line === 'object' && !Array.isArray(line)) ? (line as Record<string, unknown>) : {};
    const code = String(rec.code || '');
    if (!Object.prototype.hasOwnProperty.call(redeliveryCreditCodes, code)) throw Error('نوع اعتماد غير صالح');
    const description = text(rec.description || '', 'وصف الاعتماد', 200, false);
    const amt = amount(rec.amount, 'مبلغ الاعتماد', 0);
    return {code, description, amount: amt};
  });
  const notes = text(d.notes || '', 'ملاحظات', 2000, false);
  return {aircraftId, contractId, redeliveryDate, openingBalance, compensation, deductions, credits, notes};
}

interface RedeliveryContext { records: any[]; items: any[]; planning: any[]; flights: any[] }

export function normalizeRedeliverySettlement(raw: unknown, old: unknown, c: RedeliveryContext) {
  const dep = newDependencies();
  const data = validateRedeliverySettlementData(raw);
  const plane = dep.add('records', (c.records || []).find((p: any) => p.kind === 'aircraft' && p.id === data.aircraftId));
  if (plane.data.profileStatus !== 'verified') throw Error('أكمل بطاقة الطائرة والتحقق منها');
  const contract = dep.add('extension_items', (c.items || []).find((r: any) => r.id === data.contractId && r.kind === 'lease_contract'));
  if (contract.state !== 'approved') throw Error('تسوية الإرجاع تتطلب عقد إيجار معتمد');
  if (contract.data.aircraftId !== plane.id) throw Error('طائرة التسوية لا تطابق عقد الإيجار');
  if (data.redeliveryDate < contract.data.accrualStart) throw Error('تاريخ الإرجاع قبل بداية التراكم');
  const oldRecord = (old && typeof old === 'object' && !Array.isArray(old)) ? (old as {id?: string; data?: Record<string, unknown>}) : null;
  if (oldRecord && (oldRecord.data?.aircraftId !== plane.id || oldRecord.data?.contractId !== data.contractId)) throw Error('الطائرة والعقد ثابتان بعد الإنشاء');
  // Derive compensation from the lease contract at the redelivery date.
  let derivedCompensation = 0;
  try {
    const accrual = leaseAccrual(contract, c, Date.parse(data.redeliveryDate + 'T23:59:59.999Z'));
    derivedCompensation = Number(accrual?.totals?.projectedAtRedelivery ?? accrual?.totals?.accrued ?? 0);
    if (!Number.isFinite(derivedCompensation)) derivedCompensation = 0;
  } catch {
    derivedCompensation = 0;
  }
  const compensation = round(derivedCompensation);
  // Compute net
  const deductionsTotal = round(data.deductions.reduce((n: number, d: any) => n + d.amount, 0));
  const creditsTotal = round(data.credits.reduce((n: number, cr: any) => n + cr.amount, 0));
  const net = round(compensation + deductionsTotal - creditsTotal + data.openingBalance);
  const enriched = {...data, compensation, deductionsTotal, creditsTotal, net};
  return {checks: dep.checks, data: {...enriched, aircraftId: plane.id}};
}

export function redeliverySettlementPortfolio(rows: unknown, c: RedeliveryContext, now = Date.now()) {
  const list = Array.isArray(rows) ? (rows as any[]) : [];
  const all = list.filter((r: any) => r.kind === 'redelivery_settlement');
  const approved = all.filter((r: any) => r.state === 'approved');
  const items = all.map((r: any) => ({...r.data, id: r.id, code: r.code, state: r.state, etag: r.etag}));
  const approvedItems = approved.map((r: any) => r.data);
  const total = (key: string) => approvedItems.length ? round(approvedItems.reduce((n: number, r: any) => n + Number(r[key] || 0), 0)) : 0;
  return {
    asOf: new Date(now).toISOString(),
    items,
    totals: {records: approvedItems.length, net: total('net'), compensation: total('compensation'), deductions: total('deductionsTotal'), credits: total('creditsTotal')},
  };
}
