ALTER TABLE `counter_versions` ADD `component_id` text;
--> statement-breakpoint
ALTER TABLE `counter_versions` ADD `target_kind` text DEFAULT 'aircraft';
--> statement-breakpoint
CREATE INDEX `counter_version_component` ON `counter_versions` (`workspace_id`,`component_id`,`effective_as_of`);
