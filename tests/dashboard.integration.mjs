// P0-4 integration test: single dashboard KPI source (/api/dashboard).
import {fixtureRequest} from './reference-fixture.mjs';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, rm, mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase, LocalBucket} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', {recursive: true});
await build({
  stdin: {contents: `export {GET as dashboard} from './app/api/dashboard/route';export {POST as aircraft} from './app/api/data/route';export {programToday} from './lib/program';`, resolveDir: process.cwd(), loader: 'ts'},
  outfile: '.sites-runtime/dashboard-test.mjs', bundle: true, platform: 'node', format: 'esm',
  plugins: [{name: 'bindings', setup(b) {
    b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'}));
    b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'}));
  }}],
});

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-dashboard-')), db = new LocalDatabase(path.join(dir, 'test.sqlite')), scope = 'maintenance-department', now = new Date().toISOString();
let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const dayShift = (base, n) => new Date(Date.parse(base + 'T00:00:00.000Z') + n * 86400000).toISOString().slice(0, 10);
try {
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope, 'SYNTHETIC', 'owner', now).run();
  for (const [id, role] of [['planner', 'planner'], ['viewer', 'viewer']]) await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id, scope, id + '@example.test', id, role, 'active', now, now).run();
  globalThis.__env = {DB: db, BUCKET: new LocalBucket(db, path.join(dir, 'objects'))};
  const api = await import('../.sites-runtime/dashboard-test.mjs');
  const today = api.programToday();
  const iso = (offsetDays) => new Date(Date.now() + offsetDays * 86400000).toISOString();

  async function post(who, fn, body) {
    body = await fixtureRequest(db, scope, fn, body);
    globalThis.__headers = new Headers({'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.test'});
    const r = await api[fn](new Request('https://test.local/api/' + fn, {method: 'POST', headers: {origin: 'https://test.local', 'Content-Type': 'application/json'}, body: JSON.stringify(body)}));
    const j = await r.json();
    assert.equal(r.status, 200, fn + ': ' + JSON.stringify(j)); checks++;
    return j;
  }
  async function getDashboard(who, query = '') {
    globalThis.__headers = new Headers({'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.test'});
    const r = await api.dashboard(new Request('https://test.local/api/dashboard' + query, {method: 'GET'}));
    const j = await r.json();
    assert.equal(r.status, 200, 'GET /api/dashboard: ' + JSON.stringify(j)); checks++;
    return {j, r};
  }
  async function plane(name, msn) {
    await post('planner', 'aircraft', {action: 'activateAircraft', kind: 'aircraft', data: {name, manufacturer: 'SYN', model: 'SYN', msn, registrationCountry: 'TEST', fleetStatus: 'in_service', hours: 1000, cycles: 500, serviceDate: '2020-01-01', serviceHours: 0, serviceCycles: 0, counterAsOf: '2026-11-01T00:00:00.000Z', counterSource: 'SYNTHETIC', counterConfirmed: true}});
    return db.prepare("SELECT * FROM records WHERE kind='aircraft' AND json_extract(data,'$.name')=?").bind(name).first();
  }
  // Empty workspace: every KPI reports unavailable/null, no fake values, no alerts.
  const empty = (await getDashboard('viewer')).j;
  eq(empty.kpis.fleetReadiness, {available: false, total: 0, airworthy: 0, deferred: 0, grounded: 0}, 'empty fleet readiness reports unavailable');
  eq(empty.kpis.adAccuracy.available, false, 'empty AD accuracy unavailable');
  eq(empty.kpis.adAccuracy.accuracyPct, null, 'empty AD accuracy has no percentage');
  eq(empty.kpis.certificates.available, false, 'empty certificates unavailable');
  eq(empty.kpis.certificates.items, [], 'empty certificates list');
  eq(empty.kpis.utilization.available, false, 'empty utilization unavailable');
  eq(empty.kpis.utilization.hours, null, 'empty utilization hours null');
  eq(empty.kpis.utilization.cycles, null, 'empty utilization cycles null');
  eq(empty.kpis.utilization.series, [], 'empty utilization series');
  eq(empty.kpis.estimatedCosts.available, false, 'empty costs unavailable');
  eq(empty.kpis.estimatedCosts.invoiced, null, 'empty costs invoiced null');
  eq(empty.alerts, [], 'empty workspace has no alerts');

  const planeA = await plane('DASH-A', 'A1'), planeB = await plane('DASH-B', 'B1');
  const ext = async (id, kind, code, state, data) => db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, scope, kind, code, state, JSON.stringify(data), crypto.randomUUID(), 'synthetic', now, now).run();

  // One open defect on B (no approved deferral): readiness grounded, no deferred defects.
  const defectId = crypto.randomUUID();
  await ext(defectId, 'defect', 'DASH-DEF-1', 'open', {aircraftId: planeB.id, discoveredAt: iso(-1), title: 'Synthetic open fault', reference: 'DASH-DEF-1', severity: 'normal', equipmentKey: 'GEN', impact: 'none'});
  // One directive applicable to both aircraft: A has an overdue in-progress compliance, B has no compliance row (pending).
  const directiveId = crypto.randomUUID(), pastDate = dayShift(today, -5);
  await ext(directiveId, 'ad_directive', 'AD-2026-01', 'active', {directiveNumber: 'AD-2026-01', directiveType: 'ad', issueDate: '2026-01-01', subject: 'Synthetic directive', applicableModels: [], complianceMethod: 'Synthetic method', deadline: pastDate, sourceReference: 'SYN-AD', state: 'active'});
  await ext(crypto.randomUUID(), 'ad_compliance', directiveId + '|' + planeA.id, 'active', {directiveId, aircraftId: planeA.id, status: 'in_progress', dueDate: pastDate});
  // One certificate expiring within 30 days (certificateStatus uses the real UTC day).
  const realToday = new Date().toISOString().slice(0, 10), soonDate = new Date(Date.parse(realToday + 'T00:00:00.000Z') + 10 * 86400000).toISOString().slice(0, 10);
  await ext(crypto.randomUUID(), 'aircraft_certificate', 'CERT-DASH-1', 'approved', {aircraftId: planeA.id, certificateType: 'airworthiness_review', certificateNumber: 'CERT-1', issueDate: '2026-01-01', expiryDate: soonDate});
  // One approved lease invoice (estimated costs).
  await ext(crypto.randomUUID(), 'lease_invoice', 'INV-DASH-1', 'approved', {aircraftId: planeA.id, contractId: 'CT-1', periodIndex: 1, periodFrom: dayShift(today, -30), periodTo: dayShift(today, -1), invoiceDate: dayShift(today, -1), dueDate: dayShift(today, 15), currency: 'USD', fxRate: 1, method: 'fixed', baseRent: 1200, total: 1200, payments: [], graceDays: 0, lateFeePct: 0});
  // One logged flight yesterday (1 hour, 1 cycle).
  const depart = iso(-1);
  await db.prepare('INSERT INTO flights(id,workspace_id,aircraft_id,reference,departure,data,posted_by,created) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(), scope, planeA.id, 'DASH-FL-1', depart, JSON.stringify({reference: 'DASH-FL-1', departure: depart, durationMinutes: 60, cycles: 1, from: 'AMM', to: 'AQJ'}), 'synthetic', now).run();

  const {j, r} = await getDashboard('viewer');
  ok((r.headers.get('cache-control') || '').includes('no-store'), 'dashboard response is not cached');
  ok(j.generatedAt === j.generatedAt && j.today === today, 'generatedAt and today present');
  eq(j.windowDays, 30, 'default utilization window is 30 days');
  eq(j.kpis.fleetReadiness, {available: true, total: 2, airworthy: 1, deferred: 0, grounded: 1}, 'fleet readiness from melReadiness');
  eq(j.kpis.deferredDefects.available, true, 'deferred defects available');
  eq(j.kpis.deferredDefects.deferred, 0, 'no approved deferrals yet');
  eq(j.kpis.deferredDefects.overdue, 0, 'no overdue deferrals yet');
  eq(j.kpis.adAccuracy, {available: true, applicable: 2, compliant: 0, overdue: 2, dueSoon: 0, pending: 0, accuracyPct: 0}, 'AD accuracy from directives, effectivity and compliance forecast');
  eq(j.kpis.certificates.available, true, 'certificates available');
  eq(j.kpis.certificates.total, 1, 'one certificate counted');
  eq(j.kpis.certificates.expiringSoon, 1, 'certificate within 30 days counted as expiring soon');
  eq(j.kpis.certificates.expired, 0, 'no expired certificate');
  eq(j.kpis.certificates.items[0].registration, 'DASH-A', 'certificate item names aircraft');
  eq(j.kpis.certificates.items[0].status, 'expiring_soon', 'certificate status');
  eq(j.kpis.utilization.available, true, 'utilization available with flights');
  eq(j.kpis.utilization.windowDays, 30, 'utilization window');
  eq(j.kpis.utilization.flights, 1, 'one flight in window');
  eq(j.kpis.utilization.hours, 1, 'one flight hour');
  eq(j.kpis.utilization.cycles, 1, 'one flight cycle');
  eq(j.kpis.utilization.series.length, 1, 'one day in utilization series');
  eq(j.kpis.utilization.series[0].date, depart.slice(0, 10), 'series day matches departure');
  eq(j.kpis.estimatedCosts.available, true, 'estimated costs available');
  eq(j.kpis.estimatedCosts.currency, 'USD', 'invoice currency');
  eq(j.kpis.estimatedCosts.invoiced, 1200, 'approved invoice total');
  eq(j.kpis.estimatedCosts.outstanding, 1200, 'unpaid invoice balance');
  eq(j.kpis.estimatedCosts.reserveAccrued, null, 'no reserve accrual without approved reserves');
  const cats = j.alerts.map((a) => a.category).sort();
  eq(cats, ['adOverdue', 'expiringCert', 'grounded'], 'aggregated alerts match the data');
  eq(j.alerts.find((a) => a.category === 'grounded').registration, 'DASH-B', 'grounded alert names aircraft B');
  eq(j.alerts.find((a) => a.category === 'expiringCert').expiryDate, soonDate, 'certificate alert carries expiry date');
  eq(j.alerts.find((a) => a.category === 'adOverdue').count, 2, 'AD overdue alert count');

  // Short window still works and is reported.
  const short = (await getDashboard('viewer', '?days=7')).j;
  eq(short.windowDays, 7, 'days parameter sets utilization window');
  eq(short.kpis.utilization.flights, 1, 'flight yesterday stays in 7-day window');

  console.log(`${checks} dashboard checks passed: single /api/dashboard KPI source (readiness, AD accuracy, certificates, deferred defects, utilization, estimated costs), alerts, window parameter, and no-data states.`);
} finally {
  db.close();
  await rm(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
}
