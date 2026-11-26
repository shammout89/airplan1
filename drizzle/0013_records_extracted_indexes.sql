-- P2 #14 — indexes over the record JSON that hot paths filter on.
--
-- Expressing these as SQLite expression indexes (rather than generated columns)
-- avoids rebuilding the `records` table on existing installations: no stored row
-- changes, no data copy, and the query planner sees the same equality keys. Each
-- index is partial so it only holds the rows the corresponding query can match.
CREATE INDEX IF NOT EXISTS records_aircraft_name ON records(owner, upper(trim(json_extract(data,'$.name')))) WHERE kind='aircraft';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS records_aircraft_identity ON records(owner, json_extract(data,'$.identityKey')) WHERE kind='aircraft' AND json_extract(data,'$.identityKey') IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS records_task_aircraft ON records(owner, json_extract(data,'$.aircraftId')) WHERE kind='task';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS records_task_status ON records(owner, json_extract(data,'$.status')) WHERE kind='task';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS audit_owner_created ON audit(owner, created DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS extension_task_lookup ON extension_items(workspace_id, kind, json_extract(data,'$.taskId')) WHERE json_extract(data,'$.taskId') IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS planning_component_aircraft ON planning_items(workspace_id, state, json_extract(data,'$.installation.aircraftId')) WHERE kind='component' AND json_extract(data,'$.installation.aircraftId') IS NOT NULL;
