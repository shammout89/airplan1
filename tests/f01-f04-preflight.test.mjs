import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';
import {runPreflight, renderReport} from '../scripts/f01-f04-preflight.mjs';

const root = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-f01-f04-preflight-'));
let checks = 0;
const ok = (value, message) => {
  assert.ok(value, message);
  checks++;
};
const eq = (actual, expected, message) => {
  assert.deepEqual(actual, expected, message);
  checks++;
};
const now = '2026-12-28T00:00:00.000Z';
const insert = (db, table, values) => {
  const columns = Object.keys(values);
  db.sqlite
    .prepare(`INSERT INTO ${table}(${columns.join(',')}) VALUES(${columns.map(() => '?').join(',')})`)
    .run(...columns.map((column) => values[column]));
};
const record = (db, id, kind, data, owner = 'w1') => insert(db, 'records', {id, owner, kind, data: JSON.stringify(data), updated: now});
const extension = (db, id, kind, code, data, workspace = 'w1', state = 'active') =>
  insert(db, 'extension_items', {
    id,
    workspace_id: workspace,
    kind,
    code,
    state,
    data: typeof data === 'string' ? data : JSON.stringify(data),
    etag: `etag-${id}`,
    modified_by: 'u1',
    created: now,
    updated: now,
  });
const documentVersion = (db, id, documentId, revision = '1', workspace = 'w1') =>
  insert(db, 'document_versions', {
    id,
    workspace_id: workspace,
    document_id: documentId,
    revision,
    storage_key: `documents/${workspace}/${id}`,
    file_name: `${id}.pdf`,
    content_type: 'application/pdf',
    size: '10',
    digest: 'a'.repeat(64),
    note: 'synthetic',
    uploaded_by: 'u1',
    published: now,
    created: now,
  });

async function seed(name) {
  const file = path.join(root, `${name}.sqlite`);
  const db = new LocalDatabase(file);
  await migrate(db, process.cwd());
  insert(db, '_local_users', {id: 'u1', email: 'u1@example.test', name: 'Synthetic owner', password: null, enabled: 1, created: now});
  insert(db, 'workspaces', {id: 'w1', name: 'Synthetic workspace', owner_user_id: 'u1', created: now});
  insert(db, 'members', {
    id: 'm1',
    workspace_id: 'w1',
    email: 'u1@example.test',
    user_id: 'u1',
    role: 'owner',
    state: 'active',
    created: now,
    updated: now,
  });
  record(db, 'ac1', 'aircraft', {
    name: 'SYN-A',
    fleetStatus: 'in_service',
    profileStatus: 'verified',
    hours: 100,
    cycles: 50,
  });
  record(db, 't1', 'task', {name: 'SYN-T', aircraftId: 'ac1', status: 'open'});
  record(db, 'cert1', 'aircraft_certificate', {aircraftId: 'ac1', certificateNumber: 'CERT-1'});
  insert(db, 'planning_items', {
    id: 'pc1',
    workspace_id: 'w1',
    kind: 'component',
    code: 'P1|S1',
    state: 'approved',
    data: JSON.stringify({partNumber: 'P1', serialNumber: 'S1'}),
    etag: 'etag-pc1',
    modified_by: 'u1',
    created: now,
    updated: now,
  });
  extension(db, 'd1', 'ad_directive', 'AD-1', {directiveNumber: 'AD-1', subject: 'Synthetic directive'});
  extension(db, 'comp1', 'ad_compliance', 'COMP-1', {
    directiveId: 'd1',
    aircraftId: 'ac1',
    applicability: 'applicable',
    status: 'compliant',
    evidenceVersionId: '',
    evidenceVersionIds: [],
  });
  extension(db, 'hist1', 'ad_compliance_history', 'HIST-1', {
    complianceId: 'comp1',
    directiveId: 'd1',
    aircraftId: 'ac1',
    componentId: null,
  }, 'w1', 'recorded');
  extension(db, 'lease1', 'lease_contract', 'LEASE-1', {aircraftId: 'ac1', attachments: []});
  extension(db, 'inv1', 'lease_invoice', 'INV-1', {aircraftId: 'ac1', contractId: 'lease1', evidenceVersionIds: []});
  extension(db, 'inc1', 'alert_incident', 'INC-1', {targetId: 'd1'});
  extension(db, 'job1', 'notification_job', 'JOB-1', {incidentId: 'inc1'});
  extension(db, 'doc1', 'document', 'DOC-1', {
    title: 'Synthetic document',
    activeVersionId: 'dv1',
    activeLinks: [{type: 'aircraft', id: 'ac1'}, {type: 'task', id: 't1'}],
  });
  documentVersion(db, 'dv1', 'doc1');
  documentVersion(db, 'dv-cert', 'ac1|ARC|cert1', '1');
  documentVersion(db, 'dv-open', 'ac1|opening_balance', '2');
  documentVersion(db, 'dv-comp', 'component|pc1', '1');
  insert(db, 'approval_bindings', {
    id: 'b1',
    workspace_id: 'w1',
    entity: 'ad_compliance',
    target_id: 'comp1',
    source_etag: 'etag-comp1',
    data: JSON.stringify({signoffs: []}),
    created: now,
  });
  insert(db, 'settings_versions', {
    id: 's1',
    workspace_id: 'w1',
    kind: 'company',
    code: 'profile',
    data: JSON.stringify({name: 'Synthetic'}),
    previous_id: null,
    created_by: 'u1',
    created: now,
  });
  insert(db, 'settings_versions', {
    id: 's2',
    workspace_id: 'w1',
    kind: 'company',
    code: 'profile',
    data: JSON.stringify({name: 'Synthetic 2'}),
    previous_id: 's1',
    created_by: 'u1',
    created: now,
  });
  insert(db, 'backup_catalog', {
    id: 'bk1',
    workspace_id: 'w1',
    storage_key: 'backups/w1/bk1.json',
    digest: 'b'.repeat(64),
    manifest: JSON.stringify({totalRows: 0}),
    created_by: 'u1',
    created: now,
  });
  insert(db, 'restore_runs', {
    id: 'run1',
    workspace_id: 'w1',
    backup_id: 'bk1',
    state: 'verified',
    report: JSON.stringify({ok: true}),
    created_by: 'u1',
    created: now,
    updated: now,
  });
  insert(db, 'restore_rows', {
    id: 'rr1',
    workspace_id: 'w1',
    run_id: 'run1',
    table_name: 'records',
    row_id: 'ac1',
    payload: JSON.stringify({id: 'ac1'}),
  });
  insert(db, 'ingest_tokens', {
    id: 'tok1',
    workspace_id: 'w1',
    label: 'Synthetic token',
    token_hash: 'c'.repeat(64),
    created_by: 'u1',
    created: now,
  });
  insert(db, 'ingest_rate', {token_id: 'tok1', window_start: now, count: 1});
  insert(db, 'alert_receipts', {id: 'ar1', workspace_id: 'w1', user_id: 'u1', fingerprint: 'fp1', created: now});
  db.close();
  return file;
}

