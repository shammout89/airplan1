#!/usr/bin/env node
// P1.2/E — prove the row-level security policies isolate two workspaces.
//
// Creates a scratch database, applies the PostgreSQL schema and the RLS
// provisioner, seeds two workspaces as the owner, then runs every read, write and
// update as the non-superuser application role with `app.scope` set. Each check
// raises on failure, so psql's exit status is the verdict.
//
//   DATABASE_URL=postgresql://postgres@127.0.0.1:55432/postgres node scripts/pg-rls-test.mjs
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { rlsSql } from './pg-rls.mjs';

const base = process.env.DATABASE_URL || 'postgresql://postgres@127.0.0.1:55432/postgres';
const role = process.env.AEROPLAN_DB_ROLE || 'aeroplan_app';
const database = `aeroplan_rls_${Date.now().toString(36)}`;
const work = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-rls-test-'));
const env = { ...process.env, PGCONNECT_TIMEOUT: '10', PGCLIENTENCODING: 'UTF8' };
const url = (db) => {
  const parsed = new URL(base);
  parsed.pathname = '/' + db;
  return parsed.toString();
};
const run = (sql, db = database) => {
  const file = path.join(work, `run-${Math.random().toString(36).slice(2)}.sql`);
  writeFileSync(file, sql, 'utf8');
  return execFileSync('psql', ['-w', '-v', 'ON_ERROR_STOP=1', '-tA', '-d', url(db), '-f', file], { encoding: 'utf8', env }).replace(/\r/g, '').trim();
};

const checks = [];
const expect = (sql, verdict, label) => checks.push({ label, sql: `DO $$ BEGIN IF NOT (${sql}) THEN RAISE EXCEPTION '${label}'; END IF; END $$;`, verdict });

