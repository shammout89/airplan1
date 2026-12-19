// P0-3 integration test: MEL categories settings, defect MEL fields, aircraft
// readiness (airworthy / deferred / grounded) and deadline enforcement.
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
  stdin: {contents: `export {GET as defects,POST as defect} from './app/api/defects/route';export {GET as settingsRead,POST as settingsWrite} from './app/api/settings/route';export {POST as aircraft} from './app/api/data/route';export {normalizeSetting} from './lib/settings';export {melReadiness,normalizeMelCategoryList,melCategoriesFromSetting} from './lib/mel';export {aircraftDefectWarnings} from './lib/defects';export {domainContext} from './lib/domain';export {programToday} from './lib/program';`, resolveDir: process.cwd(), loader: 'ts'},
  outfile: '.sites-runtime/mel-test.mjs', bundle: true, platform: 'node', format: 'esm',
  plugins: [{name: 'bindings', setup(b) {
    b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'}));
    b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'}));
  }}],
});

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-mel-')), db = new LocalDatabase(path.join(dir, 'test.sqlite')), scope = 'maintenance-department', now = new Date().toISOString();
let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
try {
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope, 'SYNTHETIC', 'owner', now).run();
  for (const [id, role] of [['admin', 'admin'], ['planner', 'planner'], ['reviewer', 'reviewer'], ['approver', 'approver'], ['viewer', 'viewer']]) await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id, scope, id + '@example.test', id, role, 'active', now, now).run();
  globalThis.__env = {DB: db, BUCKET: new LocalBucket(db, path.join(dir, 'objects'))};
  const api = await import('../.sites-runtime/mel-test.mjs');
  // Published synthetic evidence version for strict rule/deferral approvals.
  const bucket = globalThis.__env.BUCKET, doc = 'mel-synthetic-doc', version = 'mel-synthetic-evidence', key = 'documents/' + scope + '/mel-proof';
  await bucket.put(key, 'Synthetic MEL evidence — never operational');
  const bytes = await (await bucket.get(key)).arrayBuffer(), digest = Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex'), stamp = new Date().toISOString();
  await db.prepare('INSERT INTO extension_items VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(doc, scope, 'document', 'MEL-EVIDENCE', 'approved', JSON.stringify({title: 'Synthetic MEL proof', currentVersionId: version, activeVersionId: version, links: [], activeLinks: []}), crypto.randomUUID(), 'planner', 'planner', 'reviewer', 'approver', stamp, stamp).run();
  await db.prepare('INSERT INTO document_versions VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(version, scope, doc, '01', key, 'SYNTHETIC.txt', 'text/plain', String(bytes.byteLength), digest, 'SYNTHETIC ONLY', 'planner', stamp, stamp).run();
  const today = api.programToday();
  const iso = (offsetDays) => new Date(Date.now() + offsetDays * 86400000).toISOString();

  async function call(who, fn, body, status = 200) {
    body = await fixtureRequest(db, scope, fn, body);
    globalThis.__headers = new Headers({'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.test'});
    const r = await api[fn](new Request('https://test.local/api/' + fn, {method: body ? 'POST' : 'GET', headers: {origin: 'https://test.local', 'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined}));
    const j = await r.json();
    assert.ok(Array.isArray(status) ? status.includes(r.status) : r.status === status, fn + ' got ' + r.status + ' expected ' + status + ': ' + JSON.stringify(j));
    checks++;
    return j;
  }
  async function getDefects(who = 'viewer') {
    globalThis.__headers = new Headers({'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.test'});
    const r = await api.defects(new Request('https://test.local/api/defects', {method: 'GET'}));
    eq(r.status, 200, 'defects GET status');
    return r.json();
  }
  const ext = async (id) => { const r = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first(); return r ? {...r, data: JSON.parse(r.data)} : null; };
  async function approve(id) {
    for (const [who, action] of [['planner', 'submit'], ['reviewer', 'review'], ['approver', 'approve']]) {
      const r = await ext(id);
      await call(who, 'defect', {action, id, etag: r.etag});
    }
  }
  async function plane(name, msn) {
    await call('planner', 'aircraft', {action: 'activateAircraft', kind: 'aircraft', data: {name, manufacturer: 'SYN', model: 'SYN', msn, registrationCountry: 'TEST', fleetStatus: 'in_service', hours: 1000, cycles: 500, serviceDate: '2020-01-01', serviceHours: 0, serviceCycles: 0, counterAsOf: '2026-11-01T00:00:00.000Z', counterSource: 'SYNTHETIC', counterConfirmed: true}});
    return db.prepare("SELECT * FROM records WHERE kind='aircraft' AND json_extract(data,'$.name')=?").bind(name).first();
  }
  const planeA = await plane('MEL-A', 'A1'), planeB = await plane('MEL-B', 'B1');

  // 1) mel_categories settings: normalize + save + read + no-delete.
  const categoryItem = {code: 'MEL-24-01', category: 'B', deferralDays: 10, deferralHours: 100, dispatchCondition: 'Operate with APU running; placard GEN switch', description: 'Generator indication', active: true};
  const normalized = api.normalizeSetting('mel_categories', 'list', {items: [categoryItem]}, []);
  eq(normalized.items[0].code, 'MEL-24-01', 'normalizeSetting accepts mel_categories/list');
  eq(normalized.items[0].category, 'B', 'category kept');
  eq(normalized.items[0].deferralDays, 10, 'deferral days kept');
  assert.throws(() => api.normalizeSetting('mel_categories', 'list', {items: [{...categoryItem, category: 'Z'}]}, []), Error); checks++;
  assert.throws(() => api.normalizeSetting('mel_categories', 'list', {items: [{...categoryItem, dispatchCondition: ''}]}, []), Error); checks++;
  assert.throws(() => api.normalizeSetting('mel_categories', 'list', {items: [{...categoryItem, deferralDays: null, deferralHours: null}]}, []), Error); checks++;
  assert.throws(() => api.normalizeSetting('mel_categories', 'list', {items: [categoryItem, categoryItem]}, []), Error); checks++;
  assert.throws(() => api.normalizeSetting('mel_categories', 'other', {items: [categoryItem]}, []), Error); checks++;
  const savedCategory = await call('admin', 'settingsWrite', {kind: 'mel_categories', code: 'list', data: {items: [categoryItem]}, previousId: null});
  ok(savedCategory.id, 'mel_categories setting saved');
  assert.throws(() => api.normalizeSetting('mel_categories', 'list', {items: [{...categoryItem, code: 'MEL-24-02'}]}, [], {items: [categoryItem]}), Error); checks++;
  ok(api.normalizeSetting('mel_categories', 'list', {items: [{...categoryItem, active: false}]}, [], {items: [categoryItem]}).items[0].active === false, 'deactivation allowed');
  await call('admin', 'settingsWrite', {kind: 'mel_categories', code: 'list', data: {items: [{...categoryItem, code: 'MEL-24-02'}]}, previousId: savedCategory.id}, 400);
  const settingList = await (async () => { globalThis.__headers = new Headers({'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test'}); return (await api.settingsRead(new Request('https://test.local/api/settings'))).json(); })();
  ok(settingList.settings.some((s) => s.kind === 'mel_categories' && s.data.items[0].code === 'MEL-24-01'), 'settings GET returns mel_categories');
  eq(api.melCategoriesFromSetting({data: {items: [categoryItem, {code: 'BAD', category: 'Z'}]}}).length, 1, 'tolerant reader drops invalid MEL category');

  // 2) Defect fields validation and defaults.
  const report = {aircraftId: planeA.id, discoveredAt: iso(-1), reference: 'MEL-DEF-1', title: 'Generator indication fault', ata: '24', equipmentKey: 'GEN1', description: 'Synthetic defect for MEL test', severity: 'normal', impact: 'none', melRef: 'MEL-24-01', melCategory: 'B', deferralDays: 10, deferralHours: 100, dueAt: iso(2), dispatchCondition: 'Operate with APU running', readings: {confirmed: true, airframe: {hours: 990, cycles: 495}}};
  await call('viewer', 'defect', {action: 'save', kind: 'defect', data: report}, 403);
  await call('planner', 'defect', {action: 'save', kind: 'defect', data: {...report, melCategory: 'Z'}}, 400);
  await call('planner', 'defect', {action: 'save', kind: 'defect', data: {...report, dueAt: 'not-a-date'}}, 400);
  const defect = await call('planner', 'defect', {action: 'save', kind: 'defect', data: report});
  const defectData = JSON.parse((await db.prepare('SELECT data FROM extension_items WHERE id=?').bind(defect.id).first()).data);
  eq(defectData.melRef, 'MEL-24-01', 'melRef stored');
  eq(defectData.melCategory, 'B', 'melCategory stored');
  eq(defectData.deferralDays, 10, 'deferralDays stored');
  eq(defectData.deferralHours, 100, 'deferralHours stored');
  eq(defectData.dueAt, report.dueAt, 'dueAt stored as ISO');
  eq(defectData.dispatchCondition, 'Operate with APU running', 'dispatchCondition stored');
  const legacy = await call('planner', 'defect', {action: 'save', kind: 'defect', data: {...report, reference: 'MEL-DEF-LEGACY', melRef: '', melCategory: '', deferralDays: '', deferralHours: '', dueAt: '', dispatchCondition: '', equipmentKey: 'GEN2', discoveredAt: iso(-1)}});
  const legacyData = JSON.parse((await db.prepare('SELECT data FROM extension_items WHERE id=?').bind(legacy.id).first()).data);
  eq(legacyData.melRef, '', 'legacy defect defaults melRef empty');
  eq(legacyData.dueAt, '', 'legacy defect defaults dueAt empty');
  // Close the legacy defect so it does not affect readiness counts.
  const legacyClose = await call('planner', 'defect', {action: 'save', kind: 'rectification', data: {defectId: legacy.id, reference: 'MEL-FIX-LEGACY', closedAt: iso(0), closureType: 'repair', completionIds: [], performedBy: 'SYN TEST', certificate: 'SYN REL', actionTaken: 'Closed synthetic legacy defect', evidenceVersionIds: [version]}});
  await approve(legacyClose.id);

  // 3) Readiness before an approved deferral: an untreated defect grounds the aircraft,
  //    even when its informational dueAt is in the future. Flight warnings must agree.
  const warningsA = async () => api.aircraftDefectWarnings(await api.domainContext(db, scope), planeA.id, {at: iso(0)});
  let view = await getDefects();
  eq(view.melCategories.length, 1, 'defects GET exposes MEL categories');
  eq(view.readiness.generatedAt.length > 10, true, 'readiness generatedAt present');
  let rowA = view.readiness.aircraft.find((r) => r.aircraftId === planeA.id), rowB = view.readiness.aircraft.find((r) => r.aircraftId === planeB.id);
  eq(rowA.status, 'grounded', 'untreated defect grounds the aircraft even with a future dueAt');
  eq((await warningsA()).length, 1, 'flight warnings block the same untreated defect');
  eq(rowA.openDefects, 1, 'one open defect counted');
  eq(rowA.items[0].melRef, 'MEL-24-01', 'readiness item carries melRef');
  eq(rowA.items[0].dueAt, report.dueAt, 'readiness item displays the informational due date');
  eq(rowB.status, 'airworthy', 'aircraft without defects is airworthy');
  eq(view.readiness.summary, {airworthy: 1, deferred: 0, grounded: 1}, 'readiness summary counts');
  eq(view.defects.find((d) => d.id === defect.id).overview.status, 'open', 'existing defect overview contract unchanged');

  // 4) Approved MEL deferral keeps the aircraft deferred and records the clock deadline.
  const rule = await call('planner', 'defect', {action: 'save', kind: 'deferral_rule', data: {type: 'MEL', category: 'B', ruleCode: 'MEL-24-01', revision: '01', title: 'Generator indication', sourceReference: 'SYNTHETIC MEL', authorityReference: 'SYNTHETIC AUTHORITY', effectiveDate: '2026-01-01', scope: {allAircraft: true, aircraftIds: []}, clock: {calendarDays: 10, hours: 100, cycles: 50, anchor: 'discovery', counterSource: 'airframe', excludeAnchorDay: true, timeZone: 'UTC'}, maintenanceRequired: false, operationsRequired: false, placardRequired: false, conditions: 'Operate with APU running', maxConcurrent: 2, conflictRuleCodes: [], extension: {allowed: true, maxExtensions: 2, maxDays: 2, maxHours: 5, maxCycles: 5}, reference: 'MEL-RULE-1', evidenceVersionIds: [version]}});
  await approve(rule.id);
  const deferral = await call('planner', 'defect', {action: 'save', kind: 'deferral', data: {defectId: defect.id, ruleId: rule.id, deferredAt: iso(-1), reference: 'MEL-DEFER-1', readings: {confirmed: true, airframe: {hours: 990, cycles: 495}}, maintenanceAction: '', operationsAction: '', placardAction: '', conditionsAccepted: true, evidenceVersionIds: [version]}});
  await approve(deferral.id);
  const parentRow = await ext(defect.id);
  eq(parentRow.state, 'deferred', 'approved deferral moves defect to deferred');
  view = await getDefects();
  rowA = view.readiness.aircraft.find((r) => r.aircraftId === planeA.id);
  eq(rowA.status, 'deferred', 'approved deferral keeps aircraft deferred');
  eq((await warningsA()).length, 0, 'flight warnings clear for an approved deferral within limits');
  eq(view.readiness.summary.deferred, 1, 'summary deferred after approval');

  // Extension approval keeps status deferred and moves the clock deadline.
  const extension = await call('planner', 'defect', {action: 'save', kind: 'defect_extension', data: {defectId: defect.id, reference: 'MEL-EXT-1', days: 2, hours: 5, cycles: 5, reason: 'Synthetic permitted extension', authorityReference: 'SYNTHETIC AUTH', rectificationPlan: 'Synthetic repair plan', evidenceVersionIds: [version]}});
  await approve(extension.id);
  view = await getDefects();
  rowA = view.readiness.aircraft.find((r) => r.aircraftId === planeA.id);
  eq(rowA.status, 'deferred', 'extended deferral remains deferred while within limits');
  eq((await ext(defect.id)).data.activeExtensionId, extension.id, 'extension becomes active on the defect');
  const extData = (await ext(extension.id)).data;
  ok(rowA.items[0].limits.some((l) => l.basis === 'التقويم' && l.dueAt === extData.afterClock.limits.dateAt), 'extended clock deadline reflected in readiness item limits');

  // 5) Deadline exceeded without documented action grounds the aircraft and blocks further extension.
  const activeExt = await ext(extension.id), activeData = activeExt.data;
  activeData.afterClock.limits.dateAt = iso(-1);
  await db.prepare('UPDATE extension_items SET data=? WHERE id=?').bind(JSON.stringify(activeData), extension.id).run();
  view = await getDefects();
  rowA = view.readiness.aircraft.find((r) => r.aircraftId === planeA.id);
  eq(rowA.status, 'grounded', 'overdue deferral grounds the aircraft');
  eq(rowA.overdueDefects, 1, 'overdue defect counted');
  eq(rowA.items[0].status, 'overdue', 'item status overdue');
  eq(view.readiness.summary.grounded, 1, 'summary grounded count');
  eq(view.defects.find((d) => d.id === defect.id).overview.status, 'overdue', 'defect overview reports overdue');
  eq((await warningsA()).length, 1, 'flight warnings block the overdue deferral');
  await call('planner', 'defect', {action: 'save', kind: 'defect_extension', data: {defectId: defect.id, reference: 'MEL-EXT-LATE', days: 1, reason: 'Synthetic late extension attempt', authorityReference: 'SYNTHETIC AUTH', rectificationPlan: 'Synthetic repair plan', evidenceVersionIds: [version]}}, 400);
  eq((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE json_extract(data,'$.reference')='MEL-EXT-LATE'").first()).n, 0, 'overdue extension request is rejected without a row');

  // 6) A second untreated defect adds to the open count and warnings.
  await call('planner', 'defect', {action: 'save', kind: 'defect', data: {...report, reference: 'MEL-DEF-EXPIRED', equipmentKey: 'GEN3', dueAt: iso(-1), discoveredAt: iso(-2)}});
  view = await getDefects();
  rowB = view.readiness.aircraft.find((r) => r.aircraftId === planeB.id);
  eq(rowB.status, 'airworthy', 'aircraft B stays airworthy');
  rowA = view.readiness.aircraft.find((r) => r.aircraftId === planeA.id);
  eq(rowA.status, 'grounded', 'aircraft A grounded while untreated defects remain');
  eq(rowA.openDefects, 2, 'both open defects counted for aircraft A');
  eq((await warningsA()).length, 2, 'flight warnings count matches readiness blockers');

  // 7) Rectification closes the overdue defect; grounding clears only when no blockers remain.
  const repair = await call('planner', 'defect', {action: 'save', kind: 'rectification', data: {defectId: defect.id, reference: 'MEL-FIX-1', closedAt: iso(-1), closureType: 'repair', completionIds: [], performedBy: 'SYN TEST', certificate: 'SYN REL', actionTaken: 'Synthetic repair closes overdue deferral', evidenceVersionIds: [version]}});
  await approve(repair.id);
  view = await getDefects();
  rowA = view.readiness.aircraft.find((r) => r.aircraftId === planeA.id);
  eq(rowA.openDefects, 1, 'repaired defect leaves open count');
  eq(rowA.status, 'grounded', 'untreated expired-due defect keeps aircraft grounded');
  eq((await warningsA()).length, 1, 'flight warnings still block the untreated defect');

  console.log(`${checks} MEL checks passed: mel_categories settings with no-delete, defect MEL fields and validation, aircraft readiness states with deadline warnings, overdue grounding, extension block and repair closure.`);
} finally {
  db.close();
  await rm(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
}
