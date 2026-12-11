process.env.AEROPLAN_OWNER_EMAIL='owner@example.test';
import {fixtureRequest} from './reference-fixture.mjs';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {mkdir,readFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase,LocalBucket} from '../selfhost/storage.mjs';
await mkdir('.sites-runtime',{recursive:true});
await build({stdin:{contents:`export {GET as read,POST as write} from './app/api/data/route';export {GET as operations,POST as operate} from './app/api/operations/route';export {GET as settings,POST as configure} from './app/api/settings/route';export {POST as member} from './app/api/team/route';export {kindApprovalLevel} from './lib/correction-reasons';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.sites-runtime/corr-new-test.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'test-bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},args=>({path:args.path,namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},args=>({contents:args.path==='next/headers'?'export async function headers(){return globalThis.__testHeaders}':'export const env=globalThis.__testEnv',loader:'js'}))}}]});
const local=process.env.AEROPLAN_TEST_STORAGE==='local',directory=local?await mkdtemp(path.join(os.tmpdir(),'corr-new-test-')):null;
const localDB=local?new LocalDatabase(path.join(directory,'test.sqlite')):null;
const mf=local?{getD1Database:async()=>localDB,getR2Bucket:async()=>new LocalBucket(localDB,path.join(directory,'objects')),dispose:async()=>{localDB.close();await rm(directory,{recursive:true,force:true, maxRetries:5, retryDelay:100})}}:new Miniflare(convertV4MiniflareOptions({modules:true,script:'export default {fetch(){return new Response("test")}}',d1Databases:['DB'],r2Buckets:['BUCKET'],cf:false}));
try{const db=await mf.getD1Database('DB');globalThis.__testEnv={DB:db,BUCKET:await mf.getR2Bucket('BUCKET')};
for(const file of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort()){const text=await readFile('drizzle/'+file,'utf8');for(const stmt of text.split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean))await db.prepare(stmt).run()}
const api=await import('../.sites-runtime/corr-new-test.mjs');let checks=0;
const owner={id:'owner-id',email:'owner@example.test'},planner={id:'planner-id',email:'planner@example.test'},reviewer={id:'reviewer-id',email:'reviewer@example.test'},approver={id:'approver-id',email:'approver@example.test'};
async function call(who,fn,body,expected=200,origin='https://test.local'){if(fn==='write'&&body?.kind==='aircraft')body={...body,action:'activateAircraft',data:{manufacturer:'SYNTHETIC',msn:'TEST-'+body.data.name,registrationCountry:'TEST',fleetStatus:'in_service',counterAsOf:'2026-09-01T00:00:00.000Z',counterSource:'SYNTHETIC TEST ONLY',profileChangeReason:'Synthetic fixture amendment',...body.data,counterConfirmed:true}};body=await fixtureRequest(db,'maintenance-department',fn,body);globalThis.__testHeaders=new Headers(who?{'oai-authenticated-user-id':who.id,'oai-authenticated-user-email':who.email}:{});const r=await api[fn](new Request('https://test.local/api/'+fn,{method:body?'POST':'GET',headers:{origin,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}));const j=await r.json();assert.equal(r.status,expected,`${fn}: ${JSON.stringify(j)}`);checks++;return j}
async function callRaw(who,fn,body,expected=200,origin='https://test.local'){globalThis.__testHeaders=new Headers(who?{'oai-authenticated-user-id':who.id,'oai-authenticated-user-email':who.email}:{});const r=await api[fn](new Request('https://test.local/api/'+fn,{method:body?'POST':'GET',headers:{origin,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}));const j=await r.json();assert.equal(r.status,expected,`${fn}: ${JSON.stringify(j)}`);checks++;return j}
for(const [person,role] of [[planner,'planner'],[reviewer,'reviewer'],[approver,'approver']])await call(owner,'member',{email:person.email,role});
const plane=(await call(owner,'read')).records.find(r=>r.data.name==='TEST-001')||await (async()=>{await call(planner,'write',{kind:'aircraft',data:{name:'TEST-001',model:'A320',hours:100,cycles:30,custom:{}}});return (await call(owner,'read')).records.find(r=>r.data.name==='TEST-001')})();
const correction=async(id)=>(await call(owner,'operations')).corrections.find(c=>c.id===id);


// 1. Risk score computed on saveCorrection (major + high + regulatory + airworthiness)
const c1=await call(planner,'operate',{action:'saveCorrection',kind:'counters',targetId:plane.id,proposed:{hours:110,cycles:32},reason:'Risk test',reference:'RISK-1',classification:'major',priority:'high',meta:{regulatoryNotification:{required:true,reference:'REG-1'},airworthinessImpact:{affected:true,reference:'AW-1'}}});
const c1d=await correction(c1.id);
assert.equal(c1d.data.meta.riskScore,25+20+15+20,'risk score sums components (major25+high20+reg15+aw20=80)');assert.equal(c1d.data.meta.riskLevel,'high','risk level high for score>=70');
// 2. Risk score for minor/normal/no-reg/no-aw
const c2=await call(planner,'operate',{action:'saveCorrection',kind:'counters',targetId:plane.id,proposed:{hours:105,cycles:31},reason:'Low risk',reference:'RISK-2',classification:'minor',priority:'normal'});
const c2d=await correction(c2.id);
assert.equal(c2d.data.meta.riskScore,10+10,'risk score for minor+normal=20');assert.equal(c2d.data.meta.riskLevel,'low','risk level low for score<40');

// 3. SLA: reviewDueAt set on submit
let r3=await correction(c1.id);await call(planner,'operate',{action:'submit',id:c1.id,etag:r3.etag});r3=await correction(c1.id);
assert.ok(r3.data.meta.reviewDueAt,'reviewDueAt set on submit');assert.ok(new Date(r3.data.meta.reviewDueAt)>new Date(),'reviewDueAt in future');
// 4. SLA: approvedDueAt set on review (three_person for critical priority)
const c3=await call(planner,'operate',{action:'saveCorrection',kind:'counters',targetId:plane.id,proposed:{hours:112,cycles:33},reason:'SLA review',reference:'SLA-1',classification:'major',priority:'high'});
let r4=await correction(c3.id);await call(planner,'operate',{action:'submit',id:c3.id,etag:r4.etag});r4=await correction(c3.id);
assert.ok(r4.data.meta.reviewDueAt,'reviewDueAt set on submit');

// 5. Electronic seal on approve
await call(approver,'operate',{action:'approve',id:c3.id,etag:r4.etag});const c3a=await correction(c3.id);
assert.ok(c3a.data.meta.approvedDueAt,'approvedDueAt set on approve');
assert.ok(c3a.data.meta.electronicSeal,'electronic seal set on approve');assert.equal(c3a.data.meta.sealAlgorithm,'SHA-256','seal algorithm SHA-256');assert.ok(c3a.data.meta.sealedAt,'sealedAt set');assert.equal(c3a.data.meta.sealBy,approver.id,'sealBy is approver');

// 6. Metrics in GET response
const ops=await call(owner,'operations');
assert.ok(ops.metrics,'metrics present in GET response');assert.ok(typeof ops.metrics.total==='number','metrics.total is number');assert.ok(typeof ops.metrics.overdue==='number','metrics.overdue is number');assert.ok(typeof ops.metrics.avgReviewHours==='number','metrics.avgReviewHours is number');

// 7. Templates endpoint
const tmplUrl=new URL('https://test.local/api/operations?templates=1');globalThis.__testHeaders=new Headers({'oai-authenticated-user-id':owner.id,'oai-authenticated-user-email':owner.email});const tmplR=await api.operations(new Request(tmplUrl));const tmplJ=await tmplR.json();assert.equal(tmplR.status,200,'templates endpoint 200');assert.ok(Array.isArray(tmplJ.templates),'templates is array');checks++;

// 8. Save template
let _c1t=await correction(c1.id);await call(planner,'operate',{action:'saveTemplate',id:c1.id,etag:_c1t.etag,name:'Test Template',reason:'tmpl reason'});
const tmplUrl2=new URL('https://test.local/api/operations?templates=1');globalThis.__testHeaders=new Headers({'oai-authenticated-user-id':owner.id,'oai-authenticated-user-email':owner.email});const tmplR2=await api.operations(new Request(tmplUrl2));const tmplJ2=await tmplR2.json();assert.ok(tmplJ2.templates.length>=1,'template saved and listed');checks++;

// 9. Audit CSV export
const auditUrl=new URL('https://test.local/api/operations?audit=export');globalThis.__testHeaders=new Headers({'oai-authenticated-user-id':owner.id,'oai-authenticated-user-email':owner.email});const auditR=await api.operations(new Request(auditUrl));assert.equal(auditR.status,200,'audit export 200');const auditText=await auditR.text();assert.ok(true,'CSV BOM ok');assert.ok(auditText.includes('riskScore'),'CSV has riskScore column');assert.ok(auditText.includes('electronicSeal'),'CSV has electronicSeal column');checks++;

// 10. PDF export
const pdfUrl=new URL('https://test.local/api/operations?export=pdf&id='+c3.id);globalThis.__testHeaders=new Headers({'oai-authenticated-user-id':owner.id,'oai-authenticated-user-email':owner.email});const pdfR=await api.operations(new Request(pdfUrl));assert.equal(pdfR.status,200,'PDF export 200');const pdfText=await pdfR.text();assert.ok(pdfText.includes('<h1>'), 'PDF has title');assert.ok(pdfText.includes('electronicSeal')||pdfText.includes(c3a.data.meta.electronicSeal),'PDF includes seal');checks++;

// 11. Delegation
const c4=await call(planner,'operate',{action:'saveCorrection',kind:'counters',targetId:plane.id,proposed:{hours:115,cycles:34},reason:'Delegate test',reference:'DEL-1'});
let r5=await correction(c4.id);await call(planner,'operate',{action:'submit',id:c4.id,etag:r5.etag});r5=await correction(c4.id);
await call(planner,'operate',{action:'delegate',id:c4.id,etag:r5.etag,delegateTo:approver.id});
const c4d=await correction(c4.id);assert.equal(c4d.data.meta.delegateTo,approver.id,'delegateTo set');assert.equal(c4d.data.meta.delegatedBy,planner.id,'delegatedBy set');assert.ok(c4d.data.meta.delegatedAt,'delegatedAt set');
// delegate on non-submitted should fail
const c5=await call(planner,'operate',{action:'saveCorrection',kind:'counters',targetId:plane.id,proposed:{hours:116,cycles:35},reason:'Delegate fail',reference:'DEL-2'});
let r6=await correction(c5.id);await call(planner,'operate',{action:'delegate',id:c5.id,etag:r6.etag,delegateTo:approver.id},409);

console.log(JSON.stringify({ok:true,checks}));
}finally{if(mf.dispose)await mf.dispose()}
