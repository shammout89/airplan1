import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';
import { parseAcarsMessage, ingestAcarsMessage, parseRawArincAcars, parseJsonAcars } from '../lib/acars.ts';

const f = await fixture({ initialPlane: true });
const { db, scope, planeId, eq } = f;

try {
  let checks = 0;
  const now = new Date().toISOString();

  // 1. Verify initial plane counters
  const planeRow = await db.prepare("SELECT data FROM records WHERE id=?").bind(planeId).first();
  const initialPlane = JSON.parse(planeRow.data);
  assert.equal(initialPlane.name, 'SYN-A');
  assert.equal(initialPlane.hours, 1000);
  assert.equal(initialPlane.cycles, 500);
  checks++;

  const actor = {
    scope,
    userId: 'planner',
    email: 'planner@example.test',
    role: 'planner',
    permissions: ['log_usage', 'read', 'edit_task'],
  };

  // 2. Ingest raw ARINC 620 telegram for SYN-A
  const telegram = `
QU AMMCZXS
.AMM1XBA 251200
AGM
AN SYN-A
-  /FLT RJ101/DEP AMM/ARR DXB
-  /OUT 1200/OFF 1215/ON 1415/IN 1430
-  /FOB 12400
  `;

  const parsedArinc = parseRawArincAcars(telegram, '2026-11-20T12:00:00.000Z');
  assert.equal(parsedArinc.registration, 'SYN-A');
  assert.equal(parsedArinc.flightNumber, 'RJ101');
  assert.equal(parsedArinc.durationMinutes, 120); // 14:15 - 12:15 = 2 hours = 120 mins
  assert.equal(parsedArinc.blockMinutes, 150);    // 14:30 - 12:00 = 2.5 hours = 150 mins
  checks++;

  const result1 = await ingestAcarsMessage(db, actor, parsedArinc, { autoPost: true, postFlightFn: f.api.postActualFlight });
  assert.equal(result1.ok, true);
  assert.equal(result1.status, 'posted');
  assert.ok(result1.flightId);
  checks++;

  // 3. Verify aircraft counters updated automatically in database (100% automated)
  const afterRow1 = await db.prepare("SELECT data FROM records WHERE id=?").bind(planeId).first();
  const planeAfter1 = JSON.parse(afterRow1.data);
  // 1000 + 120/60 = 1002 FH, 500 + 1 = 501 FC
  assert.equal(planeAfter1.hours, 1002);
  assert.equal(planeAfter1.cycles, 501);
  assert.equal(planeAfter1.usageMinutes, 120);
  assert.equal(planeAfter1.usageCycles, 1);
  checks++;

  // 4. Verify flight was recorded in flights table with ACARS integration proof
  const flightRow = await db.prepare("SELECT * FROM flights WHERE id=?").bind(result1.flightId).first();
  assert.ok(flightRow);
  const flightData = JSON.parse(flightRow.data);
  assert.equal(flightData.flightNumber, 'RJ101');
  assert.equal(flightData.durationMinutes, 120);
  assert.equal(flightData.cycles, 1);
  assert.equal(flightData.integrationProof?.source, 'ACARS_TELEMETRY');
  checks++;

  // 5. Verify ACARS telemetry stream record in extension_items
  const streamRow = await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='acars_stream'").bind(scope).first();
  assert.ok(streamRow);
  assert.equal(streamRow.state, 'applied');
  const streamData = JSON.parse(streamRow.data);
  assert.equal(streamData.flightNumber, 'RJ101');
  assert.equal(streamData.status, 'posted');
  checks++;

  // 6. Test duplicate ACARS telegram rejection (does not double-count hours or cycles)
  const resultDuplicate = await ingestAcarsMessage(db, actor, parsedArinc, { autoPost: true, postFlightFn: f.api.postActualFlight });
  assert.equal(resultDuplicate.ok, true);
  assert.equal(resultDuplicate.status, 'duplicate');
  assert.equal(resultDuplicate.flightId, result1.flightId);

  const afterRowDuplicate = await db.prepare("SELECT data FROM records WHERE id=?").bind(planeId).first();
  const planeAfterDup = JSON.parse(afterRowDuplicate.data);
  assert.equal(planeAfterDup.hours, 1002); // Still 1002, not double counted!
  assert.equal(planeAfterDup.cycles, 501);
  checks++;

  // 7. Test JSON Telemetry ingestion (FlightAware / ADS-B feed)
  const jsonTelemetry = {
    messageId: 'MSG-ADS-B-9981',
    registration: 'SYN-A',
    flightNumber: 'RJ102',
    from: 'DXB',
    to: 'AMM',
    outTime: '2026-11-21T08:00:00.000Z',
    offTime: '2026-11-21T08:20:00.000Z',
    onTime: '2026-11-21T10:50:00.000Z',
    inTime: '2026-11-21T11:05:00.000Z',
    fuelOnBoardKg: 9500,
  };

  const parsedJson = parseJsonAcars(jsonTelemetry);
  assert.equal(parsedJson.durationMinutes, 150); // 10:50 - 08:20 = 2h30m = 150 mins
  assert.equal(parsedJson.blockMinutes, 185);

  const result2 = await ingestAcarsMessage(db, actor, parsedJson, { autoPost: true, postFlightFn: f.api.postActualFlight });
  assert.equal(result2.ok, true);
  assert.equal(result2.status, 'posted');
  checks++;

  // Verify counters incremented again: 1002 + 150/60 = 1004.5 FH, 501 + 1 = 502 FC
  const afterRow2 = await db.prepare("SELECT data FROM records WHERE id=?").bind(planeId).first();
  const planeAfter2 = JSON.parse(afterRow2.data);
  assert.equal(planeAfter2.hours, 1004.5);
  assert.equal(planeAfter2.cycles, 502);
  checks++;

  // 8. Test rejection of ACARS for unknown aircraft registration
  const unknownAcars = parseAcarsMessage(`AN UNKNOWN-REG /FLT XX99 /DEP CAI /ARR AMM /OUT 0900 /OFF 0915 /ON 1015 /IN 1030`, '2026-11-22T09:00:00.000Z');
  const resultUnknown = await ingestAcarsMessage(db, actor, unknownAcars, { autoPost: true });
  assert.equal(resultUnknown.ok, false);
  assert.equal(resultUnknown.status, 'rejected');
  assert.ok(resultUnknown.details.includes('UNKNOWN-REG'));
  checks++;

  // 9. Test API endpoint GET /api/acars
  const apiView = await f.call('planner', 'acarsView', undefined, 200);
  assert.equal(apiView.ok, true);
  assert.ok(apiView.stats.totalMessages >= 2);
  assert.ok(apiView.stats.postedCount >= 2);
  assert.equal(apiView.stats.automationMode, '100%_AUTOMATIC_LIVE_OOOI');
  checks++;

  // 10. Test API endpoint POST /api/acars with simulation action
  const simResp = await f.call('planner', 'acars', {
    action: 'simulate',
    registration: 'SYN-A',
    flightNumber: 'RJ999',
    from: 'AMM',
    to: 'AQJ',
    durationMinutes: 60,
    departureIso: '2026-11-22T10:00:00.000Z',
    autoIngest: true,
  }, 200);
  assert.equal(simResp.ok, true);
  assert.equal(simResp.result.status, 'posted');
  checks++;

  // Verify counters incremented again after simulation: 1004.5 + 60/60 = 1005.5 FH, 502 + 1 = 503 FC
  const afterRow3 = await db.prepare("SELECT data FROM records WHERE id=?").bind(planeId).first();
  const planeAfter3 = JSON.parse(afterRow3.data);
  assert.equal(planeAfter3.hours, 1005.5);
  assert.equal(planeAfter3.cycles, 503);
  checks++;

  // 11. Test permissions: viewer role is denied POST /api/acars (403)
  await f.call('viewer', 'acars', {
    action: 'simulate',
    registration: 'SYN-A',
    flightNumber: 'DENIED',
    from: 'AMM',
    to: 'DXB',
  }, 403);
  checks++;

  // 12. Test API rejection for unknown registration (400)
  await f.call('planner', 'acars', {
    message: `AN NONEXISTENT /FLT XX01 /DEP AMM /ARR DXB /OUT 1000 /OFF 1015 /ON 1115 /IN 1130`,
  }, 400);
  checks++;

  console.log(`${checks} ACARS live flight & counter automation checks passed: ARINC 620 telegram parsing, JSON telemetry ingestion, automatic ledger posting, counter increment verification, independent duplicate prevention, unknown registration rejection, HTTP API simulation, live stream querying, and role permission enforcement.`);
} finally {
  await f.cleanup();
}
