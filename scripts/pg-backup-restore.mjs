#!/usr/bin/env node
// P1.2/D — PostgreSQL backup and restore drill.
//
// Applies drizzle/pg/0001_initial.sql to a fresh database, seeds it, takes a
// custom-format dump with pg_dump, restores it with pg_restore into a second
// empty database and compares every table's row count and content digest. A
// mismatch, a failed dump or a failed restore exits non-zero.
//
//   DATABASE_URL=postgresql://postgres@127.0.0.1:55432 node scripts/pg-backup-restore.mjs
//
// Temporary databases are dropped unless --keep is passed. The source cluster is
// never modified beyond the two databases this drill creates.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const base = process.env.DATABASE_URL || 'postgresql://postgres@127.0.0.1:55432/postgres';
const keep = process.argv.includes('--keep');
const stamp = Date.now().toString(36);
const source = `aeroplan_drill_src_${stamp}`;
const target = `aeroplan_drill_dst_${stamp}`;
const work = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-pg-drill-'));
const dump = path.join(work, `${source}.dump`);

const url = (database) => {
  const parsed = new URL(base);
  parsed.pathname = '/' + database;
  return parsed.toString();
};
// SQL goes through a UTF-8 file: a Windows console would otherwise send the
// script in the local code page and PostgreSQL rejects the non-UTF8 bytes.
let sqlFiles = 0;
const env = { ...process.env, PGCONNECT_TIMEOUT: '10', PGCLIENTENCODING: 'UTF8' };
const psql = (database, sql, args = []) => {
  const file = path.join(work, `statement-${++sqlFiles}.sql`);
  writeFileSync(file, sql, 'utf8');
  return execFileSync('psql', ['-w', '-v', 'ON_ERROR_STOP=1', '-tA', '-F', '	', '-d', url(database), ...args, '-f', file], { encoding: 'utf8', env }).replace(/\r/g, '').trim();
};
const admin = (sql) => psql('postgres', sql);

const report = [];
const step = (name, detail = {}) => report.push({ name, at: new Date().toISOString(), ...detail });

const digestQuery = `SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name`;
async function digest(database) {
  const tables = psql(database, digestQuery).split('\n').filter(Boolean);
  const rows = {};
  for (const table of tables) {
    const row = psql(database, `SELECT count(*), coalesce(md5(string_agg(t::text, '|' ORDER BY t::text)), md5('')) FROM "${table}" t`).split('\t');
    rows[table] = { count: Number(row[0]), digest: row[1] };
  }
  return rows;
}

try {
  admin(`DROP DATABASE IF EXISTS "${source}"`);
  admin(`DROP DATABASE IF EXISTS "${target}"`);
  admin(`CREATE DATABASE "${source}"`);
  admin(`CREATE DATABASE "${target}"`);
  step('databases', { source, target });

  psql(source, await readFile('drizzle/pg/0001_initial.sql', 'utf8'));
  const tables = psql(source, digestQuery).split('\n').filter(Boolean).length;
  step('schema', { tables });

  psql(source, `INSERT INTO workspaces(id,name,owner_user_id,created) VALUES ('ws-a','A','u1','2026-12-03T00:00:00Z'),('ws-b','B','u2','2026-12-03T00:00:00Z');
    INSERT INTO records(id,owner,kind,data,updated) SELECT 'r-'||g,'ws-'||CASE WHEN g%2=0 THEN 'a' ELSE 'b' END,'aircraft',jsonb_build_object('name','A6-'||g,'hours',100+g),'2026-12-03T00:00:00Z' FROM generate_series(1,20) g;
    INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT 'p-'||g,'ws-a','task','T-'||g,'approved',jsonb_build_object('reference','T-'||g,'_revision',1),'e'||g,'u1','2026-12-03T00:00:00Z','2026-12-03T00:00:00Z' FROM generate_series(1,10) g;
    INSERT INTO audit(id,owner,action,created) SELECT 'a-'||g,'ws-a','seed '||g,'2026-12-03T00:00:00Z' FROM generate_series(1,5) g;`);
  const before = await digest(source);
  const rows = Object.values(before).reduce((sum, t) => sum + t.count, 0);
  if (before.records.count !== 20 || before.planning_items.count !== 10 || before.audit.count !== 5) throw Error('seed row counts are not what the drill expects');
  step('seed', { rows, tables: Object.keys(before).length });

  execFileSync('pg_dump', ['-w', '--format=custom', '--no-owner', '--no-privileges', '--file', dump, url(source)], { stdio: 'pipe' });
  const size = (await stat(dump)).size;
  if (!size) throw Error('dump file is empty');
  step('dump', { file: path.basename(dump), bytes: size });

  execFileSync('pg_restore', ['-w', '--no-owner', '--no-privileges', '--exit-on-error', '--dbname', url(target), dump], { stdio: 'pipe' });
  const after = await digest(target);
  step('restore', { tables: Object.keys(after).length });

  const differences = [];
  for (const table of Object.keys(before)) {
    if (!after[table]) differences.push(`${table}: missing after restore`);
    else if (before[table].count !== after[table].count) differences.push(`${table}: ${before[table].count} -> ${after[table].count} rows`);
    else if (before[table].digest !== after[table].digest) differences.push(`${table}: content digest changed`);
  }
  for (const table of Object.keys(after)) if (!before[table]) differences.push(`${table}: unexpected table after restore`);
  if (differences.length) throw Error('restore mismatch: ' + differences.join('; '));
  step('compare', { tables: Object.keys(before).length, rows });

  // A truncated dump must fail to restore rather than silently load a partial database.
  const broken = dump + '.broken';
  const bytes = await readFile(dump);
  await writeFile(broken, bytes.subarray(0, Math.floor(bytes.length / 2)));
  admin(`DROP DATABASE IF EXISTS "${target}"`);
  admin(`CREATE DATABASE "${target}"`);
  let rejected = false;
  try {
    execFileSync('pg_restore', ['-w', '--exit-on-error', '--dbname', url(target), broken], { stdio: 'pipe' });
  } catch {
    rejected = true;
  }
  if (!rejected) throw Error('a truncated dump was accepted by pg_restore');
  step('corrupt-dump', { rejected });

  console.log(JSON.stringify({ ok: true, format: 'AeroPlan-pg-drill-v1', at: new Date().toISOString(), database: new URL(base).host, steps: report }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ ok: false, error: error.message, stderr: error.stderr?.toString?.().slice(0, 800), steps: report }, null, 2));
  process.exitCode = 1;
} finally {
  if (!keep) {
    try {
      admin(`DROP DATABASE IF EXISTS "${source}"`);
      admin(`DROP DATABASE IF EXISTS "${target}"`);
    } catch (error) {
      console.error('cleanup skipped:', error.message);
    }
  }
  await rm(work, { recursive: true, force: true });
}
