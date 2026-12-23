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

// Tenant isolation: every table in the deployed schema must carry a workspace scope.
// Documented exceptions are the two legacy append-only tables that scope by `owner`,
// the tenant registry itself, and ingest_rate, which is scoped through its globally
// unique token_id to ingest_tokens.workspace_id (also enforced by PostgreSQL RLS).
const OWNER_SCOPED = {records: 'owner', audit: 'owner'};
const TENANT_REGISTRY = new Set(['workspaces']);
const TOKEN_SCOPED = {ingest_rate: {tokenColumn: 'token_id', parentTable: 'ingest_tokens', parentKey: 'id', scopeColumn: 'workspace_id'}};
const drizzle = path.join(root, 'drizzle');
const tables = new Map();
for (const name of readdirSync(drizzle).filter((n) => /^\d+_.+\.sql$/.test(n)).sort()) {
  const sql = readFileSync(path.join(drizzle, name), 'utf8');
  for (const match of sql.matchAll(/CREATE TABLE `?(\w+)`? \(([\s\S]*?)\n\);/g)) tables.set(match[1], match[2]);
}
const unscoped = [...tables].filter(([name, body]) => !/workspace_id/.test(body) && !(name in OWNER_SCOPED) && !TENANT_REGISTRY.has(name) && !(name in TOKEN_SCOPED)).map(([name]) => name);
const tokenScopeProblems = Object.entries(TOKEN_SCOPED).flatMap(([name, rule]) => {
  const child = tables.get(name) || '';
  const parent = tables.get(rule.parentTable) || '';
  return child.includes(rule.tokenColumn) && parent.includes(rule.parentKey) && parent.includes(rule.scopeColumn)
    ? []
    : [`${name} token-scope contract missing: expected ${rule.tokenColumn} -> ${rule.parentTable}.${rule.parentKey} -> ${rule.scopeColumn}`];
});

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
if (unscoped.length) problems.push(`tables without a workspace scope: ${unscoped.join(', ')} (add workspace_id or document a scoped exception)`);
if (tokenScopeProblems.length) problems.push(...tokenScopeProblems);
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
console.log(
  `tenant scope OK: ${tables.size} tables, ${Object.keys(OWNER_SCOPED).length} owner-scoped, ${TENANT_REGISTRY.size} tenant registry, ${Object.keys(TOKEN_SCOPED).length} token-scoped via ${Object.values(TOKEN_SCOPED).map((x) => x.parentTable).join(', ')}`,
);
if (removed > 0) console.log('db-seam: record the new lower count with --save so the gain is kept');
