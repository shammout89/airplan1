// Manual AD PDF publication import (EASA/FAA): saves the reviewed directive only and
// never creates aircraft or component compliance obligations.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, rm, mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', {recursive: true});
const plugin = [{name: 'bindings', setup(b) { b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'})); b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'})); }}];
await build({stdin: {contents: `export {POST as publications} from './app/api/airworthiness-directives/publications/route';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/ad-publication-manual.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin});

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-admanual-')), db = new LocalDatabase(path.join(dir, 'test.sqlite')), at = new Date().toISOString(), ws = 'maintenance-department';
let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
try {
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('reviewer', ws, 'reviewer@example.test', 'reviewer', 'reviewer', 'active', at, at).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('p1', ws, 'aircraft', JSON.stringify({name: 'SYN-A320-1', model: 'A320', msn: '1500', hours: 0, cycles: 0}), at).run();
  globalThis.__env = {DB: db};
  const api = await import('../.sites-runtime/ad-publication-manual.mjs');

  function as(user) { globalThis.__headers = new Headers({'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test'}); }
  async function post(body, status = 200) {
    const res = await api.publications(new Request('https://test.local/api/airworthiness-directives/publications', {method: 'POST', headers: {origin: 'https://test.local', 'Content-Type': 'application/json'}, body: JSON.stringify(body)}));
    const j = await res.json();
    assert.equal(res.status, status, 'publications POST: ' + JSON.stringify(j)); checks++;
    return j;
  }
  const kinds = async () => (await db.prepare('SELECT kind, COUNT(*) AS n FROM extension_items GROUP BY kind').all()).results;

  const publication = {
    authority: 'EASA', directiveNumber: '2026-9001', directiveType: 'ad', revision: 'R1',
    issueDate: '2026-07-22', effectiveDate: '2026-12-09',
    subject: 'ATA 53 - Fuselage - Inspection', complianceMethod: 'Within 30 days, inspect the forward pressure bulkhead.',
    sourceReference: 'EASA AD 2026-9001 R1', publishedAt: '2026-07-22',
  };

  as('reviewer');
  await post({action: 'manual-import', publication}, 403);
  as('admin');

  // 1. Manual import saves the directive and creates no compliance obligations.
  const first = await post({action: 'manual-import', publication});
  eq(first.imported.length, 1, 'manual import inserts one directive');
  eq(first.skipped.length, 0, 'first manual import is not a duplicate');
  const stored = await kinds();
  eq(stored, [{kind: 'ad_directive', n: 1}], 'only the ad_directive row is created; no obligation rows');
  const row = await db.prepare("SELECT data, state FROM extension_items WHERE kind='ad_directive'").first();
  const data = JSON.parse(row.data);
  eq(data.directiveNumber, '2026-9001', 'stored directive number');
  eq(data.revision, 'R1', 'stored revision');
  eq(data.issueDate, '2026-07-22', 'stored issue date');
  eq(data.effectiveDate, '2026-12-09', 'stored effective date');
  eq(row.state, 'active', 'stored directive is active');

  // 2. Repeating the same number is reported as a duplicate and writes nothing.
  const again = await post({action: 'manual-import', publication});
  eq(again.imported.length, 0, 'repeated manual import inserts nothing');
  eq(again.skipped.length, 1, 'repeated manual import skips the duplicate');
  eq(await kinds(), [{kind: 'ad_directive', n: 1}], 'row count unchanged after duplicate');

  // 3. Validation still rejects incomplete fields.
  await post({action: 'manual-import', publication: {...publication, directiveNumber: '2026-9002', complianceMethod: ''}}, 400);

  // 4. FAA complex applicability: the unverified flag is persisted and the scope stays unverified.
  const faaPublication = {
    authority: 'FAA', directiveNumber: '2026-23-05', directiveType: 'ad', revision: '',
    issueDate: '2026-11-20', effectiveDate: '2026-12-28',
    subject: 'The Boeing Company Airplanes', complianceMethod: 'Comply with this AD within the compliance times specified, unless already done.',
    sourceReference: 'FAA AD 2026-23-05', publishedAt: '2026-11-20',
    applicabilityDetails: 'This AD applies to The Boeing Company Model 757-200 and 757-300 airplanes, certificated in any category, as identified in Boeing Alert Requirements Bulletin 757-53A0129 RB, dated December 8, 2025.',
    applicabilityUnverified: true,
  };
  const faaImported = await post({action: 'manual-import', publication: faaPublication});
  eq(faaImported.imported.length, 1, 'FAA manual import with unverified applicability succeeds');
  const faaRow = await db.prepare("SELECT data FROM extension_items WHERE kind='ad_directive' AND code='2026-23-05'").first();
  const faaData = JSON.parse(faaRow.data);
  eq(faaData.applicabilityUnverified, true, 'stored directive keeps the unverified applicability flag');
  eq(faaData.applicabilityDetails, faaPublication.applicabilityDetails, 'stored directive keeps the applicability paragraph');
  eq(await kinds(), [{kind: 'ad_directive', n: 2}], 'still no compliance obligation rows after the FAA import');

  // 5. EASA extracted-but-unparsed applicability also persists as unverified.
  const easaPublication = {
    authority: 'EASA', directiveNumber: '2026-9004', directiveType: 'ad', revision: 'R1',
    issueDate: '2026-07-22', effectiveDate: '2026-12-09',
    subject: 'ATA 53 - Fuselage - Inspection', complianceMethod: 'Within 30 days, inspect the forward pressure bulkhead.',
    sourceReference: 'EASA AD 2026-9004 R1', publishedAt: '2026-07-22',
    applicabilityDetails: 'Airbus A318 and A320 aeroplanes, all MSN.',
    applicableModels: ['A318', 'A320'],
    applicabilityUnverified: true,
  };
  const easaImported = await post({action: 'manual-import', publication: easaPublication});
  eq(easaImported.imported.length, 1, 'EASA manual import with unverified applicability succeeds');
  const easaRow = await db.prepare("SELECT data FROM extension_items WHERE kind='ad_directive' AND code='2026-9004'").first();
  const easaData = JSON.parse(easaRow.data);
  eq(easaData.applicabilityUnverified, true, 'stored EASA directive keeps the unverified applicability flag');
  eq(easaData.applicabilityDetails, easaPublication.applicabilityDetails, 'stored EASA directive keeps the applicability paragraph');
  eq(easaData.applicableModels, ['A318', 'A320'], 'stored EASA directive keeps extracted models');
  eq(await kinds(), [{kind: 'ad_directive', n: 3}], 'still no compliance obligation rows after the EASA import');

  console.log(`${checks} manual AD publication import checks passed: permission gate, directive-only insert, duplicate skip, validation, zero compliance obligations, and persisted FAA/EASA unverified applicability.`);
} finally {
  db.close();
  await rm(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
}
