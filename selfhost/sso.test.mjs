// Enterprise SSO: OpenID Connect authorization-code flow against a real HTTP
// identity provider stub with a real RSA signature. No network access is used.
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import http from 'node:http';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase} from './storage.mjs';
import {LocalAuth} from './auth.mjs';
import {migrate,bootstrapWorkspace} from './migrate.mjs';
import {AuditIntegrity} from './audit-integrity.mjs';
import {SSOStore} from './sso.mjs';
import {totp} from './mfa.mjs';

let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const ok=value=>{assert(value);checks++};
const rejects=async(fn,match)=>{await assert.rejects(fn,match);checks++};
const password=()=>'Synthetic-SSO-Password-1!';

const root=await mkdtemp(path.join(os.tmpdir(),'aeroplan-sso-'));
const dataDir=path.join(root,'data');
const db=new LocalDatabase(path.join(dataDir,'aeroplan.sqlite'));
let idpServer;
try{
 await migrate(db);
 const auth=new LocalAuth(db);
 const ownerPassword=password();
 const owner=await auth.initializeOwner('owner@example.test','SYN OWNER',ownerPassword);
 await bootstrapWorkspace(db,owner);new AuditIntegrity(db,{initialize:true});

 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const jwk={...publicKey.export({format:'jwk'}),kid:'syn-key-1',use:'sig',alg:'RS256'};
 const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
 const idToken=claims=>{const header=b64({alg:'RS256',kid:'syn-key-1',typ:'JWT'}),payload=b64(claims);return header+'.'+payload+'.'+sign('RSA-SHA256',Buffer.from(header+'.'+payload),privateKey).toString('base64url')};

 let issuer='',issued=null,nextClaims=null,lastTokenRequest=null,failToken=false;
 idpServer=http.createServer(async(req,res)=>{
  const url=new URL(req.url,issuer);
  const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))};
  if(url.pathname==='/.well-known/openid-configuration')return send(200,{issuer,authorization_endpoint:issuer+'/authorize',token_endpoint:issuer+'/token',jwks_uri:issuer+'/jwks',id_token_signing_alg_values_supported:['RS256']});
  if(url.pathname==='/jwks')return send(200,{keys:[jwk]});
  if(url.pathname==='/token'&&req.method==='POST'){
   let text='';for await(const chunk of req)text+=chunk;
   lastTokenRequest=Object.fromEntries(new URLSearchParams(text));
   if(failToken)return send(400,{error:'invalid_grant'});
   const claims={iss:issuer,aud:'aeroplan-client',exp:Math.floor(Date.now()/1000)+300,iat:Math.floor(Date.now()/1000),nonce:issued?.nonce,sub:'idp-user-1',email:'pilot@example.test',email_verified:true,name:'SYN PILOT',groups:['mro-planners'],...(nextClaims||{})};
   return send(200,{id_token:idToken(claims),token_type:'Bearer',expires_in:300});
  }
  send(404,{error:'not_found'});
 });
 await new Promise(resolve=>idpServer.listen(0,'127.0.0.1',resolve));
 issuer='http://127.0.0.1:'+idpServer.address().port;
 const sso=new SSOStore(db,{dataDir});
 await sso.init();
 sso.publicOrigin='https://aeroplan.example.test';

 // Nothing is accepted before an owner configures a connection.
 eq(await sso.config(),{configured:false,enabled:false,issuer:'',clientId:'',domains:[],defaultRole:'viewer',roleMap:{},hasSecret:false,updated:null,updatedBy:null});
 await rejects(()=>sso.begin(),/لم يُعد/);
 await rejects(()=>sso.configure(owner,{enabled:true,issuer:'http://idp.public.example',clientId:'aeroplan-client',clientSecret:'x'.repeat(24)}),/HTTPS/);
 await rejects(()=>sso.configure(owner,{enabled:true,issuer,clientId:'aeroplan-client'}),/سر العميل/);
 await rejects(()=>sso.configure(owner,{enabled:true,issuer,clientId:'aeroplan-client',clientSecret:'s',defaultRole:'owner'}),/الدور الافتراضي/);
 await rejects(()=>sso.configure(owner,{enabled:true,issuer,clientId:'aeroplan-client',clientSecret:'s',domains:['not-a-domain']}),/نطاق بريد/);
 await rejects(()=>sso.configure(owner,{enabled:true,issuer,clientId:'aeroplan-client',clientSecret:'s',roleMap:'{"ops":"superuser"}'}),/خريطة الأدوار/);

 const config=await sso.configure(owner,{enabled:true,issuer,clientId:'aeroplan-client',clientSecret:'syn-client-secret-value',defaultRole:'viewer',domains:'example.test, ops.example.test',roleMap:'{"mro-planners":"planner","mro-approvers":"approver"}'});
 eq(config.enabled,true);eq(config.issuer,issuer);eq(config.hasSecret,true);
 eq(config.domains,['example.test','ops.example.test']);
 eq(config.roleMap,{'mro-planners':'planner','mro-approvers':'approver'});
 eq(Object.hasOwn(config,'secret'),false);
 ok(!JSON.stringify(config).includes('syn-client-secret-value'));
 const stored=db.sqlite.prepare('SELECT secret FROM _local_sso WHERE id=1').get().secret;
 ok(stored.startsWith('v1:')&&!stored.includes('syn-client-secret-value'));
 if(process.platform!=='win32'){const keyMode=(await stat(path.join(dataDir,'sso.key'))).mode&0o777;eq(keyMode,0o600);}

 // The authorization request is PKCE-protected and the state is stored hashed.
 const begun=await sso.begin('/plan');
 const authorize=new URL(begun.url);
 eq(authorize.searchParams.get('code_challenge_method'),'S256');
 eq(authorize.searchParams.get('response_type'),'code');
 eq(authorize.searchParams.get('redirect_uri'),'https://aeroplan.example.test/auth/sso/callback');
 eq(authorize.searchParams.get('client_id'),'aeroplan-client');
 eq(authorize.searchParams.get('scope'),'openid email profile');
 ok(authorize.searchParams.get('state')===begun.state);
 const stateRow=db.sqlite.prepare('SELECT * FROM _local_sso_state').get();
 eq(stateRow.state_hash.length,64);
 ok(stateRow.state_hash!==begun.state);
 issued={nonce:authorize.searchParams.get('nonce')};
 ok(issued.nonce&&issued.nonce.length>=40);

 // A mismatched state is refused without consuming the real one.
 await rejects(()=>sso.complete({code:'good-code',state:begun.state,expectedState:'x'.repeat(43)}),/لا تطابق الطلب/);
 await rejects(()=>sso.complete({code:'good-code',state:'unknown-state-value-that-is-long',expectedState:'unknown-state-value-that-is-long'}),/انتهت جلسة/);

 const identity=await sso.complete({code:'good-code',state:begun.state,expectedState:begun.state});
 eq(identity.email,'pilot@example.test');
 eq(identity.subject,'idp-user-1');
 eq(identity.name,'SYN PILOT');
 eq(identity.role,'planner');
 eq(identity.returnTo,'/plan');
 // The token request carried the decrypted client secret, the code and a PKCE verifier.
 eq(lastTokenRequest.grant_type,'authorization_code');
 eq(lastTokenRequest.client_secret,'syn-client-secret-value');
 eq(lastTokenRequest.code,'good-code');
 ok(lastTokenRequest.code_verifier.length>=43);
 eq(db.sqlite.prepare('SELECT count(*) n FROM _local_sso_state').get().n,0);
 // Replaying the same state is refused.
 await rejects(()=>sso.complete({code:'good-code',state:begun.state,expectedState:begun.state}),/انتهت جلسة/);

 // Fresh flow helper for negative cases.
 async function attempt(mutate={}){
  const start=await sso.begin('/');
  const url=new URL(start.url);
  issued={nonce:url.searchParams.get('nonce')};
  nextClaims=mutate;
  return {start,run:()=>sso.complete({code:'good-code',state:start.state,expectedState:start.state})};
 }
 let a=await attempt({nonce:'not-the-nonce'});
 await rejects(a.run,/nonce/);
 a=await attempt({aud:'another-client'});
 await rejects(a.run,/جمهور/);
 a=await attempt({iss:'https://other-issuer.example'});
 await rejects(a.run,/مُصدر/);
 a=await attempt({exp:Math.floor(Date.now()/1000)-3600});
 await rejects(a.run,/انتهت صلاحية/);
 a=await attempt({email_verified:false});
 await rejects(a.run,/غير موثق/);
 a=await attempt({email:'pilot@unlisted.example'});
 await rejects(a.run,/نطاق بريدك غير مسموح/);
 a=await attempt({email:'not-an-email'});
 await rejects(a.run,/بريدًا إلكترونيًا/);
 a=await attempt({groups:[]});
 const plain=await a.run();
 eq(plain.role,'viewer');

 // A tampered payload no longer matches the signature.
 const start=await sso.begin('/');
 const url=new URL(start.url);
 issued={nonce:url.searchParams.get('nonce')};
 nextClaims=null;
 failToken=true;
 await rejects(()=>sso.complete({code:'good-code',state:start.state,expectedState:start.state}),/رفض مزود الهوية/);
 failToken=false;
 const tampered=await sso.begin('/');
 const good='good-code';
 const original=sso.verifyIdToken.bind(sso);
 let tokenSeen='';
 sso.verifyIdToken=async(value,nonce)=>{tokenSeen=value;return original(value,nonce)};
 issued={nonce:new URL(tampered.url).searchParams.get('nonce')};
 await sso.complete({code:good,state:tampered.state,expectedState:tampered.state});
 sso.verifyIdToken=original;
 const [head,body,signature]=tokenSeen.split('.');
 const claimSet=JSON.parse(Buffer.from(body,'base64url').toString());
 claimSet.email='attacker@example.test';
 await rejects(()=>sso.verifyIdToken(head+'.'+b64(claimSet)+'.'+signature,'nonce-value'),/توقيع/);

 // Expired state rows are refused.
 const stale=await sso.begin('/');
 db.sqlite.prepare('UPDATE _local_sso_state SET expires=1 WHERE state_hash=?').run(createHash('sha256').update(stale.state).digest('hex'));
 await rejects(()=>sso.complete({code:'good-code',state:stale.state,expectedState:stale.state}),/انتهت جلسة/);

 // JIT provisioning happens once; the identity is linked by verified email only.
 const account=await auth.externalFind('pilot@example.test');
 eq(account,null);
 const created=await auth.externalProvision({email:'pilot@example.test',name:'SYN PILOT',role:'planner',source:'sso'});
 eq((await auth.membership(created.id)).role,'planner');
 eq(db.sqlite.prepare('SELECT password FROM _local_users WHERE id=?').get(created.id).password,null);
 await rejects(async()=>auth.externalProvision({email:'PILOT@example.test',name:'Duplicate',role:'viewer',source:'sso'}),/موجود مسبقًا/);
 const signed=await auth.issueSession(created.id);
 ok(await auth.session('aeroplan_session='+signed.token));
 eq(signed.needsMFASetup,false);
 eq(db.sqlite.prepare("SELECT count(*) n FROM _local_auth_audit WHERE action='sso-provision'").get().n,1);
 eq(db.sqlite.prepare("SELECT count(*) n FROM _local_auth_audit WHERE action='sso-login'").get().n,1);

 // Disabled or unprovisioned memberships never produce a session.
 await auth.externalSetState(created.id,false);
 eq(await auth.session('aeroplan_session='+signed.token),null);
 await rejects(async()=>auth.issueSession(created.id),/غير مفعّل/);
 await auth.externalSetState(created.id,true);
 ok(await auth.session('aeroplan_session='+(await auth.issueSession(created.id)).token));

 // The owner identity and role are protected from external provisioning.
 await rejects(async()=>auth.externalSetRole(owner.id,'viewer'),/المالك/);
 await rejects(async()=>auth.externalSetState(owner.id,false),/المالك/);
 await rejects(async()=>auth.externalSetRole(created.id,'superuser'),/دور غير صالح/);

 // A locally enrolled second factor is never bypassed by single sign-on.
 const setup=await auth.beginMFA(owner,ownerPassword);
 await auth.enableMFA(owner,totp(setup.secret));
 await rejects(async()=>auth.issueSession(owner.id),/مصادقة إضافية محلية/);

 eq(db.auditIntegrity.verify().valid,true);
 console.log(`${checks} SSO checks passed: configuration sealing, PKCE+hashed state, signed ID token verification, issuer/audience/nonce/expiry/domain refusal, single-use state, JIT linking by verified email, session gates and owner protection.`);
}finally{
 if(idpServer)await new Promise(resolve=>idpServer.close(resolve));
 db.close();
 await rm(root,{recursive:true,force:true, maxRetries:5, retryDelay:100});
}
