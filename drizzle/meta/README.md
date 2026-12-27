# Drizzle metadata note (F-08)

`_journal.json` lists all SQL migrations `0000`–`0020` so it matches the files applied by `selfhost/migrate.mjs`.

Snapshot files exist only for `0000`–`0008`. Migrations `0009`–`0020` are not represented by snapshot history. Do not run `npm run db:generate` against this metadata until a fresh snapshot baseline is built. Generating from the partial history can create conflicting migrations.

Migration rules:
- Add a new file. Do not edit an applied file; the runner rejects checksum changes.
- Add `db/migrations/*.sql` schema-object files to `db/migrations/manifest.json` in increasing version order.
- Run `tests/migration-gate.test.mjs` after changing migrations or metadata.

See `docs/MIGRATION_RUNNER_GATE.md`.
