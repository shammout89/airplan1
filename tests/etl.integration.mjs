import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { LocalDatabase } from '../selfhost/storage.mjs';
import { migrate } from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: { contents: `export {GET as list,POST as write} from './app/api/etl/route';`, resolveDir: process.cwd(), loader: 'ts' },
  outfile: '.sites-runtime/etl-route.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
await build({ stdin: { contents: `export {verifyRts} from './lib/etl';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/etl-lib.mjs', bundle: true, platform: 'node', format: 'esm' });

const keyBytes = new Uint8Array(32).fill(7);
const auditKey = btoa(String.fromCharCode(...keyBytes));
const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-etl-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
try {
  await migrate(db);
  const at = new Date().toISOString();
  const ws = 'maintenance-department';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('owner', ws, 'owner@example.test', 'owner', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('planner', ws, 'planner@example.test', 'planner', 'planner', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('reviewer', ws, 'reviewer@example.test', 'reviewer', 'reviewer', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('approver', ws, 'approver@example.test', 'approver', 'approver', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('viewer', ws, 'viewer@example.test', 'viewer', 'viewer', 'active', at, at).run();

  const planeId = crypto.randomUUID();
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind(planeId, ws, 'aircraft', JSON.stringify({ name: 'SYN-A', hours: 100, cycles: 40, profileStatus: 'verified' }), at).run();

  const insertExt = (id, scope, kind, code, state, data) => db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, scope, kind, code, state, JSON.stringify(data), code + '-etag', 'planner', at, at).run();
  const defectId = crypto.randomUUID();
  await insertExt(defectId, ws, 'defect', 'D-1', 'open', { aircraftId: planeId, title: 'SYN defect', severity: 'minor', discoveredAt: at, equipmentKey: 'EQ-1', ata: '32' });
  const deferralId = crypto.randomUUID();
  await insertExt(deferralId, ws, 'deferral', 'DF-1', 'approved', { defectId, title: 'SYN deferral' });
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind('other-ws', 'OTHER', 'other-owner', at).run();
  const foreignDefectId = crypto.randomUUID();
  await insertExt(foreignDefectId, 'other-ws', 'defect', 'D-X', 'open', { aircraftId: planeId, title: 'foreign defect', severity: 'minor', discoveredAt: at });

  globalThis.__env = { DB: db, AUDIT_SEAL_KEY: auditKey };
  const route = await import('../.sites-runtime/etl-route.mjs');
  const lib = await import('../.sites-runtime/etl-lib.mjs');

  async function call(who, body, status = 200) {
    globalThis.__headers = new Headers({ 'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.test' });
    const res = await route.write(new Request('https://test.local/api/etl', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'etl route: ' + JSON.stringify(j));
    return j;
  }
  async function getRow(id) {
    const r = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first();
    assert.ok(r, 'row ' + id);
    return { ...r, data: JSON.parse(r.data) };
  }

  let checks = 0;

  // 1. Save draft
  const saved = await call('planner', { action: 'save', data: { aircraftId: planeId, flightReference: 'F-ETL-1', flightDate: '2026-12-04', defects: [], deferrals: [], notes: 'synthetic etl' } });
  assert.ok(saved.id);
  let row = await getRow(saved.id);
  assert.equal(row.state, 'draft');
  checks++;

  // 2. Submit
  const submitted = await call('planner', { action: 'submit', id: saved.id, etag: row.etag });
  assert.equal(submitted.ok, true);
  row = await getRow(saved.id);
  assert.equal(row.state, 'submitted');
  checks++;

  // 3. Review
  const reviewed = await call('reviewer', { action: 'review', id: saved.id, etag: row.etag });
  assert.equal(reviewed.ok, true);
  row = await getRow(saved.id);
  assert.equal(row.state, 'reviewed');
  checks++;

  // 4. Approve (signs RTS with AUDIT_SEAL_KEY)
  const approved = await call('approver', { action: 'approve', id: saved.id, etag: row.etag, rtsStatement: 'Release to service per approved ETL' });
  assert.equal(approved.ok, true);
  row = await getRow(saved.id);
  assert.equal(row.state, 'approved');
  checks++;

  // 5. Verify RTS signature via lib/etl verifyRts with the same key
  assert.ok(row.data.rts, 'RTS must exist');
  assert.ok(row.data.rts.signature, 'RTS must be signed when AUDIT_SEAL_KEY is set');
  const v = await lib.verifyRts(row.data, keyBytes);
  assert.equal(v.valid, true, 'verifyRts must accept approved entry: ' + JSON.stringify(v.problems));
  checks++;

  // 6. Tampered data fails verification
  const tampered = { ...row.data, notes: 'tampered' };
  const vt = await lib.verifyRts(tampered, keyBytes);
  assert.equal(vt.valid, false);
  checks++;

  // 7. Wrong key fails verification
  const wrongKey = new Uint8Array(32).fill(1);
  const vw = await lib.verifyRts(row.data, wrongKey);
  assert.equal(vw.valid, false);
  checks++;

  // 8. Hash-only mode: without AUDIT_SEAL_KEY, approve succeeds but RTS unsigned
  const saved2 = await call('planner', { action: 'save', data: { aircraftId: planeId, flightReference: 'F-ETL-2', flightDate: '2026-12-05', defects: [], deferrals: [], notes: 'no key' } });
  let row2 = await getRow(saved2.id);
  await call('planner', { action: 'submit', id: saved2.id, etag: row2.etag });
  row2 = await getRow(saved2.id);
  await call('reviewer', { action: 'review', id: saved2.id, etag: row2.etag });
  row2 = await getRow(saved2.id);
  const prevKey = globalThis.__env.AUDIT_SEAL_KEY;
  delete globalThis.__env.AUDIT_SEAL_KEY;
  const approved2 = await call('approver', { action: 'approve', id: saved2.id, etag: row2.etag });
  assert.equal(approved2.ok, true);
  row2 = await getRow(saved2.id);
  assert.equal(row2.state, 'approved');
  assert.ok(row2.data.rts);
  assert.equal(row2.data.rts.signature, undefined, 'RTS should be unsigned when AUDIT_SEAL_KEY absent');
  globalThis.__env.AUDIT_SEAL_KEY = prevKey;
  checks++;

  // 9. Permission gate: viewer cannot save
  await call('viewer', { action: 'save', data: { aircraftId: planeId, flightReference: 'F-X', flightDate: '2026-12-04', defects: [], deferrals: [], notes: '' } }, 403);
  checks++;

  // 10. List returns items
  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'planner', 'oai-authenticated-user-email': 'planner@example.test' });
  const res = await route.list(new Request('https://test.local/api/etl', { method: 'GET', headers: { origin: 'https://test.local' } }));
  const j = await res.json();
  assert.equal(res.status, 200);
  assert.ok((j.items || []).length >= 2);
  checks++;

  // 11. Invalid defect link rejected
  await call('planner', { action: 'save', data: { aircraftId: planeId, flightReference: 'F-BAD-D', flightDate: '2026-12-06', defects: ['missing-defect'], deferrals: [], notes: '' } }, 400);
  checks++;

  // 12. Invalid deferral link rejected
  await call('planner', { action: 'save', data: { aircraftId: planeId, flightReference: 'F-BAD-DF', flightDate: '2026-12-06', defects: [], deferrals: ['missing-deferral'], notes: '' } }, 400);
  checks++;

  // 13. Defect from another workspace rejected
  await call('planner', { action: 'save', data: { aircraftId: planeId, flightReference: 'F-XWS', flightDate: '2026-12-06', defects: [foreignDefectId], deferrals: [], notes: '' } }, 400);
  checks++;

  // 14. Wrong-kind link rejected (defect passed as deferral)
  await call('planner', { action: 'save', data: { aircraftId: planeId, flightReference: 'F-KIND', flightDate: '2026-12-06', defects: [], deferrals: [defectId], notes: '' } }, 400);
  checks++;

  // 15. Valid same-workspace links accepted
  const linked = await call('planner', { action: 'save', data: { aircraftId: planeId, flightReference: 'F-LINK', flightDate: '2026-12-06', defects: [defectId], deferrals: [deferralId], notes: 'linked' } });
  const linkedRow = await getRow(linked.id);
  assert.deepEqual(linkedRow.data.defects, [defectId]);
  assert.deepEqual(linkedRow.data.deferrals, [deferralId]);
  checks++;

  // 16. Replaying an offline draft with the same idempotency key returns the first record
  const offlineBody = { action: 'save', idempotencyKey: 'offline-key-1', data: { aircraftId: planeId, flightReference: 'F-OFFLINE', flightDate: '2026-12-07', defects: [], deferrals: [], notes: 'offline draft', clientRequestId: 'offline-key-1' } };
  const firstSave = await call('planner', offlineBody);
  const replaySave = await call('planner', offlineBody);
  assert.equal(replaySave.id, firstSave.id);
  assert.equal(replaySave.duplicate, true);
  const offlineRows = await db.prepare('SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind=? AND json_extract(data,\u0027$.clientRequestId\u0027)=?').bind(ws, 'etl_entry', 'offline-key-1').first();
  assert.equal(Number(offlineRows.n), 1);
  checks++;

  console.log(`${checks} ETL integration checks passed.`);
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries:5, retryDelay:100});
}
