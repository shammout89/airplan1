import {newDependencies} from './domain';
import {completeMonths} from './lease';
import {componentAircraftId, resolvedComponentLife} from './component-tree';

// Component-level maintenance reserve tracking (engines, APU, landing gear).
// Stored as a controlled record kind `component_reserve` in extension_items.
// Accrual is derived from the component's own counters (or the installed
// aircraft's counters) — nothing here writes counters or flights.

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

function blank(value: unknown) { return value === '' || value === null || value === undefined; }

export const componentReserveTypes: Record<string, string> = {
  engine: 'محرك',
  apu: 'وحدة الطاقة المساعدة APU',
  landing_gear: ' tren الهبوط',
};

export const componentReserveBases: Record<string, string> = {
  flight_hour: 'ساعة طيران FH',
  flight_cycle: 'دورة FC',
  calendar_month: 'شهر تقويمي',
};

export const maxComponentReserves = 12;

export function validateComponentReserveData(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات احتياطي صيانة المكون غير صالحة');
  const d = raw as Record<string, unknown>;
  const aircraftId = text(d.aircraftId, 'الطائرة', 100);
  const componentId = d.componentId ? text(d.componentId, 'المكوّن', 100) : '';
  const contractId = d.contractId ? text(d.contractId, 'عقد الإيجار', 100) : '';
  const componentType = String(d.componentType ?? '');
  if (!Object.prototype.hasOwnProperty.call(componentReserveTypes, componentType)) throw Error('نوع المكوّن غير صالح (محرك / APU / tren الهبوط)');
  const name = text(d.name, 'اسم برنامج الاحتياطي', 150);
  const reference = text(d.reference || '', 'المرجع', 100, false);
  const accrualStart = day(d.accrualStart, 'بداية تراكم الاحتياطي');
  // Optional shop-visit / return thresholds.
  const limitsRaw = (d.limits && typeof d.limits === 'object' && !Array.isArray(d.limits)) ? (d.limits as Record<string, unknown>) : {};
  const limits = {
    hours: limitsRaw.hours === '' || limitsRaw.hours === null || limitsRaw.hours === undefined ? '' : amount(limitsRaw.hours, 'حد الساعات', 1),
    cycles: limitsRaw.cycles === '' || limitsRaw.cycles === null || limitsRaw.cycles === undefined ? '' : amount(limitsRaw.cycles, 'حد الدورات', 1),
    expiryDate: limitsRaw.expiryDate ? day(limitsRaw.expiryDate, 'تاريخ انتهاء الحد') : '',
  };
  const consumedHours = d.consumedHours === '' || d.consumedHours === null || d.consumedHours === undefined ? 0 : amount(d.consumedHours, 'الساعات المستهلكة', 0);
  const consumedCycles = d.consumedCycles === '' || d.consumedCycles === null || d.consumedCycles === undefined ? 0 : amount(d.consumedCycles, 'الدورات المستهلكة', 0);
  if (!Array.isArray(d.reserves) || !d.reserves.length || d.reserves.length > maxComponentReserves) throw Error('أضف من 1 إلى ' + maxComponentReserves + ' بند احتياطي');
  const seen = new Set<string>();
  const reserves = (Array.isArray(d.reserves) ? d.reserves : []).map((line: unknown) => {
    const rec = (line && typeof line === 'object' && !Array.isArray(line)) ? (line as Record<string, unknown>) : {};
    const code = text(rec.code, 'رمز بند الاحتياطي', 60).toUpperCase();
    if (seen.has(code)) throw Error('بند احتياطي مكرر: ' + code);
    seen.add(code);
    if (!componentReserveBases[rec.basis as string]) throw Error('أساس احتساب غير صالح للبند ' + code);
    const rate = amount(rec.rate, 'معدل البند ' + code, 0.000001);
    const cap = rec.cap === '' || rec.cap === null || rec.cap === undefined ? 0 : amount(rec.cap, 'سقف البند ' + code, 0);
    const openingBalance = rec.openingBalance === '' || rec.openingBalance === null || rec.openingBalance === undefined ? 0 : amount(rec.openingBalance, 'الرصيد الافتتاحي للبند ' + code, 0);
    if (cap > 0 && openingBalance > cap) throw Error('الرصيد الافتتاحي للبند ' + code + ' يتجاوز سقفه');
    return {code, basis: rec.basis as string, rate, cap, openingBalance};
  });
  return {
    aircraftId,
    componentId,
    contractId,
    componentType,
    name,
    reference,
    accrualStart,
    limits,
    consumedHours,
    consumedCycles,
    reserves,
    notes: text(d.notes || '', 'ملاحظات', 2000, false),
  };
}

