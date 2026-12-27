import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {ApiRateLimiter,isRateLimitedPath,rateLimitSettings,requestIdentity} from '../lib/api-rate-limit.mjs';
import {LocalDatabase} from './storage.mjs';
import {LocalAuth} from './auth.mjs';
import {migrate} from './migrate.mjs';

// Unit level: the limiter is pure and deterministic, so the budget, the window
// reset and the input hardening are checked without any server.
let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const ok=value=>{assert.ok(value);checks++};

const limiter=new ApiRateLimiter({limit:2,windowMs:60_000});
const first=limiter.check('ip:1.2.3.4',1000),second=limiter.check('ip:1.2.3.4',1001),third=limiter.check('ip:1.2.3.4',1002);
eq(first.allowed,true);
eq(first.remaining,1);
eq(second.allowed,true);
eq(second.remaining,0);
eq(third.allowed,false);
eq(third.retryAfter,60);
eq(limiter.check('ip:5.6.7.8',1003).allowed,true);
eq(limiter.check('ip:1.2.3.4',61_000).allowed,true);

const disabled=new ApiRateLimiter({limit:0,windowMs:1000});
eq(disabled.check('ip:1',1).allowed,true);
eq(disabled.check('ip:1',2).allowed,true);

const bounded=new ApiRateLimiter({limit:10,windowMs:1000,maxKeys:2});
bounded.check('a',0);bounded.check('b',0);bounded.check('c',0);
eq(bounded.size()<=2,true);

eq(rateLimitSettings({}).limit,1200);
eq(rateLimitSettings({AEROPLAN_API_RATE_LIMIT:'50',AEROPLAN_API_RATE_WINDOW_MS:'5000'}).limit,50);
eq(rateLimitSettings({AEROPLAN_API_RATE_LIMIT:'50',AEROPLAN_API_RATE_WINDOW_MS:'5000'}).windowMs,5000);
eq(rateLimitSettings({AEROPLAN_API_RATE_LIMIT:'-1'}).limit,1200);
eq(rateLimitSettings({AEROPLAN_API_RATE_WINDOW_MS:'10'}).windowMs,60_000);

eq(requestIdentity({headers:{'cf-connecting-ip':'9.9.9.9','oai-authenticated-user-id':'u1'}}),'ip:9.9.9.9');
eq(requestIdentity({headers:{'x-forwarded-for':'8.8.8.8, 10.0.0.1'}}),'ip:8.8.8.8');
eq(requestIdentity({headers:{'oai-authenticated-user-id':'u1'}}),'user:u1');
eq(requestIdentity({headers:{}}, '127.0.0.1'),'ip:127.0.0.1');
eq(isRateLimitedPath('/api/data'),true);
eq(isRateLimitedPath('/api/system-service'),false);
eq(isRateLimitedPath('/healthz'),false);
eq(isRateLimitedPath('/auth/login'),false);

// Gateway level: a real production process with a tiny budget must answer 429 with
// Retry-After once exhausted, while non-API routes stay unaffected.
const directory=await mkdtemp(path.join(os.tmpdir(),'aeroplan-rate-limit-'));
const origin='http://localhost:8080';
let child,base,output='';
const request=(url,headers={})=>new Promise((resolve,reject)=>{
  const req=http.request(base+url,{method:'GET',headers:{host:'localhost:8080',...headers},timeout:15000},res=>{
    const parts=[];res.on('data',part=>parts.push(part));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(parts).toString('utf8')}));
  });
  req.on('error',reject);req.on('timeout',()=>req.destroy(Error('rate limit test timeout')));req.end();
});
try{
  // The gateway refuses API calls for an installation without an owner, so the
  // owner is created first; that keeps the 401-vs-429 ordering observable.
  const seeded=new LocalDatabase(path.join(directory,'aeroplan.sqlite'));
  await migrate(seeded);
  await new LocalAuth(seeded).initializeOwner('rate-owner@example.test','Rate Test Owner','Rate-test-only!123');
  seeded.close();
  child=spawn(process.execPath,['selfhost/server.mjs'],{env:{...process.env,AEROPLAN_DATA_DIR:directory,PORT:'0',HOST:'127.0.0.1',PUBLIC_URL:origin,AEROPLAN_API_RATE_LIMIT:'3',AEROPLAN_API_RATE_WINDOW_MS:'60000'},stdio:['ignore','pipe','pipe']});
  child.stderr.on('data',chunk=>{output+=chunk});
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Production server startup timed out: '+output)),20000);
    const failed=code=>{clearTimeout(timeout);reject(Error('Production server exited '+code+': '+output))};
    child.once('exit',failed);
    child.stdout.on('data',chunk=>{output+=chunk;const port=output.match(/listening on port (\d+)/)?.[1];if(port){base='http://127.0.0.1:'+port;clearTimeout(timeout);child.off('exit',failed);resolve()}});
  });
  const allowed=[];
  for(let index=0;index<3;index++)allowed.push(await request('/api/data'));
  for(const response of allowed){
    eq(response.status,401);
    eq(response.headers['x-ratelimit-limit'],'3');
  }
  eq(allowed[0].headers['x-ratelimit-remaining'],'2');
  eq(allowed[2].headers['x-ratelimit-remaining'],'0');
  const blocked=await request('/api/data');
  eq(blocked.status,429);
  ok(Number(blocked.headers['retry-after'])>0);
  eq(blocked.headers['x-ratelimit-remaining'],'0');
  ok(blocked.body.includes('تجاوزت الحد المسموح'));
  const health=await request('/healthz');
  eq(health.status,200);
  eq(health.headers['x-ratelimit-limit'],undefined);
  console.log(`PASS: ${checks} rate-limit checks (unit budget/window/identity plus a production gateway rejecting the 4th API request with 429 and Retry-After while /healthz stays open).`);
}finally{
  if(child&&child.exitCode===null){const exit=once(child,'exit');child.kill('SIGTERM');await exit;if(process.platform!=='win32')assert.equal(child.exitCode,0,output)}
  await rm(directory,{recursive:true,force:true, maxRetries:5, retryDelay:100});
}
