// Lessor-to-operator payment recording for lease contracts.
// Payments are separate extension records so they never overwrite the contract or the
// lessor statement. A maintenance-reserve credit links to an approved settlement and
// cannot exceed the unpaid balance of that settlement (claimed - credited - payments).

const LIMIT = 1e12;
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

export const lessorPaymentCategories: Record<string, string> = {
  mr_credit: 'Maintenance reserve credit',
  deposit_refund: 'Security deposit refund',
  cost_reimbursement: 'Cost reimbursement',
  other: 'Other',
};

export const lessorPaymentMethods: Record<string, string> = {
  bank_transfer: 'Bank transfer',
  cheque: 'Cheque',
  credit_note: 'Credit note',
  other: 'Other',
};

type PaymentRow = {id: string; code?: string; state?: string; kind?: string; data: Record<string, unknown>};
type PaymentContext = {items: PaymentRow[]};

function text(value: unknown, label: string, max = 200, required = true) {
  if (value === null || value === undefined) {
    if (!required) return '';
    throw Error('تحقق من ' + label);
  }
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw Error('تحقق من ' + label);
  return value.trim();
}

function day(value: unknown, label: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1900 || new Date(value + 'T00:00:00.000Z').toISOString().slice(0, 10) !== value) throw Error('تحقق من ' + label + ' بصيغة YYYY-MM-DD');
  return value;
}

function amount(value: unknown, label: string) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number <= 0 || number > LIMIT) throw Error('تحقق من ' + label);
  return round(number);
}

export function normalizeLessorPayment(raw: unknown, old: PaymentRow | null | undefined, c: PaymentContext, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات دفعة المؤجر غير صالحة');
  const source = raw as Record<string, unknown>;
  const contractId = text(source.contractId, 'عقد الإيجار', 100);
  const contract = c.items.find((r) => r.id === contractId && r.kind === 'lease_contract');
  if (!contract) throw Error('عقد الإيجار غير موجود');
  if (contract.state !== 'approved') throw Error('لا تُسجل دفعات المؤجر إلا على عقد إيجار معتمد');
  if (old && old.data?.contractId !== contractId) throw Error('عقد الإيجار ثابت بعد إنشاء الدفعة');

  const category = String(source.category || '');
  if (!Object.prototype.hasOwnProperty.call(lessorPaymentCategories, category)) throw Error('تصنيف دفعة المؤجر غير صالح');
  const method = String(source.method || '');
  if (!Object.prototype.hasOwnProperty.call(lessorPaymentMethods, method)) throw Error('طريقة دفع المؤجر غير صالحة');

  const currencyRaw = String(source.currency || 'USD').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currencyRaw)) throw Error('عملة الدفعة يجب أن تكون رمزًا من ثلاثة أحرف');
  const payAmount = amount(source.amount, 'مبلغ دفعة المؤجر');

  const today = new Date(now).toISOString().slice(0, 10);
  const paidDate = day(source.paidDate, 'تاريخ الدفعة');
  if (paidDate > today) throw Error('تاريخ الدفعة لا يتجاوز اليوم');

  const reference = text(source.reference || '', 'مرجع الدفعة', 120, false);
  if (reference && reference.length < 2) throw Error('مرجع الدفعة قصير جدًا');
  const notes = text(source.notes || '', 'ملاحظات الدفعة', 1000, false);

  const settlementId = text(source.settlementId || '', 'تسوية الاحتياطي', 100, false);
  let periodIndex: number | null = null;
  if (category === 'mr_credit' && !settlementId) throw Error('ائتمان احتياطي الصيانة يتطلب ربطه بتسوية معتمدة');
  if (settlementId) {
    const settlement = c.items.find((r) => r.id === settlementId && r.kind === 'lease_settlement');
    if (!settlement) throw Error('تسوية الاحتياطي غير موجودة');
    if (settlement.data?.contractId !== contractId) throw Error('تسوية الاحتياطي لا تخص عقد الإيجار المحدد');
    if (settlement.state !== 'approved') throw Error('تُربط الدفعة بتسوية احتياطي معتمدة فقط');
    periodIndex = Number(settlement.data?.periodIndex);
    if (!Number.isInteger(periodIndex) || periodIndex < 0) throw Error('فترة التسوية غير صالحة');
    const claimed = Number(settlement.data?.claimed) || 0;
    const credited = Number(settlement.data?.credited) || 0;
    const otherPayments = c.items.filter((r) => r.kind === 'lease_lessor_payment' && r.id !== old?.id && r.data?.settlementId === settlementId)
      .reduce((sum, r) => sum + (Number(r.data?.amount) || 0), 0);
    const remaining = Math.max(0, round(claimed - credited - otherPayments, 2));
    if (payAmount > remaining + 0.005) throw Error('مبلغ الدفعة يتجاوز الرصيد المتبقي من التسوية (' + remaining + ')');
  }

  return {
    data: {
      contractId,
      aircraftId: String(contract.data?.aircraftId || ''),
      settlementId,
      periodIndex,
      category,
      amount: payAmount,
      currency: currencyRaw,
      paidDate,
      method,
      reference,
      notes,
    },
  };
}
