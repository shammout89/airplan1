import assert from 'node:assert/strict';
import {mkdtemp, rm, mkdir, copyFile, readdir, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';
import {runPreflight} from '../scripts/f01-f04-preflight.mjs';

const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-f01-stage-a-'));
const now = '2026-12-28T00:00:00.000Z';
const STAGE_A_TABLES = ['members','settings_versions','ingest_tokens','ingest_rate','alert_receipts','backup_catalog','restore_runs','restore_rows','write_leases','planning_mutex','recovery_control','acceptance_checks','import_batches'];
const STAGE_A_TRIGGERS = ['trg_f01_settings_previous_delete','trg_f01_settings_previous_insert','trg_f01_settings_previous_update'];
const STAGE_A_INDEXES = ['member_workspace_email','member_workspace_user','settings_scope_version','ingest_token_hash','alert_receipt','restore_run_row'];
const EXPECTED_FKS = [
  'alert_receipts.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'acceptance_checks.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'backup_catalog.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'import_batches.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'ingest_rate.token_id->ingest_tokens.id|RESTRICT|NO ACTION',
  'ingest_tokens.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'members.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'planning_mutex.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'recovery_control.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'restore_rows.run_id->restore_runs.id|RESTRICT|NO ACTION',
  'restore_rows.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'restore_runs.backup_id->backup_catalog.id|RESTRICT|NO ACTION',
  'restore_runs.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'settings_versions.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'write_leases.workspace_id->workspaces.id|RESTRICT|NO ACTION',
].sort();

let checks = 0;
let fixtureCount = 0;
const eq = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };
const ok = (value, message) => { assert.ok(value, message); checks++; };
const reject = async (action, pattern) => { await assert.rejects(action, pattern); checks++; };
const rejectSync = (action, pattern) => { assert.throws(action, pattern); checks++; };
const open = (name) => new LocalDatabase(path.join(tempRoot, `${name}.sqlite`));
const fileOf = (name) => path.join(tempRoot, `${name}.sqlite`);
const insert = (db, table, values) => {
  const columns = Object.keys(values);
  return db.sqlite.prepare(`INSERT INTO "${table}"(${columns.map((c) => `"${c}"`).join(',')}) VALUES(${columns.map(() => '?').join(',')})`).run(...columns.map((c) => values[c]));
};
const rowsOf = (db, table) => db.sqlite.prepare(`SELECT * FROM "${table}" ORDER BY rowid`).all().map((row) => ({...row}));
const snapshotRows = (db, tables = STAGE_A_TABLES) => Object.fromEntries(tables.map((table) => [table, rowsOf(db, table)]));
const schemaSnapshot = (db) => db.sqlite.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE type IN ('table','index','trigger') AND name NOT LIKE 'sqlite_%' ORDER BY type,name").all().map((row) => ({...row}));
const tableExists = (db, name) => !!db.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
const fksOf = (db) => {
  const list = [];
  for (const table of STAGE_A_TABLES) {
    for (const fk of db.sqlite.prepare(`PRAGMA foreign_key_list("${table}")`).all()) {
      list.push(`${table}.${fk.from}->${fk.table}.${fk.to}|${fk.on_delete}|${fk.on_update}`);
    }
  }
  return list.sort();
};
const indexNamesOf = (db) => Object.fromEntries(STAGE_A_TABLES.map((table) => [table, db.sqlite.prepare(`PRAGMA index_list("${table}")`).all().map((row) => row.name).sort()]));

async function legacyRoot(label, files) {
  const directory = path.join(tempRoot, `legacy-${label}-${++fixtureCount}`);
  await mkdir(path.join(directory, 'drizzle'), {recursive: true});
  await mkdir(path.join(directory, 'db', 'migrations'), {recursive: true});
  for (const file of (await readdir('drizzle')).filter((name) => /^\d+_.+\.sql$/.test(name))) {
    await copyFile(path.join('drizzle', file), path.join(directory, 'drizzle', file));
  }
  for (const file of files) await copyFile(path.join('db', 'migrations', file), path.join(directory, 'db', 'migrations', file));
  await writeFile(path.join(directory, 'db', 'migrations', 'manifest.json'), JSON.stringify({schemaVersion: 1, files}));
  return directory;
}

