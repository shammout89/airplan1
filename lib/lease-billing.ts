import {newDependencies} from './domain';
import {leaseBillingMethods, leasePaymentMethods} from './lease-view';

// 0.73.0 — P0-1 lease billing schedule, invoices, payments and statement totals.
// Pure validation/calculation module: no server bindings, safe for API, backup and UI.
const DAY = 86400000;
const LIMIT = 1e12;
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;
const blank = (value: unknown) => value === '' || value === null || value === undefined;
const startOf = (date: string) => Date.parse(date + 'T00:00:00.000Z');
const endOf = (date: string) => Date.parse(date + 'T23:59:59.999Z');
const isoDay = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);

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
  return round(number, 4);
}
function integer(value: unknown, label: string, min: number, max: number) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isInteger(number) || number < min || number > max) throw Error('تحقق من ' + label);
  return number;
}
function addDays(date: string, days: number) {
  return isoDay(startOf(date) + days * DAY);
}
function addMonths(date: string, months: number) {
  const [year, month, dayOfMonth] = date.split('-').map(Number);
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12), m = total % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(dayOfMonth, last))).toISOString().slice(0, 10);
}

export type LeaseBilling = {
  currency: string; method: string; monthlyRent: number; hourlyRate: number; cycleRate: number;
  overrunHours: number; overrunCycles: number; escalationPct: number; paymentTermsDays: number;
  graceDays: number; lateFeePct: number; fxRate: number;
};

export function defaultLeaseBilling(): LeaseBilling {
  return {currency: 'USD', method: 'fixed', monthlyRent: 0, hourlyRate: 0, cycleRate: 0, overrunHours: 0, overrunCycles: 0, escalationPct: 0, paymentTermsDays: 30, graceDays: 0, lateFeePct: 0, fxRate: 1};
}

export function validateLeaseBilling(raw: unknown): LeaseBilling {
  if (raw === undefined || raw === null || raw === '') return defaultLeaseBilling();
  if (typeof raw !== 'object' || Array.isArray(raw)) throw Error('شروط فوترة عقد الإيجار غير صالحة');
  const d = raw as Record<string, unknown>;
  const currency = text(d.currency || 'USD', 'عملة الفوترة', 3).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw Error('عملة الفوترة يجب أن تكون رمزًا من ثلاثة أحرف');
  const method = String(d.method || 'fixed');
  if (!Object.prototype.hasOwnProperty.call(leaseBillingMethods, method)) throw Error('طريقة فوترة الإيجار غير صالحة');
  const monthlyRent = blank(d.monthlyRent) ? 0 : amount(d.monthlyRent, 'الإيجار الشهري الثابت', 0);
  const hourlyRate = blank(d.hourlyRate) ? 0 : amount(d.hourlyRate, 'معدل ساعة الطيران PBH', 0);
  const cycleRate = blank(d.cycleRate) ? 0 : amount(d.cycleRate, 'معدل دورة الطيران PBH', 0);
  const overrunHours = blank(d.overrunHours) ? 0 : amount(d.overrunHours, 'حد الساعات المشمولة', 0);
  const overrunCycles = blank(d.overrunCycles) ? 0 : amount(d.overrunCycles, 'حد الدورات المشمولة', 0);
  const escalationPct = blank(d.escalationPct) ? 0 : amount(d.escalationPct, 'نسبة التصعيد السنوي', 0, 100);
  const paymentTermsDays = blank(d.paymentTermsDays) ? 30 : integer(d.paymentTermsDays, 'مهلة السداد بالأيام', 0, 365);
  const graceDays = blank(d.graceDays) ? 0 : integer(d.graceDays, 'مهلة السماح بالأيام', 0, 365);
  const lateFeePct = blank(d.lateFeePct) ? 0 : amount(d.lateFeePct, 'نسبة غرامة التأخير', 0, 100);
  const fxRate = blank(d.fxRate) ? 1 : amount(d.fxRate, 'سعر الصرف للعملة الأساسية', 0.000001, 1e6);
  return {currency, method, monthlyRent, hourlyRate, cycleRate, overrunHours, overrunCycles, escalationPct, paymentTermsDays, graceDays, lateFeePct, fxRate};
}

