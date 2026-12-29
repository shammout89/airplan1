import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/return-package.ts'],
  outfile: '.sites-runtime/return-package.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const M = await import('../.sites-runtime/return-package.mjs');
let checks = 0;

const aircraft = { id: 'ac1', kind: 'aircraft', data: { name: 'SYN-A', model: 'A320', msn: '1234', hours: 1000, cycles: 500 } };
const directives = [
  { id: 'd1', kind: 'ad_directive', state: 'active', code: 'AD-1', data: { applicableModels: ['A320'], deadline: '2026-01-01' } },
  { id: 'd2', kind: 'ad_directive', state: 'active', code: 'AD-2', data: { applicableModels: ['A320'] } },
  { id: 'd3', kind: 'ad_directive', state: 'active', code: 'AD-3', data: { applicableModels: ['B737'] } },
];
const compliance = [
  { id: 'c1', kind: 'ad_compliance', data: { directiveId: 'd1', aircraftId: 'ac1', status: 'in_progress', dueDate: '2026-01-01' } },
  { id: 'c2', kind: 'ad_compliance', data: { directiveId: 'd2', aircraftId: 'ac1', status: 'compliant', complianceDate: '2026-06-01' } },
];
const components = [
  { id: 'p1', kind: 'component', data: { name: 'Pump', partNumber: 'PN1', serialNumber: 'SN1', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 150, totalCycles: 10, limitHours: 100, limitCycles: null, installation: { aircraftId: 'ac1', position: 'ENG-1' } } },
  { id: 'p2', kind: 'component', data: { name: 'Valve', partNumber: 'PN2', serialNumber: 'SN2', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 150, totalCycles: 10, limitHours: 500, limitCycles: null, installation: { aircraftId: 'ac1', position: 'WING' } } },
  { id: 'p3', kind: 'component', data: { name: 'Other', partNumber: 'PN3', serialNumber: 'SN3', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 150, totalCycles: 10, limitHours: 50, limitCycles: null, installation: { aircraftId: 'ac2', position: 'ENG' } } },
];
const leaseContracts = [{
  id: 'lc1', kind: 'lease_contract', state: 'approved', data: {
    aircraftId: 'ac1', accrualStart: '2026-01-01', redeliveryDate: '2027-01-01',
    plannedUtilization: { hoursPerDay: 2, cyclesPerDay: 1 },
    reserves: [{ code: 'MR1', basis: 'flight_hour', rate: 10, cap: 0, openingBalance: 0 }],
    returnLimits: { hours: '', cycles: '' }, settlementCycle: 'monthly', returnNoticeDays: 90,
  },
}];
const documents = [
  { id: 'doc1', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'aircraft', id: 'ac1' }] } },
  { id: 'doc2', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'aircraft', id: 'ac2' }] } },
];
const versions = [
  { id: 'v1', document_id: 'doc1', published: '2026-11-01T00:00:00.000Z', file_name: 'a.pdf', revision: 'A', digest: 'ab'.repeat(32) },
  { id: 'v2', document_id: 'doc1', published: null, file_name: 'b.pdf', revision: 'B', digest: 'cd'.repeat(32) },
  { id: 'v3', document_id: 'doc2', published: '2026-11-01T00:00:00.000Z', file_name: 'c.pdf', revision: 'A', digest: 'ef'.repeat(32) },
];
const flights = [{ aircraft_id: 'ac1', data: { departure: '2026-06-01T10:00:00.000Z', durationMinutes: 120, cycles: 1 } }];

const generatedAt = '2026-12-04T00:00:00.000Z';
const pkg = await M.buildReturnPackage({ aircraft, directives, compliance, components, leaseContracts, documents, versions, flights, generatedAt });

// 1. package identity and digest
assert.equal(pkg.format, 'AeroPlan-return-package-v1');
assert.equal(pkg.aircraftId, 'ac1');
assert.equal(pkg.generatedAt, generatedAt);
assert.match(pkg.digest, /^[0-9a-f]{64}$/);
checks++;

