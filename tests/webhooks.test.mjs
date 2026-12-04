import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({ entryPoints: ['lib/webhooks.ts'], outfile: '.sites-runtime/webhooks.mjs', bundle: true, platform: 'node', format: 'esm' });
const M = await import('../.sites-runtime/webhooks.mjs');
let checks = 0;

// 1. valid https subscription, duplicate events removed, enabled by default
{
  const n = M.normalizeSubscription({ name: 'Ops', url: 'https://company.example/hooks', events: ['etl.approved', 'etl.approved', 'return_package.signed'] });
  assert.deepEqual(n.data.events, ['etl.approved', 'return_package.signed']);
  assert.equal(n.data.enabled, true);
  checks++;
}
// 2. public http endpoint rejected
{
  let threw = false;
  try { M.normalizeSubscription({ name: 'Ops', url: 'http://company.example/hooks', events: ['etl.approved'] }); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}
// 3. loopback http allowed for local receivers
{
  const n = M.normalizeSubscription({ name: 'Local', url: 'http://127.0.0.1:8080/hook', events: ['etl.approved'] });
  assert.equal(n.data.url, 'http://127.0.0.1:8080/hook');
  checks++;
}
// 4. unknown or empty event list rejected
{
  let empty = false, unknown = false;
  try { M.normalizeSubscription({ name: 'Ops', url: 'https://company.example/hooks', events: [] }); } catch { empty = true; }
  try { M.normalizeSubscription({ name: 'Ops', url: 'https://company.example/hooks', events: ['aircraft.deleted'] }); } catch { unknown = true; }
  assert.ok(empty && unknown);
  checks++;
}
// 5. credentials in the URL rejected
{
  let threw = false;
  try { M.normalizeSubscription({ name: 'Ops', url: 'https://user:pass@company.example/hooks', events: ['etl.approved'] }); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}
// 6. sign and verify round-trip
{
  const key = new Uint8Array(32).fill(7);
  const body = JSON.stringify({ id: 'e1', type: 'etl.approved', data: { ok: true } });
  const signed = await M.signWebhook(key, 1700000000, 'e1', body);
  assert.match(signed.signature, /^v1=/);
  assert.ok(signed.keyId);
  const v = await M.verifyWebhookSignature({ key, body, eventId: 'e1', timestamp: signed.timestamp, signature: signed.signature, now: 1700000000 * 1000 });
  assert.equal(v.valid, true, JSON.stringify(v.problems));
  checks++;
}
// 7. wrong key fails
{
  const key = new Uint8Array(32).fill(7);
  const other = new Uint8Array(32).fill(1);
  const body = '{"a":1}';
  const signed = await M.signWebhook(key, 1700000000, 'e2', body);
  const v = await M.verifyWebhookSignature({ key: other, body, eventId: 'e2', timestamp: signed.timestamp, signature: signed.signature, now: 1700000000 * 1000 });
  assert.equal(v.valid, false);
  checks++;
}
// 8. tampered body or event id fails
{
  const key = new Uint8Array(32).fill(7);
  const body = '{"a":1}';
  const signed = await M.signWebhook(key, 1700000000, 'e3', body);
  const badBody = await M.verifyWebhookSignature({ key, body: '{"a":2}', eventId: 'e3', timestamp: signed.timestamp, signature: signed.signature, now: 1700000000 * 1000 });
  const badId = await M.verifyWebhookSignature({ key, body, eventId: 'e4', timestamp: signed.timestamp, signature: signed.signature, now: 1700000000 * 1000 });
  assert.equal(badBody.valid, false);
  assert.equal(badId.valid, false);
  checks++;
}
// 9. timestamp outside the tolerance window fails
{
  const key = new Uint8Array(32).fill(7);
  const body = '{}';
  const signed = await M.signWebhook(key, 1700000000, 'e5', body);
  const stale = await M.verifyWebhookSignature({ key, body, eventId: 'e5', timestamp: signed.timestamp, signature: signed.signature, now: (1700000000 + 600) * 1000 });
  assert.equal(stale.valid, false);
  checks++;
}
// 10. delivery headers carry the signature contract
{
  const headers = M.webhookHeaders({ timestamp: '1', signature: 'v1=x', keyId: 'kid', type: 'etl.approved', eventId: 'e6' });
  assert.equal(headers['X-AeroPlan-Signature'], 'v1=x');
  assert.equal(headers['X-AeroPlan-Event'], 'etl.approved');
  assert.equal(headers['X-AeroPlan-Event-Id'], 'e6');
  assert.equal(headers['X-AeroPlan-Timestamp'], '1');
  assert.equal(headers['X-AeroPlan-Key-Id'], 'kid');
  checks++;
}
// 11. short base64 key rejected
{
  let threw = false;
  try { M.base64Bytes(btoa('short')); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}
// 12. backoff doubles per attempt and is capped at one hour
{
  assert.equal(M.webhookBackoffMs(1), 30000);
  assert.equal(M.webhookBackoffMs(2), 60000);
  assert.equal(M.webhookBackoffMs(3), 120000);
  assert.equal(M.webhookBackoffMs(20), M.webhookRetryMaxMs);
  assert.equal(M.webhookBackoffMs(2, { baseDelayMs: 1000, maxDelayMs: 1500 }), 1500);
  checks++;
}
// 13. per-subscription secret sealing: round-trip, wrong key and tamper rejection
{
  const master = new Uint8Array(32).fill(9);
  const secret = M.webhookSecret();
  assert.equal(M.base64Bytes(secret).length, 32);
  const sealed = await M.sealWebhookSecret(master, secret);
  assert.ok(sealed.startsWith('v1.'));
  assert.equal(await M.openWebhookSecret(master, sealed), secret);
  let wrong = false, tampered = false;
  try { await M.openWebhookSecret(new Uint8Array(32).fill(8), sealed); } catch { wrong = true; }
  const parts = sealed.split('.');
  try { await M.openWebhookSecret(master, parts[0] + '.' + parts[1] + '.' + parts[2].slice(0, -4) + 'AAAA'); } catch { tampered = true; }
  assert.ok(wrong && tampered);
  checks++;
}
// 14. read rows never expose the sealed secret
{
  const row = { id: 's1', data: { name: 'Ops', url: 'https://x.example', events: ['etl.approved'], enabled: true, reference: '', notes: '', secretSealed: 'v1.a.b', secretKeyId: '0123456789abcdef' } };
  const safe = M.publicSubscription(row);
  assert.equal(safe.data.secretSealed, undefined);
  assert.equal(safe.data.secretConfigured, true);
  assert.equal(safe.data.secretKeyId, '0123456789abcdef');
  assert.ok(!JSON.stringify(safe).includes('v1.a.b'));
  checks++;
}
// 15. the subscription normalizer keeps the sealed secret and refuses a raw one
{
  const old = { data: { name: 'Ops', url: 'https://x.example', events: ['etl.approved'], enabled: true, reference: '', notes: '', secretSealed: 'v1.' + 'A'.repeat(16) + '.' + 'B'.repeat(24), secretKeyId: '0123456789abcdef' } };
  const kept = M.normalizeSubscription({ ...old.data, enabled: false }, old);
  assert.equal(kept.data.secretSealed, old.data.secretSealed);
  let raw = false;
  try { M.normalizeSubscription({ ...old.data, secret: 'abc' }, old); } catch { raw = true; }
  assert.ok(raw);
  checks++;
}
// 16. emit rejects an unknown event before touching the database
{
  let threw = false;
  try { await M.emitWebhookEvent({}, 'ws', 'unknown.event', {}); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}

console.log(`${checks} webhook checks passed.`);
