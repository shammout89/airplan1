import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRawArincAcars, parseJsonAcars, parseAcarsMessage } from './acars';

test('parseRawArincAcars: correctly parses standard SITA/ARINC OOOI telegram', () => {
  const telegram = `
QU AMMCZXS
.AMM1XBA 251200
AGM
AN JY-AYC
-  /FLT RJ101/DEP OJAM/ARR OMDB
-  /OUT 1205/OFF 1220/ON 1445/IN 1500
-  /FOB 12400
  `;

  const parsed = parseRawArincAcars(telegram, '2026-11-25T12:00:00.000Z');
  assert.equal(parsed.registration, 'JY-AYC');
  assert.equal(parsed.flightNumber, 'RJ101');
  assert.equal(parsed.from, 'OJAM');
  assert.equal(parsed.to, 'OMDB');
  assert.equal(parsed.oooi.out, '2026-11-25T12:05:00.000Z');
  assert.equal(parsed.oooi.off, '2026-11-25T12:20:00.000Z');
  assert.equal(parsed.oooi.on, '2026-11-25T14:45:00.000Z');
  assert.equal(parsed.oooi.in, '2026-11-25T15:00:00.000Z');
  // 14:45 - 12:20 = 2 hours 25 minutes = 145 minutes
  assert.equal(parsed.durationMinutes, 145);
  // 15:00 - 12:05 = 2 hours 55 minutes = 175 minutes
  assert.equal(parsed.blockMinutes, 175);
  assert.equal(parsed.fuelOnBoardKg, 12400);
  assert.equal(parsed.type, 'OOOI_FULL');
  assert.equal(parsed.cycles, 1);
});

test('parseRawArincAcars: handles midnight UTC crossing correctly', () => {
  const telegram = `
AGM
AN JY-AYC
- /FLT RJ261/DEP AMM/ARR JFK
- /OUT 2230/OFF 2250/ON 0820/IN 0835
  `;

  const parsed = parseRawArincAcars(telegram, '2026-11-25T22:30:00.000Z');
  assert.equal(parsed.registration, 'JY-AYC');
  assert.equal(parsed.flightNumber, 'RJ261');
  // 22:50 to 08:20 next day = 1h10m (before midnight) + 8h20m = 9h30m = 570 minutes
  assert.equal(parsed.durationMinutes, 570);
  // 22:30 to 08:35 next day = 1h30m + 8h35m = 10h05m = 605 minutes
  assert.equal(parsed.blockMinutes, 605);
  assert.equal(parsed.type, 'OOOI_FULL');
});

test('parseRawArincAcars: handles single takeoff event (partial)', () => {
  const telegram = `
AN JY-AYC
- /POS OFF/FLT RJ101/DEP AMM/ARR DXB/TIME 1220
  `;

  const parsed = parseRawArincAcars(telegram, '2026-11-25T12:00:00.000Z');
  assert.equal(parsed.registration, 'JY-AYC');
  assert.equal(parsed.oooi.off, '2026-11-25T12:20:00.000Z');
  assert.equal(parsed.type, 'TAKEOFF_REPORT');
  assert.equal(parsed.durationMinutes, undefined);
});

test('parseJsonAcars: parses FlightAware / webhook telemetry payload', () => {
  const payload = {
    messageId: 'MSG-FA-99182',
    tailNumber: 'JY-AYC',
    flight: 'RJ303',
    origin: 'AMM',
    destination: 'CAI',
    outTime: '2026-11-25T07:10:00.000Z',
    offTime: '2026-11-25T07:25:00.000Z',
    onTime: '2026-11-25T08:45:00.000Z',
    inTime: '2026-11-25T08:55:00.000Z',
    fuelOnBoardKg: 7800,
  };

  const parsed = parseJsonAcars(payload);
  assert.equal(parsed.registration, 'JY-AYC');
  assert.equal(parsed.flightNumber, 'RJ303');
  assert.equal(parsed.from, 'AMM');
  assert.equal(parsed.to, 'CAI');
  // 08:45 - 07:25 = 1 hour 20 minutes = 80 minutes
  assert.equal(parsed.durationMinutes, 80);
  // 08:55 - 07:10 = 1 hour 45 minutes = 105 minutes
  assert.equal(parsed.blockMinutes, 105);
  assert.equal(parsed.fuelOnBoardKg, 7800);
  assert.equal(parsed.type, 'OOOI_FULL');
});

test('parseAcarsMessage: universal parser recognizes both raw text and JSON string', () => {
  const rawText = `AN JY-ABC /FLT BA101 /DEP LHR /ARR DXB /OUT 1000 /OFF 1015 /ON 1700 /IN 1715`;
  const parsed1 = parseAcarsMessage(rawText, '2026-11-25T10:00:00.000Z');
  assert.equal(parsed1.registration, 'JY-ABC');
  assert.equal(parsed1.format, 'arinc620');
  assert.equal(parsed1.durationMinutes, 405);

  const jsonStr = JSON.stringify({
    registration: 'JY-DEF',
    flightNumber: 'QR404',
    from: 'DOH',
    to: 'AMM',
    offTime: '2026-11-25T14:00:00.000Z',
    onTime: '2026-11-25T16:30:00.000Z',
  });
  const parsed2 = parseAcarsMessage(jsonStr);
  assert.equal(parsed2.registration, 'JY-DEF');
  assert.equal(parsed2.format, 'json');
  assert.equal(parsed2.durationMinutes, 150);
});

test('parseAcarsMessage: rejects malformed or missing data gracefully', () => {
  assert.throws(() => parseAcarsMessage(''), /فارغة/);
  assert.throws(() => parseAcarsMessage('FLT RJ101 DEP AMM ARR DXB'), /تسجيل/);
  assert.throws(() => parseAcarsMessage('AN JY-ABC DEP AMM ARR DXB'), /رقم الرحلة/);
  assert.throws(() => parseAcarsMessage({ registration: 'JY-ABC' }), /flightNumber/);
});