try {
  run(`DROP DATABASE IF EXISTS "${database}"`, 'postgres');
  run(`CREATE DATABASE "${database}"`, 'postgres');
  run(await readFile('drizzle/pg/0001_initial.sql', 'utf8'));
  run(rlsSql);

  run(`INSERT INTO workspaces(id,name,owner_user_id,created) VALUES ('ws-a','A','u1','2026-12-03T00:00:00Z'),('ws-b','B','u2','2026-12-03T00:00:00Z');
    INSERT INTO records(id,owner,kind,data,updated) VALUES ('r-a1','ws-a','aircraft','{"name":"A6-AAA"}','2026-12-03T00:00:00Z'),('r-a2','ws-a','aircraft','{"name":"A6-AAB"}','2026-12-03T00:00:00Z'),('r-b1','ws-b','aircraft','{"name":"A6-BBB"}','2026-12-03T00:00:00Z');
    INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES ('p-a1','ws-a','task','T-A1','approved','{"reference":"T-A1"}','e1','u1','2026-12-03T00:00:00Z','2026-12-03T00:00:00Z'),('p-b1','ws-b','task','T-B1','approved','{"reference":"T-B1"}','e2','u2','2026-12-03T00:00:00Z','2026-12-03T00:00:00Z');
    INSERT INTO audit(id,owner,action,created) VALUES ('a-a1','ws-a','seed a','2026-12-03T00:00:00Z'),('a-b1','ws-b','seed b','2026-12-03T00:00:00Z');
    INSERT INTO members(id,workspace_id,email,user_id,role,state,created,updated) VALUES ('m-a','ws-a','a@example.test','u1','owner','active','2026-12-03T00:00:00Z','2026-12-03T00:00:00Z'),('m-b','ws-b','b@example.test','u2','owner','active','2026-12-03T00:00:00Z','2026-12-03T00:00:00Z');
    INSERT INTO ingest_tokens(id,workspace_id,label,token_hash,created_by,created) VALUES ('t-a','ws-a','A token','hash-a','u1','2026-12-03T00:00:00Z'),('t-b','ws-b','B token','hash-b','u2','2026-12-03T00:00:00Z');
    INSERT INTO ingest_rate(token_id,window_start,count) VALUES ('t-a','2026-12-03T00:00:00Z',5),('t-b','2026-12-03T00:00:00Z',7);`);

  // Build the assertion script: every statement runs as the application role.
  const scopeA = `
SET ROLE ${role};
SET app.scope = 'ws-a';
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM records;
  IF n <> 2 THEN RAISE EXCEPTION 'workspace A sees % records, expected 2', n; END IF;
  SELECT count(*) INTO n FROM records WHERE id='r-b1';
  IF n <> 0 THEN RAISE EXCEPTION 'workspace A can read workspace B records'; END IF;
  SELECT count(*) INTO n FROM planning_items;
  IF n <> 1 THEN RAISE EXCEPTION 'workspace A sees % planning items, expected 1', n; END IF;
  SELECT count(*) INTO n FROM audit;
  IF n <> 1 THEN RAISE EXCEPTION 'workspace A sees % audit rows, expected 1', n; END IF;
  SELECT count(*) INTO n FROM members;
  IF n <> 1 OR (SELECT workspace_id FROM members) <> 'ws-a' THEN RAISE EXCEPTION 'workspace A sees foreign members'; END IF;
  SELECT count(*) INTO n FROM ingest_rate;
  IF n <> 1 THEN RAISE EXCEPTION 'workspace A sees % ingest_rate rows, expected 1', n; END IF;
  SELECT count(*) INTO n FROM ingest_rate WHERE token_id='t-b';
  IF n <> 0 THEN RAISE EXCEPTION 'workspace A can read workspace B ingest_rate'; END IF;
  SELECT count(*) INTO n FROM workspaces;
  IF n <> 1 OR (SELECT id FROM workspaces) <> 'ws-a' THEN RAISE EXCEPTION 'workspace A sees foreign workspaces'; END IF;
  UPDATE records SET data = '{"name":"A6-AAA2"}' WHERE id='r-b1';
  IF FOUND THEN RAISE EXCEPTION 'workspace A updated a workspace B record'; END IF;
  UPDATE records SET data = '{"name":"A6-AAA2"}' WHERE id='r-a1';
  IF NOT FOUND THEN RAISE EXCEPTION 'workspace A cannot update its own record'; END IF;
  BEGIN
    INSERT INTO records(id,owner,kind,data,updated) VALUES ('r-x','ws-b','aircraft','{}','2026-12-03T00:00:00Z');
    RAISE EXCEPTION 'workspace A inserted a record for workspace B';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO records(id,owner,kind,data,updated) VALUES ('r-a3','ws-a','aircraft','{}','2026-12-03T00:00:00Z');
END $$;
SET ROLE ${role};
RESET app.scope;
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM records;
  IF n <> 0 THEN RAISE EXCEPTION 'a session without app.scope read % records', n; END IF;
END $$;
SET ROLE ${role};
SET app.scope = 'ws-b';
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM records;
  IF n <> 1 OR (SELECT id FROM records) <> 'r-b1' THEN RAISE EXCEPTION 'workspace B sees % records, expected only r-b1', n; END IF;
END $$;
RESET ROLE;
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM records;
  IF n <> 4 THEN RAISE EXCEPTION 'owner bypassed RLS disabled incorrectly: % records', n; END IF;
END $$;
`;
  run(scopeA);
  const seen = run(`SELECT count(*) FROM pg_policies WHERE policyname='scope_isolation'`);
  if (Number(seen) < 20) throw Error(`expected scope policies on every table, found ${seen}`);
  console.log(JSON.stringify({ ok: true, format: 'AeroPlan-pg-rls-test-v1', at: new Date().toISOString(), role, policies: Number(seen), checks: ['A reads only A', 'A cannot read B', 'A cannot update B', 'A cannot insert into B', 'no scope reads nothing', 'B reads only B', 'superuser sees all rows', 'ingest_rate isolated via ingest_tokens'] }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ ok: false, error: error.message, stderr: error.stderr?.toString?.().slice(0, 800) }, null, 2));
  process.exitCode = 1;
} finally {
  try {
    if (process.env.KEEP) console.error("kept " + database);
    else run(`DROP DATABASE IF EXISTS "${database}"`, 'postgres');
  } catch (error) {
    console.error('cleanup skipped:', error.message);
  }
  await rm(work, { recursive: true, force: true });
}
