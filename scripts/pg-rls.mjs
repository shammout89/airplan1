#!/usr/bin/env node
// P1.2/E — row-level security for the PostgreSQL schema.
//
// Every table that carries workspace ownership gets a single `scope_isolation`
// policy keyed on `current_setting('app.scope')`. The application role is not a
// superuser and does not own the tables, and FORCE ROW LEVEL SECURITY makes the
// policy apply to the owner as well, so a missing scope reads nothing instead of
// everything. `workspaces` is keyed on its primary key; every other table uses
// `workspace_id` (or `owner` for records/audit).
//
//   DATABASE_URL=postgresql://... node scripts/pg-rls.mjs
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const url = process.env.DATABASE_URL || 'postgresql://postgres@127.0.0.1:55432/postgres';
const role = process.env.AEROPLAN_DB_ROLE || 'aeroplan_app';
const work = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-rls-'));
const env = { ...process.env, PGCONNECT_TIMEOUT: '10', PGCLIENTENCODING: 'UTF8' };

export const rlsSql = `
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT t.table_name,
      CASE
        WHEN t.table_name = 'workspaces' THEN 'id'
        WHEN t.table_name = 'ingest_rate' THEN NULL
        WHEN EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema='public' AND c.table_name=t.table_name AND c.column_name='workspace_id') THEN 'workspace_id'
        WHEN EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema='public' AND c.table_name=t.table_name AND c.column_name='owner') THEN 'owner'
        ELSE NULL
      END AS scope_column
    FROM information_schema.tables t
    WHERE t.table_schema='public' AND t.table_type='BASE TABLE'
  LOOP
    IF r.scope_column IS NULL AND r.table_name <> 'ingest_rate' THEN
      RAISE EXCEPTION 'table % has no workspace scope column', r.table_name;
    END IF;
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', r.table_name);
    EXECUTE format('DROP POLICY IF EXISTS scope_isolation ON %I', r.table_name);
    IF r.table_name = 'ingest_rate' THEN
      EXECUTE format('CREATE POLICY scope_isolation ON %I USING (EXISTS (SELECT 1 FROM ingest_tokens t WHERE t.id = %I.token_id AND t.workspace_id = current_setting(''app.scope'', true))) WITH CHECK (EXISTS (SELECT 1 FROM ingest_tokens t WHERE t.id = %I.token_id AND t.workspace_id = current_setting(''app.scope'', true)))', r.table_name, r.table_name, r.table_name);
    ELSE
      EXECUTE format('CREATE POLICY scope_isolation ON %I USING (%I = current_setting(''app.scope'', true)) WITH CHECK (%I = current_setting(''app.scope'', true))', r.table_name, r.scope_column, r.scope_column);
    END IF;
  END LOOP;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN
    EXECUTE format('CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOBYPASSRLS', '${role}');
  END IF;
END $$;
GRANT USAGE ON SCHEMA public TO "${role}";
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "${role}";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO "${role}";
`;

const apply = (database, sql) => {
  const file = path.join(work, `rls-${Date.now()}.sql`);
  return writeFile(file, sql, 'utf8').then(() =>
    execFileSync('psql', ['-w', '-v', 'ON_ERROR_STOP=1', '-tA', '-d', database, '-f', file], { encoding: 'utf8', env }).replace(/\r/g, '').trim(),
  );
};

export { apply };

if (process.argv[1] && path.resolve(process.argv[1]).endsWith('pg-rls.mjs')) {
  try {
    apply(url, rlsSql);
    const summary = execFileSync('psql', ['-w', '-tA', '-d', url, '-f', '-'], { input: "SELECT count(*) FROM pg_policies WHERE policyname='scope_isolation';\n", encoding: 'utf8', env }).trim();
    console.log(JSON.stringify({ ok: true, role, policies: Number(summary), note: 'RLS applied to every workspace-scoped table' }));
  } catch (error) {
    console.error(JSON.stringify({ ok: false, error: error.message, stderr: error.stderr?.toString?.().slice(0, 600) }));
    process.exitCode = 1;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
