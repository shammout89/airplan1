// Bundle-size gate (P3).
//
// Reads the Vite client manifest produced by `npm run build:docker`, walks the
// *static* import closure of the browser entry (the JavaScript a visitor must
// download before the first paint), and fails when it grows past the recorded
// baseline. Dynamic imports are deliberately excluded: they are the tabs that
// were split out on purpose, so a growing lazy chunk is not a first-paint cost.
//
// It measures bytes, not speed. There is no browser here: no LCP, no TBT and no
// network timeline — only what the build ships.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(root, 'dist-node/client/.vite/manifest.json');
const baselinePath = path.join(root, 'scripts/bundle-baseline.json');
const ENTRY = 'virtual:vinext-app-browser-entry';

if (!existsSync(manifestPath)) {
  console.error(`bundle-size: ${path.relative(root, manifestPath)} is missing; run npm run build:docker first`);
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : null;

// Static closure of the entry. `imports` holds chunk keys; a key may be a
// manifest entry or a bare file name used only for imports.
// The browser entry boots the runtime; the page reference is what actually
// renders the first screen, so both are roots. Dynamic imports stay out.
const roots = [ENTRY, ...Object.keys(manifest).filter((key) => /^virtual:vinext-client-reference-module\/.+\/page$/.test(key))];
const seen = new Set();
const files = [];
const queue = [...roots];
while (queue.length) {
  const key = queue.shift();
  if (seen.has(key)) continue;
  seen.add(key);
  const record = manifest[key];
  if (!record) continue;
  if (record.file) files.push(record.file);
  for (const next of record.imports ?? []) queue.push(next);
}

const measured = files.map((file) => {
  const absolute = path.join(root, 'dist-node/client', file);
  const bytes = readFileSync(absolute);
  return {file, raw: bytes.length, gzip: gzipSync(bytes, {level: 9}).length};
});
const totalRaw = measured.reduce((sum, item) => sum + item.raw, 0);
const totalGzip = measured.reduce((sum, item) => sum + item.gzip, 0);
const largest = [...measured].sort((a, b) => b.gzip - a.gzip).slice(0, 5);

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const summary =
  `first paint: ${measured.length} chunks, ${kb(totalRaw)} raw, ${kb(totalGzip)} gzip ` +
  `(largest: ${largest.map((item) => `${path.basename(item.file)} ${kb(item.gzip)}`).join(', ')})`;

if (process.argv.includes('--save')) {
  const next = {
    measuredAt: new Date().toISOString().slice(0, 10),
    entry: ENTRY,
    firstPaintChunks: measured.length,
    firstPaintRaw: totalRaw,
    firstPaintGzip: totalGzip,
    tolerancePercent: 1,
    files: measured.map((item) => ({file: item.file, gzip: item.gzip})),
    note: 'Ceiling for the JavaScript needed before the first paint, measured by scripts/bundle-size.mjs from the Vite manifest. Dynamic tab chunks are excluded on purpose.',
  };
  writeFileSync(baselinePath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`bundle-size baseline written: ${summary}`);
  process.exit(0);
}

if (!baseline) {
  console.log(`bundle-size OK (no baseline recorded yet) — ${summary}`);
  process.exit(0);
}

const limit = Math.floor(baseline.firstPaintGzip * (1 + (baseline.tolerancePercent ?? 1) / 100));
if (totalGzip > limit) {
  console.error('bundle-size check failed:');
  console.error(`- ${summary}`);
  console.error(`- ${kb(totalGzip)} gzip exceeds the recorded ${kb(baseline.firstPaintGzip)} + ${baseline.tolerancePercent ?? 1}% = ${kb(limit)}`);
  console.error('- move a tab or a heavy library behind next/dynamic, or lower the baseline on purpose in scripts/bundle-baseline.json');
  process.exit(1);
}

console.log(`bundle-size OK: ${summary}; baseline ${kb(baseline.firstPaintGzip)} (limit ${kb(limit)})`);
if (totalGzip < baseline.firstPaintGzip - 1024) {
  console.log(`bundle-size: first paint is ${kb(baseline.firstPaintGzip - totalGzip)} smaller than the baseline — lower it in scripts/bundle-baseline.json to keep the gain`);
}
