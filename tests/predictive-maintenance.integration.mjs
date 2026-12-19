// P2-1 integration test: predictive maintenance analytics endpoint returns
// explainable health, component-risk horizons and projected defect counts.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fixture} from './controlled-fixture.mjs';

const f = await fixture();
await build({stdin: {contents: `export {GET as predictive} from './app/api/predictive-maintenance/route';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/predictive-maintenance.mjs', bundle: true, platform: 'node', format: 'esm', plugins: [{name: 'bindings', setup(b) { b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'})); b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'})); }}]});
const api = await import('../.sites-runtime/predictive-maintenance.mjs');

let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };

async function call(query = '') {
  globalThis.__headers = new Headers({'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test'});
  const res = await api.predictive(new Request('https://test.local/api/predictive-maintenance' + query, {method: 'GET'}));
  const text = await res.text();
  assert.equal(res.status, 200, 'GET: ' + text.slice(0, 200));
  checks++;
  return JSON.parse(text);
}

try {
  // 1. Empty workspace analytics still return a well-formed, explainable result.
  const empty = await call('?months=12');
  ok(Array.isArray(empty.aircraft), 'aircraft array');
  eq(empty.aircraft.length, 1, 'one aircraft');
  ok(empty.summary && typeof empty.summary.averageScore === 'number' || empty.summary.averageScore === null, 'summary present');
  ok(Array.isArray(empty.dataQuality), 'data quality array');
  ok(empty.definitions && empty.definitions.predictiveMaintenance, 'predictive definition present');
  const row0 = empty.aircraft[0];
  ok(Array.isArray(row0.componentsAtRisk), 'componentsAtRisk array');
  ok('predictedDefectsNextMonth' in row0, 'predictedDefectsNextMonth field');
  ok('maintenanceTaskCount' in row0, 'maintenanceTaskCount field');

  // 2. Invalid months is rejected.
  globalThis.__headers = new Headers({'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test'});
  const bad = await api.predictive(new Request('https://test.local/api/predictive-maintenance?months=5', {method: 'GET'}));
  assert.equal(bad.status, 400, 'invalid months rejected'); checks++;

  // 3. Seed a flight and a defect, then analytics reflect usage and projection.
  const now = new Date().toISOString();
  await f.db.prepare('INSERT INTO flights(id,workspace_id,aircraft_id,reference,departure,data,posted_by,created) VALUES(?,?,?,?,?,?,?,?)').bind('F-P21', f.scope, f.planeId, 'SYN-P21', '2026-11-05T08:00:00.000Z', JSON.stringify({departure: '2026-11-05T08:00:00.000Z', durationMinutes: 120, cycles: 2}), 'planner', now).run();
  await f.db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('DEF-P21', f.scope, 'defect', 'DEF-P21', 'open', JSON.stringify({aircraftId: f.planeId, discoveredAt: '2026-11-05T08:00:00.000Z', title: 'synthetic', reference: 'DEF-P21', severity: 'normal', equipmentKey: 'GEN', impact: 'none'}), 'etag', 'planner', now, now).run();

  // Seed an installed component close to its hour limit so componentsAtRisk is non-empty.
  const compNow = new Date().toISOString();
  await f.db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('COMP-P21', f.scope, 'component', 'COMP-P21', 'approved', JSON.stringify({name: 'Synthetic LLP', partNumber: 'PN-COMP', serialNumber: 'SN-COMP', condition: 'serviceable', category: 'LLP', totalHours: 900, totalCycles: 0, limitHours: 1000, limitCycles: null, expiryDate: '', installation: {aircraftId: f.planeId, position: 'ENG', aircraftHours: 1000, aircraftCycles: 500, at: compNow}, counterMode: 'aircraft'}), 'etag', 'planner', compNow, compNow).run();

  const withData = await call('?months=12');
  const r = withData.aircraft[0];
  ok(r.hours > 0, 'usage recorded');
  ok(r.defects >= 1, 'defect counted');
  // predictedDefectsNextMonth may be a number or null; if a number it must be >= 0.
  if (r.predictedDefectsNextMonth !== null) ok(r.predictedDefectsNextMonth >= 0, 'non-negative projection');
  ok(Array.isArray(r.componentsAtRisk) && r.componentsAtRisk.length >= 1, 'at-risk component detected');
  ok(r.componentsAtRisk[0].exposure >= 75, 'at-risk component exposure >= 75%');
  ok(withData.summary.totalComponentsAtRisk >= 1, 'summary counts at-risk components');

  // 4. Aircraft filter scopes to one aircraft.
  const filtered = await call('?months=12&aircraft=' + f.planeId);
  eq(filtered.aircraft.length, 1, 'filtered to one aircraft');
  eq(filtered.aircraft[0].aircraftId, f.planeId, 'correct aircraft');

  // 5. Invalid aircraft rejected.
  globalThis.__headers = new Headers({'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test'});
  const badA = await api.predictive(new Request('https://test.local/api/predictive-maintenance?aircraft=NOPE', {method: 'GET'}));
  assert.equal(badA.status, 400, 'unknown aircraft rejected'); checks++;

  console.log(`${checks} predictive maintenance checks passed: explainable analytics, validation, usage projection, aircraft filter.`);
} finally {
  await f.cleanup();
}
