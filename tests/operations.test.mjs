import {build} from 'esbuild';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';await mkdir('.sites-runtime',{recursive:true});await build({entryPoints:['lib/operations.ts'],outfile:'.sites-runtime/operations-test.mjs',bundle:true,platform:'node',format:'esm'});const {normalizedFlight,ledgerTotals}=await import('../.sites-runtime/operations-test.mjs');let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},reject=f=>{assert.throws(f);checks++};const now=Date.parse('2026-11-13T20:00:00Z');const flight={reference:' log / 01 ',flightNumber:'test001',from:'amm',to:'oiaq',departure:'2026-11-13T10:00:00.000Z',durationMinutes:60,cycles:1,notes:''};const f=normalizedFlight(flight,now);eq(f.reference,'LOG / 01');eq(f.from,'AMM');eq(f.to,'OIAQ');eq(f.flightNumber,'TEST001');for(const change of [{durationMinutes:0},{durationMinutes:1.5},{durationMinutes:2881},{cycles:0},{cycles:1.5},{from:'A'},{departure:'2026-11-13T10:00:30.000Z'},{departure:'2026-02-30T10:00:00.000Z'},{departure:'2026-11-13T19:30:00.000Z'},{reference:''}])reject(()=>normalizedFlight({...flight,...change},now));
// Phase A — provenance and OOOI manual capture (optional, backward-compatible)
const fA=normalizedFlight({...flight,source:'acars',evidenceRef:'MSG-123',blockMinutes:75,landingTime:'2026-11-13T10:50:00.000Z',blockInTime:'2026-11-13T10:55:00.000Z',legNumber:2},now);
eq(fA.source,'ACARS');eq(fA.evidenceRef,'MSG-123');eq(fA.blockMinutes,75);eq(fA.landingTime,'2026-11-13T10:50:00.000Z');eq(fA.blockInTime,'2026-11-13T10:55:00.000Z');eq(fA.legNumber,2);eq(fA.landings,1);checks++;
// defaults
eq(f.source,'MANUAL');eq(f.legNumber,1);eq(f.landings,1);assert.ok(!('evidenceRef' in f));assert.ok(!('blockMinutes' in f));assert.ok(!('landingTime' in f));assert.ok(!('blockInTime' in f));checks++;
// invalid source falls back to MANUAL
eq(normalizedFlight({...flight,source:'UNKNOWN'},now).source,'MANUAL');checks++;
// invalid evidenceRef length
reject(()=>normalizedFlight({...flight,evidenceRef:'x'.repeat(201)},now));
// invalid blockMinutes
reject(()=>normalizedFlight({...flight,blockMinutes:-1},now));
// invalid landingTime
reject(()=>normalizedFlight({...flight,landingTime:'not-a-date'},now));
// empty strings omitted
const fB=normalizedFlight({...flight,source:'',evidenceRef:'',blockMinutes:'',landingTime:'',blockInTime:'',legNumber:''},now);
eq(fB.source,'MANUAL');eq(fB.legNumber,1);assert.ok(!('evidenceRef' in fB));assert.ok(!('blockMinutes' in fB));checks++;let p={usageOpening:{hours:100.123456,cycles:100},usageMinutes:0,usageCycles:0,usageAdjustments:{hours:0,cycles:0}};for(let i=0;i<60;i++)p={...p,...ledgerTotals(p,1,1)};eq(p.hours,101.123456);eq(p.cycles,160);eq(p.usageMinutes,60);p={...p,usageAdjustments:{hours:-0.25,cycles:-1}};eq(ledgerTotals(p,15,1).hours,101.123456);eq(ledgerTotals(p,15,1).cycles,160);eq(ledgerTotals(p,-30,-1).usageMinutes,30);reject(()=>ledgerTotals(p,-61,0));reject(()=>ledgerTotals({...p,usageOpening:{hours:1e9,cycles:0}},1,0));reject(()=>ledgerTotals({...p,usageAdjustments:{hours:-1000,cycles:0}},0,0));console.log(`${checks} flight normalization and ledger arithmetic checks passed`);
