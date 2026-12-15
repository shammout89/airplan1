// lib/forecast.ts
// Predictive "due in N flights/cycles/days" forecasting for AeroPlan (Tier 1 item 3).
//
// Pure functions only: no I/O, no React, no global state. Inputs are the same
// plain records the app already loads (aircraft, tasks, flights). Outputs are
// plain data structures the UI and tests can consume directly.
//
// Design notes:
// - "Due" limits live on the task record itself (task.data.hours/cycles/date)
//   after scheduling; an open task without a schedule contributes nothing.
// - Utilization trend is derived from recent flights for that aircraft
//   (durationMinutes -> FH, cycles). We keep it simple and explainable:
//   average FH and FC per flight, and FH/FC per day over the window.
// - Confidence reflects sample size and trend stability; low confidence is
//   reported explicitly rather than hidden.

export type Counter = { hours: number | null; cycles: number | null };
export type FlightRow = { id: string; aircraft_id?: string; data: { departure?: string; durationMinutes?: number | string; cycles?: number | string } };
export type AircraftRow = { id: string; data: { hours?: number | null; cycles?: number | null; counterAsOf?: string } };
export type TaskRow = { id: string; data: { name?: string; aircraftId?: string; status?: string; hours?: number | string | null; cycles?: number | string | null; date?: string | null; schedule?: unknown } };

export type Trend = {
  aircraftId: string;
  windowDays: number;
  sampleSize: number;       // flights in window
  totalFH: number;
  totalFC: number;
  spanDays: number;        // days between first and last flight in window
  fhPerFlight: number | null;
  fcPerFlight: number | null;
  fhPerDay: number | null;
  fcPerDay: number | null;
  // Standard errors of the means above, used for the 95% sampling interval.
  // Null when fewer than two flights carry the counter (no spread to estimate).
  fhPerFlightSe: number | null;
  fcPerFlightSe: number | null;
  fhPerDaySe: number | null;
  fcPerDaySe: number | null;
  flightCountSe: number | null;
  confidence: 'none' | 'low' | 'medium' | 'high';
};

export type Interval = { low: number | null; high: number | null; level: number };

// Machine-readable explanation attached to every prediction. The UI renders
// these fields; no hidden model is involved.
export type PredictionExplanation = {
  method: 'rate-sample' | 'flight-count';
  dimension: 'hours' | 'cycles' | 'date';
  sampleSize: number;
  windowDays: number;
  spanDays: number;
  ratePerDay: number | null;      // FH/day, FC/day or flights/day actually used
  relativeError: number | null;   // standard error / mean of that rate
  confidenceLevel: number;
  assumptions: string[];          // stable codes rendered as text by the UI
};

export type Prediction = {
  taskId: string;
  aircraftId: string;
  taskName: string;
  nextDue: { hours: number | null; cycles: number | null; date: string | null };
  current: { hours: number | null; cycles: number | null };
  remainingFH: number | null;   // hours until due (null if no hour limit)
  remainingFC: number | null;    // cycles until due
  remainingDays: number | null;  // days until due (calendar)
  estimatedFlights: number | null; // flights until due based on trend
  estimatedDueDate: string | null; // projected date based on trend (if calendar unknown)
  limitingDimension: 'hours' | 'cycles' | 'date' | 'none';
  confidence: Trend['confidence'];
  overdue: boolean;
  estimatedFlightsInterval: Interval | null; // 95% sampling interval on flights
  estimatedDueDateInterval: { earliest: string; latest: string | null } | null;
  explanation: PredictionExplanation | null;
};

