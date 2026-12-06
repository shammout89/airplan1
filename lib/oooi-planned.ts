/**
 * 0.69.0 — planned-sector reconciliation.
 *
 * The operational sector plan (`sector_plan`, approved, scenario OPERATING) is the
 * airline's own statement of when each sector should depart. An actual OOOI report is
 * matched to that plan by sector reference first and by route plus departure time
 * second, then the OUT and IN times are compared with the planned departure and the
 * planned arrival. Nothing here writes: a deviation is an observation for the operator,
 * not a correction of the flight, the plan or the counter.
 *
 * Explicit limits: the plan holds future sectors only, so the match is against a plan
 * row that already exists in the workspace (it is not re-created from the actual), and
 * a sector is never matched by route alone when its departure is outside the window.
 */

export const OOOI_ON_TIME_MINUTES = 15;
export const OOOI_MATCH_WINDOW_HOURS = 12;

export type PlanRow = {id: string; code?: string; state?: string; data?: unknown};
export type PlannedSector = {reference: string; from: string; to: string; departure: string; durationMinutes: number};

export type PlannedMatch = {
  state: 'matched' | 'unplanned' | 'no_plan';
  verdict: 'on_time' | 'deviation' | 'unplanned' | 'no_plan';
  planId: string;
  planCode: string;
  reference: string;
  plannedDeparture: string;
  plannedArrival: string;
  from: string;
  to: string;
  outDeviationMinutes: number | null;
  inDeviationMinutes: number | null;
  routeMismatch: boolean;
  reason: string;
};

export type ActualSector = {
  registration?: string;
  reference?: string;
  from?: string;
  to?: string;
  departure?: string;
  durationMinutes?: number;
};

export type PlanContext = {byAircraft: Map<string, PlanRow>; byRegistration: Map<string, string>};

type Statement = {bind(...values: unknown[]): Statement; all(): Promise<{results: unknown[]}>};
type Db = {prepare(sql: string): Statement};

const text = (value: unknown) => (typeof value === 'string' ? value.trim().toUpperCase() : '');
const day = (value: unknown) => (typeof value === 'string' ? value : '');

function planData(row: PlanRow): Record<string, unknown> {
  const data = row.data;
  if (typeof data === 'string') {
    try { return JSON.parse(data) as Record<string, unknown>; } catch { return {}; }
  }
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
}

function sectorsOf(row: PlanRow | null): PlannedSector[] {
  if (!row) return [];
  const raw = planData(row).sectors;
  if (!Array.isArray(raw)) return [];
  const out: PlannedSector[] = [];
  for (const sector of raw) {
    if (!sector || typeof sector !== 'object') continue;
    const s = sector as Record<string, unknown>;
    const departure = day(s.departure);
    if (!departure || !Number.isFinite(Date.parse(departure))) continue;
    out.push({
      reference: typeof s.reference === 'string' ? s.reference : '',
      from: text(s.from),
      to: text(s.to),
      departure,
      durationMinutes: Number(s.durationMinutes) || 0,
    });
  }
  return out;
}

/** The approved operational plan of one aircraft, if the workspace has one. */
export function operatingPlanFor(ctx: PlanContext, registration: unknown): PlanRow | null {
  const id = ctx.byRegistration.get(text(registration));
  return id ? ctx.byAircraft.get(id) ?? null : null;
}

function emptyMatch(state: PlannedMatch['state'], verdict: PlannedMatch['verdict'], reason: string, plan: PlanRow | null): PlannedMatch {
  return {
    state,
    verdict,
    planId: plan?.id || '',
    planCode: plan?.code || '',
    reference: '',
    plannedDeparture: '',
    plannedArrival: '',
    from: '',
    to: '',
    outDeviationMinutes: null,
    inDeviationMinutes: null,
    routeMismatch: false,
    reason,
  };
}

