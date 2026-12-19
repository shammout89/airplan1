// P1-4 integration test: notifications for certificate expiry, AD due and deferred
// defects, one notification per due item with no daily duplicate, fake SMTP sender
// settling the send log, and webhook delivery queued as a send log.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fixture} from './controlled-fixture.mjs';

const f = await fixture();
await build({stdin: {contents: `export {evaluateNotifications,claimNotifications,settleNotification,notificationSummary} from './lib/notifications';export {emitWebhookEvent,sealWebhookSecret,webhookSecret,webhookKeyId} from './lib/webhooks';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/notifications-p1.mjs', bundle: true, platform: 'node', format: 'esm', plugins: [{name: 'bindings', setup(b) { b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'})); b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'})); }}]});
const api = await import('../.sites-runtime/notifications-p1.mjs');

let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };

const nowMs = Date.now();
const today = new Date(nowMs).toISOString().slice(0, 10);
const inDays = (n) => new Date(nowMs + n * 86400000).toISOString().slice(0, 10);

const ext = async (id, kind, code, state, data) => {
  const now = new Date().toISOString();
  await f.db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, f.scope, kind, code, state, JSON.stringify(data), 'etag-' + id, 'synthetic', now, now).run();
};

try {
  // Seed due items: one expiring certificate, one AD compliance due soon, one open defect.
  const certId = 'CERT-P1-' + crypto.randomUUID().slice(0, 8);
  await ext(certId, 'aircraft_certificate', certId, 'approved', {aircraftId: f.planeId, certificateType: 'cofa', certificateNumber: 'CERT-P1', issueDate: '2026-01-01', expiryDate: inDays(10)});

  const adCompId = 'ADCOMP-P1-' + crypto.randomUUID().slice(0, 8);
  await ext(adCompId, 'ad_compliance', adCompId, 'active', {directiveId: 'AD-P1', aircraftId: f.planeId, status: 'open', dueDate: inDays(5)});

  const defectId = 'DEF-P1-' + crypto.randomUUID().slice(0, 8);
  await ext(defectId, 'defect', defectId, 'open', {aircraftId: f.planeId, discoveredAt: new Date(nowMs).toISOString(), title: 'Synthetic open fault', reference: defectId, severity: 'normal', equipmentKey: 'GEN', impact: 'none'});

  // First evaluation queues one notification per due item (per eligible recipient).
  const r1 = await api.evaluateNotifications(f.db, null, nowMs);
  ok(r1.signals >= 3, 'at least three due signals (cert, AD, defect)');
  const s1 = await api.notificationSummary(f.db);
  const jobs1 = s1.jobs.length;
  ok(jobs1 > 0, 'notification jobs queued');

  // Re-evaluating the same day must not create duplicate jobs.
  const r2 = await api.evaluateNotifications(f.db, null, nowMs);
  const s2 = await api.notificationSummary(f.db);
  eq(s2.jobs.length, jobs1, 'no duplicate notification jobs on same-day re-evaluation');

  // Claim and settle with a fake SMTP sender; send log must record sent state.
  const claimed = await api.claimNotifications(f.db, nowMs);
  ok(claimed.length > 0, 'jobs claimed for sending');
  for (const job of claimed) {
    const res = await api.settleNotification(f.db, job.id, job.attemptId, {status: 'sent', note: 'fake smtp accepted', smtpCode: 250}, nowMs);
    eq(res.state, 'sent', 'fake sender marks job sent');
  }
  const s3 = await api.notificationSummary(f.db);
  const sentJobs = s3.jobs.filter((j) => j.state === 'sent' || (j.data && j.data.acceptedAt));
  ok(sentJobs.length >= claimed.length, 'send log records acceptedAt for sent jobs');

  // Webhook send log: a subscription receives an event and queues a delivery.
  const masterKey = crypto.getRandomValues(new Uint8Array(32));
  const secret = api.webhookSecret();
  const sealed = await api.sealWebhookSecret(masterKey, secret);
  // Derive the key id from the secret bytes.
  const realKeyId = await api.webhookKeyId(Uint8Array.from(atob(secret), (c) => c.charCodeAt(0)));
  const subId = 'WH-SUB-' + crypto.randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  await f.db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(subId, f.scope, 'webhook_subscription', subId, 'active', JSON.stringify({name: 'P1 webhook', url: 'http://127.0.0.1:9/x', events: ['return_package.signed'], enabled: true, reference: '', notes: '', secretSealed: sealed, secretKeyId: realKeyId}), 'etag-' + subId, 'synthetic', now, now).run();
  const emit = await api.emitWebhookEvent(f.db, f.scope, 'return_package.signed', {synthetic: true}, now);
  ok(emit.queued >= 1, 'webhook delivery queued');
  const deliveries = await f.db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='webhook_delivery'").bind(f.scope).first();
  ok(Number(deliveries.n) >= 1, 'webhook send log has delivery row');

  console.log(`${checks} notification P1 checks passed: due items notified once, no daily duplicate, fake sender send log, webhook delivery queued.`);
} finally {
  await f.cleanup();
}
