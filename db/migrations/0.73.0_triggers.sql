-- 0.73.0 — AD/SB Component-Level Compliance triggers (SQLite).
-- Applied by the migration runner to new and existing databases.
-- No table alterations; triggers are schema objects only.

-- Component identity uniqueness (records, kind='component')
CREATE TRIGGER IF NOT EXISTS trg_component_identity_insert
BEFORE INSERT ON records
FOR EACH ROW
WHEN NEW.kind = 'component'
BEGIN
  SELECT CASE
    WHEN json_extract(NEW.data,'$.manufacturer') IS NULL OR trim(json_extract(NEW.data,'$.manufacturer')) = ''
      THEN RAISE(ABORT, 'manufacturer required')
    WHEN json_extract(NEW.data,'$.partNumber') IS NULL OR trim(json_extract(NEW.data,'$.partNumber')) = ''
      THEN RAISE(ABORT, 'partNumber required')
  END;
END;

-- One active installation per component (extension_items, kind='component_installation')
CREATE TRIGGER IF NOT EXISTS trg_one_active_install
BEFORE INSERT ON extension_items
FOR EACH ROW
WHEN NEW.kind = 'component_installation'
BEGIN
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM extension_items
      WHERE kind='component_installation'
        AND workspace_id=NEW.workspace_id
        AND json_extract(data,'$.componentId')=json_extract(NEW.data,'$.componentId')
        AND json_extract(data,'$.installationStatus')='active'
        AND id <> NEW.id
    ) THEN RAISE(ABORT, 'component already has an active installation')
  END;
END;

-- No overlapping installation periods
CREATE TRIGGER IF NOT EXISTS trg_no_overlap_install
BEFORE INSERT ON extension_items
FOR EACH ROW
WHEN NEW.kind = 'component_installation'
BEGIN
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM extension_items e
      WHERE e.kind='component_installation'
        AND e.workspace_id=NEW.workspace_id
        AND json_extract(e.data,'$.componentId')=json_extract(NEW.data,'$.componentId')
        AND e.id <> NEW.id
        AND json_extract(NEW.data,'$.installedAt') < COALESCE(json_extract(e.data,'$.removedAt'),'9999-12-31')
        AND COALESCE(json_extract(NEW.data,'$.removedAt'),'9999-12-31') > json_extract(e.data,'$.installedAt')
    ) THEN RAISE(ABORT, 'overlapping installation period')
  END;
END;

-- Valid dates/counters on installation
CREATE TRIGGER IF NOT EXISTS trg_valid_install_dates
BEFORE INSERT ON extension_items
FOR EACH ROW
WHEN NEW.kind = 'component_installation'
BEGIN
  SELECT CASE
    WHEN json_extract(NEW.data,'$.installedAt') IS NOT NULL
      AND json_extract(NEW.data,'$.removedAt') IS NOT NULL
      AND json_extract(NEW.data,'$.installedAt') > json_extract(NEW.data,'$.removedAt')
      THEN RAISE(ABORT, 'installedAt must be <= removedAt')
    WHEN json_extract(NEW.data,'$.hoursAtInstall') IS NOT NULL
      AND json_extract(NEW.data,'$.hoursAtRemoval') IS NOT NULL
      AND json_extract(NEW.data,'$.hoursAtInstall') > json_extract(NEW.data,'$.hoursAtRemoval')
      THEN RAISE(ABORT, 'hoursAtInstall must be <= hoursAtRemoval')
    WHEN json_extract(NEW.data,'$.cyclesAtInstall') IS NOT NULL
      AND json_extract(NEW.data,'$.cyclesAtRemoval') IS NOT NULL
      AND json_extract(NEW.data,'$.cyclesAtInstall') > json_extract(NEW.data,'$.cyclesAtRemoval')
      THEN RAISE(ABORT, 'cyclesAtInstall must be <= cyclesAtRemoval')
  END;
END;

