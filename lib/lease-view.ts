// Shared presentation constants for aircraft lease contracts (0.48.0).
// Kept free of server imports so client components can use the Arabic labels.
export const maxLeaseReserves = 12;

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
    redeliveryLocation: '',
    returnConditions: [],
    reserves: [{ code: 'AIRFRAME', basis: 'flight_hour', rate: '', cap: '', openingBalance: '' }],
    evidenceVersionIds: [],
    notes: '',
  };
}