export function leaseBillingPeriods(data: {accrualStart?: string; redeliveryDate?: string}) {
  const start = data?.accrualStart, end = data?.redeliveryDate;
  const periods: {index: number; from: string; to: string}[] = [];
  if (!start || !end || end < start) return periods;
  for (let index = 0; index < 240; index++) {
    const from = index === 0 ? start : addMonths(start, index);
    if (from > end) break;
    const boundary = addMonths(start, index + 1);
    const to = addDays(boundary, -1) > end ? end : addDays(boundary, -1);
    periods.push({index, from, to});
    if (to >= end) break;
  }
  return periods;
}

export function completeYears(from: string, toDate: string) {
  const start = new Date(startOf(from)), end = new Date(startOf(toDate));
  if (!Number.isFinite(end.getTime()) || end.getTime() < start.getTime()) return 0;
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  if (end.getUTCDate() < start.getUTCDate()) months -= 1;
  return Math.max(0, Math.floor(months / 12));
}

interface BillingFlight {aircraft_id?: string; departure?: unknown; data?: Record<string, unknown>}
interface BillingContext {items: any[]; records?: any[]; flights?: BillingFlight[]}
interface InvoicePayment {id: string; date: string; amount: number; method: string; reference: string; note: string}

function validatePayments(raw: unknown, total: number, invoiceDate: string, today: string) {
  if (!Array.isArray(raw)) throw Error('سجل دفعات الفاتورة غير صالح');
  const payments: InvoicePayment[] = raw.map((line: unknown) => {
    if (!line || typeof line !== 'object' || Array.isArray(line)) throw Error('دفعة فاتورة غير صالحة');
    const rec = line as Record<string, unknown>;
    const date = day(rec.date, 'تاريخ الدفعة');
    if (date > today) throw Error('تاريخ الدفعة لا يتجاوز اليوم');
    if (date < invoiceDate) throw Error('تاريخ الدفعة قبل تاريخ الفاتورة');
    const value = amount(rec.amount, 'مبلغ الدفعة', 0.000001);
    const method = String(rec.method || 'bank_transfer');
    if (!Object.prototype.hasOwnProperty.call(leasePaymentMethods, method)) throw Error('طريقة الدفع غير صالحة');
    const reference = text(rec.reference, 'مرجع الدفعة', 100);
    const note = text(rec.note || '', 'ملاحظة الدفعة', 300, false);
    const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `pay-${date}-${reference}`.slice(0, 120);
    return {id, date, amount: value, method, reference, note};
  });
  const paid = round(payments.reduce((sum, p) => sum + p.amount, 0), 2);
  if (paid > total + 0.005) throw Error('مجموع الدفعات يتجاوز إجمالي الفاتورة');
  if (new Set(payments.map((p) => p.id)).size !== payments.length) throw Error('مرجع دفعة مكرر في الفاتورة');
  return payments;
}

