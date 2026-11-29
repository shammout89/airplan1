import {newDependencies} from './domain';
import {leaseReserveBases, leaseSettlementCycles, leaseReturnConditions, leaseTypes, maxLeaseReserves} from './lease-view';

// Aircraft lease contracts with maintenance-reserve (MR) accrual and redelivery forecasting.
// Accrual is derived from the recorded flight journal only; nothing here writes counters or flights.
const DAY = 86400000;
const LIMIT = 1e12;

const round = (value: number, digits = 4) => Math.round(value * 10 ** digits) / 10 ** digits;

function text(value: any, label: string, max = 200, required = true) {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw Error('تحقق من ' + label);
  return value.trim();
}

function day(value: any, label: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1900 || new Date(value + 'T00:00:00.000Z').toISOString().slice(0, 10) !== value) throw Error('تحقق من ' + label + ' بصيغة YYYY-MM-DD');
  return value;
}

function amount(value: any, label: string, min = 0, max = LIMIT) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number < min || number > max) throw Error('تحقق من ' + label);
  return round(number);
}

const startOf = (date: string) => Date.parse(date + 'T00:00:00.000Z');
const endOf = (date: string) => Date.parse(date + 'T23:59:59.999Z');
const flightHours = (flight: any) => Number(flight?.data?.durationMinutes || 0) / 60;
const flightCycles = (flight: any) => Number(flight?.data?.cycles || 0);
const flightDeparture = (flight: any) => Date.parse(flight?.data?.departure || flight?.departure || '');

export function completeMonths(from: string, to: number) {
  const start = new Date(startOf(from)), end = new Date(to);
  if (!Number.isFinite(end.getTime()) || end.getTime() < start.getTime()) return 0;
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  if (end.getUTCDate() < start.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

// Structural validation shared by the record normalizer and the backup reader.
export function validateLeaseData(raw: any) {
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
  const reserves = raw.reserves.map((line: any) => {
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
  return {lessor, reference, contractDate, ampReference, leaseType: raw.leaseType, accrualStart, redeliveryDate, settlementCycle, returnNoticeDays: noticeDays, redeliveryLocation, returnConditions, plannedUtilization: {hoursPerDay, cyclesPerDay}, returnLimits, reserves, notes: text(raw.notes || '', 'ملاحظات', 2000, false)};
}

export function normalizeLease(raw: any, old: any, c: any) {
  const dep = newDependencies();
  const plane = dep.add('records', c.records.find((p: any) => p.kind === 'aircraft' && p.id === raw.aircraftId));
  if (plane.data.profileStatus !== 'verified') throw Error('أكمل بطاقة الطائرة والتحقق منها قبل تسجيل عقد الإيجار');
  const data = validateLeaseData(raw);
  if (old && (old.data.aircraftId !== plane.id || old.data.reference !== data.reference)) throw Error('الطائرة ومرجع العقد ثابتان بعد الإنشاء');
  const clash = c.items.find((r: any) => r.id !== old?.id && r.kind === 'lease_contract' && ['submitted', 'reviewed', 'approved'].includes(r.state) && r.data.aircraftId === plane.id && r.data.accrualStart <= data.redeliveryDate && data.accrualStart <= r.data.redeliveryDate);
  if (clash) throw Error('يوجد عقد إيجار آخر للطائرة يتداخل مع هذه الفترة: ' + clash.code);
  if (raw.evidenceVersionIds !== undefined && !Array.isArray(raw.evidenceVersionIds)) throw Error('أدلة العقد غير صالحة');
  return {checks: dep.checks, data: {aircraftId: plane.id, ...data, evidenceVersionIds: Array.isArray(raw.evidenceVersionIds) ? raw.evidenceVersionIds : []}};
}

function accruedAmount(reserve: any, hours: number, cycles: number, months: number) {
  const base = reserve.openingBalance + (reserve.basis === 'flight_hour' ? hours * reserve.rate : reserve.basis === 'flight_cycle' ? cycles * reserve.rate : months * reserve.rate);
  return reserve.cap > 0 ? Math.min(reserve.cap, base) : base;
}

// Accrual and redelivery forecast for one approved contract.
export function leaseAccrual(row: any, c: any, now = Date.now()) {
  const data = row.data;
  const plane = c.records.find((p: any) => p.kind === 'aircraft' && p.id === data.aircraftId);
  if (!plane) throw Error('طائرة عقد الإيجار غير موجودة');
  const from = startOf(data.accrualStart), redelivery = endOf(data.redeliveryDate), observedTo = Math.min(now, redelivery);
  const flights = c.flights.filter((f: any) => f.aircraft_id === data.aircraftId && flightDeparture(f) >= from && flightDeparture(f) <= observedTo);
  const hours = round(flights.reduce((n: number, f: any) => n + flightHours(f), 0));
  const cycles = round(flights.reduce((n: number, f: any) => n + flightCycles(f), 0));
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
  const reserves = data.reserves.map((reserve: any) => {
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
  const total = (key: string) => reserves.some((r: any) => r[key] !== null) ? round(reserves.reduce((n: number, r: any) => n + Number(r[key] || 0), 0), 2) : null;
  const currentHours = Number(plane.data.hours), currentCycles = Number(plane.data.cycles);
  const usable = Number.isFinite(currentHours) && Number.isFinite(currentCycles);
  const evaluate = (limit: any, projected: number | null) => {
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
    partial: !canForecast || !usable,
    assumptions,
  };
}

export function leasePortfolio(rows: any[], c: any, now = Date.now()) {
  const contracts = rows.filter((r: any) => r.kind === 'lease_contract' && r.state === 'approved').map((r: any) => leaseAccrual(r, c, now)).sort((a: any, b: any) => a.daysToRedelivery - b.daysToRedelivery || a.aircraft.localeCompare(b.aircraft));
  const total = (key: string) => contracts.some((r: any) => r.totals[key] !== null) ? round(contracts.reduce((n: number, r: any) => n + Number(r.totals[key] || 0), 0), 2) : null;
  const alerting = contracts.filter((r: any) => ['exceeded', 'due'].includes(r.projection.returnLimits.hours.state) || ['exceeded', 'due'].includes(r.projection.returnLimits.cycles.state)).length;
  return {
    asOf: new Date(now).toISOString(),
    contracts,
    totals: {contracts: contracts.length, accrued: total('accrued'), projectedAtRedelivery: total('projectedAtRedelivery'), additionalToRedelivery: total('additionalToRedelivery'), remainingToCap: total('remainingToCap'), returnAlerts: alerting, nextRedelivery: contracts.length ? {contractId: contracts[0].contractId, aircraft: contracts[0].aircraft, date: contracts[0].redeliveryDate, days: contracts[0].daysToRedelivery} : null},
    partial: contracts.some((r: any) => r.partial),
  };
}
