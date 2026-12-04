import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/forecast.ts'],
  outfile: '.sites-runtime/forecast.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
});

const F = await import('../.sites-runtime/forecast.mjs');
let checks = 0;
const eq = (a, b) => { assert.deepEqual(a, b); checks++; };

const plane = { id: 'P1', data: { hours: 100, cycles: 40, counterAsOf: '2026-01-01T00:00:00.000Z' } };
const flights = [
  { id: 'f1', aircraft_id: 'P1', data: { departure: '2026-01-02T10:00:00.000Z', durationMinutes: 120, cycles: 2 } },
  { id: 'f2', aircraft_id: 'P1', data: { departure: '2026-01-05T10:00:00.000Z', durationMinutes: 180, cycles: 3 } },
  { id: 'f3', aircraft_id: 'P1', data: { departure: '2026-01-08T10:00:00.000Z', durationMinutes: 60, cycles: 1 } },
];
const task = { id: 't1', data: { name: 'CHK', aircraftId: 'P1', status: 'open', hours: 110, cycles: 45, date: '2026-02-01' } };

// trend
const trend = F.utilizationTrend('P1', flights, 90, Date.parse('2026-01-10T00:00:00.000Z'));
assert.equal(trend.sampleSize, 3);
assert.equal(Math.round(trend.totalFH * 10) / 10, 6); // 2+3+1
assert.equal(trend.totalFC, 6);
assert.ok(trend.fhPerFlight > 1.9 && trend.fhPerFlight < 2.1);
assert.equal(trend.confidence, 'low'); // 3 samples but span < 7 days -> downgraded
checks++;

// no flights -> none
const t0 = F.utilizationTrend('P1', [], 90, Date.parse('2026-01-10T00:00:00.000Z'));
assert.equal(t0.confidence, 'none');
assert.equal(t0.fhPerFlight, null);
checks++;

// prediction
const pred = F.predictTaskWithTrend(task, plane, flights, 90, Date.parse('2026-01-10T00:00:00.000Z'));
assert.ok(pred);
assert.equal(pred.taskId, 't1');
assert.equal(pred.remainingFH, 10); // 110-100
assert.equal(pred.remainingFC, 5);  // 45-40
assert.ok(pred.estimatedFlights !== null);
assert.equal(pred.overdue, false);
checks++;

// overdue detection
const overdueTask = { id: 't2', data: { name: 'OD', aircraftId: 'P1', status: 'open', hours: 90, cycles: 45, date: '2026-01-01' } };
const od = F.predictTaskWithTrend(overdueTask, plane, flights, 90, Date.parse('2026-01-10T00:00:00.000Z'));
assert.ok(od.overdue);
checks++;

// closed task skipped
const closedTask = { id: 't3', data: { name: 'CL', aircraftId: 'P1', status: 'closed', hours: 200, cycles: 100, date: '2026-03-01' } };
assert.equal(F.predictTaskWithTrend(closedTask, plane, flights, 90, Date.parse('2026-01-10T00:00:00.000Z')), null);
checks++;

// fleet forecast sorting
const tasks = [task, overdueTask];
const ff = F.fleetForecast(tasks, [plane], flights, Date.parse('2026-01-10T00:00:00.000Z'), 90, 10);
assert.equal(ff.length, 2);
assert.equal(ff[0].taskId, 't2'); // overdue first
checks++;

// aircraftCounters
const c = F.aircraftCounters(plane);
assert.equal(c.hours, 100);
assert.equal(c.cycles, 40);
checks++;

// explainable forecast: standard error, 95% interval, structured explanation
assert.ok(trend.fhPerFlightSe > 0.5 && trend.fhPerFlightSe < 0.65);
checks++;
assert.equal(pred.explanation.method, 'rate-sample');
assert.equal(pred.explanation.dimension, 'cycles'); // 5 FC left at 1 FC/day runs out before 10 FH at 1 FH/day
assert.equal(pred.explanation.sampleSize, 3);
assert.equal(pred.explanation.windowDays, 90);
assert.equal(pred.explanation.confidenceLevel, 0.95);
assert.ok(pred.explanation.assumptions.includes('constant-utilization'));
assert.ok(pred.explanation.relativeError > 0.28 && pred.explanation.relativeError < 0.29);
checks++;
assert.ok(pred.estimatedFlightsInterval.low < pred.estimatedFlights);
assert.ok(pred.estimatedFlightsInterval.high > pred.estimatedFlights);
assert.equal(pred.estimatedFlightsInterval.level, 0.95);
checks++;

// hour-limited task with no calendar date -> projected date and its 95% range
const noDate = { id: 't4', data: { name: 'ND', aircraftId: 'P1', status: 'open', hours: 120 } };
const nd = F.predictTaskWithTrend(noDate, plane, flights, 90, Date.parse('2026-01-10T00:00:00.000Z'));
assert.ok(nd.estimatedDueDate);
assert.ok(nd.estimatedDueDateInterval);
assert.ok(nd.estimatedDueDateInterval.earliest <= nd.estimatedDueDate);
assert.ok(nd.estimatedDueDateInterval.latest === null || nd.estimatedDueDateInterval.latest >= nd.estimatedDueDate);
checks++;

// calendar-limited task explains the flight count from the sample count
const dateTask = { id: 't5', data: { name: 'DT', aircraftId: 'P1', status: 'open', date: '2026-03-01' } };
const dt = F.predictTaskWithTrend(dateTask, plane, flights, 90, Date.parse('2026-01-10T00:00:00.000Z'));
assert.equal(dt.limitingDimension, 'date');
assert.equal(dt.explanation.method, 'flight-count');
assert.ok(dt.estimatedFlightsInterval);
checks++;

// a single flight cannot produce a spread: bounds stay unbounded, not invented
const single = F.predictTaskWithTrend(noDate, plane, [flights[0]], 90, Date.parse('2026-01-10T00:00:00.000Z'));
assert.equal(single.estimatedFlightsInterval.low, null);
assert.equal(single.estimatedFlightsInterval.high, null);
assert.equal(single.explanation.relativeError, null);
checks++;

console.log(`${checks} forecast checks passed: trend, confidence, prediction, overdue, closed-skip, fleet sort, counters, 95% interval and explanation.`);
