-- F-01 Stage B — restored business table foreign keys (approved D1–D8).
-- D1: ON DELETE RESTRICT ON UPDATE NO ACTION for every link; no CASCADE or SET NULL.
-- D2 Option A: table rebuilds for non-self links; triggers for records kind/workspace links,
-- counter_versions.reverses self-link, and counter_versions.component_id kind check.
-- Rebuild order puts parents before children: records, planning_items, corrections,
-- then the remaining tables, with flights/accomplishments/effective_values/counter_versions
-- after their parents. Every existing trigger on a rebuilt table is recreated below.
-- document_versions.document_id stays polymorphic (no single extension_items FK).

-- Drop the only pre-existing trigger that references records before rebuilding records.
DROP TRIGGER IF EXISTS `trg_component_status_install`;

-- 1. records.owner -> workspaces(id)
CREATE TABLE `_f01_new_records` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`kind` text NOT NULL,
	`data` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_records` (`id`,`owner`,`kind`,`data`,`updated`)
SELECT `id`,`owner`,`kind`,`data`,`updated` FROM `records`;
DROP TABLE `records`;
ALTER TABLE `_f01_new_records` RENAME TO `records`;
CREATE INDEX `records_scope_kind` ON `records` (`owner`,`kind`,`id`);
CREATE INDEX `records_aircraft_name` ON `records` (`owner`, upper(trim(json_extract(`data`,'$.name')))) WHERE `kind`='aircraft';
CREATE INDEX `records_aircraft_identity` ON `records` (`owner`, json_extract(`data`,'$.identityKey')) WHERE `kind`='aircraft' AND json_extract(`data`,'$.identityKey') IS NOT NULL;
CREATE INDEX `records_task_aircraft` ON `records` (`owner`, json_extract(`data`,'$.aircraftId')) WHERE `kind`='task';
CREATE INDEX `records_task_status` ON `records` (`owner`, json_extract(`data`,'$.status')) WHERE `kind`='task';
CREATE TRIGGER `trg_component_identity_insert`
BEFORE INSERT ON `records`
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
-- 2. planning_items.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_planning_items` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`kind` text NOT NULL,
	`code` text NOT NULL,
	`state` text NOT NULL,
	`data` text NOT NULL,
	`etag` text NOT NULL,
	`modified_by` text NOT NULL,
	`submitted_by` text,
	`reviewed_by` text,
	`approved_by` text,
	`created` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_planning_items` (`id`,`workspace_id`,`kind`,`code`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated`)