function seedLocalUser(db) {
  insert(db, '_local_users', {id: 'u1', email: 'u1@example.test', name: 'Synthetic owner', password: null, enabled: 1, created: now});
}

function seedWorkspace(db, scope = 'w1', owner = 'u1') {
  if (!db.sqlite.prepare('SELECT 1 FROM workspaces WHERE id=?').get(scope)) {
    insert(db, 'workspaces', {id: scope, name: `Synthetic ${scope}`, owner_user_id: owner, created: now});
  }
}

function seedStageA(db, scope = 'w1') {
  seedWorkspace(db, scope);
  insert(db, 'members', {id: `${scope}-m1`, workspace_id: scope, email: `${scope}@example.test`, user_id: 'u1', role: 'admin', state: 'active', created: now, updated: now});
  insert(db, 'settings_versions', {id: `${scope}-s1`, workspace_id: scope, kind: 'company', code: 'profile', data: '{}', previous_id: null, created_by: 'u1', created: now});
  insert(db, 'settings_versions', {id: `${scope}-s2`, workspace_id: scope, kind: 'company', code: 'profile', data: '{"revision":2}', previous_id: `${scope}-s1`, created_by: 'u1', created: now});
  insert(db, 'settings_versions', {id: `${scope}-s3`, workspace_id: scope, kind: 'company', code: 'profile', data: '{"revision":3}', previous_id: '', created_by: 'u1', created: now});
  insert(db, 'ingest_tokens', {id: `${scope}-tok1`, workspace_id: scope, label: 'Synthetic token', token_hash: 'a'.repeat(64), created_by: 'u1', created: now, expires_at: null});
  insert(db, 'ingest_rate', {token_id: `${scope}-tok1`, window_start: now, count: 1});
  insert(db, 'alert_receipts', {id: `${scope}-ar1`, workspace_id: scope, user_id: 'u1', fingerprint: 'fp1', created: now});
  insert(db, 'backup_catalog', {id: `${scope}-bk1`, workspace_id: scope, storage_key: `backups/${scope}/bk1.json`, digest: 'b'.repeat(64), manifest: '{}', created_by: 'u1', created: now});
  insert(db, 'restore_runs', {id: `${scope}-run1`, workspace_id: scope, backup_id: `${scope}-bk1`, state: 'verified', report: '{}', created_by: 'u1', created: now, updated: now});
  insert(db, 'restore_rows', {id: `${scope}-rr1`, workspace_id: scope, run_id: `${scope}-run1`, table_name: 'records', row_id: 'r1', payload: '{}'});
  insert(db, 'write_leases', {id: `${scope}-wl1`, workspace_id: scope, actor: 'u1', created: now});
  insert(db, 'planning_mutex', {workspace_id: scope, version: 'v1'});
  insert(db, 'recovery_control', {workspace_id: scope, mode: 'maintenance', epoch: 'initial', updated: now});
  insert(db, 'acceptance_checks', {id: `${scope}-ac1`, workspace_id: scope, case_id: 'case-1', release: '0.72.0', data: '{}', tester: 'SYNTHETIC', created: now});
  insert(db, 'import_batches', {id: `${scope}-ib1`, workspace_id: scope, kind: 'aircraft', state: 'committed', data: '{}', etag: 'etag-1', created_by: 'u1', created: now, updated: now});
}

const legacy75 = await legacyRoot('075', ['0.73.0_triggers.sql', '0.74.0_ad_compliance_history.sql', '0.75.0_auth_baseline.sql']);
const legacy74 = await legacyRoot('074', ['0.73.0_triggers.sql', '0.74.0_ad_compliance_history.sql']);