export function validateLeaseInvoiceData(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات فاتورة الإيجار غير صالحة');
  const d = raw as Record<string, unknown>;
  const contractId = text(d.contractId, 'عقد الإيجار', 100);
  const aircraftId = text(d.aircraftId, 'الطائرة', 100);
  const periodIndex = integer(d.periodIndex, 'فترة الفوترة', 0, 239);
  const periodFrom = day(d.periodFrom, 'بداية فترة الفوترة');
  const periodTo = day(d.periodTo, 'نهاية فترة الفوترة');
  if (periodTo < periodFrom) throw Error('نهاية فترة الفوترة قبل بدايتها');
  const invoiceDate = day(d.invoiceDate, 'تاريخ الفاتورة');
  const dueDate = day(d.dueDate, 'تاريخ استحقاق الفاتورة');
  if (dueDate < invoiceDate) throw Error('تاريخ استحقاق الفاتورة قبل تاريخها');
  const currency = text(d.currency, 'عملة الفاتورة', 3).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw Error('عملة الفاتورة غير صالحة');
  const fxRate = amount(d.fxRate, 'سعر الصرف', 0.000001, 1e6);
  const method = String(d.method || '');
  if (!Object.prototype.hasOwnProperty.call(leaseBillingMethods, method)) throw Error('طريقة فوترة الفاتورة غير صالحة');
  const monthlyRent = amount(d.monthlyRent ?? 0, 'الإيجار الشهري', 0);
  const escalationPct = amount(d.escalationPct ?? 0, 'نسبة التصعيد', 0, 100);
  const hours = amount(d.hours ?? 0, 'ساعات الفترة', 0);
  const cycles = amount(d.cycles ?? 0, 'دورات الفترة', 0);
  const baseRent = amount(d.baseRent ?? 0, 'الإيجار الأساسي', 0);
  const usageCharge = amount(d.usageCharge ?? 0, 'قيمة الاستخدام', 0);
  const overrunCharge = amount(d.overrunCharge ?? 0, 'قيمة التجاوز', 0);
  const adjustment = amount(d.adjustment ?? 0, 'تسوية الفاتورة', -LIMIT);
  const subtotal = amount(d.subtotal ?? 0, 'إجمالي الفاتورة قبل الدفع', 0);
  const total = amount(d.total ?? 0, 'إجمالي الفاتورة', 0.000001);
  if (Math.abs(round(baseRent + usageCharge + overrunCharge + adjustment, 2) - subtotal) > 0.005) throw Error('إجمالي بنود الفاتورة لا يطابق مجموعها');
  if (Math.abs(subtotal - total) > 0.005) throw Error('إجمالي الفاتورة لا يطابق بنودها');
  const paymentTermsDays = integer(d.paymentTermsDays ?? 30, 'مهلة السداد', 0, 365);
  const graceDays = integer(d.graceDays ?? 0, 'مهلة السماح', 0, 365);
  const lateFeePct = amount(d.lateFeePct ?? 0, 'نسبة غرامة التأخير', 0, 100);
  const payments = validatePayments(Array.isArray(d.payments) ? d.payments : [], total, invoiceDate, '9999-12-31');
  const paid = round(payments.reduce((sum, p) => sum + p.amount, 0), 2);
  const balance = round(total - paid, 2);
  const note = text(d.note || '', 'ملاحظات الفاتورة', 1000, false);
  const adjustmentNote = text(d.adjustmentNote || '', 'بيان التسوية', 300, false);
  const overrunHours = amount(d.overrunHours ?? 0, 'حد الساعات المشمولة', 0);
  const overrunCycles = amount(d.overrunCycles ?? 0, 'حد الدورات المشمولة', 0);
  return {contractId, aircraftId, periodIndex, periodFrom, periodTo, invoiceDate, dueDate, currency, fxRate, method, monthlyRent, escalationPct, hours, cycles, overrunHours, overrunCycles, baseRent, usageCharge, overrunCharge, adjustment, adjustmentNote, subtotal, total, paymentTermsDays, graceDays, lateFeePct, payments, paid, balance, note};
}

export function calculateLeaseInvoice(contract: any, ctx: BillingContext, periodIndex: number, adjustment: number, invoiceDate: string) {
  const data = contract?.data || {};
  const billing = validateLeaseBilling(data.billing);
  const periods = leaseBillingPeriods(data);
  const period = periods[periodIndex];
  if (!period) throw Error('فترة الفوترة خارج نطاق عقد الإيجار');
  const flights = (ctx?.flights || []).filter((f) => f.aircraft_id === data.aircraftId && Date.parse(String(f.data?.departure || f.departure || '')) >= startOf(period.from) && Date.parse(String(f.data?.departure || f.departure || '')) <= endOf(period.to));
  const hours = round(flights.reduce((sum, f) => sum + Number(f.data?.durationMinutes || 0) / 60, 0), 4);
  const cycles = round(flights.reduce((sum, f) => sum + Number(f.data?.cycles || 0), 0), 4);
  const years = completeYears(String(data.accrualStart), period.from);
  const factor = Math.pow(1 + billing.escalationPct / 100, years);
  const escalationPct = round((factor - 1) * 100, 4);
  const fullEnd = addDays(addMonths(period.from, 1), -1);
  const expectedDays = Math.round((startOf(fullEnd) - startOf(period.from)) / DAY) + 1;
  const actualDays = Math.round((startOf(period.to) - startOf(period.from)) / DAY) + 1;
  const proration = period.to < fullEnd ? actualDays / expectedDays : 1;
  const baseRent = round(billing.monthlyRent * factor * proration, 2);
  const usageCharge = billing.method === 'pbh' ? round(hours * billing.hourlyRate + cycles * billing.cycleRate, 2) : 0;
  const overrunCharge = billing.method === 'fixed_overrun'
    ? round(Math.max(0, hours - billing.overrunHours) * billing.hourlyRate + Math.max(0, cycles - billing.overrunCycles) * billing.cycleRate, 2)
    : 0;
  const subtotal = round(baseRent + usageCharge + overrunCharge + adjustment, 2);
  if (subtotal <= 0) throw Error('إجمالي الفاتورة يجب أن يكون أكبر من صفر');
  return {
    contractId: contract.id, aircraftId: data.aircraftId, periodIndex, periodFrom: period.from, periodTo: period.to,
    invoiceDate, dueDate: addDays(invoiceDate, billing.paymentTermsDays), currency: billing.currency, fxRate: billing.fxRate, method: billing.method,
    monthlyRent: billing.monthlyRent, escalationPct, hours, cycles, overrunHours: billing.overrunHours, overrunCycles: billing.overrunCycles,
    baseRent, usageCharge, overrunCharge, adjustment: round(adjustment, 2), subtotal, total: subtotal,
    paymentTermsDays: billing.paymentTermsDays, graceDays: billing.graceDays, lateFeePct: billing.lateFeePct,
  };
}

