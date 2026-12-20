// Docker acceptance smoke 1-7 against a fresh container of the rebuilt image.
// Synthetic data only. Run from the project root with SMOKE_BASE pointing at the container.
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:8098';
const OUT = process.env.SMOKE_OUT || 'docs/proof/operational-acceptance-2026-12-20';
const OWNER = { email: 'acc.owner@aeroplan.test', password: 'TestPass12345!' };
const PASS = 'SmokeTest!12345';
mkdirSync(OUT, { recursive: true });

const results = [];
function pass(step, detail) {
  const line = `PASS ${step}: ${detail}`;
  results.push(line);
  console.log(line);
}

async function req(path, { method, cookie, body, form, headers = {}, expect = 200 } = {}) {
  const h = { ...headers };
  if (cookie) h.cookie = cookie;
  let payload;
  let m = method;
  if (form) {
    h['content-type'] = 'application/x-www-form-urlencoded';
    h.origin = BASE;
    payload = new URLSearchParams(form).toString();
    m = m || 'POST';
  } else if (body !== undefined) {
    h['content-type'] = 'application/json';
    h.origin = BASE;
    payload = JSON.stringify(body);
    m = m || 'POST';
  }
  m = m || 'GET';
  const res = await fetch(BASE + path, { method: m, headers: h, body: payload, redirect: 'manual' });
  const text = await res.text();
  const allowed = Array.isArray(expect) ? expect : [expect];
  if (!allowed.includes(res.status)) {
    throw new Error(`${m} ${path} expected ${allowed.join('/')} got ${res.status}: ${text.slice(0, 600)}`);
  }
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { res, text, json };
}

async function login(email, password) {
  const r = await req('/auth/login', { method: 'POST', form: { email, password }, expect: 303 });
  const set = r.res.headers.get('set-cookie') || '';
  const match = set.match(/aeroplan_session=[^;]+/);
  if (!match) throw new Error('login did not set aeroplan_session for ' + email);
  return match[0];
}

