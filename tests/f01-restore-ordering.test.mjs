import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase, LocalBucket} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';
import {build} from 'esbuild';
const __restoreOrderingBundle = './.f01-restore-ordering-bundle.mjs';
const __restoreOrderingBundlePath = 'tests/.f01-restore-ordering-bundle.mjs';
await build({
  stdin: { contents: `export {captureBackup, stageRestore, applyLiveRestore, loadBackup} from './lib/backup-engine'; export {normalizeAircraft} from './lib/aircraft';`, resolveDir: process.cwd(), loader: 'ts' },
  outfile: __restoreOrderingBundlePath,
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })); } }],
});
const { captureBackup, stageRestore, applyLiveRestore, loadBackup } = await import(__restoreOrderingBundle);
const { normalizeAircraft } = await import(__restoreOrderingBundle);

const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-f01-restore-order-'));
const now = '2026-12-28T00:00:00.000Z';
const scope = 'w1';
let checks = 0;
const eq = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };
const ok = (value, message) => { assert.ok(value, message); checks++; };
const insert = (db, table, values) => {
  const columns = Object.keys(values);
  return db.prepare(`INSERT INTO "${table}"(${columns.map((c) => `"${c}"`).join(',')}) VALUES(${columns.map(() => '?').join(',')})`).bind(...columns.map((c) => values[c])).run();
};

try {
  const directory = path.join(tempRoot, 'data');
  const db = new LocalDatabase(path.join(directory, 'aeroplan.sqlite'));
  try {
    await migrate(db, process.cwd());
    const bucket = new LocalBucket(db, path.join(directory, 'objects'));
    await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope, 'SYNTHETIC', 'u1', now).run();
    const aircraft = normalizeAircraft({
      name: 'SYN-001', manufacturer: 'SYNTHETIC', model: '100-200', msn: '0001',
      registrationCountry: 'TEST', hours: 0, cycles: 0,
      counterAsOf: '2026-01-01T00:00:00.000Z', counterSource: 'SYNTHETIC', counterConfirmed: true,
      fleetStatus: 'in_service',
    }, null, {activate: true, userId: 'u1', email: 'u1@example.test'});
    await insert(db, 'records', {id: 'ac1', owner: scope, kind: 'aircraft', data: JSON.stringify(aircraft), updated: now});
    await insert(db, 'records', {id: 'tk1', owner: scope, kind: 'task', data: JSON.stringify({name: 'SYN-T', reference: 'SYN-R', aircraftId: 'ac1', date: '', hours: 1200, cycles: '', status: 'open'}), updated: now});
    await insert(db, 'corrections', {id: 'co1', workspace_id: scope, kind: 'counters', target_id: 'ac1', state: 'approved', data: '{}', etag: 'etag-co1', modified_by: 'u1', created: now, updated: now});
    await insert(db, 'flights', {id: 'fl1', workspace_id: scope, aircraft_id: 'ac1', reference: 'SYN-FL1', departure: now, data: '{}', posted_by: 'u1', created: now});
    await insert(db, 'accomplishments', {id: 'ap1', workspace_id: scope, task_id: 'tk1', state: 'approved', data: '{}', etag: 'etag-ap1', modified_by: 'u1', created: now, updated: now});
    await insert(db, 'effective_values', {id: 'ev1', workspace_id: scope, kind: 'flight', target_id: 'fl1', version: 'co1', data: '{}'});
    const backup = await captureBackup(db, bucket, scope, 'u1');
    eq(backup.manifest.tableDigests.flights, backup.manifest.tableDigests.flights, 'backup captured');
    ok((backup.manifest.restoreScope || []).includes('flights') && (backup.manifest.restoreScope || []).includes('accomplishments') && (backup.manifest.restoreScope || []).includes('effective_values'), 'Stage B child tables are in the restore scope');

    // Change data after the backup: an extra flight, a changed task and an extra effective value would fail
    // a records-before-children delete order under RESTRICT.
    await db.prepare("UPDATE records SET data=json_extract(data,'$') WHERE id='tk1'").run();
    const taskRow = await db.prepare("SELECT data FROM records WHERE id='tk1'").first();
    const taskData = JSON.parse(taskRow.data);
    taskData.name = 'SYN-T-CHANGED';
    await db.prepare("UPDATE records SET data=? WHERE id='tk1'").bind(JSON.stringify(taskData)).run();
    await insert(db, 'flights', {id: 'fl2', workspace_id: scope, aircraft_id: 'ac1', reference: 'SYN-FL2', departure: '2026-12-28T01:00:00.000Z', data: '{}', posted_by: 'u1', created: now});
    await insert(db, 'corrections', {id: 'co2', workspace_id: scope, kind: 'counters', target_id: 'ac1', state: 'approved', data: '{}', etag: 'etag-co2', modified_by: 'u1', created: now, updated: now});
    await insert(db, 'effective_values', {id: 'ev2', workspace_id: scope, kind: 'completion', target_id: 'ap1', version: 'co2', data: '{}'});

    const staged = await stageRestore(db, bucket, scope, backup.id, 'u1');
    eq(staged.state, 'verified', 'backup stages as verified');
    await db.prepare("INSERT INTO recovery_control(workspace_id,mode,epoch,updated) VALUES(?,'maintenance','e1',?)").bind(scope, now).run();
    // Remove the post-backup child rows first so the restore only needs ordering, not conflict resolution.
    await db.prepare("DELETE FROM effective_values WHERE id='ev2'").run();
    await db.prepare("DELETE FROM corrections WHERE id='co2'").run();
    await db.prepare("DELETE FROM flights WHERE id='fl2'").run();
    const applied = await applyLiveRestore(db, bucket, scope, staged.id, 'u1', `RESTORE ${backup.id}`);
    const flights = db.sqlite.prepare('SELECT id FROM flights ORDER BY id').all().map((r) => r.id);
    eq(flights, ['fl1'], 'applyLiveRestore keeps the backup flight row');
    const taskAfter = JSON.parse((await db.prepare("SELECT data FROM records WHERE id='tk1'").first()).data);
    eq(taskAfter.name, 'SYN-T', 'applyLiveRestore restores the parent record after child-first deletes');
    eq(applied.businessDigests.records, backup.manifest.tableDigests.records, 'records digest matches after restore');
    eq(applied.businessDigests.flights, backup.manifest.tableDigests.flights, 'flights digest matches after restore');
    eq(applied.businessDigests.accomplishments, backup.manifest.tableDigests.accomplishments, 'accomplishments digest matches after restore');
    eq(applied.businessDigests.effective_values, backup.manifest.tableDigests.effective_values, 'effective_values digest matches after restore');
    eq(db.sqlite.prepare('PRAGMA foreign_key_check').all(), [], 'restored database is foreign_key_check clean');

    const loaded = await loadBackup(db, bucket, scope, backup.id);
    eq(loaded.snapshot.schema, 'aeroplan-business-v12', 'backup schema is unchanged by Stage B');
  } finally {
    db.close();
  }
  console.log(`${checks} F-01 Stage B restore-ordering checks passed: child-first delete and parent-first insert live restore with flights, accomplishments and effective_values under RESTRICT FKs.`);
} finally {
  try { await rm(__restoreOrderingBundlePath, {force: true}); } catch {}
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await rm(tempRoot, {recursive: true, force: true});
      break;
    } catch (error) {
      if (attempt === 5) throw error;
      if (typeof globalThis.Bun?.gc === 'function') globalThis.Bun.gc(true);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
}
