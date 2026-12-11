import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';

const root = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-evidence-'));
await build({ stdin: { contents: "export * from './lib/evidence'; export * from './lib/evidence-pdf';", resolveDir: process.cwd(), loader: 'ts' }, outfile: path.join(root, 'evidence.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { buildEvidenceBundle, revisionDigest, sealEvidence, verifyEvidenceBundle, evidenceSignatures, evidencePdf, evidenceBundleFromPdf } = await import('../' + path.relative(process.cwd(), path.join(root, 'evidence.mjs')).replace(/\\/g, '/'));

let checks = 0;
const ok = (value, label) => { assert.ok(value, label); checks++; };
const eq = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };

const record = {
  id: 'rec-1',
  kind: 'task',
  state: 'approved',
  data: { _revision: 'r7', reference: 'T-1', name: 'A-check', modifiedBy: 'u1', submittedBy: 'u1', reviewedBy: 'u2', approvedBy: 'u3' },
};

try {
  const bundle = await buildEvidenceBundle(record, { at: '2026-12-03T00:00:00.000Z' });
  eq(bundle.format, 'AeroPlan-evidence-v1', 'format');
  eq(bundle.revision, 'r7', 'revision captured');
  eq(bundle.digest, await revisionDigest(record), 'digest matches the record');
  eq(bundle.signatures.map((s) => s.role), ['modified', 'prepared', 'reviewed', 'approved'], 'roles captured in order');
  eq(bundle.snapshot.data.reference, 'T-1', 'snapshot carries the data');
  ok((await verifyEvidenceBundle(bundle, null)).valid, 'unsealed bundle is intact');

  const key = randomBytes(32);
  const sealed = await sealEvidence(bundle, key);
  ok(!!sealed.seal, 'seal produced');
  eq(sealed.sealAlgorithm, 'HMAC-SHA256', 'seal algorithm recorded');
  ok((await verifyEvidenceBundle(sealed, null, key)).valid, 'sealed bundle verifies');
  ok((await verifyEvidenceBundle(sealed, record, key)).valid, 'sealed bundle matches the live record');

  const wrong = randomBytes(32);
  const badKey = await verifyEvidenceBundle(sealed, null, wrong);
  eq(badKey.valid, false, 'wrong key rejected');
  ok(badKey.problems.some((p) => p.includes('الختم')), 'wrong key names the seal');

  const tampered = JSON.parse(JSON.stringify(sealed));
  tampered.snapshot.data.name = 'B-check';
  const tamper = await verifyEvidenceBundle(tampered, null, key);
  eq(tamper.valid, false, 'edited bundle rejected');
  ok(tamper.problems.some((p) => p.includes('بصمت')), 'edit names the digest');

  const moved = await verifyEvidenceBundle(sealed, { ...record, data: { ...record.data, reference: 'T-2' } }, key);
  eq(moved.valid, false, 'record changed after the bundle rejected');
  ok(moved.problems.some((p) => p.includes('تغيّر السجل')), 'change names the record');

  const unsigned = await verifyEvidenceBundle({ ...sealed, seal: undefined }, null, key);
  eq(unsigned.valid, false, 'missing seal rejected when a key is supplied');

  eq(evidenceSignatures({ submittedBy: 'a' }).length, 1, 'signature extraction skips missing roles');

  // The exported file must verify through the CLI without the record.
  const file = path.join(root, 'evidence.json');
  await writeFile(file, JSON.stringify({ bundle: sealed }));
  const keyFile = path.join(root, 'seal.key');
  await writeFile(keyFile, key.toString('base64') + '\n');
  const output = execFileSync(process.execPath, ['scripts/verify-evidence.mjs', file, '--key-file', keyFile], { encoding: 'utf8' });
  ok(JSON.parse(output).valid, 'CLI verifies the exported bundle');
  const noKey = JSON.parse(execFileSync(process.execPath, ['scripts/verify-evidence.mjs', file], { encoding: 'utf8' }));
  ok(noKey.valid && noKey.sealed, 'CLI verifies integrity without the key');

  const tamperedFile = path.join(root, 'tampered.json');
  const altered = JSON.parse(await readFile(file, 'utf8'));
  altered.bundle.state = 'draft';
  await writeFile(tamperedFile, JSON.stringify(altered));
  let failed = false;
  try {
    execFileSync(process.execPath, ['scripts/verify-evidence.mjs', tamperedFile, '--key-file', keyFile], { encoding: 'utf8' });
  } catch (error) {
    failed = error.status === 1;
  }
  ok(failed, 'CLI exits 1 on a tampered bundle');

  // P1.3 — the printable package carries the same bundle and verifies offline.
  const pdf = evidencePdf(sealed);
  eq(Buffer.from(pdf.subarray(0, 4)).toString('latin1'), '%PDF', 'pdf header');
  eq(evidenceBundleFromPdf(pdf).digest, sealed.digest, 'pdf embeds the canonical digest');
  ok((await verifyEvidenceBundle(evidenceBundleFromPdf(pdf), null, key)).valid, 'embedded bundle verifies');
  let missing = false;
  try { evidenceBundleFromPdf('%PDF-1.4 no bundle here'); } catch { missing = true; }
  ok(missing, 'pdf without an embedded bundle is refused');
  const pdfFile = path.join(root, 'evidence.pdf');
  await writeFile(pdfFile, pdf);
  const pdfOutput = JSON.parse(execFileSync(process.execPath, ['scripts/verify-evidence.mjs', pdfFile, '--key-file', keyFile], { encoding: 'utf8' }));
  ok(pdfOutput.valid && pdfOutput.format === 'pdf', 'CLI verifies the exported PDF');

  console.log(`evidence checks: ${checks}`);
} finally {
  await rm(root, { recursive: true, force: true, maxRetries:5, retryDelay:100});
}
