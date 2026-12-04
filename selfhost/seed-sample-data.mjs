// Synthetic sample data seeder for AeroPlan (test/demo environments only).
// Inserts a small, clearly-labelled SYNTHETIC dataset so a fresh installation can be
// explored without real company data. Idempotent (INSERT OR IGNORE by fixed ids).
//
// Usage:
//   node selfhost/seed-sample-data.mjs --confirm [--db path/to/aeroplan.sqlite]
//
// SAFETY:
//   - Requires --confirm.
//   - Backs up the DB file before writing.
//   - All inserted rows are tagged synthetic: true and are NOT real company data.
//   - Does not satisfy real-company-inputs acceptance (synthetic != real).

import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const args = process.argv.slice(2);
const confirm = args.includes('--confirm');
const dbIdx = args.indexOf('--db');
const dbPath = dbIdx >= 0 ? resolve(args[dbIdx + 1]) : resolve(process.cwd(), 'data', 'aeroplan.sqlite');

if (!confirm) {
  console.log('AeroPlan synthetic sample-data seeder');
  console.log('-------------------------------------');
  console.log('This inserts SYNTHETIC demo data (aircraft, tasks, certificates).');
  console.log('It does NOT represent real company data and does not close');
  console.log('real-company-inputs acceptance.');
  console.log('');
  console.log('Usage: node selfhost/seed-sample-data.mjs --confirm [--db <path>]');
  process.exit(0);
}

if (!existsSync(dbPath)) {
  console.error('DB not found:', dbPath);
  console.error('Start the app once to initialise the database, then re-run.');
  process.exit(1);
}

// Backup
const backupDir = resolve(dirname(dbPath), 'backups');
mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = resolve(backupDir, `aeroplan.sqlite.pre-seed-${stamp}`);
copyFileSync(dbPath, backupPath);
console.log('Backup written:', backupPath);

const db = new DatabaseSync(dbPath, { timeout: 5000 });
db.exec('PRAGMA foreign_keys=ON;');

const SCOPE = 'maintenance-department';
const now = new Date().toISOString();

// Ensure workspace exists
const ws = db.prepare('SELECT id FROM workspaces WHERE id=?').get(SCOPE);
if (!ws) {
  db.prepare('INSERT OR IGNORE INTO workspaces(id,name,owner_user_id,created) VALUES(?,?,?,?)')
    .run(SCOPE, 'دائرة تخطيط صيانة الطائرات', 'system', now);
  console.log('Created workspace', SCOPE);
}

const insRecord = db.prepare(
  'INSERT OR IGNORE INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)'
);
const insCert = db.prepare(
  'INSERT OR IGNORE INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)'
);

// --- Synthetic aircraft (clearly labelled) ---
const aircraft = [
  {
    id: 'syn-ac-001',
    data: {
      name: 'SYN-B737-800',
      manufacturer: 'Boeing (SYNTHETIC)',
      family: '737',
      model: '737-800',
      msn: 'SYN-MSN-42001',
      fleetNumber: 'SYN-001',
      registrationCountry: 'SYN',
      authority: 'GACA (SYNTHETIC)',
      operator: 'SYNTHETIC AIRLINES',
      owner: 'SYNTHETIC LEASING (SYNTHETIC)',
      maintenanceBase: 'SYN HUB',
      icaoType: 'B738',
      engineModel: 'CFM56-7B26',
      apuModel: 'APS3200',
      fleetStatus: 'in_service',
      hours: 18420,
      cycles: 9876,
      counterSnapshot: { hours: 18420, cycles: 9876, asOf: '2026-11-01T00:00:00.000Z', reference: 'SYNTHETIC OPENING COUNTER' },
      counterAsOf: '2026-11-01T00:00:00.000Z',
      counterSource: 'SYNTHETIC OPENING COUNTER',
      counterConfirmed: true,
      manufactureDate: '2015-03-12',
      deliveryDate: '2015-06-01',
      operatorEntryDate: '2015-06-01',
      serviceDate: '2015-06-15',
      mtow: 79000,
      serviceHours: 18000,
      serviceCycles: 9500,
      nextAirworthinessReview: '2027-06-01',
      notes: 'SYNTHETIC demo aircraft — not real. Do not use for operational decisions.',
      profileStatus: 'verified',
      profileVersion: 'aircraft-card-v1',
      profileVerifiedBy: 'SYNTHETIC VERIFIER',
      profileVerifiedEmail: 'synthetic@aeroplan.test',
      profileVerifiedAt: now,
      _revision: 'syn-1',
      _synthetic: true
    }
  },
  {
    id: 'syn-ac-002',
    data: {
      name: 'SYN-A320-200',
      manufacturer: 'Airbus (SYNTHETIC)',
      family: 'A320',
      model: 'A320-232',
      msn: 'SYN-MSN-65002',
      fleetNumber: 'SYN-002',
      registrationCountry: 'SYN',
      authority: 'EASA (SYNTHETIC)',
      operator: 'SYNTHETIC AIRLINES',
      owner: 'SYNTHETIC LEASING (SYNTHETIC)',
      maintenanceBase: 'SYN HUB',
      icaoType: 'A320',
      engineModel: 'IAE V2527-A5',
      apuModel: 'APS3200',
      fleetStatus: 'in_service',
      hours: 12340,
      cycles: 8765,
      counterSnapshot: { hours: 12340, cycles: 8765, asOf: '2026-11-01T00:00:00.000Z', reference: 'SYNTHETIC OPENING COUNTER' },
      counterAsOf: '2026-11-01T00:00:00.000Z',
      counterSource: 'SYNTHETIC OPENING COUNTER',
      counterConfirmed: true,
      manufactureDate: '2018-09-20',
      deliveryDate: '2018-12-05',
      operatorEntryDate: '2018-12-05',
      serviceDate: '2018-12-20',
      mtow: 78000,
      serviceHours: 12000,
      serviceCycles: 8500,
      nextAirworthinessReview: '2027-12-05',
      notes: 'SYNTHETIC demo aircraft — not real. Do not use for operational decisions.',
      profileStatus: 'verified',
      profileVersion: 'aircraft-card-v1',
      profileVerifiedBy: 'SYNTHETIC VERIFIER',
      profileVerifiedEmail: 'synthetic@aeroplan.test',
      profileVerifiedAt: now,
      _revision: 'syn-1',
      _synthetic: true
    }
  }
];

