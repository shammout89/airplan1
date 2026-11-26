import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/fleet-simulation.ts'],outfile:'.sites-runtime/fleet-simulation-test.mjs',bundle:true,platform:'node',format:'esm'});
const {simulateFleet,observedRates,repeatInterval,isHeavyInterval,normalizeSimulationOptions,addMonths}=await import('../.sites-runtime/fleet-simulation-test.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},ok=(v,l)=>{assert.ok(v,l);checks++},reject=(fn,l)=>{assert.throws(fn,undefined,l);checks++};

const today='2026-01-15';
const plane=(id,name,hours=1000,cycles=500)=>({id,kind:'aircraft',data:{name,hours,cycles,fleetStatus:'in_service'}});
const flights=[];for(let month=0;month<12;month++){const d=addMonths('2025-02-01',month);for(const day of ['02','10'])flights.push({id:`F-${month}-${day}`,aircraft_id:'ac1',data:{departure:d.slice(0,8)+day+'T09:00:00.000Z',durationMinutes:9000,cycles:60}})}
const task=(id,data)=>({id,kind:'task',code:id,data:{name:id,aircraftId:'ac1',status:'open',date:'',hours:'',cycles:'',...data}});
const repeat=(calendar,unit='months',hours=null,cycles=null)=>({rules:{repeat:{calendar,unit,hours,cycles}}});
const component=(id,data)=>({id,kind:'component',code:id,state:'approved',data:{category:'LLP',condition:'serviceable',totalHours:1000,totalCycles:500,limitHours:null,limitCycles:null,expiryDate:'',installation:{aircraftId:'ac1',position:'ENG',aircraftHours:1000,aircraftCycles:500,at:'2025-01-01T00:00:00.000Z'},...data}});
const c={
  records:[plane('ac1','SYN-A'),plane('ac2','SYN-B',10,5),
    task('T-HEAVY',{date:'2027-01-01',schedule:repeat(12)}),
    task('T-LINE',{hours:1300,programSnapshot:{repeat:{hours:200,cycles:null,calendar:null,unit:'months'}}}),
    task('T-OVERDUE',{date:'2025-12-01'}),
    task('T-OTHER',{aircraftId:'ac2',date:'2026-06-01'})],
  planning:[
    component('C-LLP',{limitHours:1600}),
    component('C-EXPIRY',{limitHours:99999,expiryDate:'2026-06-01'}),
    component('C-FOREIGN',{installation:{aircraftId:'ac2',position:'ENG',aircraftHours:10,aircraftCycles:5,at:'2025-01-01T00:00:00.000Z'},limitHours:2000}),
    component('C-NOLIMIT',{limitHours:null})],
  flights};

// Rates come from the last twelve months of recorded flights, not from the aircraft card.
const rates=observedRates(c,'ac1',today);
eq(rates.source,'flights');eq(rates.hoursPerMonth,300);eq(rates.cyclesPerMonth,120);eq(rates.sectors,24);eq(observedRates(c,'ac2',today).source,'default');
eq(repeatInterval(task('X',{schedule:repeat(12)})),{months:12,days:null,hours:null,cycles:null,monthEquivalent:12});
eq(repeatInterval(task('X',{programSnapshot:{repeat:{hours:200,cycles:null,calendar:null,unit:'months'}}})),{months:null,days:null,hours:200,cycles:null,monthEquivalent:null});
eq(repeatInterval(task('X',{})),null);
ok(isHeavyInterval(repeatInterval(task('X',{schedule:repeat(12)}))));
ok(isHeavyInterval(repeatInterval(task('X',{programSnapshot:{repeat:{hours:1000,cycles:null,calendar:null,unit:'months'}}}))));
ok(!isHeavyInterval(repeatInterval(task('X',{schedule:repeat(6)}))));

// Option validation: the agreed horizon is five to ten years.
eq(normalizeSimulationOptions({years:5}).years,5);eq(normalizeSimulationOptions({years:'10'}).years,10);
reject(()=>normalizeSimulationOptions({years:4}),'four years');
reject(()=>normalizeSimulationOptions({years:11}),'eleven years');
reject(()=>normalizeSimulationOptions({years:5.5}),'fractional years');
reject(()=>normalizeSimulationOptions({hoursPerMonth:0,cyclesPerMonth:0}),'no utilisation');
reject(()=>normalizeSimulationOptions({capacityManHours:-1}),'negative capacity');
reject(()=>normalizeSimulationOptions({manHours:{heavy:0}}),'zero man-hours');

const result=simulateFleet(c,{years:5,capacityManHours:100},today);
eq(result.months.length,60);eq(result.years.length,5);eq(result.horizonYears,5);
eq(result.months[0].label,'2026-01');eq(result.months.at(-1).label,'2030-12');
ok(result.months.every(m=>m.events===m.heavy+m.line+m.components),'monthly buckets reconcile');
eq(result.totals.events,result.events.length);
eq(result.totals.events,result.months.reduce((n,m)=>n+m.events,0));
eq(result.totals.manHours,result.months.reduce((n,m)=>n+m.manHours,0));
eq(result.years.reduce((n,y)=>n+y.manHours,0),result.totals.manHours);
eq(result.aircraft.length,2);

const heavy=result.events.filter(e=>e.taskId==='T-HEAVY');
eq(heavy.length,4);eq(heavy[0].at,'2027-01-01');eq(heavy[0].heavy,true);eq(result.events.filter(e=>e.taskId==='T-LINE').length>1,true);
eq(result.events.filter(e=>e.taskId==='T-OVERDUE').length,1);
eq(result.events.find(e=>e.taskId==='T-OVERDUE').overdue,true);
eq(result.events.filter(e=>e.taskId==='T-OTHER').every(e=>e.aircraftId==='ac2'),true);eq(result.events.some(e=>e.aircraftId==='ac1'&&e.taskId==='T-OTHER'),false);
ok(result.events.filter(e=>e.taskId==='T-LINE').every(e=>e.heavy===false));
eq(result.aircraft.find(a=>a.aircraftId==='ac1').firstHeavy,'2027-01');
eq(result.totals.backlog>=1,true);

// Component life events use remaining life and expiry, and stay on their own aircraft.
const llp=result.events.find(e=>e.taskId==='C-LLP');
ok(!!llp);eq(llp.type,'component');eq(llp.at.slice(0,7),'2026-03');eq(llp.manHours,24);
eq(result.events.find(e=>e.taskId==='C-EXPIRY').at,'2026-06-01');
eq(result.events.filter(e=>e.taskId==='C-FOREIGN').every(e=>e.aircraftId==='ac2'),true);eq(result.events.some(e=>e.aircraftId==='ac1'&&e.taskId==='C-FOREIGN'),false);
eq(result.events.some(e=>e.taskId==='C-NOLIMIT'),false);

// Capacity is compared with the projected man-hours; heavy visits exceed 100 hours.
ok(result.totals.overloadMonths>0);
eq(result.months.find(m=>m.label==='2027-01').overload,true);
eq(result.months.find(m=>m.label==='2026-01').loadPercent,Math.round(result.months.find(m=>m.label==='2026-01').manHours*10)/10);
eq(result.months.every(m=>m.overload===(m.manHours>100)),true);
eq(result.totals.peakManHours,Math.max(...result.months.map(m=>m.manHours)));

// The aircraft without flight history falls back to the scenario rate and says so.
const fallback=result.aircraft.find(a=>a.aircraftId==='ac2');
eq(fallback.rates.source,'default');eq(fallback.rates.hoursPerMonth,300);
ok(result.warnings.some(w=>w.code==='no_history'&&w.aircraftId==='ac2'));
ok(result.warnings.some(w=>w.code==='single_occurrence'&&w.aircraftId==='ac1'));
ok(result.warnings.some(w=>w.code==='component_no_limit'));

// Horizon and aircraft filters.
const long=simulateFleet(c,{years:10,hoursPerMonth:200},today);
eq(long.months.length,120);eq(long.events.filter(e=>e.taskId==='T-HEAVY').length,9);
const single=simulateFleet(c,{years:5,aircraftId:'ac2'},today);
eq(single.aircraft.length,1);eq(single.events.some(e=>e.aircraftId==='ac1'),false);
reject(()=>simulateFleet(c,{years:5,aircraftId:'missing'},today),'unknown aircraft');
eq(simulateFleet({records:[],planning:[],flights:[]},{years:5},today).totals.events,0);

console.log(`${checks} fleet simulation checks passed: 5–10 year horizon, observed utilisation, recurring heavy/line tasks, backlog, component life and expiry, monthly capacity load and fallback warnings.`);