const DAY_MS = 86400000;

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseDate(s: unknown): number | null {
  if (typeof s !== 'string' || !s) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

const Z_95 = 1.96;

// Interval for remaining/rate where rate has standard error se. A higher rate
// means fewer remaining days/flights, so bounds are inverted deliberately.
// A bound that would require a non-positive rate is reported as null (unbounded)
// rather than silently clamped.
function ratioInterval(remaining: number | null, rate: number | null, se: number | null): Interval | null {
  if (remaining === null || rate === null || rate <= 0) return null;
  if (se === null || !Number.isFinite(se) || se < 0) return { low: null, high: null, level: 0.95 };
  if (se === 0) return { low: remaining / rate, high: remaining / rate, level: 0.95 };
  const lowRate = Math.max(0, rate - Z_95 * se);
  const highRate = rate + Z_95 * se;
  return {
    low: highRate > 0 ? remaining / highRate : null,
    high: lowRate > 0 ? remaining / lowRate : null,
    level: 0.95,
  };
}

export function aircraftCounters(plane: AircraftRow): { hours: number | null; cycles: number | null; asOf: number | null } {
  const d = plane?.data || {};
  return { hours: num(d.hours), cycles: num(d.cycles), asOf: parseDate(d.counterAsOf) };
}

export function utilizationTrend(
  aircraftId: string,
  flights: FlightRow[],
  windowDays: number = 90,
  now: number = Date.now(),
): Trend {
  const cutoff = now - windowDays * DAY_MS;
  const relevant = (flights || []).filter(f => {
    if ((f.aircraft_id || (f as Record<string, unknown>).aircraftId) !== aircraftId) return false;
    const dep = parseDate(f?.data?.departure);
    return dep !== null && dep >= cutoff && dep <= now;
  });
  let totalFH = 0, totalFC = 0;
  for (const f of relevant) {
    const dur = num(f?.data?.durationMinutes);
    if (dur !== null) totalFH += dur / 60;
    const c = num(f?.data?.cycles);
    if (c !== null) totalFC += c;
  }
  const deps = relevant.map(f => parseDate(f?.data?.departure)!).sort((a, b) => a - b);
  const spanDays = deps.length >= 2 ? (deps[deps.length - 1] - deps[0]) / DAY_MS : 0;
  const n = relevant.length;
  const fhPerFlight = n > 0 && totalFH > 0 ? totalFH / n : null;
  const fcPerFlight = n > 0 && totalFC > 0 ? totalFC / n : null;
  const fhPerDay = spanDays > 0 ? totalFH / spanDays : (n > 0 ? totalFH / Math.max(1, windowDays) : null);
  const fcPerDay = spanDays > 0 ? totalFC / spanDays : (n > 0 ? totalFC / Math.max(1, windowDays) : null);

  // Sampling spread of per-flight counters. The interval derived from it reflects
  // variation between flights only; it is not a demand forecast and does not model
  // seasonality, so the result is labelled as a sampling interval.
  const fhValues = relevant.map(f => num(f?.data?.durationMinutes)).filter((v): v is number => v !== null).map(v => v / 60);
  const fcValues = relevant.map(f => num(f?.data?.cycles)).filter((v): v is number => v !== null);
  const meanSe = (values: number[], mean: number | null) => {
    if (mean === null || mean <= 0 || values.length < 2) return null;
    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length - 1);
    const se = Math.sqrt(variance) / Math.sqrt(values.length);
    return Number.isFinite(se) ? se : null;
  };
  const fhPerFlightSe = meanSe(fhValues, fhPerFlight);
  const fcPerFlightSe = meanSe(fcValues, fcPerFlight);
  const relativeSe = (se: number | null, mean: number | null) => (se !== null && mean !== null && mean > 0 ? se / mean : null);
  const fhRelative = relativeSe(fhPerFlightSe, fhPerFlight);
  const fcRelative = relativeSe(fcPerFlightSe, fcPerFlight);
  const fhPerDaySe = fhPerDay !== null && fhRelative !== null ? fhPerDay * fhRelative : null;
  const fcPerDaySe = fcPerDay !== null && fcRelative !== null ? fcPerDay * fcRelative : null;
  const flightCountSe = n > 0 ? 1 / Math.sqrt(n) : null;

  let confidence: Trend['confidence'] = 'none';
  if (n === 0) confidence = 'none';
  else if (n < 3) confidence = 'low';
  else if (n < 8) confidence = 'medium';
  else confidence = 'high';
  // downgrade if span is too short relative to window
  if (confidence !== 'none' && spanDays < 7 && n >= 3) confidence = 'low';

  return {
    aircraftId, windowDays, sampleSize: n, totalFH, totalFC, spanDays,
    fhPerFlight, fcPerFlight, fhPerDay, fcPerDay,
    fhPerFlightSe, fcPerFlightSe, fhPerDaySe, fcPerDaySe, flightCountSe,
    confidence,
  };
}

export function taskNextDue(task: TaskRow): { hours: number | null; cycles: number | null; date: string | null } {
  const d = task?.data || {};
  return { hours: num(d.hours), cycles: num(d.cycles), date: (typeof d.date === 'string' && d.date) ? d.date : null };
}

