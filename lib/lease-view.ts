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
    reserves: [{ code: 'AIRFRAME', basis: 'flight_hour', rate: '', cap: '', openingBalance: '' }],
    evidenceVersionIds: [],
    notes: '',
  };
}
