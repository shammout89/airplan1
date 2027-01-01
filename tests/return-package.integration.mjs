import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { LocalDatabase } from '../selfhost/storage.mjs';
import { migrate } from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: { contents: `export {GET,POST} from './app/api/return-package/route';`, resolveDir: process.cwd(), loader: 'ts' },
  outfile: '.sites-runtime/return-package-route.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
await build({
  stdin: { contents: `export {verifyReturnPackage} from './lib/return-package';`, resolveDir: process.cwd(), loader: 'ts' },
  outfile: '.sites-runtime/return-package-lib.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});

const keyBytes = new Uint8Array(32).fill(7);
const auditKey = btoa(String.fromCharCode(...keyBytes));
const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-rp-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  const ws = 'maintenance-department';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('planner', ws, 'planner@example.test', 'planner', 'planner', 'active', at, at).run();

  const planeId = crypto.randomUUID();
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind(planeId, ws, 'aircraft', JSON.stringify({ name: 'SYN-A', model: 'A320', msn: '1234', hours: 1000, cycles: 500 }), at).run();
  const otherPlane = crypto.randomUUID();
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind(otherPlane, ws, 'aircraft', JSON.stringify({ name: 'SYN-B', model: 'A320', msn: '9999', hours: 10, cycles: 5 }), at).run();

  const ext = (id, kind, code, state, data) => db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, ws, kind, code, state, JSON.stringify(data), code + '-etag', 'planner', at, at).run();
  const directiveId = crypto.randomUUID();
  await ext(directiveId, 'ad_directive', 'AD-1', 'active', { directiveNumber: 'AD-1', applicableModels: ['A320'], deadline: '2026-01-01' });
  await ext(crypto.randomUUID(), 'ad_compliance', 'ADC-1', 'active', { directiveId, aircraftId: planeId, status: 'in_progress', dueDate: '2026-01-01' });
  await ext(crypto.randomUUID(), 'defect', 'D-1', 'open', { aircraftId: planeId, title: 'SYN defect' });
  const contractId = crypto.randomUUID();
  await ext(contractId, 'lease_contract', 'LC-1', 'approved', {
    aircraftId: planeId, lessor: 'Test Lessor', reference: 'REF-1', leaseType: 'dry',
    accrualStart: '2026-01-01', redeliveryDate: '2027-01-01',
    plannedUtilization: { hoursPerDay: 2, cyclesPerDay: 1 },
    reserves: [{ code: 'MR1', basis: 'flight_hour', rate: 10, cap: 0, openingBalance: 0 }],
    returnLimits: { hours: '', cycles: '' }, settlementCycle: 'monthly', returnNoticeDays: 90,
  });
  const docId = crypto.randomUUID();
  await ext(docId, 'document', 'DOC-1', 'approved', { title: 'Release doc', activeLinks: [{ type: 'aircraft', id: planeId }] });
  const versionId = crypto.randomUUID();
  await db.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(versionId, ws, docId, 'A', 'k', 'release.pdf', 'application/pdf', '10', 'ab'.repeat(32), '', 'planner', at, at).run();

  const componentId = crypto.randomUUID();
  await db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(componentId, ws, 'component', 'C-1', 'approved', JSON.stringify({ name: 'Pump', partNumber: 'PN1', serialNumber: 'SN1', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 150, totalCycles: 10, limitHours: 100, limitCycles: null, installation: { aircraftId: planeId, position: 'ENG-1' } }), 'C-1-etag', 'planner', at, at).run();

  // Indirect evidence chains: task, execution work card, package, and a task of another tail.
  const programId = crypto.randomUUID();
  await db.prepare('INSERT INTO program_revisions(id,workspace_id,code,revision,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(programId, ws, 'AMP-1', '1', 'approved', JSON.stringify({ code: 'AMP-1', revision: '1', tasks: [] }), 'AMP-1-etag', 'planner', at, at).run();
  const taskId = crypto.randomUUID();
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind(taskId, ws, 'task', JSON.stringify({ name: 'Task 1', aircraftId: planeId, programRevisionId: programId }), at).run();
  const otherTaskId = crypto.randomUUID();
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind(otherTaskId, ws, 'task', JSON.stringify({ name: 'Other task', aircraftId: otherPlane }), at).run();
  const addDoc = async (documentId, code, links, fileName, digest) => {
    await ext(documentId, 'document', code, 'approved', { title: code, activeLinks: links });
    const versionId = crypto.randomUUID();
    await db.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(versionId, ws, documentId, 'A', 'k-' + code, fileName, 'application/pdf', '10', digest, '', 'planner', at, at).run();
    return versionId;
  };
  await addDoc(crypto.randomUUID(), 'DOC-TASK', [{ type: 'task', id: taskId }], 'task.pdf', 'cd'.repeat(32));
  const workCardId = crypto.randomUUID();
  await ext(workCardId, 'work_card', 'WC-1', 'approved', { taskId });
  await addDoc(crypto.randomUUID(), 'DOC-WC', [{ type: 'work_card', id: workCardId }], 'workcard.pdf', 'ef'.repeat(32));
  const packageId = crypto.randomUUID();
  await db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(packageId, ws, 'package', 'PKG-1', 'approved', JSON.stringify({ taskIds: [taskId] }), 'PKG-1-etag', 'planner', at, at).run();
  await addDoc(crypto.randomUUID(), 'DOC-PKG', [{ type: 'package', id: packageId }], 'package.pdf', '12'.repeat(32));
  await addDoc(crypto.randomUUID(), 'DOC-OTHER-TASK', [{ type: 'task', id: otherTaskId }], 'other-task.pdf', '34'.repeat(32));
  await addDoc(crypto.randomUUID(), 'DOC-PROGRAM', [{ type: 'program', id: programId }], 'program.pdf', '56'.repeat(32));

  // Assembly hierarchy above the installed component: C-1 -> A1 -> P1 -> A2 -> P2.
  const parent1 = crypto.randomUUID();
  const parent2 = crypto.randomUUID();
  for (const [id, code] of [[parent1, 'C-P1'], [parent2, 'C-P2']]) {
    await db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, ws, 'component', code, 'approved', JSON.stringify({ name: code, partNumber: 'PN-' + code, serialNumber: 'SN-' + code, category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 1, totalCycles: 1, limitHours: null, limitCycles: null, installation: null }), code + '-etag', 'planner', at, at).run();
  }
  const asmA = crypto.randomUUID();
  const asmB = crypto.randomUUID();
  await ext(asmA, 'assembly', 'ASM-A', 'approved', { parentComponentId: parent1, childComponentId: componentId });
  await ext(asmB, 'assembly', 'ASM-B', 'approved', { parentComponentId: parent2, childComponentId: parent1 });
  await addDoc(crypto.randomUUID(), 'DOC-ASM', [{ type: 'assembly', id: asmB }], 'assembly.pdf', '78'.repeat(32));
  await addDoc(crypto.randomUUID(), 'DOC-PARENT', [{ type: 'component', id: parent2 }], 'parent.pdf', '90'.repeat(32));

  globalThis.__env = { DB: db, AUDIT_SEAL_KEY: auditKey };
  const route = await import('../.sites-runtime/return-package-route.mjs');
  const lib = await import('../.sites-runtime/return-package-lib.mjs');
  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'planner', 'oai-authenticated-user-email': 'planner@example.test' });

  let checks = 0;
  async function get(aircraftId, status = 200) {
    const res = await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(aircraftId), { headers: { origin: 'https://test.local' } }));
    const j = await res.json();
    assert.equal(res.status, status, 'return-package GET: ' + JSON.stringify(j));
    return j;
  }
  async function post(body, status = 200) {
    const res = await route.POST(new Request('https://test.local/api/return-package', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'return-package POST: ' + JSON.stringify(j));
    return j;
  }

  // 1. unsigned package for the aircraft
  const g = await get(planeId);
  assert.equal(g.ok, true);
  assert.equal(g.signed, false);
  assert.equal(g.package.aircraftId, planeId);
  assert.equal(g.package.leaseContractId, contractId);
  checks++;

  // 2. AD section includes the overdue applicable directive only
  assert.equal(g.package.totals.adApplicable, 1);
  assert.equal(g.package.totals.adOverdue, 1);
  checks++;

  // 3. components and published evidence
  assert.equal(g.package.totals.components, 1);
  assert.equal(g.package.totals.componentsExpired, 1);
  assert.equal(g.package.totals.evidencePublished, 7);
  const evidenceItems = g.package.sections.find(s => s.kind === 'evidence').items;
  assert.equal(evidenceItems.length, 7);
  assert.ok(!evidenceItems.some(i => i.summary.includes('other-task.pdf')));
  checks++;

  // 3a. direct and task/work-card/package chains
  const viaOf = (name) => evidenceItems.find(i => i.summary.includes(name))?.via;
  assert.equal(viaOf('release.pdf'), 'direct');
  assert.equal(viaOf('task.pdf'), 'task');
  assert.equal(viaOf('workcard.pdf'), 'work_card');
  assert.equal(viaOf('package.pdf'), 'package');
  checks++;

  // 3b. program-revision chain
  assert.equal(viaOf('program.pdf'), 'program');
  checks++;

  // 3c. assembly hierarchy labels the assembly record and the parent component as assembly
  assert.equal(viaOf('assembly.pdf'), 'assembly');
  assert.equal(viaOf('parent.pdf'), 'assembly');
  checks++;

  // 3d. exported evidence items carry human-readable chain labels
  const labelOf = (name) => evidenceItems.find(i => i.summary.includes(name))?.viaLabel;
  assert.ok(evidenceItems.every(i => typeof i.viaLabel === 'string' && i.viaLabel.length > 0), JSON.stringify(evidenceItems.map(i => [i.summary, i.viaLabel])));
  assert.equal(labelOf('release.pdf'), 'رابط مباشر');
  assert.equal(labelOf('task.pdf'), 'مهمة');
  assert.equal(labelOf('program.pdf'), 'إصدار برنامج');
  assert.equal(labelOf('assembly.pdf'), 'تجميعة');
  checks++;

  // 4. reserve accrual present from the approved contract
  assert.equal(g.package.sections.find(s => s.kind === 'maintenance_reserve').count, 1);
  assert.ok(g.package.totals.reserveAccrued != null);
  checks++;

  // 5. digest verifies
  const ok = await lib.verifyReturnPackage(g.package);
  assert.equal(ok.valid, true, JSON.stringify(ok.problems));
  checks++;

  // 6. signed package with the audit key
  const s = await post({ aircraftId: planeId, sign: true });
  assert.equal(s.signed, true);
  assert.ok(s.package.signature && s.package.signature.value);
  const sv = await lib.verifyReturnPackage(s.package, keyBytes);
  assert.equal(sv.valid, true, JSON.stringify(sv.problems));
  checks++;

  // 7. tampered signed package fails
  const tampered = { ...s.package, totals: { ...s.package.totals, adOverdue: 0 } };
  const bad = await lib.verifyReturnPackage(tampered, keyBytes);
  assert.equal(bad.valid, false);
  checks++;

  // 8. hash-only mode when the seal key is absent
  delete globalThis.__env.AUDIT_SEAL_KEY;
  const h = await post({ aircraftId: planeId, sign: true });
  assert.equal(h.signed, false);
  assert.equal(h.package.signature, undefined);
  const hv = await lib.verifyReturnPackage(h.package);
  assert.equal(hv.valid, true);
  globalThis.__env.AUDIT_SEAL_KEY = auditKey;
  checks++;

  // 9. another aircraft in the same workspace is refused as missing only when unknown
  const other = await get(otherPlane);
  assert.equal(other.ok, true);
  assert.equal(other.package.totals.adApplicable, 1);
  assert.equal(other.package.totals.evidencePublished, 1);
  assert.equal(other.package.sections.find(s => s.kind === 'evidence').items[0].via, 'task');
  checks++;

  // 10. unknown aircraft rejected
  await get('missing-aircraft', 404);
  checks++;

  // 11. lifecycle: save two versions; records list returns newest first
  const recordsBefore = await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json();
  assert.equal(recordsBefore.records.length, 0);
  checks++;
  const v1 = await post({ action: 'save', aircraftId: planeId });
  const v2 = await post({ action: 'save', aircraftId: planeId, sign: true });
  const records1 = await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json();
  assert.equal(records1.records.length, 2);
  assert.equal(records1.records[0].data.version, 2);
  assert.equal(records1.records[1].data.version, 1);
  assert.equal(records1.records[0].data.status, 'draft');
  assert.ok(records1.records[0].data.payload.signature?.value);
  assert.equal(records1.records[1].data.payload.signature, undefined);
  checks++;

  // 12. approval workflow: submit -> reject with reason -> resubmit -> approve
  const submitted = await post({ action: 'submit', id: v2.id, etag: v2.etag });
  let rows = (await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json()).records;
  assert.equal(rows[0].data.status, 'submitted');
  assert.equal(rows[0].data.submittedBy, 'planner');
  await post({ action: 'reject', id: v2.id, etag: rows[0].etag, reason: '' }, 400);
  await post({ action: 'reject', id: v2.id, etag: rows[0].etag, reason: 'Missing evidence' });
  rows = (await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json()).records;
  assert.equal(rows[0].data.status, 'rejected');
  assert.equal(rows[0].data.rejectionReason, 'Missing evidence');
  await post({ action: 'submit', id: v2.id, etag: rows[0].etag });
  rows = (await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json()).records;
  await post({ action: 'approve', id: v2.id, etag: rows[0].etag });
  rows = (await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json()).records;
  assert.equal(rows[0].data.status, 'approved');
  assert.equal(rows[0].data.approvedBy, 'planner');
  checks++;

  // 13. lessor acknowledgement requires recipient, then records it
  await post({ action: 'acknowledge', id: v2.id, etag: rows[0].etag, receivedBy: '' }, 400);
  await post({ action: 'acknowledge', id: v2.id, etag: rows[0].etag, receivedBy: 'Lessor Rep', note: 'Received' });
  rows = (await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json()).records;
  assert.equal(rows[0].data.status, 'acknowledged');
  assert.equal(rows[0].data.lessorAck.receivedBy, 'Lessor Rep');
  assert.equal(rows[0].data.lessorAck.note, 'Received');
  checks++;

  // 14. delivery tracking requires recipient, then records delivery metadata
  await post({ action: 'deliver', id: v2.id, etag: rows[0].etag, recipient: '' }, 400);
  await post({ action: 'deliver', id: v2.id, etag: rows[0].etag, recipient: 'Lessor Portal', method: 'portal', reference: 'DLV-1' });
  rows = (await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json()).records;
  assert.equal(rows[0].data.status, 'delivered');
  assert.equal(rows[0].data.delivery.recipient, 'Lessor Portal');
  assert.equal(rows[0].data.delivery.method, 'portal');
  assert.equal(rows[0].data.delivery.reference, 'DLV-1');
  assert.ok(rows[0].data.delivery.sentAt);
  checks++;

  // 15. baseline comparison returns saved baseline version and delta
  const cmp = await post({ action: 'compare', aircraftId: planeId });
  assert.equal(cmp.ok, true);
  assert.ok([1, 2].includes(cmp.baselineVersion));
  assert.ok(cmp.comparison && Array.isArray(cmp.comparison.totals) && Array.isArray(cmp.comparison.sections));
  const cmpBaseline = await post({ action: 'compare', aircraftId: planeId, baselineId: v2.id });
  assert.equal(cmpBaseline.baselineId, v2.id);
  assert.equal(cmpBaseline.baselineVersion, 2);
  checks++;

  // 16. PDF export returns a valid PDF document
  const pdfRes = await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&pdf=1', { headers: { origin: 'https://test.local' } }));
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
  assert.match(pdfRes.headers.get('content-disposition') || '', /attachment; filename=\"return-package-/);
  const pdfText = new TextDecoder().decode(new Uint8Array(await pdfRes.arrayBuffer()));
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('AeroPlan - Return to Lessor Package'));
  // 17. saved version PDF keeps the approved payload and version in the filename
  const savedPdfRes = await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&id=' + encodeURIComponent(v2.id) + '&pdf=1', { headers: { origin: 'https://test.local' } }));
  assert.equal(savedPdfRes.status, 200);
  assert.match(savedPdfRes.headers.get('content-disposition') || '', /return-package-[^\"]+-v2\.pdf/);
  const savedPdfText = new TextDecoder().decode(new Uint8Array(await savedPdfRes.arrayBuffer()));
  assert.ok(savedPdfText.includes(rows[0].data.digest));
  const postPdfRes = await route.POST(new Request('https://test.local/api/return-package', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'pdf', id: v2.id }) }));
  assert.equal(postPdfRes.status, 200);
  assert.equal(postPdfRes.headers.get('content-type'), 'application/pdf');
  checks++;

  // 18. a newer version blocks actions on older versions
  const v3 = await post({ action: 'save', aircraftId: planeId });
  await post({ action: 'submit', id: v1.id, etag: v1.etag }, 409);
  rows = (await (await route.GET(new Request('https://test.local/api/return-package?aircraftId=' + encodeURIComponent(planeId) + '&records=1', { headers: { origin: 'https://test.local' } }))).json()).records;
  assert.equal(rows[0].data.version, 3);
  assert.equal(rows.find((r) => r.data.version === 1).data.status, 'draft');
  assert.ok(v3.id);
  checks++;

  console.log(`${checks} return-package integration checks passed.`);
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries:5, retryDelay:100});
}
