// Bundle-size gate (P3).
//
// Measures the static JavaScript import closure for each browser page separately.
// The browser entry is shared, but only one page reference is included per
// measurement. Dynamic imports remain excluded by design.
//
// This is a build-artifact budget, not a browser performance measurement:
// it does not measure LCP, TBT, network transfer, caching, or first paint time.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const clientRoot = path.join(root, 'dist-node/client');
const manifestPath = path.join(clientRoot, '.vite/manifest.json');
const baselinePath = path.join(root, 'scripts/bundle-baseline.json');
const ENTRY = 'virtual:vinext-app-browser-entry';
const PAGE_PATTERN = /^virtual:vinext-client-reference-module\/.+\/page$/;

if (!existsSync(manifestPath)) {
  console.error(`bundle-size: ${path.relative(root, manifestPath)} is missing; run npm run build:docker first`);
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : null;
const pageRoots = Object.keys(manifest).filter((key) => PAGE_PATTERN.test(key));

if (!manifest[ENTRY]) {
  console.error(`bundle-size: browser entry "${ENTRY}" is missing from the Vite manifest`);
  process.exit(1);
}
if (pageRoots.length === 0) {
  console.error('bundle-size: no page-reference roots were found in the Vite manifest');
  process.exit(1);
}

// Resolve a single page's static closure. A Set ensures shared chunks are
// counted once for that page even when several import paths reach the chunk.
function measurePage(pageRoot) {
  const seen = new Set();
  const files = [];
  const queue = [ENTRY, pageRoot];

  while (queue.length) {
    const key = queue.shift();
    if (seen.has(key)) continue;
    seen.add(key);

    const record = manifest[key];
    if (!record) {
      console.error(`bundle-size: manifest import "${key}" referenced by "${pageRoot}" is missing`);
      process.exit(1);
    }
    if (record.file) files.push(record.file);
    for (const next of record.imports ?? []) queue.push(next);
  }

  const measured = [...new Set(files)].map((file) => {
    const absolute = path.resolve(clientRoot, file);
    if (!absolute.startsWith(clientRoot + path.sep)) {
      console.error(`bundle-size: manifest file escapes client output: ${file}`);
      process.exit(1);
    }
    if (!existsSync(absolute)) {
      console.error(`bundle-size: manifest file is missing: ${file}`);
      process.exit(1);
    }
    const bytes = readFileSync(absolute);
    const owners = Object.entries(manifest)
      .filter(([, candidate]) => candidate.file === file)
      .map(([key, candidate]) => candidate.src || candidate.name || key);
    return {file, raw: bytes.length, gzip: gzipSync(bytes, {level: 9}).length, owners};
  });

  return {
    page: pageRoot,
    chunks: measured.length,
    raw: measured.reduce((sum, item) => sum + item.raw, 0),
    gzip: measured.reduce((sum, item) => sum + item.gzip, 0),
    files: measured,
  };
}

const pages = pageRoots.map(measurePage).sort((a, b) => b.gzip - a.gzip);
const largestPage = pages[0];
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const largestFiles = [...largestPage.files].sort((a, b) => b.gzip - a.gzip).slice(0, 5);
const summary = `largest page: ${largestPage.page}, ${largestPage.chunks} chunks, ${kb(largestPage.raw)} raw, ${kb(largestPage.gzip)} gzip`;

console.log(`bundle-size: measured ${pages.length} page(s), one page-reference root per measurement`);
for (const page of pages) {
  console.log(`- ${page.page}: ${page.chunks} chunks, ${kb(page.raw)} raw, ${kb(page.gzip)} gzip`);
}
console.log(`- largest chunks for that page: ${largestFiles.map((item) => `${path.basename(item.file)} ${kb(item.gzip)} [${item.owners.join('; ')}]`).join(', ')}`);

if (process.argv.includes('--save')) {
  const next = {
    measuredAt: new Date().toISOString().slice(0, 10),
    entry: ENTRY,
    measurement: 'maximum static import closure across individual page references; shared browser entry counted once per page; dynamic imports excluded',
    pageCount: pages.length,
    largestPage: largestPage.page,
    firstPaintChunks: largestPage.chunks,
    firstPaintRaw: largestPage.raw,
    firstPaintGzip: largestPage.gzip,
    tolerancePercent: 1,
    files: largestPage.files.map((item) => ({file: item.file, gzip: item.gzip})),
    pages: pages.map((page) => ({
      page: page.page,
      chunks: page.chunks,
      raw: page.raw,
      gzip: page.gzip,
    })),
    note: 'Maximum per-page static JavaScript closure from the Vite manifest. This is a bundle budget, not a browser LCP/TBT/network measurement.',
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
if (largestPage.gzip > limit) {
  console.error('bundle-size check failed:');
  console.error(`- ${summary}`);
  console.error(`- ${kb(largestPage.gzip)} gzip exceeds the recorded ${kb(baseline.firstPaintGzip)} + ${baseline.tolerancePercent ?? 1}% = ${kb(limit)}`);
  console.error('- reduce the largest page closure or intentionally record a reviewed per-page baseline with --save');
  process.exit(1);
}

console.log(`bundle-size OK: ${summary}; baseline ${kb(baseline.firstPaintGzip)} (limit ${kb(limit)})`);
if (largestPage.gzip < baseline.firstPaintGzip - 1024) {
  console.log(`bundle-size: largest page is ${kb(baseline.firstPaintGzip - largestPage.gzip)} smaller than the baseline — run with --save to record the gain`);
}