try {
  // Fixture accounts (synthetic) for the three-person approval flow.
  const owner = await login(OWNER.email, OWNER.password);
  const state = (await req('/api/data?view=workspace', { cookie: owner })).json;
  if (!state?.session?.workspace) throw new Error('workspace session missing');
  pass('smoke 1', 'login (admin) and session cookie');
  pass('smoke 2', 'open workspace: ' + state.session.workspace);

  const epoch = state.session.recoveryEpoch;
  const guard = { 'X-AeroPlan-Epoch': epoch };

  for (const role of ['reviewer', 'approver']) {
    await req('/api/team', {
      method: 'POST', cookie: owner, headers: guard,
      body: { action: 'create', email: `smoke.${role}@aeroplan.test`, name: `smoke ${role}`, role, password: PASS, confirm: PASS },
    });
  }
  const invite = await req('/api/team', {
    method: 'POST', cookie: owner, headers: guard,
    body: { action: 'invite', email: 'smoke.planner@aeroplan.test', name: 'smoke planner', role: 'planner' },
  });
  const activationToken = new URL(invite.json.activationURL).searchParams.get('token');
  await req('/auth/activate', { method: 'POST', form: { token: activationToken, password: PASS, confirm: PASS }, expect: [200, 303] });
  const planner = await login('smoke.planner@aeroplan.test', PASS);
  const reviewer = await login('smoke.reviewer@aeroplan.test', PASS);
  const approver = await login('smoke.approver@aeroplan.test', PASS);

  // Smoke 3: create aircraft SYN-ACC (reference data + verified/activated aircraft).
  const catalogue = {};
  for (const [type, name, parent] of [
    ['manufacturer', 'SYNTHETIC', null],
    ['family', 'SYNTHETIC FAMILY', 'manufacturer'],
    ['variant', 'A320', 'family'],
    ['country', 'TEST', null],
    ['authority', 'SYNTHETIC AUTHORITY', 'country'],
  ]) {
    const created = await req('/api/aircraft-references', {
      method: 'POST', cookie: owner, headers: guard,
      body: { action: 'save', data: { type, name, parentId: parent ? catalogue[parent] : null, active: true } },
    });
    catalogue[type] = created.json.id;
  }
  await req('/api/data', {
    method: 'POST', cookie: planner, headers: guard,
    body: {
      kind: 'aircraft', action: 'activateAircraft',
      data: {
        name: 'SYN-ACC', catalogRefs: catalogue, family: 'SYNTHETIC FAMILY', authority: 'SYNTHETIC AUTHORITY',
        manufacturer: 'SYNTHETIC', model: 'A320', msn: 'SYN-ACC-001', registrationCountry: 'TEST',
        fleetStatus: 'in_service', counterAsOf: '2026-01-01T00:00:00.000Z', counterSource: 'DOCKER SMOKE',
        counterConfirmed: true, hours: 100, cycles: 30, custom: {},
      },
    },
  });
  const all = (await req('/api/data', { cookie: owner })).json;
  const plane = all.records.find((r) => r.kind === 'aircraft' && r.data.name === 'SYN-ACC');
  if (!plane) throw new Error('aircraft SYN-ACC not found after create');
  pass('smoke 3', 'create aircraft SYN-ACC (' + plane.id + ')');

  // Smoke 4: create task + submit/review/approve with separate accounts.
  await req('/api/data', {
    method: 'POST', cookie: planner, headers: guard,
    body: { kind: 'task', data: { name: 'SMOKE TASK', aircraftId: plane.id, date: '', hours: 200, cycles: '', status: 'open', custom: {} } },
  });
  const withTask = (await req('/api/data', { cookie: owner })).json;
  const task = withTask.records.find((r) => r.kind === 'task' && r.data.name === 'SMOKE TASK' && r.data.aircraftId === plane.id);
  if (!task) throw new Error('task not found after create');
  async function workflow(cookie, action) {
    const current = (await req('/api/data?view=record&id=' + encodeURIComponent(task.id), { cookie: owner })).json;
    const planeRecord = (await req('/api/data?view=record&id=' + encodeURIComponent(plane.id), { cookie: owner })).json;
    return req('/api/workflow', {
      method: 'POST', cookie, headers: guard,
      body: {
        id: task.id, action,
        expectedRevision: current.record.data._revision,
        expectedAircraftRevision: planeRecord.record.data._revision,
      },
    });
  }
  await workflow(planner, 'submit');
  await workflow(reviewer, 'review');
  await workflow(approver, 'approve');
  const decided = (await req('/api/data?view=record&id=' + encodeURIComponent(task.id), { cookie: owner })).json;
  if (decided.record.data.reviewState !== 'approved') {
    throw new Error('task not approved after workflow: ' + JSON.stringify(decided.record.data).slice(0, 400));
  }
  pass('smoke 4', 'task submit/review/approve (' + task.id + ')');

  // Smoke 5: return package generate + JSON download.
  const rp = await req('/api/return-package?aircraftId=' + encodeURIComponent(plane.id), { cookie: owner });
  if (!rp.json?.ok || rp.json.package?.aircraftId !== plane.id) throw new Error('return package invalid');
  writeFileSync(OUT + '/docker-smoke-return-package.json', JSON.stringify(rp.json, null, 2));
  const rpSigned = await req('/api/return-package', { method: 'POST', cookie: owner, headers: guard, body: { aircraftId: plane.id, sign: true } });
  if (!rpSigned.json?.ok || rpSigned.json.package?.aircraftId !== plane.id) throw new Error('signed return package invalid');
  writeFileSync(OUT + '/docker-smoke-return-package-signed.json', JSON.stringify(rpSigned.json, null, 2));
  pass('smoke 5', 'return package generate + JSON download (signed=' + rpSigned.json.signed + ')');

  // Smoke 6: lessor portal issue token + open public link.
  const tokenRes = await req('/api/lessor-portal/tokens', {
    method: 'POST', cookie: owner, headers: guard,
    body: { label: 'Docker smoke lessor', aircraftId: plane.id, expiresInDays: 30 },
  });
  const portalToken = tokenRes.json?.token || tokenRes.json?.plaintext || tokenRes.json?.value;
  if (!portalToken || !String(portalToken).startsWith('lp_')) {
    throw new Error('lessor portal token missing: ' + tokenRes.text.slice(0, 400));
  }
  const publicPortal = await req('/api/lessor-portal?token=' + encodeURIComponent(portalToken));
  if (!publicPortal.json?.ok || publicPortal.json.package?.aircraftId !== plane.id) {
    throw new Error('public lessor portal response invalid: ' + publicPortal.text.slice(0, 400));
  }
  writeFileSync(OUT + '/docker-smoke-lessor-portal.json', JSON.stringify({
    ok: publicPortal.json.ok,
    aircraftId: publicPortal.json.package.aircraftId,
    totals: publicPortal.json.package.totals,
    tokenPrefix: String(portalToken).slice(0, 3),
  }, null, 2));
  pass('smoke 6', 'lessor portal issue token + public GET (token prefix ' + String(portalToken).slice(0, 3) + ')');

  // Smoke 7: predictive maintenance panel endpoint.
  const pred = await req('/api/predictive-maintenance?months=12&aircraft=' + encodeURIComponent(plane.id), { cookie: owner });
  if (!pred.json?.summary || !Array.isArray(pred.json.aircraft)) throw new Error('predictive maintenance payload invalid');
  const row = pred.json.aircraft.find((a) => a.aircraftId === plane.id);
  if (!row) throw new Error('predictive maintenance row missing for SYN-ACC');
  writeFileSync(OUT + '/docker-smoke-predictive.json', JSON.stringify({
    summary: pred.json.summary,
    aircraft: pred.json.aircraft.map((a) => ({ aircraftId: a.aircraftId, score: a.score, band: a.band })),
  }, null, 2));
  pass('smoke 7', 'predictive maintenance (' + pred.json.aircraft.length + ' aircraft, score ' + row.score + ', band ' + (row.band?.id || row.band) + ')');

  writeFileSync(OUT + '/docker-smoke.log', results.join('\n') + '\n' + 'ALL SMOKE 1-7 PASS\n');
  console.log('ALL SMOKE 1-7 PASS');
} catch (e) {
  console.error('SMOKE FAILED:', e?.stack || e);
  try { writeFileSync(OUT + '/docker-smoke.log', results.join('\n') + '\nFAILED: ' + (e?.message || e) + '\n'); } catch {}
  process.exitCode = 1;
}
