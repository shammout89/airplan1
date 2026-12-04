import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
await mkdir('.sites-runtime', { recursive: true });
await build({ entryPoints: ['lib/etl.ts'], outfile: '.sites-runtime/etl.mjs', bundle: true, platform: 'node', format: 'esm' });
const M = await import('../.sites-runtime/etl.mjs');
let checks = 0;

// normalize: valid
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-1', flightDate: '2026-12-04' });
  assert.equal(n.data.aircraftId, 'a1');
  assert.equal(n.data.flightReference, 'F-1');
  assert.equal(n.code, 'ETL-F-1');
  checks++;
}
// normalize: missing aircraft
{
  let threw = false;
  try { M.normalizeEtlEntry({ flightReference: 'F-1', flightDate: '2026-12-04' }); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}
// normalize: missing flight ref
{
  let threw = false;
  try { M.normalizeEtlEntry({ aircraftId: 'a1', flightDate: '2026-12-04' }); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}
// normalize: bad date
{
  let threw = false;
  try { M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-1', flightDate: 'notadate' }); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}
// normalize: defects/deferrals arrays
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-2', flightDate: '2026-12-04', defects: ['d1', 'd2'], deferrals: ['df1'] });
  assert.deepEqual(n.data.defects, ['d1', 'd2']);
  assert.deepEqual(n.data.deferrals, ['df1']);
  assert.ok(n.checks.includes('defects:2'));
  checks++;
}
// sign + verify
{
  const key = new Uint8Array(32).fill(7);
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-3', flightDate: '2026-12-04', notes: 'ok' });
  const signed = await M.signRts(n.data, 'user1', 'Release to service', key);
  assert.ok(signed.rts.signature);
  const v = await M.verifyRts(signed, key);
  assert.equal(v.valid, true);
  checks++;
}
// sign+verify: keyId recorded when key provided
{
  const key = new Uint8Array(32).fill(9);
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-K', flightDate: '2026-12-04' });
  const signed = await M.signRts(n.data, 'user1', 'Release to service', key);
  assert.ok(signed.rts.keyId);
  const v = await M.verifyRts(signed, key);
  assert.equal(v.valid, true);
  checks++;
}
// verify: wrong key fails
{
  const key = new Uint8Array(32).fill(9);
  const other = new Uint8Array(32).fill(1);
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-W', flightDate: '2026-12-04' });
  const signed = await M.signRts(n.data, 'user1', 'Release to service', key);
  const v = await M.verifyRts(signed, other);
  assert.equal(v.valid, false);
  checks++;
}
// runtime-style: base64 key round-trip
{
  const raw = btoa(String.fromCharCode(...new Uint8Array(32).fill(5)));
  const key = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-B64', flightDate: '2026-12-04' });
  const signed = await M.signRts(n.data, 'user1', 'Release to service', key);
  const v = await M.verifyRts(signed, key);
  assert.equal(v.valid, true);
  checks++;
}
// verify: tampered data fails
{
  const key = new Uint8Array(32).fill(7);
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-4', flightDate: '2026-12-04' });
  const signed = await M.signRts(n.data, 'user1', 'Release to service', key);
  const tampered = { ...signed, notes: 'changed' };
  const v = await M.verifyRts(tampered, key);
  assert.equal(v.valid, false);
  checks++;
}
// verify: no rts
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-5', flightDate: '2026-12-04' });
  const v = await M.verifyRts(n.data);
  assert.equal(v.valid, false);
  checks++;
}
// verify: unsigned rts
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-6', flightDate: '2026-12-04' });
  const withRts = { ...n.data, rts: { statement: 'x', signer: 'u', signedAt: '2026-12-04T00:00:00Z' } };
  const v = await M.verifyRts(withRts);
  assert.equal(v.valid, false);
  checks++;
}
// sign: invalid key length
{
  let threw = false;
  try { await M.signRts(M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-7', flightDate: '2026-12-04' }).data, 'u', 'stmt', new Uint8Array(16)); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}
// sign: missing signer
{
  let threw = false;
  try { await M.signRts(M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-8', flightDate: '2026-12-04' }).data, '', 'stmt', new Uint8Array(32)); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}

// links: valid defect and deferral in scope
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-L1', flightDate: '2026-12-04', defects: ['d1'], deferrals: ['df1'] });
  M.validateEtlLinks(n.data, [{ id: 'd1', kind: 'defect' }, { id: 'df1', kind: 'deferral' }]);
  checks++;
}
// links: missing defect rejected
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-L2', flightDate: '2026-12-04', defects: ['d1'] });
  let msg = '';
  try { M.validateEtlLinks(n.data, []); } catch (e) { msg = e.message; }
  assert.ok(/d1/.test(msg), 'should name the missing defect');
  checks++;
}
// links: missing deferral rejected
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-L3', flightDate: '2026-12-04', deferrals: ['df1'] });
  let msg = '';
  try { M.validateEtlLinks(n.data, []); } catch (e) { msg = e.message; }
  assert.ok(/df1/.test(msg), 'should name the missing deferral');
  checks++;
}
// links: wrong kind rejected
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-L4', flightDate: '2026-12-04', defects: ['x1'] });
  let threw = false;
  try { M.validateEtlLinks(n.data, [{ id: 'x1', kind: 'deferral' }]); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}
// links: no links ok
{
  const n = M.normalizeEtlEntry({ aircraftId: 'a1', flightReference: 'F-L5', flightDate: '2026-12-04' });
  M.validateEtlLinks(n.data, []);
  checks++;
}

console.log(`${checks} etl checks passed.`);