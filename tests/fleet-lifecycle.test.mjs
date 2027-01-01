import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{contents:`export {normalizeAircraftHistory} from './lib/aircraft-history';export {compareReturnPackages,returnPackagePdf,normalizeReturnPackageRecord,returnPackageFormat} from './lib/return-package';`,resolveDir:process.cwd(),loader:'ts'},
 outfile:'.sites-runtime/fleet-lifecycle-test.mjs',bundle:true,platform:'node',format:'esm'
});
const {normalizeAircraftHistory,compareReturnPackages,returnPackagePdf,normalizeReturnPackageRecord,returnPackageFormat}=await import('../.sites-runtime/fleet-lifecycle-test.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const ok=(v,m)=>{assert.ok(v,m);checks++};const reject=(fn,m)=>{assert.throws(fn,undefined,m);checks++};

const h=normalizeAircraftHistory({aircraftId:'p1',eventType:'transfer',date:'2026-06-01',from:'Old Operator',to:'New Operator',reference:'TR-1',notes:'ok'});
eq(h.eventType,'transfer');eq(h.from,'Old Operator');eq(h.to,'New Operator');
reject(()=>normalizeAircraftHistory({aircraftId:'p1',eventType:'transfer',date:'2026-06-01',from:'A'}),'transfer needs both parties');
reject(()=>normalizeAircraftHistory({aircraftId:'p1',eventType:'bad',date:'2026-06-01'}),'invalid event type');
reject(()=>normalizeAircraftHistory({aircraftId:'p1',eventType:'registration',date:'bad'}),'invalid date');

const mk=(adCompliant,ready,blockers,state='pending')=>({format:returnPackageFormat,aircraftId:'p1',aircraftName:'JY-T',generatedAt:'2026-06-01T00:00:00.000Z',leaseContractId:null,sections:[{kind:'ad',label:'AD',count:1,items:[{id:'d1',state,summary:'AD 1'}]}],totals:{adApplicable:1,adCompliant},readiness:{ready,blockers,checks:[]},assumptions:[],digest:'abc'});
const cmp=compareReturnPackages(mk(0,false,['AD overdue'],'pending'),mk(1,true,[],'compliant'));
eq(cmp.readyBefore,false);eq(cmp.readyAfter,true);eq(cmp.blockersRemoved,['AD overdue']);ok(cmp.totals.some(x=>x.key==='adCompliant'&&x.before===0&&x.after===1));ok(cmp.sections[0].changes.length===1);checks++;
const pdf=new TextDecoder().decode(returnPackagePdf(mk(1,true,[])));
ok(pdf.startsWith('%PDF-1.4'),'pdf header');ok(pdf.includes('AeroPlan - Return to Lessor Package'));ok(pdf.trimEnd().endsWith('%%EOF'),'pdf trailer');checks++;
const rec=normalizeReturnPackageRecord({aircraftId:'p1',version:2,status:'draft',payload:mk(1,true,[])});
eq(rec.version,2);eq(rec.status,'draft');reject(()=>normalizeReturnPackageRecord({aircraftId:'p1',version:1,status:'bad',payload:mk(1,true,[])}),'bad status');
console.log(`${checks} fleet lifecycle checks passed`);
