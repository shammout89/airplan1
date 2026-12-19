import {defectOverview, defectBlockStatuses} from './defects';

// P0-3: MEL category catalogue (settings kind `mel_categories`) and per-aircraft
// readiness derived from the existing defect/deferral approval records. No new
// storage: the approved deferral clock stays the authoritative deadline.
export const MEL_CATEGORIES = ['A', 'B', 'C', 'D'] as const;
export const MEL_MAX_CATEGORIES = 100;
const CODE_RE = /^[A-Z0-9][A-Z0-9._-]{0,39}$/;

function limitNumber(value: any, label: string, integer: boolean, max: number) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > max || (integer && !Number.isInteger(n))) throw Error('تحقق من ' + label);
  return n;
}

export function normalizeMelCategoryList(raw: any, prior?: any) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items) || !raw.items.length || raw.items.length > MEL_MAX_CATEGORIES) throw Error('قائمة بنود MEL غير صالحة');
  const seen = new Set<string>();
  const items = raw.items.map((x: any) => {
    if (!x || typeof x !== 'object') throw Error('بند MEL غير صالح');
    const code = String(x.code || '').trim().toUpperCase();
    if (!CODE_RE.test(code)) throw Error('رمز بند MEL غير صالح');
    if (seen.has(code)) throw Error('رمز بند MEL مكرر');
    seen.add(code);
    const category = String(x.category || '').trim().toUpperCase();
    if (!(MEL_CATEGORIES as readonly string[]).includes(category)) throw Error('فئة بند MEL غير صالحة');
    const deferralDays = limitNumber(x.deferralDays, 'فترة التأجيل بالأيام', true, 10000);
    const deferralHours = limitNumber(x.deferralHours, 'فترة التأجيل بالساعات', false, 100000);
    if (deferralDays === null && deferralHours === null) throw Error('حدد فترة التأجيل (أيامًا أو ساعات) لبند MEL');
    const dispatchCondition = String(x.dispatchCondition || '').trim();
    if (!dispatchCondition || dispatchCondition.length > 1000) throw Error('شرط التشغيل / الإيفاد مطلوب لبند MEL');
    return {code, category, deferralDays, deferralHours, dispatchCondition, active: x.active !== false};
  });
  const previous = Array.isArray(prior?.items) ? prior.items : prior?.data?.items;
  if (Array.isArray(previous)) {
    const codes = new Set(items.map((x: any) => x.code));
    for (const p of previous) if (p?.code && !codes.has(p.code)) throw Error('لا يُحذف بند MEL سابق؛ عطّله فقط');
  }
  return {items};
}

export function melCategoriesFromSetting(setting: any) {
  const raw = setting?.data?.items;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x: any) => x && typeof x === 'object' && typeof x.code === 'string' && (MEL_CATEGORIES as readonly string[]).includes(String(x.category)) && x.active !== false)
    .map((x: any) => ({
      code: x.code,
      category: x.category,
      deferralDays: x.deferralDays ?? null,
      deferralHours: x.deferralHours ?? null,
      dispatchCondition: String(x.dispatchCondition || ''),
      active: true,
    }));
}

// Readiness uses the same status rules as the flight-posting gate
// (defectBlockStatuses in lib/defects.ts). An unapproved defect stays blocking
// even when its informational dueAt field is in the future.
//   grounded  — at least one defect blocks dispatch
//   deferred  — only defects under an approved deferral within limits
//   airworthy — no open defects
export function melReadiness(c: any, {allowed, at = new Date().toISOString()}: any = {}) {
  const aircraft = (c.records || []).filter((p: any) => p.kind === 'aircraft' && (!allowed || allowed.has(p.id)));
  const rows = aircraft.map((p: any) => {
    const defects = (c.items || []).filter((d: any) => d.kind === 'defect' && d.data?.aircraftId === p.id && d.data.discoveredAt <= at && (!['closed', 'void'].includes(d.state) || !d.data.closedAt || d.data.closedAt > at));
    const items = defects.map((d: any) => {
      const view = defectOverview(c, d, at);
      const dates = [...(view.limits || []).map((l: any) => l.dueAt), d.data.dueAt].filter(Boolean).sort();
      return {
        defectId: d.id,
        reference: d.data.reference,
        title: d.data.title,
        severity: d.data.severity,
        melRef: d.data.melRef || '',
        melCategory: d.data.melCategory || view.deferral?.data?.ruleSnapshot?.category || '',
        dispatchCondition: d.data.dispatchCondition || view.deferral?.data?.ruleSnapshot?.conditions || '',
        status: view.status,
        reason: view.reason || '',
        dueAt: dates[0] || null,
        limits: view.limits || [],
      };
    });
    const blocked = items.some((x: any) => (defectBlockStatuses as readonly string[]).includes(x.status));
    const status = blocked ? 'grounded' : items.length ? 'deferred' : 'airworthy';
    const dueDates = items.map((x: any) => x.dueAt).filter(Boolean).sort();
    return {
      aircraftId: p.id,
      registration: p.data.name,
      status,
      openDefects: items.length,
      deferredDefects: items.filter((x: any) => ['within', 'soon'].includes(x.status)).length,
      overdueDefects: items.filter((x: any) => x.status === 'overdue').length,
      nearestDueAt: dueDates[0] || null,
      items,
    };
  });
  return {
    generatedAt: at,
    aircraft: rows,
    summary: {
      airworthy: rows.filter((r: any) => r.status === 'airworthy').length,
      deferred: rows.filter((r: any) => r.status === 'deferred').length,
      grounded: rows.filter((r: any) => r.status === 'grounded').length,
    },
  };
}
