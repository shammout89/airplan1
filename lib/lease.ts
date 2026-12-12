import {newDependencies} from './domain';
import {leaseClaimToleranceFloor, leaseClaimTolerancePct, leaseReserveBases, leaseSettlementCycles, leaseSettlementGraceDays, leaseReturnConditions, leaseTypes, maxLeaseReserves, maxLeaseAttachments} from './lease-view';

// Aircraft lease contracts with maintenance-reserve (MR) accrual and redelivery forecasting.
// Accrual is derived from the recorded flight journal only; nothing here writes counters or flights.
const DAY = 86400000;
const LIMIT = 1e12;

const round = (value: number, digits = 4) => Math.round(value * 10 ** digits) / 10 ** digits;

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

const startOf = (date: string) => Date.parse(date + 'T00:00:00.000Z');
const endOf = (date: string) => Date.parse(date + 'T23:59:59.999Z');
const flightHours = (flight: unknown) => Number(flight?.data?.durationMinutes || 0) / 60;
const flightCycles = (flight: unknown) => Number(flight?.data?.cycles || 0);
const flightDeparture = (flight: unknown) => Date.parse(flight?.data?.departure || flight?.departure || '');
const isoDay = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);

function addDays(date: string, days: number) {
  return isoDay(startOf(date) + days * DAY);
}

// Adds calendar months with day-of-month clamping (Jan 31 + 1 month = Feb 28).
function addMonths(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number);
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12), m = total % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
}

export const leaseSettlementStep: Record<string, number> = {monthly: 1, quarterly: 3, semi_annual: 6, annual: 12};

// Settlement records keep the lessor statement separate from the contract record.
export type LeaseSettlementRecord = {id: string; code: string; state: string; etag: string; kind?: string; data: {contractId?: string; periodIndex?: number | string; statementReference?: string; statementDate?: string; claimed?: number | string; credited?: number | string; note?: string}};
type LeaseReserve = {code: string; basis: string; rate: number; cap: number; openingBalance: number};
type LeaseSettlementView = {
  id: string; code: string; state: string; etag: string; statementReference?: string; statementDate?: string;
  claimed: number | null; credited: number | null; systemAccrued: number | null; tolerance: number | null;
  variance: number | null; outstanding: number | null; claimState: string; creditState: string; note: string;
};
type LeaseSettlementPeriod = {
  index: number; label: string; from: string; to: string; dueDate: string; elapsed: boolean; state: string;
  accrued: number; lines: {code: string; accrued: number}[];
  accrual: {hours: number; cycles: number; months: number};
  settlement: LeaseSettlementView | null;
};
type LeaseContractRow = {id: string; code: string; state: string; kind?: string};

// Settlement periods follow the contract cadence from the accrual start, anchored to the
// original day of month so they never drift; the last period is cut at redelivery.
export function leaseSettlementPeriods(data: {settlementCycle?: string; accrualStart?: string; redeliveryDate?: string}) {
  const step = leaseSettlementStep[data?.settlementCycle || 'monthly'] || 1;
  const start = data?.accrualStart, end = data?.redeliveryDate;
  const periods: {index: number, from: string, to: string, dueDate: string}[] = [];
  if (!start || !end || end < start) return periods;
  for (let index = 0; index < 240; index++) {
    const from = index === 0 ? start : addMonths(start, step * index);
    if (from > end) break;
    const boundary = addMonths(start, step * (index + 1));
    const to = addDays(boundary, -1) > end ? end : addDays(boundary, -1);
    periods.push({index, from, to, dueDate: addDays(to, leaseSettlementGraceDays)});
    if (to >= end) break;
  }
  return periods;
}

