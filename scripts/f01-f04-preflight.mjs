#!/usr/bin/env node
// Stage 0 read-only preflight for F-01 (relationship integrity) and F-04
// (JSON and domain-data integrity). It opens the database with readOnly=true,
// runs only SELECT queries, prints a redacted summary, and exits non-zero when
// any blocking check finds rows. No schema, data, or migration change is made.
import {DatabaseSync} from 'node:sqlite';
import {statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DATA_TABLES = [
  'records',
  'extension_items',
  'planning_items',
  'corrections',
  'program_revisions',
  'accomplishments',
  'flights',
  'effective_values',
  'acceptance_checks',
  'import_batches',
  'settings_versions',
  'approval_bindings',
];

const REQUIRED_TABLES = [
  ...DATA_TABLES,
  'workspaces',
  'members',
  'document_versions',
  'counter_versions',
  'backup_catalog',
  'restore_runs',
  'restore_rows',
  'write_leases',
  'planning_mutex',
  'recovery_control',
  'ingest_tokens',
  'ingest_rate',
  'alert_receipts',
  'audit',
  '_local_users',
  '_local_migrations',
];

const WORKSPACE_SCOPED = [
  'extension_items',
  'planning_items',
  'program_revisions',
  'accomplishments',
  'corrections',
  'effective_values',
  'flights',
  'acceptance_checks',
  'settings_versions',
  'import_batches',
  'approval_bindings',
  'alert_receipts',
  'backup_catalog',
  'restore_runs',
  'restore_rows',
  'write_leases',
  'ingest_tokens',
  'planning_mutex',
  'recovery_control',
  'document_versions',
  'counter_versions',
];

// Safe JSON expression: invalid JSON becomes an empty object so later
// json_extract/json_type/json_each calls cannot abort the query.
const J = (column) => `CASE WHEN json_valid(${column}) THEN ${column} ELSE '{}' END`;
const TEXT = (expression) => `CAST(${expression} AS TEXT)`;
const NONEMPTY = (expression) => `trim(COALESCE(${TEXT(expression)},''))<>''`;
const EMPTY = (expression) => `trim(COALESCE(${TEXT(expression)},''))=''`;

const workspaceScopeSql = WORKSPACE_SCOPED
  .map((table) => `(SELECT count(*) FROM ${table} t WHERE NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id=t.workspace_id))`)
  .join(' + ');

const correctionBase = `COALESCE(json_extract(${J('c.data')},'$.baseKind'), c.kind)`;

const checks = [
  // F-01 relationship checks (27)
  {
    id: 'members_workspace',
    group: 'F-01 relationship integrity',
    description: 'members.workspace_id resolves to workspaces.id',
    blocking: true,
    sql: `SELECT count(*) AS n FROM members m WHERE NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id=m.workspace_id)`,
  },
  {
    id: 'members_user',
    group: 'F-01 relationship integrity',
    description: 'non-empty members.user_id resolves to _local_users.id',
    blocking: true,
    sql: `SELECT count(*) AS n FROM members m WHERE ${NONEMPTY('m.user_id')} AND NOT EXISTS (SELECT 1 FROM _local_users u WHERE u.id=m.user_id)`,
  },
  {
    id: 'workspaces_owner',
    group: 'F-01 relationship integrity',
    description: 'workspaces.owner_user_id resolves to _local_users.id',
    blocking: true,
    sql: `SELECT count(*) AS n FROM workspaces w WHERE NOT EXISTS (SELECT 1 FROM _local_users u WHERE u.id=w.owner_user_id)`,
  },
  {
    id: 'records_workspace',
    group: 'F-01 relationship integrity',
    description: 'records.owner resolves to workspaces.id',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id=r.owner)`,
  },
  {
    id: 'workspace_scope_links',
    group: 'F-01 relationship integrity',
    description: 'workspace_id resolves to workspaces.id across all workspace-scoped tables',
    blocking: true,
    sql: `SELECT (${workspaceScopeSql}) AS n`,
  },
  {
    id: 'audit_workspace',
    group: 'F-01 relationship integrity',
    description: 'audit.owner resolves to workspaces.id',
    blocking: true,
    sql: `SELECT count(*) AS n FROM audit a WHERE NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id=a.owner)`,
  },
  {
    id: 'task_aircraft',
    group: 'F-01 relationship integrity',
    description: 'non-empty task.data.aircraftId resolves to an aircraft record in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='task' AND ${NONEMPTY(`json_extract(${J('r.data')},'$.aircraftId')`)} AND NOT EXISTS (SELECT 1 FROM records a WHERE a.id=${TEXT(`json_extract(${J('r.data')},'$.aircraftId')`)} AND a.kind='aircraft' AND a.owner=r.owner)`,
  },
  {
    id: 'task_program',
    group: 'F-01 relationship integrity',
    description: 'non-empty task.data.programRevisionId resolves to program_revisions in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='task' AND ${NONEMPTY(`json_extract(${J('r.data')},'$.programRevisionId')`)} AND NOT EXISTS (SELECT 1 FROM program_revisions p WHERE p.id=${TEXT(`json_extract(${J('r.data')},'$.programRevisionId')`)} AND p.workspace_id=r.owner)`,
  },
  {
    id: 'certificate_aircraft',
    group: 'F-01 relationship integrity',
    description: 'aircraft_certificate.data.aircraftId is present and resolves to an aircraft record in the same workspace (records legacy path)',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='aircraft_certificate' AND (${EMPTY(`json_extract(${J('r.data')},'$.aircraftId')`)} OR NOT EXISTS (SELECT 1 FROM records a WHERE a.id=${TEXT(`json_extract(${J('r.data')},'$.aircraftId')`)} AND a.kind='aircraft' AND a.owner=r.owner))`,
  },
  {
    id: 'installation_aircraft',
    group: 'F-01 relationship integrity',
    description: 'non-empty component_installation.aircraftId resolves to an aircraft record in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind='component_installation' AND ${NONEMPTY(`json_extract(${J('e.data')},'$.aircraftId')`)} AND NOT EXISTS (SELECT 1 FROM records a WHERE a.id=${TEXT(`json_extract(${J('e.data')},'$.aircraftId')`)} AND a.kind='aircraft' AND a.owner=e.workspace_id)`,
  },
  {
    id: 'installation_component',
    group: 'F-01 relationship integrity',
    description: 'component_installation.componentId is present and resolves to planning_items(kind=component) in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind='component_installation' AND (${EMPTY(`json_extract(${J('e.data')},'$.componentId')`)} OR NOT EXISTS (SELECT 1 FROM planning_items p WHERE p.id=${TEXT(`json_extract(${J('e.data')},'$.componentId')`)} AND p.kind='component' AND p.workspace_id=e.workspace_id))`,
  },
  {
    id: 'document_versions_parent',
    group: 'F-01 relationship integrity',
    description: 'document_versions.document_id resolves to a supported document-version family (library document, directive, lease contract, certificate/opening-balance/record attachment, correction, or component release document)',
    blocking: true,
    sql: `SELECT count(*) AS n FROM document_versions d
      WHERE NOT EXISTS (SELECT 1 FROM extension_items e WHERE e.workspace_id=d.workspace_id AND e.id=d.document_id AND e.kind IN ('document','ad_directive','lease_contract','aircraft_certificate'))
        AND NOT EXISTS (SELECT 1 FROM records r WHERE r.owner=d.workspace_id AND (r.id=d.document_id OR (r.kind='aircraft' AND d.document_id LIKE r.id || '|%')))
        AND NOT EXISTS (SELECT 1 FROM corrections c WHERE c.workspace_id=d.workspace_id AND c.id=d.document_id)
        AND NOT EXISTS (SELECT 1 FROM planning_items p WHERE p.workspace_id=d.workspace_id AND p.kind='component' AND d.document_id='component|'||p.id)`,
  },
  {
    id: 'flight_aircraft',
    group: 'F-01 relationship integrity',
    description: 'flights.aircraft_id resolves to an aircraft record in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM flights f WHERE NOT EXISTS (SELECT 1 FROM records a WHERE a.id=f.aircraft_id AND a.kind='aircraft' AND a.owner=f.workspace_id)`,
  },
  {
    id: 'accomplishment_task',
    group: 'F-01 relationship integrity',
    description: 'accomplishments.task_id resolves to a task record in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM accomplishments c WHERE NOT EXISTS (SELECT 1 FROM records r WHERE r.id=c.task_id AND r.kind='task' AND r.owner=c.workspace_id)`,
  },
  {
    id: 'counter_aircraft',
    group: 'F-01 relationship integrity',
    description: 'counter_versions.aircraft_id resolves to an aircraft record in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM counter_versions c WHERE NOT EXISTS (SELECT 1 FROM records a WHERE a.id=c.aircraft_id AND a.kind='aircraft' AND a.owner=c.workspace_id)`,
  },
  {
    id: 'counter_correction',
    group: 'F-01 relationship integrity',
    description: 'counter_versions.correction_id resolves to corrections in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM counter_versions c WHERE NOT EXISTS (SELECT 1 FROM corrections x WHERE x.id=c.correction_id AND x.workspace_id=c.workspace_id)`,
  },
  {
    id: 'counter_component',
    group: 'F-01 relationship integrity',
    description: 'non-empty counter_versions.component_id resolves to planning_items(kind=component) in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM counter_versions c WHERE ${NONEMPTY('c.component_id')} AND NOT EXISTS (SELECT 1 FROM planning_items p WHERE p.id=c.component_id AND p.kind='component' AND p.workspace_id=c.workspace_id)`,
  },
  {
    id: 'counter_reverses',
    group: 'F-01 relationship integrity',
    description: 'non-empty counter_versions.reverses resolves to counter_versions.id in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM counter_versions c WHERE ${NONEMPTY('c.reverses')} AND NOT EXISTS (SELECT 1 FROM counter_versions x WHERE x.id=c.reverses AND x.workspace_id=c.workspace_id)`,
  },
  {
    id: 'effective_value_version',
    group: 'F-01 relationship integrity',
    description: 'effective_values.version resolves to corrections in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM effective_values v WHERE NOT EXISTS (SELECT 1 FROM corrections c WHERE c.id=v.version AND c.workspace_id=v.workspace_id)`,
  },
  {
    id: 'effective_value_target',
    group: 'F-01 relationship integrity',
    description: 'effective_values(kind,target_id) resolves to a flight or accomplishment in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM effective_values v WHERE NOT EXISTS (SELECT 1 FROM flights f WHERE v.kind='flight' AND f.id=v.target_id AND f.workspace_id=v.workspace_id) AND NOT EXISTS (SELECT 1 FROM accomplishments a WHERE v.kind='completion' AND a.id=v.target_id AND a.workspace_id=v.workspace_id)`,
  },
  {
    id: 'correction_target',
    group: 'F-01 relationship integrity',
    description: 'corrections(kind/baseKind,target_id) resolves to its supported target in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM corrections c WHERE NOT EXISTS (
      SELECT 1 FROM records r WHERE ${correctionBase} IN ('counters','identity') AND r.id=c.target_id AND r.kind='aircraft' AND r.owner=c.workspace_id
      UNION ALL SELECT 1 FROM planning_items p WHERE ${correctionBase} IN ('configuration','independent_counters') AND p.id=c.target_id AND p.kind='component' AND p.workspace_id=c.workspace_id
      UNION ALL SELECT 1 FROM flights f WHERE ${correctionBase}='flight' AND f.id=c.target_id AND f.workspace_id=c.workspace_id
      UNION ALL SELECT 1 FROM accomplishments a WHERE ${correctionBase}='completion' AND a.id=c.target_id AND a.workspace_id=c.workspace_id
    )`,
  },
  {
    id: 'approval_target',
    group: 'F-01 relationship integrity',
    description: 'approval_bindings.target_id resolves to a supported target table in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM approval_bindings b WHERE NOT EXISTS (
      SELECT 1 FROM records r WHERE r.id=b.target_id AND r.owner=b.workspace_id
      UNION ALL SELECT 1 FROM extension_items e WHERE e.id=b.target_id AND e.workspace_id=b.workspace_id
      UNION ALL SELECT 1 FROM planning_items p WHERE p.id=b.target_id AND p.workspace_id=b.workspace_id
      UNION ALL SELECT 1 FROM corrections c WHERE c.id=b.target_id AND c.workspace_id=b.workspace_id
      UNION ALL SELECT 1 FROM program_revisions p WHERE p.id=b.target_id AND p.workspace_id=b.workspace_id
      UNION ALL SELECT 1 FROM accomplishments a WHERE a.id=b.target_id AND a.workspace_id=b.workspace_id
    )`,
  },
  {
    id: 'settings_previous',
    group: 'F-01 relationship integrity',
    description: 'non-empty settings_versions.previous_id resolves to settings_versions.id in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM settings_versions s WHERE ${NONEMPTY('s.previous_id')} AND NOT EXISTS (SELECT 1 FROM settings_versions x WHERE x.id=s.previous_id AND x.workspace_id=s.workspace_id)`,
  },
  {
    id: 'ingest_rate_token',
    group: 'F-01 relationship integrity',
    description: 'ingest_rate.token_id resolves to ingest_tokens.id',
    blocking: true,
    sql: `SELECT count(*) AS n FROM ingest_rate r WHERE NOT EXISTS (SELECT 1 FROM ingest_tokens t WHERE t.id=r.token_id)`,
  },
  {
    id: 'alert_receipt_user',
    group: 'F-01 relationship integrity',
    description: 'alert_receipts.user_id resolves to _local_users.id (self-host runtime identity)',
    blocking: true,
    sql: `SELECT count(*) AS n FROM alert_receipts r WHERE NOT EXISTS (SELECT 1 FROM _local_users u WHERE u.id=r.user_id)`,
  },
  {
    id: 'restore_row_run',
    group: 'F-01 relationship integrity',
    description: 'restore_rows.run_id resolves to restore_runs.id in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM restore_rows r WHERE NOT EXISTS (SELECT 1 FROM restore_runs x WHERE x.id=r.run_id AND x.workspace_id=r.workspace_id)`,
  },
  {
    id: 'restore_run_backup',
    group: 'F-01 relationship integrity',
    description: 'restore_runs.backup_id resolves to backup_catalog.id in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM restore_runs r WHERE NOT EXISTS (SELECT 1 FROM backup_catalog b WHERE b.id=r.backup_id AND b.workspace_id=r.workspace_id)`,
  },

  // F-04 JSON root validity (12 data tables)
  ...DATA_TABLES.map((table) => ({
    id: `json_root_${table}`,
    group: 'F-04 JSON validity and required fields',
    description: `${table}.data is valid JSON with an object root`,
    blocking: true,
    sql: `SELECT count(*) AS n FROM ${table} WHERE CASE WHEN json_valid(data)=0 THEN 1 WHEN json_type(data)<>'object' THEN 1 ELSE 0 END=1`,
  })),

  // F-04 required fields and closed enums already enforced by application/restore rules
  {
    id: 'task_aircraft_required',
    group: 'F-04 JSON validity and required fields',
    description: 'task.data.aircraftId is present and non-empty',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='task' AND ${EMPTY(`json_extract(${J('r.data')},'$.aircraftId')`)}`,
  },
  {
    id: 'task_name_required',
    group: 'F-04 JSON validity and required fields',
    description: 'task.data.name is present and non-empty',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='task' AND ${EMPTY(`json_extract(${J('r.data')},'$.name')`)}`,
  },
  {
    id: 'task_status_enum',
    group: 'F-04 JSON validity and required fields',
    description: 'task.data.status is open or closed',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='task' AND COALESCE(${TEXT(`json_extract(${J('r.data')},'$.status')`)},'') NOT IN ('open','closed')`,
  },
  {
    id: 'aircraft_name_required',
    group: 'F-04 JSON validity and required fields',
    description: 'aircraft.data.name is present and non-empty',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='aircraft' AND ${EMPTY(`json_extract(${J('r.data')},'$.name')`)}`,
  },
  {
    id: 'aircraft_fleet_status_enum',
    group: 'F-04 JSON validity and required fields',
    description: 'non-empty aircraft.data.fleetStatus is in_service, maintenance, stored, or retired',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='aircraft' AND ${NONEMPTY(`json_extract(${J('r.data')},'$.fleetStatus')`)} AND ${TEXT(`json_extract(${J('r.data')},'$.fleetStatus')`)} NOT IN ('in_service','maintenance','stored','retired')`,
  },
  {
    id: 'aircraft_profile_status_enum',
    group: 'F-04 JSON validity and required fields',
    description: 'non-empty aircraft.data.profileStatus is draft or verified',
    blocking: true,
    sql: `SELECT count(*) AS n FROM records r WHERE r.kind='aircraft' AND ${NONEMPTY(`json_extract(${J('r.data')},'$.profileStatus')`)} AND ${TEXT(`json_extract(${J('r.data')},'$.profileStatus')`)} NOT IN ('draft','verified')`,
  },
  {
    id: 'planning_component_identity',
    group: 'F-04 JSON validity and required fields',
    description: 'planning_items(kind=component) has non-empty partNumber and serialNumber',
    blocking: true,
    sql: `SELECT count(*) AS n FROM planning_items p WHERE p.kind='component' AND (${EMPTY(`json_extract(${J('p.data')},'$.partNumber')`)} OR ${EMPTY(`json_extract(${J('p.data')},'$.serialNumber')`)})`,
  },

  // F-04 JSON reference checks (14)
  {
    id: 'extension_ref_evidence_version_id',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty extension_items.data.evidenceVersionId resolves to document_versions in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE ${NONEMPTY(`json_extract(${J('e.data')},'$.evidenceVersionId')`)} AND NOT EXISTS (SELECT 1 FROM document_versions v WHERE v.id=${TEXT(`json_extract(${J('e.data')},'$.evidenceVersionId')`)} AND v.workspace_id=e.workspace_id)`,
  },
  {
    id: 'extension_ref_evidence_version_ids',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty extension_items.data.evidenceVersionIds entries resolve to document_versions in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE json_valid(e.data)=1 AND json_type(${J('e.data')},'$.evidenceVersionIds')='array' AND EXISTS (SELECT 1 FROM json_each(${J('e.data')},'$.evidenceVersionIds') j WHERE ${NONEMPTY('j.value')} AND NOT EXISTS (SELECT 1 FROM document_versions v WHERE v.id=${TEXT('j.value')} AND v.workspace_id=e.workspace_id))`,
  },
  {
    id: 'compliance_ref_directive',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty compliance/history.data.directiveId resolves to an ad_directive in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind IN ('ad_compliance','component_compliance','ad_compliance_history','component_compliance_history','compliance_evidence') AND ${NONEMPTY(`json_extract(${J('e.data')},'$.directiveId')`)} AND NOT EXISTS (SELECT 1 FROM extension_items d WHERE d.id=${TEXT(`json_extract(${J('e.data')},'$.directiveId')`)} AND d.kind='ad_directive' AND d.workspace_id=e.workspace_id)`,
  },
  {
    id: 'compliance_ref_aircraft',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty ad_compliance/history.data.aircraftId resolves to an aircraft record in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind IN ('ad_compliance','ad_compliance_history') AND ${NONEMPTY(`json_extract(${J('e.data')},'$.aircraftId')`)} AND NOT EXISTS (SELECT 1 FROM records a WHERE a.id=${TEXT(`json_extract(${J('e.data')},'$.aircraftId')`)} AND a.kind='aircraft' AND a.owner=e.workspace_id)`,
  },
  {
    id: 'compliance_ref_component',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty ad/component compliance history.data.componentId resolves to planning_items(kind=component) in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind IN ('ad_compliance_history','component_compliance','component_compliance_history') AND ${NONEMPTY(`json_extract(${J('e.data')},'$.componentId')`)} AND NOT EXISTS (SELECT 1 FROM planning_items p WHERE p.id=${TEXT(`json_extract(${J('e.data')},'$.componentId')`)} AND p.kind='component' AND p.workspace_id=e.workspace_id)`,
  },
  {
    id: 'compliance_history_ref_compliance',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty compliance history.data.complianceId resolves to an ad or component compliance row in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind IN ('ad_compliance_history','component_compliance_history') AND ${NONEMPTY(`json_extract(${J('e.data')},'$.complianceId')`)} AND NOT EXISTS (SELECT 1 FROM extension_items x WHERE x.id=${TEXT(`json_extract(${J('e.data')},'$.complianceId')`)} AND x.kind IN ('ad_compliance','component_compliance') AND x.workspace_id=e.workspace_id)`,
  },
  {
    id: 'lease_ref_aircraft',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty lease contract/invoice/settlement.data.aircraftId resolves to an aircraft record in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind IN ('lease_contract','lease_invoice','lease_settlement') AND ${NONEMPTY(`json_extract(${J('e.data')},'$.aircraftId')`)} AND NOT EXISTS (SELECT 1 FROM records a WHERE a.id=${TEXT(`json_extract(${J('e.data')},'$.aircraftId')`)} AND a.kind='aircraft' AND a.owner=e.workspace_id)`,
  },
  {
    id: 'lease_ref_contract',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty lease invoice/settlement.data.contractId resolves to a lease_contract in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind IN ('lease_invoice','lease_settlement') AND ${NONEMPTY(`json_extract(${J('e.data')},'$.contractId')`)} AND NOT EXISTS (SELECT 1 FROM extension_items c WHERE c.id=${TEXT(`json_extract(${J('e.data')},'$.contractId')`)} AND c.kind='lease_contract' AND c.workspace_id=e.workspace_id)`,
  },
  {
    id: 'lease_ref_attachments',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty lease_contract.data.attachments[].versionId resolves to document_versions in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind='lease_contract' AND json_valid(e.data)=1 AND json_type(${J('e.data')},'$.attachments')='array' AND EXISTS (SELECT 1 FROM json_each(${J('e.data')},'$.attachments') j WHERE ${NONEMPTY(`json_extract(j.value,'$.versionId')`)} AND NOT EXISTS (SELECT 1 FROM document_versions v WHERE v.id=${TEXT(`json_extract(j.value,'$.versionId')`)} AND v.workspace_id=e.workspace_id))`,
  },
  {
    id: 'document_ref_active_version',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty document.activeVersionId resolves to a published or stored version of that document in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind='document' AND ${NONEMPTY(`json_extract(${J('e.data')},'$.activeVersionId')`)} AND NOT EXISTS (SELECT 1 FROM document_versions v WHERE v.id=${TEXT(`json_extract(${J('e.data')},'$.activeVersionId')`)} AND v.document_id=e.id AND v.workspace_id=e.workspace_id)`,
  },
  {
    id: 'document_ref_active_links',
    group: 'F-04 JSON reference integrity',
    description: 'document.activeLinks entries have a non-empty id that resolves to a supported target in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind='document' AND json_valid(e.data)=1 AND json_type(${J('e.data')},'$.activeLinks')='array' AND EXISTS (
      SELECT 1 FROM json_each(${J('e.data')},'$.activeLinks') j
      WHERE ${EMPTY(`json_extract(j.value,'$.id')`)} OR NOT EXISTS (
        SELECT 1 FROM records r WHERE ((json_extract(j.value,'$.type')='aircraft' AND r.kind='aircraft') OR (json_extract(j.value,'$.type')='task' AND r.kind='task')) AND r.id=${TEXT(`json_extract(j.value,'$.id')`)} AND r.owner=e.workspace_id
        UNION ALL SELECT 1 FROM program_revisions p WHERE json_extract(j.value,'$.type')='program' AND p.id=${TEXT(`json_extract(j.value,'$.id')`)} AND p.workspace_id=e.workspace_id
        UNION ALL SELECT 1 FROM accomplishments a WHERE json_extract(j.value,'$.type')='execution' AND a.id=${TEXT(`json_extract(j.value,'$.id')`)} AND a.workspace_id=e.workspace_id
        UNION ALL SELECT 1 FROM planning_items p WHERE json_extract(j.value,'$.type') IN ('package','component','movement','profile','unit_profile','resource') AND p.id=${TEXT(`json_extract(j.value,'$.id')`)} AND p.workspace_id=e.workspace_id
        UNION ALL SELECT 1 FROM corrections c WHERE json_extract(j.value,'$.type')='correction' AND c.id=${TEXT(`json_extract(j.value,'$.id')`)} AND c.workspace_id=e.workspace_id
        UNION ALL SELECT 1 FROM extension_items x WHERE json_extract(j.value,'$.type') IN ('material','stock','stock_move','technical_revision','applicability','technical_execution') AND x.id=${TEXT(`json_extract(j.value,'$.id')`)} AND x.workspace_id=e.workspace_id
      )
    )`,
  },
  {
    id: 'acceptance_ref_evidence_versions',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty acceptance_checks.data.evidenceSnapshot[].versionId resolves to document_versions in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM acceptance_checks a WHERE json_valid(a.data)=1 AND json_type(${J('a.data')},'$.evidenceSnapshot')='array' AND EXISTS (SELECT 1 FROM json_each(${J('a.data')},'$.evidenceSnapshot') j WHERE ${NONEMPTY(`json_extract(j.value,'$.versionId')`)} AND NOT EXISTS (SELECT 1 FROM document_versions v WHERE v.id=${TEXT(`json_extract(j.value,'$.versionId')`)} AND v.workspace_id=a.workspace_id))`,
  },
  {
    id: 'incident_ref_notification',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty notification_job.data.incidentId resolves to an alert_incident in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind='notification_job' AND ${NONEMPTY(`json_extract(${J('e.data')},'$.incidentId')`)} AND NOT EXISTS (SELECT 1 FROM extension_items i WHERE i.id=${TEXT(`json_extract(${J('e.data')},'$.incidentId')`)} AND i.kind='alert_incident' AND i.workspace_id=e.workspace_id)`,
  },
  {
    id: 'incident_ref_target',
    group: 'F-04 JSON reference integrity',
    description: 'non-empty alert_incident.data.targetId resolves to a supported target in the same workspace',
    blocking: true,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE e.kind='alert_incident' AND ${NONEMPTY(`json_extract(${J('e.data')},'$.targetId')`)} AND NOT EXISTS (
      SELECT 1 FROM extension_items x WHERE x.id=${TEXT(`json_extract(${J('e.data')},'$.targetId')`)} AND x.workspace_id=e.workspace_id
      UNION ALL SELECT 1 FROM records r WHERE r.id=${TEXT(`json_extract(${J('e.data')},'$.targetId')`)} AND r.owner=e.workspace_id
      UNION ALL SELECT 1 FROM planning_items p WHERE p.id=${TEXT(`json_extract(${J('e.data')},'$.targetId')`)} AND p.workspace_id=e.workspace_id
      UNION ALL SELECT 1 FROM corrections c WHERE c.id=${TEXT(`json_extract(${J('e.data')},'$.targetId')`)} AND c.workspace_id=e.workspace_id
      UNION ALL SELECT 1 FROM program_revisions p WHERE p.id=${TEXT(`json_extract(${J('e.data')},'$.targetId')`)} AND p.workspace_id=e.workspace_id
      UNION ALL SELECT 1 FROM accomplishments a WHERE a.id=${TEXT(`json_extract(${J('e.data')},'$.targetId')`)} AND a.workspace_id=e.workspace_id
      UNION ALL SELECT 1 FROM flights f WHERE f.id=${TEXT(`json_extract(${J('e.data')},'$.targetId')`)} AND f.workspace_id=e.workspace_id
    )`,
  },

  // Accepted legacy shape: reported as a warning, never a blocking finding.
  {
    id: 'optional_blank_evidence_version_id',
    group: 'F-04 accepted legacy shapes',
    description: 'optional blank evidenceVersionId string remains accepted (warning only)',
    blocking: false,
    sql: `SELECT count(*) AS n FROM extension_items e WHERE json_valid(e.data)=1 AND json_extract(${J('e.data')},'$.evidenceVersionId')=''`,
  },
];

export function runPreflight(databaseFile) {
  if (!databaseFile) throw Error('database path is required');
  const resolved = path.resolve(databaseFile);
  const info = statSync(resolved);
  if (!info.isFile()) throw Error('database path is not a file');
  const db = new DatabaseSync(resolved, {readOnly: true});
  try {
    const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => row.name));
    const missing = REQUIRED_TABLES.filter((table) => !tables.has(table));
    if (missing.length) throw Error(`missing required tables: ${missing.join(', ')}`);
    const migrations = Number(db.prepare('SELECT count(*) AS n FROM _local_migrations').get().n);
    const results = checks.map((check) => {
      const row = db.prepare(check.sql).get();
      const count = Number(row?.n ?? 0);
      return {
        id: check.id,
        group: check.group,
        description: check.description,
        blocking: check.blocking,
        count,
        status: count === 0 ? 'ok' : check.blocking ? 'blocked' : 'warning',
      };
    });
    const blocking = results.filter((row) => row.blocking && row.count > 0);
    const warnings = results.filter((row) => !row.blocking && row.count > 0);
    return {
      format: 'AeroPlan-f01-f04-preflight-v1',
      ok: blocking.length === 0,
      database: path.basename(resolved),
      migrations,
      summary: {
        totalChecks: results.length,
        passedChecks: results.filter((row) => row.count === 0).length,
        blockingFindings: blocking.length,
        blockingRows: blocking.reduce((sum, row) => sum + row.count, 0),
        warnings: warnings.length,
        warningRows: warnings.reduce((sum, row) => sum + row.count, 0),
      },
      checks: results,
    };
  } finally {
    db.close();
  }
}

export function renderReport(report) {
  const lines = [
    'AeroPlan F-01/F-04 preflight (read-only)',
    `database: ${report.database}`,
    `migrations recorded: ${report.migrations}`,
    '',
  ];
  let group = '';
  for (const check of report.checks) {
    if (check.group !== group) {
      group = check.group;
      lines.push(group);
    }
    const tag = check.status === 'ok' ? 'OK  ' : check.status === 'blocked' ? 'FAIL' : 'WARN';
    lines.push(`  ${tag} ${check.id}: ${check.count} row(s) - ${check.description}`);
  }
  lines.push(
    '',
    `Summary: ${report.summary.totalChecks} checks, ${report.summary.blockingFindings} blocking finding(s) (${report.summary.blockingRows} row(s)), ${report.summary.warnings} warning(s) (${report.summary.warningRows} row(s)).`,
    report.ok ? 'Preflight passed: no blocking findings.' : 'Preflight failed: resolve blocking findings before any migration.',
  );
  return lines.join('\n');
}

function usage() {
  return [
    'Usage: node scripts/f01-f04-preflight.mjs --db <path-to-aeroplan.sqlite> [--json]',
    '',
    'Read-only F-01/F-04 preflight. Opens the database with readOnly=true.',
    'Exit codes: 0 no blocking findings, 1 blocking findings, 2 usage/runtime error.',
  ].join('\n');
}

function main(argv) {
  let dbPath = null;
  let json = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--db') {
      dbPath = argv[++i] ?? null;
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(usage());
      return;
    } else {
      throw Error(`unknown argument: ${arg}`);
    }
  }
  if (!dbPath) throw Error('--db is required');
  const report = runPreflight(dbPath);
  console.log(json ? JSON.stringify(report, null, 2) : renderReport(report));
  process.exitCode = report.ok ? 0 : 1;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const modulePath = fileURLToPath(import.meta.url);
if (invokedPath && (invokedPath === modulePath || invokedPath.toLowerCase() === modulePath.toLowerCase())) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`preflight error: ${error.message}`);
    console.error(usage());
    process.exitCode = 2;
  }
}
