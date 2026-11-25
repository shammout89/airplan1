import {fixture} from './controlled-fixture.mjs';
const f=await fixture();const {api,db,call,eq,planeId}=f;
const send=(token,body)=>api.oooi(new Request('https://test.local/api/ingest/oooi',{method:'POST',headers:{'Content-Type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}));
const json=async r=>({status:r.status,body:await r.json()});
const msg=(id,day,extra={})=>{const d=String(day).padStart(2,'0');return {externalId:id,registration:'SYN-A',flightNumber:'SYN'+d,from:'AAA',to:'BBB',out:`2026-11-${d}T08:00:00.000Z`,off:`2026-11-${d}T08:10:00.000Z`,on:`2026-11-${d}T09:40:00.000Z`,in:`2026-11-${d}T09:55:00.000Z`,confirmOpening:true,openingAsOf:'2026-11-01T00:00:00.000Z',...extra}};
const flights=async()=>(await db.prepare('SELECT count(*) AS n FROM flights').first()).n;
const plane=async()=>JSON.parse((await db.prepare("SELECT data FROM records WHERE id=? AND kind='aircraft'").bind(planeId).first()).data);
try{
 // Credential lifecycle: only an administrator may issue, the plaintext is shown once, only the hash is stored.
 eq((await json(await send(undefined,{messages:[msg('SYN-1',5)]}))).status,401);
 await call('planner','ingestTokenWrite',{action:'create',label:'ACARS GATEWAY'},403);
 await call('viewer','ingestTokenWrite',{action:'create',label:'ACARS GATEWAY'},403);
 const created=await call('admin','ingestTokenWrite',{action:'create',label:'ACARS GATEWAY'});
 eq(created.token.startsWith('aero_'),true);eq(created.token.length,48);
 const stored=await db.prepare('SELECT * FROM ingest_tokens').first();
 eq(stored.token_hash,await api.ingestTokenHash(created.token));
 eq(stored.token_hash===created.token,false);
 const listed=await call('admin','ingestTokenList');
 eq(listed.tokens.length,1);eq(JSON.stringify(listed).includes(created.token),false);eq(listed.tokens[0].label,'ACARS GATEWAY');
 // First sector posts the flight and moves the airframe counters.
 const first=await json(await send(created.token,{messages:[msg('SYN-1',5)]}));
 eq(first.status,200);eq(first.body.applied,1);eq(first.body.messages[0].state,'applied');
 eq(typeof first.body.messages[0].flightId,'string');eq(first.body.messages[0].airborneMinutes,90);
 eq(await flights(),1);
 let p=await plane();eq(p.hours,1001.5);eq(p.cycles,501);
 const row=await db.prepare("SELECT * FROM flights WHERE reference='SYN-1'").first();
 eq(JSON.parse(row.data).durationMinutes,90);eq(JSON.parse(row.data).integrationProof.source,'oooi');
 // A retry of the identical message is idempotent: no second flight, reported as a duplicate.
 const repeat=await json(await send(created.token,{messages:[msg('SYN-1',5)]}));
 eq(repeat.body.duplicate,1);eq(repeat.body.applied,0);eq(await flights(),1);eq(await db.prepare('SELECT count(*) AS n FROM flights').first().then(r=>r.n),1);
 // Same identity with a different payload is a conflict and never overwrites the posted flight.
 const conflict=await json(await send(created.token,{messages:[msg('SYN-1',5,{in:'2026-11-05T10:30:00.000Z'})]}));
 eq(conflict.body.conflict,1);eq(await flights(),1);
 // A rejected aircraft rule is journaled as failed, not acknowledged, and a repeat retries it.
 const raw=await db.prepare('SELECT data FROM records WHERE id=?').bind(planeId).first();
 await db.prepare('UPDATE records SET data=? WHERE id=?').bind(JSON.stringify({...JSON.parse(raw.data),fleetStatus:'maintenance'}),planeId).run();
 const blocked=await json(await send(created.token,{messages:[msg('SYN-2',6)]}));
 eq(blocked.status,200);eq(blocked.body.failed,1);eq(blocked.body.messages[0].state,'failed');
 eq(blocked.body.messages[0].error.includes('تحت الصيانة'),true);eq(await flights(),1);
 eq((await db.prepare("SELECT state FROM extension_items WHERE kind='integration_event' AND json_extract(data,'$.externalId')='SYN-2'").first()).state,'failed');
 const still=await plane();eq(still.hours,1001.5);
 await db.prepare('UPDATE records SET data=? WHERE id=?').bind(raw.data,planeId).run();
 const retried=await json(await send(created.token,{messages:[msg('SYN-2',6)]}));
 eq(retried.body.applied,1);eq(await flights(),2);
 // Whole-batch validation is atomic: nothing is journaled when one message is malformed.
 const before=await flights();
 const bad=await json(await send(created.token,{messages:[msg('SYN-3',7),{...msg('SYN-4',8),out:'2026-11-08T09:00:00.000Z'}]}));
 eq(bad.status,400);eq(bad.body.error.includes('ترتيب أوقات OOOI'),true);eq(await flights(),before);
 // Envelope and credential failures.
 eq((await json(await send(created.token,{messages:[]}))).status,400);
 eq((await json(await send(created.token,{rows:[msg('SYN-5',9)]}))).status,400);
 eq((await json(await send('aero_'+'x'.repeat(43),{messages:[msg('SYN-5',9)]}))).status,401);
 eq((await json(await api.oooi(new Request('https://test.local/api/ingest/oooi',{method:'POST',headers:{'Content-Type':'application/json',authorization:'Basic abc'},body:'{}'})))).status,401);
 eq(await api.oooiInfo().then(r=>r.status),405);
 // Revocation is immediate and audited.
 eq((await call('admin','ingestTokenWrite',{action:'revoke',id:created.id})).ok,true);
 eq((await json(await send(created.token,{messages:[msg('SYN-6',10)]}))).status,401);
 const audit=async pattern=>(await db.prepare('SELECT action FROM audit WHERE action LIKE ?').bind(pattern).all()).results.length;
 eq(await audit('%رمز استقبال OOOI%'),2);
 eq(await audit('%system:oooi — مزامنة%'),2);
 eq(await audit('%system:oooi — ترحيل رحلة%'),2);
 eq((await call('admin','ingestTokenWrite',{action:'revoke',id:created.id},404)).error.includes('ملغى'),true);
 const after=await call('admin','ingestTokenList');eq(after.tokens[0].revoked_at!==null,true);
 console.log(`${f.checks} OOOI ingest checks passed: credential hashing and revocation, idempotent retry, conflict preservation, blocked-flight journaling and atomic batch validation.`);
}finally{await f.cleanup()}
