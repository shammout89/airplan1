#!/usr/bin/env node
// P1.3 — verify an exported evidence bundle offline.
// Usage: node scripts/verify-evidence.mjs evidence.json|evidence.pdf [--key-file seal.key]
// The bundle carries its own snapshot, so the digest is recomputed from the file
// alone. The HMAC seal additionally needs the installation key (Base64, 32 bytes).
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const keyIndex = args.indexOf('--key-file');
if (!file) {
  console.error('الاستخدام: node scripts/verify-evidence.mjs evidence.json [--key-file seal.key]');
  process.exit(2);
}

await build({ stdin: { contents: "export * from './lib/evidence';\nexport * from './lib/evidence-pdf';", resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/evidence.mjs', bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { verifyEvidenceBundle, evidenceBundleFromPdf } = await import('../.sites-runtime/evidence.mjs');

const raw = await readFile(file);
const isPdf = raw.subarray(0, 4).toString('latin1') === '%PDF';
const bundle = isPdf ? evidenceBundleFromPdf(raw) : (() => { const parsed = JSON.parse(raw.toString('utf8')); return parsed.bundle || parsed; })();
let key;
if (keyIndex >= 0) {
  const raw = (await readFile(args[keyIndex + 1], 'utf8')).trim();
  key = Uint8Array.from(Buffer.from(raw, 'base64'));
  if (key.length !== 32) {
    console.error('مفتاح الختم يجب أن يكون 32 بايت Base64');
    process.exit(2);
  }
}
const result = await verifyEvidenceBundle(bundle, null, key);
console.log(JSON.stringify({ file, format: isPdf ? 'pdf' : 'json', id: bundle.id, kind: bundle.kind, revision: bundle.revision, digest: bundle.digest, sealed: !!bundle.seal, checkedWithKey: !!key, valid: result.valid, problems: result.problems }, null, 2));
process.exit(result.valid ? 0 : 1);
