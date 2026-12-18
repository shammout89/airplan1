import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f = await fixture();
const {api, db, call, eq} = f;
const COLUMNS = ['registration', 'flightNumber', 'from', 'to', 'out', 'off', 'on', 'in', 'cycles', 'externalId', 'reference', 'tah', 'tac', 'confirmOpening', 'openingAsOf'];
const csvRow = (over = {}) => {
  const base = {
    registration: 'SYN-A', flightNumber: 'CSV100', from: 'AAA', to: 'BBB',
    out: '2026-11-05T01:00:00.000Z', off: '2026-11-05T01:10:00.000Z', on: '2026-11-05T02:40:00.000Z', in: '2026-11-05T02:55:00.000Z',
    cycles: '1', externalId: 'CSV-FLIGHT-100', reference: 'CSV-REF-100', tah: '1001.5', tac: '501',
    confirmOpening: 'true', openingAsOf: '2026-11-01T00:00:00.000Z', ...over,
  };
  return COLUMNS.map((column) => String(base[column] ?? '')).join(',');
};
const csv = (...rows) => [COLUMNS.join(','), ...rows].join('\r\n');
const sendCsv = async (token, body) => {
  const headers = {'Content-Type': 'text/csv', ...(token ? {authorization: 'Bearer ' + token} : {})};
  const response = await api.oooi(new Request('https://test.local/api/ingest/oooi', {method: 'POST', headers, body}));
  return {status: response.status, body: await response.json()};
};
const flights = async () => Number((await db.prepare('SELECT count(*) AS n FROM flights').first()).n);
const plane = async () => JSON.parse((await db.prepare("SELECT data FROM records WHERE kind='aircraft'").first()).data);

try {
  let checks = 0;
  const created = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'OOOI CSV SYNC'});

  // 1. A complete CSV sector imports through the ingest token, updates counters and records its source.
  const first = await sendCsv(created.token, csv(csvRow()));
  eq(first.status, 200);
  eq(first.body.applied, 1);
  eq(first.body.duplicate, 0);
  eq(first.body.failed, 0);
  eq(first.body.messages[0].state, 'applied');
  eq(await flights(), 1);
  let p = await plane();
  eq(p.cycles, 501);
  eq(p.hours, 1001.5);
  const flown = JSON.parse((await db.prepare('SELECT data FROM flights LIMIT 1').first()).data);
  eq(flown.reference, 'CSV-REF-100');
  eq(flown.source, 'ACARS');
  eq(flown.evidenceRef, 'CSV-FLIGHT-100');
  eq(flown.approvalStatus, 'auto');
  eq(flown.tah, 1001.5);
  eq(flown.tac, 501);
  eq(flown.integrationProof.source, 'oooi');
  checks += 13;

  // 2. Re-sending the same file is idempotent: duplicate, no second flight, no counter drift.
  const repeat = await sendCsv(created.token, csv(csvRow()));
  eq(repeat.status, 200);
  eq(repeat.body.applied, 0);
  eq(repeat.body.duplicate, 1);
  eq(await flights(), 1);
  p = await plane();
  eq(p.hours, 1001.5);
  eq(p.cycles, 501);
  checks += 5;

  // 3. A row missing one OOOI time is rejected whole with its row number; nothing is written.
  const incomplete = await sendCsv(created.token, csv(csvRow({flightNumber: 'CSV101', externalId: 'CSV-FLIGHT-101', reference: 'CSV-REF-101', in: ''})));
  eq(incomplete.status, 400);
  eq(incomplete.body.error.includes('ناقص'), true);
  eq(incomplete.body.error.includes('in'), true);
  eq(await flights(), 1);
  checks += 3;

  // 4. A header missing a required column is rejected before staging.
  const badHeader = 'registration,flightNumber,from,to,out,off,in\n' + 'SYN-A,CSV102,AAA,BBB,2026-11-06T01:00:00.000Z,2026-11-06T01:10:00.000Z,2026-11-06T02:20:00.000Z';
  const missingColumn = await sendCsv(created.token, badHeader);
  eq(missingColumn.status, 400);
  eq(missingColumn.body.error.includes('ناقصة'), true);
  eq(await flights(), 1);
  checks += 2;

  // 5. Duplicate rows inside one file are rejected; nothing is written.
  const duplicateRows = await sendCsv(created.token, csv(
    csvRow({flightNumber: 'CSV103', externalId: 'CSV-FLIGHT-103', reference: 'CSV-REF-103', out: '2026-11-07T01:00:00.000Z', off: '2026-11-07T01:10:00.000Z', on: '2026-11-07T02:40:00.000Z', in: '2026-11-07T02:55:00.000Z', tah: '', tac: ''}),
    csvRow({flightNumber: 'CSV103', externalId: 'CSV-FLIGHT-103', reference: 'CSV-REF-103', out: '2026-11-07T01:00:00.000Z', off: '2026-11-07T01:10:00.000Z', on: '2026-11-07T02:40:00.000Z', in: '2026-11-07T02:55:00.000Z', tah: '', tac: ''}),
  ));
  eq(duplicateRows.status, 400);
  eq(duplicateRows.body.error.includes('مكرر'), true);
  eq(await flights(), 1);
  checks += 2;

  // 6. Reported TAH/TAC mismatch fails the row and leaves counters untouched.
  const wrongTotals = await sendCsv(created.token, csv(csvRow({
    flightNumber: 'CSV104', externalId: 'CSV-FLIGHT-104', reference: 'CSV-REF-104',
    out: '2026-11-08T01:00:00.000Z', off: '2026-11-08T01:10:00.000Z', on: '2026-11-08T02:10:00.000Z', in: '2026-11-08T02:20:00.000Z',
    tah: '1200', tac: '502',
  })));
  eq(wrongTotals.status, 200);
  eq(wrongTotals.body.failed, 1);
  eq(wrongTotals.body.applied, 0);
  eq(wrongTotals.body.messages[0].state, 'failed');
  eq(wrongTotals.body.messages[0].error.includes('TAH'), true);
  eq(await flights(), 1);
  p = await plane();
  eq(p.hours, 1001.5);
  eq(p.cycles, 501);
  checks += 7;

  // 7. A later complete row with matching TAH/TAC posts normally.
  const corrected = await sendCsv(created.token, csv(csvRow({
    flightNumber: 'CSV105', externalId: 'CSV-FLIGHT-105', reference: 'CSV-REF-105',
    out: '2026-11-09T01:00:00.000Z', off: '2026-11-09T01:10:00.000Z', on: '2026-11-09T02:10:00.000Z', in: '2026-11-09T02:20:00.000Z',
    tah: '1002.5', tac: '502',
  })));
  eq(corrected.status, 200);
  eq(corrected.body.applied, 1);
  eq(await flights(), 2);
  p = await plane();
  eq(p.hours, 1002.5);
  eq(p.cycles, 502);
  const secondFlight = JSON.parse((await db.prepare("SELECT data FROM flights WHERE json_extract(data,'$.reference')='CSV-REF-105'").first()).data);
  eq(secondFlight.source, 'ACARS');
  eq(secondFlight.evidenceRef, 'CSV-FLIGHT-105');
  checks += 7;

  console.log(`${checks} OOOI CSV file import checks passed: token-authenticated complete CSV sector updates counters, source/evidenceRef recorded, resend is duplicate, incomplete/missing-column/duplicate files rejected, TAH/TAC mismatch fails without counter drift.`);
} finally {
  await f.cleanup();
}
