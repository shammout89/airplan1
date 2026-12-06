import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

// 0.63.0 — Settings → OOOI ingest now reads the journal it writes: per-state counts,
// rejection reasons, per-token volume, the latest messages, a read-only sample
// validator and a retry action. These checks exercise the real route on SQLite.
const f = await fixture();
const { api, db, call, eq } = f;

const send = async (token, body) => api.oooi(new Request('https://test.local/api/ingest/oooi', {
  method: 'POST',
  headers: {'Content-Type': 'application/json', ...(token ? {authorization: 'Bearer ' + token} : {})},
  body: JSON.stringify(body),
}));
const count = async (sql) => Number((await db.prepare(sql).first()).n);
const message = (overrides = {}) => ({
  registration: 'SYN-A',
  flightNumber: 'SV910',
  from: 'AAA',
  to: 'BBB',
  out: '2026-11-05T08:00:00.000Z',
  off: '2026-11-05T08:10:00.000Z',
  on: '2026-11-05T09:40:00.000Z',
  in: '2026-11-05T09:50:00.000Z',
  ...overrides,
});

try {
  let checks = 0;
  const created = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'DASHBOARD E2E'});

  // 1. an empty journal reports zeros, not an error
  const empty = await call('admin', 'ingestTokenList');
  eq(empty.status.windowHours, 24);
  eq(empty.status.summary.received, 0);
  eq(empty.status.summary.successRate, null);
  eq(empty.status.messages.length, 0);
  checks += 4;

  // 2. an applied message is attributed to the token that delivered it
  const first = await send(created.token, {messages: [message({confirmOpening: true, openingAsOf: '2026-11-01T00:00:00.000Z'})]});
  const firstBody = await first.json();
  eq(first.status, 200);
  eq(firstBody.applied, 1);
  eq(typeof firstBody.requestId, 'string');
  checks += 3;

  const board = await call('admin', 'ingestTokenList');
  eq(board.status.summary.received, 1);
  eq(board.status.summary.applied, 1);
  eq(board.status.summary.successRate, 100);
  eq(board.status.messages[0].registration, 'SYN-A');
  eq(board.status.messages[0].tokenLabel, 'DASHBOARD E2E');
  eq(typeof board.status.messages[0].flightId, 'string');
  eq(board.status.tokens[created.id], 1);
  checks += 7;

  // 3. an unknown registration is invalid, listed with its reason and counted per token
  const bad = await (await send(created.token, {messages: [message({registration: 'NO-SUCH', flightNumber: 'SV911', externalId: 'UNKNOWN-1'})]})).json();
  eq(bad.invalid, 1);
  const board2 = await call('admin', 'ingestTokenList');
  eq(board2.status.summary.invalid, 1);
  eq(board2.status.reasons.some((r) => r.count === 1 && r.error.includes('تسجيل الطائرة')), true);
  eq(board2.status.tokens[created.id], 2);
  checks += 4;

  // 4. a sector that the aircraft rules reject is failed and can be retried from the screen
  const overlap = await (await send(created.token, {messages: [message({out: '2026-11-05T09:00:00.000Z', off: '2026-11-05T09:05:00.000Z', on: '2026-11-05T09:35:00.000Z', in: '2026-11-05T09:40:00.000Z', flightNumber: 'SV912', externalId: 'OVERLAP-1'})]})).json();
  eq(overlap.failed, 1);
  eq(overlap.messages[0].state, 'failed');
  const board3 = await call('admin', 'ingestTokenList');
  eq(board3.status.summary.failed, 1);
  eq(board3.status.summary.received, 3);
  eq(board3.status.summary.successRate, 33.3);
  const retried = await call('admin', 'ingestTokenWrite', {action: 'retry', id: overlap.messages[0].eventId});
  eq(retried.ok, true);
  eq(retried.failed, 1);
  checks += 8;

  // 5. the sample validator runs the endpoint normalizer and writes nothing
  const flightsBefore = await count('SELECT count(*) AS n FROM flights');
  const valid = await call('admin', 'ingestTokenWrite', {action: 'validate', sample: {messages: [message({out: '2026-11-20T08:00:00.000Z', off: '2026-11-20T08:10:00.000Z', on: '2026-11-20T09:00:00.000Z', in: '2026-11-20T09:10:00.000Z'})]}});
  eq(valid.ok, true);
  eq(valid.writes, 0);
  eq(valid.messages[0].airborneMinutes, 50);
  eq(valid.messages[0].blockMinutes, 70);
  eq(valid.fleet[0].registration, 'SYN-A');
  eq(valid.fleet[0].ready, true);
  eq(await count('SELECT count(*) AS n FROM flights'), flightsBefore);
  checks += 7;

  // 6. the ACARS envelope is validated through the same adapter
  const telegram = `QU AMMCZXS\n.AMM1XBA 201200\nAGM\nAN SYN-A\n-  /FLT SV920/DEP AAA/ARR BBB\n-  /OUT 1015/OFF 1025/ON 1205/IN 1215`;
  const acars = await call('admin', 'ingestTokenWrite', {action: 'validate', sample: {format: 'acars.v1', provider: 'SITA', date: '2026-11-20', messages: [telegram]}});
  eq(acars.ok, true);
  eq(acars.format, 'acars.v1');
  eq(acars.messages[0].airborneMinutes, 100);
  checks += 3;

  // 7. an invalid sample returns the same reason the endpoint would return, with no write
  const outOfOrder = await call('admin', 'ingestTokenWrite', {action: 'validate', sample: {messages: [message({on: '2026-11-20T07:00:00.000Z'})]}});
  eq(outOfOrder.ok, false);
  eq(outOfOrder.error.includes('ترتيب أوقات OOOI'), true);
  eq(await count('SELECT count(*) AS n FROM flights'), flightsBefore);
  checks += 3;

  // 8. refresh is offered for invalid rows and still refuses an unknown registration
  const refreshed = await call('admin', 'ingestTokenWrite', {action: 'refresh', id: bad.messages[0].eventId}, 400);
  eq(refreshed.error.includes('تسجيل الطائرة'), true);
  checks += 1;

  console.log(`${checks} OOOI ingest dashboard checks passed: journal summary, per-token attribution, rejection reasons, retry, canonical and ACARS sample validation, and no writes from validation.`);
} finally {
  await f.cleanup();
}