export function completeMonths(from: string, to: number) {
  const start = new Date(startOf(from)), end = new Date(to);
  if (!Number.isFinite(end.getTime()) || end.getTime() < start.getTime()) return 0;
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  if (end.getUTCDate() < start.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

// Structural validation shared by the record normalizer and the backup reader.
export function validateLeaseData(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات عقد الإيجار غير صالحة');
  const lessor = text(raw.lessor, 'الجهة المؤجرة', 150);
  const reference = text(raw.reference, 'مرجع عقد الإيجار', 100);
  if (!leaseTypes[raw.leaseType]) throw Error('حدد نوع عقد الإيجار');
  const accrualStart = day(raw.accrualStart, 'بداية تراكم الاحتياطي');
  const redeliveryDate = day(raw.redeliveryDate, 'تاريخ إعادة التسليم');
  if (redeliveryDate < accrualStart) throw Error('تاريخ إعادة التسليم قبل بداية التراكم');
  const contractDate = raw.contractDate ? day(raw.contractDate, 'تاريخ توقيع العقد') : '';
  const ampReference = text(raw.ampReference || '', 'مرجع برنامج الصيانة المعتمد (AMP)', 100, false);
  const redeliveryLocation = text(raw.redeliveryLocation || '', 'مكان إعادة التسليم', 100, false);
  const settlementCycle = raw.settlementCycle ?? 'monthly';
  if (!Object.keys(leaseSettlementCycles).includes(settlementCycle)) throw Error('دورية تسوية كشف الاحتياطي غير صالحة');
  const noticeDays = raw.returnNoticeDays === '' || raw.returnNoticeDays === null || raw.returnNoticeDays === undefined ? 90 : Number(raw.returnNoticeDays);
  if (!Number.isInteger(noticeDays) || noticeDays < 1 || noticeDays > 365) throw Error('مهلة إشعار الإرجاع قبل التسليم من 1 إلى 365 يومًا');
  const requested = Array.isArray(raw.returnConditions) ? raw.returnConditions : [];
  const known = leaseReturnConditions.map((c) => c.code);
  if (requested.some((code: unknown) => !known.includes(String(code)))) throw Error('شروط إعادة التسليم غير صالحة');
  // الترتيب المعتمد للشروط يُحفظ على السجل، والتكرار يُزال.
  const returnConditions = [...new Set(requested as string[])].sort((a, b) => known.indexOf(a) - known.indexOf(b));
  const utilization = raw.plannedUtilization || {};
  // الحقل الاختياري الفارغ يعني صفرًا (لا افتراض استخدام) كما في حدود الإرجاع.
  const blank = (value: unknown) => value === '' || value === null || value === undefined;
  const hoursPerDay = amount(blank(utilization.hoursPerDay) ? 0 : utilization.hoursPerDay, 'ساعات الاستخدام اليومية المتوقعة', 0, 24);
  const cyclesPerDay = amount(blank(utilization.cyclesPerDay) ? 0 : utilization.cyclesPerDay, 'دورات الاستخدام اليومية المتوقعة', 0, 1000);
  const limits = raw.returnLimits || {};
  const returnLimits = {
    hours: limits.hours === '' || limits.hours === null || limits.hours === undefined ? '' : amount(limits.hours, 'حد إعادة التسليم بالساعات', 1),
    cycles: limits.cycles === '' || limits.cycles === null || limits.cycles === undefined ? '' : amount(limits.cycles, 'حد إعادة التسليم بالدورات', 1),
  };
  if (!Array.isArray(raw.reserves) || !raw.reserves.length || raw.reserves.length > maxLeaseReserves) throw Error('أضف من 1 إلى ' + maxLeaseReserves + ' بند احتياطي');
  const seen = new Set<string>();
  const reserves = raw.reserves.map((line: unknown) => {
    const code = text(line?.code, 'رمز بند الاحتياطي', 60).toUpperCase();
    if (seen.has(code)) throw Error('بند احتياطي مكرر: ' + code);
    seen.add(code);
    if (!leaseReserveBases[line?.basis]) throw Error('أساس احتساب غير صالح للبند ' + code);
    const rate = amount(line?.rate, 'معدل البند ' + code, 0.000001);
    const cap = line?.cap === '' || line?.cap === null || line?.cap === undefined ? 0 : amount(line.cap, 'سقف البند ' + code, 0);
    const openingBalance = line?.openingBalance === '' || line?.openingBalance === null || line?.openingBalance === undefined ? 0 : amount(line.openingBalance, 'الرصيد الافتتاحي للبند ' + code, 0);
    if (cap > 0 && openingBalance > cap) throw Error('الرصيد الافتتاحي للبند ' + code + ' يتجاوز سقفه');
    return {code, basis: line.basis, rate, cap, openingBalance};
  });
  // مرفقات عقد الإيجار — ملفات منشورة على سجل العقد (حتى maxLeaseAttachments).
  const rawAttachments = Array.isArray(raw.attachments) ? raw.attachments : [];
  if (rawAttachments.length > maxLeaseAttachments) throw Error('عدد مرفقات عقد الإيجار يتجاوز ' + maxLeaseAttachments);
  const seenAtt = new Set<string>();
  const attachments = rawAttachments.map((a: unknown) => {
    if (!a || typeof a !== 'object' || Array.isArray(a)) throw Error('مرفق عقد إيجار غير صالح');
    const rec = a as Record<string, unknown>;
    if (typeof rec.versionId !== 'string' || !rec.versionId.trim()) throw Error('مرجع مرفق عقد الإيجار غير صالح');
    const versionId = rec.versionId.trim();
    if (seenAtt.has(versionId)) throw Error('مرفق عقد إيجار مكرر: ' + versionId);
    seenAtt.add(versionId);
    if (typeof rec.name !== 'string' || !rec.name.trim()) throw Error('اسم مرفق عقد الإيجار غير صالح');
    const size = Number(rec.size);
    if (!Number.isFinite(size) || size < 0) throw Error('حجم مرفق عقد الإيجار غير صالح');
    if (typeof rec.type !== 'string' || !rec.type.trim()) throw Error('نوع مرفق عقد الإيجار غير صالح');
    if (typeof rec.digest !== 'string' || !rec.digest.trim()) throw Error('بصمة مرفق عقد الإيجار غير صالحة');
    const out: {versionId:string;name:string;size:number;type:string;digest:string;uploadedAt?:string;categoryId?:string;categoryName?:string} = {versionId, name: rec.name.trim(), size, type: rec.type.trim(), digest: rec.digest.trim()};
    if (rec.uploadedAt && typeof rec.uploadedAt === 'string') out.uploadedAt = rec.uploadedAt.trim();
    if (rec.categoryId && typeof rec.categoryId === 'string') out.categoryId = rec.categoryId.trim();
    if (rec.categoryName && typeof rec.categoryName === 'string') out.categoryName = rec.categoryName.trim();
    return out;
  });
  return {lessor, reference, contractDate, ampReference, leaseType: raw.leaseType, accrualStart, redeliveryDate, settlementCycle, returnNoticeDays: noticeDays, redeliveryLocation, returnConditions, plannedUtilization: {hoursPerDay, cyclesPerDay}, returnLimits, reserves, notes: text(raw.notes || '', 'ملاحظات', 2000, false), attachments};
}

export function normalizeLease(raw: unknown, old: unknown, c: unknown) {
  const dep = newDependencies();
  const plane = dep.add('records', c.records.find((p: unknown) => p.kind === 'aircraft' && p.id === raw.aircraftId));
  if (plane.data.profileStatus !== 'verified') throw Error('أكمل بطاقة الطائرة والتحقق منها قبل تسجيل عقد الإيجار');
  const data = validateLeaseData(raw);
  // حفظ المرفقات anteriores عند عدم تمرير قائمة جديدة (تحرير عقد قديم)
  if (old && raw.attachments === undefined && Array.isArray(old.data?.attachments)) {
    data.attachments = old.data.attachments;
  }
  if (old && (old.data.aircraftId !== plane.id || old.data.reference !== data.reference)) throw Error('الطائرة ومرجع العقد ثابتان بعد الإنشاء');
  const clash = c.items.find((r: unknown) => r.id !== old?.id && r.kind === 'lease_contract' && ['submitted', 'reviewed', 'approved'].includes(r.state) && r.data.aircraftId === plane.id && r.data.accrualStart <= data.redeliveryDate && data.accrualStart <= r.data.redeliveryDate);
  if (clash) throw Error('يوجد عقد إيجار آخر للطائرة يتداخل مع هذه الفترة: ' + clash.code);
  return {checks: dep.checks, data: {aircraftId: plane.id, ...data}};
}

function accruedAmount(reserve: unknown, hours: number, cycles: number, months: number) {
  const base = reserve.openingBalance + (reserve.basis === 'flight_hour' ? hours * reserve.rate : reserve.basis === 'flight_cycle' ? cycles * reserve.rate : months * reserve.rate);
  return reserve.cap > 0 ? Math.min(reserve.cap, base) : base;
}

// Accrual and redelivery forecast for one approved contract.
export function leaseAccrual(row: unknown, c: unknown, now = Date.now(), settlements: LeaseSettlementRecord[] = []) {
  const data = row.data;
  const plane = c.records.find((p: unknown) => p.kind === 'aircraft' && p.id === data.aircraftId);
  if (!plane) throw Error('طائرة عقد الإيجار غير موجودة');
  const from = startOf(data.accrualStart), redelivery = endOf(data.redeliveryDate), observedTo = Math.min(now, redelivery);
  const flights = c.flights.filter((f: unknown) => f.aircraft_id === data.aircraftId && flightDeparture(f) >= from && flightDeparture(f) <= observedTo);
  const hours = round(flights.reduce((n: number, f: unknown) => n + flightHours(f), 0));
  const cycles = round(flights.reduce((n: number, f: unknown) => n + flightCycles(f), 0));
  const windowDays = Math.max(0, (observedTo - from) / DAY);
  const planned = data.plannedUtilization || {hoursPerDay: 0, cyclesPerDay: 0};
  const observed = windowDays >= 30 && (hours > 0 || cycles > 0);
  const rates = observed ? {source: 'observed', hoursPerDay: hours / windowDays, cyclesPerDay: cycles / windowDays} : {source: 'planned', hoursPerDay: Number(planned.hoursPerDay) || 0, cyclesPerDay: Number(planned.cyclesPerDay) || 0};
  const daysToRedelivery = Math.max(0, Math.ceil((redelivery - now) / DAY));
  const canForecast = rates.hoursPerDay > 0 || rates.cyclesPerDay > 0;
  const monthsNow = completeMonths(data.accrualStart, Math.max(from, observedTo));
  const monthsAtRedelivery = completeMonths(data.accrualStart, Math.max(from, redelivery));
  const hoursAtRedelivery = hours + rates.hoursPerDay * daysToRedelivery;
  const cyclesAtRedelivery = cycles + rates.cyclesPerDay * daysToRedelivery;
  const reserves = data.reserves.map((reserve: unknown) => {
    const accrued = accruedAmount(reserve, hours, cycles, monthsNow);
    const projected = accruedAmount(reserve, hoursAtRedelivery, cyclesAtRedelivery, monthsAtRedelivery);
    return {
      code: reserve.code,
      basis: reserve.basis,
      rate: reserve.rate,
      cap: reserve.cap,
      openingBalance: reserve.openingBalance,
      accrued: round(accrued, 2),
      remainingToCap: reserve.cap > 0 ? round(Math.max(0, reserve.cap - accrued), 2) : null,
      capped: reserve.cap > 0 && accrued + 0.000001 >= reserve.cap,
      projectedAtRedelivery: canForecast ? round(projected, 2) : null,
      additionalToRedelivery: canForecast ? round(Math.max(0, projected - accrued), 2) : null,
    };
  });
  const total = (key: string) => reserves.some((r: unknown) => r[key] !== null) ? round(reserves.reduce((n: number, r: unknown) => n + Number(r[key] || 0), 0), 2) : null;
  const currentHours = Number(plane.data.hours), currentCycles = Number(plane.data.cycles);
  const usable = Number.isFinite(currentHours) && Number.isFinite(currentCycles);
  const evaluate = (limit: unknown, projected: number | null) => {
    if (limit === '' || limit === null || limit === undefined) return {limit: null, projected: null, remaining: null, state: 'unset'};
    if (projected === null) return {limit, projected: null, remaining: null, state: 'unknown'};
    const remaining = round(limit - projected, 1);
    return {limit, projected: round(projected, 1), remaining, state: remaining <= 0 ? 'exceeded' : remaining <= limit * 0.1 ? 'due' : 'ok'};
  };
  const projectedHours = canForecast && usable ? currentHours + rates.hoursPerDay * daysToRedelivery : null;
  const projectedCycles = canForecast && usable ? currentCycles + rates.cyclesPerDay * daysToRedelivery : null;
  const assumptions: string[] = [];
  assumptions.push(observed ? 'معدل الاستخدام من متوسط الرحلات المسجلة داخل نافذة الإيجار (' + flights.length + ' رحلة خلال ' + Math.round(windowDays) + ' يومًا).' : 'لا يوجد سجل استخدام كافٍ؛ استُخدم افتراض الاستخدام اليومي في العقد.');
  if (!canForecast) assumptions.push('لا حركات مسجلة ولا افتراض استخدام؛ لا يمكن توقع رصيد الإرجاع.');
  else if (rates.source === 'planned') assumptions.push('حدود الإرجاع تقدير تخطيطي يعتمد على الافتراض اليومي لا على جدول تشغيل ملزم.');
  if (!usable) assumptions.push('عدادات الطائرة غير قابلة للقراءة؛ تعذر مقارنة حدود الإرجاع.');
  assumptions.push('الاحتياطي يتراكم من دفتر الرحلات المسجل فقط، والرصيد الافتتاحي يمثل تراكمًا سابقًا أُدخل يدويًا.');

  // ── 0.61.0: فترات التسوية، مطابقة كشف المؤجر، ونافذة إشعار الإرجاع ──
  // كل رقم فترة يُشتق من دفتر الرحلات نفسه (تجميع واحد للرحلات في دلاء الفترات)،
  // والفرق عن مطالبة المؤجر يُعلن ولا يُصحّح تلقائيًا.
  const schedule = leaseSettlementPeriods(data), today = isoDay(now);
  const buckets = schedule.map(() => ({hours: 0, cycles: 0}));
  const periodAt = (day: string) => {
    let lo = 0, hi = schedule.length - 1, found = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (schedule[mid].from <= day) { found = mid; lo = mid + 1; } else hi = mid - 1; }
    return found >= 0 && day <= schedule[found].to ? found : -1;
  };
  for (const flight of flights) {
    const index = periodAt(isoDay(flightDeparture(flight)));
    if (index >= 0) { buckets[index].hours += flightHours(flight); buckets[index].cycles += flightCycles(flight); }
  }
  const rank: Record<string, number> = {draft: 0, submitted: 1, reviewed: 2, approved: 3};
  const byPeriod = new Map<number, LeaseSettlementRecord>();
  for (const record of settlements) {
    if (record?.kind !== 'lease_settlement' || record?.data?.contractId !== row.id) continue;
    const index = Number(record.data.periodIndex), current = byPeriod.get(index);
    if (!current || (rank[record.state] ?? -1) > (rank[current.state] ?? -1)) byPeriod.set(index, record);
  }
  let hoursBefore = 0, cyclesBefore = 0;
  const settlementPeriods: LeaseSettlementPeriod[] = schedule.map((period, index) => {
    const bucket = buckets[index], elapsed = period.to < today, started = period.from <= today;
    const hoursThrough = started ? hoursBefore + bucket.hours : hoursBefore;
    const cyclesThrough = started ? cyclesBefore + bucket.cycles : cyclesBefore;
    // A calendar month completes on the first day of the next month, so a period owns
    // the months that finished by its last day; the boundary day itself never repeats.
    const monthsBefore = index === 0 ? 0 : completeMonths(data.accrualStart, endOf(addDays(period.from, -1)));
    const monthsThrough = completeMonths(data.accrualStart, endOf(started ? (elapsed ? period.to : today) : addDays(period.from, -1)));
    const reserveLines: LeaseReserve[] = data.reserves || [];
    const lines = reserveLines.map((reserve) => ({
      code: reserve.code,
      accrued: round(accruedAmount(reserve, hoursThrough, cyclesThrough, monthsThrough) - accruedAmount(reserve, hoursBefore, cyclesBefore, monthsBefore), 2),
    }));
    const accrued = round(lines.reduce((n: number, line) => n + line.accrued, 0), 2);
    const periodHours = round(hoursThrough - hoursBefore, 3), periodCycles = round(cyclesThrough - cyclesBefore, 3);
    hoursBefore += bucket.hours; cyclesBefore += bucket.cycles;
    const record = byPeriod.get(index);
    const claimed = record ? round(Number(record.data.claimed), 2) : null;
    const credited = record ? round(Number(record.data.credited) || 0, 2) : null;
    const systemAccrued = elapsed ? accrued : null;
    const tolerance = systemAccrued === null ? null : round(Math.max(leaseClaimToleranceFloor, systemAccrued * leaseClaimTolerancePct / 100), 2);
    const variance = claimed === null || systemAccrued === null ? null : round(claimed - systemAccrued, 2);
    const creditedValue = credited ?? 0;
    const outstanding = claimed === null ? null : round(Math.max(0, claimed - creditedValue), 2);
    const settlement: LeaseSettlementView | null = record ? {
      id: record.id, code: record.code, state: record.state, etag: record.etag,
      statementReference: record.data.statementReference, statementDate: record.data.statementDate,
      claimed, credited, systemAccrued, tolerance, variance, outstanding,
      claimState: variance === null ? 'unverified' : Math.abs(variance) <= (tolerance ?? 0) ? 'matched' : variance > 0 ? 'over_claim' : 'under_claim',
      creditState: creditedValue <= 0 ? 'unpaid' : (outstanding ?? 0) > 0.005 ? 'partial' : 'settled',
      note: record.data.note || '',
    } : null;
    const state = record ? (record.state === 'approved' ? 'recorded' : 'pending')
      : !started ? 'upcoming' : !elapsed ? 'current' : today <= period.dueDate ? 'due' : 'overdue';
    return {
      index, label: period.from + ' → ' + period.to, from: period.from, to: period.to, dueDate: period.dueDate,
      elapsed, state, accrued, lines,
      accrual: {hours: periodHours, cycles: periodCycles, months: Math.max(0, monthsThrough - monthsBefore)},
      settlement,
    };
  });
  const approvedTotal = (key: keyof LeaseSettlementView) => round(settlementPeriods.reduce((n: number, period) => n + (period.settlement?.state === 'approved' ? Number(period.settlement[key] || 0) : 0), 0), 2);
  const nextDue = settlementPeriods.filter((p) => ['due', 'overdue'].includes(p.state)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] || null;
  const settlementSummary = {
    periods: settlementPeriods.length,
    recorded: settlementPeriods.filter((p) => p.state === 'recorded').length,
    pending: settlementPeriods.filter((p) => p.state === 'pending').length,
    overdue: settlementPeriods.filter((p) => p.state === 'overdue').length,
    claimed: approvedTotal('claimed'), credited: approvedTotal('credited'), outstanding: approvedTotal('outstanding'), variance: approvedTotal('variance'),
    disputed: settlementPeriods.filter((p) => p.settlement?.state === 'approved' && p.settlement.claimState !== 'matched').length,
    nextDue: nextDue ? {index: nextDue.index, label: nextDue.label, dueDate: nextDue.dueDate, state: nextDue.state, days: Math.round((startOf(nextDue.dueDate) - now) / DAY)} : null,
  };
  const noticeDays = Number(data.returnNoticeDays) || 90, noticeOpens = addDays(data.redeliveryDate, -noticeDays);
  const notice = {days: noticeDays, opensOn: noticeOpens, state: now < startOf(noticeOpens) ? 'upcoming' : now <= redelivery ? 'open' : 'passed', daysToOpen: Math.max(0, Math.ceil((startOf(noticeOpens) - now) / DAY))};
  return {
    contractId: row.id,
    code: row.code,
    aircraftId: data.aircraftId,
    aircraft: plane.data.name,
    lessor: data.lessor,
    reference: data.reference,
    leaseType: data.leaseType,
    state: now < from ? 'not_started' : now > redelivery ? 'ended' : 'active',
    asOf: new Date(now).toISOString(),
    accrualStart: data.accrualStart,
    redeliveryDate: data.redeliveryDate,
    daysToRedelivery,
    accrual: {hours, cycles, months: monthsNow, flights: flights.length, windowDays: Math.round(windowDays)},
    utilization: {source: rates.source, hoursPerDay: round(rates.hoursPerDay, 3), cyclesPerDay: round(rates.cyclesPerDay, 3)},
    reserves,
    totals: {accrued: total('accrued'), remainingToCap: total('remainingToCap'), projectedAtRedelivery: total('projectedAtRedelivery'), additionalToRedelivery: total('additionalToRedelivery')},
    projection: {
      hours: projectedHours === null ? null : round(projectedHours, 1),
      cycles: projectedCycles === null ? null : round(projectedCycles, 1),
      current: usable ? {hours: currentHours, cycles: currentCycles} : null,
      returnLimits: {hours: evaluate(data.returnLimits?.hours, projectedHours), cycles: evaluate(data.returnLimits?.cycles, projectedCycles)},
    },
    settlements: settlementPeriods,
    settlement: settlementSummary,
    notice,
    partial: !canForecast || !usable,
    assumptions,
  };
}

export function leasePortfolio(rows: unknown[], c: unknown, now = Date.now(), settlements: LeaseSettlementRecord[] = []) {
  const approved = (rows as LeaseContractRow[]).filter((r) => r.kind === 'lease_contract' && r.state === 'approved');
  const contracts = approved.map((r) => leaseAccrual(r, c, now, settlements)).sort((a, b) => a.daysToRedelivery - b.daysToRedelivery || a.aircraft.localeCompare(b.aircraft));
  const totalsOf = (r: (typeof contracts)[number]) => r.totals as Record<string, number | null>;
  const total = (key: string) => contracts.some((r) => totalsOf(r)[key] !== null) ? round(contracts.reduce((n: number, r) => n + Number(totalsOf(r)[key] || 0), 0), 2) : null;
  const alerting = contracts.filter((r) => ['exceeded', 'due'].includes(r.projection.returnLimits.hours.state) || ['exceeded', 'due'].includes(r.projection.returnLimits.cycles.state)).length;
  return {
    asOf: new Date(now).toISOString(),
    contracts,
    totals: {contracts: contracts.length, accrued: total('accrued'), projectedAtRedelivery: total('projectedAtRedelivery'), additionalToRedelivery: total('additionalToRedelivery'), remainingToCap: total('remainingToCap'), returnAlerts: alerting, nextRedelivery: contracts.length ? {contractId: contracts[0].contractId, aircraft: contracts[0].aircraft, date: contracts[0].redeliveryDate, days: contracts[0].daysToRedelivery} : null},
    settlement: (() => {
      const sum = (fn: (r: (typeof contracts)[number]) => number) => round(contracts.reduce((n: number, r) => n + fn(r), 0), 2);
      const periods = contracts.flatMap((r) => r.settlements);
      const next = periods.filter((p) => ['due', 'overdue'].includes(p.state)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
      const owner = next ? contracts.find((r) => r.settlements.includes(next)) : null;
      return {
        periods: periods.length,
        recorded: sum((r) => r.settlement.recorded),
        pending: sum((r) => r.settlement.pending),
        overdue: sum((r) => r.settlement.overdue),
        claimed: sum((r) => r.settlement.claimed),
        credited: sum((r) => r.settlement.credited),
        outstanding: sum((r) => r.settlement.outstanding),
        variance: sum((r) => r.settlement.variance),
        disputed: sum((r) => r.settlement.disputed),
        nextDue: next && owner ? {contractId: owner.contractId, aircraft: owner.aircraft, label: next.label, dueDate: next.dueDate, state: next.state, days: Math.round((startOf(next.dueDate) - now) / DAY)} : null,
      };
    })(),
    partial: contracts.some((r) => r.partial),
  };
}
