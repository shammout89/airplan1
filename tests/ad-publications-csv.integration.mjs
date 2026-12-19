// P1-1 integration test: CSV publication package import (AD/SB), applicability
// candidates using adEffectivity, duplicate skipping, and AD compliance matrix export.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, rm, mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', {recursive: true});
const plugin = [{name: 'bindings', setup(b) { b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'})); b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'})); }}];
await build({stdin: {contents: `export {POST as publications} from './app/api/airworthiness-directives/publications/route';export {GET as compliance} from './app/api/airworthiness-directives/compliance/route';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/ad-publications-csv.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin});

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-adpub-csv-')), db = new LocalDatabase(path.join(dir, 'test.sqlite')), at = new Date().toISOString(), ws = 'maintenance-department';
let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
try {
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('reviewer', ws, 'reviewer@example.test', 'reviewer', 'reviewer', 'active', at, at).run();
  for (const [id, name, model, msn] of [['p1', 'SYN-A320-1', 'A320', '1500'], ['p2', 'SYN-A321-1', 'A321', '2500'], ['p3', 'SYN-A320-3', 'A320', '']]) await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind(id, ws, 'aircraft', JSON.stringify({name, model, msn, hours: 0, cycles: 0}), at).run();
  globalThis.__env = {DB: db};
  const api = await import('../.sites-runtime/ad-publications-csv.mjs');

  function as(user) { globalThis.__headers = new Headers({'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test'}); }
  async function post(body, status = 200) {
    const res = await api.publications(new Request('https://test.local/api/airworthiness-directives/publications', {method: 'POST', headers: {origin: 'https://test.local', 'Content-Type': 'application/json'}, body: JSON.stringify(body)}));
    const j = await res.json();
    assert.equal(res.status, status, 'publications POST: ' + JSON.stringify(j)); checks++;
    return j;
  }
  const directiveCount = async () => Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE kind='ad_directive'").first()).n);

  const header = 'authority,directiveNumber,directiveType,issueDate,subject,applicableModels,msnFrom,msnTo,complianceMethod,sourceReference,publishedAt,revision';
  const row1 = 'EASA,AD-CSV-001,AD,2026-11-20,"Wing spar inspection, A320 family",A320,1000,2000,"Detailed visual inspection, per published procedure",EASA AD 2026-001,2026-11-21,R1';
  const row2 = 'FAA,SB-CSV-002,SB,2026-11-22,"Service bulletin for A320/A321",A320|A321,,,"Inspect per service bulletin procedure",FAA SB 2026-02,2026-11-23,R1';
  const row3 = 'EASA,,AD,2026-11-20,Missing directive number,A320,,,Method per manual,REF-3,2026-11-21,R1';
  const csv = '\uFEFF' + [header, row1, row2, row3].join('\r\n') + '\r\n';

  as('admin');
  // 1. CSV preview: structural validation, per-row errors, applicability match, no writes.
  const preview = await post({action: 'csv-preview', csv});
  eq(preview.counts, {total: 3, valid: 2, invalid: 1, duplicates: 0, new: 2}, 'CSV preview counts');
  eq(preview.items[0].row, 2, 'first CSV data row number is 2');
  eq(preview.items[0].directiveNumber, 'AD-CSV-001', 'CSV row 1 directive number');
  eq(preview.items[0].publication.authority, 'EASA', 'CSV row 1 authority');
  eq(preview.items[0].publication.publishedAt, '2026-11-21', 'CSV row 1 publication date');
  eq(preview.items[0].match.counts, {total: 3, applicable: 1, notApplicable: 1, unverified: 1}, 'AD CSV row builds applicability candidates via adEffectivity');
  eq(preview.items[0].match.applicable[0].id, 'p1', 'A320 MSN 1500 is applicable');
  eq(preview.items[0].match.notApplicable[0].id, 'p2', 'A321 is out of model scope');
  eq(preview.items[0].match.unverified[0].id, 'p3', 'missing MSN is unverified');
  eq(preview.items[0].duplicate, null, 'new CSV row has no duplicate');
  eq(preview.items[1].directive.directiveType, 'sb_mandatory', 'SB directive type mapped to sb_mandatory');
  eq(preview.items[1].match.counts.applicable, 3, 'SB with A320 and A321 models applies to all three tails');
  eq(preview.items[2].ok, false, 'row without directive number is invalid');
  ok(/صف|directive|رقم|تحقق/i.test(preview.items[2].error || ''), 'invalid row carries an error message');
  eq(await directiveCount(), 0, 'CSV preview writes nothing');

  // 2. CSV import: valid rows imported, invalid row failed, duplicates never overwritten.
  const imported = await post({action: 'csv-import', csv});
  eq(imported.ok, false, 'CSV import reports failed row');
  eq(imported.imported.length, 2, 'two CSV rows imported');
  eq(imported.skipped.length, 0, 'no duplicates on first import');
  eq(imported.failed.length, 1, 'one invalid row failed');
  eq(await directiveCount(), 2, 'two directives persisted');
  const stored = await db.prepare("SELECT * FROM extension_items WHERE kind='ad_directive'").all();
  const ad = stored.results.find((r) => JSON.parse(r.data).directiveNumber === 'AD-CSV-001'), sb = stored.results.find((r) => JSON.parse(r.data).directiveNumber === 'SB-CSV-002');
  eq(JSON.parse(ad.data).authority, 'EASA', 'AD authority stored');
  eq(JSON.parse(ad.data).msnFrom, 1000, 'AD MSN lower bound stored');
  eq(JSON.parse(ad.data).applicableModels, ['A320'], 'AD model scope stored');
  eq(JSON.parse(sb.data).directiveType, 'sb_mandatory', 'SB stored with its own directive type beside AD');
  eq(ad.state, 'active', 'imported AD directive active');

  // 3. Second preview and import detect stored numbers as duplicates.
  const again = await post({action: 'csv-preview', csv});
  eq(again.counts.duplicates, 2, 'stored numbers reported as duplicates');
  eq(again.counts.new, 0, 'no new rows in repeated package');
  eq(again.items[0].duplicate.id, ad.id, 'duplicate points to stored directive');
  const repeat = await post({action: 'csv-import', csv});
  eq(repeat.imported.length, 0, 'repeated import inserts nothing');
  eq(repeat.skipped.length, 2, 'repeated import skips both duplicates');
  eq(await directiveCount(), 2, 'stored count unchanged after repeated import');

  // 4. Package validation and permission.
  await post({action: 'csv-preview', csv: 'authority,directiveNumber\nEASA,AD-1\n'}, 400);
  await post({action: 'csv-preview', csv: [header, ...Array.from({length: 51}, (_, i) => row1.replace('AD-CSV-001', 'AD-CSV-' + (100 + i)))].join('\n')}, 400);
  await post({action: 'csv-preview', csv: header + '\n' + row1.split(',').slice(0, 3).join(',')}, 400);
  as('reviewer');
  await post({action: 'csv-preview', csv}, 403);
  as('admin');

  // 5. AD compliance matrix export (CSV, UTF-8 BOM) reflects imported directives.
  const res = await api.compliance(new Request('https://test.local/api/airworthiness-directives/compliance?format=csv', {method: 'GET'}));
  eq(res.status, 200, 'matrix CSV status');
  ok((res.headers.get('content-type') || '').includes('text/csv'), 'matrix CSV content type');
  ok((res.headers.get('content-disposition') || '').includes('attachment'), 'matrix CSV download header');
  const matrixCsv = await res.text();
  ok(matrixCsv.startsWith('\uFEFF'), 'matrix CSV starts with UTF-8 BOM');
  ok(matrixCsv.includes('AD-CSV-001') && matrixCsv.includes('SB-CSV-002'), 'matrix CSV includes imported AD and SB');
  ok(matrixCsv.includes('SYN-A320-1') && matrixCsv.includes('SYN-A321-1'), 'matrix CSV includes fleet tails');
  const jsonRes = await api.compliance(new Request('https://test.local/api/airworthiness-directives/compliance', {method: 'GET'}));
  eq(jsonRes.status, 200, 'matrix JSON still works');
  ok((jsonRes.headers.get('content-type') || '').includes('application/json'), 'default response stays JSON');

  console.log(`${checks} AD public CSV checks passed: CSV package preview/import for AD and SB rows, applicability candidates, duplicate skipping, validation, permissions and compliance matrix CSV export.`);
} finally {
  db.close();
  await rm(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
}
