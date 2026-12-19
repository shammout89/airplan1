// P1-2 integration test: controlled document revisions (R1 -> R2), latest shown
// with history retained, and ATA Spec 2500-inspired airworthiness status export
// (JSON/CSV) matching the Documents screen data.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, rm, mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase, LocalBucket} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';
import {parseCSV} from '../lib/excel-reader.ts';

await mkdir('.sites-runtime', {recursive: true});
const plugin = [{name: 'bindings', setup(b) { b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'})); b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'})); }}];
await build({stdin: {contents: `export {GET as documents,POST as documentsPost} from './app/api/documents/route';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/documents-status.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin});

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-doc-status-')), db = new LocalDatabase(path.join(dir, 'test.sqlite')), bucket = new LocalBucket(db, path.join(dir, 'objects')), at = new Date().toISOString(), ws = 'maintenance-department';
let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const pdf = (tag) => new File([Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Title (${tag}) >>\nendobj\n%%EOF\n`)], `${tag}.pdf`, {type: 'application/pdf'});
try {
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'admin', at).run();
  for (const [id, role] of [['admin', 'admin'], ['reviewer', 'reviewer'], ['approver', 'approver'], ['viewer', 'viewer']]) await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id, ws, id + '@example.test', id, role, 'active', at, at).run();
  globalThis.__env = {DB: db, BUCKET: bucket};
  const api = await import('../.sites-runtime/documents-status.mjs');
  const as = (user) => { globalThis.__headers = new Headers({'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test'}); };
  async function upload(user, fields, fileName, status = 200) {
    as(user);
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) form.set(k, String(v));
    form.set('file', pdf(fileName));
    const res = await api.documentsPost(new Request('https://test.local/api/documents', {method: 'POST', headers: {origin: 'https://test.local'}, body: form}));
    const j = await res.json().catch(() => ({}));
    assert.equal(res.status, status, `upload ${fileName}: ${JSON.stringify(j)}`); checks++;
    return j;
  }
  async function action(user, body, status = 200) {
    as(user);
    const res = await api.documentsPost(new Request('https://test.local/api/documents', {method: 'POST', headers: {origin: 'https://test.local', 'Content-Type': 'application/json'}, body: JSON.stringify(body)}));
    const j = await res.json().catch(() => ({}));
    assert.equal(res.status, status, `action ${body.action}: ${JSON.stringify(j)}`); checks++;
    return j;
  }
  async function get(user, search = '', status = 200) {
    as(user);
    const res = await api.documents(new Request('https://test.local/api/documents' + search, {method: 'GET'}));
    const text = await res.text();
    assert.equal(res.status, status, `GET ${search}: ${text.slice(0, 200)}`); checks++;
    return {res, text, json: (res.headers.get('content-type') || '').includes('json') ? JSON.parse(text) : null};
  }
  const docRow = async () => { const r = await db.prepare("SELECT * FROM extension_items WHERE kind='document' AND code='AMP-001'").first(); return {...r, data: JSON.parse(r.data)}; };

  // Upload R1 and approve it (published current revision).
  const up1 = await upload('admin', {code: 'AMP-001', title: 'Aircraft Maintenance Programme', revision: 'R1', category: 'AMP', note: 'Initial issue'}, 'amp-r1');
  ok(up1.id || up1.code || up1.etag, 'R1 upload returns saved document');
  let doc = await docRow();
  eq(doc.state, 'draft', 'document starts as draft');
  const r1Id = doc.data.currentVersionId;
  await action('admin', {id: doc.id, etag: doc.etag, action: 'submit'});
  await action('reviewer', {id: doc.id, etag: (await docRow()).etag, action: 'review'});
  await action('approver', {id: doc.id, etag: (await docRow()).etag, action: 'approve'});
  doc = await docRow();
  eq(doc.state, 'approved', 'R1 document approved');
  eq(doc.data.activeVersionId, r1Id, 'R1 becomes active published revision');

  // Upload R2 while R1 stays published: history kept, latest draft visible to editors only.
  const up2 = await upload('admin', {documentId: doc.id, etag: doc.etag, title: 'Aircraft Maintenance Programme', revision: 'R2', category: 'AMP', note: 'Second revision'}, 'amp-r2');
  ok(up2.id || up2.code || up2.etag, 'R2 upload returns saved document');
  doc = await docRow();
  eq(doc.state, 'draft', 'R2 upload returns document to draft');
  eq(doc.data.activeVersionId, r1Id, 'R1 remains active until R2 is approved');
  const r2Id = doc.data.currentVersionId;
  ok(r2Id !== r1Id, 'R2 gets a new version id');

  const mid = await get('admin', '?report=airworthiness');
  const midDoc = mid.json.documents.find((d) => d.code === 'AMP-001');
  eq(midDoc.status, 'draft', 'report shows document draft during R2 review');
  eq(midDoc.currentRevision.revision, 'R1', 'current published revision stays R1 during R2 draft');
  eq(midDoc.latestRevision.revision, 'R2', 'latest uploaded revision is R2');
  eq(midDoc.historyCount, 2, 'both revisions retained during R2 draft');
  eq(midDoc.revisions.map((r) => [r.revision, r.status]).sort(), [['R1', 'current'], ['R2', 'unpublished']], 'revision statuses during R2 draft');

  // Approve R2: latest becomes active, R1 stays in history as previous.
  await action('admin', {id: doc.id, etag: doc.etag, action: 'submit'});
  await action('reviewer', {id: doc.id, etag: (await docRow()).etag, action: 'review'});
  await action('approver', {id: doc.id, etag: (await docRow()).etag, action: 'approve'});
  doc = await docRow();
  eq(doc.state, 'approved', 'R2 approved');
  eq(doc.data.activeVersionId, r2Id, 'R2 becomes active published revision');

  // Screen payload: document shows R2 active and keeps both revisions in history.
  const screen = await get('admin');
  const sDoc = screen.json.documents.find((d) => d.code === 'AMP-001');
  eq(sDoc.data.activeVersionId, r2Id, 'screen document active version is R2');
  eq(screen.json.versions.filter((v) => v.document_id === sDoc.id).length, 2, 'screen keeps both revisions in history');
  const sR1 = screen.json.versions.find((v) => v.id === r1Id), sR2 = screen.json.versions.find((v) => v.id === r2Id);
  ok(sR1.published && sR2.published, 'both revisions carry published timestamps');
  eq(sR2.revision, 'R2', 'screen R2 row is present');
  eq(sR1.revision, 'R1', 'screen R1 history row is present');

  // Status report JSON matches the screen fields exactly.
  const rep = await get('admin', '?report=airworthiness');
  eq(rep.json.schema, 'aeroplan.airworthiness-status.v1', 'report schema tag');
  ok(/ATA Spec 2500/.test(rep.json.specReference), 'report names ATA Spec 2500 inspiration');
  ok(!Number.isNaN(Date.parse(rep.json.generatedAt)), 'report has generated timestamp');
  eq(rep.json.summary.documents, 1, 'report summary document count matches screen');
  eq(rep.json.summary.current, 1, 'report summary counts one current document');
  eq(rep.json.summary.revisions, 2, 'report summary counts two revisions');
  const rDoc = rep.json.documents[0];
  eq(rDoc.code, sDoc.code, 'report code matches screen');
  eq(rDoc.title, sDoc.data.title, 'report title matches screen');
  eq(rDoc.workflowState, sDoc.state, 'report workflow state matches screen');
  eq(rDoc.currentRevision.id, sDoc.data.activeVersionId, 'report current revision matches screen active version');
  eq(rDoc.currentRevision.revision, sR2.revision, 'report current revision number matches screen R2');
  eq(rDoc.currentRevision.digest, sR2.digest, 'report digest matches screen');
  eq(rDoc.currentRevision.publishedAt, sR2.published, 'report published timestamp matches screen');
  eq(rDoc.latestRevision.revision, 'R2', 'report latest revision is R2');
  eq(rDoc.revisions.map((r) => [r.revision, r.status]), [['R2', 'current'], ['R1', 'previous']], 'history kept: R2 current, R1 previous');
  eq(rDoc.revisions[1].id, r1Id, 'history row points to R1 version');
  eq(rDoc.historyCount, 2, 'report history count is 2');

  // CSV export matches the JSON report and screen.
  const csvRes = await get('admin', '?report=airworthiness&format=csv');
  ok((csvRes.res.headers.get('content-type') || '').includes('text/csv'), 'CSV export content type');
  ok((csvRes.res.headers.get('content-disposition') || '').includes('AeroPlan-airworthiness-status.csv'), 'CSV download filename');
  ok(csvRes.text.startsWith('\uFEFF'), 'CSV starts with UTF-8 BOM');
  const rows = parseCSV(csvRes.text.replace(/^\uFEFF/, ''));
  const header = rows[0];
  ok(header.includes('documentCode') && header.includes('currentRevision') && header.includes('revisionHistory'), 'CSV header carries ATA-inspired status columns');
  const csvDoc = Object.fromEntries(header.map((h, i) => [h, rows[1][i]]));
  eq(csvDoc.documentCode, rDoc.code, 'CSV code matches screen');
  eq(csvDoc.workflowState, rDoc.workflowState, 'CSV workflow state matches screen');
  eq(csvDoc.status, 'current', 'CSV status current matches report');
  eq(csvDoc.currentRevision, 'R2', 'CSV current revision matches screen R2');
  eq(csvDoc.latestRevision, 'R2', 'CSV latest revision is R2');
  eq(csvDoc.currentPublishedAt, rDoc.currentRevision.publishedAt, 'CSV published timestamp matches screen');
  eq(csvDoc.historyCount, '2', 'CSV history count matches screen');
  ok(csvDoc.revisionHistory.includes('R2 [current]') && csvDoc.revisionHistory.includes('R1 [previous]'), 'CSV keeps R1 and R2 history statuses');

  // Second draft document is visible to editors and hidden from viewers in both screen and export.
  await upload('admin', {code: 'TASK-002', title: 'Draft task card', revision: 'A', category: 'Task card'}, 'task-draft');
  const adminList = await get('admin');
  eq(adminList.json.documents.length, 2, 'editor screen shows draft document');
  const viewerList = await get('viewer');
  eq(viewerList.json.documents.map((d) => d.code), ['AMP-001'], 'viewer screen shows only documents with published content');
  eq(viewerList.json.versions.map((v) => v.revision).sort(), ['R1', 'R2'], 'viewer screen hides unpublished revisions');
  const viewerRep = await get('viewer', '?report=airworthiness');
  eq(viewerRep.json.documents.map((d) => d.code), ['AMP-001'], 'viewer status JSON hides draft document like screen');
  eq(viewerRep.json.documents[0].historyCount, 2, 'viewer report history matches viewer screen');
  const viewerCsv = await get('viewer', '?report=airworthiness&format=csv');
  ok(viewerCsv.text.includes('AMP-001') && !viewerCsv.text.includes('TASK-002'), 'viewer CSV hides draft document like screen');
  const adminRep = await get('admin', '?report=airworthiness');
  eq(adminRep.json.documents.map((d) => d.code).sort(), ['AMP-001', 'TASK-002'], 'editor status JSON matches editor screen');
  eq(adminRep.json.summary.draft, 1, 'editor summary counts draft document');
  await get('viewer', '?report=unknown', 404);

  console.log(`${checks} document status checks passed: two revisions show latest R2 and keep R1 history, JSON/CSV status export matches screen, and document visibility is enforced.`);
} finally {
  db.close();
  await rm(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
}
