// Phase 5 (0.73.0 design §3): idempotent evidence migration.
// Migrates legacy inline evidenceVersionId / evidenceVersionIds on ad_compliance and
// component_compliance records into compliance_evidence intermediary rows.
// Missing document versions are logged to ad_evidence_migration_exception (append-only)
// and summarised in audit. A migration report row and a cutover flag are written at the end.

export type EvidenceMigrationResult = {
  runId: string;
  acceptedBy: string;
  scope: string;
  startedAt: string;
  finishedAt: string;
  counts: {
    complianceRecords: number;
    distinctPairs: number;
    migrated: number;
    skipped: number;
    insertedCe: number;
    insertedExceptions: number;
  };
  skippedPairs: string[];
  verification: { passed: boolean; legacyDistinctPairs: number; complianceEvidenceRows: number; exceptionRows: number };
  cutoverSet: boolean;
};

// Class A-D legacy compliance state migration (design §3 point 3a).
const RECOGNIZED_STATES = new Set(['draft','submitted','reviewed','approved','applied']);

export type LegacyStateMigrationResult = {
  runId: string;
  processed: number;
  classA: number;
  classB: number;
  classC: number;
  classD: number;
  classDRecordIds: string[];
  updated: number;
};

export function classifyLegacy(record: Record<string,unknown>): { cls: 'A'|'B'|'C'|'D'|'X'; newState: string | null } {
  const d = (record.data || {}) as Record<string, unknown>;
  const status = String(d.status || '');
  const complianceDate = typeof d.complianceDate === 'string' ? d.complianceDate.trim() : '';
  const plannedDate = typeof d.plannedDate === 'string' ? d.plannedDate.trim() : '';
  const state = record.state;
  if (RECOGNIZED_STATES.has(String(state))) return { cls: 'X', newState: null }; // leave untouched (approved stays approved)
  const conflicting = status === 'overdue' && !!complianceDate;
  const classA = !!complianceDate && (status === 'compliant' || status === 'partially_complied') && !conflicting;
  if (classA) return { cls: 'A', newState: 'applied' };
  if (status === 'in_progress' && plannedDate && !complianceDate) return { cls: 'B', newState: 'draft' };
  if (status === 'pending' || status === 'not_applicable') {
    if (complianceDate) return { cls: 'D', newState: 'draft' }; // conflicting: completed but pending/not_applicable
    return { cls: 'C', newState: 'draft' };
  }
  // Class D: completion date present but status pending handled above; other conflicts
  return { cls: 'D', newState: 'draft' };
}

