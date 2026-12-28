-- F-01 Stage A — core workspace and relational foreign keys (approved D1–D8).
-- D1: ON DELETE RESTRICT for all links; no CASCADE or SET NULL.
-- D2 Option A: table rebuilds for non-self links; triggers for settings_versions.previous_id.
-- D5: members.user_id and alert_receipts.user_id stay runtime-specific (no _local_users FK).
-- D4: empty optional settings_versions.previous_id strings stay accepted.
-- Parents are rebuilt before children: ingest_tokens -> ingest_rate,
-- backup_catalog -> restore_runs -> restore_rows. workspaces is not rebuilt.

-- 1. members.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_members` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`email` text NOT NULL,
	`user_id` text,
	`role` text NOT NULL,
	`state` text NOT NULL,
	`created` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_members` (`id`,`workspace_id`,`email`,`user_id`,`role`,`state`,`created`,`updated`)
SELECT `id`,`workspace_id`,`email`,`user_id`,`role`,`state`,`created`,`updated` FROM `members`;
DROP TABLE `members`;
ALTER TABLE `_f01_new_members` RENAME TO `members`;
CREATE UNIQUE INDEX `member_workspace_email` ON `members` (`workspace_id`,`email`);
CREATE UNIQUE INDEX `member_workspace_user` ON `members` (`workspace_id`,`user_id`);

-- 2. settings_versions.workspace_id -> workspaces(id); previous_id enforced by triggers
CREATE TABLE `_f01_new_settings_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`kind` text NOT NULL,
	`code` text NOT NULL,
	`data` text NOT NULL,
	`previous_id` text,
	`created_by` text NOT NULL,
	`created` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_settings_versions` (`id`,`workspace_id`,`kind`,`code`,`data`,`previous_id`,`created_by`,`created`)
SELECT `id`,`workspace_id`,`kind`,`code`,`data`,`previous_id`,`created_by`,`created` FROM `settings_versions`;
DROP TABLE `settings_versions`;
ALTER TABLE `_f01_new_settings_versions` RENAME TO `settings_versions`;
CREATE INDEX `settings_scope_version` ON `settings_versions` (`workspace_id`,`kind`,`code`,`created`);
CREATE TRIGGER `trg_f01_settings_previous_insert`
BEFORE INSERT ON `settings_versions`
FOR EACH ROW
WHEN NEW.previous_id IS NOT NULL AND trim(NEW.previous_id) <> ''
	AND (NEW.previous_id = NEW.id OR NOT EXISTS (
		SELECT 1 FROM `settings_versions` x WHERE x.id = NEW.previous_id AND x.workspace_id = NEW.workspace_id
	))
BEGIN
	SELECT RAISE(ABORT, 'settings_versions.previous_id must reference an earlier version in the same workspace');
END;
CREATE TRIGGER `trg_f01_settings_previous_update`
BEFORE UPDATE OF `previous_id`, `workspace_id`, `id` ON `settings_versions`
FOR EACH ROW
WHEN (NEW.previous_id IS NOT NULL AND trim(NEW.previous_id) <> ''
	AND (NEW.previous_id = NEW.id OR NOT EXISTS (
		SELECT 1 FROM `settings_versions` x WHERE x.id = NEW.previous_id AND x.workspace_id = NEW.workspace_id
	)))
	OR ((NEW.id <> OLD.id OR NEW.workspace_id <> OLD.workspace_id) AND EXISTS (
		SELECT 1 FROM `settings_versions` x WHERE x.workspace_id = OLD.workspace_id AND x.previous_id = OLD.id
	))
BEGIN
	SELECT RAISE(ABORT, 'settings_versions.previous_id must reference an earlier version in the same workspace');
END;
CREATE TRIGGER `trg_f01_settings_previous_delete`
BEFORE DELETE ON `settings_versions`
FOR EACH ROW
WHEN EXISTS (
	SELECT 1 FROM `settings_versions` x WHERE x.workspace_id = OLD.workspace_id AND x.previous_id = OLD.id
)
BEGIN
	SELECT RAISE(ABORT, 'settings_versions is referenced by a newer version');
END;

-- 3. ingest_tokens.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_ingest_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`label` text NOT NULL,
	`token_hash` text NOT NULL,
	`created_by` text NOT NULL,
	`created` text NOT NULL,
	`revoked_by` text,
	`revoked_at` text,
	`last_used_at` text,
	`expires_at` text,
	`require_signature` integer NOT NULL DEFAULT 0,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_ingest_tokens` (`id`,`workspace_id`,`label`,`token_hash`,`created_by`,`created`,`revoked_by`,`revoked_at`,`last_used_at`,`expires_at`,`require_signature`)
SELECT `id`,`workspace_id`,`label`,`token_hash`,`created_by`,`created`,`revoked_by`,`revoked_at`,`last_used_at`,`expires_at`,`require_signature` FROM `ingest_tokens`;
DROP TABLE `ingest_tokens`;
ALTER TABLE `_f01_new_ingest_tokens` RENAME TO `ingest_tokens`;
CREATE UNIQUE INDEX `ingest_token_hash` ON `ingest_tokens` (`token_hash`);

-- 4. ingest_rate.token_id -> ingest_tokens(id)
CREATE TABLE `_f01_new_ingest_rate` (
	`token_id` text PRIMARY KEY NOT NULL,
	`window_start` text NOT NULL,
	`count` integer NOT NULL,
	FOREIGN KEY (`token_id`) REFERENCES `ingest_tokens`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_ingest_rate` (`token_id`,`window_start`,`count`)
SELECT `token_id`,`window_start`,`count` FROM `ingest_rate`;
DROP TABLE `ingest_rate`;
ALTER TABLE `_f01_new_ingest_rate` RENAME TO `ingest_rate`;

