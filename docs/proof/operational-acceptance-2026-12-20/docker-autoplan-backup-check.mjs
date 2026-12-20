// Extra check: an auto-planned compliance record + its history row can be backed up.
// Runs against the fresh acceptance container; synthetic data only.
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:8098';
let owner;
async function req(path, { method, cookie, body, form, headers = {}, expect = 200 } = {}) {
  const h = { ...headers };
  if (cookie) h.cookie = cookie;
  let payload;
  let m = method;
  if (form) { h['content-type'] = 'application/x-www-form-urlencoded'; h.origin = BASE; payload = new URLSearchParams(form).toString(); m = m || 'POST'; }
  else if (body !== undefined) { h['content-type'] = 'application/json'; h.origin = BASE; payload = JSON.stringify(body); m = m || 'POST'; }
  m = m || 'GET';
  const res = await fetch(BASE + path, { method: m, headers: h, body: payload, redirect: 'manual' });
  const text = await res.text();
  if (res.status !== expect) throw new Error(`${m} ${path} expected ${expect} got ${res.status}: ${text.slice(0, 500)}`);
  let json = null; try { json = JSON.parse(text); } catch {}
  return { res, text, json };
}
try {
  const loginRes = await req('/auth/login', { method: 'POST', form: { email: 'acc.owner@aeroplan.test', password: 'TestPass12345!' }, expect: 303 });
  owner = (loginRes.res.headers.get('set-cookie') || '').match(/aeroplan_session=[^;]+/)[0];
  const state = (await req('/api/data?view=workspace', { cookie: owner })).json;
  const guard = { 'X-AeroPlan-Epoch': state.session.recoveryEpoch };
  const all = (await req('/api/data', { cookie: owner })).json;
  const plane = all.records.find((r) => r.kind === 'aircraft' && r.data.name === 'SYN-ACC');
  if (!plane) throw new Error('aircraft SYN-ACC missing');
  const directive = await req('/api/airworthiness-directives', {
    method: 'POST', cookie: owner, headers: guard,
    body: { data: { directiveNumber: 'SMOKE-AD-1', directiveType: 'ad', issueDate: '2026-01-01', subject: 'Docker acceptance auto-plan directive', applicableModels: ['A320'], complianceMethod: 'Inspection per approved data', sourceReference: 'SYN AD 2026-01', authority: 'SYNTHETIC AUTHORITY', initialComplianceDays: 30, effectiveDate: '2026-01-01' } },
  });
  const compliance = await req('/api/airworthiness-directives/compliance', {
    method: 'POST', cookie: owner, headers: guard,
    body: { directiveId: directive.json.id, aircraftId: plane.id, status: 'pending', autoPlan: true },
  });
  const backup = await req('/api/recovery', { method: 'POST', cookie: owner, headers: guard, body: { action: 'create' } });
  console.log(JSON.stringify({
    ok: true,
    directiveId: directive.json.id,
    complianceOk: compliance.json.ok,
    complianceId: compliance.json.id,
    backupId: backup.json.id,
    backupFiles: backup.json.manifest?.files?.length,
    backupDigest: backup.json.digest,
  }));
} catch (e) {
  console.error('AUTOPLAN BACKUP CHECK FAILED:', e?.stack || e);
  process.exitCode = 1;
}
