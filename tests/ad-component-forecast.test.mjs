// Component-level recurring AD forecast (0.73.x fix).
// A component has no AD counters of its own: the recurring FH/FC dimension must be
// compared against the CURRENT counters of the host aircraft it is installed on.
// The old route passed the last compliance reading as if it were the aircraft
// counter, so target - now was always the interval and the cell never turned
// due_soon/overdue. This test pins the host-aircraft rule and the two states.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';

const bundle=await build({
 stdin:{
  contents:`export {componentComplianceForecast} from './lib/fleet-compliance';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 bundle:true,
 write:false,
 platform:'node',
 format:'esm'
});
const {componentComplianceForecast}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const today='2026-06-01';
const directive={state:'active',data:{recurring:true,recurringIntervalHours:500}};
const record={status:'compliant',complianceDate:'2026-01-01',complianceHours:'1000'};
const component={data:{currentAircraftId:'plane-1'}};
const plane=(hours)=>({id:'plane-1',data:{hours}});

// Compliant at 1000 FH, interval 500 FH → target 1500 FH.
const dueSoon=componentComplianceForecast(directive,record,today,component,[plane(1450)]);
assert.equal(dueSoon.dueState,'due_soon','50 FH remaining vs 100 FH threshold → قريب الاستحقاق');
assert.equal(dueSoon.nextDueCounter.hours,1500,'target keeps the last reading + interval');

const overdue=componentComplianceForecast(directive,record,today,component,[plane(1520)]);
assert.equal(overdue.dueState,'overdue','passed the 1500 FH target → متجاوز الموعد');

const far=componentComplianceForecast(directive,record,today,component,[plane(1200)]);
assert.equal(far.dueState,'ok','300 FH remaining → منتظم');

// The old bug: passing the last reading as the aircraft counter always returned ok.
const oldBugShape=componentComplianceForecast(directive,record,today,component,[plane(1000)]);
assert.equal(oldBugShape.dueState,'ok','a counter equal to the last reading is not itself due (control)');

// Cycles dimension on the host aircraft.
const cycleDirective={state:'active',data:{recurring:true,recurringIntervalCycles:200}};
const cycleRecord={status:'compliant',complianceDate:'2026-01-01',complianceCycles:'500'};
assert.equal(componentComplianceForecast(cycleDirective,cycleRecord,today,component,[{id:'plane-1',data:{cycles:690}}]).dueState,'due_soon','10 FC remaining vs 50 FC threshold → قريب الاستحقاق');
assert.equal(componentComplianceForecast(cycleDirective,cycleRecord,today,component,[{id:'plane-1',data:{cycles:710}}]).dueState,'overdue','passed the 700 FC target → متجاوز الموعد');

// A component in storage (no host) skips the counter dimension instead of comparing to itself.
const inStorage=componentComplianceForecast(directive,record,today,{data:{currentAircraftId:''}},[plane(9999)]);
assert.equal(inStorage.dueState,'ok','no host aircraft → neutral, no false due');
assert.equal(inStorage.nextDueCounter.hours,1500,'stored target still reported without a host');

// Worst dimension wins across hours and cycles (same rule as aircraft cells).
const bothDirective={state:'active',data:{recurring:true,recurringIntervalHours:500,recurringIntervalCycles:200}};
const bothRecord={status:'compliant',complianceDate:'2026-01-01',complianceHours:'1000',complianceCycles:'500'};
const both=componentComplianceForecast(bothDirective,bothRecord,today,component,[{id:'plane-1',data:{hours:1450,cycles:710}}]);
assert.equal(both.dueState,'overdue','worst dimension (overdue cycles) wins over due-soon hours');

// Wiring guard: the route must resolve the host through the shared helper.
const route=readFileSync(new URL('../app/api/airworthiness-directives/compliance/route.ts',import.meta.url),'utf8');
assert(route.includes('componentComplianceForecast'),'route imports the shared component forecast helper');
assert(route.includes('forecast:componentComplianceForecast(d,record,today,cp,aircraft)'),'component cells use the host-aircraft forecast');
assert(!route.includes('pseudoAircraft'),'route no longer feeds the compliance reading as the aircraft counter');

console.log('AD component forecast: 12 checks — recurring FH/FC on a component is measured against the host aircraft counters (due_soon/overdue), storage components stay neutral, and the route uses the shared helper.');