export function matchPlannedSector(plan: PlanRow | null, actual: ActualSector | null): PlannedMatch | null {
  if (!actual) return null;
  const planLabel = plan ? plan.code || '' : '';
  if (!plan) return emptyMatch('no_plan', 'no_plan', 'لا توجد خطة قطاعات تشغيلية معتمدة لهذه الطائرة' + (planLabel ? ' (' + planLabel + ')' : ''), null);
  const sectors = sectorsOf(plan);
  if (!sectors.length) return emptyMatch('no_plan', 'no_plan', 'الخطة المعتمدة لا تحوي قطاعات قابلة للمطابقة', plan);

  const from = text(actual.from);
  const to = text(actual.to);
  const departure = day(actual.departure);
  const at = Date.parse(departure);
  const reference = text(actual.reference);

  let sector = reference ? sectors.find(s => text(s.reference) === reference) ?? null : null;
  if (!sector && Number.isFinite(at)) {
    const window = OOOI_MATCH_WINDOW_HOURS * 3600000;
    const near = sectors
      .filter(s => s.from === from && s.to === to)
      .map(s => ({sector: s, delta: Math.abs(Date.parse(s.departure) - at)}))
      .filter(entry => entry.delta <= window)
      .sort((a, b) => a.delta - b.delta);
    sector = near[0]?.sector ?? null;
  }
  if (!sector) return emptyMatch('unplanned', 'unplanned', 'القطاع غير موجود في خطة التشغيل المعتمدة', plan);

  const routeMismatch = sector.from !== from || sector.to !== to;
  const plannedDeparture = sector.departure;
  const plannedArrival = new Date(Date.parse(plannedDeparture) + sector.durationMinutes * 60000).toISOString();
  const outDeviationMinutes = Number.isFinite(at) ? Math.round((at - Date.parse(plannedDeparture)) / 60000) : null;
  const duration = Number(actual.durationMinutes);
  const inDeviationMinutes = Number.isFinite(at) && Number.isFinite(duration) && duration > 0
    ? Math.round((at + duration * 60000 - Date.parse(plannedArrival)) / 60000)
    : null;
  const within = (value: number | null) => value === null || Math.abs(value) <= OOOI_ON_TIME_MINUTES;
  const verdict: PlannedMatch['verdict'] = routeMismatch || !within(outDeviationMinutes) || !within(inDeviationMinutes) ? 'deviation' : 'on_time';
  return {
    state: 'matched',
    verdict,
    planId: plan.id,
    planCode: plan.code || '',
    reference: sector.reference,
    plannedDeparture,
    plannedArrival,
    from: sector.from,
    to: sector.to,
    outDeviationMinutes,
    inDeviationMinutes,
    routeMismatch,
    reason: routeMismatch ? 'المسار يختلف عن القطاع المخطط' : verdict === 'deviation' ? 'انحراف خارج هامش ' + OOOI_ON_TIME_MINUTES + ' دقيقة' : '',
  };
}

export type PlannedReconciliation = {
  planAvailable: boolean;
  evaluated: number;
  matched: number;
  onTime: number;
  deviation: number;
  unplanned: number;
  noPlan: number;
  averageOutDeviationMinutes: number | null;
  worstDeviation: {reference: string; minutes: number} | null;
};

/** Counts over the same window the panel already reports, so the numbers stay derivable. */
export function plannedReconciliation(items: {planned?: PlannedMatch | null}[], planCount = 0): PlannedReconciliation {
  const matches = items.map(item => item.planned).filter((m): m is PlannedMatch => !!m);
  const used = matches.filter(m => m.outDeviationMinutes !== null);
  const average = used.length
    ? Math.round((used.reduce((n, m) => n + Number(m.outDeviationMinutes), 0) / used.length) * 10) / 10
    : null;
  const worst = used.length
    ? used.slice().sort((a, b) => Math.abs(Number(b.outDeviationMinutes)) - Math.abs(Number(a.outDeviationMinutes)))[0]
    : null;
  return {
    planAvailable: planCount > 0,
    evaluated: matches.length,
    matched: matches.filter(m => m.state === 'matched').length,
    onTime: matches.filter(m => m.verdict === 'on_time').length,
    deviation: matches.filter(m => m.verdict === 'deviation').length,
    unplanned: matches.filter(m => m.state === 'unplanned').length,
    noPlan: matches.filter(m => m.state === 'no_plan').length,
    averageOutDeviationMinutes: average,
    worstDeviation: worst ? {reference: worst.reference || worst.planCode, minutes: Number(worst.outDeviationMinutes)} : null,
  };
}

/** Approved operational plans and the registration-to-aircraft mapping they need. */
export async function loadPlanContext(db: Db, workspace: string): Promise<PlanContext> {
  const plans = (await db.prepare("SELECT id,code,state,data FROM extension_items WHERE workspace_id=? AND kind='sector_plan' AND state='approved'").bind(workspace).all()).results as PlanRow[];
  const aircraft = (await db.prepare("SELECT id,data FROM records WHERE owner=? AND kind='aircraft'").bind(workspace).all()).results as {id: string; data: string}[];
  const byRegistration = new Map<string, string>();
  for (const row of aircraft) {
    try {
      const data = JSON.parse(row.data) as {name?: unknown};
      const name = text(data?.name);
      if (name) byRegistration.set(name, row.id);
    } catch {
      // A malformed aircraft row simply cannot be matched; the journal is unaffected.
    }
  }
  const byAircraft = new Map<string, PlanRow>();
  for (const row of plans) {
    const data = planData(row);
    if (data.planType === 'operational' && data.scenario === 'OPERATING' && typeof data.aircraftId === 'string') {
      byAircraft.set(data.aircraftId, row);
    }
  }
  return {byAircraft, byRegistration};
}
