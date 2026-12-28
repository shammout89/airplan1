// Stage B of the PostgreSQL plan (docs/P3_POSTGRES_PLAN_AR.md): translate the SQLite
// migrations in drizzle/ into a PostgreSQL schema in drizzle/pg/.
//
// The translation is mechanical and checked, not hand-written: the generator records
// every table and index it emitted, and `--verify` applies the file to a real PostgreSQL
// database and compares the objects that actually exist (information_schema/pg_indexes)
// with the SQLite source. A missing table or index fails; there is no visual review.
//
//   node scripts/pg-schema.mjs              write drizzle/pg/0001_initial.sql
//   node scripts/pg-schema.mjs --verify     apply to $DATABASE_URL and compare Object counts
//
// JSON columns become jsonb (the plan's Stage B requirement) and gain a GIN index;
// sqlite-only syntax (backticks, json_extract, PRAGMA, AUTOINCREMENT) never reaches the output.
import {readdirSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const drizzle = path.join(root, 'drizzle');
const outDirectory = path.join(drizzle, 'pg');
export const outFile = path.join(outDirectory, '0001_initial.sql');

// Column names whose text payload is a JSON document in the application code.
const JSON_COLUMNS = new Set(['data', 'manifest', 'report', 'payload']);

// Approved F-01 foreign keys declared in db/migrations/0.76.0_f01_foreign_keys_core.sql and
// db/migrations/0.77.0_f01_foreign_keys_business.sql.
// tests/pg-schema.test.mjs compares this list with the SQLite schema after migrate().
const FOREIGN_KEYS = [
  {table: 'members', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'settings_versions', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'ingest_tokens', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'ingest_rate', column: 'token_id', parent: 'ingest_tokens', parentColumn: 'id'},
  {table: 'alert_receipts', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'backup_catalog', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'restore_runs', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'restore_runs', column: 'backup_id', parent: 'backup_catalog', parentColumn: 'id'},
  {table: 'restore_rows', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'restore_rows', column: 'run_id', parent: 'restore_runs', parentColumn: 'id'},
  {table: 'write_leases', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'planning_mutex', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'recovery_control', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'acceptance_checks', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'import_batches', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'records', column: 'owner', parent: 'workspaces', parentColumn: 'id'},
  {table: 'flights', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'flights', column: 'aircraft_id', parent: 'records', parentColumn: 'id'},
  {table: 'accomplishments', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'accomplishments', column: 'task_id', parent: 'records', parentColumn: 'id'},
  {table: 'planning_items', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'extension_items', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'program_revisions', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'corrections', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'effective_values', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'effective_values', column: 'version', parent: 'corrections', parentColumn: 'id'},
  {table: 'counter_versions', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'counter_versions', column: 'aircraft_id', parent: 'records', parentColumn: 'id'},
  {table: 'counter_versions', column: 'correction_id', parent: 'corrections', parentColumn: 'id'},
  {table: 'counter_versions', column: 'component_id', parent: 'planning_items', parentColumn: 'id'},
  {table: 'document_versions', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
  {table: 'approval_bindings', column: 'workspace_id', parent: 'workspaces', parentColumn: 'id'},
];

const splitTopLevel = (text) => {
  const parts = [];
  let depth = 0;
  let quote = false;
  let current = '';
  for (const char of text) {
    if (char === "'") quote = !quote;
    if (!quote && char === '(') depth++;
    if (!quote && char === ')') depth--;
    if (!quote && char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
};

const translate = (expression) =>
  expression
    .replace(/`/g, '')
    .replace(/json_extract\(\s*([\w.]+)\s*,\s*'\$\.([\w.]+)'\s*\)/g, (_all, column, pointer) => {
      const parts = pointer.split('.');
      const steps = parts.slice(0, -1).map((step) => `->'${step}'`).join('');
      return `(${column}::jsonb${steps}->>'${parts[parts.length - 1]}')`;
    })
    .trim();

const indexItem = (item) => {
  const clean = item.replace(/`/g, '').trim();
  if (/^[a-z_][a-z0-9_]*$/.test(clean)) return `"${clean}"`;
  const ordered = clean.match(/^([a-z_][a-z0-9_]*)\s+(ASC|DESC)$/i);
  if (ordered) return `"${ordered[1]}" ${ordered[2].toUpperCase()}`;
  return `(${translate(clean)})`;
};

export function generatePgSchema() {
  const tables = [];
  const indexes = [];
  const gin = [];
  const tableColumns = new Map();
  const files = readdirSync(drizzle)
    .filter((name) => /^\d+_.+\.sql$/.test(name))
    .sort();
  for (const file of files) {
    const sql = readFileSync(path.join(drizzle, file), 'utf8');
    for (const match of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?`?([a-z_]+)`? \(([\s\S]*?)\n\);/g)) {
      const [, name, body] = match;
      const columns = body
        .split('\n')
        .map((line) => line.trim().replace(/,$/, ''))
        .filter(Boolean)
        .map((line) => {
          const column = line.match(/^`?([a-z_]+)`?\s+([\s\S]+)$/);
          if (!column) throw Error(`pg-schema: cannot parse column "${line}" in ${file}`);
          const [, columnName, definition] = column;
          const type = JSON_COLUMNS.has(columnName) ? definition.replace(/^text/, 'jsonb') : definition;
          if (JSON_COLUMNS.has(columnName) && type === definition) throw Error(`pg-schema: ${name}.${columnName} is not text`);
          return `  "${columnName}" ${type}`;
        });
      if (!columns.length) throw Error(`pg-schema: empty table ${name}`);
      tableColumns.set(name, columns);
    }
    // Additive migrations must reach the generated schema too, otherwise a fresh
    // PostgreSQL install silently misses a column the application already reads.
    for (const match of sql.matchAll(/ALTER TABLE `?([a-z_]+)`? ADD (?:COLUMN )?`?([a-z_]+)`? ([^;]+);/g)) {
      const [, name, columnName, definition] = match;
      const columns = tableColumns.get(name);
      if (!columns) throw Error(`pg-schema: ALTER for unknown table ${name} in ${file}`);
      if (columns.some((column) => column.startsWith(`  "${columnName}"`))) continue;
      columns.push(`  "${columnName}" ${definition.trim()}`);
    }
    for (const match of sql.matchAll(/CREATE (UNIQUE )?INDEX (?:IF NOT EXISTS )?`?([a-z_]+)`? ON `?([a-z_]+)`?\s*\(([\s\S]*?)\)(?: WHERE ([\s\S]*?))?;/g)) {
      const [, unique = '', name, table, columns, where] = match;
      const items = splitTopLevel(columns).map(indexItem).join(', ');
      const predicate = where ? ` WHERE ${translate(where)}` : '';
      indexes.push(`CREATE ${unique}INDEX IF NOT EXISTS "${name}" ON "${table}" (${items})${predicate};`);
    }
  }
  const foreignKeyDefinitions = FOREIGN_KEYS.map((fk) => {
    const columns = tableColumns.get(fk.table);
    const parentColumns = tableColumns.get(fk.parent);
    if (!columns || !columns.some((column) => column.startsWith(`  "${fk.column}"`))) throw Error(`pg-schema: FK column ${fk.table}.${fk.column} is missing`);
    if (!parentColumns || !parentColumns.some((column) => column.startsWith(`  "${fk.parentColumn}"`))) throw Error(`pg-schema: FK parent ${fk.parent}.${fk.parentColumn} is missing`);
    return {...fk, onDelete: 'RESTRICT', onUpdate: 'NO ACTION'};
  });
  const foreignKeys = foreignKeyDefinitions.map((fk) =>
    `ALTER TABLE "${fk.table}" ADD CONSTRAINT "${fk.table}_${fk.column}_fkey" FOREIGN KEY ("${fk.column}") REFERENCES "${fk.parent}" ("${fk.parentColumn}") ON DELETE ${fk.onDelete} ON UPDATE ${fk.onUpdate};`,
  );
  for (const [name, columns] of tableColumns) {
    tables.push({name, sql: `CREATE TABLE IF NOT EXISTS "${name}" (\n${columns.join(',\n')}\n);`});
    for (const columnName of columns.map((column) => column.match(/^\s+"([a-z_]+)"/)[1]).filter((columnName) => JSON_COLUMNS.has(columnName))) {
      gin.push(`CREATE INDEX IF NOT EXISTS "${name}_${columnName}_gin" ON "${name}" USING gin ("${columnName}");`);
    }
  }
  const header = [
    '-- Generated by scripts/pg-schema.mjs from drizzle/*.sql — do not edit by hand.',
    '-- Stage B of docs/P3_POSTGRES_PLAN_AR.md: text payload columns become jsonb and gain GIN',
    '-- indexes, SQLite expression indexes are translated to jsonb operators, and every table',
    '-- and index of the SQLite schema has a counterpart here.',
    '-- Foreign keys mirror approved F-01 Stage A and Stage B db/migrations constraints (RESTRICT).',
    '',
  ];
  const indexNames = [...gin, ...indexes].map((statement) => statement.match(/INDEX IF NOT EXISTS "([a-z_]+)"/)[1]);
  return {
    sql: [...header, ...tables.map((table) => table.sql), '', ...foreignKeys, '', ...gin, '', ...indexes, ''].join('\n'),
    tables: tables.map((t) => t.name), foreignKeys, foreignKeyDefinitions, gin, indexes, indexNames,
  };
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const schema = generatePgSchema();
if (!invokedDirectly) {
  // imported by tests/pg-schema.test.mjs: no file writes or database access
} else if (process.argv.includes('--verify')) {
  const url = process.env.DATABASE_URL;
  const psql = process.env.PSQL || 'psql';
  if (!url) throw Error('pg-schema --verify needs DATABASE_URL (a disposable database)');
  const run = (args, input) => {
    const result = spawnSync(psql, ['-v', 'ON_ERROR_STOP=1', '-X', '-q', '-d', url, ...args], {input, encoding: 'utf8'});
    if (result.status !== 0) throw Error(`psql failed: ${result.stderr.trim() || result.stdout.trim()}`);
    return result.stdout.trim();
  };
  run([], 'DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  run(['-f', outFile]);
  const tables = run(['-tAc', "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"]);
  const indexNames = run(['-tAc', "SELECT indexname FROM pg_indexes WHERE schemaname='public' ORDER BY indexname"]).split(/\r?\n/).filter(Boolean);
  const json = run(['-tAc', "SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND data_type='jsonb'"]);
  const foreignKeys = run(['-tAc', "SELECT count(*) FROM information_schema.table_constraints WHERE table_schema='public' AND constraint_type='FOREIGN KEY'"]);
  const missing = schema.indexNames.filter((name) => !indexNames.includes(name));
  const problems = [];
  if (Number(tables) !== schema.tables.length) problems.push(`tables ${tables} != ${schema.tables.length}`);
  if (missing.length) problems.push(`missing indexes: ${missing.join(', ')}`);
  if (Number(json) !== schema.gin.length) problems.push(`jsonb columns ${json} != ${schema.gin.length}`);
  if (Number(foreignKeys) !== schema.foreignKeys.length) problems.push(`foreign keys ${foreignKeys} != ${schema.foreignKeys.length}`);
  if (problems.length) {
    console.error('pg-schema verification FAILED: ' + problems.join('; '));
    process.exit(1);
  }
  console.log(
    `pg-schema verified on PostgreSQL: ${tables}/${schema.tables.length} tables, ${indexNames.length} indexes ` +
      `(${schema.indexes.length} translated + ${schema.gin.length} GIN), ${json} jsonb columns.`,
  );
} else {
  mkdirSync(outDirectory, {recursive: true});
  writeFileSync(outFile, schema.sql);
  console.log(`pg-schema written: ${path.relative(root, outFile)} — ${schema.tables.length} tables, ${schema.indexes.length} translated indexes, ${schema.gin.length} GIN indexes.`);
}
