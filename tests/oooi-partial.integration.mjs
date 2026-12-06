import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

// 0.64.0 — a gateway may deliver OUT, OFF, ON and IN as separate reports. The endpoint
// accumulates them per sector key, posts exactly one flight when the last phase
// arrives, and keeps identical replay harmless while a changed phase is a conflict.
const f = await fixture();
const { api, db, call, eq } = f;

const send = async (token, body) => api.oooi(new Request('https://test.local/api/ingest/oooi', {
  method: 'POST',
  headers: {'Content-Type': 'application/json', ...(token ? {authorization: 'Bearer ' + token} : {})},
  body: JSON.stringify(body),
}));
const json = async (response) => ({status: response.status, body: await response.json()});
const count = async (sql) => Number((await db.prepare(sql).first()).n);
const report = (phase, time, overrides = {}) => ({
  registration: 'SYN-A',
  flightNumber: 'PN100',
  from: 'AAA',
  to: 'BBB',
  sectorKey: 'SYN-A|PN100|AAA|BBB|2026-11-05',
  [phase]: time,
  ...overrides,
});
const four = (sectorKey, day, extra = {}) => ({
  registration: 'SYN-A',
  flightNumber: 'PN' + String(day).padStart(2, '0'),
  from: 'AAA',
  to: 'BBB',
  sectorKey,
  out: `2026-11-${String(day).padStart(2, '0')}T08:00:00.000Z`,
  off: `2026-11-${String(day).padStart(2, '0')}T08:10:00.000Z`,
  on: `2026-11-${String(day).padStart(2, '0')}T09:40:00.000Z`,
  in: `2026-11-${String(day).padStart(2, '0')}T09:55:00.000Z`,
  ...extra,
});
const flights = () => count('SELECT count(*) AS n FROM flights');
const plane = async () => JSON.parse((await db.prepare("SELECT data FROM records WHERE id=? AND kind='aircraft'").bind(f.planeId).first()).data);
const partial = async (sectorKey) => (await db.prepare("SELECT * FROM extension_items WHERE kind='oooi_partial' AND json_extract(data,'$.sectorKey')=?").bind(sectorKey).first());

