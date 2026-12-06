import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

// 0.69.0 — planned-sector reconciliation is a pure comparison: it reads the approved
// operational plan and the actual sector and never writes to either.
await mkdir('.sites-runtime', {recursive: true});
await build({entryPoints: ['lib/oooi-planned.ts'], outfile: '.sites-runtime/oooi-planned-test.mjs', bundle: true, platform: 'node', format: 'esm'});
const {matchPlannedSector, operatingPlanFor, plannedReconciliation} = await import('../.sites-runtime/oooi-planned-test.mjs');

let checks = 0;
const eq = (a, b) => { assert.deepEqual(a, b); checks++; };

const plan = {
  id: 'p1', code: 'PLAN/1', state: 'approved',
  data: {
    planType: 'operational', scenario: 'OPERATING', aircraftId: 'a1',
    sectors: [
      {reference: 'S1', from: 'AAA', to: 'BBB', departure: '2026-12-01T08:00:00.000Z', durationMinutes: 90},
      {reference: 'S2', from: 'BBB', to: 'CCC', departure: '2026-12-01T12:00:00.000Z', durationMinutes: 60},
    ],
  },
};
const ctx = {byAircraft: new Map([['a1', plan]]), byRegistration: new Map([['SYN-A', 'a1']])};

// Registration resolves to the aircraft's approved plan; an unknown registration has none.
eq(operatingPlanFor(ctx, 'syn-a').id, 'p1');
eq(operatingPlanFor(ctx, 'OTHER'), null);

const actual = {registration: 'SYN-A', reference: 'S1', from: 'AAA', to: 'BBB', departure: '2026-12-01T08:12:00.000Z', durationMinutes: 90};
const matched = matchPlannedSector(plan, actual);
eq(matched.state, 'matched');
eq(matched.verdict, 'on_time');
eq(matched.reference, 'S1');
eq(matched.planCode, 'PLAN/1');
eq(matched.outDeviationMinutes, 12);
eq(matched.inDeviationMinutes, 12);
eq(matched.plannedArrival, '2026-12-01T09:30:00.000Z');

// The threshold is inclusive: 15 minutes is on time, 16 is a deviation.
eq(matchPlannedSector(plan, {...actual, departure: '2026-12-01T08:15:00.000Z'}).verdict, 'on_time');
eq(matchPlannedSector(plan, {...actual, departure: '2026-12-01T08:16:00.000Z'}).verdict, 'deviation');

// A source without a reference still matches by route and departure window.
const byRoute = matchPlannedSector(plan, {...actual, reference: '', from: 'BBB', to: 'CCC', departure: '2026-12-01T12:20:00.000Z', durationMinutes: 60});
eq(byRoute.reference, 'S2');
eq(byRoute.outDeviationMinutes, 20);
eq(byRoute.verdict, 'deviation');

// A reference match wins even when the route disagrees, but it is never reported as on time.
const mismatch = matchPlannedSector(plan, {...actual, from: 'BBB', to: 'CCC'});
eq(mismatch.reference, 'S1');
eq(mismatch.routeMismatch, true);
eq(mismatch.verdict, 'deviation');

// Beyond the window the match is not invented from the route.
eq(matchPlannedSector(plan, {...actual, reference: '', departure: '2026-12-02T08:00:00.000Z'}).state, 'unplanned');
eq(matchPlannedSector(plan, {...actual, from: 'AAA', to: 'CCC', reference: 'NOPE', departure: '2026-12-01T08:00:00.000Z'}).state, 'unplanned');

// No plan, an empty plan and no sector at all are distinct, honest answers.
eq(matchPlannedSector(null, actual).state, 'no_plan');
eq(matchPlannedSector({id: 'p2', code: 'P2', data: {sectors: []}}, actual).state, 'no_plan');
eq(matchPlannedSector(plan, null), null);

// Counts, average OUT deviation and the worst sector come from the same matches.
const unplanned = matchPlannedSector(plan, {...actual, from: 'AAA', to: 'CCC', reference: 'NOPE', departure: '2026-12-01T08:00:00.000Z'});
const summary = plannedReconciliation([{planned: matched}, {planned: mismatch}, {planned: unplanned}, {planned: null}], 1);
eq(summary.planAvailable, true);
eq(summary.evaluated, 3);
eq(summary.matched, 2);
eq(summary.onTime, 1);
eq(summary.deviation, 1);
eq(summary.unplanned, 1);
eq(summary.noPlan, 0);
eq(summary.averageOutDeviationMinutes, 12);
eq(summary.worstDeviation, {reference: 'S1', minutes: 12});
const noPlan = plannedReconciliation([{planned: matchPlannedSector(null, actual)}], 0);
eq(noPlan.planAvailable, false);
eq(noPlan.noPlan, 1);
eq(noPlan.averageOutDeviationMinutes, null);
eq(noPlan.worstDeviation, null);

console.log(`${checks} planned-sector checks passed: reference and route matching, 15-minute on-time threshold, route mismatch, window bound, no-plan answers and reconciliation counts.`);
