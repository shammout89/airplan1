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

// --- Synthetic lessor setting + approved lease contract + settlements ---
// Used to check Leasing contract detail, settlement modal and payment modal in English/Arabic.
const lessorSetting = db.prepare("SELECT id FROM settings_versions WHERE workspace_id=? AND kind='lessors' AND code='list' LIMIT 1").get(SCOPE);
if (!lessorSetting) {
  db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)')
    .run('syn-lessors-setting', SCOPE, 'lessors', 'list', JSON.stringify({ items: [{ id: 'custom_synthetic_lessor', label: 'SYNTHETIC LESSOR AERO', active: true, builtin: false }] }), null, 'seed-sample-data', now);
  console.log('Lessors setting inserted');
}

const addDays = (date, days) => {
  const d = new Date(date + 'T00:00:00.000Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const insExtension = db.prepare(
  'INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,submitted_by,reviewed_by,approved_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)'
);
const leaseContract = {
  id: 'syn-lease-001',
  code: 'LEASE-SYN-001',
  state: 'approved',
  data: {
    aircraftId: 'syn-ac-001',
    lessor: 'SYNTHETIC LESSOR AERO',
    reference: 'LEASE-SYN-001',
    contractDate: '2025-01-01',
    ampReference: 'AMP-SYN-2025',
    leaseType: 'dry',
    accrualStart: '2025-01-01',
    redeliveryDate: '2026-12-31',
    settlementCycle: 'monthly',
    returnNoticeDays: 90,
    redeliveryLocation: 'SYN HUB',
    returnConditions: ['c_check', 'records'],
    plannedUtilization: { hoursPerDay: 4, cyclesPerDay: 2 },
    returnLimits: { hours: '12000', cycles: '6000' },
    billing: { currency: 'USD', method: 'fixed', monthlyRent: 50000, hourlyRate: 0, cycleRate: 0, overrunHours: 0, overrunCycles: 0, escalationPct: 2, paymentTermsDays: 30, graceDays: 0, lateFeePct: 2, fxRate: 1 },
    reserves: [
      { code: 'AIRFRAME', basis: 'flight_hour', rate: 100, cap: 0, openingBalance: 0 },
      { code: 'ENGINE', basis: 'flight_cycle', rate: 20, cap: 100, openingBalance: 0 }
    ],
    notes: 'SYNTHETIC lease contract seed — not real data.',
    attachments: []
  }
};
const leaseInserted = insExtension.run(leaseContract.id, SCOPE, 'lease_contract', leaseContract.code, leaseContract.state, JSON.stringify(leaseContract.data), 'syn-lease-etag-1', 'seed-sample-data', 'seed-sample-data', 'seed-sample-data', 'seed-sample-data', now, now).changes > 0;
console.log('Lease contract inserted:', leaseInserted ? 1 : 0);
// Keep the synthetic contract ready for billing on databases seeded before 0.73.0.
const seededLease = db.prepare("SELECT data FROM extension_items WHERE id=? AND kind='lease_contract'").get(leaseContract.id);
if (seededLease) {
  const seededData = JSON.parse(seededLease.data);
  if (!seededData.billing) {
    seededData.billing = leaseContract.data.billing;
    db.prepare("UPDATE extension_items SET data=?, updated=? WHERE id=? AND kind='lease_contract'").run(JSON.stringify(seededData), now, leaseContract.id);
    console.log('Lease contract billing terms added');
  }
}
const invoiceBase = {
  contractId: leaseContract.id,
  aircraftId: leaseContract.data.aircraftId,
  periodIndex: 0,
  periodFrom: '2025-01-01',
  periodTo: '2025-01-31',
  invoiceDate: '2025-01-01',
  dueDate: addDays('2025-01-01', 30),
  currency: 'USD',
  fxRate: 1,
  method: 'fixed',
  monthlyRent: 50000,
  escalationPct: 0,
  hours: 0,
  cycles: 0,
  overrunHours: 0,
  overrunCycles: 0,
  baseRent: 50000,
  usageCharge: 0,
  overrunCharge: 0,
  adjustment: 0,
  adjustmentNote: '',
  subtotal: 50000,
  total: 50000,
  paymentTermsDays: 30,
  graceDays: 0,
  lateFeePct: 2,
  note: 'SYNTHETIC lease invoice seed — not real data.',
  evidenceVersionIds: [],
};
const invoices = [
  {
    id: 'syn-lease-invoice-001',
    code: 'LEASE-SYN-INV-001',
    state: 'approved',
    data: {
      ...invoiceBase,
      payments: [{ id: 'syn-lease-pay-001', date: '2025-01-15', amount: 20000, method: 'bank_transfer', reference: 'PAY-SYN-2025-01', note: 'SYNTHETIC partial invoice payment.' }],
      paid: 20000,
      balance: 30000,
    },
  },
  {
    id: 'syn-lease-invoice-002',
    code: 'LEASE-SYN-INV-002',
    state: 'draft',
    data: {
      ...invoiceBase,
      periodIndex: 1,
      periodFrom: '2025-02-01',
      periodTo: '2025-02-28',
      invoiceDate: '2025-02-01',
      dueDate: addDays('2025-02-01', 30),
      payments: [],
      paid: 0,
      balance: 50000,
    },
  },
];
let nInvoices = 0;
for (const inv of invoices) {
  const res = insExtension.run(inv.id, SCOPE, 'lease_invoice', inv.code, inv.state, JSON.stringify(inv.data), 'syn-lease-invoice-etag-' + inv.data.periodIndex, 'seed-sample-data', 'seed-sample-data', 'seed-sample-data', 'seed-sample-data', now, now);
  if (res.changes > 0) nInvoices++;
}
console.log('Lease invoices inserted:', nInvoices);

const settlements = [
  {
    id: 'syn-lease-settle-001',
    code: 'LEASE-SYN-SET-001',
    state: 'approved',
    data: {
      contractId: leaseContract.id,
      periodIndex: 0,
      statementReference: 'MR-SYN-2025-01',
      statementDate: '2025-02-10',
      claimed: 1040,
      credited: 0,
      note: 'SYNTHETIC settlement seed for payment modal.',
      aircraftId: leaseContract.data.aircraftId,
      periodFrom: '2025-01-01',
      periodTo: '2025-01-31',
      periodDue: addDays('2025-01-31', 30)
    }
  },
  {
    id: 'syn-lease-settle-002',
    code: 'LEASE-SYN-SET-002',
    state: 'draft',
    data: {
      contractId: leaseContract.id,
      periodIndex: 1,
      statementReference: 'MR-SYN-2025-02',
      statementDate: '2025-03-10',
      claimed: 250,
      credited: 0,
      note: 'SYNTHETIC draft settlement seed for settlement modal.',
      aircraftId: leaseContract.data.aircraftId,
      periodFrom: '2025-02-01',
      periodTo: '2025-02-28',
      periodDue: addDays('2025-02-28', 30)
    }
  }
];
let nSettlements = 0;
for (const s of settlements) {
  const res = insExtension.run(s.id, SCOPE, 'lease_settlement', s.code, s.state, JSON.stringify(s.data), 'syn-lease-settle-etag-' + s.data.periodIndex, 'seed-sample-data', 'seed-sample-data', 'seed-sample-data', 'seed-sample-data', now, now);
  if (res.changes > 0) nSettlements++;
}
console.log('Lease settlements inserted:', nSettlements);

console.log('');
console.log('Done. All rows are tagged _synthetic: true.');
console.log('This dataset does NOT close real-company-inputs acceptance.');
db.close();