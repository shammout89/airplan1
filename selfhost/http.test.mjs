import {SELFHOST_VERSION} from './release.mjs';
import {totp} from './mfa.mjs';
// Exercises the built production server over real HTTP, in a disposable data directory.
import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {randomUUID,createHash,createHmac} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {LocalDatabase} from './storage.mjs';
import {LocalAuth} from './auth.mjs';
import {migrate} from './migrate.mjs';

const directory=await mkdtemp(path.join(os.tmpdir(),'aeroplan-http-test-'));
const containerMode=process.env.AEROPLAN_HTTP_DOCKER==='1';
const volume='aeroplan-test-'+randomUUID(),container=volume+'-app',image=process.env.AEROPLAN_DOCKER_IMAGE||'aeroplan:test';
const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
let child,base,output='',checks=0;
let origin='http://localhost:8080';
async function launch(){
  if(containerMode){
    docker('run','--detach','--init','--name',container,'--read-only','--tmpfs','/tmp:rw,noexec,nosuid,size=64m','--cap-drop','ALL','--security-opt','no-new-privileges:true','--env','PUBLIC_URL='+origin,'--publish','127.0.0.1::3000','--volume',volume+':/var/lib/aeroplan',image);
    base='http://'+docker('port',container,'3000/tcp');
    for(let n=0;n<100;n++){
      try{await request('/healthz');docker('exec',container,'node','selfhost/healthcheck.mjs');return}catch{await new Promise(resolve=>setTimeout(resolve,200))}
    }
    throw Error('Container health timed out: '+docker('logs',container));
  }
  output='';
  child=spawn(process.execPath,['selfhost/server.mjs'],{env:{...process.env,AEROPLAN_DATA_DIR:directory,PORT:'0',HOST:'127.0.0.1',PUBLIC_URL:origin},stdio:['ignore','pipe','pipe']});
  child.stderr.on('data',b=>{output+=b});
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Production server startup timed out: '+output)),20000);
    const failed=code=>{clearTimeout(timeout);reject(Error('Production server exited '+code+': '+output))};
    child.once('exit',failed);
    child.stdout.on('data',b=>{output+=b;const port=output.match(/listening on port (\d+)/)?.[1];if(port){base='http://127.0.0.1:'+port;clearTimeout(timeout);child.off('exit',failed);resolve()}});
  });
}
async function stop(){
  if(containerMode){
    try{docker('inspect',container)}catch{return}
    docker('stop','--time','15',container);const code=docker('inspect','--format','{{.State.ExitCode}}',container),logs=docker('logs',container);docker('rm',container);assert.equal(code,'0',logs);return;
  }
  if(child&&child.exitCode===null){const exit=once(child,'exit');child.kill('SIGTERM');await exit;if(process.platform!=='win32')assert.equal(child.exitCode,0,output)}
}
async function request(url,{cookie,body,form,method=body||form?'POST':'GET',headers={},status=200}={}){
  if(url==='/api/workflow'&&body?.id&&body.expectedRevision===undefined&&cookie){const current=await (await request('/api/data?view=record&id='+encodeURIComponent(body.id),{cookie})).json();const plane=await (await request('/api/data?view=record&id='+encodeURIComponent(current.record.data.aircraftId),{cookie})).json();body={...body,expectedRevision:current.record.data._revision,expectedAircraftRevision:plane.record.data._revision};}
  const h={host:'localhost:8080',...(!['GET','HEAD'].includes(method)?{origin}:{}),...(cookie?{cookie}:{}),...headers};
  if(h.origin===null)delete h.origin;
  if(body)h['Content-Type']='application/json';
  let bytes=body?Buffer.from(JSON.stringify(body)):undefined;
  if(form){const encoded=new Request(base+url,{method,body:form});const contentType=encoded.headers.get('content-type');bytes=Buffer.from(await encoded.arrayBuffer());h['Content-Type']=contentType}
  if(bytes)h['Content-Length']=String(bytes.length);
  const response=await new Promise((resolve,reject)=>{
    const req=http.request(base+url,{method,headers:h,timeout:15000},res=>{
      const parts=[];res.on('data',part=>parts.push(part));res.on('end',()=>resolve(new Response(Buffer.concat(parts),{status:res.statusCode,headers:res.headers})));
    });
    req.on('error',reject);req.on('timeout',()=>req.destroy(Error('HTTP test timeout')));req.end(bytes);
  });
  assert.equal(response.status,status,`${url}: ${await (response.status!==status?response.clone().text():Promise.resolve(''))}`);assert.equal(response.headers.get('referrer-policy'),'same-origin',url+' must preserve browser form origins');assert.equal(response.headers.get('x-aeroplan-release'),SELFHOST_VERSION);checks++;return response;
}
const form=value=>new URLSearchParams(value);
async function login(email,password='Docker-test-only!123'){
  const response=await request('/auth/login',{form:form({email,password}),status:303});
  const set=response.headers.get('set-cookie');assert.match(set,/HttpOnly/);assert.match(set,/SameSite=Strict/);
  if(origin.startsWith('https:'))assert.match(set,/; Secure/);
  return set.split(';')[0];
}
try{
  if(containerMode){
    docker('volume','create',volume);
    docker('run','--rm','--network','none','--volume',volume+':/var/lib/aeroplan','--entrypoint','node',image,'--input-type=module','-e',"import {localRuntime} from './selfhost/runtime.mjs';import {migrate} from './selfhost/migrate.mjs';import {LocalAuth} from './selfhost/auth.mjs';const {db}=localRuntime();await migrate(db);await new LocalAuth(db).initializeOwner('docker-owner@example.test','Synthetic owner','Docker-test-only!123');db.close();");
  }else{
    const db=new LocalDatabase(path.join(directory,'aeroplan.sqlite'));
    await migrate(db);
    await new LocalAuth(db).initializeOwner('docker-owner@example.test','مدير تجريبي','Docker-test-only!123');db.close();
  }
  await launch();
  if(!containerMode){const result=spawnSync(process.execPath,['selfhost/healthcheck.mjs'],{env:{...process.env,PUBLIC_URL:origin,PORT:new URL(base).port}});assert.equal(result.status,0,result.stderr.toString())}
  assert.equal((await (await request('/healthz')).json()).status,'ok');
  assert.equal((await (await request('/healthz')).json()).version,SELFHOST_VERSION);
  await request('/auth/session',{status:401});
  for(const asset of ['/auth/session-sync.js','/auth/session-page.js']){const resource=await request(asset);assert.match(resource.headers.get('content-type'),/javascript/);assert((await resource.text()).length>0)}
  await request('/api/schedule-variations',{status:401});
  await request('/api/data',{status:401,headers:{'oai-authenticated-user-id':'forged','oai-authenticated-user-email':'owner@example.test'}});
  assert.match((await (await request('/api/ingest/oooi',{body:{messages:[{registration:'SYN-A'}]},status:401})).json()).error,/Authorization/);
  await request('/api/ingest/oooi',{status:405});
  assert.match((await (await request('/api/ingest/oooi',{body:{messages:[{registration:'SYN-A'}]},headers:{authorization:'Bearer aero_'+'x'.repeat(43)},status:401})).json()).error,/صالح|ملغى/);
  assert.equal((await request('/',{status:303})).headers.get('location'),'/auth/login');
  const loginScreen=await (await request('/auth/login')).text();
  assert.match(loginScreen,/lang="en" dir="ltr"/);
  assert(!/[\u0600-\u06FF]/.test(loginScreen),'the sign-in screen must be in English only');
  assert(!loginScreen.includes('name="lang"'),'the sign-in screen must not offer a language switch');
  await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'Docker-test-only!123'}),headers:{origin:'https://evil.test'},status:403});
  for(const invalidOrigin of [null,'null'])await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'Docker-test-only!123'}),headers:{origin:invalidOrigin,referer:origin+'/auth/login'},status:403});
  await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'wrong'}),status:401});
  await request('/healthz',{headers:{host:'evil.test'},status:421});
  let ownerCookie=await login('docker-owner@example.test');
  const state=await (await request('/api/data',{cookie:ownerCookie})).json();assert.equal(state.session.role,'admin');assert.equal(state.session.authProvider,'local');
  const ownerId=state.session.userId,epoch=state.session.recoveryEpoch;
  // Enterprise identity wiring: SCIM is a machine route with its own bearer token,
  // and the SSO settings page is owner-only.
  await request('/scim/v2/Users',{status:401});
  await request('/scim/v2/Users',{headers:{authorization:'Bearer scim_'+'x'.repeat(40)},status:401});
  const ssoSettings=await request('/auth/sso',{cookie:ownerCookie});assert.match(await ssoSettings.text(),/الدخول الموحّد/);
  const ssoSaved=await (await request('/auth/sso/config',{cookie:ownerCookie,form:form({issuer:'https://idp.example.test',clientId:'aeroplan-http',clientSecret:'synthetic-http-secret',defaultRole:'viewer',domains:'example.test',roleMap:'{}'})})).text();assert.match(ssoSaved,/حُفظ إعداد الدخول الموحّد/);
  const scimPage=await (await request('/auth/sso/scim-token',{cookie:ownerCookie,form:form({name:'HTTP SYNTHETIC SCIM'})})).text();
  const scimToken=scimPage.match(/scim_[A-Za-z0-9_-]{30,}/)?.[0];assert(scimToken,'issuing a SCIM token must display it once');
  const provider=await (await request('/scim/v2/ServiceProviderConfig',{headers:{authorization:'Bearer '+scimToken}})).json();assert.equal(provider.patch.supported,true);assert.equal(provider.bulk.supported,false);
  const scimList=await (await request('/scim/v2/Users',{headers:{authorization:'Bearer '+scimToken}})).json();assert.equal(scimList.schemas[0],'urn:ietf:params:scim:api:messages:2.0:ListResponse');assert(Array.isArray(scimList.Resources));assert.equal(scimList.Resources.some(user=>user.userName==='docker-owner@example.test'),true);
  await request('/scim/v2/Users',{headers:{authorization:'Bearer '+scimToken},body:{userName:'not-an-email'},status:400});
  const minted=await (await request('/api/ingest-tokens',{cookie:ownerCookie,body:{action:'create',label:'HTTP SYNTHETIC ACARS'}})).json();assert.match(minted.token,/^aero_[A-Za-z0-9_-]{43}$/);checks++;
  const oooiBody={messages:[{externalId:'HTTP-SYN-1',registration:'HTTP-UNKNOWN',flightNumber:'SYN1',from:'AAA',to:'BBB',out:'2026-11-05T08:00:00.000Z',off:'2026-11-05T08:10:00.000Z',on:'2026-11-05T09:40:00.000Z',in:'2026-11-05T09:55:00.000Z'}]};const oooiRaw=JSON.stringify(oooiBody);const oooiTs=String(Math.floor(Date.now()/1000));const oooiSig='v1='+createHmac('sha256',minted.token).update(oooiTs+'.'+oooiRaw).digest('base64');const pushed=await (await request('/api/ingest/oooi',{body:oooiBody,headers:{authorization:'Bearer '+minted.token,'x-aeroplan-timestamp':oooiTs,'x-aeroplan-signature':oooiSig}})).json();assert.equal(pushed.invalid,1);assert.match(pushed.messages[0].error,/تسجيل الطائرة/);checks+=2;
  await request('/api/ingest-tokens',{cookie:ownerCookie,body:{action:'revoke',id:minted.id}});
  await request('/api/ingest/oooi',{body:{messages:[]},headers:{authorization:'Bearer '+minted.token},status:401});
  const setupBefore=await (await request('/api/company',{cookie:ownerCookie})).json();assert.equal(setupBefore.versionId,null);assert.equal(setupBefore.operationalAcceptance,'requires_independent_verification');
  await request('/api/company',{status:401});
  await request('/api/company',{cookie:ownerCookie,body:{data:{companyName:'SYN HTTP Airline',departmentName:'SYN Planning',reference:'SYNTHETIC ONLY',changeReason:'SYN initial company setup'},expectedVersion:null},headers:{origin:'https://evil.test'},status:403});
  const companyBody={data:{companyName:'SYN HTTP Airline',departmentName:'SYN Planning',reference:'SYNTHETIC ONLY',changeReason:'SYN initial company setup'},expectedVersion:null};
  const setupSaved=await (await request('/api/company',{cookie:ownerCookie,body:companyBody})).json();assert(setupSaved.versionId);assert.equal(setupSaved.profile.companyName,'SYN HTTP Airline');
  assert.equal((await (await request('/api/data?view=workspace',{cookie:ownerCookie})).json()).session.workspace,'SYN HTTP Airline');
  // P1: SQL-paged read model, write-envelope validation and the API budget header.
  const paged=await (await request('/api/data?view=records&kind=aircraft&limit=2&page=1',{cookie:ownerCookie})).json();assert.equal(paged.paging.limit,2);assert.equal(paged.paging.page,1);assert(Array.isArray(paged.records));checks+=3;
  const beyond=await (await request('/api/data?view=records&kind=aircraft&limit=2&page=999',{cookie:ownerCookie})).json();assert.deepEqual(beyond.records,[]);assert.equal(beyond.paging.hasMore,false);checks+=2;
  await request('/api/data',{cookie:ownerCookie,body:{kind:'component',data:{}},status:400});
  await request('/api/team',{cookie:ownerCookie,body:{role:'planner',state:'archived'},status:400});
  const budgeted=await request('/api/data?view=selectors',{cookie:ownerCookie});assert.equal(budgeted.headers.get('x-ratelimit-limit'),'1200');checks++;
  await request('/api/company',{cookie:ownerCookie,body:companyBody,status:409});
  assert.equal((await (await request('/api/company',{cookie:ownerCookie})).json()).history.length,1);

  const variations=await (await request('/api/schedule-variations',{cookie:ownerCookie})).json();assert.deepEqual(variations,{items:[],evidence:[]});await request('/api/schedule-variations',{cookie:ownerCookie,body:{action:'save'},headers:{origin:'https://evil.test'},status:403});
  await request('/api/local-services',{status:401});await request('/api/local-metrics',{status:401});await request('/readyz');
  await request('/api/system-service',{body:{action:'state'},headers:{Authorization:'Bearer forged-service-secret'},status:404});
  const services=(await (await request('/api/local-services',{cookie:ownerCookie})).json());assert.equal(services.configured.operations,false);assert.equal(services.configured.smtp,false);assert.equal(services.policy.email.enabled,false);
  const metrics=(await (await request('/api/local-metrics',{cookie:ownerCookie})).json());assert(metrics.requests>0);assert(metrics.memory.rssBytes>0);assert(typeof metrics.memory.rssBytes==='number');assert(Number.isFinite(metrics.memory.rssBytes));assert.equal(metrics.version,SELFHOST_VERSION);assert(typeof metrics.readLatencyMs.p95==='number');assert(typeof metrics.writeLatencyMs.p95==='number');assert(metrics.database.walStatus==='available'||metrics.database.walStatus==='unavailable');assert(typeof metrics.dbConnectivity==='boolean');
  await request('/api/local-services',{cookie:ownerCookie,body:{action:'preview',source:'operations'},status:409});
  await request('/api/local-services',{cookie:ownerCookie,body:{action:'configure',policy:{integrations:{operations:{enabled:false,autoCommit:false,intervalMinutes:30}},email:{enabled:false,intervalMinutes:5}}}});
  await request('/api/local-services',{cookie:ownerCookie,body:{action:'reload'},headers:{origin:'https://evil.test'},status:403});
  const provenance=await (await request('/healthz')).json(),acceptanceBuild=await (await request('/api/acceptance',{cookie:ownerCookie})).json();assert.match(provenance.buildFingerprint,/^[a-f0-9]{64}$/);assert.equal(acceptanceBuild.buildFingerprint,provenance.buildFingerprint);
  const identity=await (await request('/auth/session',{cookie:ownerCookie})).json();assert.equal(identity.userId,state.session.userId);assert.match(identity.sessionId,/^[a-f0-9]{64}$/);
  assert.notEqual(identity.sessionId,ownerCookie.split('=')[1]);assert.notEqual(identity.sessionId,createHash('sha256').update(ownerCookie.split('=')[1]).digest('hex'));
  await request('/api/data',{cookie:'aeroplan_session='+identity.sessionId,status:401});
  const account=await (await request('/auth/account',{cookie:ownerCookie})).text();
  assert.match(account,/<details><summary>تغيير كلمة المرور/);assert.match(account,/action="\/auth\/logout" data-auth-action="logout"/);assert.match(account,/action="\/auth\/logout-all"/);assert.match(account,/src="\/auth\/session-page.js"/);
  for(const path of ['/auth/logout','/auth/logout-all']){
    await request(path,{cookie:ownerCookie,status:405});
    for(const bad of ['https://evil.test','null',null])await request(path,{cookie:ownerCookie,form:form({}),headers:{origin:bad},status:403});
  }
  assert.equal((await (await request('/auth/session',{cookie:ownerCookie})).json()).sessionId,identity.sessionId);

  assert.match(await (await request('/',{cookie:ownerCookie})).text(),/AeroPlan/);
  const home=await (await request('/',{cookie:ownerCookie})).text();
  // P0 gate: every application document carries the shared CSP and header set.
  const documentHeaders=(await request('/',{cookie:ownerCookie})).headers;
  assert.match(documentHeaders.get('content-security-policy')||'',/frame-ancestors 'none'/);
  assert.match(documentHeaders.get('content-security-policy')||'',/default-src 'none'/);
  assert.equal(documentHeaders.get('x-frame-options'),'DENY');
  assert.equal(documentHeaders.get('x-content-type-options'),'nosniff');
  assert.match(documentHeaders.get('permissions-policy')||'',/camera=\(\)/);
  assert.equal((await request('/api/data',{cookie:ownerCookie})).headers.get('x-content-type-options'),'nosniff');
  // P1 gate: request correlation is echoed on every response and trusted only in our own format.
  const correlation=(await request('/api/data',{cookie:ownerCookie,headers:{'x-request-id':'test-request-id-0001'}})).headers;
  assert.equal(correlation.get('x-request-id'),'test-request-id-0001');
  const generated=(await request('/api/data',{cookie:ownerCookie,headers:{'x-request-id':'not valid; injected'}})).headers.get('x-request-id')||'';
  assert.match(generated,/^[0-9a-f-]{36}$/);
  const asset=home.match(/(?:src|href)="([^"\s]+\.(?:js|css))"/)?.[1];assert(asset,'SSR must reference a client asset');
  assert((await (await request(asset,{cookie:ownerCookie})).arrayBuffer()).byteLength>0);
  await request('/api/data',{cookie:ownerCookie,body:{kind:'aircraft',data:{}},headers:{origin:'https://evil.test'},status:403});
  // Legacy entry points only lead to the single settings screen; they do not create users.
  assert.equal((await request('/auth/admin',{cookie:ownerCookie,status:303})).headers.get('location'),'/?settings=team');
  assert.match(account,/href="\/\?settings=team"/);
  for(const action of ['create','invite','reset'])assert.equal((await request('/auth/admin/'+action,{cookie:ownerCookie,form:form({email:'legacy-path@example.test',role:'viewer'}),status:303})).headers.get('location'),'/?settings=team');
  assert(!(await (await request('/api/team',{cookie:ownerCookie})).json()).members.some(member=>member.email==='legacy-path@example.test'));
  const createForm={action:'create',name:'مراجع الاختبار',email:'no-partial-account@example.test',role:'reviewer',password:'Docker-test-only!123',confirm:'different-password!123'};
  await request('/api/team',{body:createForm,status:401});
  for(const badOrigin of ['https://evil.test','null',null])await request('/api/team',{cookie:ownerCookie,body:createForm,headers:{origin:badOrigin},status:403});
  const beforeFailure=await (await request('/api/team',{cookie:ownerCookie})).json();
  const mismatched=await (await request('/api/team',{cookie:ownerCookie,body:createForm,status:400})).json();
  assert.match(mismatched.error,/كلمتا المرور غير متطابقتين/);assert(!JSON.stringify(mismatched).includes(createForm.password));assert(!JSON.stringify(mismatched).includes(createForm.confirm));
  for(const badPassword of ['', 'short', 'x'.repeat(129)]){const rejected=await (await request('/api/team',{cookie:ownerCookie,body:{...createForm,password:badPassword,confirm:badPassword},status:400})).json();assert.match(rejected.error,/12 إلى 128/)}
  await request('/api/team',{cookie:ownerCookie,body:{...createForm,password:'Docker-test-only!123',confirm:'Docker-test-only!123',role:'owner'},status:400});
  await request('/api/team',{cookie:ownerCookie,body:{email:'membership-only@example.test',role:'viewer'},status:400});
  assert.deepEqual((await (await request('/api/team',{cookie:ownerCookie})).json()).members,beforeFailure.members);
  const people={};
  for(const role of ['planner','reviewer','approver','viewer']){
    const direct=['reviewer','approver'].includes(role),response=await request('/api/team',{cookie:ownerCookie,body:{action:direct?'create':'invite',email:role+'@example.test',name:role,role,...(direct?{password:'Docker-test-only!123',confirm:'Docker-test-only!123'}:{})}});
    const result=await response.json(),token=result.activationURL?new URL(result.activationURL).searchParams.get('token'):undefined;
    if(direct){assert.equal(token,undefined);assert(!JSON.stringify(result).includes('Docker-test-only!123'));await request('/auth/login',{form:form({email:role+'@example.test',password:'wrong-password!123'}),status:401})}
    else{assert(token);assert.equal(new URL(result.activationURL).origin,origin);await request('/auth/activate',{form:form({token,password:'Docker-test-only!123',confirm:'Docker-test-only!123'})});await request('/auth/activate',{form:form({token,password:'Docker-test-only!123',confirm:'Docker-test-only!123'}),status:400})}
    people[role]=await login(role+'@example.test');
  }
  for(const role of ['reviewer','approver','viewer'])await request('/api/team',{cookie:people[role],body:createForm,status:403});
  await request('/api/team',{cookie:ownerCookie,body:{action:'create',email:'REVIEWER@example.test',name:'Duplicate',role:'approver',password:'Docker-test-only!456',confirm:'Docker-test-only!456'},status:400});
  const originalOwner=await (await request('/auth/session',{cookie:ownerCookie})).json();assert.equal(originalOwner.userId,ownerId);assert.equal(originalOwner.sessionId,identity.sessionId);
  await request('/auth/admin',{cookie:people.viewer,status:403});
  const viewer=await (await request('/api/data',{cookie:people.viewer,headers:{'oai-authenticated-user-id':ownerId,'oai-authenticated-user-email':'docker-owner@example.test','x-forwarded-host':'evil.test','x-forwarded-proto':'https'}})).json();
  assert.equal(viewer.session.role,'viewer');
  const guard={'X-AeroPlan-Epoch':epoch};
  await request('/api/data',{cookie:people.planner,headers:guard,body:{kind:'aircraft',data:{name:'HTTP-DRAFT',profileStatus:'verified',profileVerifiedBy:'forged'}}});
  await request('/api/local-services',{cookie:people.viewer,status:403});await request('/api/local-metrics',{cookie:people.planner,status:403});await request('/api/notifications',{cookie:people.viewer});
  const draftCard=(await (await request('/api/data',{cookie:ownerCookie})).json()).records.find(r=>r.data.name==='HTTP-DRAFT');assert.equal(draftCard.data.profileStatus,'draft');assert.equal(draftCard.data.hours,null);assert.equal(draftCard.data.profileVerifiedBy,undefined);
  await request('/api/data',{cookie:people.planner,headers:guard,status:400,body:{kind:'aircraft',id:draftCard.id,action:'activateAircraft',data:draftCard.data}});
  await request('/api/data',{cookie:people.planner,headers:guard,status:409,body:{kind:'task',data:{name:'Blocked incomplete aircraft',aircraftId:draftCard.id,hours:100,cycles:'',date:'',status:'open'}}});
  const catalogue={};
  for(const [type,name,parent] of [['manufacturer','SYNTHETIC',null],['family','SYNTHETIC FAMILY','manufacturer'],['variant','A320','family'],['country','TEST',null],['authority','SYNTHETIC AUTHORITY','country']]){const created=await (await request('/api/aircraft-references',{cookie:ownerCookie,headers:guard,body:{action:'save',data:{type,name,parentId:parent?catalogue[parent]:null,active:true}}})).json();catalogue[type]=created.id;}
  const aircraft={kind:'aircraft',action:'activateAircraft',data:{name:'HTTP-TEST-001',catalogRefs:catalogue,family:'SYNTHETIC FAMILY',authority:'SYNTHETIC AUTHORITY',manufacturer:'SYNTHETIC',model:'A320',msn:'HTTP-SYNTHETIC-001',registrationCountry:'TEST',fleetStatus:'in_service',counterAsOf:'2026-01-01T00:00:00.000Z',counterSource:'HTTP TEST ONLY',counterConfirmed:true,hours:100,cycles:30,custom:{}}};
  await request('/api/data',{cookie:people.viewer,body:aircraft,headers:{...guard,'oai-authenticated-user-id':ownerId,'oai-authenticated-user-email':'docker-owner@example.test'},status:403});
  await request('/api/data',{cookie:people.planner,body:aircraft,headers:guard});
  const plane=(await (await request('/api/data',{cookie:ownerCookie})).json()).records.find(r=>r.data.name===aircraft.data.name);assert(plane);
  const pagedAircraft=await (await request('/api/data?view=records&kind=aircraft&limit=5',{cookie:ownerCookie})).json();assert(pagedAircraft.paging.total>=1);assert(pagedAircraft.records.some(row=>row.data?.name==='HTTP-TEST-001'));checks+=2;
  await request('/api/data',{cookie:people.planner,headers:guard,body:{kind:'task',data:{name:'HTTP task',aircraftId:plane.id,date:'',hours:200,cycles:'',status:'open',custom:{}}}});
  const task=(await (await request('/api/data',{cookie:ownerCookie})).json()).records.find(r=>r.kind==='task');assert(task);
  await request('/api/workflow',{cookie:people.planner,headers:guard,body:{id:task.id,action:'submit'}});
  await request('/api/workflow',{cookie:people.planner,headers:guard,body:{id:task.id,action:'review'},status:403});
  await request('/api/workflow',{cookie:people.reviewer,headers:guard,body:{id:task.id,action:'review'}});
  await request('/api/workflow',{cookie:people.approver,headers:guard,body:{id:task.id,action:'approve'}});
  // Versioned task policy and both approval routes over real authenticated production HTTP.
  await request('/api/task-approval-policy',{status:401});await request('/?settings=policy',{cookie:ownerCookie});
  const originalPolicy=await (await request('/api/task-approval-policy',{cookie:ownerCookie})).json();assert.equal(originalPolicy.current.id,'default');
  assert.equal((await (await request('/api/task-approval-policy',{cookie:people.reviewer})).json()).canEdit,false);
  const twoPolicy={...originalPolicy.current.data,routineMode:'two_person',technicalMode:'two_person',procedureReference:'SYN-HTTP-PROC',changeReason:'SYNTHETIC two-person HTTP policy test',combinedAcknowledged:true};
  await request('/api/task-approval-policy',{cookie:people.reviewer,headers:guard,body:{previousId:'default',data:twoPolicy},status:403});
  await request('/api/task-approval-policy',{cookie:ownerCookie,headers:{...guard,origin:'https://evil.test'},body:{previousId:'default',data:twoPolicy},status:403});
  const twoSaved=await (await request('/api/task-approval-policy',{cookie:ownerCookie,headers:guard,body:{previousId:'default',data:twoPolicy}})).json();
  await request('/api/settings',{cookie:ownerCookie,headers:guard,body:{kind:'approval',code:'task',previousId:twoSaved.id,data:twoPolicy},status:403});
  await request('/api/data',{cookie:people.planner,headers:guard,body:{kind:'task',data:{name:'SYN HTTP combined approval',reference:'HTTP-TWO-001',aircraftId:plane.id,date:'',hours:220,cycles:60,status:'open'}}});
  const httpTwo=(await (await request('/api/data',{cookie:ownerCookie})).json()).records.find(r=>r.data.reference==='HTTP-TWO-001');assert.equal(httpTwo.data.taskApproval.mode,'two_person');
  await request('/api/workflow',{cookie:people.planner,headers:guard,body:{id:httpTwo.id,action:'submit'}});
  await request('/api/task-approval-policy',{cookie:ownerCookie,headers:guard,body:{previousId:twoSaved.id,data:{...twoPolicy,routineMode:'three_person',technicalMode:'three_person',combinedAcknowledged:false,changeReason:'SYNTHETIC switch policy with request pending'}}});
  const reviewConfirmations={identityAndApplicability:true,limitsAndSource:true,evidenceAndChanges:true};
  await request('/api/workflow',{cookie:people.reviewer,headers:guard,body:{id:httpTwo.id,action:'review'},status:409});
  await request('/api/workflow',{cookie:people.reviewer,headers:guard,body:{id:httpTwo.id,action:'approve',reviewConfirmations,reviewNote:'SYNTHETIC unauthorized review'},status:403});
  await request('/api/workflow',{cookie:people.approver,headers:guard,body:{id:httpTwo.id,action:'approve'},status:400});
  const frozen=await (await request('/api/task-approval-policy?taskId='+httpTwo.id,{cookie:people.approver})).json();assert.equal(frozen.task.taskApproval.settingId,twoSaved.id);
  await request('/api/workflow',{cookie:people.approver,headers:guard,body:{id:httpTwo.id,action:'approve',expectedRevision:frozen.task._revision,expectedAircraftRevision:frozen.aircraft.data._revision,reviewConfirmations,reviewNote:'SYNTHETIC HTTP technical review and independent approval'}});
  await request('/api/workflow',{cookie:people.approver,headers:guard,body:{id:httpTwo.id,action:'approve',expectedRevision:frozen.task._revision,expectedAircraftRevision:frozen.aircraft.data._revision,reviewConfirmations,reviewNote:'SYNTHETIC duplicate stale approval'},status:409});
  const decided=await (await request('/api/task-approval-policy?taskId='+httpTwo.id,{cookie:people.viewer})).json();assert.equal(decided.task.reviewState,'approved');assert.equal(decided.task.reviewedBy,decided.task.approvedBy);assert.equal(decided.task.taskApproval.decision.combined,true);assert.equal(decided.events[0].taskEvent.event,'approve');assert.deepEqual(decided.events.map(e=>e.taskEvent.sequence),[3,2,1]);
  const bytes=Buffer.from('%PDF-1.4\n% synthetic Docker test evidence\n%%EOF\n');
  const upload=new FormData();upload.set('file',new Blob([bytes],{type:'application/pdf'}),'evidence.pdf');upload.set('code','DOCKER-HTTP');upload.set('title','مستند تجريبي');upload.set('revision','01');upload.set('linkType','aircraft');upload.set('linkId',plane.id);
  await request('/api/documents',{cookie:ownerCookie,headers:guard,form:upload});
  const docs=await (await request('/api/documents',{cookie:ownerCookie})).json();const version=docs.versions[0];assert(version);
  assert.deepEqual(Buffer.from(await (await request('/api/documents?version='+version.id,{cookie:ownerCookie})).arrayBuffer()),bytes);
  await request('/api/documents?version='+version.id,{cookie:people.viewer,status:403});
  // Fleet compliance kinds (airport, ad_directive, ad_compliance, aircraft_certificate) must be
  // first-class backup citizens: seeded airports already exercise the airport branch; here each
  // remaining kind is created over real HTTP, then the backup below must validate and drill them.
  await request('/api/airports',{cookie:ownerCookie,headers:guard,body:{data:{icaoCode:'SYNA',iataCode:'SYN',name:'Synthetic International Airport',city:'Synth City',country:'Synthland'}}});
  await request('/api/airports',{cookie:ownerCookie,headers:guard,body:{data:{icaoCode:'SYNB',iataCode:'SYN',name:'Duplicate IATA must fail',city:'Synth City',country:'Synthland'}},status:400});
  // 0.57.0 — الجهات المصدرة للتوجيهات: قائمة تهيئة النظام المُزامنة مع نموذج التوجيه — بذر كسول للقائمة
  // المعتمدة (18 جهة)، إضافة/تكرار/صلاحيات، والبوابة الإلزامية لإنشاء التوجيه عبر HTTP حقيقي.
  const authList=await (await request('/api/directive-authorities',{cookie:ownerCookie})).json();
  assert.equal(authList.authorities.length,18);
  await request('/api/directive-authorities',{cookie:ownerCookie,headers:guard,body:{data:{name:'جهة تجريبية 0.57'}}});
  const authList2=await (await request('/api/directive-authorities',{cookie:ownerCookie})).json();
  assert.equal(authList2.authorities.length,19);
  await request('/api/directive-authorities',{cookie:ownerCookie,headers:guard,body:{data:{name:'جهة تجريبية 0.57'}},status:400});
  await request('/api/directive-authorities',{cookie:people.viewer,headers:guard,status:403,body:{data:{name:'جهة بلا صلاحية'}}});
  await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,status:400,body:{data:{directiveNumber:'SYN-AD-NOAUTH',directiveType:'ad',issueDate:'2026-01-15',subject:'إنشاء بلا جهة مصدرة مرفوض',applicableModels:['A320'],complianceMethod:'فحص غير إتلافي وفق النشرة المعتمدة',sourceReference:'SYNTHETIC AUTHORITY AD 2026-01'}}});
  const directive=await (await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,body:{data:{directiveNumber:'SYN-AD-001',directiveType:'ad',issueDate:'2026-01-15',deadline:'2026-06-30',subject:'فحص إلزامي تجريبي للهيكل الرئيسي',applicableModels:['A320'],complianceMethod:'فحص غير إتلافي وفق النشرة المعتمدة',sourceReference:'SYNTHETIC AUTHORITY AD 2026-01',authority:'SYNTHETIC AUTHORITY'}}})).json();assert(directive.id);
  await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie,headers:guard,body:{directiveId:directive.id,aircraftId:plane.id,status:'compliant',complianceDate:'2026-02-20',complianceReference:'WO-SYN-2026-01',evidenceVersionId:version.id,notes:'تم الفحص وفق الإجراء المعتمد'}});
  // 0.18.0 AD management: recurring directive with authority/revision/category, computed
  // forecast in the compliance matrix, and lifecycle supersede removing it from the matrix.
  const recurring=await (await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,body:{data:{directiveNumber:'SYN-AD-002-R',directiveType:'ad',issueDate:'2025-06-01',subject:'فحص تكراري إلزامي لتوجيه الهيكل',applicableModels:['A320'],complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'SYNTHETIC AUTHORITY AD 2025-11',authority:'SYNTHETIC AUTHORITY',revision:'R2',complianceCategory:'inspection',recurring:true,recurringIntervalDays:100,supersedesNumber:'SYN-AD-000'}}})).json();assert(recurring.id);
  await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie,headers:guard,body:{directiveId:recurring.id,aircraftId:plane.id,status:'compliant',complianceDate:'2026-02-20',complianceReference:'WO-SYN-2026-02',notes:'دورة أولى مكتملة'}});
  const adMatrix=await (await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie})).json();
  const recRow=adMatrix.matrix.find(r=>r.directive.id===recurring.id);assert(recRow);
  const recCell=recRow.aircraft.find(c=>c.aircraft.id===plane.id);assert(recCell);
  assert.equal(recCell.forecast.dueState,'overdue');assert.equal(recCell.forecast.nextDueDate,'2026-05-31');
  assert(adMatrix.summary&&adMatrix.summary.overdue>=1);
  await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,body:{id:recurring.id,etag:recRow.directive.etag,state:'superseded',data:recRow.directive.data}});
  const adMatrixAfter=await (await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie})).json();
  assert(!adMatrixAfter.matrix.some(r=>r.directive.id===recurring.id));
  assert(adMatrixAfter.archived.some(d=>d.id===recurring.id));
  // 0.55.0 — مستند مصدر التوجيه: إنشاء multipart، المرجع من اسم الملف، صف نسخة موثق بالبصمة، واستبدال يحدّث الصف نفسه
  const adBytes=Buffer.from('%PDF-1.4\n% synthetic directive source document\n%%EOF\n');
  const adUpload=new FormData();adUpload.set('payload',JSON.stringify({state:'active',data:{directiveNumber:'SYN-AD-DOC',directiveType:'ad',issueDate:'2026-03-01',subject:'توجيه تجريبي بمستند مصدر مرفوع',applicableModels:['A320'],complianceMethod:'فحص وفق المستند المصدر المرفق',sourceReference:'SYNTHETIC AUTHORITY AD 2026-03',authority:'SYNTHETIC AUTHORITY'}}));adUpload.set('file',new Blob([adBytes],{type:'application/pdf'}),'ad-source.pdf');
  const adDoc=await (await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,form:adUpload})).json();assert(adDoc.id);
  const adRow=(await (await request('/api/airworthiness-directives',{cookie:ownerCookie})).json()).directives.find(d=>d.id===adDoc.id);assert(adRow);
  assert.equal(adRow.data.sourceReference,'ad-source.pdf');assert(adRow.data.fileVersionId&&adRow.data.file&&adRow.data.file.name==='ad-source.pdf');assert.equal(adRow.data.file.size,adBytes.length);
  assert.deepEqual(Buffer.from(await (await request('/api/documents?version='+adRow.data.fileVersionId,{cookie:ownerCookie})).arrayBuffer()),adBytes);
  const adBytes2=Buffer.from('%PDF-1.4\n% replaced directive source document\n%%EOF\n');
  const adUpload2=new FormData();adUpload2.set('payload',JSON.stringify({id:adDoc.id,etag:adRow.etag,state:'active',data:{...adRow.data}}));adUpload2.set('file',new Blob([adBytes2],{type:'application/pdf'}),'ad-source-replaced.pdf');
  await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,form:adUpload2});
  const adRow2=(await (await request('/api/airworthiness-directives',{cookie:ownerCookie})).json()).directives.find(d=>d.id===adDoc.id);
  assert.equal(adRow2.data.sourceReference,'ad-source-replaced.pdf');assert.equal(adRow2.data.fileVersionId,adRow.data.fileVersionId);
  assert.deepEqual(Buffer.from(await (await request('/api/documents?version='+adRow2.data.fileVersionId,{cookie:ownerCookie})).arrayBuffer()),adBytes2);
  const adDigest=createHash('sha256').update(adBytes2).digest('hex');
  // 0.56.0 — أساس الاستحقاق بالساعات: توجيه تكراري بالساعات فقط، إلزامية القراءة خادمياً،
  // حماية القراءة من تجاوز عداد الطائرة، والتنبؤ العدادي في المصفوفة (قراءة+فاصل مقابل العداد الحالي)
  const hourly=await (await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,body:{data:{directiveNumber:'SYN-AD-HRS',directiveType:'ad',issueDate:'2026-04-01',subject:'فحص تكراري إلزامي بالساعات طيران',applicableModels:['A320'],complianceMethod:'فحص تفصيلي كل 500 ساعة طيران',sourceReference:'SYNTHETIC AUTHORITY AD 2026-04',authority:'SYNTHETIC AUTHORITY',recurring:true,recurringIntervalHours:500}}})).json();assert(hourly.id);
  await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie,headers:guard,status:400,body:{directiveId:hourly.id,aircraftId:plane.id,status:'compliant',complianceDate:'2026-04-10',complianceReference:'WO-SYN-HRS-1'}});
  await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie,headers:guard,status:400,body:{directiveId:hourly.id,aircraftId:plane.id,status:'compliant',complianceDate:'2026-04-10',complianceReference:'WO-SYN-HRS-1',complianceHours:150}});
  await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie,headers:guard,body:{directiveId:hourly.id,aircraftId:plane.id,status:'compliant',complianceDate:'2026-04-10',complianceReference:'WO-SYN-HRS-1',complianceHours:'90'}});
  const hrsRow=(await (await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie})).json()).matrix.find(r=>r.directive.id===hourly.id);assert(hrsRow);
  const hrsCell=hrsRow.aircraft.find(c=>c.aircraft.id===plane.id);assert(hrsCell);
  assert.equal(hrsCell.forecast.dueState,'ok');assert.equal(hrsCell.forecast.nextDueCounter.hours,590);assert.equal(hrsCell.forecast.basis,'تكراري — عند بلوغ ساعات الطيران');
  assert(hrsCell.aircraft.data.hours!=null&&hrsCell.aircraft.data.cycles!=null);
  // 0.59.0 — ربط الإصدارات (supersession linking) بنمط الأنظمة العالمية: الإصدار التالي يحمل
  // الرقم نفسه ويُربط بالسابق بـ ID، ويصبح السابق «مُستبدلاً» في العمود والبيانات معاً داخل
  // الدفعة الذرية نفسها (فتبقى النسخة الاحتياطية قابلة للتحقق)، مع منع ربط الذات والتفرّع والدورة.
  const linkA=await (await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,body:{data:{directiveNumber:'SYN-AD-LINK',directiveType:'ad',issueDate:'2026-05-01',subject:'توجيه أصلي لسلسلة الإصدارات التجريبية',applicableModels:['A320'],complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'SYNTHETIC AUTHORITY AD 2026-05',authority:'SYNTHETIC AUTHORITY',revision:'R1'}}})).json();assert(linkA.id);
  const linkB=await (await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,body:{data:{directiveNumber:'SYN-AD-LINK',directiveType:'ad',issueDate:'2026-06-01',subject:'إصدار لاحق يحل محل الأصلي',applicableModels:['A320'],complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'SYNTHETIC AUTHORITY AD 2026-06',authority:'SYNTHETIC AUTHORITY',revision:'R2',supersedesId:linkA.id}}})).json();assert(linkB.id);
  const linkList=(await (await request('/api/airworthiness-directives',{cookie:ownerCookie})).json()).directives;
  const linkRowA=linkList.find(d=>d.id===linkA.id),linkRowB=linkList.find(d=>d.id===linkB.id);
  assert.equal(linkRowA.state,'superseded');assert.equal(linkRowA.data.state,'superseded');
  assert.equal(linkRowB.state,'active');assert.equal(linkRowB.data.supersedesId,linkA.id);assert.equal(linkRowB.data.supersedesNumber,'SYN-AD-LINK');assert.equal(linkRowB.code,'SYN-AD-LINK / R2');
  const linkMatrix=await (await request('/api/airworthiness-directives/compliance',{cookie:ownerCookie})).json();
  assert(!linkMatrix.matrix.some(r=>r.directive.id===linkA.id));assert(linkMatrix.archived.some(d=>d.id===linkA.id&&d.state==='superseded'&&d.data.state==='superseded'));
  await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,status:400,body:{id:linkRowB.id,etag:linkRowB.etag,data:{...linkRowB.data,supersedesId:linkRowB.id}}});
  await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,status:409,body:{data:{directiveNumber:'SYN-AD-LINK-BRANCH',directiveType:'ad',issueDate:'2026-07-01',subject:'إصدار ثالث يحاول استبدال سابق له خليفة',applicableModels:['A320'],complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'SYNTHETIC AUTHORITY AD 2026-07',authority:'SYNTHETIC AUTHORITY',revision:'R2',supersedesId:linkA.id}}});
  await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,status:409,body:{data:{directiveNumber:'SYN-AD-LINK',directiveType:'ad',issueDate:'2026-07-02',subject:'رقم توجيه مكرر بلا ربط إصدار',applicableModels:['A320'],complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'SYNTHETIC AUTHORITY AD 2026-07',authority:'SYNTHETIC AUTHORITY'}}});
  await request('/api/airworthiness-directives',{cookie:ownerCookie,headers:guard,status:400,body:{id:linkRowA.id,etag:linkRowA.etag,data:{...linkRowA.data,supersedesId:linkRowB.id}}});
  const certBytes=Buffer.from('%PDF-1.4\n% synthetic aircraft certificate\n%%EOF\n'),certUpload=new FormData();certUpload.set('file',new Blob([certBytes],{type:'application/pdf'}),'certificate.pdf');certUpload.set('aircraftId',plane.id);certUpload.set('certificateType','cofa');certUpload.set('certificateNumber','SYN-CERT-001');certUpload.set('issueDate','2025-01-01');certUpload.set('expiryDate','2028-06-01');certUpload.set('issuingAuthority','gcaa');certUpload.set('placeOfIssue','amman-carc');certUpload.set('regulationReference','CAR 21');certUpload.set('validityMonths','41');certUpload.set('effectiveDate','2025-01-01');certUpload.set('notes','شهادة تجريبية');
  const cert=await (await request('/api/aircraft-certificates',{cookie:ownerCookie,headers:guard,form:certUpload})).json();assert(cert.id);
  const certRow=(await (await request('/api/aircraft-certificates?aircraftId='+plane.id,{cookie:ownerCookie})).json()).certificates.find(c=>c.id===cert.id);assert.equal(certRow.status,'valid');const certVersionId=certRow.file.versionId;assert(certVersionId);
  assert.deepEqual(Buffer.from(await (await request('/api/documents?version='+certVersionId,{cookie:ownerCookie})).arrayBuffer()),certBytes);
  const certBytes2=Buffer.from('%PDF-1.4\n% synthetic aircraft certificate replacement\n%%EOF\n'),certUpload2=new FormData();certUpload2.set('id',cert.id);certUpload2.set('file',new Blob([certBytes2],{type:'application/pdf'}),'certificate.pdf');certUpload2.set('aircraftId',plane.id);certUpload2.set('certificateType','cofa');certUpload2.set('certificateNumber','SYN-CERT-001');certUpload2.set('issueDate','2025-01-01');certUpload2.set('expiryDate','2028-06-01');certUpload2.set('issuingAuthority','gcaa');certUpload2.set('placeOfIssue','amman-carc');certUpload2.set('regulationReference','CAR 21');certUpload2.set('validityMonths','41');certUpload2.set('effectiveDate','2025-01-01');certUpload2.set('notes','شهادة تجريبية');
  await request('/api/aircraft-certificates',{cookie:ownerCookie,headers:guard,form:certUpload2});
  const certRow2=(await (await request('/api/aircraft-certificates?aircraftId='+plane.id,{cookie:ownerCookie})).json()).certificates.find(c=>c.id===cert.id);
  const certVersionId2=certRow2.file.versionId;assert(certVersionId2);assert.notEqual(certVersionId2,certVersionId);assert.equal(certRow2.file.size,certBytes2.length);
  assert.deepEqual(Buffer.from(await (await request('/api/documents?version='+certVersionId2,{cookie:ownerCookie})).arrayBuffer()),certBytes2);
  const certDigest=createHash('sha256').update(certBytes2).digest('hex');
  const backup=await (await request('/api/recovery',{cookie:ownerCookie,body:{action:'create'}})).json();assert.equal(backup.manifest.files.length,3);assert(backup.manifest.files.some(f=>f.digest===version.digest));assert(backup.manifest.files.some(f=>f.digest===certDigest));assert(backup.manifest.files.some(f=>f.digest===adDigest));assert.equal(backup.digest.length,64);
  const drill=await (await request('/api/recovery',{cookie:ownerCookie,body:{action:'drill',backupId:backup.id}})).json();assert.equal(drill.state,'verified');
  const team=await (await request('/api/team',{cookie:ownerCookie})).json(),member=team.members.find(m=>m.email==='viewer@example.test');
  await request('/api/team',{cookie:ownerCookie,headers:guard,body:{id:member.id,role:'viewer',state:'disabled'}});
  await request('/api/data',{cookie:people.viewer,status:401});
  await stop();await launch();
  const recovered=await (await request('/api/data',{cookie:ownerCookie})).json();
  assert.equal(recovered.records.find(r=>r.id===task.id).data.reviewState,'approved');
  assert(recovered.records.some(r=>r.id===plane.id));assert.equal(recovered.records.find(r=>r.id===httpTwo.id).data.taskApproval.decision.combined,true);
  assert.deepEqual(Buffer.from(await (await request('/api/documents?version='+version.id,{cookie:ownerCookie})).arrayBuffer()),bytes);
  assert((await (await request('/api/recovery',{cookie:ownerCookie})).json()).backups.some(b=>b.id===backup.id));
  const directivesAfter=await (await request('/api/airworthiness-directives',{cookie:ownerCookie})).json();assert(directivesAfter.directives.some(d=>d.id===directive.id));
  const certAfter=(await (await request('/api/aircraft-certificates?aircraftId='+plane.id,{cookie:ownerCookie})).json()).certificates.find(c=>c.id===cert.id);assert.equal(certAfter.file.versionId,certVersionId2);
  assert.deepEqual(Buffer.from(await (await request('/api/documents?version='+certVersionId2,{cookie:ownerCookie})).arrayBuffer()),certBytes2);
  assert((await (await request('/api/airports',{cookie:ownerCookie})).json()).airports.some(p=>p.data.iataCode==='SYN'));
  const independent=await login('docker-owner@example.test');
  const currentBefore=await (await request('/auth/session',{cookie:ownerCookie})).json();
  const endedResponse=await request('/auth/logout',{cookie:ownerCookie,form:form({}),headers:{Accept:'application/json'}});
  const ended=await endedResponse.json();assert.equal(ended.event.all,false);assert.equal(ended.event.sessionId,currentBefore.sessionId);assert.match(endedResponse.headers.get('set-cookie'),/Max-Age=0/);
  await request('/auth/session',{cookie:ownerCookie,status:401});await request('/api/data',{cookie:ownerCookie,status:401});await request('/api/documents',{cookie:ownerCookie,status:401});
  await request('/api/data',{cookie:independent});
  ownerCookie=independent;
  const secondDevice=await login('docker-owner@example.test');
  const plannerIdentity=await (await request('/auth/session',{cookie:people.planner})).json();
  const allResponse=await request('/auth/logout-all',{cookie:ownerCookie,form:form({userId:plannerIdentity.userId}),headers:{Accept:'application/json'}});
  const allEnded=await allResponse.json();assert.equal(allEnded.event.all,true);assert.equal(allEnded.event.userId,ownerId);assert.match(allResponse.headers.get('set-cookie'),/Max-Age=0/);
  await request('/api/data',{cookie:ownerCookie,status:401});await request('/api/data',{cookie:secondDevice,status:401});await request('/api/data',{cookie:people.planner});
  await request('/auth/logout-all',{form:form({}),headers:{Accept:'application/json'},status:401});
  ownerCookie=await login('docker-owner@example.test');
  const passwordDevice=await login('docker-owner@example.test');
  await request('/auth/password',{cookie:ownerCookie,form:form({current:'wrong',password:'Changed-test-only!456',confirm:'Changed-test-only!456'}),headers:{Accept:'application/json'},status:400});
  await request('/api/data',{cookie:ownerCookie});await request('/api/data',{cookie:passwordDevice});
  const passwordChanged=await (await request('/auth/password',{cookie:ownerCookie,form:form({current:'Docker-test-only!123',password:'Changed-test-only!456',confirm:'Changed-test-only!456'}),headers:{Accept:'application/json'}})).json();
  assert.equal(passwordChanged.event.all,true);await request('/api/data',{cookie:passwordDevice,status:401});

  await request('/api/data',{cookie:ownerCookie,status:401});
  const newCookie=await login('docker-owner@example.test','Changed-test-only!456');
  await request('/auth/logout',{cookie:newCookie,form:form({}),status:303});
  await request('/api/data',{cookie:newCookie,status:401});
  await stop();origin='https://localhost:8080';await launch();
  const secureCookie=await login('docker-owner@example.test','Changed-test-only!456');
  const secureState=await (await request('/api/data',{cookie:secureCookie})).json();
  assert.equal(secureState.session.role,'admin');const strictTransport=await request('/readyz');assert.equal(strictTransport.headers.get('strict-transport-security'),'max-age=31536000');
  await request('/api/data',{cookie:secureCookie,body:{...aircraft,data:{...aircraft.data,name:'HTTPS-PROXY-TEST',msn:'HTTP-SYNTHETIC-002'}},headers:{'X-AeroPlan-Epoch':secureState.session.recoveryEpoch}});
  const nativeOther=await login('docker-owner@example.test','Changed-test-only!456');
  await request('/auth/logout-all',{cookie:secureCookie,form:form({}),status:303});
  await request('/api/data',{cookie:secureCookie,status:401});await request('/api/data',{cookie:nativeOther,status:401});await request('/api/data',{cookie:people.planner});
  const auditCookie=await login('docker-owner@example.test','Changed-test-only!456');const auditStatus=await (await request('/api/local-audit',{cookie:auditCookie})).json();assert.equal(auditStatus.valid,true);assert(auditStatus.events>0);await request('/auth/audit',{cookie:auditCookie});await request('/api/local-audit',{cookie:people.planner,status:403});const signedAudit=await (await request('/api/local-audit?format=export',{cookie:auditCookie})).json();const {verifyAuditExport}=await import('./audit-integrity.mjs');assert.equal(verifyAuditExport(signedAudit,auditStatus.anchor.keyId).valid,true);
  const mfaCookie=await login('docker-owner@example.test','Changed-test-only!456');
  await request('/auth/mfa',{cookie:mfaCookie});
  await request('/auth/mfa/begin',{cookie:mfaCookie,form:form({current:'Changed-test-only!456'}),headers:{origin:null},status:403});
  await request('/auth/mfa/begin',{cookie:mfaCookie,form:form({current:'wrong'}),status:400});
  const setupHTML=await (await request('/auth/mfa/begin',{cookie:mfaCookie,form:form({current:'Changed-test-only!456'})})).text();
  const secret=setupHTML.match(/<strong>([A-Z2-7]{32})<\/strong>/)?.[1];assert(secret,'setup secret must appear only in the authenticated setup response');
  assert(setupHTML.includes('<svg class="mfa-qr"'),'setup must provide an inline local QR code');assert(setupHTML.includes('الإدخال اليدوي بدل المسح'));
  const failedSetup=await (await request('/auth/mfa/enable',{cookie:mfaCookie,form:form({otp:'not-a-code'}),status:400})).text();
  assert(failedSetup.includes('action="/auth/mfa/enable"'),'an invalid code must preserve the confirmation step');assert(!failedSetup.includes(secret),'failed confirmation must not expose the key without a password');assert(!failedSetup.includes('<svg class="mfa-qr"'));
  const resumedSetup=await (await request('/auth/mfa',{cookie:mfaCookie})).text();assert(resumedSetup.includes('action="/auth/mfa/enable"'));assert(!resumedSetup.includes(secret));
  const token=totp(secret),formattedToken=token.replace(/\d/g,d=>String.fromCharCode(0x660+Number(d))).replace(/(.{3})/,'$1 '),enabledHTML=await (await request('/auth/mfa/enable',{cookie:mfaCookie,form:form({otp:formattedToken})})).text();
  const recoveryCodes=enabledHTML.match(/\b[A-F0-9]{4}(?:-[A-F0-9]{4}){7}\b/g);assert.equal(recoveryCodes.length,10);
  await request('/api/data',{cookie:mfaCookie,status:401});
  // Two-step sign-in: the first screen asks for the account and password only, and
  // a password match for an enrolled account yields a code screen instead of a session.
  const stepOneScreen=await (await request('/auth/login')).text();assert(!stepOneScreen.includes('name="otp"'),'the first login screen must not ask for an access code');
  const passwordOnly=await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'Changed-test-only!456'}),status:200});
  const codeScreen=await passwordOnly.text();assert.match(codeScreen,/action="\/auth\/login\/code"/);assert(!codeScreen.includes('name="email" type="email"'),'the code screen must not repeat the password form');assert(codeScreen.includes('name="otp"'));
  const pendingSet=passwordOnly.headers.get('set-cookie');assert.match(pendingSet,/aeroplan_login=/);assert(!pendingSet.includes('aeroplan_session='),'a password match for an enrolled account must not create a session');
  const pendingCookie=pendingSet.split(';')[0];
  await request('/api/data',{cookie:pendingCookie,status:401});
  const wrongCode=await request('/auth/login/code',{cookie:pendingCookie,form:form({email:'docker-owner@example.test',otp:'000000'}),status:401});assert.match(await wrongCode.text(),/action="\/auth\/login\/code"/);
  await request('/auth/login/code',{form:form({email:'docker-owner@example.test',otp:recoveryCodes[0]}),status:400});
  const steppedLogin=await request('/auth/login/code',{cookie:pendingCookie,form:form({email:'docker-owner@example.test',otp:recoveryCodes[0]}),status:303}),steppedSession=steppedLogin.headers.get('set-cookie').split(', ').find(value=>value.startsWith('aeroplan_session=')).split(';')[0];
  await request('/api/data',{cookie:steppedSession});
  await request('/auth/login/code',{cookie:pendingCookie,form:form({email:'docker-owner@example.test',otp:recoveryCodes[1]}),status:400});
  await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'Changed-test-only!456',otp:token}),status:401});
  const mfaSigned=await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'Changed-test-only!456',otp:recoveryCodes[1]}),status:303}),mfaSession=mfaSigned.headers.get('set-cookie').split(';')[0];
  await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'Changed-test-only!456',otp:recoveryCodes[1]}),status:401});
  await request('/api/data',{cookie:mfaSession});
  await request('/auth/mfa/policy',{cookie:mfaSession,form:form({current:'Changed-test-only!456',otp:recoveryCodes[2],role_admin:'1',role_planner:'1'})});
  const enrollmentRequired=await (await request('/api/data',{cookie:people.planner,status:403})).json();assert.equal(enrollmentRequired.setupURL,'/auth/mfa');
  await request('/auth/mfa',{cookie:people.planner});
  await request('/auth/mfa/disable',{cookie:mfaSession,form:form({current:'Changed-test-only!456',otp:recoveryCodes[3]}),status:400});
  await request('/auth/mfa/policy',{cookie:mfaSession,form:form({current:'Changed-test-only!456',otp:recoveryCodes[3]})});
  await request('/api/data',{cookie:people.planner});
  await request('/auth/mfa/recovery',{cookie:mfaSession,form:form({current:'Changed-test-only!456',otp:recoveryCodes[4]}),headers:{origin:null},status:403});
  await request('/auth/mfa/recovery',{cookie:mfaSession,form:form({current:'wrong',otp:recoveryCodes[4]}),status:400});
  const renewedHTML=await (await request('/auth/mfa/recovery',{cookie:mfaSession,form:form({current:'Changed-test-only!456',otp:recoveryCodes[4]})})).text(),renewedCodes=renewedHTML.match(/\b[A-F0-9]{4}(?:-[A-F0-9]{4}){7}\b/g);assert.equal(renewedCodes.length,10);
  await request('/api/data',{cookie:mfaSession,status:401});
  await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'Changed-test-only!456',otp:recoveryCodes[5]}),status:401});
  const renewedLogin=await request('/auth/login',{form:form({email:'docker-owner@example.test',password:'Changed-test-only!456',otp:renewedCodes[0]}),status:303}),renewedSession=renewedLogin.headers.get('set-cookie').split(';')[0];
  await request('/auth/mfa/disable',{cookie:renewedSession,form:form({current:'Changed-test-only!456',otp:renewedCodes[1]}),status:303});
  await request('/api/data',{cookie:mfaSession,status:401});
  await login('docker-owner@example.test','Changed-test-only!456');
  console.log(`${checks} production HTTP checks passed (${containerMode?'Docker image':'Node process'}): local authentication, spoof/CSRF denial, SSR/assets, four roles, independent approval, file integrity, backup/drill, disabled membership, session revocation and restart persistence.`);
}finally{await stop();if(containerMode)docker('volume','rm',volume);await rm(directory,{recursive:true,force:true, maxRetries:5, retryDelay:100})}