// 2. AD totals: only applicable directives, overdue through due date
assert.equal(pkg.totals.adApplicable, 2);
assert.equal(pkg.totals.adCompliant, 1);
assert.equal(pkg.totals.adOverdue, 1);
checks++;

// 3. components: only installed on this aircraft, expired flagged
assert.equal(pkg.totals.components, 2);
assert.equal(pkg.totals.componentsExpired, 1);
checks++;

// 4. reserve accrual from recorded flight hours
assert.equal(pkg.leaseContractId, 'lc1');
assert.equal(pkg.totals.reserveAccrued, 20);
checks++;

// 5. only published evidence linked to this aircraft
assert.equal(pkg.totals.evidencePublished, 1);
assert.equal(pkg.sections.find(s => s.kind === 'evidence').items[0].id, 'v1');
checks++;

// 6. sections present with assumptions
assert.deepEqual(pkg.sections.map(s => s.kind), ['ad_compliance', 'components', 'maintenance_reserve', 'evidence']);
assert.ok(pkg.assumptions.length >= 3);
checks++;

// 7. verify unsigned package against its digest
const ok = await M.verifyReturnPackage(pkg);
assert.equal(ok.valid, true, JSON.stringify(ok.problems));
checks++;

// 8. tampered package fails digest verification
const tampered = { ...pkg, totals: { ...pkg.totals, adOverdue: 0 } };
const bad = await M.verifyReturnPackage(tampered);
assert.equal(bad.valid, false);
checks++;

// 9. sign and verify with the audit key
const key = new Uint8Array(32).fill(7);
const signedPkg = await M.signReturnPackage(pkg, 'approver', key);
assert.equal(signedPkg.signature.signer, 'approver');
assert.ok(signedPkg.signature.keyId);
const sv = await M.verifyReturnPackage(signedPkg, key);
assert.equal(sv.valid, true, JSON.stringify(sv.problems));
checks++;

// 10. wrong key fails
const wrong = new Uint8Array(32).fill(1);
const wv = await M.verifyReturnPackage(signedPkg, wrong);
assert.equal(wv.valid, false);
checks++;

// 11. unsigned package rejected when a key is supplied
const uv = await M.verifyReturnPackage(pkg, key);
assert.equal(uv.valid, false);
checks++;

// 12. invalid key length rejected at signing
let threw = false;
try { await M.signReturnPackage(pkg, 'approver', new Uint8Array(16)); } catch { threw = true; }
assert.ok(threw);
checks++;

// 13. missing aircraft rejected
let missing = false;
try { await M.buildReturnPackage({ aircraft: { data: { name: 'x' } }, generatedAt }); } catch { missing = true; }
assert.ok(missing);
checks++;

// ── indirect evidence chains ────────────────────────────────────────────────
const taskAircraft = { id: 't1', kind: 'task', data: { aircraftId: 'ac1', name: 'Task 1', programRevisionId: 'pr1' } };
const taskOther = { id: 't2', kind: 'task', data: { aircraftId: 'ac2', name: 'Other task' } };
const completion = { id: 'x1', task_id: 't1' };
const workCard = { id: 'wc1', kind: 'work_card', data: { taskId: 't1' } };
const packageItem = { id: 'pk1', kind: 'package', data: { taskIds: ['t1'] } };
const defect = { id: 'def1', kind: 'defect', data: { aircraftId: 'ac1' } };
const deferral = { id: 'df1', kind: 'deferral', data: { defectId: 'def1' } };
const assembly = { id: 'as1', kind: 'assembly', data: { parentComponentId: 'p1', childComponentId: 'p9' } };
const assembly2 = { id: 'as2', kind: 'assembly', data: { parentComponentId: 'p10', childComponentId: 'p9' } };
const assembly3 = { id: 'as3', kind: 'assembly', data: { parentComponentId: 'pX', childComponentId: 'pY' } };
const extraDocuments = [
  { id: 'docTask', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'task', id: 't1' }] } },
  { id: 'docExec', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'execution', id: 'x1' }] } },
  { id: 'docWork', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'work_card', id: 'wc1' }] } },
  { id: 'docPkg', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'package', id: 'pk1' }] } },
  { id: 'docDeferral', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'deferral', id: 'df1' }] } },
  { id: 'docAsm', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'assembly', id: 'as1' }] } },
  { id: 'docOtherTask', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'task', id: 't2' }] } },
  { id: 'docCited', kind: 'document', state: 'approved', data: { activeLinks: [] } },
  { id: 'docProgram', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'program', id: 'pr1' }] } },
  { id: 'docAsm2', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'assembly', id: 'as2' }] } },
  { id: 'docParent', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'component', id: 'p10' }] } },
  { id: 'docUnrelatedAsm', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'assembly', id: 'as3' }] } },
];
const extraVersions = extraDocuments.map((d) => {
  const key = d.id.replace('doc', 'v');
  return { id: key, document_id: d.id, published: '2026-11-01T00:00:00.000Z', file_name: d.id + '.pdf', revision: 'A', digest: '11'.repeat(32) };
});
const complianceWithEvidence = compliance.map((c) => c.id === 'c2' ? { ...c, data: { ...c.data, evidenceVersionId: 'vCited' } } : c);