export function predictTask(
  task: TaskRow,
  plane: AircraftRow,
  trend: Trend,
  today: number = Date.now(),
  minConfidence: Trend['confidence'] = 'low',
): Prediction | null {
  if (!task || !plane) return null;
  const d = task.data || {};
  if (d.status && d.status !== 'open') return null;
  const td = taskNextDue(task);
  if (td.hours === null && td.cycles === null && td.date === null) return null;

  const cur = aircraftCounters(plane);
  const remainingFH = (td.hours !== null && cur.hours !== null) ? (td.hours - cur.hours) : null;
  const remainingFC = (td.cycles !== null && cur.cycles !== null) ? (td.cycles - cur.cycles) : null;
  const dueMs = parseDate(td.date);
  const remainingDays = dueMs !== null ? Math.round((dueMs - today) / DAY_MS) : null;

  // Determine limiting dimension: the one that runs out first
  let limitingDimension: Prediction['limitingDimension'] = 'none';
  // Convert each remaining to a common "days" estimate using trend
  const dayEstimates: { dim: Prediction['limitingDimension']; days: number }[] = [];
  if (remainingFH !== null && trend.fhPerDay && trend.fhPerDay > 0) dayEstimates.push({ dim: 'hours', days: remainingFH / trend.fhPerDay });
  if (remainingFC !== null && trend.fcPerDay && trend.fcPerDay > 0) dayEstimates.push({ dim: 'cycles', days: remainingFC / trend.fcPerDay });
  if (remainingDays !== null) dayEstimates.push({ dim: 'date', days: remainingDays });
  if (dayEstimates.length > 0) {
    dayEstimates.sort((a, b) => a.days - b.days);
    limitingDimension = dayEstimates[0].dim;
  }

  // Estimated flights until due, with the 95% sampling interval of the same rate.
  let estimatedFlights: number | null = null;
  let estimatedFlightsInterval: Interval | null = null;
  if (limitingDimension === 'hours' && remainingFH !== null && trend.fhPerFlight && trend.fhPerFlight > 0) {
    estimatedFlights = Math.ceil(remainingFH / trend.fhPerFlight);
    estimatedFlightsInterval = ratioInterval(remainingFH, trend.fhPerFlight, trend.fhPerFlightSe);
  } else if (limitingDimension === 'cycles' && remainingFC !== null && trend.fcPerFlight && trend.fcPerFlight > 0) {
    estimatedFlights = Math.ceil(remainingFC / trend.fcPerFlight);
    estimatedFlightsInterval = ratioInterval(remainingFC, trend.fcPerFlight, trend.fcPerFlightSe);
  } else if (limitingDimension === 'date' && remainingDays !== null) {
    const fpd = flightsPerDay(trend);
    if (fpd && fpd > 0) {
      estimatedFlights = Math.ceil(remainingDays * fpd);
      estimatedFlightsInterval = ratioInterval(remainingDays, fpd, trend.flightCountSe !== null ? fpd * trend.flightCountSe : null);
    }
  }

  // Rate behind the projected date: FH/day, FC/day or flights/day.
  const daysRate = limitingDimension === 'hours' ? trend.fhPerDay
    : limitingDimension === 'cycles' ? trend.fcPerDay
    : limitingDimension === 'date' ? flightsPerDay(trend)
    : null;
  const daysRateSe = limitingDimension === 'hours' ? trend.fhPerDaySe
    : limitingDimension === 'cycles' ? trend.fcPerDaySe
    : limitingDimension === 'date' && trend.flightCountSe !== null && daysRate !== null ? daysRate * trend.flightCountSe
    : null;

  const toDate = (days: number | null) => days === null ? null : new Date(today + days * DAY_MS).toISOString().slice(0, 10);

  // Estimated due date from trend if no calendar date, plus its 95% interval.
  let estimatedDueDate: string | null = td.date;
  let estimatedDueDateInterval: Prediction['estimatedDueDateInterval'] = null;
  if (!estimatedDueDate && limitingDimension !== 'none' && dayEstimates.length > 0) {
    const days = dayEstimates[0].days;
    estimatedDueDate = toDate(days);
    if (estimatedDueDate && (limitingDimension === 'hours' || limitingDimension === 'cycles')) {
      const daysInterval = ratioInterval(
        limitingDimension === 'hours' ? remainingFH : remainingFC,
        daysRate, daysRateSe,
      );
      if (daysInterval) {
        estimatedDueDateInterval = {
          earliest: toDate(daysInterval.low) || estimatedDueDate,
          latest: toDate(daysInterval.high),
        };
      }
    }
  }

  const overdue = (remainingFH !== null && remainingFH < 0) ||
    (remainingFC !== null && remainingFC < 0) ||
    (remainingDays !== null && remainingDays < 0);

  const confidence = trend.confidence;
  const relativeError = daysRate !== null && daysRate > 0 && daysRateSe !== null ? daysRateSe / daysRate : null;
  const explanation: PredictionExplanation | null = trend.sampleSize > 0 && limitingDimension !== 'none' ? {
    method: limitingDimension === 'date' ? 'flight-count' : 'rate-sample',
    dimension: limitingDimension,
    sampleSize: trend.sampleSize,
    windowDays: trend.windowDays,
    spanDays: Math.round(trend.spanDays * 10) / 10,
    ratePerDay: daysRate === null ? null : Math.round(daysRate * 1000) / 1000,
    relativeError: relativeError === null ? null : Math.round(relativeError * 10000) / 10000,
    confidenceLevel: 0.95,
    assumptions: [
      'constant-utilization',
      'sampling-variation-only',
      'no-seasonality',
      ...(trend.spanDays > 0 && trend.spanDays < trend.windowDays / 2 ? ['short-span'] : []),
    ],
  } : null;

  return {
    taskId: task.id,
    aircraftId: plane.id,
    taskName: String(d.name || task.id),
    nextDue: td,
    current: { hours: cur.hours, cycles: cur.cycles },
    remainingFH,
    remainingFC,
    remainingDays,
    estimatedFlights,
    estimatedDueDate,
    limitingDimension,
    confidence,
    overdue,
    estimatedFlightsInterval,
    estimatedDueDateInterval,
    explanation,
  };
}