interface ComponentReserveContext { records: any[]; items: any[]; planning: any[]; flights: any[] }

export function normalizeComponentReserve(raw: unknown, old: unknown, c: ComponentReserveContext) {
  const dep = newDependencies();
  const data = validateComponentReserveData(raw);
  const plane = dep.add('records', (c.records || []).find((p: any) => p.kind === 'aircraft' && p.id === data.aircraftId));
  if (plane.data.profileStatus !== 'verified') throw Error('أكمل بطاقة الطائرة والتحقق منها قبل تسجيل احتياطي صيانة المكون');
  if (data.componentId) {
    const comp = dep.add('planning_items', (c.planning || []).find((p: any) => p.id === data.componentId && p.kind === 'component' && p.state === 'approved'));
    const aid = componentAircraftId(comp, c.planning || []);
    if (aid !== plane.id) throw Error('المكوّن المحدد غير مركب على هذه الطائرة');
  }
  if (data.contractId) {
    const contract = dep.add('extension_items', (c.items || []).find((r: any) => r.id === data.contractId && r.kind === 'lease_contract'));
    if (contract.state !== 'approved') throw Error('ربط احتياطي المكون يتطلب عقد إيجار معتمد');
    if (contract.data.aircraftId !== plane.id) throw Error('طائرة احتياطي المكون لا تطابق عقد الإيجار');
  }
  const oldRecord = (old && typeof old === 'object' && !Array.isArray(old)) ? (old as {id?: string; data?: Record<string, unknown>}) : null;
  if (oldRecord && oldRecord.data?.aircraftId !== plane.id) throw Error('الطائرة ثابتة بعد الإنشاء');
  if (oldRecord && oldRecord.data?.contractId && data.contractId !== oldRecord.data.contractId) throw Error('عقد الإيجار المرتبط ثابت بعد الإنشاء');
  if (oldRecord && data.componentId && oldRecord.data?.componentId !== data.componentId) throw Error('المكوّن ثابت بعد الإنشاء');
  const clash = (c.items || []).find((r: any) => r.id !== oldRecord?.id && r.kind === 'component_reserve' && r.state === 'approved' && String(r.data?.aircraftId) === plane.id && String(r.data?.componentId || '') === data.componentId);
  if (clash) throw Error('يوجد احتياطي صيانة مسجل بالفعل لهذا المكوّن: ' + clash.code);
  return {checks: dep.checks, data: {...data, aircraftId: plane.id}};
}

function evaluateLimit(limit: unknown, consumed: number) {
  if (limit === '' || limit === null || limit === undefined) return {limit: null, consumed, remaining: null, state: 'unset'};
  const l = Number(limit);
  if (!Number.isFinite(l)) return {limit: null, consumed, remaining: null, state: 'unset'};
  const remaining = round(l - consumed, 1);
  return {limit: l, consumed: round(consumed, 1), remaining, state: remaining <= 0 ? 'exceeded' : remaining <= l * 0.1 ? 'due' : 'ok'};
}

