import {newDependencies} from './domain';
import {componentAircraftId} from './component-tree';
import {currencies,poolTypes,loanDirections} from './pool-labels';

// Rotable pools and component loans. A loan is an approved controlled record;
// its overdue state and accrued fee are derived from dates and the pool terms.

const DAY = 86400000;
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

function text(value: unknown, label: string, max = 200, required = true) {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw Error('تحقق من ' + label);
  return value.trim();
}
function day(value: unknown, label: string, required = true) {
  if ((value === '' || value === null || value === undefined) && !required) return '';
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(value + 'T00:00:00.000Z').toISOString().slice(0, 10) !== value) throw Error('تحقق من ' + label + ' بصيغة YYYY-MM-DD');
  return value;
}
function rate(value: unknown, label: string, min: number, max: number) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number < min || number > max) throw Error('تحقق من ' + label);
  return round(number, 4);
}
const todayISO = (now: number) => new Date(now).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to + 'T00:00:00.000Z') - Date.parse(from + 'T00:00:00.000Z')) / DAY);
const emailShape = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;

export function validatePoolData(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات مجمع المكونات غير صالحة');
  const r = raw as Record<string,unknown>;
  if (!poolTypes[String(r.poolType)]) throw Error('حدد نوع المجمع');
  if (!currencies[String(r.currency)]) throw Error('عملة المجمع غير مدعومة');
  const contactEmail = text(r.contactEmail || '', 'بريد جهة المجمع', 200, false);
  if (contactEmail && !emailShape(contactEmail)) throw Error('بريد جهة المجمع غير صالح');
  return {
    poolType: r.poolType,
    name: text(r.name, 'اسم المجمع', 150),
    provider: text(r.provider, 'جهة المجمع', 150),
    agreementRef: text(r.agreementRef, 'مرجع الاتفاقية', 100),
    model: text(r.model || '', 'طراز الانطباق', 80, false),
    feePerDay: rate(r.feePerDay ?? 0, 'أجرة الإعارة اليومية', 0, 1e9),
    currency: r.currency,
    maxLoanDays: Math.round(rate(r.maxLoanDays, 'الحد الأقصى لأيام الإعارة', 1, 3650)),
    returnCondition: text(r.returnCondition || '', 'شرط الإرجاع', 500, false),
    contactEmail,
    notes: text(r.notes || '', 'ملاحظات', 2000, false),
  };
}

export function normalizePool(raw: unknown, old: Record<string,unknown> | null, c: {items:Record<string,unknown>[];records?:Record<string,unknown>[];planning?:Record<string,unknown>[]}) {
  const dep = newDependencies();
  const data = validatePoolData(raw);
  const od = (old && typeof old.data === 'object' && !Array.isArray(old.data)) ? old.data as Record<string,unknown> : {};
  if (old && (od.provider !== data.provider || od.agreementRef !== data.agreementRef)) throw Error('جهة المجمع ومرجع الاتفاقية ثابتان بعد الإنشاء');
  const clash = c.items.find((r: Record<string,unknown>) => r.id !== old?.id && r.kind === 'component_pool' && r.state !== 'draft' && ((r.data as Record<string,unknown>).provider as string).trim().toLowerCase() === data.provider.toLowerCase() && (r.data as Record<string,unknown>).agreementRef === data.agreementRef);
  if (clash) throw Error('يوجد مجمع آخر بالاتفاقية نفسها: ' + clash.code);
  if ((raw as Record<string,unknown>).evidenceVersionIds !== undefined && !Array.isArray((raw as Record<string,unknown>).evidenceVersionIds)) throw Error('أدلة المجمع غير صالحة');
  return {checks: dep.checks, data: {...data, evidenceVersionIds: Array.isArray((raw as Record<string,unknown>).evidenceVersionIds) ? (raw as Record<string,unknown>).evidenceVersionIds : []}};
}

export function validateLoanData(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات إعارة المكون غير صالحة');
  const r = raw as Record<string,unknown>;
  if (!loanDirections[String(r.direction)]) throw Error('حدد اتجاه الإعارة');
  const outDate = day(r.outDate, 'تاريخ الخروج');
  const dueDate = day(r.dueDate, 'تاريخ الاستحقاق');
  if (dueDate < outDate) throw Error('تاريخ الاستحقاق قبل تاريخ الخروج');
  const returnDate = day(r.returnDate || '', 'تاريخ الإرجاع', false);
  if (returnDate && returnDate < outDate) throw Error('تاريخ الإرجاع قبل تاريخ الخروج');
  const aircraftId = r.aircraftId ? text(r.aircraftId, 'الطائرة', 100) : '';
  if (r.direction === 'borrowed' && !aircraftId && !r.componentId) throw Error('الإعارة المستلمة تتطلب الطائرة المستفيدة أو مكونها');
  return {
    poolId: text(r.poolId, 'المجمع', 100),
    direction: r.direction,
    aircraftId,
    componentId: r.componentId ? text(r.componentId, 'المكون', 100) : '',
    partNumber: text(r.partNumber, 'رقم القطعة', 80),
    serialNumber: text(r.serialNumber, 'الرقم التسلسلي', 80),
    outDate, dueDate, returnDate,
    exchangeRef: text(r.exchangeRef || '', 'مرجع التبديل', 100, false),
    recipient: text(r.recipient || '', 'الجهة المستلمة', 150, r.direction === 'loaned_out'),
    notes: text(r.notes || '', 'ملاحظات', 2000, false),
  };
}