// Attach flightsPerDayEstimate to trend lazily (kept out of Trend type to avoid
// breaking serialized shape). Consumers may read trend.sampleSize/spanDays.
export function flightsPerDay(trend: Trend): number | null {
  if (trend.sampleSize <= 0) return null;
  if (trend.spanDays > 0) return trend.sampleSize / trend.spanDays;
  return trend.sampleSize; // all in one day
}

// Convenience wrapper that computes the utilization trend internally.
// predictTask already applies flightsPerDay for date-limited tasks, so the
// result is returned unchanged.
export function predictTaskWithTrend(
  task: TaskRow,
  plane: AircraftRow,
  flights: FlightRow[],
  windowDays: number = 90,
  today: number = Date.now(),
): Prediction | null {
  const trend = utilizationTrend(plane.id, flights, windowDays, today);
  return predictTask(task, plane, trend, today);
}

export function fleetForecast(
  tasks: TaskRow[],
  aircraft: AircraftRow[],
  flights: FlightRow[],
  today: number = Date.now(),
  windowDays: number = 90,
  topN: number = 20,
): Prediction[] {
  const planesById = new Map(aircraft.map(p => [p.id, p]));
  const flightsByPlane = new Map<string, FlightRow[]>();
  for (const f of flights || []) {
    const pid = String(f.aircraft_id || (f as Record<string, unknown>).aircraftId || '');
    if (!pid) continue;
    if (!flightsByPlane.has(pid)) flightsByPlane.set(pid, []);
    flightsByPlane.get(pid)!.push(f);
  }
  const trends = new Map<string, Trend>();
  for (const p of aircraft) {
    trends.set(p.id, utilizationTrend(p.id, flightsByPlane.get(p.id) || [], windowDays, today));
  }

  const preds: Prediction[] = [];
  for (const t of tasks || []) {
    const pid = t?.data?.aircraftId;
    if (!pid) continue;
    const plane = planesById.get(pid);
    if (!plane) continue;
    const p = predictTaskWithTrend(t, plane, flightsByPlane.get(pid) || [], windowDays, today);
    if (p) preds.push(p);
  }
  // sort: overdue first, then by estimated flights / remaining days
  preds.sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    const ae = a.estimatedFlights ?? a.remainingDays ?? 999999;
    const be = b.estimatedFlights ?? b.remainingDays ?? 999999;
    return ae - be;
  });
  return preds.slice(0, topN);
}