SELECT `id`,`workspace_id`,`kind`,`code`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated` FROM `planning_items`;
DROP TABLE `planning_items`;
ALTER TABLE `_f01_new_planning_items` RENAME TO `planning_items`;
CREATE UNIQUE INDEX `planning_workspace_kind_code` ON `planning_items` (`workspace_id`,`kind`,`code`);
CREATE INDEX `planning_scope_kind` ON `planning_items` (`workspace_id`,`kind`,`state`,`updated`);
CREATE INDEX `planning_component_aircraft` ON `planning_items` (`workspace_id`, `state`, json_extract(`data`,'$.installation.aircraftId')) WHERE `kind`='component' AND json_extract(`data`,'$.installation.aircraftId') IS NOT NULL;
CREATE TRIGGER `trg_planning_component_identity_insert`
BEFORE INSERT ON `planning_items`
FOR EACH ROW
WHEN NEW.kind = 'component'
BEGIN
  SELECT CASE
    WHEN json_extract(NEW.data,'$.partNumber') IS NULL OR trim(json_extract(NEW.data,'$.partNumber')) = ''
      THEN RAISE(ABORT, 'partNumber required')
    WHEN json_extract(NEW.data,'$.serialNumber') IS NULL OR trim(json_extract(NEW.data,'$.serialNumber')) = ''
      THEN RAISE(ABORT, 'serialNumber required')
  END;
END;
CREATE TRIGGER `trg_planning_component_identity_update`
BEFORE UPDATE ON `planning_items`
FOR EACH ROW
WHEN NEW.kind = 'component'
BEGIN
  SELECT CASE
    WHEN json_extract(NEW.data,'$.partNumber') IS NULL OR trim(json_extract(NEW.data,'$.partNumber')) = ''
      THEN RAISE(ABORT, 'partNumber required')
    WHEN json_extract(NEW.data,'$.serialNumber') IS NULL OR trim(json_extract(NEW.data,'$.serialNumber')) = ''
      THEN RAISE(ABORT, 'serialNumber required')
  END;
END;

-- 3. corrections.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`kind` text NOT NULL,
	`target_id` text NOT NULL,
	`state` text NOT NULL,
	`data` text NOT NULL,
	`etag` text NOT NULL,
	`modified_by` text NOT NULL,
	`submitted_by` text,
	`reviewed_by` text,
	`approved_by` text,
	`created` text NOT NULL,
	`updated` text NOT NULL,
	`effective_as_of` text,
	`root_cause` text,
	`priority` text,
	`classification` text,
	`disposition` text,
	`corrective_action_ref` text,
	`target_revision` text,
	`regulatory_notification_required` integer,
	`regulatory_notification_reference` text,
	`supersedes` text,
	`superseded_by` text,
	`quality_signoff_by` text,
	`quality_signoff_at` text,
	`rejection_reason` text,
	`partial_fields` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_corrections` (`id`,`workspace_id`,`kind`,`target_id`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated`,`effective_as_of`,`root_cause`,`priority`,`classification`,`disposition`,`corrective_action_ref`,`target_revision`,`regulatory_notification_required`,`regulatory_notification_reference`,`supersedes`,`superseded_by`,`quality_signoff_by`,`quality_signoff_at`,`rejection_reason`,`partial_fields`)
SELECT `id`,`workspace_id`,`kind`,`target_id`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated`,`effective_as_of`,`root_cause`,`priority`,`classification`,`disposition`,`corrective_action_ref`,`target_revision`,`regulatory_notification_required`,`regulatory_notification_reference`,`supersedes`,`superseded_by`,`quality_signoff_by`,`quality_signoff_at`,`rejection_reason`,`partial_fields` FROM `corrections`;
DROP TABLE `corrections`;
ALTER TABLE `_f01_new_corrections` RENAME TO `corrections`;
CREATE INDEX `corrections_priority` ON `corrections` (`workspace_id`,`priority`);
CREATE INDEX `corrections_effective_as_of` ON `corrections` (`workspace_id`,`effective_as_of`);
CREATE INDEX `corrections_superseded_by` ON `corrections` (`workspace_id`,`superseded_by`);

-- 4. program_revisions.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_program_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`code` text NOT NULL,
	`revision` text NOT NULL,
	`state` text NOT NULL,
	`data` text NOT NULL,
	`etag` text NOT NULL,
	`modified_by` text NOT NULL,
	`submitted_by` text,
	`reviewed_by` text,
	`approved_by` text,
	`created` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_program_revisions` (`id`,`workspace_id`,`code`,`revision`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated`)
SELECT `id`,`workspace_id`,`code`,`revision`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated` FROM `program_revisions`;
DROP TABLE `program_revisions`;
ALTER TABLE `_f01_new_program_revisions` RENAME TO `program_revisions`;
CREATE UNIQUE INDEX `program_workspace_code_revision` ON `program_revisions` (`workspace_id`,`code`,`revision`);

-- 5. document_versions.workspace_id -> workspaces(id); document_id stays polymorphic
CREATE TABLE `_f01_new_document_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`document_id` text NOT NULL,
	`revision` text NOT NULL,
	`storage_key` text NOT NULL,
	`file_name` text NOT NULL,
	`content_type` text NOT NULL,
	`size` text NOT NULL,
	`digest` text NOT NULL,
	`note` text NOT NULL,
	`uploaded_by` text NOT NULL,
	`published` text,
	`created` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_document_versions` (`id`,`workspace_id`,`document_id`,`revision`,`storage_key`,`file_name`,`content_type`,`size`,`digest`,`note`,`uploaded_by`,`published`,`created`)
SELECT `id`,`workspace_id`,`document_id`,`revision`,`storage_key`,`file_name`,`content_type`,`size`,`digest`,`note`,`uploaded_by`,`published`,`created` FROM `document_versions`;
DROP TABLE `document_versions`;
ALTER TABLE `_f01_new_document_versions` RENAME TO `document_versions`;
CREATE UNIQUE INDEX `document_revision` ON `document_versions` (`document_id`,`revision`);

-- 6. approval_bindings.workspace_id -> workspaces(id); entity/target_id stay polymorphic
CREATE TABLE `_f01_new_approval_bindings` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`entity` text NOT NULL,
	`target_id` text NOT NULL,
	`source_etag` text NOT NULL,
	`data` text NOT NULL,
	`created` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_approval_bindings` (`id`,`workspace_id`,`entity`,`target_id`,`source_etag`,`data`,`created`)
