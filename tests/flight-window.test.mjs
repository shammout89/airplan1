// P1.1a-3: read paths with a published window (reliability from/to, twelve-month
// health and simulation) load only the flight journal inside that window. This proves
// each converted report is byte-identical to the same report built from the full
// context, and that a window narrower than the report's own window still differs, so
// the equivalence is not vacuous.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, mkdir, rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', {recursive: true});
for (const [entry, outfile] of [
  ['lib/domain.ts', 'window-domain.mjs'],
  ['lib/reliability.ts', 'window-reliability.mjs'],
  ['lib/health-trends.ts', 'window-health.mjs'],
  ['lib/fleet-simulation.ts', 'window-simulation.mjs'],
]) {
  await build({entryPoints: [entry], outfile: '.sites-runtime/' + outfile, bundle: true, platform: 'node', format: 'esm'});
}
const {domainContext} = await import('../.sites-runtime/window-domain.mjs');
const {analyzeReliability} = await import('../.sites-runtime/window-reliability.mjs');
const {healthFlightWindow, healthTrends} = await import('../.sites-runtime/window-health.mjs');
const {observedWindowStart, simulateFleet} = await import('../.sites-runtime/window-simulation.mjs');

const directory = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-window-'));
const db = new LocalDatabase(path.join(directory, 'aeroplan.sqlite'));
let checks = 0;
try {
  await migrate(db);
  const scope = 'maintenance-department';
  const at = '2026-11-15T00:00:00.000Z';
  db.sqlite
    .prepare('INSERT INTO records VALUES(?,?,?,?,?)')
    .run(
      'plane-1',
      scope,
      'aircraft',
      JSON.stringify({
        name: 'WINDOW-1',
        hours: 9000,
        cycles: 6000,
        counterAsOf: '2026-11-01T00:00:00.000Z',
        counterSource: 'WINDOW TEST',
        counterConfirmed: true,
        usageOpening: {hours: 3000, cycles: 1500, asOf: '2019-01-01T00:00:00.000Z'},
        usageMinutes: 360000,
        usageCycles: 4500,
        usageAdjustments: {hours: 0, cycles: 0},
        fleetStatus: 'in_service',
      }),
      at,
    );
  const flights = [
    ['flight-2019', '2019-03-01T08:00:00.000Z', 90],
    ['flight-2024', '2024-06-01T08:00:00.000Z', 75],
    ['flight-recent', '2026-02-10T08:00:00.000Z', 60],
    ['flight-newest', '2026-10-05T08:00:00.000Z', 60],
  ];
  const insertFlight = db.sqlite.prepare('INSERT INTO flights VALUES(?,?,?,?,?,?,?,?)');
  for (const [id, departure, minutes] of flights) {
    insertFlight.run(
      id,
      scope,
      'plane-1',
      'REF-' + id,
      departure,
      JSON.stringify({reference: 'REF-' + id, departure, durationMinutes: minutes, cycles: 1, from: 'AMM', to: 'AQJ'}),
      'window-user',
      departure,
    );
  }
  const insertItem = db.sqlite.prepare(
    'INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)',
  );
  for (const [id, discoveredAt] of [
    ['defect-1', '2026-03-04T00:00:00.000Z'],
    ['defect-2', '2026-09-12T00:00:00.000Z'],
  ]) {
    insertItem.run(
      id,
      scope,
      'defect',
      'DEF-' + id,
      'approved',
      JSON.stringify({reference: 'DEF-' + id, title: 'Window test defect ' + id, aircraftId: 'plane-1', discoveredAt, ata: '32', equipmentKey: 'GEAR', impact: 'delay', delayMinutes: 30}),
      'etag-' + id,
      'window-user',
      at,
      at,
    );
  }

  const full = await domainContext(db, scope);
  assert.equal(full.flights.length, 4);
  checks++;

  // --- Health: twelve-month window from the analysis itself -----------------
  const today = '2026-11-15';
  const healthSince = healthFlightWindow({months: 12}, today);
  assert.equal(healthSince, '2025-12-01T00:00:00.000Z', 'health window starts on the first day of the oldest month');
  checks++;
  const healthLight = await domainContext(db, scope, {flightsSince: healthSince});
  assert.ok(healthLight.flights.length > 0 && healthLight.flights.length < full.flights.length, 'health window trims old flights only');
  checks++;
  assert.deepEqual(healthLight.records, full.records, 'non-flight collections stay byte-identical');
  checks++;
  const healthOptions = {months: 12, threshold: 60, aircraftId: ''};
  assert.deepEqual(healthTrends(healthLight, healthOptions, today), healthTrends(full, healthOptions, today), 'health report is identical from the windowed context');
  checks++;

  // --- Simulation: twelve-month observed utilisation ------------------------
  const simulationSince = observedWindowStart(today);
  assert.equal(simulationSince, '2025-11-15', 'simulation window is the last twelve months');
  checks++;
  const simulationLight = await domainContext(db, scope, {flightsSince: simulationSince});
  assert.equal(simulationLight.flights.length, 2, 'simulation window keeps both recent sectors');
  checks++;
  const simulationOptions = {years: 5, hoursPerMonth: 300, cyclesPerMonth: 120, capacityManHours: 0};
  const simulatedFull = simulateFleet(full, simulationOptions, today);
  const simulatedLight = simulateFleet(simulationLight, simulationOptions, today);
  assert.deepEqual(simulatedLight, simulatedFull, 'simulation is identical from the windowed context');
  checks++;
  assert.equal(simulatedLight.aircraft[0].rates.source, 'flights', 'simulation still grades on observed utilisation, not the scenario default');
  checks++;
  assert.equal(simulatedLight.aircraft[0].rates.sectors, 2);
  checks++;

  // --- Reliability: the report's own from/to range ---------------------------
  const reliabilityOptions = {from: '2026-01-01', to: '2026-06-30'};
  const reliabilityLight = await domainContext(db, scope, {flightsSince: '2026-01-01T00:00:00.000Z'});
  assert.equal(reliabilityLight.flights.length, 2, 'reliability window drops every sector before its from date');
  checks++;
  const reliabilityFull = analyzeReliability(full, reliabilityOptions);
  assert.equal(reliabilityFull.summary.sectors, 1, 'the report still narrows to its own to date');
  checks++;
  // generatedAt is the wall clock of the call, so it is the only field excluded.
  const stripGeneratedAt = ({generatedAt: _generatedAt, ...report}) => report;
  assert.deepEqual(
    stripGeneratedAt(analyzeReliability(reliabilityLight, reliabilityOptions)),
    stripGeneratedAt(reliabilityFull),
    'reliability report is identical from the windowed context',
  );
  checks++;

  // A window narrower than the report's own range must change the answer, so the
  // checks above prove equivalence rather than a report that ignores flights.
  const starved = await domainContext(db, scope, {flightsSince: '2026-11-01T00:00:00.000Z'});
  assert.notDeepEqual(
    stripGeneratedAt(analyzeReliability(starved, reliabilityOptions)),
    stripGeneratedAt(analyzeReliability(full, reliabilityOptions)),
    'a window narrower than the report range does change the result',
  );
  checks++;

  // A correction, not the stored column, decides the departure: a flight recorded in
  // 2019 but corrected into 2026 must survive the window pushed into SQL.
  db.sqlite
    .prepare('INSERT INTO effective_values VALUES(?,?,?,?,?,?)')
    .run(
      'effective-1',
      scope,
      'flight',
      'flight-2019',
      'correction-1',
      JSON.stringify({reference: 'REF-flight-2019', departure: '2026-04-02T08:00:00.000Z', durationMinutes: 90, cycles: 1}),
    );
  const corrected = await domainContext(db, scope, {flightsSince: '2026-04-01T00:00:00.000Z'});
  assert.deepEqual(corrected.flights.map((f) => f.id).sort(), ['flight-2019', 'flight-newest'], 'a corrected departure is fetched and kept inside the window');
  checks++;
  assert.equal(corrected.flights.find((f) => f.id === 'flight-2019').data.departure, '2026-04-02T08:00:00.000Z');
  checks++;

  await assert.rejects(domainContext(db, scope, {flightsSince: 'not-a-date'}), /نافذة رحلات غير صالحة/);
  checks++;
  assert.equal((await domainContext(db, scope, {flightsSince: ''})).flights.length, 4, 'empty flightsSince keeps full history');
  checks++;

  console.log(`${checks} flight window checks passed: reliability, health and simulation reports are identical when the context is loaded from their published window, and a narrower window still changes the result.`);
} finally {
  try {
    db.close();
  } catch {}
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      await rm(directory, {recursive: true, force: true, maxRetries:5, retryDelay:100});
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
}