export function normalizeLeaseInvoice(raw: unknown, old: unknown, c: unknown, strict = false, now = Date.now()) {
  const ctx = c as BillingContext;
  const dep = newDependencies();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات فاتورة الإيجار غير صالحة');
  const d = raw as Record<string, unknown>;
  const contractId = text(d.contractId, 'عقد الإيجار', 100);
  const periodIndex = integer(d.periodIndex, 'فترة الفوترة', 0, 239);
  const contract = dep.add('extension_items', ctx.items.find((r) => r.id === contractId && r.kind === 'lease_contract'));
  if (contract.state !== 'approved') throw Error('لا تُصدر فواتير الإيجار إلا لعقد إيجار معتمد');
  const oldRecord = (old && typeof old === 'object' && !Array.isArray(old)) ? (old as {id?: string; state?: string; data?: Record<string, unknown>}) : null;
  if (oldRecord && (String(oldRecord.data?.contractId) !== contractId || Number(oldRecord.data?.periodIndex) !== periodIndex)) throw Error('العقد وفترة الفوترة ثابتان بعد الإنشاء');
  const periods = leaseBillingPeriods(contract.data);
  const period = periods[periodIndex];
  if (!period) throw Error('فترة الفوترة خارج نطاق عقد الإيجار');
  const today = isoDay(now);
  const invoiceDate = d.invoiceDate ? day(d.invoiceDate, 'تاريخ الفاتورة') : today;
  if (invoiceDate > today) throw Error('تاريخ الفاتورة لا يتجاوز اليوم');
  if (strict && now < startOf(period.from)) throw Error('لا تُعتمد فاتورة فترة لم تبدأ بعد');
  const clash = ctx.items.find((r) => r.id !== oldRecord?.id && r.kind === 'lease_invoice' && r.state !== 'rejected' && String(r.data?.contractId) === contractId && Number(r.data?.periodIndex) === periodIndex);
  if (clash) throw Error('فاتورة هذه الفترة مسجلة بالفعل: ' + clash.code + ' — عدّل الفاتورة القائمة بدل إنشاء فاتورة ثانية');
  const adjustment = blank(d.adjustment) ? 0 : amount(d.adjustment, 'تسوية الفاتورة', -LIMIT);
  const adjustmentNote = text(d.adjustmentNote || '', 'بيان التسوية', 300, false);
  const note = text(d.note || '', 'ملاحظات الفاتورة', 1000, false);
  const computed = calculateLeaseInvoice(contract, ctx, periodIndex, adjustment, invoiceDate);
  const rawPayments = Array.isArray(d.payments) ? d.payments : [];
  if (rawPayments.length && oldRecord?.state !== 'approved') throw Error('الدفعات تُسجل على فاتورة معتمدة فقط');
  const payments = validatePayments(rawPayments, computed.total, invoiceDate, today);
  const paid = round(payments.reduce((sum, p) => sum + p.amount, 0), 2);
  const data = {...computed, adjustmentNote, note, payments, paid, balance: round(computed.total - paid, 2)};
  return {checks: dep.checks, data};
}

