CREATE TABLE `counter_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`aircraft_id` text NOT NULL,
	`correction_id` text NOT NULL,
	`effective_as_of` text NOT NULL,
	`delta_hours` real NOT NULL,
	`delta_cycles` real NOT NULL,
	`hours_after` real,
	`cycles_after` real,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `counter_version_correction` ON `counter_versions` (`workspace_id`,`correction_id`);
--> statement-breakpoint
CREATE INDEX `counter_version_asof` ON `counter_versions` (`workspace_id`,`aircraft_id`,`effective_as_of`);
