import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

// 0.66.0 — machine credentials have a bounded life. A new token expires after 90 days by
// default, an explicit period is honoured, 0 is the audited no-expiry exception, and an
// expired token is refused before it reaches the journal.
const f = await fixture();
const { api, db, call, eq } = f;
const send = async (token, body) => api.oooi(new Request('https://test.local/api/ingest/oooi', {
  method: 'POST',
  headers: {'Content-Type': 'application/json', ...(token ? {authorization: 'Bearer ' + token} : {})},
  body: JSON.stringify(body),
}));
const json = async (response) => ({status: response.status, body: await response.json()});
const message = (day) => {
  const d = String(day).padStart(2, '0');
  return {
    registration: 'SYN-A',
    flightNumber: 'TX' + d,
    from: 'AAA',
    to: 'BBB',
    out: `2026-11-${d}T08:00:00.000Z`,
    off: `2026-11-${d}T08:10:00.000Z`,
    on: `2026-11-${d}T09:40:00.000Z`,
    in: `2026-11-${d}T09:55:00.000Z`,
    confirmOpening: true,
    openingAsOf: '2026-11-01T00:00:00.000Z',
  };
};
const daysOut = (iso) => (Date.parse(iso) - Date.now()) / 86400000;

try {
  let checks = 0;

  // 1. Default validity is 90 days and is stored on the row.
  const standard = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'DEFAULT 90'});
  eq(typeof standard.expiresAt, 'string');
  eq(daysOut(standard.expiresAt) > 89 && daysOut(standard.expiresAt) <= 90, true);
  const stored = await db.prepare('SELECT expires_at FROM ingest_tokens WHERE id=?').bind(standard.id).first();
  eq(stored.expires_at, standard.expiresAt);
  checks += 3;

  // 2. An explicit period is honoured, and 0 is the audited exception.
  const short = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'SHORT', expiresInDays: 1});
  eq(daysOut(short.expiresAt) > 0.9 && daysOut(short.expiresAt) <= 1, true);
  const never = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'NEVER', expiresInDays: 0});
  eq(never.expiresAt, null);
  const auditRows = async (pattern) => (await db.prepare('SELECT action FROM audit WHERE action LIKE ?').bind(pattern).all()).results;
  eq((await auditRows('%إصدار رمز استقبال OOOI%')).some((row) => row.action.includes('ينتهي')), true);
  eq((await auditRows('%إصدار رمز استقبال OOOI%')).some((row) => row.action.includes('بلا انتهاء')), true);
  checks += 4;

  // 3. Out-of-range and fractional periods are refused, and nothing is issued.
  const before = Number((await db.prepare('SELECT count(*) AS n FROM ingest_tokens').first()).n);
  await call('admin', 'ingestTokenWrite', {action: 'create', label: 'BAD', expiresInDays: 3651}, 400);
  await call('admin', 'ingestTokenWrite', {action: 'create', label: 'BAD', expiresInDays: -1}, 400);
  await call('admin', 'ingestTokenWrite', {action: 'create', label: 'BAD', expiresInDays: 1.5}, 400);
  eq(Number((await db.prepare('SELECT count(*) AS n FROM ingest_tokens').first()).n), before);
  checks += 4;

  // 4. The list exposes the expiry so the operator can plan rotation.
  const listed = await call('admin', 'ingestTokenList');
  eq(listed.tokens.some((token) => token.id === standard.id && token.expires_at === standard.expiresAt), true);
  eq(listed.tokens.some((token) => token.id === never.id && token.expires_at === null), true);
  checks += 2;

  // 5. A live token posts; the same token is refused once its expiry passes, before any
  //    journal row or flight is written; a no-expiry token keeps working.
  const live = await json(await send(short.token, {messages: [message(5)]}));
  eq(live.status, 200);
  eq(live.body.applied, 1);
  const flightsBefore = Number((await db.prepare('SELECT count(*) AS n FROM flights').first()).n);
  await db.prepare('UPDATE ingest_tokens SET expires_at=? WHERE id=?').bind('2026-01-01T00:00:00.000Z', short.id).run();
  const expired = await json(await send(short.token, {messages: [message(6)]}));
  eq(expired.status, 401);
  eq(expired.body.error.includes('انتهت صلاحية'), true);
  eq(Number((await db.prepare('SELECT count(*) AS n FROM flights').first()).n), flightsBefore);
  eq(Number((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='integration_event'").first()).n) >= 1, true);
  const still = await json(await send(never.token, {messages: [message(7)]}));
  eq(still.status, 200);
  eq(still.body.applied, 1);
  checks += 7;

  // 6. Revocation keeps precedence: an expired token that is also revoked is still 401.
  await call('admin', 'ingestTokenWrite', {action: 'revoke', id: short.id});
  const revoked = await json(await send(short.token, {messages: [message(8)]}));
  eq(revoked.status, 401);
  checks += 1;

  console.log(`${checks} ingest token expiry checks passed: 90-day default, explicit and no-expiry periods, invalid periods refused, expiry listed, expired token blocked before writing, no-expiry token working, revocation precedence.`);
} finally {
  await f.cleanup();
}
