import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

const f = await fixture();
const { api, db, call, eq } = f;
async function send(token, body, opts = {}) {
  const raw = opts.raw ?? JSON.stringify(body);
  const headers = { 'Content-Type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) };
  if (token && body && body.format === 'acars.v1' && opts.sign !== false) {
    const timestamp = String(opts.timestamp ?? Math.floor(Date.now() / 1000));
    headers['x-aeroplan-timestamp'] = timestamp;
    headers['x-aeroplan-signature'] = opts.signature ?? await api.signIngestBody(token, timestamp, raw);
  }
  return api.oooi(new Request('https://test.local/api/ingest/oooi', { method: 'POST', headers, body: raw }));
}
const json = async (r) => ({ status: r.status, body: await r.json() });
const flights = async () => Number((await db.prepare('SELECT count(*) AS n FROM flights').first()).n);
const plane = async () => JSON.parse((await db.prepare("SELECT data FROM records WHERE kind='aircraft'").first()).data);
const telegram = (out, off, on, inn, extra = {}) => `QU AMMCZXS\n.AMM1XBA 051200\nAGM\nAN SYN-A\n-  /FLT ${extra.flight || 'SV900'}/DEP AAA/ARR BBB\n-  /OUT ${out}/OFF ${off}/ON ${on}/IN ${inn}`;

try {
  let checks = 0;
  const created = await call('admin', 'ingestTokenWrite', { action: 'create', label: 'ACARS GATEWAY E2E' });

  // 1. no token is refused before parsing
  eq((await json(await send(undefined, { format: 'acars.v1', provider: 'SITA', messages: [telegram('1015', '1025', '1205', '1215')] }))).status, 401);

  // 2. a raw ARINC 620 / SITA telegram enters through the token endpoint and is journaled
  const first = await json(await send(created.token, {
    format: 'acars.v1',
    provider: 'SITA',
    date: '2026-11-05',
    confirmOpening: true,
    openingAsOf: '2026-11-01T00:00:00.000Z',
    messages: [telegram('1015', '1025', '1205', '1215')],
  }));
  eq(first.status, 200);
  eq(first.body.applied, 1);
  eq(first.body.messages[0].state, 'applied');
  eq(first.body.messages[0].airborneMinutes, 100);
  eq(typeof first.body.messages[0].flightId, 'string');
  eq(await flights(), 1);
  let p = await plane();
  eq(p.cycles, 501);
  eq(Math.abs(p.hours - 1001.666667) < 0.000001, true);
  const flown = await db.prepare('SELECT data FROM flights LIMIT 1').first();
  eq(JSON.parse(flown.data).durationMinutes, 100);
  eq(JSON.parse(flown.data).integrationProof.source, 'oooi');
  checks += 8;

  // 3. the provider message identity makes a resend idempotent
  const repeat = await json(await send(created.token, {
    format: 'acars.v1', provider: 'SITA', date: '2026-11-05',
    confirmOpening: true, openingAsOf: '2026-11-01T00:00:00.000Z',
    messages: [telegram('1015', '1025', '1205', '1215')],
  }));
  eq(repeat.body.duplicate, 1);
  eq(repeat.body.applied, 0);
  eq(await flights(), 1);
  checks += 3;

  // 4. structured provider JSON messages are accepted with their own message id
  const second = await json(await send(created.token, {
    format: 'acars.v1',
    provider: 'ARINC',
    messages: [{
      messageId: 'ARINC-77', registration: 'SYN-A', flightNumber: 'SV901', from: 'BBB', to: 'CCC',
      out: '2026-11-06T08:00:00.000Z', off: '2026-11-06T08:10:00.000Z', on: '2026-11-06T08:50:00.000Z', in: '2026-11-06T09:00:00.000Z',
    }],
  }));
  eq(second.status, 200);
  eq(second.body.applied, 1);
  const secondRef = await db.prepare("SELECT reference FROM flights WHERE reference='ARINC-77'").first();
  eq(secondRef !== null, true);
  eq(await flights(), 2);
  checks += 3;

  // 5. a telegram crossing UTC midnight rolls OFF/ON/IN to the next day
  const midnight = await json(await send(created.token, {
    format: 'acars.v1', provider: 'SITA', date: '2026-11-07',
    messages: [telegram('2330', '2340', '0025', '0035', { flight: 'SV902' })],
  }));
  eq(midnight.status, 200);
  eq(midnight.body.applied, 1);
  eq(midnight.body.messages[0].airborneMinutes, 45);
  const rolled = await db.prepare("SELECT data FROM flights WHERE json_extract(data,'$.departure')='2026-11-07T23:30:00.000Z'").first();
  eq(JSON.parse(rolled.data).departure, '2026-11-07T23:30:00.000Z');
  eq(JSON.parse(rolled.data).durationMinutes, 45);
  eq(await flights(), 3);
  checks += 5;

  // 6. a partial ACARS report is refused with the reason and writes nothing
  const partialTelegram = `QU AMMCZXS\n.AMM1XBA 081200\nAGM\nAN SYN-A\n-  /FLT SV903/DEP AAA/ARR BBB\n-  /POS OFF/TIME 1220`;
  const partial = await json(await send(created.token, { format: 'acars.v1', provider: 'SITA', date: '2026-11-08', messages: [partialTelegram] }));
  eq(partial.status, 400);
  eq(partial.body.error.includes('جزئية'), true);
  eq(await flights(), 3);
  checks += 3;

  // 7. envelope contract is enforced
  eq((await json(await send(created.token, { format: 'acars.v0', provider: 'SITA', messages: [telegram('1015', '1025', '1205', '1215')] }))).status, 400);
  eq((await json(await send(created.token, { format: 'acars.v1', messages: [telegram('1015', '1025', '1205', '1215')] }))).status, 400);
  eq((await json(await send(created.token, { format: 'acars.v1', provider: 'ARINC', date: '08/11/2026', messages: [telegram('1015', '1025', '1205', '1215')] }))).status, 400);
  eq((await json(await send(created.token, { format: 'acars.v1', provider: 'ARINC', messages: [{ registration: 'SYN-A' }] }))).status, 400);

  // 8. the external ACARS source must sign the exact body with its ingest token
  const acarsBody = { format: 'acars.v1', provider: 'SITA', date: '2026-11-08', messages: [telegram('1015', '1025', '1205', '1215', { flight: 'SV904' })] };
  const unsigned = await json(await send(created.token, acarsBody, { sign: false }));
  eq(unsigned.status, 401);
  eq(unsigned.body.error.includes('التوقيع') || unsigned.body.error.includes('X-AeroPlan'), true);
  const forgedSignature = await api.signIngestBody('aero_' + 'x'.repeat(43), Math.floor(Date.now() / 1000), JSON.stringify(acarsBody));
  const wrong = await json(await send(created.token, acarsBody, { signature: forgedSignature }));
  eq(wrong.status, 401);
  const stale = await json(await send(created.token, acarsBody, { timestamp: Math.floor(Date.now() / 1000) - 1000 }));
  eq(stale.status, 401);
  const tampered = await json(await send(created.token, acarsBody, { signature: await api.signIngestBody(created.token, Math.floor(Date.now() / 1000), JSON.stringify({ ...acarsBody, provider: 'ARINC' })) }));
  eq(tampered.status, 401);
  eq(await flights(), 3);
  checks += 5;

  console.log(`${checks} ACARS connection checks passed: token endpoint, raw ARINC 620 telegram, provider JSON, idempotent resend, midnight rollover and refused partial/envelope cases.`);
} finally {
  await f.cleanup();
}