let nAircraft = 0;
for (const a of aircraft) {
  const res = insRecord.run(a.id, SCOPE, 'aircraft', JSON.stringify(a.data), now);
  if (res.changes > 0) nAircraft++;
}
console.log('Aircraft inserted:', nAircraft);

// --- Synthetic tasks (MPD-style, clearly labelled) ---
const tasks = [
  { id: 'syn-task-001', aircraftId: 'syn-ac-001', name: 'SYNTHETIC: 737 C-Check (demo)', reference: 'SYN-MPD-737-CCHK', hours: 12000, cycles: 6000, status: 'open' },
  { id: 'syn-task-002', aircraftId: 'syn-ac-001', name: 'SYNTHETIC: 737 engine borescope (demo)', reference: 'SYN-MPD-737-BSI', hours: 3000, cycles: 1500, status: 'open' },
  { id: 'syn-task-003', aircraftId: 'syn-ac-002', name: 'SYNTHETIC: A320 12Y structural inspection (demo)', reference: 'SYN-MPD-A320-12Y', hours: 12000, cycles: 9000, status: 'open' }
];
let nTasks = 0;
for (const t of tasks) {
  const data = {
    name: t.name,
    aircraftId: t.aircraftId,
    reference: t.reference,
    date: '',
    hours: t.hours,
    cycles: t.cycles,
    status: t.status,
    reviewState: 'draft',
    custom: {},
    _revision: 'syn-1',
    _synthetic: true
  };
  const res = insRecord.run(t.id, SCOPE, 'task', JSON.stringify(data), now);
  if (res.changes > 0) nTasks++;
}
console.log('Tasks inserted:', nTasks);

// --- Synthetic aircraft certificates ---
const certs = [
  { id: 'syn-cert-001', aircraftId: 'syn-ac-001', type: 'certificate_of_airworthiness', number: 'SYN-CofA-737-001', issuer: 'GACA (SYNTHETIC)' },
  { id: 'syn-cert-002', aircraftId: 'syn-ac-002', type: 'certificate_of_airworthiness', number: 'SYN-CofA-A320-001', issuer: 'EASA (SYNTHETIC)' }
];
let nCerts = 0;
for (const c of certs) {
  const data = { aircraftId: c.aircraftId, certificateType: c.type, certificateNumber: c.number, issuingAuthority: c.issuer, issueDate: '2025-01-01', expiryDate: '2027-01-01', status: 'active', _synthetic: true };
  const res = insCert.run(c.id, SCOPE, 'aircraft_certificate', JSON.stringify(data), now);
  if (res.changes > 0) nCerts++;
}
console.log('Certificates inserted:', nCerts);

console.log('');
console.log('Done. All rows are tagged _synthetic: true.');
console.log('This dataset does NOT close real-company-inputs acceptance.');
db.close();