try {
  let checks = 0;
  const created = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'PARTIAL OOOI'});

  // 1. OUT alone is accepted and recorded, but it is not a flight: nothing posts.
  const out = await json(await send(created.token, {messages: [report('out', '2026-11-05T08:00:00.000Z', {confirmOpening: true, openingAsOf: '2026-11-01T00:00:00.000Z'})]}));
  eq(out.status, 200);
  eq(out.body.recorded, 1);
  eq(out.body.applied, 0);
  eq(out.body.messages[0].state, 'recorded');
  eq(out.body.messages[0].missing, ['off', 'on', 'in']);
  eq(await flights(), 0);
  checks += 6;

  // 2. The settings screen lists the open sector with the phases still missing.
  const board = await call('admin', 'ingestTokenList');
  eq(board.status.partials.length, 1);
  eq(board.status.partials[0].sectorKey, 'SYN-A|PN100|AAA|BBB|2026-11-05');
  eq(board.status.partials[0].missing, ['off', 'on', 'in']);
  eq(board.status.partials[0].out, '2026-11-05T08:00:00.000Z');
  eq(board.status.summary.received, 0);
  checks += 5;

  // 3. Replaying the identical OUT is idempotent, not a conflict.
  const replay = await json(await send(created.token, {messages: [report('out', '2026-11-05T08:00:00.000Z')]}));
  eq(replay.body.recorded, 1);
  eq(replay.body.conflict, 0);
  eq((await partial('SYN-A|PN100|AAA|BBB|2026-11-05')).state, 'open');
  checks += 3;

  // 4. OFF and ON accumulate; ON still does not post a flight.
  eq((await json(await send(created.token, {messages: [report('off', '2026-11-05T08:10:00.000Z')]}))).body.recorded, 1);
  const on = await json(await send(created.token, {messages: [report('on', '2026-11-05T09:40:00.000Z')]}));
  eq(on.body.recorded, 1);
  eq(on.body.messages[0].missing, ['in']);
  eq(await flights(), 0);
  checks += 4;

  // 5. The fourth phase completes the sector and posts one flight, with OUT as departure
  //    and OFF→ON as the airframe duration.
  const done = await json(await send(created.token, {messages: [report('in', '2026-11-05T09:55:00.000Z')]}));
  eq(done.body.applied, 1);
  eq(done.body.recorded, 0);
  eq(done.body.messages[0].state, 'applied');
  eq(done.body.messages[0].airborneMinutes, 90);
  eq(await flights(), 1);
  const flight = JSON.parse((await db.prepare("SELECT data FROM flights WHERE reference='SYN-A-PN100-2026-11-05T08:00:00.000Z'").first()).data);
  eq(flight.departure, '2026-11-05T08:00:00.000Z');
  eq(flight.durationMinutes, 90);
  const opened = await plane();
  eq(opened.hours, 1001.5);
  eq(opened.cycles, 501);
  eq((await partial('SYN-A|PN100|AAA|BBB|2026-11-05')).state, 'closed');
  checks += 10;

  // 6. A repeated IN after posting is a duplicate, never a second flight.
  const repeat = await json(await send(created.token, {messages: [report('in', '2026-11-05T09:55:00.000Z')]}));
  eq(repeat.body.duplicate, 1);
  eq(await flights(), 1);
  checks += 2;

  // 7. A full message for a sector that has an open OUT reconciles with it instead of
  //    posting twice, and the partial row closes once the flight is applied.
  const key2 = 'SYN-A|PN06|AAA|BBB|2026-11-06';
  eq((await json(await send(created.token, {messages: [four(key2, 6, {out: '2026-11-06T08:00:00.000Z', off: undefined, on: undefined, in: undefined})]}))).body.recorded, 1);
  const full = await json(await send(created.token, {messages: [four(key2, 6)]}));
  eq(full.body.applied, 1);
  eq(await flights(), 2);
  eq((await partial(key2)).state, 'closed');
  eq((await plane()).cycles, 502);
  checks += 5;

  // 8. A phase replayed with a different time is a conflict the operator must resolve,
  //    and it leaves the stored sector untouched.
  const key3 = 'SYN-A|PN07|AAA|BBB|2026-11-07';
  await json(await send(created.token, {messages: [four(key3, 7, {off: undefined, on: undefined, in: undefined})]}));
  const changed = await json(await send(created.token, {messages: [four(key3, 7, {out: '2026-11-07T08:05:00.000Z', off: undefined, on: undefined, in: undefined})]}));
  eq(changed.body.conflict, 1);
  eq(changed.body.messages[0].error.includes('OUT'), true);
  const stored = JSON.parse((await partial(key3)).data);
  eq(stored.times.out, '2026-11-07T08:00:00.000Z');
  eq(await flights(), 2);
  checks += 4;

  // 9. The sample validator accepts a partial report and names the missing phases, still
  //    without writing anything.
  const flightsBefore = await flights();
  const valid = await call('admin', 'ingestTokenWrite', {action: 'validate', sample: {messages: [report('out', '2026-11-20T08:00:00.000Z')]}});
  eq(valid.ok, true);
  eq(valid.writes, 0);
  eq(valid.messages[0].state, 'partial');
  eq(valid.messages[0].missing, ['off', 'on', 'in']);
  eq(valid.fleet[0].registration, 'SYN-A');
  eq(await flights(), flightsBefore);
  checks += 6;

  // 10. Ordering still applies to the phases a single report carries, and a report with
  //     no times at all is rejected before anything is journaled.
  const order = await call('admin', 'ingestTokenWrite', {action: 'validate', sample: {messages: [{...report('out', '2026-11-20T09:00:00.000Z'), on: '2026-11-20T08:30:00.000Z'}]}});
  eq(order.ok, false);
  eq(order.error.includes('ترتيب أوقات OOOI'), true);
  eq((await json(await send(created.token, {messages: [{registration: 'SYN-A', flightNumber: 'PN9', from: 'AAA', to: 'BBB', sectorKey: 'NONE'}]}))).status, 400);
  eq(await flights(), flightsBefore);
  checks += 4;

  console.log(`${checks} partial OOOI checks passed: phase accumulation, idempotent replay, single posting on completion, full-message reconciliation, conflict preservation, open-sector visibility and validator support.`);
} finally {
  await f.cleanup();
}