const pkg2 = await M.buildReturnPackage({
  aircraft, directives, compliance: complianceWithEvidence, components, leaseContracts, flights, generatedAt,
  defects: [defect, deferral], tasks: [taskAircraft, taskOther], completions: [completion],
  workCards: [workCard], assemblies: [assembly, assembly2, assembly3], packages: [packageItem],
  documents: [...documents, ...extraDocuments], versions: [...versions, ...extraVersions],
});
const evidenceIds = pkg2.sections.find(s => s.kind === 'evidence').items.map(i => i.id).sort();

// 14. task-linked published document counts
assert.ok(evidenceIds.includes('vTask'));
checks++;
// 15. execution- and work-card-linked documents count
assert.ok(evidenceIds.includes('vExec'));
assert.ok(evidenceIds.includes('vWork'));
checks++;
// 16. package- and deferral-linked documents count
assert.ok(evidenceIds.includes('vPkg'));
assert.ok(evidenceIds.includes('vDeferral'));
checks++;
// 17. assembly of an installed component counts
assert.ok(evidenceIds.includes('vAsm'));
checks++;
// 18. AD compliance evidenceVersionId counts even without a document link
assert.ok(evidenceIds.includes('vCited'));
checks++;
// 19. a task belonging to another aircraft does not qualify
assert.ok(!evidenceIds.includes('vOtherTask'));
checks++;
// 20. program-revision-linked published document counts
assert.ok(evidenceIds.includes('vProgram'));
checks++;
// 21. second-level assembly above the installed component counts
assert.ok(evidenceIds.includes('vAsm2'));
checks++;
// 22. parent component reached through the assembly hierarchy counts
assert.ok(evidenceIds.includes('vParent'));
checks++;
// 23. an unrelated assembly tree is excluded
assert.ok(!evidenceIds.includes('vUnrelatedAsm'));
checks++;
// 24. total indirect evidence count
assert.equal(pkg2.totals.evidencePublished, 11, JSON.stringify(evidenceIds));
checks++;
// 25. the direct package is unchanged
assert.equal(pkg.totals.evidencePublished, 1);
checks++;

// readiness gate reflects overdue AD
assert.equal(pkg.readiness.ready, false);
assert.ok(pkg.readiness.blockers.some((b) => b.includes('متجاوز')));
checks++;

// readiness gate: compliant ADs with clean components, evidence, contract and reserve
const readyInput = {
  aircraft, directives: [directives[1]], compliance: [compliance[1]],
  components: [components[1]], leaseContracts, documents, versions, flights, generatedAt,
};
const readyPkg = await M.buildReturnPackage(readyInput);
assert.equal(readyPkg.totals.adPending, 0);
assert.equal(readyPkg.readiness.ready, true, JSON.stringify(readyPkg.readiness));
checks++;