export function normalizeLoan(raw: unknown, old: Record<string,unknown> | null, c: {items:Record<string,unknown>[];records?:Record<string,unknown>[];planning?:Record<string,unknown>[]}, now = Date.now()) {
  const dep = newDependencies();
  const data = validateLoanData(raw);
  if (data.returnDate && data.returnDate > todayISO(now)) throw Error('تاريخ الإرجاع لا يكون في المستقبل');
  const pool = dep.add('extension_items', c.items.find((r: Record<string,unknown>) => r.id === data.poolId && r.kind === 'component_pool'));
  if (pool.state !== 'approved') throw Error('لا تُسجل الإعارة قبل اعتماد المجمع');
  if (data.aircraftId) dep.add('records', c.records?.find((r: Record<string,unknown>) => r.kind === 'aircraft' && r.id === data.aircraftId));
  if (data.componentId) {
    const component = dep.add('planning_items', c.planning?.find((p: Record<string,unknown>) => p.id === data.componentId && p.kind === 'component'));
    const owner = componentAircraftId(component, c.planning || []);
    if (data.aircraftId && owner !== data.aircraftId) throw Error('المكون المحدد لا يتبع الطائرة المحددة');
    if (!data.aircraftId) data.aircraftId = owner || '';
  }
  const duplicate = c.items.find((r: Record<string,unknown>) => r.id !== old?.id && r.kind === 'pool_loan' && r.state !== 'draft' && (r.data as Record<string,unknown>).poolId === pool.id && String((r.data as Record<string,unknown>).serialNumber).trim().toLowerCase() === data.serialNumber.trim().toLowerCase() && !(r.data as Record<string,unknown>).returnDate);
  if (duplicate) throw Error('توجد إعارة مفتوحة للرقم التسلسلي نفسه: ' + duplicate.code);
  const ood = (old && typeof old.data === 'object' && !Array.isArray(old.data)) ? old.data as Record<string,unknown> : {};
  if (old && (ood.poolId !== pool.id || ood.serialNumber !== data.serialNumber || ood.direction !== data.direction)) throw Error('المجمع والرقم التسلسلي والاتجاه ثابتة بعد الإنشاء');
  if ((raw as Record<string,unknown>).evidenceVersionIds !== undefined && !Array.isArray((raw as Record<string,unknown>).evidenceVersionIds)) throw Error('أدلة الإعارة غير صالحة');
  return {checks: dep.checks, data: {...data, aircraftId: data.aircraftId || '', evidenceVersionIds: Array.isArray((raw as Record<string,unknown>).evidenceVersionIds) ? (raw as Record<string,unknown>).evidenceVersionIds : []}};
}

// Derived loan status and accrued fee. A borrowed unit is a cost, a loaned-out
// unit is income; the fee is an estimate of days held times the pool daily rate.
export function loanStatus(loan: Record<string,unknown>, pool: Record<string,unknown> | null, now = Date.now()) {
  const today = todayISO(now);
  const data = (loan.data && typeof loan.data === 'object' && !Array.isArray(loan.data)) ? loan.data as Record<string,unknown> : {};
  const held = data.returnDate ? data.returnDate : today;
  const daysOut = Math.max(0, daysBetween(String(data.outDate), String(held)));
  const overdueDays = data.returnDate ? 0 : String(data.dueDate) < today ? daysBetween(String(data.dueDate), today) : 0;
  const state = data.returnDate ? 'returned' : overdueDays > 0 ? 'overdue' : daysBetween(today, String(data.dueDate)) <= 3 ? 'due_soon' : 'out';
  const poolData = (pool && typeof pool.data === 'object' && !Array.isArray(pool.data)) ? pool.data as Record<string,unknown> : {};
  const feePerDay = Number(poolData.feePerDay || 0), currency = poolData.currency || 'USD';
  const amount = Math.round(daysOut * feePerDay * 100) / 100;
  const maxLoanDays = Number(poolData.maxLoanDays || 0);
  return {
    loanId: loan.id,
    code: loan.code,
    poolId: data.poolId,
    poolName: poolData.name || '',
    direction: data.direction,
    aircraftId: data.aircraftId || '',
    componentId: data.componentId || '',
    partNumber: data.partNumber,
    serialNumber: data.serialNumber,
    outDate: data.outDate,
    dueDate: data.dueDate,
    returnDate: data.returnDate || '',
    exchangeRef: data.exchangeRef || '',
    daysOut,
    overdueDays,
    state,
    beyondPoolTerm: maxLoanDays > 0 && daysOut > maxLoanDays,
    fee: {direction: data.direction === 'borrowed' ? 'cost' : 'income',currency,amount},
    approvalState: loan.state,
  };
}
