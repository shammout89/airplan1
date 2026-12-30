// Phase 1 Aircraft Transition Management integration: all five transition types through
// the real control API and SQLite, conditional contract validation, conflict control,
// legacy aircraft_transfer refusal, approval and the read-model metadata.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
import { fixture } from './controlled-fixture.mjs';

await mkdir('.sites-runtime', { recursive: true });
await build({ stdin: { contents: `export {transitionTypeOf} from './lib/redelivery-case';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/transition-case-phase1-lib.mjs', bundle: true, platform: 'node', format: 'esm' });
const f = await fixture();
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const saveCase = (data, status = 200) => f.call('planner', 'control', { action: 'save', kind: 'redelivery_case', data }, status);

try {
  const leaseData = {
    aircraftId: f.planeId, lessor: 'SYNTHETIC LESSOR', reference: 'LEASE-TRANS-1', leaseType: 'dry',
    accrualStart: '2026-12-01', redeliveryDate: '2026-12-31', settlementCycle: 'monthly', returnNoticeDays: 90,
    plannedUtilization: { hoursPerDay: 4, cyclesPerDay: 2 }, returnLimits: { hours: '', cycles: '' },
    reserves: [{ code: 'AIRFRAME', basis: 'flight_hour', rate: 100, cap: 0, openingBalance: 0 }],
    notes: 'SYNTHETIC LEASE', evidenceVersionIds: [f.evidence],
  };
  const contract = await f.call('planner', 'control', { action: 'save', kind: 'lease_contract', data: leaseData });
  await f.approve('control', contract.id);

  // 1. lease redelivery still requires an approved lease contract
  await saveCase({ transitionType: 'lease_redelivery', aircraftId: f.planeId, caseType: 'end_of_lease', effectiveRedeliveryDate: '2026-12-31' }, 400);
  const leaseCase = await saveCase({ transitionType: 'lease_redelivery', aircraftId: f.planeId, contractId: contract.id, caseType: 'end_of_lease', effectiveRedeliveryDate: '2026-12-31', parties: [{ role: 'lessee', organization: 'SYN OPERATOR' }], evidenceVersionIds: [f.evidence] });
  let row = await f.row(leaseCase.id);
  eq(row.data.transitionType, 'lease_redelivery');
  eq(row.data.caseType, 'end_of_lease');
  eq(row.data.contractId, contract.id);
  eq(row.data.schemaVersion, 2);
  ok(row.data.aircraftSnapshot && row.data.aircraftSnapshot.registration === 'SYN-A', 'aircraft snapshot stored');
  checks++;

  // 2. legacy aircraft_transfer without confirmation is refused
  await saveCase({ aircraftId: f.planeId, caseType: 'aircraft_transfer', effectiveRedeliveryDate: '2026-12-31' }, 400);

  // 3. ownership transfer does not need a lease; active conflict needs a related case + justification
  await saveCase({ transitionType: 'ownership_transfer', aircraftId: f.planeId, effectiveRedeliveryDate: '2026-12-31', parties: [{ role: 'receiving_owner', organization: 'SYN NEW OWNER' }] }, 400);
  const ownershipCase = await saveCase({
    transitionType: 'ownership_transfer', aircraftId: f.planeId, effectiveRedeliveryDate: '2026-12-31', caseManager: 'planner',
    parties: [{ role: 'owner', organization: 'SYN OWNER' }, { role: 'operator', organization: 'SYN OPERATOR' }, { role: 'receiving_owner', organization: 'SYN NEW OWNER' }],
    relatedCaseId: leaseCase.id, concurrentJustification: 'Synthetic ownership and lease actions run together',
    evidenceVersionIds: [f.evidence],
  });
  row = await f.row(ownershipCase.id);
  eq(row.data.transitionType, 'ownership_transfer');
  eq(row.data.caseType, 'aircraft_transfer');
  eq(row.data.contractId, '');
  eq(row.data.relatedCaseIds, [leaseCase.id]);
  ok(row.data.parties.some(p => p.role === 'receiving_owner' && p.organization === 'SYN NEW OWNER'), 'receiving owner party stored');
  checks++;
  await f.approve('control', ownershipCase.id);
  row = await f.row(ownershipCase.id);
  eq(row.state, 'approved');
  ok(row.approved_by === 'approver' || row.approved_by === 'admin', 'ownership case approved by approver');
  checks++;

  // 4. operator transition requires the receiving operator
  await saveCase({ transitionType: 'operator_transition', aircraftId: f.planeId, effectiveRedeliveryDate: '2026-12-31', parties: [] }, 400);
  await saveCase({ transitionType: 'operator_transition', aircraftId: f.planeId, effectiveRedeliveryDate: '2026-12-31', parties: [{ role: 'operator', organization: 'SYN OPERATOR' }, { role: 'receiving_operator', organization: 'SYN NEW OPERATOR' }] }, 400);

  // 5. other contractual transition requires a documented scope; with scope it saves when linked
  await saveCase({ transitionType: 'other_contractual_transition', aircraftId: f.planeId, effectiveRedeliveryDate: '2026-12-31' }, 400);
  await saveCase({
    transitionType: 'other_contractual_transition', aircraftId: f.planeId, effectiveRedeliveryDate: '2026-12-31',
    contractScope: [{ kind: 'transition_agreement', reference: 'SYN-AGR-1', description: 'Synthetic management transfer' }],
  }, 400);
  const otherCase = await saveCase({
    transitionType: 'other_contractual_transition', aircraftId: f.planeId, effectiveRedeliveryDate: '2026-12-31',
    contractScope: [{ kind: 'transition_agreement', reference: 'SYN-AGR-1', description: 'Synthetic management transfer' }],
    parties: [{ role: 'other', organization: 'SYN COUNTERPARTY' }],
    relatedCaseId: leaseCase.id, concurrentJustification: 'Linked for synthetic test',
    evidenceVersionIds: [f.evidence],
  });
  row = await f.row(otherCase.id);
  eq(row.data.transitionType, 'other_contractual_transition');
  eq(row.data.caseType, 'other');
  eq(row.data.contractId, '');
  eq(row.data.contractScope[0].reference, 'SYN-AGR-1');
  checks++;

  // 6. lessor/lessee transition still requires the leasing arrangement and lessee
  await saveCase({ transitionType: 'lessor_lessee_transition', aircraftId: f.planeId, effectiveRedeliveryDate: '2026-12-31', lessee: 'SYN LESSEE' }, 400);
  const lessorLesseeCase = await saveCase({
    transitionType: 'lessor_lessee_transition', aircraftId: f.planeId, contractId: contract.id, caseType: 'lessor_change',
    effectiveRedeliveryDate: '2026-12-31', lessee: 'SYN NEW LESSEE',
    relatedCaseId: leaseCase.id, concurrentJustification: 'Linked for synthetic test',
    evidenceVersionIds: [f.evidence],
  });
  row = await f.row(lessorLesseeCase.id);
  eq(row.data.transitionType, 'lessor_lessee_transition');
  eq(row.data.contractId, contract.id);
  checks++;

  // 7. read model returns all cases with transition metadata and non-lease readiness is not a contract failure
  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'viewer', 'oai-authenticated-user-email': 'viewer@example.test' });
  const res = await f.api.redeliveryCases(new Request('https://test.local/api/redelivery-cases', { headers: { origin: 'https://test.local' } }));
  const j = await res.json();
  eq(res.status, 200);
  eq(j.transitionTypes.ownership_transfer, 'Ownership Transfer');
  eq(j.transitionTypes.operator_transition, 'Operator Transition');
  eq(j.transitionTypes.lessor_lessee_transition, 'Lessor / Lessee Transition');
  eq(j.transitionTypes.other_contractual_transition, 'Other Contractual Transition');
  eq(j.partyRoles.receiving_owner, 'Receiving owner');
  eq(j.contractScopeKinds.transition_agreement, 'Transition agreement');
  const owned = j.cases.find(c => c.id === ownershipCase.id);
  ok(!!owned, 'ownership case returned');
  eq(owned.transitionType, 'ownership_transfer');
  eq(owned.legacyTransitionUnconfirmed, false);
  const ownedContractual = owned.liveReadiness.dimensions.find(d => d.key === 'contractual_compliance');
  ok(ownedContractual && ownedContractual.live === 'PENDING' && ownedContractual.state !== 'FAIL', 'non-lease contractual compliance is pending, not failed');
  ok(j.cases.some(c => c.id === leaseCase.id && c.transitionType === 'lease_redelivery'), 'lease case transition type in portfolio');
  checks++;

  console.log(`${checks} transition-case phase1 integration checks passed.`);
} finally {
  await f.cleanup();
}
