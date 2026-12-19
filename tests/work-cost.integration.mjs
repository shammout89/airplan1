// P1-3 integration test: cost fields on approved tasks and work packages,
// estimated cost report in Insights, approved-only totals and no cost for an
// uninstalled component's materials.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fixture} from './controlled-fixture.mjs';

const f = await fixture();
await build({stdin: {contents: `export {GET as insights} from './app/api/insights/route';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/work-cost-insights.mjs', bundle: true, platform: 'node', format: 'esm', plugins: [{name: 'bindings', setup(b) { b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'})); b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'})); }}]});
const insightsApi = await import('../.sites-runtime/work-cost-insights.mjs');
let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
async function insights(query = '') {
  globalThis.__headers = new Headers({'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test'});
  const res = await insightsApi.insights(new Request('https://test.local/api/insights' + query, {method: 'GET'}));
  const text = await res.text();
  assert.equal(res.status, 200, 'insights GET: ' + text.slice(0, 200)); checks++;
  return {res, text, json: (res.headers.get('content-type') || '').includes('json') ? JSON.parse(text) : null};
}
try {
  // Install one component and leave the second uninstalled in the planning register.
  const now = new Date().toISOString();
  const insertComponent = async (id, name, installation) => {
    await f.db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, f.scope, 'component', 'PN-' + id, 'approved', JSON.stringify({name, partNumber: 'PN-' + id, serialNumber: 'SN-' + id, condition: 'serviceable', installation}), 'etag-' + id, 'planner', now, now).run();
  };
  await insertComponent('comp-installed', 'Installed engine', {aircraftId: f.planeId, position: 'ENG-1'});
  await insertComponent('comp-loose', 'Loose engine', null);

  // 1. Task with cost (labor + material on the installed component) is approved.
  const installedTaskId = await f.newTask('COST-T-1', {cost: {currency: 'USD', laborHours: 10, laborRate: 50, materialCost: 200, componentId: 'comp-installed'}});
  const installedTask = await f.row(installedTaskId, 'records');
  eq(installedTask.data.cost, {currency: 'USD', laborHours: 10, laborRate: 50, materialCost: 200, componentId: 'comp-installed'}, 'task cost normalized and stored');
  eq(installedTask.data.reviewState, 'approved', 'cost task is approved');

  // 2. Task with material cost on the uninstalled component is approved, but its materials are excluded.
  const looseTaskId = await f.newTask('COST-T-2', {cost: {currency: 'USD', laborHours: 4, laborRate: 25, materialCost: 900, componentId: 'comp-loose'}});
  eq((await f.row(looseTaskId, 'records')).data.reviewState, 'approved', 'uninstalled-component task is approved');

  // 3. Draft task (not approved) with cost must not be counted.
  await f.call('planner', 'data', {kind: 'task', data: {name: 'SYN COST-DRAFT', aircraftId: f.planeId, reference: 'COST-DRAFT', date: '', hours: 1500, cycles: '', status: 'open', cost: {currency: 'USD', laborHours: 100, laborRate: 100, materialCost: 1000, componentId: ''}}});
  const draftTask = await f.db.prepare("SELECT json_extract(data,'$.reviewState') AS state, id FROM records WHERE kind='task' AND json_extract(data,'$.reference')='COST-DRAFT'").first();
  eq(draftTask.state, 'draft', 'draft cost task stays draft');

  // 4. Invalid cost is rejected by validation.
  await f.call('planner', 'data', {kind: 'task', data: {name: 'SYN BAD COST', aircraftId: f.planeId, reference: 'COST-BAD', date: '', hours: 1500, cycles: '', status: 'open', cost: {currency: 'US', laborHours: 1, laborRate: 1, materialCost: 1, componentId: ''}}}, 400);
  await f.call('planner', 'data', {kind: 'task', data: {name: 'SYN NEG COST', aircraftId: f.planeId, reference: 'COST-NEG', date: '', hours: 1500, cycles: '', status: 'open', cost: {currency: 'USD', laborHours: -1, laborRate: 1, materialCost: 0, componentId: ''}}}, 400);

  // 5. Resource and work package with cost (labor + material on the installed component), then approved.
  await f.call('planner', 'planning', {action: 'save', kind: 'resource', data: {code: 'COST-R1', name: 'Cost crew', type: 'manpower', capacity: 2, availableFrom: '', availableTo: '', skills: 'synthetic', reference: 'SYN-RES'}});
  const resource = await f.db.prepare("SELECT id FROM planning_items WHERE kind='resource' AND code='COST-R1'").first();
  const pStart = new Date(Date.now() + 2 * 86400000).toISOString(), pEnd = new Date(Date.now() + 3 * 86400000).toISOString();
  const saved = await f.call('planner', 'planning', {action: 'save', kind: 'package', data: {code: 'COST-P1', name: 'Cost package', aircraftId: f.planeId, station: 'SYN', start: pStart, end: pEnd, taskIds: [installedTaskId], resources: [{resourceId: resource.id, quantity: 1}], plannedManHours: 2, reference: 'SYN-PKG', riskReference: '', notes: '', cost: {currency: 'USD', laborHours: 20, laborRate: 60, materialCost: 300, componentId: 'comp-installed'}}});
  const pkg = await f.row(saved.id, 'planning_items');
  eq(pkg.state, 'draft', 'package starts draft');
  eq(pkg.data.cost, {currency: 'USD', laborHours: 20, laborRate: 60, materialCost: 300, componentId: 'comp-installed'}, 'package cost stored');
  for (const [who, action] of [['planner', 'submit'], ['reviewer', 'review'], ['approver', 'approve']]) {
    const cur = await f.row(saved.id, 'planning_items');
    await f.call(who, 'planning', {action, id: saved.id, etag: cur.etag});
  }
  eq((await f.row(saved.id, 'planning_items')).state, 'approved', 'package approved with cost');

  // Draft package with cost must not be counted.
  const draftPkg = await f.call('planner', 'planning', {action: 'save', kind: 'package', data: {code: 'COST-PD', name: 'Draft package', aircraftId: f.planeId, station: 'SYN', start: pStart, end: pEnd, taskIds: [looseTaskId], resources: [{resourceId: resource.id, quantity: 1}], plannedManHours: 2, reference: 'SYN-PKG-D', riskReference: '', notes: '', cost: {currency: 'USD', laborHours: 50, laborRate: 80, materialCost: 5000, componentId: ''}}});
  eq((await f.row(draftPkg.id, 'planning_items')).state, 'draft', 'draft package stays draft');

  // 6. Insights built-in work-cost report.
  const rep = await insights('?report=work-cost');
  eq(rep.json.title, 'تقدير تكلفة العمل', 'work-cost report title');
  ok(Array.isArray(rep.json.columns) && rep.json.columns.includes('totalCost'), 'report exposes totalCost column');
  eq(rep.json.total, 3, 'report lists only approved cost sources (2 tasks + 1 package)');
  eq(rep.json.rows.map((r) => r.code).sort(), ['COST-P1', 'COST-T-1', 'COST-T-2'], 'report rows are approved sources');

  const tInst = rep.json.rows.find((r) => r.sourceType === 'task' && r.code === 'COST-T-1');
  const tLoose = rep.json.rows.find((r) => r.sourceType === 'task' && r.code === 'COST-T-2');
  const rPkg = rep.json.rows.find((r) => r.sourceType === 'package' && r.code === 'COST-P1');
  ok(tInst && tLoose && rPkg, 'approved task and package rows present');
  eq(tInst.laborCost, 500, 'installed task labor cost 10 × 50');
  eq(tInst.materialCost, 200, 'installed task material cost declared');
  eq(tInst.includedMaterialCost, 200, 'installed component material cost included');
  eq(tInst.excludedMaterialCost, 0, 'installed component nothing excluded');
  eq(tInst.totalCost, 700, 'installed task total 500 + 200');
  eq(tInst.componentInstalled, true, 'installed component marked installed');

  eq(tLoose.laborCost, 100, 'loose task labor cost 4 × 25');
  eq(tLoose.materialCost, 900, 'loose task material cost declared');
  eq(tLoose.includedMaterialCost, 0, 'uninstalled component materials excluded');
  eq(tLoose.excludedMaterialCost, 900, 'uninstalled component materials reported excluded');
  eq(tLoose.totalCost, 100, 'uninstalled component task total is labor only');
  eq(tLoose.componentInstalled, false, 'uninstalled component marked not installed');

  eq(rPkg.laborCost, 1200, 'package labor cost 20 × 60');
  eq(rPkg.includedMaterialCost, 300, 'package installed component materials included');
  eq(rPkg.totalCost, 1500, 'package total 1200 + 300');
  eq(rPkg.state, 'approved', 'package row shows approved state');

  // Draft sources are absent and their values do not reach the total.
  ok(!rep.json.rows.some((r) => r.code === 'COST-DRAFT' || r.code === 'COST-PD'), 'draft task and draft package costs excluded');
  eq(rep.json.summary.ignoredUnapproved, 2, 'two unapproved cost sources ignored');
  eq(rep.json.summary.currency, 'USD', 'summary currency');
  eq(rep.json.summary.laborCost, 1800, 'summary labor total 500 + 100 + 1200');
  eq(rep.json.summary.materialsCost, 500, 'summary materials total 200 + 0 + 300');
  eq(rep.json.summary.excludedMaterialCost, 900, 'summary excluded materials 900');
  eq(rep.json.summary.totalCost, 2300, 'grand total counts approved items and excludes uninstalled component material cost');
  eq(rep.json.totals, [{currency: 'USD', sources: 3, laborCost: 1800, materialsCost: 500, totalCost: 2300, excludedMaterialCost: 900}], 'currency totals match rows');
  eq(rep.json.excludedComponents.length, 1, 'one excluded component line listed');
  eq(rep.json.excludedComponents[0].code, 'COST-T-2', 'excluded line names the task');

  // 7. CSV export matches JSON rows and screen totals.
  const csvRep = await insights('?report=work-cost&format=csv');
  ok((csvRep.res.headers.get('content-type') || '').includes('text/csv'), 'CSV export content type');
  ok((csvRep.res.headers.get('content-disposition') || '').includes('AeroPlan-work-cost.csv'), 'CSV export filename');
  ok(csvRep.text.startsWith('\uFEFF'), 'CSV starts with UTF-8 BOM');
  ok(csvRep.text.includes('COST-T-1') && csvRep.text.includes('COST-T-2') && csvRep.text.includes('COST-P1'), 'CSV contains approved sources');
  ok(!csvRep.text.includes('COST-DRAFT') && !csvRep.text.includes('COST-PD'), 'CSV excludes draft sources');
  ok(csvRep.text.includes('700') && csvRep.text.includes('1500') && csvRep.text.includes('900'), 'CSV carries approved row totals and excluded material cost');
  ok(!csvRep.text.includes('5000'), 'CSV excludes draft package material cost');



  console.log(`${checks} work cost checks passed: approved tasks/packages counted, draft costs ignored, uninstalled component materials excluded, and Insights JSON/CSV match.`);
} finally {
  await f.cleanup();
}
