// Shared presentation constants for aircraft lease contracts (0.48.0).
// Kept free of server imports so client components can use the Arabic labels.
export const maxLeaseReserves = 12;

// Readable label for a lease contract: the contract reference when recorded,
// else the stored code unless it is the auto-generated kind-id placeholder.
export function leaseReference(row: any): string {
  const data = row?.data || {};
  const reference = String(data.reference || '').trim();
  if (reference) return reference;
  const code = String(row?.code || '').trim();
  if (code && !/^lease_contract-[0-9a-f-]{8,}$/i.test(code)) return code;
  const lessor = String(data.lessor || '').trim();
  return lessor || '—';
}
export const maxLeaseAttachments = 10;

export const leaseTypes: Record<string, string> = {
  dry: 'إيجار جاف — الصيانة على المستأجر',
  wet: 'إيجار رطب — التشغيل والصيانة على المؤجر',
};

export const leaseReserveBases: Record<string, string> = {
  flight_hour: 'ساعة طيران FH',
  flight_cycle: 'دورة FC',
  calendar_month: 'شهر تقويمي',
};

export const leaseStateLabels: Record<string, string> = {
  not_started: 'لم يبدأ التراكم',
  active: 'سارٍ',
  ended: 'بلغ نهاية الإيجار',
};

export const leaseSettlementCycles: Record<string, string> = {
  monthly: 'شهري',
  quarterly: 'ربع سنوي',
  semi_annual: 'نصف سنوي',
  annual: 'سنوي',
};

// شروط إعادة التسليم المعتمدة في العقد؛ الترتيب نفسه يُحفظ على السجل.
export const leaseReturnConditions: { code: string; label: string }[] = [
  { code: 'c_check', label: 'فحص C-Check ساري المفعول' },
  { code: 'records', label: 'سجلات الصيانة كاملة ومحدثة' },
  { code: 'directives', label: 'التوجيهات الإلزامية منفذة' },
  { code: 'life_limits', label: 'حدود عمر المكونات موثقة' },
  { code: 'deferred', label: 'الأعطال المؤجلة موثقة ومعتمدة' },
  { code: 'modifications', label: 'التعديلات وSTC موثقة' },
  { code: 'manuals', label: 'دليل الصيانة المعتمد على المتن' },
];

// 0.61.0 — دورة تسوية كشف المؤجر: مهلة السداد بعد نهاية الفترة، وحد مطابقة يُعلن
// صراحةً بدل إخفاء الفرق بين مطالبة المؤجر والمستحق المحسوب من دفتر الرحلات.
export const leaseSettlementGraceDays = 30;
export const leaseClaimTolerancePct = 1;
export const leaseClaimToleranceFloor = 1;

export const leaseSettlementStates: Record<string, string> = {
  upcoming: 'لم تبدأ',
  current: 'جارية',
  due: 'مستحقة',
  overdue: 'متأخرة',
  pending: 'بانتظار الاعتماد',
  recorded: 'مسجلة',
  rejected: 'مرفوضة',
};

export const leaseClaimStates: Record<string, string> = {
  matched: 'مطابقة',
  over_claim: 'مطالبة أعلى من المستحق',
  under_claim: 'مطالبة أقل من المستحق',
  unverified: 'غير قابلة للمطابقة (فترة لم تنتهِ)',
};

export const leaseCreditStates: Record<string, string> = {
  unpaid: 'بلا ائتمان مسجل',
  partial: 'ائتمان جزئي',
  settled: 'مطابقة ومسددة',
};

export const leaseNoticeStates: Record<string, string> = {
  upcoming: 'نافذة الإشعار لم تُفتح',
  open: 'نافذة إشعار الإرجاع مفتوحة',
  passed: 'انتهى الإيجار',
};

export function leaseSettlementDefaults(contractId = '', periodIndex = '') {
  return {
    contractId,
    periodIndex,
    statementReference: '',
    statementDate: '',
    claimed: '',
    credited: '',
    evidenceVersionIds: [],
    note: '',
  };
}

export const leaseReturnLabels: Record<string, string> = {
  unset: 'لا حد مسجل',
  ok: 'داخل الحد',
  due: 'قريب من الحد',
  exceeded: 'متجاوز',
  unknown: 'تعذر التوقع',
};

export function leaseFormDefaults(aircraftId = '') {
  return {
    aircraftId,
    lessor: '',
    reference: '',
    leaseType: 'dry',
    accrualStart: '',
    redeliveryDate: '',
    plannedUtilization: { hoursPerDay: '', cyclesPerDay: '' },
    returnLimits: { hours: '', cycles: '' },
    contractDate: '',
    ampReference: '',
    settlementCycle: 'monthly',
    returnNoticeDays: '90',
    terminationNoticeDate: '',
    securityDeposit: '',
    phaseInCost: '',
    phaseOutCost: '',
    rouAsset: '',
    leaseLiability: '',
    discountRatePct: '',
    redeliveryLocation: '',
    returnConditions: [],
    reserves: [{ code: 'AIRFRAME', basis: 'flight_hour', rate: '', cap: '', openingBalance: '' }],
    attachments: [],
    billing: leaseBillingDefaults(),
    notes: '',
  };
}

// 0.73.0 — شروط الفوترة والتحصيل (P0-1).
export const leaseBillingMethods: Record<string, string> = {
  fixed: 'إيجار شهري ثابت',
  pbh: 'دفع بالساعة/الدورة PBH',
  fixed_overrun: 'ثابت + تجاوز حدود',
};

export const leasePaymentMethods: Record<string, string> = {
  bank_transfer: 'تحويل بنكي',
  cash: 'نقدًا',
  cheque: 'شيك',
  other: 'أخرى',
};

export const leaseInvoiceStates: Record<string, string> = {
  draft: 'مسودة',
  pending: 'بانتظار الاعتماد',
  issued: 'صادرة',
  partial: 'مدفوعة جزئيًا',
  paid: 'مدفوعة',
  overdue: 'متأخرة',
  rejected: 'مرفوضة',
};

export function leaseBillingDefaults() {
  return {currency: 'USD', method: 'fixed', monthlyRent: '', hourlyRate: '', cycleRate: '', overrunHours: '', overrunCycles: '', escalationPct: '0', paymentTermsDays: '30', graceDays: '0', lateFeePct: '0', fxRate: '1'};
}

export function leaseInvoiceDefaults(contractId = '', periodIndex = '') {
  return {contractId, periodIndex: String(periodIndex ?? ''), invoiceDate: new Date().toISOString().slice(0, 10), adjustment: '', adjustmentNote: '', evidenceVersionIds: [], note: ''};
}
