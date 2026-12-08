ALTER TABLE `corrections` ADD `effective_as_of` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `root_cause` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `priority` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `classification` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `disposition` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `corrective_action_ref` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `target_revision` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `regulatory_notification_required` integer;--> statement-breakpoint
ALTER TABLE `corrections` ADD `regulatory_notification_reference` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `supersedes` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `superseded_by` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `quality_signoff_by` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `quality_signoff_at` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `rejection_reason` text;--> statement-breakpoint
ALTER TABLE `corrections` ADD `partial_fields` text;--> statement-breakpoint
CREATE INDEX `corrections_priority` ON `corrections` (`workspace_id`,`priority`);--> statement-breakpoint
CREATE INDEX `corrections_effective_as_of` ON `corrections` (`workspace_id`,`effective_as_of`);--> statement-breakpoint
CREATE INDEX `corrections_superseded_by` ON `corrections` (`workspace_id`,`superseded_by`);
