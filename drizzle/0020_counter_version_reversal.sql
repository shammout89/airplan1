ALTER TABLE `counter_versions` ADD `reverses` text;
--> statement-breakpoint
CREATE UNIQUE INDEX `counter_version_reversal` ON `counter_versions` (`workspace_id`,`reverses`) WHERE `reverses` IS NOT NULL;
