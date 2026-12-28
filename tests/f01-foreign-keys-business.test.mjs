import assert from 'node:assert/strict';
import {mkdtemp, rm, mkdir, copyFile, readdir, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';
import {runPreflight} from '../scripts/f01-f04-preflight.mjs';

const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-f01-stage-b-'));
const now = '2026-12-28T00:00:00.000Z';
const STAGE_B_TABLES = ['records','flights','accomplishments','planning_items','extension_items','program_revisions','corrections','effective_values','counter_versions','document_versions','approval_bindings'];
const STAGE_B_INDEXES = ['records_scope_kind','records_aircraft_name','records_aircraft_identity','records_task_aircraft','records_task_status','flight_reference','flight_departure','flights_scope_departure','accomplishment_workspace_task','planning_workspace_kind_code','planning_scope_kind','planning_component_aircraft','extension_code','extension_scope_state','extension_program_definition_idx','extension_task_lookup','aircraft_reference_name','aircraft_reference_code','program_workspace_code_revision','corrections_priority','corrections_effective_as_of','corrections_superseded_by','effective_target','counter_version_correction','counter_version_asof','counter_version_component','counter_version_reversal','document_revision','approval_attempt'];
const RECREATED_TRIGGERS = ['trg_component_identity_insert','trg_planning_component_identity_insert','trg_planning_component_identity_update','trg_one_active_install','trg_no_overlap_install','trg_valid_install_dates','trg_history_immutable_update','trg_history_immutable_delete','trg_applicability_invariants','trg_applicability_invariants_update','trg_component_status_install','trg_evidence_exception_no_update','trg_evidence_exception_no_delete','trg_ad_compliance_history_immutable_update','trg_ad_compliance_history_immutable_delete'];
const NEW_TRIGGERS = ['trg_f01_records_kind_guard','trg_f01_flights_aircraft_insert','trg_f01_flights_aircraft_update','trg_f01_accomplishments_task_insert','trg_f01_accomplishments_task_update','trg_f01_counter_aircraft_insert','trg_f01_counter_aircraft_update','trg_f01_counter_component_insert','trg_f01_counter_component_update','trg_f01_counter_reverses_insert','trg_f01_counter_reverses_update','trg_f01_counter_reverses_delete'];
const EXPECTED_B_FKS = [
  'records.owner->workspaces.id|RESTRICT|NO ACTION',
  'flights.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'flights.aircraft_id->records.id|RESTRICT|NO ACTION',
  'accomplishments.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'accomplishments.task_id->records.id|RESTRICT|NO ACTION',
  'planning_items.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'extension_items.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'program_revisions.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'corrections.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'effective_values.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'effective_values.version->corrections.id|RESTRICT|NO ACTION',
  'counter_versions.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'counter_versions.aircraft_id->records.id|RESTRICT|NO ACTION',
  'counter_versions.correction_id->corrections.id|RESTRICT|NO ACTION',
  'counter_versions.component_id->planning_items.id|RESTRICT|NO ACTION',
  'document_versions.workspace_id->workspaces.id|RESTRICT|NO ACTION',
  'approval_bindings.workspace_id->workspaces.id|RESTRICT|NO ACTION',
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
const rowsOf = (db, table) => db.sqlite.prepare(`SELECT * FROM "${table}" ORDER BY id`).all().map((row) => ({...row}));
const snapshotRows = (db, tables = STAGE_B_TABLES) => Object.fromEntries(tables.map((table) => [table, rowsOf(db, table)]));
const schemaSnapshot = (db) => db.sqlite.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE type IN ('table','index','trigger') AND name NOT LIKE 'sqlite_%' ORDER BY type,name").all().map((row) => ({...row}));
const tableExists = (db, name) => !!db.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
const fksOf = (db) => {
  const list = [];
  for (const table of STAGE_B_TABLES) {
    for (const fk of db.sqlite.prepare(`PRAGMA foreign_key_list("${table}")`).all()) {
      list.push(`${table}.${fk.from}->${fk.table}.${fk.to}|${fk.on_delete}|${fk.on_update}`);
    }
  }
  return list.sort();
};
const allFkCount = (db) => db.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_local_%'").all().reduce((n, table) => n + db.sqlite.prepare(`PRAGMA foreign_key_list("${table.name}")`).all().length, 0);
const indexNamesOf = (db) => Object.fromEntries(STAGE_B_TABLES.map((table) => [table, db.sqlite.prepare(`PRAGMA index_list("${table}")`).all().map((row) => row.name).sort()]));
const triggerNames = (db) => db.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name").all().map((row) => row.name);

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

function seedWorkspace(db, scope = 'w1') {
  if (!db.sqlite.prepare('SELECT 1 FROM workspaces WHERE id=?').get(scope)) {
    insert(db, 'workspaces', {id: scope, name: `Synthetic ${scope}`, owner_user_id: 'u1', created: now});
  }
}

function addCorrection(db, id, scope = 'w1') {
  insert(db, 'corrections', {id, workspace_id: scope, kind: 'counters', target_id: `${scope}-ac1`, state: 'approved', data: '{}', etag: `etag-${id}`, modified_by: 'u1', created: now, updated: now});
}

function seedBusiness(db, scope = 'w1') {
  seedWorkspace(db, scope);
  insert(db, 'records', {id: `${scope}-ac1`, owner: scope, kind: 'aircraft', data: '{"name":"SYN-A","fleetStatus":"in_service"}', updated: now});
  insert(db, 'records', {id: `${scope}-tk1`, owner: scope, kind: 'task', data: '{"name":"SYN-T","aircraftId":"' + scope + '-ac1","status":"open"}', updated: now});
  insert(db, 'planning_items', {id: `${scope}-cp1`, workspace_id: scope, kind: 'component', code: 'SYN-PN|SYN-SN', state: 'approved', data: '{"partNumber":"SYN-PN","serialNumber":"SYN-SN"}', etag: 'etag-cp1', modified_by: 'u1', created: now, updated: now});
  insert(db, 'planning_items', {id: `${scope}-pk1`, workspace_id: scope, kind: 'package', code: 'SYN-PK1', state: 'approved', data: '{}', etag: 'etag-pk1', modified_by: 'u1', created: now, updated: now});
  addCorrection(db, `${scope}-co1`, scope);
  addCorrection(db, `${scope}-co2`, scope);
  addCorrection(db, `${scope}-co3`, scope);
  for (const suffix of [4, 5, 6, 7, 8]) addCorrection(db, `${scope}-co${suffix}`, scope);
  insert(db, 'program_revisions', {id: `${scope}-pr1`, workspace_id: scope, code: 'SYN-P1', revision: '1', state: 'approved', data: '{}', etag: 'etag-pr1', modified_by: 'u1', created: now, updated: now});
  insert(db, 'extension_items', {id: `${scope}-ex1`, workspace_id: scope, kind: 'document', code: 'SYN-D1', state: 'approved', data: '{}', etag: 'etag-ex1', modified_by: 'u1', created: now, updated: now});
  insert(db, 'document_versions', {id: `${scope}-dv1`, workspace_id: scope, document_id: `${scope}-ex1`, revision: '01', storage_key: `documents/${scope}/x`, file_name: 'synthetic.txt', content_type: 'text/plain', size: '4', digest: 'a'.repeat(64), note: 'SYNTHETIC', uploaded_by: 'u1', published: now, created: now});
  insert(db, 'approval_bindings', {id: `${scope}-ab1`, workspace_id: scope, entity: 'task', target_id: `${scope}-tk1`, source_etag: 'etag-1', data: '{}', created: now});
  insert(db, 'flights', {id: `${scope}-fl1`, workspace_id: scope, aircraft_id: `${scope}-ac1`, reference: 'SYN-FL1', departure: now, data: '{}', posted_by: 'u1', created: now});
  insert(db, 'accomplishments', {id: `${scope}-ap1`, workspace_id: scope, task_id: `${scope}-tk1`, state: 'approved', data: '{}', etag: 'etag-ap1', modified_by: 'u1', created: now, updated: now});
  insert(db, 'effective_values', {id: `${scope}-ev1`, workspace_id: scope, kind: 'flight', target_id: `${scope}-fl1`, version: `${scope}-co1`, data: '{}'});
  insert(db, 'counter_versions', {id: `${scope}-cv1`, workspace_id: scope, aircraft_id: `${scope}-ac1`, correction_id: `${scope}-co1`, effective_as_of: now, delta_hours: 1, delta_cycles: 1, hours_after: null, cycles_after: null, created: now, component_id: null, target_kind: 'aircraft', reverses: null});
  insert(db, 'counter_versions', {id: `${scope}-cv2`, workspace_id: scope, aircraft_id: `${scope}-ac1`, correction_id: `${scope}-co2`, effective_as_of: now, delta_hours: -1, delta_cycles: -1, hours_after: null, cycles_after: null, created: now, component_id: null, target_kind: 'aircraft', reverses: `${scope}-cv1`});
  insert(db, 'counter_versions', {id: `${scope}-cv3`, workspace_id: scope, aircraft_id: `${scope}-ac1`, correction_id: `${scope}-co3`, effective_as_of: now, delta_hours: 1, delta_cycles: 1, hours_after: null, cycles_after: null, created: now, component_id: `${scope}-cp1`, target_kind: 'component', reverses: null});
}

const legacy76 = await legacyRoot('076', ['0.73.0_triggers.sql', '0.74.0_ad_compliance_history.sql', '0.75.0_auth_baseline.sql', '0.76.0_f01_foreign_keys_core.sql']);
const legacy74 = await legacyRoot('074', ['0.73.0_triggers.sql', '0.74.0_ad_compliance_history.sql']);

try {
  // 1. Fresh database: 0.77.0 applies once, all Stage B objects exist, preflight stays clean.
  const fresh = open('fresh');
  try {
    const drizzleCount = (await readdir('drizzle')).filter((name) => /^\d+_.+\.sql$/.test(name)).length;
    const sqlCount = (await readdir('db/migrations')).filter((name) => /^[0-9.]+_.+\.sql$/.test(name)).length;
    eq(await migrate(fresh, process.cwd()), drizzleCount + sqlCount, 'fresh database applies every migration including 0.77.0');
    eq(fresh.sqlite.prepare("SELECT count(*) AS n FROM _local_migrations WHERE name='sql:0.77.0_f01_foreign_keys_business.sql'").get().n, 1, '0.77.0 ledger row exists');
    eq(await migrate(fresh, process.cwd()), 0, 'second migrate is a no-op');
    eq(allFkCount(fresh), 32, 'fresh database has 32 RESTRICT foreign keys (15 Stage A + 17 Stage B)');
    eq(fksOf(fresh), EXPECTED_B_FKS, 'fresh database has the 17 approved Stage B foreign keys');
    for (const index of STAGE_B_INDEXES) ok(!!fresh.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name=?").get(index), `index ${index} exists after rebuild`);
    const triggers = triggerNames(fresh);
    for (const trigger of [...RECREATED_TRIGGERS, ...NEW_TRIGGERS]) ok(triggers.includes(trigger), `trigger ${trigger} exists`);
    ok(!triggers.includes('trg_f01_records_kind_guard_bad'), 'no unexpected guard trigger');
    eq(fresh.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE '_f01_new_%'").all(), [], 'no rebuild staging tables remain');
    eq(fresh.sqlite.prepare('PRAGMA foreign_key_check').all(), [], 'foreign_key_check is clean');
    const preflight = runPreflight(fileOf('fresh'));
    eq(preflight.summary.totalChecks, 61, 'preflight exposes 61 checks');
    eq(preflight.ok, true, 'preflight passes on a fresh migrated database');
    eq(preflight.summary.blockingFindings, 0, 'fresh database has zero blocking preflight findings');
  } finally { fresh.close(); }

  // 2. Upgrade from a populated 0.76.0 database: only 0.77.0 applies; rows, indexes and triggers are preserved.
  const up76 = open('upgrade-076');
  try {
    await migrate(up76, legacy76);
    seedLocalUser(up76);
    seedBusiness(up76);
    const beforeRows = snapshotRows(up76);
    const beforeIndexes = indexNamesOf(up76);
    const beforeLedger = up76.sqlite.prepare('SELECT count(*) AS n FROM _local_migrations').get().n;
    eq(fksOf(up76), [], '0.76.0 fixture has no FKs on Stage B tables');
    eq(await migrate(up76, process.cwd()), 1, '0.76.0 database applies only 0.77.0');
    eq(up76.sqlite.prepare('SELECT count(*) AS n FROM _local_migrations').get().n, beforeLedger + 1, 'one ledger row is added');
    eq(up76.sqlite.prepare("SELECT count(*) AS n FROM _local_migrations WHERE name='sql:0.77.0_f01_foreign_keys_business.sql'").get().n, 1, '0.77.0 ledger row exists after upgrade');
    eq(fksOf(up76), EXPECTED_B_FKS, 'upgraded database has all 17 Stage B FKs');
    eq(indexNamesOf(up76), beforeIndexes, 'all Stage B index names are preserved');
    eq(snapshotRows(up76), beforeRows, 'all Stage B rows are preserved byte-for-byte');
    const triggers = triggerNames(up76);
    for (const trigger of [...RECREATED_TRIGGERS, ...NEW_TRIGGERS]) ok(triggers.includes(trigger), `upgraded database has trigger ${trigger}`);
    eq(up76.sqlite.prepare('PRAGMA foreign_key_check').all(), [], 'upgraded database passes foreign_key_check');
    eq(await migrate(up76, process.cwd()), 0, 'upgraded database re-run is a no-op');
  } finally { up76.close(); }

  // 3. Upgrade from a populated 0.74.0 database (pre-F-09, like the local sample).
  const up74 = open('upgrade-074');
  try {
    await migrate(up74, legacy74);
    seedBusiness(up74);
    ok(!tableExists(up74, '_local_users'), '0.74.0 fixture has no auth tables yet');
    const beforeRows = snapshotRows(up74);
    const pending = (await readdir('db/migrations')).filter((name) => /^[0-9.]+_.+\.sql$/.test(name) && !['0.73.0_triggers.sql','0.74.0_ad_compliance_history.sql'].includes(name)).length;
    eq(await migrate(up74, process.cwd()), pending, '0.74.0 database applies every later SQL migration, including 0.77.0');
    eq(up74.sqlite.prepare("SELECT count(*) AS n FROM _local_migrations WHERE name='sql:0.77.0_f01_foreign_keys_business.sql'").get().n, 1, '0.77.0 ledger row exists after 0.74.0 upgrade');
    eq(fksOf(up74), EXPECTED_B_FKS, '0.74.0 upgrade gets all 17 Stage B FKs');
    eq(snapshotRows(up74), beforeRows, '0.74.0 upgrade keeps every Stage B row');
    ok(tableExists(up74, '_local_users'), '0.74.0 upgrade adds auth baseline tables');
    eq(up74.sqlite.prepare('PRAGMA foreign_key_check').all(), [], '0.74.0 upgraded database passes foreign_key_check');
    eq(await migrate(up74, process.cwd()), 0, '0.74.0 upgraded database re-run is a no-op');
  } finally { up74.close(); }

  // 4. Orphan rows fail 0.77.0 and roll back every object and ledger row.
  const orphanCases = [
    ['records-owner', () => "INSERT INTO records VALUES('r-orphan','w-missing','aircraft','{}',?)", [now]],
    ['flights-aircraft', () => "INSERT INTO flights VALUES('f-orphan','w1','missing-aircraft','SYN-ORPH','" + now + "','{}','u1',?)", [now]],
    ['accomplishments-task', () => "INSERT INTO accomplishments VALUES('a-orphan','w1','missing-task','approved','{}','etag','u1',NULL,NULL,NULL,?,?)", [now, now]],
    ['planning-workspace', () => "INSERT INTO planning_items VALUES('p-orphan','w-missing','package','ORPH','approved','{}','etag','u1',NULL,NULL,NULL,?,?)", [now, now]],
    ['extension-workspace', () => "INSERT INTO extension_items VALUES('e-orphan','w-missing','document','ORPH','approved','{}','etag','u1',NULL,NULL,NULL,?,?)", [now, now]],
    ['program-workspace', () => "INSERT INTO program_revisions VALUES('pr-orphan','w-missing','ORPH','1','approved','{}','etag','u1',NULL,NULL,NULL,?,?)", [now, now]],
    ['corrections-workspace', () => "INSERT INTO corrections(id,workspace_id,kind,target_id,state,data,etag,modified_by,created,updated) VALUES('co-orphan','w-missing','counters','x','approved','{}','etag','u1',?,?)", [now, now]],
    ['effective-version', () => "INSERT INTO effective_values VALUES('ev-orphan','w1','flight','fl-missing','missing-correction','{}')", []],
    ['document-workspace', () => "INSERT INTO document_versions VALUES('dv-orphan','w-missing','doc','01','key','f','text/plain','1','" + 'a'.repeat(64) + "','note','u1',NULL,?)", [now]],
    ['approval-workspace', () => "INSERT INTO approval_bindings VALUES('ab-orphan','w-missing','task','t','etag','{}',?)", [now]],
    ['counter-aircraft', () => "INSERT INTO counter_versions VALUES('cv-orphan','w1','missing-aircraft','w1-co4','" + now + "',1,1,NULL,NULL,?,NULL,'aircraft',NULL)", [now]],
    ['counter-correction', () => "INSERT INTO counter_versions VALUES('cv-orphan','w1','w1-ac1','missing-correction','" + now + "',1,1,NULL,NULL,?,NULL,'aircraft',NULL)", [now]],
    ['counter-component', () => "INSERT INTO counter_versions VALUES('cv-orphan','w1','w1-ac1','w1-co6','" + now + "',1,1,NULL,NULL,?, 'missing-component','component',NULL)", [now]],
  ];
  for (const [name, buildSql, args] of orphanCases) {
    const db = open(`rollback-${name}`);
    try {
      await migrate(db, legacy76);
      seedLocalUser(db);
      seedBusiness(db);
      db.sqlite.prepare(buildSql()).run(...(Array.isArray(args) ? args : []));
      const beforeRows = snapshotRows(db);
      const beforeSchema = schemaSnapshot(db);
      const beforeLedger = db.sqlite.prepare('SELECT count(*) AS n FROM _local_migrations').get().n;
      await reject(() => migrate(db, process.cwd()), /FOREIGN KEY constraint failed|must reference/);
      eq(db.sqlite.prepare("SELECT count(*) AS n FROM _local_migrations WHERE name='sql:0.77.0_f01_foreign_keys_business.sql'").get().n, 0, `${name}: no 0.77.0 ledger row after rollback`);
      eq(db.sqlite.prepare('SELECT count(*) AS n FROM _local_migrations').get().n, beforeLedger, `${name}: ledger count is unchanged after rollback`);
      eq(snapshotRows(db), beforeRows, `${name}: all Stage B rows roll back unchanged`);
      eq(schemaSnapshot(db), beforeSchema, `${name}: schema rolls back unchanged`);
    } finally { db.close(); }
  }

  // 5. Constraint and trigger behavior on a fresh migrated database.
  const db = open('constraints');
  try {
    await migrate(db, process.cwd());
    seedLocalUser(db);
    seedBusiness(db, 'w1');
    seedWorkspace(db, 'w2');
    insert(db, 'records', {id: 'w2-ac1', owner: 'w2', kind: 'aircraft', data: '{"name":"SYN-B"}', updated: now});
    addCorrection(db, 'w2-co1', 'w2');
    eq(db.sqlite.prepare('PRAGMA foreign_key_check').all(), [], 'constraint fixture is FK-clean');

    // Missing workspace / parent is rejected by real FKs.
    const missing = [
      ['records', {id: 'm-rec', owner: 'w-missing', kind: 'aircraft', data: '{}', updated: now}],
      ['flights', {id: 'm-fl', workspace_id: 'w-missing', aircraft_id: 'w1-ac1', reference: 'M1', departure: now, data: '{}', posted_by: 'u1', created: now}],
      ['accomplishments', {id: 'm-ap', workspace_id: 'w-missing', task_id: 'w1-tk1', state: 'approved', data: '{}', etag: 'e', modified_by: 'u1', created: now, updated: now}],
      ['planning_items', {id: 'm-pl', workspace_id: 'w-missing', kind: 'package', code: 'M1', state: 'approved', data: '{}', etag: 'e', modified_by: 'u1', created: now, updated: now}],
      ['extension_items', {id: 'm-ex', workspace_id: 'w-missing', kind: 'document', code: 'M1', state: 'approved', data: '{}', etag: 'e', modified_by: 'u1', created: now, updated: now}],
      ['program_revisions', {id: 'm-pr', workspace_id: 'w-missing', code: 'M1', revision: '1', state: 'approved', data: '{}', etag: 'e', modified_by: 'u1', created: now, updated: now}],
      ['corrections', {id: 'm-co', workspace_id: 'w-missing', kind: 'counters', target_id: 'x', state: 'approved', data: '{}', etag: 'e', modified_by: 'u1', created: now, updated: now}],
      ['effective_values', {id: 'm-ev', workspace_id: 'w-missing', kind: 'flight', target_id: 'x', version: 'w1-co1', data: '{}'}],
      ['document_versions', {id: 'm-dv', workspace_id: 'w-missing', document_id: 'doc', revision: '01', storage_key: 'k', file_name: 'f', content_type: 'text/plain', size: '1', digest: 'a'.repeat(64), note: 'n', uploaded_by: 'u1', created: now}],
      ['approval_bindings', {id: 'm-ab', workspace_id: 'w-missing', entity: 'task', target_id: 'x', source_etag: 'e', data: '{}', created: now}],
      ['counter_versions', {id: 'm-cv', workspace_id: 'w-missing', aircraft_id: 'w1-ac1', correction_id: 'w1-co1', effective_as_of: now, delta_hours: 1, delta_cycles: 1, created: now}],
    ];
    for (const [table, values] of missing) {
      rejectSync(() => insert(db, table, values), /FOREIGN KEY constraint failed|must reference/);
      ok(rowsOf(db, table).every((row) => (row.workspace_id ?? row.owner) !== 'w-missing'), `${table} rejects a missing workspace`);
    }
    rejectSync(() => insert(db, 'flights', {id: 'f-miss', workspace_id: 'w1', aircraft_id: 'missing-aircraft', reference: 'M2', departure: now, data: '{}', posted_by: 'u1', created: now}), /foreign key|must reference/i);
    rejectSync(() => insert(db, 'accomplishments', {id: 'a-miss', workspace_id: 'w1', task_id: 'missing-task', state: 'approved', data: '{}', etag: 'e', modified_by: 'u1', created: now, updated: now}), /foreign key|must reference/i);
    rejectSync(() => insert(db, 'effective_values', {id: 'ev-miss', workspace_id: 'w1', kind: 'flight', target_id: 'x-miss', version: 'missing-correction', data: '{}'}), /FOREIGN KEY constraint failed/);
    rejectSync(() => insert(db, 'counter_versions', {id: 'cv-miss', workspace_id: 'w1', aircraft_id: 'w1-ac1', correction_id: 'missing-correction', effective_as_of: now, delta_hours: 1, delta_cycles: 1, created: now}), /FOREIGN KEY constraint failed/);
    rejectSync(() => insert(db, 'counter_versions', {id: 'cv-miss2', workspace_id: 'w1', aircraft_id: 'w1-ac1', correction_id: 'w1-co1', component_id: 'missing-component', effective_as_of: now, delta_hours: 1, delta_cycles: 1, created: now}), /FOREIGN KEY constraint failed|component_id must reference/);

    // Kind and workspace triggers.
    rejectSync(() => insert(db, 'flights', {id: 'f-kind', workspace_id: 'w1', aircraft_id: 'w1-tk1', reference: 'M3', departure: now, data: '{}', posted_by: 'u1', created: now}), /flights\.aircraft_id must reference an aircraft record/);
    rejectSync(() => insert(db, 'flights', {id: 'f-cross', workspace_id: 'w1', aircraft_id: 'w2-ac1', reference: 'M4', departure: now, data: '{}', posted_by: 'u1', created: now}), /flights\.aircraft_id must reference an aircraft record/);
    rejectSync(() => insert(db, 'accomplishments', {id: 'a-kind', workspace_id: 'w1', task_id: 'w1-ac1', state: 'approved', data: '{}', etag: 'e', modified_by: 'u1', created: now, updated: now}), /accomplishments\.task_id must reference a task record/);
    rejectSync(() => insert(db, 'counter_versions', {id: 'cv-kind', workspace_id: 'w1', aircraft_id: 'w1-tk1', correction_id: 'w1-co4', effective_as_of: now, delta_hours: 1, delta_cycles: 1, created: now}), /counter_versions\.aircraft_id must reference an aircraft record/);
    rejectSync(() => insert(db, 'counter_versions', {id: 'cv-pkg', workspace_id: 'w1', aircraft_id: 'w1-ac1', correction_id: 'w1-co5', component_id: 'w1-pk1', effective_as_of: now, delta_hours: 1, delta_cycles: 1, created: now}), /counter_versions\.component_id must reference a component/);

    // RESTRICT deletes and referenced-parent updates fail.
    rejectSync(() => db.sqlite.prepare("DELETE FROM workspaces WHERE id='w1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => db.sqlite.prepare("DELETE FROM records WHERE id='w1-ac1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => db.sqlite.prepare("DELETE FROM records WHERE id='w1-tk1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => db.sqlite.prepare("DELETE FROM corrections WHERE id='w1-co1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => db.sqlite.prepare("DELETE FROM planning_items WHERE id='w1-cp1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => db.sqlite.prepare("UPDATE records SET id='w1-ac1-moved' WHERE id='w1-ac1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => db.sqlite.prepare("UPDATE corrections SET id='w1-co1-moved' WHERE id='w1-co1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => db.sqlite.prepare("UPDATE planning_items SET id='w1-cp1-moved' WHERE id='w1-cp1'").run(), /FOREIGN KEY constraint failed/);
    rejectSync(() => db.sqlite.prepare("UPDATE records SET kind='task' WHERE id='w1-ac1'").run(), /kind\/workspace cannot change/);
    rejectSync(() => db.sqlite.prepare("UPDATE records SET kind='aircraft' WHERE id='w1-tk1'").run(), /kind\/workspace cannot change/);
    rejectSync(() => db.sqlite.prepare("UPDATE records SET owner='w2' WHERE id='w1-ac1'").run(), /kind\/workspace cannot change|FOREIGN KEY/);
    eq(rowsOf(db, 'records').some((row) => row.id === 'w1-ac1' && row.kind === 'aircraft'), true, 'RESTRICT and guards keep the aircraft record intact');
    eq(rowsOf(db, 'corrections').some((row) => row.id === 'w1-co1'), true, 'RESTRICT keeps the correction row');

    // counter_versions.reverses self-link triggers (D2 Option A).
    const counter = (values) => ({id: 'cv-test', workspace_id: 'w1', aircraft_id: 'w1-ac1', correction_id: 'w1-co1', effective_as_of: now, delta_hours: 1, delta_cycles: 1, created: now, ...values});
    addCorrection(db, 'cv-co-1');
    addCorrection(db, 'cv-co-2');
    rejectSync(() => insert(db, 'counter_versions', counter({id: 'cv-dangling', correction_id: 'cv-co-1', reverses: 'missing-version'})), /counter_versions\.reverses/);
    rejectSync(() => insert(db, 'counter_versions', counter({id: 'cv-self', correction_id: 'cv-co-2', reverses: 'cv-self'})), /counter_versions\.reverses/);
    rejectSync(() => insert(db, 'counter_versions', counter({id: 'cv-cross', workspace_id: 'w2', aircraft_id: 'w2-ac1', correction_id: 'w2-co1', reverses: 'w1-cv1'})), /counter_versions\.reverses/);
    rejectSync(() => db.sqlite.prepare("DELETE FROM counter_versions WHERE id='w1-cv1'").run(), /referenced by a reversal row/);
    rejectSync(() => db.sqlite.prepare("UPDATE counter_versions SET id='w1-cv1-moved' WHERE id='w1-cv1'").run(), /counter_versions\.reverses/);
    rejectSync(() => db.sqlite.prepare("UPDATE counter_versions SET workspace_id='w2' WHERE id='w1-cv1'").run(), /counter_versions\.reverses|FOREIGN KEY/);
    // A valid reversal of an unreferenced component counter version, then protects its target.
    addCorrection(db, 'cv-co-3');
    insert(db, 'counter_versions', counter({id: 'cv-ok', correction_id: 'cv-co-3', reverses: 'w1-cv3', target_kind: 'component'}));
    eq(rowsOf(db, 'counter_versions').some((row) => row.id === 'cv-ok' && row.reverses === 'w1-cv3'), true, 'valid reversal in the same workspace is accepted');
    rejectSync(() => db.sqlite.prepare("UPDATE counter_versions SET reverses='missing-version' WHERE id='cv-ok'").run(), /counter_versions\.reverses/);
    rejectSync(() => db.sqlite.prepare("DELETE FROM counter_versions WHERE id='w1-cv3'").run(), /referenced by a reversal row/);
    addCorrection(db, 'cv-co-4');
    insert(db, 'counter_versions', counter({id: 'cv-blank', correction_id: 'cv-co-4', reverses: ''}));
    eq(rowsOf(db, 'counter_versions').some((row) => row.id === 'cv-blank' && row.reverses === ''), true, 'blank optional reverses remains accepted (D4)');
    db.sqlite.prepare("DELETE FROM counter_versions WHERE id='cv-blank'").run();
    eq(rowsOf(db, 'counter_versions').some((row) => row.id === 'cv-blank'), false, 'unreferenced row can be deleted');
    db.sqlite.prepare("DELETE FROM counter_versions WHERE id='cv-ok'").run();
    db.sqlite.prepare("DELETE FROM counter_versions WHERE id='w1-cv3'").run();
    eq(rowsOf(db, 'counter_versions').some((row) => row.id === 'w1-cv3'), false, 'referenced target can be deleted after its reversal row is removed');
    eq(db.sqlite.prepare('PRAGMA foreign_key_check').all(), [], 'constraint fixture remains FK-clean');
  } finally { db.close(); }

  console.log(`${checks} F-01 Stage B checks passed: fresh/0.74/0.76 migrations, 17 RESTRICT FKs, 29 preserved/new indexes, recreated and new triggers, row preservation, 13 orphan rollback cases, kind/workspace guards, RESTRICT deletes and counter_versions.reverses trigger behavior.`);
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
