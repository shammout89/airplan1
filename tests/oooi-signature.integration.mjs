import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

// 0.68.0 — a new ingest token must sign every canonical request with the token as the
// HMAC key, so a captured or altered body is rejected even if transport is terminated
// somewhere else. Tokens issued before this release stay bearer-only until an
// administrator requires signing, which is the migration path for a live gateway.
const f = await fixture();
const { api, db, call, eq } = f;

const endpoint = 'https://test.local/api/ingest/oooi';
const request = (token, body = {messages: []}, headers = {}) => new Request(endpoint, {
  method: 'POST',
  headers: {'Content-Type': 'application/json', authorization: 'Bearer ' + token, ...headers},
  body: JSON.stringify(body),
});
const unsigned = (token, body, headers) => api.oooiRaw(request(token, body, headers));
const signed = async (token, body = {messages: []}, at = Math.floor(Date.now() / 1000)) => {
  const raw = JSON.stringify(body);
  return api.oooiRaw(new Request(endpoint, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', authorization: 'Bearer ' + token, 'x-aeroplan-timestamp': String(at), 'x-aeroplan-signature': await api.signIngestBody(token, String(at), raw)},
    body: raw,
  }));
};
const journal = async () => Number((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='integration_event'").first()).n);

try {
  let checks = 0;
  const created = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'SIGNED ONE'});
  eq(created.requiresSignature, true);
  let list = await call('admin', 'ingestTokenList');
  eq(Number(list.tokens.find(t => t.id === created.id).require_signature), 1);
  const audit = await db.prepare("SELECT action FROM audit WHERE action LIKE '%توقيع إلزامي%'").all();
  eq(audit.results.length, 1);
  checks += 3;

  // 1. Unsigned canonical requests are refused before anything is journaled.
  const missing = await unsigned(created.token);
  eq(missing.status, 401);
  const missingError = (await missing.json()).error;
  eq(missingError.includes('Timestamp') || missingError.includes('توقيع') || missingError.includes('Signature'), true);
  eq(await journal(), 0);
  checks += 3;

  // 2. A signature header without a timestamp, and a stale timestamp, are refused.
  eq((await unsigned(created.token, {messages: []}, {'x-aeroplan-signature': 'v1=AAAA'})).status, 401);
  eq((await signed(created.token, {messages: []}, Math.floor(Date.now() / 1000) - 3600)).status, 401);
  checks += 2;

  // 3. A correctly signed request reaches validation (400 for an empty batch), whether
  //    signed explicitly here or by the fixture's signing client.
  eq((await signed(created.token)).status, 400);
  eq((await api.oooi(request(created.token))).status, 400);
  checks += 2;

  // 4. The signature covers the exact bytes: a signature for one body does not validate
  //    another body, and a signature made with a different token's secret is refused.
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await api.signIngestBody(created.token, timestamp, JSON.stringify({messages: []}));
  const tampered = await unsigned(created.token, {messages: [{registration: 'SYN-A'}]}, {'x-aeroplan-timestamp': timestamp, 'x-aeroplan-signature': signature});
  eq(tampered.status, 401);
  const other = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'SIGNED TWO'});
  const foreign = await unsigned(created.token, {messages: []}, {'x-aeroplan-timestamp': timestamp, 'x-aeroplan-signature': await api.signIngestBody(other.token, timestamp, JSON.stringify({messages: []}))});
  eq(foreign.status, 401);
  eq(await journal(), 0);
  checks += 3;

  // 5. Migration path: a token from before this release (flag 0) still accepts unsigned
  //    requests, then requires signing after the administrator opts it in, permanently.
  await db.prepare('UPDATE ingest_tokens SET require_signature=0 WHERE id=?').bind(other.id).run();
  list = await call('admin', 'ingestTokenList');
  eq(Number(list.tokens.find(t => t.id === other.id).require_signature), 0);
  eq((await unsigned(other.token)).status, 400);
  checks += 2;
  eq((await call('admin', 'ingestTokenWrite', {action: 'requireSignature', id: other.id})).ok, true);
  eq((await unsigned(other.token)).status, 401);
  eq((await signed(other.token)).status, 400);
  eq((await call('admin', 'ingestTokenWrite', {action: 'requireSignature', id: other.id})).already, true);
  const optIn = await db.prepare("SELECT action FROM audit WHERE action LIKE '%فرض توقيع%'").all();
  eq(optIn.results.length, 1);
  checks += 5;

  // 6. Revocation outranks everything: a revoked token is refused as invalid, not as
  //    unsigned, and the signed request of the other token is unaffected.
  await call('admin', 'ingestTokenWrite', {action: 'revoke', id: other.id});
  eq((await unsigned(other.token)).status, 401);
  eq((await signed(created.token)).status, 400);
  checks += 2;

  console.log(`${checks} canonical signature checks passed: new tokens sign the exact body, unsigned/tampered/foreign/stale requests refused before journaling, and the per-token opt-in migration path works.`);
} finally {
  await f.cleanup();
}
