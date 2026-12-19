import {componentAircraftId} from './component-tree';

// P1-3 — estimated work cost on tasks and work packages.
// Labor = laborHours × laborRate. Material cost may point to one component;
// material cost is counted only when that component is installed on an aircraft.
export type WorkCost = {
  currency: string;
  laborHours: number;
  laborRate: number;
  materialCost: number;
  componentId: string;
};

function nonNegative(value: unknown, label: string) {
  if (value === undefined || value === null || value === '') return 0;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0) throw Error('تحقق من ' + label);
  if (n > 1e12) throw Error(label + ' خارج النطاق');
  return Math.round(n * 1e6) / 1e6;
}

export function normalizeWorkCost(raw: unknown, label = 'تكلفة العمل'): WorkCost | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) throw Error('بنية ' + label + ' غير صالحة');
  const source = raw as Record<string, unknown>;
  const currency = String(source.currency ?? 'USD').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw Error('عملة ' + label + ' يجب أن تكون رمزًا من 3 أحرف');
  const componentId = String(source.componentId ?? '').trim();
  if (componentId.length > 120 || /[\x00-\x1f]/.test(componentId)) throw Error('مرجع مكوّن ' + label + ' غير صالح');
  return {
    currency,
    laborHours: nonNegative(source.laborHours, 'ساعات العمل المقدرة للتكلفة'),
    laborRate: nonNegative(source.laborRate, 'سعر ساعة العمل'),
    materialCost: nonNegative(source.materialCost, 'تكلفة المواد'),
    componentId,
  };
}

const money = (n: number) => Math.round(n * 100) / 100;

export async function workCostReport(db: any, scope: string, generatedAt = new Date().toISOString()) {
  const records = (await db.prepare("SELECT * FROM records WHERE owner=? AND kind='task'").bind(scope).all()).results.map((r: any) => ({...r, data: JSON.parse(r.data)}));
  const planning = (await db.prepare('SELECT * FROM planning_items WHERE workspace_id=?').bind(scope).all()).results.map((r: any) => ({...r, data: JSON.parse(r.data)}));
  const components = planning.filter((p: any) => p.kind === 'component');
  const aircraft = new Map<string, string>((await db.prepare("SELECT id,data FROM records WHERE owner=? AND kind='aircraft'").bind(scope).all()).results.map((r: any) => [r.id, String(JSON.parse(r.data).name || r.id)]));
  const componentInstalled = (componentId: string) => {
    if (!componentId) return null;
    const component = components.find((c: any) => c.id === componentId && c.state === 'approved');
    if (!component) return false;
    try { return Boolean(componentAircraftId(component, components)); } catch { return false; }
  };
  const taskState = (data: any) => String(data.reviewState || 'draft');
  const packageStates = ['approved', 'started', 'completed'];
  const candidates = [
    ...records.filter((r: any) => r.kind === 'task').map((r: any) => ({
      sourceType: 'task', sourceId: String(r.id), code: String(r.data.reference || r.code || r.id), title: String(r.data.name || ''),
      aircraftId: String(r.data.aircraftId || ''), state: taskState(r.data), approved: taskState(r.data) === 'approved' && r.data.status !== 'withdrawn', cost: r.data.cost,
    })),
    ...planning.filter((p: any) => p.kind === 'package').map((p: any) => ({
      sourceType: 'package', sourceId: String(p.id), code: String(p.code || p.id), title: String(p.data.name || ''),
      aircraftId: String(p.data.aircraftId || ''), state: String(p.state || 'draft'), approved: packageStates.includes(String(p.state || '')), cost: p.data.cost,
    })),
  ];
  const sources: any[] = [];
  let ignoredUnapproved = 0;
  for (const c of candidates) {
    const cost = normalizeWorkCost(c.cost, 'تكلفة ' + c.code);
    if (!cost) continue;
    if (!c.approved) { ignoredUnapproved++; continue; }
    const laborCost = money(cost.laborHours * cost.laborRate);
    const installed = componentInstalled(cost.componentId);
    const excludedMaterialCost = cost.materialCost > 0 && installed === false ? money(cost.materialCost) : 0;
    const includedMaterialCost = money(cost.materialCost - excludedMaterialCost);
    const totalCost = money(laborCost + includedMaterialCost);
    sources.push({
      sourceType: c.sourceType, sourceId: c.sourceId, code: c.code, title: c.title,
      aircraftId: c.aircraftId, aircraft: aircraft.get(c.aircraftId) || c.aircraftId,
      state: c.state, currency: cost.currency,
      laborHours: cost.laborHours, laborRate: cost.laborRate, laborCost,
      materialCost: money(cost.materialCost), includedMaterialCost, excludedMaterialCost, totalCost,
      componentId: cost.componentId, componentInstalled: installed,
    });
  }
  const currencies = [...new Set(sources.map((s) => s.currency))].sort();
  const totals = currencies.map((currency) => {
    const rows = sources.filter((s) => s.currency === currency);
    const sum = (key: string) => money(rows.reduce((n, r) => n + r[key], 0));
    return {
      currency, sources: rows.length,
      laborCost: sum('laborCost'), materialsCost: sum('includedMaterialCost'),
      totalCost: sum('totalCost'), excludedMaterialCost: sum('excludedMaterialCost'),
    };
  });
  const excludedComponents = sources.filter((s) => s.excludedMaterialCost > 0).map((s) => ({sourceType: s.sourceType, sourceId: s.sourceId, code: s.code, componentId: s.componentId, excludedMaterialCost: s.excludedMaterialCost, currency: s.currency}));
  return {
    schema: 'aeroplan.work-cost.v1',
    generatedAt,
    rules: {approvedOnly: true, installedComponentOnly: true},
    summary: {
      approvedSources: sources.length, ignoredUnapproved, currencies: currencies.length,
      excludedMaterialLines: excludedComponents.length,
      ...(totals.length === 1 ? {currency: totals[0].currency, laborCost: totals[0].laborCost, materialsCost: totals[0].materialsCost, totalCost: totals[0].totalCost, excludedMaterialCost: totals[0].excludedMaterialCost} : {}),
    },
    totals, sources, excludedComponents,
  };
}

export const WORK_COST_COLUMNS = ['sourceType', 'code', 'title', 'aircraft', 'state', 'currency', 'laborHours', 'laborRate', 'laborCost', 'materialCost', 'includedMaterialCost', 'excludedMaterialCost', 'totalCost', 'componentId', 'componentInstalled'];

export function workCostInsight(report: Awaited<ReturnType<typeof workCostReport>>) {
  const rows = report.sources.map((s) => Object.fromEntries(WORK_COST_COLUMNS.map((key) => [key, (s as any)[key] ?? ''])));
  return {title: 'تقدير تكلفة العمل', columns: WORK_COST_COLUMNS, rows, total: rows.length, summary: report.summary, totals: report.totals, excludedComponents: report.excludedComponents};
}
