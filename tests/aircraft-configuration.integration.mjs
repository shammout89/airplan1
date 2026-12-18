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
  stdin: {contents: `export {POST as plan,GET as planningList} from './app/api/planning/route';export {POST as aircraft} from './app/api/data/route';export {GET as configuration,POST as configurationWrite} from './app/api/aircraft-configuration/route';export {CONFIGURATION_COLUMNS} from './lib/aircraft-configuration';export {programToday} from './lib/program';`, resolveDir: process.cwd(), loader: 'ts'},
  outfile: '.sites-runtime/aircraft-configuration-test.mjs', bundle: true, platform: 'node', format: 'esm',
  plugins: [{name: 'bindings', setup(b) {
    b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'}));
    b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'}));
  }}],
});

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-config-')), db = new LocalDatabase(path.join(dir, 'test.sqlite')), scope = 'maintenance-department', now = new Date().toISOString();
let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
try {
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope, 'SYNTHETIC', 'owner', now).run();
  for (const [id, role] of [['planner', 'planner'], ['reviewer', 'reviewer'], ['approver', 'approver'], ['viewer', 'viewer']]) await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id, scope, id + '@example.test', id, role, 'active', now, now).run();
  globalThis.__env = {DB: db, BUCKET: new LocalBucket(db, path.join(dir, 'objects'))};
  const api = await import('../.sites-runtime/aircraft-configuration-test.mjs');
  const today = api.programToday();

  async function call(who, fn, body, status = 200) {
    body = await fixtureRequest(db, scope, fn, body);
    globalThis.__headers = new Headers({'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.test'});
    const r = await api[fn](new Request('https://test.local/api/' + fn, {method: body ? 'POST' : 'GET', headers: {origin: 'https://test.local', 'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined}));
    const j = await r.json();
    assert.ok(Array.isArray(status) ? status.includes(r.status) : r.status === status, fn + ': ' + JSON.stringify(j));
    checks++;
    return j;
  }
  async function getRaw(who, fn, query = '') {
    globalThis.__headers = new Headers({'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.test'});
    return api[fn](new Request('https://test.local/api/' + fn + query, {method: 'GET'}));
  }
  const itemRow = async (id) => { const r = await db.prepare('SELECT * FROM planning_items WHERE id=?').bind(id).first(); return r ? {...r, data: JSON.parse(r.data)} : null; };
  async function approve(id) {
    for (const [who, action] of [['planner', 'submit'], ['reviewer', 'review'], ['approver', 'approve']]) {
      const r = await itemRow(id);
      await call(who, 'plan', {action, id, etag: r.etag});
    }
  }
  async function plane(name, msn) {
    await call('planner', 'aircraft', {action: 'activateAircraft', kind: 'aircraft', data: {name, manufacturer: 'SYN', model: 'SYN', msn, registrationCountry: 'TEST', fleetStatus: 'in_service', hours: 1000, cycles: 500, serviceDate: '2020-01-01', serviceHours: 0, serviceCycles: 0, counterAsOf: '2026-11-01T00:00:00.000Z', counterSource: 'SYNTHETIC', counterConfirmed: true}});
    return db.prepare("SELECT * FROM records WHERE kind='aircraft' AND json_extract(data,'$.name')=?").bind(name).first();
  }
  const planeA = await plane('SYN-A', 'A1'), planeB = await plane('SYN-B', 'B1');

  const component = {name: 'SYN LLP BLADE', partNumber: 'PN-LLP-1', serialNumber: 'SN-LLP-1', ata: '72-21', category: 'LLP', condition: 'serviceable', unitType: 'component', counterMode: 'airframe', totalHours: 100, totalCycles: 50, limitHours: 5000, limitCycles: 1000, expiryDate: '', reference: 'SYN LIFECYCLE', location: 'SYN STORE', releaseDocType: 'easa_form1', releaseDocNumber: 'EASA-SYN-LLP', releaseDocDate: '2026-01-01', notes: ''};
  const created = await call('planner', 'plan', {action: 'save', kind: 'component', data: component});
  await approve(created.id);
  eq((await itemRow(created.id)).state, 'approved', 'component approved');

  // Empty configuration before any installation.
  let res = await getRaw('viewer', 'configuration');
  eq(res.status, 200, 'viewer can read configuration');
  let config = await res.json();
  eq(config.aircraft.length, 2, 'both aircraft listed');
  eq(config.summary.installed, 0, 'nothing installed yet');
  eq(config.summary.uninstalled, 1, 'approved component shown as uninstalled');
  eq(config.uninstalled[0].componentId, created.id, 'uninstalled component listed');

  // POST creates a movement request in draft; approval stays in /api/planning.
  await call('viewer', 'configurationWrite', {action: 'install', componentId: created.id, aircraftId: planeA.id, position: 'ATA 72-21', reference: 'SYN-CFG-DENIED', notes: ''}, 403);
  const installReq = await call('planner', 'configurationWrite', {action: 'install', componentId: created.id, aircraftId: planeA.id, position: 'ATA 72-21', reference: 'SYN-CFG-INSTALL-A', notes: ''});
  eq(installReq.state, 'draft', 'configuration change starts as draft movement');
  eq((await itemRow(installReq.id)).kind, 'movement', 'change request stored as movement');
  await approve(installReq.id);
  const compAfterInstall = await itemRow(created.id);
  eq(compAfterInstall.data.installation.aircraftId, planeA.id, 'approval installs the component on aircraft A');
  eq(compAfterInstall.data.installation.position, 'ATA 72-21', 'installation keeps ATA position');
  eq(compAfterInstall.data.installation.date, today, 'installation date recorded');

  res = await getRaw('viewer', 'configuration', '?aircraftId=' + planeA.id);
  config = await res.json();
  eq(config.aircraft.length, 1, 'aircraft filter returns one aircraft');
  const treeA = config.aircraft[0].tree;
  eq(treeA.length, 1, 'component appears in aircraft A tree');
  eq(treeA[0].componentId, created.id, 'tree node is the component');
  eq(treeA[0].position, 'ATA 72-21', 'tree node position');
  eq(treeA[0].ata, '72-21', 'tree node ATA');
  eq(treeA[0].installationStatus, 'installed', 'tree node status installed');
  eq(treeA[0].installDate, today, 'tree node install date');
  eq(treeA[0].category, 'LLP', 'tree node LLP category');
  eq(treeA[0].limitCycles, 1000, 'LLP cycle limit exposed');
  eq(treeA[0].btbStatus, 'gap', 'LLP without BTB proof shows BTB gap');
  eq(treeA[0].life.hours, 100, 'component life hours');
  eq(treeA[0].life.cycles, 50, 'component life cycles');
  eq(config.summary.installed, 1, 'summary installed count');
  eq(config.summary.llp, 1, 'summary LLP count');
  eq(config.summary.btbGap, 1, 'summary BTB gap count');

  // CSV export reflects the same installed tree.
  const csvRes = await getRaw('viewer', 'configuration', '?format=csv&aircraftId=' + planeA.id);
  eq(csvRes.status, 200, 'CSV export status');
  ok((csvRes.headers.get('content-type') || '').includes('text/csv'), 'CSV content type');
  ok((csvRes.headers.get('content-disposition') || '').includes('attachment'), 'CSV download header');
  const csv = await csvRes.text();
  ok(csv.startsWith('\ufeff'), 'CSV has UTF-8 BOM');
  const csvLines = csv.replace(/^\ufeff/, '').trim().split('\n');
  eq(csvLines[0], api.CONFIGURATION_COLUMNS.join(','), 'CSV header columns');
  eq(csvLines.length, 2, 'CSV has one data row for the selected aircraft');
  ok(csvLines[1].includes('SYN-A'), 'CSV row names aircraft A');
  ok(csvLines[1].includes('ATA 72-21'), 'CSV row has position');
  ok(csvLines[1].includes('installed'), 'CSV row has installation status');
  ok(csvLines[1].includes('gap'), 'CSV row has BTB status');

  // A component installed on A cannot be installed on B.
  const movementCount = async () => (await db.prepare("SELECT count(*) AS n FROM planning_items WHERE kind='movement'").first()).n;
  const beforeConflict = await movementCount();
  await call('planner', 'configurationWrite', {action: 'install', componentId: created.id, aircraftId: planeB.id, position: 'ATA 72-31', reference: 'SYN-CFG-INSTALL-B', notes: ''}, 400);
  eq(await movementCount(), beforeConflict, 'rejected install adds no movement row');
  res = await getRaw('viewer', 'configuration', '?aircraftId=' + planeB.id);
  config = await res.json();
  eq(config.aircraft[0].tree.length, 0, 'aircraft B tree stays empty');

  // Remove: component leaves the tree and appears under uninstalled with install/removal dates.
  const removeReq = await call('planner', 'configurationWrite', {action: 'remove', componentId: created.id, afterCondition: 'serviceable', location: 'SYN STORE', removalReason: 'scheduled', reference: 'SYN-CFG-REMOVE-A', notes: ''});
  eq(removeReq.state, 'draft', 'removal starts as draft movement');
  await approve(removeReq.id);
  eq((await itemRow(created.id)).data.installation, null, 'approval removes the component');
  res = await getRaw('viewer', 'configuration', '?aircraftId=' + planeA.id);
  config = await res.json();
  eq(config.aircraft[0].tree.length, 0, 'component leaves aircraft A tree after removal');
  eq(config.aircraft[0].componentCount, 0, 'aircraft A installed count is zero');
  eq(config.uninstalled.length, 1, 'removed component listed as uninstalled');
  eq(config.uninstalled[0].componentId, created.id, 'uninstalled node is the component');
  eq(config.uninstalled[0].installationStatus, 'removed', 'uninstalled node status removed');
  eq(config.uninstalled[0].installDate, today, 'last installation date kept after removal');
  eq(config.uninstalled[0].removalDate, today, 'removal date recorded');
  eq(config.uninstalled[0].lastAircraftId, planeA.id, 'last aircraft recorded');
  eq(config.uninstalled[0].lastAircraft, 'SYN-A', 'last aircraft name recorded');
  const removedCsv = await (await getRaw('viewer', 'configuration', '?format=csv&aircraftId=' + planeA.id)).text();
  const removedLine = removedCsv.replace(/^\ufeff/, '').trim().split('\n')[1];
  ok(removedLine.includes('removed') && removedLine.includes(today), 'CSV removed row carries status and removal date');
  ok(removedLine.startsWith('SYN-A,') && removedLine.includes(',0,'), 'CSV uninstalled row keeps last aircraft');

  // Once removed, the component can be installed on B; scope and filter checks hold.
  const installB = await call('planner', 'configurationWrite', {action: 'install', componentId: created.id, aircraftId: planeB.id, position: 'ATA 72-31', reference: 'SYN-CFG-INSTALL-B2', notes: ''});
  await approve(installB.id);
  res = await getRaw('viewer', 'configuration', '?aircraftId=' + planeB.id);
  config = await res.json();
  eq(config.aircraft.length, 1, 'filter B returns one aircraft');
  eq(config.aircraft[0].aircraftId, planeB.id, 'filter B returns aircraft B');
  eq(config.aircraft[0].tree[0].position, 'ATA 72-31', 'component installed on B after removal');
  const bCsv = await (await getRaw('viewer', 'configuration', '?format=csv&aircraftId=' + planeB.id)).text();
  ok(bCsv.includes('SYN-B') && !bCsv.includes('SYN-A'), 'filtered CSV includes only aircraft B');
  await call('planner', 'configurationWrite', {action: 'install', componentId: created.id, aircraftId: planeA.id, position: 'ATA 72-22', reference: 'SYN-CFG-INSTALL-A2', notes: ''}, 400);
  await call('planner', 'configurationWrite', {action: 'bogus', componentId: created.id}, 400);
  eq((await getRaw('viewer', 'configuration', '?aircraftId=missing')).status, 404, 'unknown aircraft filter returns 404');
  const jsonRes = await getRaw('viewer', 'configuration', '?format=json');
  ok((jsonRes.headers.get('cache-control') || '').includes('no-store'), 'JSON is not cached');
  eq((await getRaw('viewer', 'configuration', '?aircraftId=' + planeA.id).then((r) => r.json())).aircraft[0].tree.length, 0, 'aircraft A stays empty after component moves to B');

  console.log(`${checks} aircraft configuration checks passed: tree view with ATA position, LLP limits and BTB status, install/remove transitions, duplicate-install prevention, draft movement approval path, scoped CSV/JSON export.`);
} finally {
  db.close();
  await rm(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
}
