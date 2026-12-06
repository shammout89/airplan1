import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

// 0.67.0 — a connector token may burst, but not stream forever. The limit is per token
// per UTC minute and is stored in SQLite, so it survives a restart and does not reset
// on every Worker isolate. Exceeding it returns 429 before the body is read.
const f = await fixture();
const { api, db, call, eq } = f;
const send = async (token, body = {messages: []}) => api.oooi(new Request('https://test.local/api/ingest/oooi', {
  method: 'POST',
  headers: {'Content-Type': 'application/json', ...(token ? {authorization: 'Bearer ' + token} : {})},
  body: JSON.stringify(body),
}));

try {
  let checks = 0;
  const first = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'RATE ONE'});
  const second = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'RATE TWO'});

  // 1. The first 120 authenticated requests in a minute are accepted (they fail body
  //    validation with 400, which proves authentication passed and the counter ran).
  for (let index = 0; index < 120; index++) {
    const response = await send(first.token);
    if (response.status !== 400) throw new Error(`request ${index + 1} returned ${response.status}`);
  }
  eq(true, true);
  checks++;

  // 2. Request 121 is refused with 429 and the limit message; nothing is journaled.
  const limited = await send(first.token);
  eq(limited.status, 429);
  const error = (await limited.json()).error;
  eq(error.includes('حد الطلبات'), true);
  eq(Number((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='integration_event'").first()).n), 0);
  checks += 3;

  // 3. The counter is per token: another connector is not affected.
  eq((await send(second.token)).status, 400);
  checks++;

  // 4. The counter is stored, not in memory.
  // The refused attempt is counted too (it stops tight retry loops); it just stores no data.
  const stored = await db.prepare("SELECT count FROM ingest_rate WHERE token_id=?").bind(first.id).first();
  eq(Number(stored.count), 121);
  checks++;

  // 5. A new minute starts a new window: the same token is accepted again.
  await db.prepare("UPDATE ingest_rate SET window_start='2020-01-01T00:00:00.000Z' WHERE token_id=?").bind(first.id).run();
  eq((await send(first.token)).status, 400);
  const window = await db.prepare("SELECT window_start,count FROM ingest_rate WHERE token_id=?").bind(first.id).first();
  eq(window.count, 1);
  eq(window.window_start !== '2020-01-01T00:00:00.000Z', true);
  checks += 3;

  // 6. An expired token is refused before the limiter, so it cannot exhaust or reset it.
  await db.prepare("UPDATE ingest_tokens SET expires_at='2026-01-01T00:00:00.000Z' WHERE id=?").bind(second.id).run();
  const before = await db.prepare("SELECT count FROM ingest_rate WHERE token_id=? AND window_start=?").bind(second.id, window.window_start).first();
  eq((await send(second.token)).status, 401);
  const after = await db.prepare("SELECT count FROM ingest_rate WHERE token_id=? AND window_start=?").bind(second.id, window.window_start).first();
  eq(JSON.stringify(after), JSON.stringify(before));
  checks += 2;

  console.log(`${checks} ingest rate-limit checks passed: 120 requests/minute per token, 429 without journaling, independent counters, stored window, new-minute reset and expiry precedence.`);
} finally {
  await f.cleanup();
}