-- 5. alert_receipts.workspace_id -> workspaces(id); user_id stays runtime-specific (D5)
CREATE TABLE `_f01_new_alert_receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`user_id` text NOT NULL,
	`fingerprint` text NOT NULL,
	`created` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_alert_receipts` (`id`,`workspace_id`,`user_id`,`fingerprint`,`created`)
SELECT `id`,`workspace_id`,`user_id`,`fingerprint`,`created` FROM `alert_receipts`;
DROP TABLE `alert_receipts`;
ALTER TABLE `_f01_new_alert_receipts` RENAME TO `alert_receipts`;
CREATE UNIQUE INDEX `alert_receipt` ON `alert_receipts` (`workspace_id`,`user_id`,`fingerprint`);

-- 6. backup_catalog.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_backup_catalog` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`storage_key` text NOT NULL,
	`digest` text NOT NULL,
	`manifest` text NOT NULL,
	`created_by` text NOT NULL,
	`created` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_backup_catalog` (`id`,`workspace_id`,`storage_key`,`digest`,`manifest`,`created_by`,`created`)
SELECT `id`,`workspace_id`,`storage_key`,`digest`,`manifest`,`created_by`,`created` FROM `backup_catalog`;
DROP TABLE `backup_catalog`;
ALTER TABLE `_f01_new_backup_catalog` RENAME TO `backup_catalog`;

-- 7. restore_runs.workspace_id -> workspaces(id); backup_id -> backup_catalog(id)
CREATE TABLE `_f01_new_restore_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`backup_id` text NOT NULL,
	`state` text NOT NULL,
	`report` text NOT NULL,
	`created_by` text NOT NULL,
	`created` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
	FOREIGN KEY (`backup_id`) REFERENCES `backup_catalog`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_restore_runs` (`id`,`workspace_id`,`backup_id`,`state`,`report`,`created_by`,`created`,`updated`)
SELECT `id`,`workspace_id`,`backup_id`,`state`,`report`,`created_by`,`created`,`updated` FROM `restore_runs`;
DROP TABLE `restore_runs`;
ALTER TABLE `_f01_new_restore_runs` RENAME TO `restore_runs`;

-- 8. restore_rows.workspace_id -> workspaces(id); run_id -> restore_runs(id) (D1: RESTRICT)
CREATE TABLE `_f01_new_restore_rows` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`run_id` text NOT NULL,
	`table_name` text NOT NULL,
	`row_id` text NOT NULL,
	`payload` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
	FOREIGN KEY (`run_id`) REFERENCES `restore_runs`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_restore_rows` (`id`,`workspace_id`,`run_id`,`table_name`,`row_id`,`payload`)
SELECT `id`,`workspace_id`,`run_id`,`table_name`,`row_id`,`payload` FROM `restore_rows`;
DROP TABLE `restore_rows`;
ALTER TABLE `_f01_new_restore_rows` RENAME TO `restore_rows`;
CREATE UNIQUE INDEX `restore_run_row` ON `restore_rows` (`run_id`,`table_name`,`row_id`);

-- 9. write_leases.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_write_leases` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`actor` text NOT NULL,
	`created` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_write_leases` (`id`,`workspace_id`,`actor`,`created`)
SELECT `id`,`workspace_id`,`actor`,`created` FROM `write_leases`;
DROP TABLE `write_leases`;
ALTER TABLE `_f01_new_write_leases` RENAME TO `write_leases`;

-- 10. planning_mutex.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_planning_mutex` (
	`workspace_id` text PRIMARY KEY NOT NULL,
	`version` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_planning_mutex` (`workspace_id`,`version`)
SELECT `workspace_id`,`version` FROM `planning_mutex`;
DROP TABLE `planning_mutex`;
ALTER TABLE `_f01_new_planning_mutex` RENAME TO `planning_mutex`;

-- 11. recovery_control.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_recovery_control` (
	`workspace_id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`epoch` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_recovery_control` (`workspace_id`,`mode`,`epoch`,`updated`)
SELECT `workspace_id`,`mode`,`epoch`,`updated` FROM `recovery_control`;
DROP TABLE `recovery_control`;
ALTER TABLE `_f01_new_recovery_control` RENAME TO `recovery_control`;

-- 12. acceptance_checks.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_acceptance_checks` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`case_id` text NOT NULL,
	`release` text NOT NULL,
	`data` text NOT NULL,
	`tester` text NOT NULL,
	`created` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_acceptance_checks` (`id`,`workspace_id`,`case_id`,`release`,`data`,`tester`,`created`)
SELECT `id`,`workspace_id`,`case_id`,`release`,`data`,`tester`,`created` FROM `acceptance_checks`;
DROP TABLE `acceptance_checks`;
ALTER TABLE `_f01_new_acceptance_checks` RENAME TO `acceptance_checks`;

-- 13. import_batches.workspace_id -> workspaces(id)
CREATE TABLE `_f01_new_import_batches` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`kind` text NOT NULL,
	`state` text NOT NULL,
	`data` text NOT NULL,
	`etag` text NOT NULL,
	`created_by` text NOT NULL,
	`created` text NOT NULL,
	`updated` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
);
INSERT INTO `_f01_new_import_batches` (`id`,`workspace_id`,`kind`,`state`,`data`,`etag`,`created_by`,`created`,`updated`)
SELECT `id`,`workspace_id`,`kind`,`state`,`data`,`etag`,`created_by`,`created`,`updated` FROM `import_batches`;
DROP TABLE `import_batches`;
ALTER TABLE `_f01_new_import_batches` RENAME TO `import_batches`;
