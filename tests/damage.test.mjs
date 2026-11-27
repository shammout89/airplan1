import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/field-protocol.ts'],outfile:'.sites-runtime/field-protocol-test.mjs',bundle:true,platform:'node',format:'esm'});
await build({entryPoints:['lib/damage.ts'],outfile:'.sites-runtime/damage-test.mjs',bundle:true,platform:'node',format:'esm'});
const {canonical,signingPayload,damageAssessment,normalizeDamagePayload,normalizeFieldPacket,base64urlEncode,base64urlDecode}=await import('../.sites-runtime/field-protocol-test.mjs');
const {normalizeDamageFinding,validateDamageFinding}=await import('../.sites-runtime/damage-test.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},ok=(v,l)=>{assert.ok(v,l);checks++},reject=(fn,l)=>{assert.throws(fn,undefined,l);checks++};

// All clocks are derived at run time: the 10-minute future tolerance and the
// 90-day age window are validated against the real Date.now() inside
// normalizeDamagePayload/normalizeFieldPacket, so hardcoded dates would rot.
const now=Date.now();
const today=new Date(now).toISOString();
const damage=(extra={})=>({zoneCode:'53-10',zoneLabel:'قاع جسم الطائرة',view:'top',x:0.25,y:0.5,damageType:'dent',dimensions:{length:40,width:20,depth:5},srm:{reference:'SRM 53-10-01',revision:'R12',allowable:50},description:'انبعاج محدود بعد اصطدام أرضي',discoveredAt:today,...extra});

// Numeric assessment against the SRM allowable; no allowable is undetermined, never acceptable.
eq(damageAssessment({length:40,width:20,depth:5},{allowable:50}),{status:'within',governing:40,exceededBy:0});
eq(damageAssessment({length:40,width:20,depth:5},{allowable:30}),{status:'exceeded',governing:40,exceededBy:10});
eq(damageAssessment({length:40,width:20,depth:80},{allowable:50}),{status:'exceeded',governing:80,exceededBy:30});
eq(damageAssessment({length:40,width:20,depth:0},{allowable:null}),{status:'undetermined',governing:40,exceededBy:null});
eq(damageAssessment({length:40,width:20,depth:0},{allowable:40}),{status:'within',governing:40,exceededBy:0});

const valid=normalizeDamagePayload(damage());
eq(valid.zoneCode,'53-10');eq(valid.dimensions,{length:40,width:20,depth:5,unit:'mm'});
eq(valid.srm,{reference:'SRM 53-10-01',revision:'R12',allowable:50});
eq(valid.assessment,{status:'within',governing:40,exceededBy:0});
eq(valid.x,0.25);eq(valid.y,0.5);
eq(normalizeDamagePayload(damage({srm:{reference:'SRM 53-10-01',allowable:''}})).assessment.status,'undetermined');
eq(normalizeDamagePayload(damage({dimensions:{length:40,width:20}})).dimensions.depth,0);
// Strict bounds: the map coordinates are normalised to 0..1 and dimensions must be physical.
reject(()=>normalizeDamagePayload(damage({x:1.2})),'x beyond the schematic');
reject(()=>normalizeDamagePayload(damage({y:-0.1})),'y below the schematic');
reject(()=>normalizeDamagePayload(damage({zoneCode:''})),'missing zone');
reject(()=>normalizeDamagePayload(damage({zoneCode:'A B'})),'zone with a space');
reject(()=>normalizeDamagePayload(damage({view:'side'})),'unknown map view');
reject(()=>normalizeDamagePayload(damage({damageType:'hole'})),'unknown damage type');
reject(()=>normalizeDamagePayload(damage({dimensions:{length:0,width:20}})),'zero length');
reject(()=>normalizeDamagePayload(damage({dimensions:{length:10,width:20,depth:-1}})),'negative depth');
reject(()=>normalizeDamagePayload(damage({srm:{reference:'',allowable:10}})),'missing SRM reference');
reject(()=>normalizeDamagePayload(damage({description:'   '})),'empty description');
reject(()=>normalizeDamagePayload(damage({discoveredAt:new Date(now+15*60000).toISOString()})),'future discovery beyond the 10-minute tolerance');
reject(()=>normalizeDamagePayload(damage({discoveredAt:new Date(now-91*86400000).toISOString()})),'discovery older than 90 days');

// Canonical signing payload is key-order independent and never includes the signature.
const packet={deviceId:'11111111-1111-4111-8111-111111111111',clientId:'22222222-2222-4222-8222-222222222222',capturedAt:today,aircraftId:'33333333-3333-4333-8333-333333333333',type:'damage',payload:normalizeDamagePayload(damage()),baseEntityId:'',baseRevision:''};
eq(canonical({b:1,a:2}),canonical({a:2,b:1}));
eq(signingPayload({...packet,payload:{...packet.payload,srm:{...packet.payload.srm}}}),signingPayload(packet));
ok(canonical(packet).includes('53-10'));
const normalizedPacket=normalizeFieldPacket({...packet,signature:'abc'},now);
eq(normalizedPacket.deviceId,packet.deviceId);eq(normalizedPacket.type,'damage');
eq(signingPayload(normalizedPacket),signingPayload(packet));
eq(normalizedPacket.payload.assessment.status,'within');
reject(()=>normalizeFieldPacket({...packet,extra:true},now),'unknown packet field');
reject(()=>normalizeFieldPacket({...packet,deviceId:'not-a-uuid'},now),'bad device id');
reject(()=>normalizeFieldPacket({...packet,capturedAt:new Date(now-91*86400000).toISOString()},now),'stale capture');
reject(()=>normalizeFieldPacket({...packet,type:'damage_update'},now),'update without a base record');
eq(normalizeFieldPacket({...packet,type:'note',payload:{text:'فحص بصري سليم'}},now).payload.text,'فحص بصري سليم');
eq(normalizeFieldPacket({...packet,type:'damage_update',baseEntityId:'44444444-4444-4444-8444-444444444444',baseRevision:'55555555-5555-4555-8555-555555555555'},now).baseRevision,'55555555-5555-4555-8555-555555555555');

// Base64url transport used by the signature field.
for(const length of [1,2,3,4,5,60,64]){const bytes=new Uint8Array(Array.from({length},(_,i)=>(i*37)%256));eq([...base64urlDecode(base64urlEncode(bytes))],[...bytes]);}
reject(()=>base64urlDecode('not base64!'),'malformed signature');

// Controlled record normalization: verified aircraft, stable tail, linked field report.
const plane={id:'p1',kind:'aircraft',data:{name:'SYN-A',profileStatus:'verified'}};
const report={id:'r1',kind:'field_report',state:'received',data:{aircraftId:'p1',type:'damage',payload:damage()}};
const c={records:[plane],items:[report]};
const finding=normalizeDamageFinding({aircraftId:'p1',...damage()},null,c);
eq(finding.data.aircraftId,'p1');
eq(finding.data.assessment.status,'within');
eq(finding.checks.some((x)=>x.table==='records'&&x.id==='p1'),true);
const linked=normalizeDamageFinding({aircraftId:'p1',...damage(),sourceReportId:'r1',evidenceVersionIds:[]},null,c);
eq(linked.data.sourceReportId,'r1');
reject(()=>normalizeDamageFinding({aircraftId:'p1',...damage()},{id:'d1',data:{aircraftId:'p2'}},c),'tail is stable');
reject(()=>normalizeDamageFinding({aircraftId:'p2',...damage()},null,{records:[{id:'p2',kind:'aircraft',data:{name:'SYN-B',profileStatus:'draft'}}],items:[]}),'aircraft card not verified');
reject(()=>normalizeDamageFinding({aircraftId:'p1',...damage(),sourceReportId:'missing'},null,c),'missing source report');
// Restore-time evaluation: a stored assessment that no longer matches its dimensions is rejected.
eq(validateDamageFinding(finding.data).assessment.status,'within');
const tampered={...finding.data,assessment:{status:'within',governing:10,exceededBy:0}};
reject(()=>validateDamageFinding(tampered),'tampered assessment');
reject(()=>validateDamageFinding({...finding.data,assessment:{status:'within',governing:40,exceededBy:0},dimensions:{length:99,width:20,depth:5,unit:'mm'}}),'tampered dimensions');

console.log(`${checks} damage mapping and field protocol checks passed: SRM assessment, map bounds, strict payload, canonical signing bytes, base64url transport and restore-time evaluation.`);
