import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

// 0.65.0 — source systems spell registrations and stations their own way. The alias map
// translates those values before the contract validates the message, so the aircraft
// lookup, the sector key and the posted flight use the airline's canonical values.
const f = await fixture();
const { api, db, call, eq } = f;
const send = async (token, body) => api.oooi(new Request('https://test.local/api/ingest/oooi', {
  method: 'POST',
  headers: {'Content-Type': 'application/json', ...(token ? {authorization: 'Bearer ' + token} : {})},
  body: JSON.stringify(body),
}));
const json = async (response) => ({status: response.status, body: await response.json()});
const count = async (sql) => Number((await db.prepare(sql).first()).n);
const flights = () => count('SELECT count(*) AS n FROM flights');
const source = (extra = {}) => ({
  registration: 'PTR - JO',
  flightNumber: 'RJ1',
  from: 'XXX',
  to: 'BBB',
  out: '2026-11-05T08:00:00.000Z',
  off: '2026-11-05T08:10:00.000Z',
  on: '2026-11-05T09:40:00.000Z',
  in: '2026-11-05T09:55:00.000Z',
  ...extra,
});

try {
  let checks = 0;
  const created = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'ALIAS GATEWAY'});

  // 1. Only an administrator may change the map, and a registration target must exist.
  await call('planner', 'ingestTokenWrite', {action: 'aliasCreate', kind: 'registration', from: 'PTR - JO', to: 'SYN-A'}, 403);
  await call('viewer', 'ingestTokenWrite', {action: 'aliasCreate', kind: 'registration', from: 'PTR - JO', to: 'SYN-A'}, 403);
  const unknown = await call('admin', 'ingestTokenWrite', {action: 'aliasCreate', kind: 'registration', from: 'PTR - JO', to: 'NO-SUCH'}, 400);
  eq(unknown.error.includes('غير موجود'), true);
  checks += 3;

  // 2. Registration and station aliases are created, listed and audited.
  const registration = await call('admin', 'ingestTokenWrite', {action: 'aliasCreate', kind: 'registration', from: 'PTR - JO', to: 'SYN-A', note: 'legacy tail'});
  eq(registration.ok, true);
  const station = await call('admin', 'ingestTokenWrite', {action: 'aliasCreate', kind: 'station', from: 'XXX', to: 'AAA'});
  eq(station.ok, true);
  const listed = await call('admin', 'ingestTokenList');
  eq(listed.aliases.length, 2);
  eq(listed.aliases.some((a) => a.kind === 'registration' && a.from === 'PTR - JO' && a.to === 'SYN-A'), true);
  eq(listed.aliases.some((a) => a.kind === 'station' && a.from === 'XXX' && a.to === 'AAA'), true);
  checks += 5;

  await call('admin', 'ingestTokenWrite', {action: 'aliasCreate', kind: 'registration', from: 'PTR - JO', to: 'SYN-A'}, 409);

  // 3. The validator applies the map before checking the aircraft and reports the hits.
  const valid = await call('admin', 'ingestTokenWrite', {action: 'validate', sample: {messages: [source({confirmOpening: true, openingAsOf: '2026-11-01T00:00:00.000Z'})]}});
  eq(valid.ok, true);
  eq(valid.mapped.length, 2);
  eq(valid.messages[0].registration, 'SYN-A');
  eq(valid.messages[0].from, 'AAA');
  eq(valid.fleet[0].registration, 'SYN-A');
  eq(valid.fleet[0].found, true);
  eq(valid.writes, 0);
  checks += 7;

  // 4. A split report in source spellings lands in the mapped sector with no flight yet.
  const out = await json(await send(created.token, {messages: [source({out: '2026-11-05T08:00:00.000Z', off: undefined, on: undefined, in: undefined, confirmOpening: true, openingAsOf: '2026-11-01T00:00:00.000Z'})]}));
  eq(out.body.recorded, 1);
  eq(out.body.mapped.length, 2);
  eq(await flights(), 0);
  const board = await call('admin', 'ingestTokenList');
  eq(board.status.partials.length, 1);
  eq(board.status.partials[0].registration, 'SYN-A');
  eq(board.status.partials[0].from, 'AAA');
  eq(board.status.partials[0].sectorKey, 'SYN-A|RJ1|AAA|BBB|2026-11-05');
  checks += 7;

  // 5. The completing phases are mapped too, and the posted flight carries the canonical
  //    registration and stations.
  const done = await json(await send(created.token, {messages: [source({out: undefined, confirmOpening: undefined, openingAsOf: undefined})]}));
  eq(done.body.applied, 1);
  eq(await flights(), 1);
  const flight = JSON.parse((await db.prepare("SELECT data FROM flights WHERE reference='SYN-A-RJ1-2026-11-05T08:00:00.000Z'").first()).data);
  eq(flight.from, 'AAA');
  eq(flight.to, 'BBB');
  const plane = JSON.parse((await db.prepare("SELECT data FROM records WHERE id=? AND kind='aircraft'").bind(f.planeId).first()).data);
  eq(plane.cycles, 501);
  checks += 5;

  // 6. An explicit sectorKey stays the gateway's identity; only the values are mapped.
  const explicit = await json(await send(created.token, {messages: [source({flightNumber: 'RJ8', sectorKey: 'GATEWAY-KEY-1', out: '2026-11-09T08:00:00.000Z', off: undefined, on: undefined, in: undefined})]}));
  eq(explicit.body.recorded, 1);
  const stored = await db.prepare("SELECT json_extract(data,'$.sectorKey') AS key FROM extension_items WHERE kind='oooi_partial'").all();
  eq(stored.results.some((r) => r.key === 'GATEWAY-KEY-1'), true);
  checks += 2;

  // 7. Removing the registration alias restores strict behaviour: the source tail number
  //    is no longer an aircraft, while the station alias remains in force.
  await call('admin', 'ingestTokenWrite', {action: 'aliasRemove', id: registration.id});
  const after = await call('admin', 'ingestTokenList');
  eq(after.aliases.length, 1);
  eq(after.aliases[0].kind, 'station');
  const missing = await json(await send(created.token, {messages: [source({flightNumber: 'RJ9', out: '2026-11-10T08:00:00.000Z', off: undefined, on: undefined, in: undefined})]}));
  eq(missing.status, 400);
  eq(await flights(), 1);
  const audit = async (pattern) => (await db.prepare('SELECT action FROM audit WHERE action LIKE ?').bind(pattern).all()).results.length;
  eq(await audit('%OOOI: PTR - JO → SYN-A'), 2);
  eq(await audit('%حذف خريطة استقبال OOOI%'), 1);
  checks += 6;

  console.log(`${checks} OOOI alias checks passed: admin-only map, target validation, duplicate refusal, validator mapping, canonical split posting with canonical sector key, explicit key preservation, removal and audit.`);
} finally {
  await f.cleanup();
}
