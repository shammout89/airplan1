import {newDependencies} from './domain';
import {canonical, normalizeDamagePayload} from './field-protocol';

// Damage findings assessed against an SRM reference. Stored as a controlled record so
// engineering review, evidence and approval are the same as every other technical record.
export const damageKinds = ['damage_finding'];

function note(value: unknown) {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value !== 'string' || value.trim().length > 2000) throw Error('تحقق من ملاحظات بلاغ الضرر');
  return value.trim();
}

export function normalizeDamageFinding(raw: Record<string, unknown>, old: Record<string, unknown> | null, c: Record<string, unknown>) {
  const dep = newDependencies();
  const plane = dep.add('records', (c.records as Record<string,unknown>[]).find((p: Record<string, unknown>) => p.kind === 'aircraft' && p.id === raw.aircraftId));
  if (plane.data.profileStatus !== 'verified') throw Error('أكمل بطاقة الطائرة والتحقق منها قبل تسجيل ضرر');
  if (old && (old.data as Record<string,unknown>).aircraftId !== plane.id) throw Error('طائرة بلاغ الضرر ثابتة بعد الإنشاء');
  const payload = normalizeDamagePayload(raw);
  let sourceReportId: string | null = null;
  if (raw.sourceReportId) {
    const report = dep.add('extension_items', (c.items as Record<string,unknown>[]).find((i: Record<string, unknown>) => i.id === raw.sourceReportId && i.kind === 'field_report'));
    if (report.data.aircraftId !== plane.id) throw Error('تقرير الميدان لا يخص هذه الطائرة');
    if (report.data.type === 'damage_update') throw Error('تحديث ضرر مسجل لا يُحوَّل إلى بلاغ جديد؛ استخدم السجل الأصلي');
    sourceReportId = report.id;
  }
  const evidenceVersionIds = raw.evidenceVersionIds === undefined ? [] : raw.evidenceVersionIds;
  if (!Array.isArray(evidenceVersionIds)) throw Error('أدلة بلاغ الضرر غير صالحة');
  return {checks: dep.checks, data: {aircraftId: plane.id, ...payload, sourceReportId, evidenceVersionIds, notes: note(raw.notes)}};
}

// Restore-time check: the stored assessment must match a fresh evaluation of the stored
// dimensions and SRM allowable, so an edited assessment cannot survive a restore.
export function validateDamageFinding(data: Record<string, unknown>) {
  const check = normalizeDamagePayload(data);
  for (const key of ['zoneCode', 'zoneLabel', 'view', 'x', 'y', 'damageType', 'dimensions', 'srm', 'assessment', 'description', 'discoveredAt']) {
    if (canonical((check as Record<string, unknown>)[key]) !== canonical(data[key])) throw Error('بيانات ضرر غير مطابقة لتقييمها المسجل');
  }
  return check;
}