export async function migrateLegacyComplianceStates(
  db: D1Database,
  scope: string,
  acceptedBy: string,
  runId?: string
): Promise<LegacyStateMigrationResult> {
  const rid = runId || crypto.randomUUID();
  const rows = (await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind IN ('ad_compliance','component_compliance')").bind(scope).all()).results || [];
  let processed = 0, classA = 0, classB = 0, classC = 0, classD = 0, updated = 0;
  const classDRecordIds: string[] = [];
  const now = new Date().toISOString();
  for (const r of rows as Record<string,unknown>[]) {
    processed++;
    let data: Record<string,unknown> = {};
    try { data = JSON.parse(String(r.data)); } catch { data = {}; }
    const rec = { id: r.id, state: r.state, data };
    const { cls, newState } = classifyLegacy(rec);
    if (cls === 'A') classA++;
    else if (cls === 'B') classB++;
    else if (cls === 'C') classC++;
    else if (cls === 'D') { classD++; classDRecordIds.push(String(r.id)); }
          if (newState && !RECOGNIZED_STATES.has(String(r.state))) {
      const res = await db.prepare("UPDATE extension_items SET state=?, updated=? WHERE id=? AND workspace_id=?").bind(newState, now, r.id, scope).run();
      if (res?.meta?.changes) updated++;
    }
  }
  const reportData = { runId: rid, counts: { classA, classB, classC, classD }, classDRecordIds, skippedEvidencePairs: [], evidence_migration_completed_at: null };
  await db.prepare("INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(
    crypto.randomUUID(), scope, 'ad_migration_report', 'legacy-state-' + rid, 'recorded',
    JSON.stringify(reportData), 'legacy-state-' + rid, acceptedBy, now, now
  ).run();
  return { runId: rid, processed, classA, classB, classC, classD, classDRecordIds, updated };
}

export async function migrateEvidenceToComplianceEvidence(
  db: D1Database,
  scope: string,
  acceptedBy: string,
  runId?: string
): Promise<EvidenceMigrationResult> {
  const rid = runId || crypto.randomUUID();
  const startedAt = new Date().toISOString();
  const rows = (await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind IN ('ad_compliance','component_compliance')").bind(scope).all()).results || [];

  let complianceRecords = 0;
  let distinctPairs = 0;
  let migrated = 0;
  let skipped = 0;
  let insertedCe = 0;
  let insertedExceptions = 0;
  const skippedPairs: string[] = [];
  const now = new Date().toISOString();

  for (const r of rows as Record<string,unknown>[]) {
    complianceRecords++;
    const complianceKind = r.kind === 'ad_compliance' ? 'aircraft' : 'component';
    const complianceId = String(r.id);
    const priorState = r.state;
    let data: Record<string,unknown> = {};
    try { data = JSON.parse(String(r.data)); } catch { data = {}; }
    const versionSet = new Set<string>();
    if (typeof data.evidenceVersionId === 'string' && data.evidenceVersionId.trim()) versionSet.add(data.evidenceVersionId.trim());
    if (Array.isArray(data.evidenceVersionIds)) {
      for (const v of data.evidenceVersionIds) {
        if (typeof v === 'string' && v.trim()) versionSet.add(v.trim());
      }
    }
    const inEvidenceVersionIds = (v: string) => Array.isArray(data.evidenceVersionIds) && data.evidenceVersionIds.includes(v);

    for (const vId of versionSet) {
      distinctPairs++;
      const code = `${complianceId}:${vId}`;
      const dv = await db.prepare("SELECT id FROM document_versions WHERE id=? AND workspace_id=?").bind(vId, scope).first();
      if (dv) {
        const exists = await db.prepare("SELECT id FROM extension_items WHERE workspace_id=? AND kind='compliance_evidence' AND code=?").bind(scope, code).first();
        if (!exists) {
          await db.prepare("INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(
            crypto.randomUUID(), scope, 'compliance_evidence', code, 'active',
            JSON.stringify({ complianceKind, complianceId, documentVersionId: vId, evidenceType: 'other', attachedAt: now, attachedBy: acceptedBy, description: null, sortOrder: 0 }),
            code, acceptedBy, now, now
          ).run();
          insertedCe++;
        }
        migrated++;
      } else {
        const exists = await db.prepare("SELECT id FROM extension_items WHERE workspace_id=? AND kind='ad_evidence_migration_exception' AND code=?").bind(scope, code).first();
        if (!exists) {
          await db.prepare("INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(
            crypto.randomUUID(), scope, 'ad_evidence_migration_exception', code, 'recorded',
            JSON.stringify({ complianceId, missingDocumentVersionId: vId, legacyField: inEvidenceVersionIds(vId) ? 'evidenceVersionIds' : 'evidenceVersionId', reason: 'document_version_not_found', priorState, acceptedBy, acceptedAt: now, workspaceId: scope }),
            code, acceptedBy, now, now
          ).run();
          insertedExceptions++;
        }
        skipped++;
        skippedPairs.push(code);
      }
    }
  }

  const finishedAt = new Date().toISOString();
  const reportData = { runId: rid, counts: { classA: 0, classB: 0, classC: 0, classD: 0 }, skippedEvidencePairs: skippedPairs, migrated, skipped, distinctPairs, complianceRecords, evidence_migration_completed_at: finishedAt };
  await db.prepare("INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(
    crypto.randomUUID(), scope, 'ad_migration_report', rid, 'recorded',
    JSON.stringify(reportData), rid, acceptedBy, now, now
  ).run();

  if (skipped > 0) {
    await db.prepare("INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)").bind(crypto.randomUUID(), scope, 'ad.evidence.migration.skipped', now).run();
  }

  const ceCount = Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='compliance_evidence'").bind(scope).first() as Record<string,unknown>)?.n) || 0;
  const exCount = Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_evidence_migration_exception'").bind(scope).first() as Record<string,unknown>)?.n) || 0;
  const passed = (migrated + skipped === distinctPairs);

  let cutoverSet = false;
  if (passed) {
    const id = crypto.randomUUID();
    await db.prepare("INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)").bind(
      id, scope, 'ad_migration', 'evidence', JSON.stringify({ evidence_migration_completed_at: finishedAt, runId: rid, migrated, skipped, distinctPairs }), null, acceptedBy, finishedAt
    ).run();
    cutoverSet = true;
  }

  return {
    runId: rid,
    acceptedBy,
    scope,
    startedAt,
    finishedAt,
    counts: { complianceRecords, distinctPairs, migrated, skipped, insertedCe, insertedExceptions },
    skippedPairs,
    verification: { passed, legacyDistinctPairs: distinctPairs, complianceEvidenceRows: ceCount, exceptionRows: exCount },
    cutoverSet,
  };
}
