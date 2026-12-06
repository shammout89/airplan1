import {fixture} from './controlled-fixture.mjs';

// 0.69.0 — an actual OOOI sector is reconciled with the approved operating sector plan.
const f = await fixture();
const {api, db, call, eq, planeId, evidence} = f;
const send = (token, body) => api.oooi(new Request('https://test.local/api/ingest/oooi', {method: 'POST', headers: {'Content-Type': 'application/json', ...(token ? {authorization: 'Bearer ' + token} : {})}, body: JSON.stringify(body)}));
const json = async r => ({status: r.status, body: await r.json()});
const iso = (offsetDays, time = 'T08:00:00.000Z') => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10) + time;
const message = (externalId, out, extra = {}) => ({
  messages: [{externalId, registration: 'SYN-A', flightNumber: 'PLN100', from: 'AAA', to: 'BBB', out, off: new Date(Date.parse(out) + 10 * 60000).toISOString(), on: new Date(Date.parse(out) + 80 * 60000).toISOString(), in: new Date(Date.parse(out) + 92 * 60000).toISOString(), confirmOpening: true, openingAsOf: '2026-11-01T00:00:00.000Z', ...extra}],
});
const planRow = async id => ({...await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first(), data: JSON.parse((await db.prepare('SELECT data FROM extension_items WHERE id=?').bind(id).first()).data)});

function sectors(fromOffset) {
  return [
    {reference: 'PLAN-S1', flightNumber: 'PLN100', from: 'AAA', to: 'BBB', departure: iso(fromOffset), durationMinutes: 90, cycles: 1, notes: ''},
    {reference: 'PLAN-S2', flightNumber: 'PLN100', from: 'BBB', to: 'CCC', departure: iso(fromOffset + 1), durationMinutes: 90, cycles: 1, notes: ''},
    {reference: 'PLAN-S3', flightNumber: 'PLN100', from: 'CCC', to: 'DDD', departure: iso(fromOffset + 2), durationMinutes: 90, cycles: 1, notes: ''},
    {reference: 'PLAN-S4', flightNumber: 'PLN100', from: 'DDD', to: 'EEE', departure: iso(fromOffset + 3), durationMinutes: 90, cycles: 1, notes: ''},
  ];
}

async function savePlan(referenceName) {
  const plan = await call('planner', 'control', {action: 'save', kind: 'sector_plan', data: {
    aircraftId: planeId, name: 'SYN OPERATING PLAN', planType: 'operational', scenario: 'OPERATING',
    cycleMoment: 'departure', cycleReference: 'SYN CYCLE BASIS', reference: referenceName,
    sectors: sectors(+1), evidenceVersionIds: [evidence], notes: '',
  }});
  await f.approve('control', plan.id);
  return plan;
}

async function backdate(id, fromOffset) {
  const row = await planRow(id);
  row.data.sectors = sectors(fromOffset);
  await db.prepare('UPDATE extension_items SET data=? WHERE id=?').bind(JSON.stringify(row.data), id).run();
}

try {
  let checks = 0;
  const firstPlan = await savePlan('SYN SCHEDULE 1');
  eq((await planRow(firstPlan.id)).state, 'approved');
  await backdate(firstPlan.id, -5);
  const created = await call('admin', 'ingestTokenWrite', {action: 'create', label: 'PLAN GATEWAY'});

  // 1. A sector 12 minutes after its planned departure is matched and on time.
  const onTime = await json(await send(created.token, message('PLAN-1', iso(-5, 'T08:12:00.000Z'))));
  eq(onTime.status, 200);
  eq(onTime.body.applied, 1);
  const onTimeMessage = onTime.body.messages[0];
  eq(onTimeMessage.state, 'applied');
  eq(onTimeMessage.planned.state, 'matched');
  eq(onTimeMessage.planned.reference, 'PLAN-S1');
  eq(onTimeMessage.planned.outDeviationMinutes, 12);
  eq(onTimeMessage.planned.verdict, 'on_time');
  eq(onTime.body.reconciliation.matched, 1);
  eq(onTime.body.reconciliation.onTime, 1);
  eq(Number((await db.prepare('SELECT count(*) AS n FROM flights').first()).n), 1);

  // 2. Forty minutes late matches the next planned sector and reports a deviation.
  const late = await json(await send(created.token, message('PLAN-2', iso(-4, 'T08:40:00.000Z'), {from: 'BBB', to: 'CCC'})));
  eq(late.body.applied, 1);
  eq(late.body.messages[0].planned.reference, 'PLAN-S2');
  eq(late.body.messages[0].planned.outDeviationMinutes, 40);
  eq(late.body.messages[0].planned.verdict, 'deviation');
  eq(late.body.reconciliation.deviation, 1);

  // 3. A route the plan does not contain is unplanned, not silently matched.
  const unplanned = await json(await send(created.token, message('PLAN-3', iso(-3), {to: 'CCC'})));
  eq(unplanned.body.applied, 1);
  eq(unplanned.body.messages[0].planned.state, 'unplanned');
  eq(unplanned.body.reconciliation.unplanned, 1);

  // 4. The settings panel reports the same reconciliation from the journal.
  const listed = await call('admin', 'ingestTokenList');
  eq(listed.status.reconciliation.evaluated, 3);
  eq(listed.status.reconciliation.matched, 2);
  eq(listed.status.reconciliation.onTime, 1);
  eq(listed.status.reconciliation.deviation, 1);
  eq(listed.status.reconciliation.unplanned, 1);
  eq(listed.status.reconciliation.planAvailable, true);
  eq(listed.status.reconciliation.averageOutDeviationMinutes, 26);
  eq(listed.status.reconciliation.worstDeviation.minutes, 40);
  eq(listed.status.reconciliation.unplannedSectors.length, 1);
  eq(listed.status.reconciliation.unplannedSectors[0].reason.includes('خطة'), true);
  eq(listed.status.messages.find(m => m.externalId === 'PLAN-1').planned.reference, 'PLAN-S1');

  // 5. The contract validator previews the same match and still writes nothing.
  const before = Number((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='integration_event'").first()).n);
  const checked = await call('admin', 'ingestTokenWrite', {action: 'validate', sample: JSON.stringify(message('PLAN-VALIDATE', iso(-5)))});
  eq(checked.writes, 0);
  eq(checked.reconciliation.evaluated, 1);
  eq(checked.messages[0].planned.state, 'matched');
  eq(checked.reconciliation.matched, 1);
  eq(Number((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='integration_event'").first()).n), before);

  // 6. A replacement operational plan supersedes the old one and is the one used.
  const secondPlan = await savePlan('SYN SCHEDULE 2');
  eq((await planRow(firstPlan.id)).state, 'superseded');
  eq((await planRow(secondPlan.id)).state, 'approved');
  await backdate(secondPlan.id, -2);
  const replacement = await json(await send(created.token, message('PLAN-4', iso(-2, 'T08:05:00.000Z'))));
  eq(replacement.body.applied, 1);
  eq(replacement.body.messages[0].planned.outDeviationMinutes, 5);
  eq(replacement.body.messages[0].planned.planId, secondPlan.id);
  eq(replacement.body.messages[0].planned.planCode, (await planRow(secondPlan.id)).code);
  eq(replacement.body.messages[0].planned.verdict, 'on_time');
  eq((await planRow(firstPlan.id)).state, 'superseded');

  console.log('planned-sector integration checks passed: on-time and late deviations, unplanned sector, panel reconciliation, validator without writes, and superseded plan excluded.');
} finally {
  await f.cleanup();
}