export function componentReserveAccrual(row: any, c: ComponentReserveContext, now = Date.now()) {
  const data = row.data as Record<string, unknown>;
  const plane = (c.records || []).find((p: any) => p.kind === 'aircraft' && p.id === data.aircraftId);
  let hours = 0, cycles = 0, hasComponent = false;
  if (data.componentId) {
    const comp = (c.planning || []).find((p: any) => p.id === data.componentId && p.kind === 'component');
    if (comp) {
      try {
        const life = resolvedComponentLife(comp, c.planning || [], c.records || []);
        hours = Number(life.hours) || 0;
        cycles = Number(life.cycles) || 0;
        hasComponent = true;
      } catch {
        hours = Number(data.consumedHours) || 0;
        cycles = Number(data.consumedCycles) || 0;
      }
    } else {
      hours = Number(data.consumedHours) || 0;
      cycles = Number(data.consumedCycles) || 0;
    }
  } else {
    hours = Number(data.consumedHours) || 0;
    cycles = Number(data.consumedCycles) || 0;
  }
  const months = completeMonths(String(data.accrualStart), now);
  const reserves = (data.reserves as any[]).map((reserve: any) => {
    const accrued = reserve.openingBalance + (reserve.basis === 'flight_hour' ? hours * reserve.rate : reserve.basis === 'flight_cycle' ? cycles * reserve.rate : months * reserve.rate);
    const capped = reserve.cap > 0 ? Math.min(reserve.cap, accrued) : accrued;
    return {
      code: reserve.code,
      basis: reserve.basis,
      rate: reserve.rate,
      cap: reserve.cap,
      openingBalance: reserve.openingBalance,
      accrued: round(capped, 2),
      remainingToCap: reserve.cap > 0 ? round(Math.max(0, reserve.cap - capped), 2) : null,
      capped: reserve.cap > 0 && capped + 0.000001 >= reserve.cap,
    };
  });
  const limits = data.limits as {hours: any; cycles: any; expiryDate: any};
  return {
    reserveId: row.id,
    code: row.code,
    aircraftId: data.aircraftId,
    aircraft: plane ? String(plane.data?.name) : null,
    componentId: data.componentId,
    contractId: data.contractId || '',
    componentType: data.componentType,
    name: data.name,
    reference: data.reference,
    state: row.state,
    accrualStart: data.accrualStart,
    consumed: {hours: round(hours, 3), cycles: round(cycles, 3), months},
    reserves,
    totals: {accrued: round(reserves.reduce((n: number, r: any) => n + r.accrued, 0), 2)},
    limits: {hours: evaluateLimit(limits?.hours, hours), cycles: evaluateLimit(limits?.cycles, cycles), expiryDate: limits?.expiryDate || null},
    partial: !hasComponent && !!data.componentId,
  };
}

export function componentReservePortfolio(rows: unknown, c: ComponentReserveContext, now = Date.now()) {
  const list = Array.isArray(rows) ? (rows as any[]) : [];
  const all = list.filter((r: any) => r.kind === 'component_reserve');
  // The UI needs every workflow state (with etag) to edit, submit, review and approve a reserve.
  // Portfolio totals and alerts remain approved-only, exactly like redelivery settlements.
  const items = all.map((r: any) => {
    const d = (r.data || {}) as any;
    return {
      ...componentReserveAccrual(r, c, now),
      etag: r.etag,
      evidenceVersionIds: [...(d.evidenceVersionIds || [])],
      notes: d.notes || '',
      rawLimits: d.limits || {hours: '', cycles: '', expiryDate: ''},
      consumedHours: d.consumedHours ?? 0,
      consumedCycles: d.consumedCycles ?? 0,
    };
  });
  const approved = items.filter((r: any) => r.state === 'approved');
  const total = (key: 'accrued') => approved.length && approved.some((r: any) => r.totals[key] !== null) ? round(approved.reduce((n: number, r: any) => n + Number(r.totals[key] || 0), 0), 2) : null;
  const alerting = approved.filter((r: any) => ['exceeded', 'due'].includes(r.limits.hours.state) || ['exceeded', 'due'].includes(r.limits.cycles.state)).length;
  return {
    asOf: new Date(now).toISOString(),
    items,
    totals: {records: approved.length, accrued: total('accrued'), alerts: alerting},
    partial: approved.some((r: any) => r.partial),
  };
}