async function dirty(file) {
  const db = new LocalDatabase(file);
  try {
    // Disable foreign keys and remove triggers only in this disposable fixture
    // so deliberately invalid rows can be inserted for the preflight detection test.
    db.sqlite.exec('PRAGMA foreign_keys=OFF');
    for (const trigger of db.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all()) {
      db.sqlite.exec(`DROP TRIGGER IF EXISTS "${String(trigger.name).replaceAll('"', '""')}"`);
    }
    for (const index of db.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='index' AND sql LIKE '%json_extract%'").all()) {
      db.sqlite.exec(`DROP INDEX IF EXISTS "${String(index.name).replaceAll('"', '""')}"`);
    }
    // F-01 relationship violations.
    insert(db, 'members', {id: 'm-orphan', workspace_id: 'w-missing', email: 'o@example.test', user_id: 'ghost-user', role: 'planner', state: 'active', created: now, updated: now});
    extension(db, 'e-orphan', 'airport', 'ORPHAN-1', {}, 'w-missing');
    record(db, 'cert-orphan', 'aircraft_certificate', {aircraftId: 'missing-ac'});
    record(db, 'ac-bad', 'aircraft', {name: 'SYN-BAD', fleetStatus: 'bad-status', profileStatus: 'bad-profile'});
    record(db, 'task-bad', 'task', {name: '', status: 'oops'});
    record(db, 'rec-bad-json', 'field', '{not json');
    extension(db, 'ext-bad-json', 'synthetic_bad', 'BAD-JSON', 'not-json');
    insert(db, 'planning_items', {
      id: 'p-bad-json',
      workspace_id: 'w1',
      kind: 'resource',
      code: 'RES-1',
      state: 'approved',
      data: 'broken-json',
      etag: 'etag-res',
      modified_by: 'u1',
      created: now,
      updated: now,
    });
    insert(db, 'flights', {
      id: 'f-orphan',
      workspace_id: 'w1',
      aircraft_id: 'missing-ac',
      reference: 'FL-1',
      departure: now,
      data: JSON.stringify({}),
      posted_by: 'u1',
      created: now,
    });
    insert(db, 'accomplishments', {
      id: 'acc-orphan',
      workspace_id: 'w1',
      task_id: 'missing-task',
      state: 'approved',
      data: JSON.stringify({}),
      etag: 'etag-acc',
      modified_by: 'u1',
      created: now,
      updated: now,
    });
    insert(db, 'counter_versions', {
      id: 'cv-orphan',
      workspace_id: 'w1',
      aircraft_id: 'missing-ac',
      correction_id: 'missing-correction',
      effective_as_of: now,
      delta_hours: 0,
      delta_cycles: 0,
      created: now,
      component_id: 'missing-component',
      reverses: 'missing-reverse',
    });
    insert(db, 'effective_values', {
      id: 'ev-orphan',
      workspace_id: 'w1',
      kind: 'completion',
      target_id: 'missing-completion',
      version: 'missing-correction',
      data: JSON.stringify({}),
    });
    insert(db, 'corrections', {
      id: 'corr-orphan',
      workspace_id: 'w1',
      kind: 'flight',
      target_id: 'missing-flight',
      state: 'draft',
      data: JSON.stringify({}),
      etag: 'etag-corr',
      modified_by: 'u1',
      created: now,
      updated: now,
    });
    insert(db, 'approval_bindings', {
      id: 'b-orphan',
      workspace_id: 'w1',
      entity: 'ad_compliance',
      target_id: 'missing-target',
      source_etag: 'etag-orphan',
      data: JSON.stringify({}),
      created: now,
    });
    insert(db, 'settings_versions', {
      id: 's-orphan',
      workspace_id: 'w1',
      kind: 'company',
      code: 'profile',
      data: JSON.stringify({}),
      previous_id: 'missing-previous',
      created_by: 'u1',
      created: now,
    });
    insert(db, 'restore_runs', {
      id: 'run-orphan',
      workspace_id: 'w1',
      backup_id: 'missing-backup',
      state: 'failed',
      report: JSON.stringify({}),
      created_by: 'u1',
      created: now,
      updated: now,
    });
    insert(db, 'restore_rows', {
      id: 'rr-orphan',
      workspace_id: 'w1',
      run_id: 'missing-run',
      table_name: 'records',
      row_id: 'x',
      payload: JSON.stringify({}),
    });
    insert(db, 'ingest_rate', {token_id: 'missing-token', window_start: now, count: 1});
    insert(db, 'alert_receipts', {id: 'ar-orphan', workspace_id: 'w1', user_id: 'missing-user', fingerprint: 'fp2', created: now});

    // F-01/F-04 JSON reference violations.
    extension(db, 'comp-orphan', 'ad_compliance', 'COMP-2', {
      directiveId: 'missing-directive',
      aircraftId: 'missing-ac',
      applicability: 'applicable',
      status: 'compliant',
      evidenceVersionId: 'missing-version',
      evidenceVersionIds: ['missing-version-2', ''],
    });
    extension(db, 'hist-orphan', 'ad_compliance_history', 'HIST-2', {
      complianceId: 'missing-compliance',
      directiveId: 'missing-directive',
      aircraftId: 'missing-ac',
      componentId: 'missing-component',
    }, 'w1', 'recorded');
    extension(db, 'lease-orphan', 'lease_contract', 'LEASE-2', {
      aircraftId: 'missing-ac',
      attachments: [{versionId: 'missing-version-3'}],
    });
    extension(db, 'inv-orphan', 'lease_invoice', 'INV-2', {
      aircraftId: 'missing-ac',
      contractId: 'missing-contract',
      evidenceVersionIds: ['missing-version-4'],
    });
    extension(db, 'inc-orphan', 'alert_incident', 'INC-2', {targetId: 'missing-target'});
    extension(db, 'job-orphan', 'notification_job', 'JOB-2', {incidentId: 'missing-incident'});
    extension(db, 'doc-orphan', 'document', 'DOC-2', {
      activeVersionId: 'missing-version-5',
      activeLinks: [{type: 'aircraft', id: 'missing-aircraft'}, {type: 'package', id: 'missing-package'}],
    });
    documentVersion(db, 'dv-orphan', 'missing-document');
    insert(db, 'acceptance_checks', {
      id: 'accept-orphan',
      workspace_id: 'w1',
      case_id: 'synthetic-case',
      release: '0.72.0',
      data: JSON.stringify({evidenceSnapshot: [{versionId: 'missing-version-6'}]}),
      tester: 'u1',
      created: now,
    });
  } catch (error) {
    throw error;
  } finally {
    db.close();
  }
}

