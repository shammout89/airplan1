import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/health-trends.ts'],outfile:'.sites-runtime/health-trends-test.mjs',bundle:true,platform:'node',format:'esm'});
const {healthTrends,normalizeHealthOptions,healthBands}=await import('../.sites-runtime/health-trends-test.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},ok=(v,l)=>{assert.ok(v,l);checks++},reject=(fn,l)=>{assert.throws(fn,undefined,l);checks++};

const today='2026-01-15';
const plane=(id,name)=>({id,kind:'aircraft',data:{name,manufacturer:'SYN',model:'SYN-100',msn:'MSN-'+id,registrationCountry:'Jordan',counterSource:'synthetic',hours:1200,cycles:600,counterAsOf:'2026-01-14T00:00:00.000Z',counterConfirmed:true,fleetStatus:'in_service',profileVersion:'aircraft-card-v1',profileStatus:'verified',profileVerifiedBy:'synthetic-user',profileVerifiedEmail:'user@example.test',profileVerifiedAt:'2026-01-14T00:00:00.000Z',counterSnapshot:{hours:1200,cycles:600,asOf:'2026-01-14T00:00:00.000Z',reference:'synthetic'}}});
const addMonths=(date,months)=>{const d=new Date(date+'T00:00:00.000Z');d.setUTCMonth(d.getUTCMonth()+months);return d.toISOString().slice(0,10)};
const window=['2025-02','2025-03','2025-04','2025-05','2025-06','2025-07','2025-08','2025-09','2025-10','2025-11','2025-12','2026-01'];
const flights=[];let n=0;
for(const month of window){flights.push({id:`F${n++}`,aircraft_id:'ac1',data:{departure:month+'-05T08:00:00.000Z',durationMinutes:18000,cycles:120}});flights.push({id:`F${n++}`,aircraft_id:'ac2',data:{departure:month+'-06T08:00:00.000Z',durationMinutes:18000,cycles:120}})}
const defect=(id,aircraftId,discoveredAt,state='open')=>({id,kind:'defect',state,data:{aircraftId,reference:id,title:'Synthetic '+id,discoveredAt,ata:'32'}});
const c={
  records:[plane('ac1','SYN-A'),plane('ac2','SYN-B'),plane('ac3','SYN-C'),
    {id:'T1',kind:'task',data:{name:'Late check',aircraftId:'ac1',status:'open',date:'2025-12-01',hours:'',cycles:''}}],
  flights,
  planning:[{id:'C1',kind:'component',code:'LLP-1',state:'approved',data:{category:'LLP',condition:'serviceable',totalHours:950,totalCycles:600,limitHours:1000,limitCycles:null,expiryDate:'',installation:{aircraftId:'ac1',position:'ENG',aircraftHours:0,aircraftCycles:0,at:'2025-01-01T00:00:00.000Z'},counterMode:'aircraft'}}],
  items:[defect('D1','ac1','2025-03-10T10:00:00.000Z','closed'),defect('D2','ac1','2025-10-10T10:00:00.000Z'),defect('D3','ac1','2025-11-10T10:00:00.000Z'),defect('D4','ac1','2025-11-20T10:00:00.000Z'),defect('D5','ac1','2025-12-10T10:00:00.000Z'),defect('D6','ac1','2026-01-05T10:00:00.000Z'),defect('D7','ac1','2026-01-06T10:00:00.000Z','void')]};

eq(normalizeHealthOptions({}).months,12);eq(normalizeHealthOptions({months:6}).months,6);eq(normalizeHealthOptions({months:24}).months,24);
reject(()=>normalizeHealthOptions({months:5}),'five months');reject(()=>normalizeHealthOptions({months:25}),'twenty-five months');reject(()=>normalizeHealthOptions({threshold:0}),'zero threshold');

const result=healthTrends(c,{months:12},today);
eq(result.window.months,12);eq(result.window.from,'2025-02');eq(result.window.to,'2026-01');
eq(result.aircraft.length,3);
const a=result.aircraft.find(r=>r.aircraftId==='ac1'),b=result.aircraft.find(r=>r.aircraftId==='ac2'),d=result.aircraft.find(r=>r.aircraftId==='ac3');
eq(a.series.length,12);eq(a.series[0].month,'2025-02');eq(a.series.at(-1).month,'2026-01');
eq(a.defects,6);eq(a.hours,3600);eq(a.rate,1.67);ok(a.rateSlope>0);eq(a.direction,'deteriorating');
eq(a.openDefects,5);eq(a.overdueTasks,1);ok(a.componentExposure>=90);
eq(b.defects,0);eq(b.rate,0);eq(b.score,100);eq(b.band,'healthy');
eq(d.rate,null);eq(d.score,100);ok(result.dataQuality.some(q=>q.includes('SYN-C')&&q.includes('لا استخدام')));
ok(a.score<b.score);
ok(result.summary.medianDefectRate!==null);eq(result.summary.aircraft,3);eq(result.summary.healthy,result.aircraft.filter(r=>r.band==='healthy').length);
eq(result.summary.attention.length,result.summary.belowThreshold);
eq(result.aircraft[0].score<=result.aircraft[1].score,true);
eq(result.summary.attention[0].aircraftId,'ac1');
ok(a.projectedMonthsToThreshold>0&&a.projectedMonthsToThreshold<=60);
eq(b.projectedMonthsToThreshold,null);
ok(a.drivers.length>=4);
eq(100-a.drivers.reduce((sum,x)=>sum+x.points,0),a.score);
ok(a.drivers[0].points>=a.drivers.at(-1).points);
eq(a.bandClass,healthBands.find(x=>x.id===a.band).cls);
ok(result.definitions.score.includes('100'));

// Threshold changes the escalation list without changing the underlying scores.
const strict=healthTrends(c,{months:12,threshold:95},today);
eq(strict.aircraft.find(r=>r.aircraftId==='ac2').score,100);
eq(strict.summary.belowThreshold,strict.aircraft.filter(r=>r.score<95).length);
ok(strict.summary.belowThreshold>=result.summary.belowThreshold);

// Aircraft filter and window boundaries.
const single=healthTrends(c,{months:12,aircraftId:'ac2'},today);
eq(single.aircraft.length,1);eq(single.aircraft[0].aircraftId,'ac2');
eq(single.summary.medianDefectRate,0);
reject(()=>healthTrends(c,{months:12,aircraftId:'missing'},today),'unknown aircraft');
const short=healthTrends(c,{months:6},today);
eq(short.window.from,'2025-08');eq(short.aircraft.find(r=>r.aircraftId==='ac1').series.length,6);

// No defects at all is reported as a data gap, not as perfect performance.
const empty=healthTrends({records:[plane('ac9','SYN-Z')],flights:[],planning:[],items:[]},{months:12},today);
eq(empty.aircraft[0].score,100);
ok(empty.dataQuality.some(q=>q.includes('لا بلاغات أعطال')));

console.log(`${checks} predictive health checks passed: monthly utilisation and defect rates, slope and direction, open-defect/task/component penalties, score reconciliation, threshold escalation, aircraft filter and data-gap reporting.`);