SELECT `id`,`workspace_id`,`entity`,`target_id`,`source_etag`,`data`,`created` FROM `approval_bindings`;
DROP TABLE `approval_bindings`;
ALTER TABLE `_f01_new_approval_bindings` RENAME TO `approval_bindings`;
CREATE UNIQUE INDEX `approval_attempt` ON `approval_bindings` (`workspace_id`,`entity`,`target_id`,`source_etag`);

-- 7. extension_items.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_extension_items` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`kind` text NOT NULL,
	`code` text NOT NULL,
	`state` text NOT NULL,
	`data` text NOT NULL,
	`etag` text NOT NULL,
	`modified_by` text NOT NULL,
	`submitted_by` text,
	`reviewed_by` text,
	`approved_by` text,
	`created` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_extension_items` (`id`,`workspace_id`,`kind`,`code`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated`)
SELECT `id`,`workspace_id`,`kind`,`code`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated` FROM `extension_items`;
DROP TABLE `extension_items`;
ALTER TABLE `_f01_new_extension_items` RENAME TO `extension_items`;
CREATE UNIQUE INDEX `extension_code` ON `extension_items` (`workspace_id`,`kind`,`code`);
CREATE INDEX `extension_scope_state` ON `extension_items` (`workspace_id`,`kind`,`state`,`updated`);
CREATE INDEX `extension_program_definition_idx` ON `extension_items` (`workspace_id`,`kind`,json_extract(`data`,'$.programId'),`code`);
CREATE INDEX `extension_task_lookup` ON `extension_items` (`workspace_id`,`kind`,json_extract(`data`,'$.taskId')) WHERE json_extract(`data`,'$.taskId') IS NOT NULL;
CREATE UNIQUE INDEX `aircraft_reference_name` ON `extension_items` (`workspace_id`, json_extract(`data`,'$.type'), COALESCE(json_extract(`data`,'$.parentId'),''), json_extract(`data`,'$.nameKey')) WHERE `kind`='aircraft_reference';
CREATE UNIQUE INDEX `aircraft_reference_code` ON `extension_items` (`workspace_id`, json_extract(`data`,'$.type'), COALESCE(json_extract(`data`,'$.parentId'),''), json_extract(`data`,'$.codeKey')) WHERE `kind`='aircraft_reference' AND json_extract(`data`,'$.codeKey')<>'';
CREATE TRIGGER `trg_one_active_install`
BEFORE INSERT ON `extension_items`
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
CREATE TRIGGER `trg_no_overlap_install`
BEFORE INSERT ON `extension_items`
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
CREATE TRIGGER `trg_valid_install_dates`
BEFORE INSERT ON `extension_items`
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
CREATE TRIGGER `trg_history_immutable_update`
BEFORE UPDATE ON `extension_items`
FOR EACH ROW
WHEN OLD.kind = 'component_compliance_history'
BEGIN
  SELECT RAISE(ABORT, 'component_compliance_history is append-only');
END;
CREATE TRIGGER `trg_history_immutable_delete`
BEFORE DELETE ON `extension_items`
FOR EACH ROW
WHEN OLD.kind = 'component_compliance_history'
BEGIN
  SELECT RAISE(ABORT, 'component_compliance_history is append-only');
END;
CREATE TRIGGER `trg_applicability_invariants`
BEFORE INSERT ON `extension_items`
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
CREATE TRIGGER `trg_applicability_invariants_update`
BEFORE UPDATE ON `extension_items`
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
CREATE TRIGGER `trg_component_status_install`
BEFORE INSERT ON `extension_items`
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
CREATE TRIGGER `trg_evidence_exception_no_update`
BEFORE UPDATE ON `extension_items`
FOR EACH ROW
WHEN OLD.kind = 'ad_evidence_migration_exception'
BEGIN
  SELECT RAISE(ABORT, 'ad_evidence_migration_exception is append-only');
END;
CREATE TRIGGER `trg_evidence_exception_no_delete`
BEFORE DELETE ON `extension_items`
FOR EACH ROW
WHEN OLD.kind = 'ad_evidence_migration_exception'
BEGIN
  SELECT RAISE(ABORT, 'ad_evidence_migration_exception is append-only');
END;
CREATE TRIGGER `trg_ad_compliance_history_immutable_update`
BEFORE UPDATE ON `extension_items`
FOR EACH ROW
WHEN OLD.kind = 'ad_compliance_history'
BEGIN
  SELECT RAISE(ABORT, 'ad_compliance_history is append-only');
END;
CREATE TRIGGER `trg_ad_compliance_history_immutable_delete`
BEFORE DELETE ON `extension_items`
FOR EACH ROW
WHEN OLD.kind = 'ad_compliance_history'
BEGIN
  SELECT RAISE(ABORT, 'ad_compliance_history is append-only');
END;

-- 8. flights.workspace_id -> workspaces(id); aircraft_id -> records(id) + kind/workspace trigger
CREATE TABLE `_f01_new_flights` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`aircraft_id` text NOT NULL,
	`reference` text NOT NULL,
	`departure` text NOT NULL,
	`data` text NOT NULL,
	`posted_by` text NOT NULL,
	`created` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
	FOREIGN KEY (`aircraft_id`) REFERENCES `records`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_flights` (`id`,`workspace_id`,`aircraft_id`,`reference`,`departure`,`data`,`posted_by`,`created`)
SELECT `id`,`workspace_id`,`aircraft_id`,`reference`,`departure`,`data`,`posted_by`,`created` FROM `flights`;
DROP TABLE `flights`;
ALTER TABLE `_f01_new_flights` RENAME TO `flights`;
CREATE UNIQUE INDEX `flight_reference` ON `flights` (`workspace_id`,`aircraft_id`,`reference`);
CREATE UNIQUE INDEX `flight_departure` ON `flights` (`workspace_id`,`aircraft_id`,`departure`);
CREATE INDEX `flights_scope_departure` ON `flights` (`workspace_id`,`departure`,`id`);
CREATE TRIGGER `trg_f01_flights_aircraft_insert`
BEFORE INSERT ON `flights`
FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM `records` r WHERE r.id = NEW.aircraft_id AND r.kind = 'aircraft' AND r.owner = NEW.workspace_id)
BEGIN
	SELECT RAISE(ABORT, 'flights.aircraft_id must reference an aircraft record in the same workspace');
END;
CREATE TRIGGER `trg_f01_flights_aircraft_update`
BEFORE UPDATE OF `aircraft_id`, `workspace_id` ON `flights`
FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM `records` r WHERE r.id = NEW.aircraft_id AND r.kind = 'aircraft' AND r.owner = NEW.workspace_id)
BEGIN
	SELECT RAISE(ABORT, 'flights.aircraft_id must reference an aircraft record in the same workspace');
END;

-- 9. accomplishments.workspace_id -> workspaces(id); task_id -> records(id) + kind/workspace trigger
CREATE TABLE `_f01_new_accomplishments` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`task_id` text NOT NULL,
	`state` text NOT NULL,
	`data` text NOT NULL,
	`etag` text NOT NULL,
	`modified_by` text NOT NULL,
	`submitted_by` text,
	`reviewed_by` text,
	`approved_by` text,
	`created` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
	FOREIGN KEY (`task_id`) REFERENCES `records`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_accomplishments` (`id`,`workspace_id`,`task_id`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated`)
SELECT `id`,`workspace_id`,`task_id`,`state`,`data`,`etag`,`modified_by`,`submitted_by`,`reviewed_by`,`approved_by`,`created`,`updated` FROM `accomplishments`;
DROP TABLE `accomplishments`;
ALTER TABLE `_f01_new_accomplishments` RENAME TO `accomplishments`;
CREATE UNIQUE INDEX `accomplishment_workspace_task` ON `accomplishments` (`workspace_id`,`task_id`);
CREATE TRIGGER `trg_f01_accomplishments_task_insert`
BEFORE INSERT ON `accomplishments`
FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM `records` r WHERE r.id = NEW.task_id AND r.kind = 'task' AND r.owner = NEW.workspace_id)
BEGIN
	SELECT RAISE(ABORT, 'accomplishments.task_id must reference a task record in the same workspace');
END;
CREATE TRIGGER `trg_f01_accomplishments_task_update`
BEFORE UPDATE OF `task_id`, `workspace_id` ON `accomplishments`
FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM `records` r WHERE r.id = NEW.task_id AND r.kind = 'task' AND r.owner = NEW.workspace_id)
BEGIN
	SELECT RAISE(ABORT, 'accomplishments.task_id must reference a task record in the same workspace');
END;

-- 10. effective_values.workspace_id -> workspaces(id); version -> corrections(id)
CREATE TABLE `_f01_new_effective_values` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`kind` text NOT NULL,
	`target_id` text NOT NULL,
	`version` text NOT NULL,
	`data` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
	FOREIGN KEY (`version`) REFERENCES `corrections`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_effective_values` (`id`,`workspace_id`,`kind`,`target_id`,`version`,`data`)
SELECT `id`,`workspace_id`,`kind`,`target_id`,`version`,`data` FROM `effective_values`;
DROP TABLE `effective_values`;
ALTER TABLE `_f01_new_effective_values` RENAME TO `effective_values`;
CREATE UNIQUE INDEX `effective_target` ON `effective_values` (`workspace_id`,`kind`,`target_id`);

-- 11. counter_versions.workspace_id -> workspaces(id); aircraft_id -> records(id);
--     correction_id -> corrections(id); component_id -> planning_items(id);
--     reverses self-link enforced by triggers (D2 Option A).
CREATE TABLE `_f01_new_counter_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`aircraft_id` text NOT NULL,
	`correction_id` text NOT NULL,
	`effective_as_of` text NOT NULL,
	`delta_hours` real NOT NULL,
	`delta_cycles` real NOT NULL,
	`hours_after` real,
	`cycles_after` real,
	`created` text NOT NULL,
	`component_id` text,
	`target_kind` text DEFAULT 'aircraft',
	`reverses` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
	FOREIGN KEY (`aircraft_id`) REFERENCES `records`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
	FOREIGN KEY (`correction_id`) REFERENCES `corrections`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
	FOREIGN KEY (`component_id`) REFERENCES `planning_items`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_counter_versions` (`id`,`workspace_id`,`aircraft_id`,`correction_id`,`effective_as_of`,`delta_hours`,`delta_cycles`,`hours_after`,`cycles_after`,`created`,`component_id`,`target_kind`,`reverses`)
SELECT `id`,`workspace_id`,`aircraft_id`,`correction_id`,`effective_as_of`,`delta_hours`,`delta_cycles`,`hours_after`,`cycles_after`,`created`,`component_id`,`target_kind`,`reverses` FROM `counter_versions`;
DROP TABLE `counter_versions`;
ALTER TABLE `_f01_new_counter_versions` RENAME TO `counter_versions`;
CREATE UNIQUE INDEX `counter_version_correction` ON `counter_versions` (`workspace_id`,`correction_id`);
CREATE INDEX `counter_version_asof` ON `counter_versions` (`workspace_id`,`aircraft_id`,`effective_as_of`);
CREATE INDEX `counter_version_component` ON `counter_versions` (`workspace_id`,`component_id`,`effective_as_of`);
CREATE UNIQUE INDEX `counter_version_reversal` ON `counter_versions` (`workspace_id`,`reverses`) WHERE `reverses` IS NOT NULL;
CREATE TRIGGER `trg_f01_counter_aircraft_insert`
BEFORE INSERT ON `counter_versions`
FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM `records` r WHERE r.id = NEW.aircraft_id AND r.kind = 'aircraft' AND r.owner = NEW.workspace_id)
BEGIN
	SELECT RAISE(ABORT, 'counter_versions.aircraft_id must reference an aircraft record in the same workspace');
END;
CREATE TRIGGER `trg_f01_counter_aircraft_update`
BEFORE UPDATE OF `aircraft_id`, `workspace_id` ON `counter_versions`
FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM `records` r WHERE r.id = NEW.aircraft_id AND r.kind = 'aircraft' AND r.owner = NEW.workspace_id)
BEGIN
	SELECT RAISE(ABORT, 'counter_versions.aircraft_id must reference an aircraft record in the same workspace');