-- Immutable history: no UPDATE/DELETE on component_compliance_history
CREATE TRIGGER IF NOT EXISTS trg_history_immutable_update
BEFORE UPDATE ON extension_items
FOR EACH ROW
WHEN OLD.kind = 'component_compliance_history'
BEGIN
  SELECT RAISE(ABORT, 'component_compliance_history is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_history_immutable_delete
BEFORE DELETE ON extension_items
FOR EACH ROW
WHEN OLD.kind = 'component_compliance_history'
BEGIN
  SELECT RAISE(ABORT, 'component_compliance_history is append-only');
END;

-- Append-only protection for approval_bindings and audit
CREATE TRIGGER IF NOT EXISTS trg_approval_bindings_no_update
BEFORE UPDATE ON approval_bindings
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'approval_bindings is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_approval_bindings_no_delete
BEFORE DELETE ON approval_bindings
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'approval_bindings is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_no_update
BEFORE UPDATE ON audit
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'audit is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_no_delete
BEFORE DELETE ON audit
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'audit is append-only');
END;

-- Applicability/compliance invariants (verification only; no auto-correct)
CREATE TRIGGER IF NOT EXISTS trg_applicability_invariants
BEFORE INSERT ON extension_items
FOR EACH ROW
WHEN NEW.kind IN ('component_compliance','ad_compliance')
BEGIN
  SELECT CASE
    WHEN json_extract(NEW.data,'$.applicability')='applicable'
      AND json_extract(NEW.data,'$.status')='not_applicable'
      THEN RAISE(ABORT, 'forbidden: applicable + not_applicable status')
    WHEN json_extract(NEW.data,'$.applicability')='not_applicable'
      AND json_extract(NEW.data,'$.status') <> 'not_applicable'
      THEN RAISE(ABORT, 'forbidden: not_applicable + non-not_applicable status')
    WHEN json_extract(NEW.data,'$.applicability')='pending'
      AND json_extract(NEW.data,'$.status') <> 'pending'
      THEN RAISE(ABORT, 'forbidden: pending applicability + non-pending status')
  END;
END;

-- UPDATE variant of the same invariant
CREATE TRIGGER IF NOT EXISTS trg_applicability_invariants_update
BEFORE UPDATE ON extension_items
FOR EACH ROW
WHEN NEW.kind IN ('component_compliance','ad_compliance')
BEGIN
  SELECT CASE
    WHEN json_extract(NEW.data,'$.applicability')='applicable'
      AND json_extract(NEW.data,'$.status')='not_applicable'
      THEN RAISE(ABORT, 'forbidden: applicable + not_applicable status')
    WHEN json_extract(NEW.data,'$.applicability')='not_applicable'
      AND json_extract(NEW.data,'$.status') <> 'not_applicable'
      THEN RAISE(ABORT, 'forbidden: not_applicable + non-not_applicable status')
    WHEN json_extract(NEW.data,'$.applicability')='pending'
      AND json_extract(NEW.data,'$.status') <> 'pending'
      THEN RAISE(ABORT, 'forbidden: pending applicability + non-pending status')
  END;
END;

-- component status install constraint is enforced in application + trigger below
CREATE TRIGGER IF NOT EXISTS trg_component_status_install
BEFORE INSERT ON extension_items
FOR EACH ROW
WHEN NEW.kind = 'component_installation'
BEGIN
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM records r
      WHERE r.id = json_extract(NEW.data,'$.componentId')
        AND r.kind='component'
        AND json_extract(r.data,'$.status') IN ('serviceable','in_storage')
    ) THEN RAISE(ABORT, 'component not installable (status)')
  END;
END;

-- Evidence migration exception / migration report append-only
CREATE TRIGGER IF NOT EXISTS trg_evidence_exception_no_update
BEFORE UPDATE ON extension_items
FOR EACH ROW
WHEN OLD.kind = 'ad_evidence_migration_exception'
BEGIN
  SELECT RAISE(ABORT, 'ad_evidence_migration_exception is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_evidence_exception_no_delete
BEFORE DELETE ON extension_items
FOR EACH ROW
WHEN OLD.kind = 'ad_evidence_migration_exception'
BEGIN
  SELECT RAISE(ABORT, 'ad_evidence_migration_exception is append-only');
END;