try {
  // 1. Fresh database: all migrations, exact FKs/indexes/triggers, ledger, no-op, preflight.
  const fresh = open('fresh');
  try {
    const drizzleCount = (await readdir('drizzle')).filter((name) => /^\d+_.+\.sql$/.test(name)).length;
    const sqlCount = (await readdir('db/migrations')).filter((name) => /^[0-9.]+_.+\.sql$/.test(name)).length;
    eq(await migrate(fresh, process.cwd()), drizzleCount + sqlCount, 'fresh database applies every migration including 0.76.0');
    eq(fresh.sqlite.prepare("SELECT count(*) AS n FROM _local_migrations WHERE name='sql:0.76.0_f01_foreign_keys_core.sql'").get().n, 1, '0.76.0 ledger row exists');
    eq(await migrate(fresh, process.cwd()), 0, 'second migrate is a no-op');
    eq(fksOf(fresh), EXPECTED_FKS, 'fresh database has the 15 approved RESTRICT foreign keys');
    for (const index of STAGE_A_INDEXES) ok(!!fresh.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name=?").get(index), `index ${index} exists after rebuild`);
    eq(fresh.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name LIKE 'trg_f01_settings_previous_%' ORDER BY name").all().map((row) => row.name), STAGE_A_TRIGGERS, 'three settings_versions previous_id triggers exist');
    eq(fresh.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE '_f01_new_%'").all(), [], 'no rebuild staging tables remain');
    eq(fresh.sqlite.prepare('PRAGMA foreign_key_check').all(), [], 'foreign_key_check is clean');
    const preflight = runPreflight(fileOf('fresh'));
    eq(preflight.summary.totalChecks, 61, 'preflight exposes 61 checks');
    eq(preflight.ok, true, 'preflight passes on a fresh migrated database');
    eq(preflight.summary.blockingFindings, 0, 'fresh database has zero blocking preflight findings');
  } finally { fresh.close(); }

  // 2. Upgrade from a populated 0.75.0 database: rows preserved exactly, constraints applied once.
  const up75 = open('upgrade-075');
  try {
    await migrate(up75, legacy75);
    seedLocalUser(up75);
    seedStageA(up75);
    const beforePreflight = runPreflight(fileOf('upgrade-075'));
    eq(beforePreflight.ok, true, 'pre-migration preflight passes on populated 0.75.0 fixture');
    eq(beforePreflight.summary.blockingFindings, 0, 'pre-migration fixture has no blocking findings');
    const beforeRows = snapshotRows(up75);
    const beforeIndexes = indexNamesOf(up75);
    const beforeLedger = up75.sqlite.prepare('SELECT count(*) AS n FROM _local_migrations').get().n;
    eq(fksOf(up75), [], '0.75.0 fixture starts with no FKs on Stage A tables');
    const up75Pending = (await readdir('db/migrations')).filter((name) => /^[0-9.]+_.+\.sql$/.test(name) && !['0.73.0_triggers.sql','0.74.0_ad_compliance_history.sql','0.75.0_auth_baseline.sql'].includes(name)).length;
    eq(await migrate(up75, process.cwd()), up75Pending, '0.75.0 database applies every later SQL migration, including 0.76.0');
    eq(up75.sqlite.prepare('SELECT count(*) AS n FROM _local_migrations').get().n, beforeLedger + up75Pending, 'later SQL ledger rows are added');
    eq(up75.sqlite.prepare("SELECT count(*) AS n FROM _local_migrations WHERE name='sql:0.76.0_f01_foreign_keys_core.sql'").get().n, 1, '0.76.0 ledger row exists after upgrade');
    eq(fksOf(up75), EXPECTED_FKS, 'upgraded database has all 15 FKs');
    eq(indexNamesOf(up75), beforeIndexes, 'all Stage A index names are preserved');
    eq(snapshotRows(up75), beforeRows, 'all Stage A rows are preserved byte-for-byte');
    eq(up75.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name LIKE 'trg_f01_settings_previous_%' ORDER BY name").all().map((row) => row.name), STAGE_A_TRIGGERS, 'upgrade adds the settings_versions triggers');
    eq(up75.sqlite.prepare('PRAGMA foreign_key_check').all(), [], 'upgraded database passes foreign_key_check');
    const afterPreflight = runPreflight(fileOf('upgrade-075'));
    eq(afterPreflight.ok, true, 'post-migration preflight passes');
    eq(afterPreflight.summary.blockingFindings, 0, 'post-migration preflight has zero blocking findings');
    eq(await migrate(up75, process.cwd()), 0, 'upgraded database re-run is a no-op');
  } finally { up75.close(); }

  // 3. Upgrade from a populated 0.74.0 database (pre-F-09, like the local sample).
  const up74 = open('upgrade-074');
  try {
    await migrate(up74, legacy74);
    seedStageA(up74);
    ok(!tableExists(up74, '_local_users'), '0.74.0 fixture has no auth tables yet');
    const beforeRows = snapshotRows(up74);
    const up74Pending = (await readdir('db/migrations')).filter((name) => /^[0-9.]+_.+\.sql$/.test(name) && !['0.73.0_triggers.sql','0.74.0_ad_compliance_history.sql'].includes(name)).length;
    eq(await migrate(up74, process.cwd()), up74Pending, '0.74.0 database applies every later SQL migration, including 0.75.0 and 0.76.0');
    const up74Ledger = up74.sqlite.prepare('SELECT name FROM _local_migrations ORDER BY name').all().map((row) => row.name).filter((name) => name === 'sql:0.75.0_auth_baseline.sql' || name === 'sql:0.76.0_f01_foreign_keys_core.sql');
    eq(up74Ledger, ['sql:0.75.0_auth_baseline.sql','sql:0.76.0_f01_foreign_keys_core.sql'], 'the 0.75.0 and 0.76.0 SQL migrations are recorded');
    eq(fksOf(up74), EXPECTED_FKS, '0.74.0 upgrade gets all 15 FKs');
    eq(snapshotRows(up74), beforeRows, '0.74.0 upgrade keeps every Stage A row');
    ok(tableExists(up74, '_local_users'), '0.74.0 upgrade adds auth baseline tables');
    seedLocalUser(up74);
    const preflight = runPreflight(fileOf('upgrade-074'));
    eq(preflight.ok, true, '0.74.0 upgraded fixture passes preflight after adding the local user row');
    eq(await migrate(up74, process.cwd()), 0, '0.74.0 upgraded database re-run is a no-op');
  } finally { up74.close(); }

  // 4. Orphan rows fail the migration and roll back every table, index, trigger, and the ledger row.
  const orphanCases = [
    ['members-workspace', "INSERT INTO members VALUES('m-orphan','w-missing','orphan@example.test',NULL,'planner','active',?,?)", [now, now]],
    ['settings-workspace', "INSERT INTO settings_versions VALUES('s-orphan','w-missing','company','profile','{}',NULL,'u1',?)", [now]],
    ['ingest-rate-token', "INSERT INTO ingest_rate VALUES('missing-token',?,1)", [now]],
    ['restore-run-backup', "INSERT INTO restore_runs VALUES('run-orphan','w1','missing-backup','failed','{}','u1',?,?)", [now, now]],
    ['restore-row-run', "INSERT INTO restore_rows VALUES('rr-orphan','w1','missing-run','records','r2','{}')", []],
    ['import-batch-workspace', "INSERT INTO import_batches VALUES('ib-orphan','w-missing','aircraft','committed','{}','etag','u1',?,?)", [now, now]],
  ];
  for (const [name, sql, args] of orphanCases) {
    const db = open(`rollback-${name}`);
    try {
      await migrate(db, legacy75);
      seedLocalUser(db);
      seedStageA(db);
      db.sqlite.prepare(sql).run(...args);
      const beforeRows = snapshotRows(db);
      const beforeSchema = schemaSnapshot(db);
      const beforeLedger = db.sqlite.prepare('SELECT count(*) AS n FROM _local_migrations').get().n;
      await reject(() => migrate(db, process.cwd()), /FOREIGN KEY constraint failed/);
      eq(db.sqlite.prepare("SELECT count(*) AS n FROM _local_migrations WHERE name='sql:0.76.0_f01_foreign_keys_core.sql'").get().n, 0, `${name}: no 0.76.0 ledger row after rollback`);
      eq(db.sqlite.prepare('SELECT count(*) AS n FROM _local_migrations').get().n, beforeLedger, `${name}: ledger count is unchanged after rollback`);
      eq(snapshotRows(db), beforeRows, `${name}: all Stage A rows roll back unchanged`);
      eq(schemaSnapshot(db), beforeSchema, `${name}: schema rolls back unchanged`);
    } finally { db.close(); }
  }

  // 5. Legacy dangling settings_versions.previous_id is detected by preflight before migration.
  const legacyDirty = open('legacy-settings-dangling');
  try {
    await migrate(legacyDirty, legacy75);
    seedLocalUser(legacyDirty);
    seedWorkspace(legacyDirty);
    insert(legacyDirty, 'settings_versions', {id: 's-dangling', workspace_id: 'w1', kind: 'company', code: 'profile', data: '{}', previous_id: 'missing-previous', created_by: 'u1', created: now});
    const report = runPreflight(fileOf('legacy-settings-dangling'));
    eq(report.ok, false, 'preflight fails when previous_id is dangling');
    const finding = report.checks.find((row) => row.id === 'settings_previous');
    eq(finding.status, 'blocked', 'settings_previous is reported as blocked');
    eq(finding.count, 1, 'settings_previous reports one dangling row');
  } finally { legacyDirty.close(); }

  // 6. Foreign key and trigger behavior on a fresh migrated database.
  const constraints = open('constraints');
  try {
    await migrate(constraints, process.cwd());
    seedLocalUser(constraints);
    seedStageA(constraints, 'w1');
    seedWorkspace(constraints, 'w2');
    eq(runPreflight(fileOf('constraints')).ok, true, 'constraint fixture passes preflight before negative cases');

    const missingWorkspaceRows = [
      ['members', {id: 'm-miss', workspace_id: 'w-missing', email: 'miss@example.test', user_id: null, role: 'planner', state: 'active', created: now, updated: now}],
      ['settings_versions', {id: 's-miss', workspace_id: 'w-missing', kind: 'company', code: 'profile', data: '{}', previous_id: null, created_by: 'u1', created: now}],
      ['ingest_tokens', {id: 'tok-miss', workspace_id: 'w-missing', label: 'Missing', token_hash: 'c'.repeat(64), created_by: 'u1', created: now}],
      ['alert_receipts', {id: 'ar-miss', workspace_id: 'w-missing', user_id: 'u1', fingerprint: 'fp-miss', created: now}],
      ['backup_catalog', {id: 'bk-miss', workspace_id: 'w-missing', storage_key: 'backups/miss.json', digest: 'd'.repeat(64), manifest: '{}', created_by: 'u1', created: now}],
      ['restore_runs', {id: 'run-miss', workspace_id: 'w-missing', backup_id: 'w1-bk1', state: 'staging', report: '{}', created_by: 'u1', created: now, updated: now}],
      ['restore_rows', {id: 'rr-miss', workspace_id: 'w-missing', run_id: 'w1-run1', table_name: 'records', row_id: 'r-miss', payload: '{}'}],
      ['write_leases', {id: 'wl-miss', workspace_id: 'w-missing', actor: 'u1', created: now}],
      ['planning_mutex', {workspace_id: 'w-missing', version: 'v-miss'}],
      ['recovery_control', {workspace_id: 'w-missing', mode: 'open', epoch: 'x', updated: now}],
      ['acceptance_checks', {id: 'ac-miss', workspace_id: 'w-missing', case_id: 'case-miss', release: '0.72.0', data: '{}', tester: 'SYNTHETIC', created: now}],
      ['import_batches', {id: 'ib-miss', workspace_id: 'w-missing', kind: 'aircraft', state: 'committed', data: '{}', etag: 'etag-miss', created_by: 'u1', created: now, updated: now}],
    ];
    for (const [table, values] of missingWorkspaceRows) {
      rejectSync(() => insert(constraints, table, values), /FOREIGN KEY constraint failed/);
      ok(rowsOf(constraints, table).every((row) => row.workspace_id !== 'w-missing'), `${table} rejects a missing workspace`);
    }
    rejectSync(() => insert(constraints, 'ingest_rate', {token_id: 'missing-token', window_start: now, count: 1}), /FOREIGN KEY constraint failed/);
    rejectSync(() => insert(constraints, 'restore_runs', {id: 'run-miss2', workspace_id: 'w1', backup_id: 'missing-backup', state: 'staging', report: '{}', created_by: 'u1', created: now, updated: now}), /FOREIGN KEY constraint failed/);
    rejectSync(() => insert(constraints, 'restore_rows', {id: 'rr-miss2', workspace_id: 'w1', run_id: 'missing-run', table_name: 'records', row_id: 'r-miss2', payload: '{}'}), /FOREIGN KEY constraint failed/);

    rejectSync(() => constraints.sqlite.prepare("DELETE FROM workspaces WHERE id='w1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => constraints.sqlite.prepare("DELETE FROM backup_catalog WHERE id='w1-bk1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => constraints.sqlite.prepare("DELETE FROM restore_runs WHERE id='w1-run1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => constraints.sqlite.prepare("DELETE FROM ingest_tokens WHERE id='w1-tok1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => constraints.sqlite.prepare("UPDATE workspaces SET id='w1-moved' WHERE id='w1'").run(), /FOREIGN KEY constraint failed/);
    eq(rowsOf(constraints, 'workspaces').map((row) => row.id).sort(), ['w1', 'w2'], 'RESTRICT keeps the workspace rows');
    eq(rowsOf(constraints, 'restore_runs').length, 1, 'RESTRICT keeps the restore run row');
    eq(rowsOf(constraints, 'restore_rows').length, 1, 'RESTRICT keeps the restore row');
    eq(rowsOf(constraints, 'ingest_tokens').length, 1, 'RESTRICT keeps the ingest token row');

    // D5: user_id columns accept runtime-specific identities without a _local_users FK.
    insert(constraints, 'members', {id: 'm-external', workspace_id: 'w2', email: 'external@example.test', user_id: 'external-runtime-user', role: 'viewer', state: 'active', created: now, updated: now});
    insert(constraints, 'alert_receipts', {id: 'ar-external', workspace_id: 'w2', user_id: 'external-runtime-user', fingerprint: 'fp-external', created: now});
    eq(rowsOf(constraints, 'members').some((row) => row.user_id === 'external-runtime-user'), true, 'members.user_id has no _local_users FK');
    eq(rowsOf(constraints, 'alert_receipts').some((row) => row.user_id === 'external-runtime-user'), true, 'alert_receipts.user_id has no _local_users FK');

    // settings_versions.previous_id triggers: same workspace, not self, delete protection (D2 Option A).
    const insertSetting = (id, scope, previous) => insert(constraints, 'settings_versions', {id, workspace_id: scope, kind: 'company', code: 'profile', data: '{}', previous_id: previous, created_by: 'u1', created: now});
    rejectSync(() => insertSetting('s-bad', 'w1', 'missing'), /settings_versions\.previous_id/);
    rejectSync(() => insertSetting('s-cross', 'w2', 'w1-s1'), /settings_versions\.previous_id/);
    insertSetting('w1-s4', 'w1', 'w1-s2');
    eq(rowsOf(constraints, 'settings_versions').some((row) => row.id === 'w1-s4' && row.previous_id === 'w1-s2'), true, 'valid previous_id in the same workspace is accepted');
    rejectSync(() => constraints.sqlite.prepare("UPDATE settings_versions SET previous_id='w1-s4' WHERE id='w1-s4'").run(), /settings_versions\.previous_id/);
    rejectSync(() => constraints.sqlite.prepare("UPDATE settings_versions SET previous_id='missing' WHERE id='w1-s4'").run(), /settings_versions\.previous_id/);
    rejectSync(() => constraints.sqlite.prepare("UPDATE settings_versions SET id='w1-s1-moved' WHERE id='w1-s1'").run(), /settings_versions\.previous_id/);
    rejectSync(() => constraints.sqlite.prepare("DELETE FROM settings_versions WHERE id='w1-s1'").run(), /referenced by a newer version/);
    constraints.sqlite.prepare("UPDATE settings_versions SET previous_id='w1-s1' WHERE id='w1-s4'").run();
    eq(rowsOf(constraints, 'settings_versions').find((row) => row.id === 'w1-s4').previous_id, 'w1-s1', 'valid previous_id update is accepted');
    constraints.sqlite.prepare("DELETE FROM settings_versions WHERE id='w1-s3'").run();
    eq(rowsOf(constraints, 'settings_versions').some((row) => row.id === 'w1-s3'), false, 'unreferenced version with blank previous_id can be deleted');
    eq(constraints.sqlite.prepare('PRAGMA foreign_key_check').all(), [], 'constraint fixture remains FK-clean');
  } finally { constraints.close(); }

  console.log(`${checks} F-01 Stage A checks passed: fresh/0.74/0.75 migrations, 15 RESTRICT FKs, indexes/triggers, row preservation, orphan rollback, D5 user links, and settings previous_id trigger behavior.`);
} finally {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await rm(tempRoot, {recursive: true, force: true});
      break;
    } catch (error) {
      if (attempt === 5) throw error;
      if (typeof globalThis.Bun?.gc === 'function') globalThis.Bun.gc(true);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
}