END;
CREATE TRIGGER `trg_f01_counter_component_insert`
BEFORE INSERT ON `counter_versions`
FOR EACH ROW
WHEN NEW.component_id IS NOT NULL AND NOT EXISTS (
	SELECT 1 FROM `planning_items` p WHERE p.id = NEW.component_id AND p.kind = 'component' AND p.workspace_id = NEW.workspace_id
)
BEGIN
	SELECT RAISE(ABORT, 'counter_versions.component_id must reference a component in the same workspace');
END;
CREATE TRIGGER `trg_f01_counter_component_update`
BEFORE UPDATE OF `component_id`, `workspace_id` ON `counter_versions`
FOR EACH ROW
WHEN NEW.component_id IS NOT NULL AND NOT EXISTS (
	SELECT 1 FROM `planning_items` p WHERE p.id = NEW.component_id AND p.kind = 'component' AND p.workspace_id = NEW.workspace_id
)
BEGIN
	SELECT RAISE(ABORT, 'counter_versions.component_id must reference a component in the same workspace');
END;
CREATE TRIGGER `trg_f01_counter_reverses_insert`
BEFORE INSERT ON `counter_versions`
FOR EACH ROW
WHEN NEW.reverses IS NOT NULL AND trim(NEW.reverses) <> ''
	AND (NEW.reverses = NEW.id OR NOT EXISTS (
		SELECT 1 FROM `counter_versions` x WHERE x.id = NEW.reverses AND x.workspace_id = NEW.workspace_id
	))
