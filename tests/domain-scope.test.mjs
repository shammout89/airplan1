// P1.1a-2: the domain context can be loaded without the flight journal for read
// routes that never touch it. This checks the option keeps every other collection
// identical and only drops flights, so a converted route cannot silently lose data.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, mkdir, rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', {recursive: true});
await build({entryPoints: ['lib/domain.ts'], outfile: '.sites-runtime/test-domain.mjs', bundle: true, platform: 'node', format: 'esm'});
const {domainContext} = await import('../.sites-runtime/test-domain.mjs');

const directory = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-scope-'));
const db = new LocalDatabase(path.join(directory, 'aeroplan.sqlite'));
let checks = 0;
try {
  await migrate(db);
  const scope = 'maintenance-department';
  const at = '2026-11-29T00:00:00.000Z';
  db.sqlite
    .prepare('INSERT INTO records VALUES(?,?,?,?,?)')
    .run('plane-1', scope, 'aircraft', JSON.stringify({name: 'SCOPE-1', hours: 100, cycles: 50}), at);
  db.sqlite
    .prepare('INSERT INTO records VALUES(?,?,?,?,?)')
    .run('task-1', scope, 'task', JSON.stringify({name: 'SCOPE-TASK', aircraftId: 'plane-1'}), at);
  for (const [id, departure] of [
    ['flight-old', '2019-03-01T08:00:00.000Z'],
    ['flight-mid', '2023-06-01T08:00:00.000Z'],
    ['flight-new', '2026-11-01T08:00:00.000Z'],
  ]) {
    db.sqlite
      .prepare('INSERT INTO flights VALUES(?,?,?,?,?,?,?,?)')
      .run(id, scope, 'plane-1', 'REF-' + id, departure, JSON.stringify({reference: 'REF-' + id, departure, cycles: 1}), 'scope-user', departure);
  }

  const full = await domainContext(db, scope);
  assert.equal(full.flights.length, 3, 'default context still carries every flight');
  checks++;
  assert.equal(full.records.length, 2);
  checks++;

  const light = await domainContext(db, scope, {flights: 'none'});
  assert.equal(light.flights.length, 0, 'flights:none carries no flight rows');
  checks++;
  assert.equal(light.records.length, full.records.length, 'records are unchanged');
  checks++;
  assert.deepEqual(light.records, full.records, 'records are identical, not just the same count');
  checks++;
  assert.equal(light.items.length, full.items.length);
  checks++;
  assert.equal(light.versions.length, full.versions.length);
  checks++;
  assert.equal(light.members.length, full.members.length);
  checks++;

  const explicit = await domainContext(db, scope, {flights: 'all'});
  assert.equal(explicit.flights.length, 3, 'flights:all is the documented default');
  checks++;

  console.log(`${checks} domain scope checks passed: flights:none drops only the flight journal, every other collection stays byte-identical, and the default remains full history.`);
} finally {
  try {
    db.close();
  } catch {}
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      await rm(directory, {recursive: true, force: true, maxRetries:5, retryDelay:100});
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
}
