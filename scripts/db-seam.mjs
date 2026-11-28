// Stage A gate for the PostgreSQL plan (docs/P3_POSTGRES_PLAN_AR.md).
//
// The self-hosted runtime reaches SQLite through two paths:
//   * LocalDatabase.prepare(...).bind(...).first()/all()/run()  — async facade,
//     the same shape Cloudflare D1 exposes, and the seam PostgreSQL will sit behind;
//   * the raw DatabaseSync handle (`.sqlite.prepare`, `this.sql.prepare`) — synchronous.
//
// Only the second path has to change for a PostgreSQL driver. This gate counts
// it file by file so the number can go down and never up: a new direct site
// fails the build. The adapter itself (storage.mjs) and the backup validator
// (full-backup.mjs, which opens backup files directly) are exempt.
import {readFileSync, writeFileSync, existsSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baselinePath = path.join(root, 'scripts/db-seam-baseline.json');

const EXEMPT = new Set(['storage.mjs', 'full-backup.mjs']);
const DIRECT = [/\.sqlite\.prepare\(/g, /this\.sql\.prepare\(/g, /(?:^|[^.\w])sql\.prepare\(/g];
const FACADE = /\.db\.prepare\(|(?:^|[^.\w])db\.prepare\(/g;

const files = readdirSync(path.join(root, 'selfhost'))
  .filter((name) => name.endsWith('.mjs') && !name.endsWith('.test.mjs') && !EXEMPT.has(name))
  .sort();

const counts = {};
let direct = 0;
let facade = 0;
for (const name of files) {
  const text = readFileSync(path.join(root, 'selfhost', name), 'utf8');
  let hits = 0;
  for (const pattern of DIRECT) hits += (text.match(pattern) ?? []).length;
  facade += (text.match(FACADE) ?? []).length;
  if (hits) counts[name] = hits;
  direct += hits;
}

const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : null;

if (process.argv.includes('--save')) {
  writeFileSync(
    baselinePath,
    `${JSON.stringify(
      {
        measuredAt: new Date().toISOString().slice(0, 10),
        note: 'Direct synchronous SQLite sites outside the async facade. This number may only fall; Stage A of the PostgreSQL plan migrates them file by file.',
        directSites: direct,
        facadeSites: facade,
        files: counts,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`db-seam baseline written: ${direct} direct sites, ${facade} facade sites`);
  process.exit(0);
}

if (!baseline) {
  console.log(`db-seam OK (no baseline yet): ${direct} direct sites, ${facade} through the async facade`);
  process.exit(0);
}

const problems = [];
for (const [name, value] of Object.entries(counts)) {
  const allowed = baseline.files[name] ?? 0;
  if (value > allowed) problems.push(`selfhost/${name}: ${value} direct SQLite sites, baseline allows ${allowed}`);
}
if (problems.length) {
  console.error('db-seam check failed:');
  for (const problem of problems) console.error(`- ${problem}`);
  console.error('- use the async facade: db.prepare(sql).bind(...).first() / .all() / .run()');
  process.exit(1);
}

const removed = baseline.directSites - direct;
console.log(
  `db-seam OK: ${direct} direct SQLite sites (baseline ${baseline.directSites}` +
    (removed > 0 ? `, down ${removed}` : '') +
    `), ${facade} through the async facade across ${files.length} files`,
);
if (removed > 0) console.log('db-seam: record the new lower count with --save so the gain is kept');