BEGIN
	SELECT RAISE(ABORT, 'counter_versions.reverses must reference another version in the same workspace');
END;
CREATE TRIGGER `trg_f01_counter_reverses_update`
BEFORE UPDATE OF `reverses`, `workspace_id`, `id` ON `counter_versions`
FOR EACH ROW
WHEN (NEW.reverses IS NOT NULL AND trim(NEW.reverses) <> ''
	AND (NEW.reverses = NEW.id OR NOT EXISTS (
		SELECT 1 FROM `counter_versions` x WHERE x.id = NEW.reverses AND x.workspace_id = NEW.workspace_id
	)))
	OR ((NEW.id <> OLD.id OR NEW.workspace_id <> OLD.workspace_id) AND EXISTS (
		SELECT 1 FROM `counter_versions` x WHERE x.workspace_id = OLD.workspace_id AND x.reverses = OLD.id
	))
BEGIN
	SELECT RAISE(ABORT, 'counter_versions.reverses must reference another version in the same workspace');
END;
CREATE TRIGGER `trg_f01_counter_reverses_delete`
BEFORE DELETE ON `counter_versions`
FOR EACH ROW
WHEN EXISTS (
	SELECT 1 FROM `counter_versions` x WHERE x.workspace_id = OLD.workspace_id AND x.reverses = OLD.id
)
BEGIN
	SELECT RAISE(ABORT, 'counter_versions is referenced by a reversal row');
END;

-- Records kind/workspace guard is created after all child tables are rebuilt.
CREATE TRIGGER `trg_f01_records_kind_guard`
BEFORE UPDATE OF `kind`, `owner` ON `records`
FOR EACH ROW
WHEN (OLD.kind = 'aircraft' AND (NEW.kind <> 'aircraft' OR NEW.owner <> OLD.owner)
		AND (EXISTS (SELECT 1 FROM `flights` f WHERE f.aircraft_id = OLD.id)
			OR EXISTS (SELECT 1 FROM `counter_versions` c WHERE c.aircraft_id = OLD.id)))
	OR (OLD.kind = 'task' AND (NEW.kind <> 'task' OR NEW.owner <> OLD.owner)
		AND EXISTS (SELECT 1 FROM `accomplishments` a WHERE a.task_id = OLD.id))
BEGIN
	SELECT RAISE(ABORT, 'records kind/workspace cannot change while referenced by business rows');
END;
