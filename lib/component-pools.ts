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
  if (!poolTypes[raw.poolType]) throw Error('حدد نوع المجمع');
  if (!currencies[raw.currency]) throw Error('عملة المجمع غير مدعومة');
  const contactEmail = text(raw.contactEmail || '', 'بريد جهة المجمع', 200, false);
  if (contactEmail && !emailShape(contactEmail)) throw Error('بريد جهة المجمع غير صالح');
  return {
    poolType: raw.poolType,
    name: text(raw.name, 'اسم المجمع', 150),
    provider: text(raw.provider, 'جهة المجمع', 150),
    agreementRef: text(raw.agreementRef, 'مرجع الاتفاقية', 100),
    model: text(raw.model || '', 'طراز الانطباق', 80, false),
    feePerDay: rate(raw.feePerDay ?? 0, 'أجرة الإعارة اليومية', 0, 1e9),
    currency: raw.currency,
    maxLoanDays: Math.round(rate(raw.maxLoanDays, 'الحد الأقصى لأيام الإعارة', 1, 3650)),
    returnCondition: text(raw.returnCondition || '', 'شرط الإرجاع', 500, false),
    contactEmail,
    notes: text(raw.notes || '', 'ملاحظات', 2000, false),
  };
}

export function normalizePool(raw: unknown, old: unknown, c: unknown) {
  const dep = newDependencies();
  const data = validatePoolData(raw);
  if (old && (old.data.provider !== data.provider || old.data.agreementRef !== data.agreementRef)) throw Error('جهة المجمع ومرجع الاتفاقية ثابتان بعد الإنشاء');
  const clash = c.items.find((r: unknown) => r.id !== old?.id && r.kind === 'component_pool' && r.state !== 'draft' && r.data.provider.trim().toLowerCase() === data.provider.toLowerCase() && r.data.agreementRef === data.agreementRef);
  if (clash) throw Error('يوجد مجمع آخر بالاتفاقية نفسها: ' + clash.code);
  if (raw.evidenceVersionIds !== undefined && !Array.isArray(raw.evidenceVersionIds)) throw Error('أدلة المجمع غير صالحة');
  return {checks: dep.checks, data: {...data, evidenceVersionIds: Array.isArray(raw.evidenceVersionIds) ? raw.evidenceVersionIds : []}};
}

export function validateLoanData(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات إعارة المكون غير صالحة');
  if (!loanDirections[raw.direction]) throw Error('حدد اتجاه الإعارة');
  const outDate = day(raw.outDate, 'تاريخ الخروج');
  const dueDate = day(raw.dueDate, 'تاريخ الاستحقاق');
  if (dueDate < outDate) throw Error('تاريخ الاستحقاق قبل تاريخ الخروج');
  const returnDate = day(raw.returnDate || '', 'تاريخ الإرجاع', false);
  if (returnDate && returnDate < outDate) throw Error('تاريخ الإرجاع قبل تاريخ الخروج');
  const aircraftId = raw.aircraftId ? text(raw.aircraftId, 'الطائرة', 100) : '';
  if (raw.direction === 'borrowed' && !aircraftId && !raw.componentId) throw Error('الإعارة المستلمة تتطلب الطائرة المستفيدة أو مكونها');
  return {
    poolId: text(raw.poolId, 'المجمع', 100),
    direction: raw.direction,
    aircraftId,
    componentId: raw.componentId ? text(raw.componentId, 'المكون', 100) : '',
    partNumber: text(raw.partNumber, 'رقم القطعة', 80),
    serialNumber: text(raw.serialNumber, 'الرقم التسلسلي', 80),
    outDate, dueDate, returnDate,
    exchangeRef: text(raw.exchangeRef || '', 'مرجع التبديل', 100, false),
    recipient: text(raw.recipient || '', 'الجهة المستلمة', 150, raw.direction === 'loaned_out'),
    notes: text(raw.notes || '', 'ملاحظات', 2000, false),
  };
}

export function normalizeLoan(raw: unknown, old: unknown, c: unknown, now = Date.now()) {
  const dep = newDependencies();
  const data = validateLoanData(raw);
  if (data.returnDate && data.returnDate > todayISO(now)) throw Error('تاريخ الإرجاع لا يكون في المستقبل');
  const pool = dep.add('extension_items', c.items.find((r: unknown) => r.id === data.poolId && r.kind === 'component_pool'));
  if (pool.state !== 'approved') throw Error('لا تُسجل الإعارة قبل اعتماد المجمع');
  if (data.aircraftId) dep.add('records', c.records.find((r: unknown) => r.kind === 'aircraft' && r.id === data.aircraftId));
  if (data.componentId) {
    const component = dep.add('planning_items', c.planning.find((p: unknown) => p.id === data.componentId && p.kind === 'component'));
    const owner = componentAircraftId(component, c.planning);
    if (data.aircraftId && owner !== data.aircraftId) throw Error('المكون المحدد لا يتبع الطائرة المحددة');
    if (!data.aircraftId) data.aircraftId = owner || '';
  }
  const duplicate = c.items.find((r: unknown) => r.id !== old?.id && r.kind === 'pool_loan' && r.state !== 'draft' && r.data.poolId === pool.id && r.data.serialNumber.trim().toLowerCase() === data.serialNumber.trim().toLowerCase() && !r.data.returnDate);
  if (duplicate) throw Error('توجد إعارة مفتوحة للرقم التسلسلي نفسه: ' + duplicate.code);
  if (old && (old.data.poolId !== pool.id || old.data.serialNumber !== data.serialNumber || old.data.direction !== data.direction)) throw Error('المجمع والرقم التسلسلي والاتجاه ثابتة بعد الإنشاء');
  if (raw.evidenceVersionIds !== undefined && !Array.isArray(raw.evidenceVersionIds)) throw Error('أدلة الإعارة غير صالحة');
  return {checks: dep.checks, data: {...data, aircraftId: data.aircraftId || '', evidenceVersionIds: Array.isArray(raw.evidenceVersionIds) ? raw.evidenceVersionIds : []}};
}

// Derived loan status and accrued fee. A borrowed unit is a cost, a loaned-out
// unit is income; the fee is an estimate of days held times the pool daily rate.
export function loanStatus(loan: unknown, pool: unknown, now = Date.now()) {
  const today = todayISO(now);
  const data = loan.data || {};
  const held = data.returnDate ? data.returnDate : today;
  const daysOut = Math.max(0, daysBetween(data.outDate, held));
  const overdueDays = data.returnDate ? 0 : data.dueDate < today ? daysBetween(data.dueDate, today) : 0;
  const state = data.returnDate ? 'returned' : overdueDays > 0 ? 'overdue' : daysBetween(today, data.dueDate) <= 3 ? 'due_soon' : 'out';
  const feePerDay = Number(pool?.data?.feePerDay || 0), currency = pool?.data?.currency || 'USD';
  const amount = Math.round(daysOut * feePerDay * 100) / 100;
  const maxLoanDays = Number(pool?.data?.maxLoanDays || 0);
  return {
    loanId: loan.id,
    code: loan.code,
    poolId: data.poolId,
    poolName: pool?.data?.name || '',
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
