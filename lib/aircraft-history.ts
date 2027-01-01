// Aircraft history log and transfer history.
export const aircraftHistoryTypes: Record<string, string> = {
  registration: 'تسجيل / تجديد تسجيل',
  transfer: 'نقل الطائرة بين مشغّلين',
  owner_change: 'تغيير المالك',
  operator_change: 'تغيير المشغّل',
  lease_change: 'تغيير الإيجار / المؤجر',
  acceptance: 'تسليم / قبول',
  modification: 'تعديل أو إصلاح',
  other: 'حدث آخر',
};
const CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f]/;
function text(v: unknown, label: string, max: number, required = false) {
  const s = v == null ? '' : String(v).trim();
  if (required && !s) throw Error(label + ' مطلوب');
  if (s.length > max || CONTROL.test(s)) throw Error(label + ' غير صالح');
  return s;
}
export function normalizeAircraftHistory(raw: unknown, old: any = null) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات سجل الطائرة غير صالحة');
  const d = raw as Record<string, unknown>;
  const aircraftId = text(d.aircraftId ?? old?.data?.aircraftId, 'الطائرة', 100, true);
  const eventType = String(d.eventType ?? '');
  if (!Object.hasOwn(aircraftHistoryTypes, eventType)) throw Error('نوع الحدث غير صالح');
  const date = String(d.date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) throw Error('تاريخ الحدث غير صحيح');
  const from = text(d.from, 'الطرف السابق', 150);
  const to = text(d.to, 'الطرف الجديد', 150);
  const reference = text(d.reference, 'المرجع', 100);
  const notes = text(d.notes, 'ملاحظات', 1000);
  if (eventType === 'transfer' && (!from || !to)) throw Error('نقل الطائرة يتطلب الجهة السابقة والجهة الجديدة');
  return { aircraftId, eventType, date, from, to, reference, notes };
}