// 31. a pending AD (applicable, no compliance record) blocks readiness
const pendingDirective = { id: 'd4', kind: 'ad_directive', state: 'active', code: 'AD-4', data: { applicableModels: ['A320'], deadline: '2027-01-01' } };
const pendingPkg = await M.buildReturnPackage({ ...readyInput, directives: [directives[1], pendingDirective] });
assert.equal(pendingPkg.totals.adPending, 1);
assert.equal(pendingPkg.readiness.ready, false);
assert.equal(pendingPkg.readiness.checks.find((c) => c.key === 'ad_compliance').ok, false);
assert.ok(pendingPkg.readiness.blockers.some((b) => b.includes('معلق')));
checks++;

// 32. an unverified AD (MSN not registered, no compliance record) blocks readiness
const noMsnAircraft = { id: 'ac1', kind: 'aircraft', data: { name: 'SYN-A', model: 'A320', msn: '', hours: 1000, cycles: 500 } };
const unverifiedDirective = { id: 'd5', kind: 'ad_directive', state: 'active', code: 'AD-5', data: { applicableModels: ['A320'], msnFrom: 1, msnTo: 5000 } };
const unverifiedPkg = await M.buildReturnPackage({ ...readyInput, aircraft: noMsnAircraft, directives: [directives[1], unverifiedDirective] });
assert.equal(unverifiedPkg.totals.adPending, 1);
assert.equal(unverifiedPkg.readiness.ready, false);
assert.equal(unverifiedPkg.readiness.checks.find((c) => c.key === 'ad_compliance').ok, false);
assert.ok(unverifiedPkg.readiness.blockers.some((b) => b.includes('غير محقق')));
checks++;

// 26. every evidence item carries the chain it was found through
const viaOf = (id) => pkg2.sections.find(s => s.kind === 'evidence').items.find(i => i.id === id)?.via;
assert.equal(viaOf('v1'), 'direct');
assert.equal(viaOf('vTask'), 'task');
assert.equal(viaOf('vExec'), 'execution');
assert.equal(viaOf('vWork'), 'work_card');
assert.equal(viaOf('vPkg'), 'package');
assert.equal(viaOf('vProgram'), 'program');
assert.equal(viaOf('vDeferral'), 'deferral');
assert.equal(viaOf('vCited'), 'ad_citation');
checks++;
// 27. assembly chain labels both the assembly record and the parent component
assert.equal(viaOf('vAsm'), 'assembly');
assert.equal(viaOf('vAsm2'), 'assembly');
assert.equal(viaOf('vParent'), 'assembly');
checks++;
// 28. a direct-only package labels its evidence direct
assert.equal(pkg.sections.find(s => s.kind === 'evidence').items[0].via, 'direct');
checks++;

// 29. every evidence item carries a human-readable chain label in the package data
const evidenceWithLabels = pkg2.sections.find(s => s.kind === 'evidence').items;
assert.ok(evidenceWithLabels.every(i => typeof i.viaLabel === 'string' && i.viaLabel.length > 0), JSON.stringify(evidenceWithLabels.map(i => [i.id, i.viaLabel])));
assert.equal(evidenceWithLabels.find(i => i.id === 'vTask').viaLabel, 'مهمة');
assert.equal(evidenceWithLabels.find(i => i.id === 'vWork').viaLabel, 'بطاقة عمل');
assert.equal(evidenceWithLabels.find(i => i.id === 'vProgram').viaLabel, 'إصدار برنامج');
assert.equal(evidenceWithLabels.find(i => i.id === 'vAsm').viaLabel, 'تجميعة');
assert.equal(evidenceWithLabels.find(i => i.id === 'vCited').viaLabel, 'استشهاد امتثال AD');
checks++;

// 30. the labels are part of the hashed payload (changing one breaks the digest)
const relabeled = JSON.parse(JSON.stringify(pkg2));
relabeled.sections.find(s => s.kind === 'evidence').items.find(i => i.id === 'vTask').viaLabel = 'مختلف';
const relabeledCheck = await M.verifyReturnPackage(relabeled);
assert.equal(relabeledCheck.valid, false);
checks++;

console.log(`${checks} return-package checks passed.`);
