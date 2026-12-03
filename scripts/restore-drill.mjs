#!/usr/bin/env node
// P1.5 — automated restore drill.
//
// Builds a disposable installation, captures one encrypted full backup, verifies
// it, restores it into an empty target and compares what came back (accounts,
// rows, file objects, session revocation, write gate) with what went in. Any
// mismatch exits non-zero so CI can gate on it. No production data is touched.
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { LocalDatabase, LocalBucket } from '../selfhost/storage.mjs';
import { LocalAuth } from '../selfhost/auth.mjs';
import { migrate, bootstrapWorkspace } from '../selfhost/migrate.mjs';
import { captureFullBackup, verifyFullBackup, restoreFullBackup } from '../selfhost/full-backup.mjs';

const root = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-restore-drill-'));
const dataDirectory = path.join(root, 'data');
const destination = path.join(root, 'destination');
const keyFile = path.join(root, 'drill.key');
const target = path.join(root, 'restored');
await mkdir(destination, { recursive: true });
await writeFile(keyFile, randomBytes(32).toString('base64') + '\n', { mode: 0o600 });

const started = Date.now();
const db = new LocalDatabase(path.join(dataDirectory, 'aeroplan.sqlite'));
const bucket = new LocalBucket(db, path.join(dataDirectory, 'objects'));
const steps = [];
const step = (name, detail = {}) => steps.push({ name, at: new Date().toISOString(), ...detail });

try {
  await migrate(db, process.cwd());
  const auth = new LocalAuth(db);
  const owner = await auth.initializeOwner('drill@example.test', 'Restore drill owner', 'Restore-drill!123');
  await bootstrapWorkspace(db, owner);
  await auth.login(owner.email, 'Restore-drill!123', 'drill');
  await bucket.put('documents/drill/synthetic', new TextEncoder().encode('%PDF-1.4 restore drill object'));
  step('seed', { accounts: db.sqlite.prepare('SELECT count(*) n FROM _local_users').get().n, sessions: db.sqlite.prepare('SELECT count(*) n FROM _local_sessions').get().n });

  const receipt = await captureFullBackup({ db, dataDirectory, destination, keyFile });
  if (receipt.status !== 'verified') throw Error('capture was not verified');
  step('capture', { archive: receipt.name, bytes: receipt.size, sha256: receipt.archiveSha256 });

  const archive = path.join(destination, receipt.name);
  const verification = await verifyFullBackup(archive, keyFile);
  if (verification.archiveSha256 !== receipt.archiveSha256) throw Error('archive digest changed between capture and verify');
  step('verify', { accounts: verification.accounts, objects: verification.objects, tables: Object.keys(verification.tableCounts || {}).length });

  const report = await restoreFullBackup(archive, keyFile, target);
  if (report.writeMode !== 'maintenance') throw Error('restored installation is not in maintenance mode');
  if (report.sessionsRevoked !== true) throw Error('sessions were not revoked by restore');
  step('restore', { target, writeMode: report.writeMode });

  const restored = new DatabaseSync(path.join(target, 'aeroplan.sqlite'), { readOnly: true });
  try {
    const compare = (sql, label) => {
      const before = db.sqlite.prepare(sql).get();
      const after = restored.prepare(sql).get();
      if (JSON.stringify(before) !== JSON.stringify(after)) throw Error(`${label} mismatch: ${JSON.stringify(before)} != ${JSON.stringify(after)}`);
      return before;
    };
    const users = compare('SELECT count(*) n FROM _local_users', 'accounts');
    compare('SELECT count(*) n FROM workspaces', 'workspaces');
    compare('SELECT count(*) n FROM records', 'records');
    const liveSessions = restored.prepare('SELECT count(*) n FROM _local_sessions').get().n;
    if (liveSessions !== 0) throw Error('restored installation kept live sessions');
    const gate = restored.prepare("SELECT mode FROM recovery_control WHERE workspace_id='maintenance-department'").get();
    if (gate?.mode !== 'maintenance') throw Error('write gate missing after restore');
    step('compare', { accounts: users.n, sessionsRevoked: liveSessions === 0 });
  } finally {
    restored.close();
  }

  const blobs = await bucketList(db);
  if (!blobs.length) throw Error('no file objects were captured');
  const objectFile = await readFile(path.join(target, 'objects', blobs[0]));
  if (objectFile.length === 0) throw Error('restored object is empty');
  step('objects', { files: (await bucketList(db)).length });

  const summary = {
    ok: true,
    format: 'AeroPlan-restore-drill-v1',
    at: new Date().toISOString(),
    durationMs: Date.now() - started,
    archiveBytes: receipt.size,
    archiveSha256: receipt.archiveSha256,
    steps,
  };
  console.log(JSON.stringify(summary, null, 2));
} catch (error) {
  console.error(JSON.stringify({ ok: false, at: new Date().toISOString(), durationMs: Date.now() - started, error: error.message, steps }, null, 2));
  process.exitCode = 1;
} finally {
  db.close();
  // Windows occasionally reports ENOTEMPTY while a just-closed handle drains.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await rm(root, { recursive: true, force: true });
      break;
    } catch (error) {
      if (attempt === 4) console.error('cleanup skipped:', error.code || error.message);
      await new Promise((done) => setTimeout(done, 100));
    }
  }
}

async function bucketList(database) {
  const rows = database.sqlite.prepare('SELECT blob FROM _local_objects ORDER BY blob').all();
  return rows.map((r) => r.blob);
}
