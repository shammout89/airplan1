CREATE TABLE `ingest_rate` (
	`token_id` text PRIMARY KEY NOT NULL,
	`window_start` text NOT NULL,
	`count` integer NOT NULL
);