export function leaseInvoiceView(row: any, now = Date.now()) {
  const d = row?.data || {};
  const total = round(Number(d.total) || 0, 2);
  const payments = Array.isArray(d.payments) ? d.payments : [];
  const paid = round(payments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0), 2);
  const balance = round(Math.max(0, total - paid), 2);
  const today = isoDay(now);
  const graceDays = Number(d.graceDays) || 0;
  const lateFeePct = Number(d.lateFeePct) || 0;
  const approved = row?.state === 'approved';
  const overdue = approved && balance > 0.005 && today > addDays(String(d.dueDate), graceDays);
  const lateFee = overdue ? round(balance * lateFeePct / 100, 2) : 0;
  const state = row?.state === 'draft' ? 'draft' : row?.state === 'rejected' ? 'rejected'
    : row?.state === 'approved' ? (balance <= 0.005 ? 'paid' : overdue ? 'overdue' : paid > 0.005 ? 'partial' : 'issued') : 'pending';
  return {
    id: row?.id || '', code: row?.code || '', state: row?.state || 'draft', etag: row?.etag || '',
    contractId: d.contractId || '', aircraftId: d.aircraftId || '', periodIndex: Number(d.periodIndex) || 0,
    periodFrom: d.periodFrom || '', periodTo: d.periodTo || '', invoiceDate: d.invoiceDate || '', dueDate: d.dueDate || '',
    currency: d.currency || 'USD', fxRate: Number(d.fxRate) || 1, method: d.method || 'fixed',
    baseRent: Number(d.baseRent) || 0, usageCharge: Number(d.usageCharge) || 0, overrunCharge: Number(d.overrunCharge) || 0,
    adjustment: Number(d.adjustment) || 0, adjustmentNote: d.adjustmentNote || '', total, paid, balance,
    baseTotal: round(total * (Number(d.fxRate) || 1), 2), payments, lateFee, status: state, overdue, note: d.note || '',
    escalationPct: Number(d.escalationPct) || 0, hours: Number(d.hours) || 0, cycles: Number(d.cycles) || 0,
  };
}

export function leaseBillingSummary(rows: any[], now = Date.now()) {
  const views = (Array.isArray(rows) ? rows : []).map((row) => leaseInvoiceView(row, now)).sort((a, b) => a.periodFrom.localeCompare(b.periodFrom) || a.code.localeCompare(b.code));
  const approved = views.filter((v) => ['issued', 'partial', 'paid', 'overdue'].includes(v.status));
  return {
    invoices: views,
    totals: {
      invoiced: round(approved.reduce((sum, v) => sum + v.total, 0), 2),
      paid: round(approved.reduce((sum, v) => sum + v.paid, 0), 2),
      outstanding: round(approved.reduce((sum, v) => sum + (v.status === 'paid' ? 0 : v.balance), 0), 2),
      lateFees: round(approved.reduce((sum, v) => sum + v.lateFee, 0), 2),
      overdue: approved.filter((v) => v.status === 'overdue').length,
      draft: views.filter((v) => v.status === 'draft').length,
      pending: views.filter((v) => v.status === 'pending').length,
    },
  };
}

export function validateLeaseInvoicePayment(raw: unknown, invoice: any, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات الدفعة غير صالحة');
  const d = raw as Record<string, unknown>;
  const existing = leaseInvoiceView(invoice, now);
  if (existing.state !== 'approved') throw Error('الدفع يُسجل على فاتورة معتمدة فقط');
  if (existing.balance <= 0.005) throw Error('الفاتورة مسددة بالكامل');
  const amountValue = amount(d.amount, 'مبلغ الدفعة', 0.000001);
  if (amountValue > existing.balance + 0.005) throw Error('مبلغ الدفعة يتجاوز الرصيد المتبقي للفاتورة');
  const date = day(d.date || isoDay(now), 'تاريخ الدفعة');
  const today = isoDay(now);
  if (date > today) throw Error('تاريخ الدفعة لا يتجاوز اليوم');
  if (date < String(invoice?.data?.invoiceDate || '')) throw Error('تاريخ الدفعة قبل تاريخ الفاتورة');
  const method = String(d.method || 'bank_transfer');
  if (!Object.prototype.hasOwnProperty.call(leasePaymentMethods, method)) throw Error('طريقة الدفع غير صالحة');
  const reference = text(d.reference, 'مرجع الدفعة', 100);
  const note = text(d.note || '', 'ملاحظة الدفعة', 300, false);
  if ((existing.payments || []).some((p: any) => String(p.reference || '').trim().toLowerCase() === reference.toLowerCase())) throw Error('مرجع الدفعة مستخدم بالفعل في هذه الفاتورة');
  const id = `pay-${date}-${reference}`.slice(0, 120);
  const payments = [...(Array.isArray(invoice?.data?.payments) ? invoice.data.payments : []), {id, date, amount: amountValue, method, reference, note}];
  return {...invoice.data, payments};
}