try {
  const clean = await seed('clean');
  const beforeHash = createHash('sha256').update(await readFile(clean)).digest('hex');
  const cleanReport = runPreflight(clean);
  const afterHash = createHash('sha256').update(await readFile(clean)).digest('hex');

  ok(cleanReport.ok, 'clean synthetic database passes preflight');
  eq(cleanReport.summary.blockingFindings, 0, 'clean database has no blocking findings');
  eq(cleanReport.summary.blockingRows, 0, 'clean database has no blocking rows');
  eq(cleanReport.summary.warnings, 1, 'blank optional evidenceVersionId is reported as one warning');
  eq(cleanReport.summary.warningRows, 1, 'blank optional evidenceVersionId counts one warning row');
  eq(cleanReport.checks.length, 61, 'preflight exposes 61 checks (27 F-01 + 12 JSON roots + 7 required/enums + 14 JSON refs + 1 warning)');
  eq(cleanReport.migrations > 0, true, 'migration ledger is reported without exposing data');
  eq(beforeHash, afterHash, 'preflight leaves the database file byte-identical (read-only)');
  const rendered = renderReport(cleanReport);
  ok(rendered.includes('Preflight passed'), 'clean report renders a pass summary');
  const serialized = JSON.stringify(cleanReport);
  ok(!serialized.includes('u1@example.test') && !serialized.includes('SYN-A') && !serialized.includes('comp1'), 'report is redacted: no row values or row IDs appear');

  const dirtyFile = await seed('dirty');
  await dirty(dirtyFile);
  const dirtyReport = runPreflight(dirtyFile);
  eq(dirtyReport.ok, false, 'database with orphan and invalid rows fails preflight');
  const byId = new Map(dirtyReport.checks.map((row) => [row.id, row]));
  for (const id of [
    'members_workspace',
    'members_user',
    'workspace_scope_links',
    'certificate_aircraft',
    'flight_aircraft',
    'accomplishment_task',
    'counter_aircraft',
    'counter_correction',
    'counter_component',
    'counter_reverses',
    'effective_value_version',
    'effective_value_target',
    'correction_target',
    'approval_target',
    'settings_previous',
    'restore_row_run',
    'restore_run_backup',
    'ingest_rate_token',
    'alert_receipt_user',
    'json_root_records',
    'json_root_extension_items',
    'json_root_planning_items',
    'task_aircraft_required',
    'task_name_required',
    'task_status_enum',
    'aircraft_fleet_status_enum',
    'aircraft_profile_status_enum',
    'extension_ref_evidence_version_id',
    'extension_ref_evidence_version_ids',
    'compliance_ref_directive',
    'compliance_ref_aircraft',
    'compliance_ref_component',
    'compliance_history_ref_compliance',
    'lease_ref_aircraft',
    'lease_ref_contract',
    'lease_ref_attachments',
    'document_ref_active_version',
    'document_ref_active_links',
    'acceptance_ref_evidence_versions',
    'incident_ref_notification',
    'incident_ref_target',
    'optional_blank_evidence_version_id',
  ]) {
    const row = byId.get(id);
    ok(!!row, `check ${id} exists`);
    ok(row.count >= 1, `check ${id} detects its synthetic violation`);
  }
  eq(byId.get('members_workspace').status, 'blocked', 'blocking orphan check status is blocked');
  eq(byId.get('optional_blank_evidence_version_id').status, 'warning', 'blank optional evidenceVersionId stays a warning');
  eq(byId.get('optional_blank_evidence_version_id').blocking, false, 'warning check is not blocking');
  ok(byId.get('correction_target').count >= 1, 'polymorphic correction target is checked');
  ok(byId.get('task_aircraft_required').count >= 1, 'required task aircraftId is checked');

  const script = path.resolve('scripts/f01-f04-preflight.mjs');
  const cleanCli = spawnSync(process.execPath, [script, '--db', clean, '--json'], {encoding: 'utf8'});
  eq(cleanCli.status, 0, 'CLI exits 0 on a clean database');
  eq(JSON.parse(cleanCli.stdout).ok, true, 'CLI JSON output reports ok');
  const dirtyCli = spawnSync(process.execPath, [script, '--db', dirtyFile], {encoding: 'utf8'});
  eq(dirtyCli.status, 1, 'CLI exits 1 on blocking findings');
  ok(dirtyCli.stdout.includes('Preflight failed'), 'CLI prints a failure summary');
  const missingCli = spawnSync(process.execPath, [script], {encoding: 'utf8'});
  eq(missingCli.status, 2, 'CLI exits 2 on usage error');

  console.log(`${checks} F-01/F-04 preflight checks passed: read-only access, 61 checks, clean pass, orphan/JSON/reference detection, warning behavior, redaction, and CLI exit codes.`);
} finally {
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      await rm(root, {recursive: true, force: true});
      break;
    } catch (error) {
      if (attempt === 19) {
        console.error('cleanup skipped:', error.code || error.message);
        break;
      }
      globalThis.Bun?.gc?.(true);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}
