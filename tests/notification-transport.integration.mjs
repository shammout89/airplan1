// Area C: real notification transport integration.
// Uses the real NativeServices delivery worker, the real /api/system-service
// route implementation, real SQLite/LocalDatabase state and a local TLS SMTP
// test server with a test-only CA. No external email is sent.
import assert from 'node:assert/strict';
import tls from 'node:tls';
import {mkdtemp,readFile,writeFile,rm,unlink} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {fixture} from './controlled-fixture.mjs';
import {NativeServices,smtpOutcome} from '../selfhost/services.mjs';

const {default:nodemailer}=await import('nodemailer');
const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};

const supportDir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-notification-smtp-'));
const routeFile=path.join(supportDir,'system-service-route.mjs');
const configFile=path.join(supportDir,'connections.json');
let smtp,manager;const sockets=new Set();let received=[];let rcptCount=0;
try{
  // Build the actual route with the same cloudflare:workers binding shim as the fixture.
  await build({stdin:{contents:"export {POST} from './app/api/system-service/route';",resolveDir:process.cwd(),loader:'ts'},outfile:routeFile,bundle:true,platform:'node',format:'esm',plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]});
  const SERVICE_TOKEN='SYNTHETIC-SYSTEM-SERVICE-TOKEN-'+'A'.repeat(40);
  globalThis.__env.SYSTEM_SERVICE_TOKEN=SERVICE_TOKEN;
  const service=await import(pathToFileURL(routeFile).href+'?t='+Date.now());
  const serviceLog=[];
  const serviceRequest=async body=>{
    const res=await service.POST(new Request('https://test.local/api/system-service',{method:'POST',headers:{origin:'https://test.local','content-type':'application/json',authorization:'Bearer '+SERVICE_TOKEN,'X-AeroPlan-Epoch':'initial'},body:JSON.stringify(body)}));
    const json=await res.json();
    serviceLog.push({action:body.action,status:res.status});
    if(!res.ok)throw new Error('system-service '+body.action+' failed '+res.status+': '+JSON.stringify(json));
    return json;
  };

  // Local TLS SMTP server. Mode controls RCPT TO acceptance.
  const mode={value:'success'};
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',path.join(supportDir,'key.pem'),'-out',path.join(supportDir,'cert.pem'),'-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'});
  const key=await readFile(path.join(supportDir,'key.pem')),cert=await readFile(path.join(supportDir,'cert.pem'));
  smtp=tls.createServer({key,cert},socket=>{
    sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});socket.setEncoding('utf8');socket.write('220 localhost test SMTP\r\n');
    let pending='',data=false,body='',envelope={};
    socket.on('data',chunk=>{
      pending+=chunk;
      while(pending.includes('\r\n')){
        const index=pending.indexOf('\r\n'),line=pending.slice(0,index);pending=pending.slice(index+2);
        if(data){if(line==='.'){received.push({envelope,body});body='';data=false;envelope={};socket.write('250 2.0.0 queued\r\n')}else body+=line+'\r\n';continue}
        if(/^EHLO/.test(line))socket.write('250-localhost\r\n250 SIZE 1048576\r\n');
        else if(/^HELO/.test(line))socket.write('250 OK\r\n');
        else if(/^MAIL FROM/i.test(line)){envelope={from:line};socket.write('250 OK\r\n')}
        else if(/^RCPT TO/i.test(line)){rcptCount++;envelope.to=line;if(mode.value==='temp')socket.write('451 4.3.0 temporary local failure\r\n');else if(mode.value==='perm')socket.write('550 5.1.1 permanent local mailbox failure\r\n');else socket.write('250 OK\r\n')}
        else if(line==='DATA'){data=true;socket.write('354 End with dot\r\n')}
        else if(line==='RSET')socket.write('250 OK\r\n');
        else if(line==='QUIT')socket.end('221 Bye\r\n');
        else socket.write('250 OK\r\n');
      }
    });
  });
  await new Promise(r=>smtp.listen(0,'127.0.0.1',r));
  await writeFile(configFile,JSON.stringify({smtp:{host:'127.0.0.1',port:smtp.address().port,secure:true,requireTLS:true,from:'sender@example.test'}}));

  let transportOptionsSeen=0;
  manager=new NativeServices({db:f.db,bucket:f.bucket},{request:serviceRequest,configFile,clock:()=>Date.now(),transportFactory:options=>{
    transportOptionsSeen++;
    eq(options.tls.rejectUnauthorized,true,'transport keeps TLS certificate validation enabled');
    eq(options.requireTLS,true,'transport requires TLS');
    eq(options.ignoreTLS,false,'transport does not ignore TLS');
    return nodemailer.createTransport({...options,tls:{...options.tls,ca:cert}});
  }});
  const status=await manager.reload();
  eq(status.configured.smtp,true,'SMTP configuration loaded');
  eq(transportOptionsSeen,1,'test transport factory invoked by real reload');

  // Named approval policy so approval business notifications create real jobs.
  await call('admin','settingsWrite',{kind:'approval',code:'report_snapshot',previousId:null,data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,mode:'three_person',approvers:['reviewer','approver'],procedureReference:'',changeReason:'Synthetic notification transport integration'}});
  const auditCount=async()=>Number((await f.db.prepare('SELECT COUNT(*) n FROM audit WHERE owner=?').bind(f.scope).first()).n);
  const bindingCount=async(id)=>Number((await f.db.prepare("SELECT COUNT(*) n FROM approval_bindings WHERE workspace_id=? AND entity='report_snapshot' AND target_id=?").bind(f.scope,id).first()).n);
  const jobFor=async(id)=>{const r=await f.db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND json_extract(data,'$.entity')='report_snapshot' AND json_extract(data,'$.targetId')=? ORDER BY rowid DESC LIMIT 1").bind(f.scope,id).first();return r?{...r,data:JSON.parse(r.data)}:null};
  const jobCount=async(id)=>Number((await f.db.prepare("SELECT COUNT(*) n FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND json_extract(data,'$.entity')='report_snapshot' AND json_extract(data,'$.targetId')=?").bind(f.scope,id).first()).n);
  const incidentRow=async(id)=>{const r=await f.db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?").bind(f.scope,'approval-step:report_snapshot:'+id).first();return r?{...r,data:JSON.parse(r.data)}:null};
  const makeSnapshot=async code=>{
    const saved=await call('planner','control',{action:'save',kind:'report_snapshot',data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',title:'SYN '+code,reference:'SYN-REPORT-'+code,from:'',to:''}});
    let r=await row(saved.id);
    await call('planner','control',{action:'submit',id:saved.id,etag:r.etag});
    r=await row(saved.id);
    eq(r.state,'submitted',code+' snapshot submitted');
    const job=await jobFor(saved.id);
    ok(job,'approval notification job created');
    return {id:saved.id,initialJob:job};
  };
  const signoffs=async id=>{const r=await f.db.prepare("SELECT data FROM approval_bindings WHERE workspace_id=? AND entity='report_snapshot' AND target_id=? ORDER BY rowid DESC LIMIT 1").bind(f.scope,id).first();return JSON.parse(r.data)};
  const messageForApproval=(id)=>received.filter(m=>m.body.includes('approval-step-job:report_snapshot:'+id+':'));
  ok(smtpOutcome({responseCode:451}).status==='transient','451 maps to transient by the real helper');
  ok(smtpOutcome({responseCode:550}).status==='dead','550 maps to dead by the real helper');

  // ============ 1. Successful transport ============
  const c1=await makeSnapshot('TRANS-SUCCESS');
  eq(c1.initialJob.state,'queued','success case job starts queued');
  eq(c1.initialJob.data.attempts,0,'success case job starts with zero attempts');
  eq(c1.initialJob.data.recipientId,'reviewer','success case job targets named reviewer');
  eq(c1.initialJob.data.to,'reviewer@example.test','success case job has the active member email');
  const c1AuditBefore=await auditCount();
  await manager.execute('deliver',{actor:'system:services'});
  let job=await jobFor(c1.id);
  eq(job.state,'sent','SMTP 250 settles the real notification job sent');
  eq(job.data.attempts,1,'success case records one attempt');
  eq(job.data.smtpCode,null,'success case has no SMTP error code');
  eq(Boolean(job.data.acceptedAt),true,'success case records acceptance time');
  eq(messageForApproval(c1.id).length,1,'local TLS SMTP server received exactly one approval message');
  const msg=messageForApproval(c1.id)[0];
  const [rawHeaders,rawBody]=msg.body.split('\r\n\r\n');
  const headers=(rawHeaders||'').replace(/\r?\n[ \t]+/g,' ');
  const decodedHeaders=headers.replace(/=\?UTF-8\?B\?([^?]+)\?=/gi,(_,b)=>Buffer.from(b,'base64').toString('utf8'));
  const text=Buffer.from((rawBody||'').replace(/\s+/g,''),'base64').toString('utf8');
  assert.match(headers,/Message-ID: <approval-step-job:report_snapshot:/i);checks++;
  assert.match(headers,/To: reviewer@example\.test/i);checks++;
  assert.match(headers,/From: sender@example\.test/i);checks++;
  assert.match(decodedHeaders,/Subject:.*AeroPlan:/i);checks++;
  assert.ok(text.includes(c1.id),'delivered message body contains the approval record reference');checks++;
  assert.ok(msg.envelope.from.includes('sender@example.test'),'SMTP envelope uses configured sender');checks++;
  eq(await jobCount(c1.id),1,'successful delivery creates no duplicate notification job');
  eq((await row(c1.id)).state,'submitted','delivery success does not alter approval state');
  eq((await signoffs(c1.id)).signoffs.map(s=>s.action).join(','),'submit','delivery success adds no approval decision');
  eq(await bindingCount(c1.id),1,'delivery success creates no duplicate approval binding');
  eq((await incidentRow(c1.id)).state,'open','delivery success keeps the approval incident open');
  ok((await auditCount())>=c1AuditBefore,'delivery path did not remove audit state');
  // Repeating deliver must not resend a settled job.
  await manager.execute('deliver',{actor:'system:services'});
  eq(messageForApproval(c1.id).length,1,'repeat deliver does not resend a sent job');
  eq((await jobFor(c1.id)).data.attempts,1,'repeat deliver does not increment attempts for a sent job');
  eq(serviceLog.filter(x=>x.action==='settle'&&x.status===200).length,1,'the real settle endpoint was called once for the success job');
  console.log('notification transport success path verified');

  // ============ 2. Temporary failure, backoff, retry, then success ============
  const c2=await makeSnapshot('TRANS-TEMP');
  mode.value='temp';
  const c2MessagesBefore=messageForApproval(c2.id).length;
  const rcptBeforeTemp=rcptCount;
  await manager.execute('deliver',{actor:'system:services'});
  job=await jobFor(c2.id);
  eq(job.state,'queued','SMTP 451 keeps the job queued for retry');
  eq(job.data.attempts,1,'temporary failure records attempt 1');
  eq(job.data.smtpCode,451,'temporary failure records SMTP code 451');
  eq(Boolean(job.data.deliveryNote),true,'temporary failure records a delivery note');
  eq(job.data.acceptedAt,undefined,'temporary failure does not record acceptance');
  ok(Date.parse(job.data.nextAttemptAt)>Date.now(),'temporary failure schedules a future nextAttemptAt');
  ok(rcptCount>rcptBeforeTemp,'temporary failure reached the local SMTP server');
  eq(messageForApproval(c2.id).length,c2MessagesBefore,'temporary failure delivers no message');
  eq((await row(c2.id)).state,'submitted','temporary failure does not alter approval state');
  eq((await signoffs(c2.id)).signoffs.map(s=>s.action).join(','),'submit','temporary failure adds no approval decision');
  eq(await jobCount(c2.id),1,'temporary failure creates no duplicate job');
  // Immediate deliver before backoff expiry must not claim the job.
  const rcptBeforeEarly=rcptCount;
  const early=await manager.execute('deliver',{actor:'system:services'});
  eq(early.claimed,0,'deliver before nextAttemptAt claims no job');
  eq(rcptCount,rcptBeforeEarly,'deliver before nextAttemptAt makes no SMTP attempt');
  eq((await jobFor(c2.id)).data.attempts,1,'deliver before nextAttemptAt does not increment attempts');
  // Advance the persisted nextAttemptAt to simulate backoff expiry.
  await f.db.prepare("UPDATE extension_items SET data=json_set(data,'$.nextAttemptAt',?) WHERE id=?").bind(new Date(Date.now()-60000).toISOString(),(await jobFor(c2.id)).id).run();
  mode.value='success';
  const retried=await manager.execute('deliver',{actor:'system:services'});
  eq(retried.claimed,1,'expired backoff claims the queued job once');
  job=await jobFor(c2.id);
  eq(job.state,'sent','retry after backoff delivers successfully');
  eq(job.data.attempts,2,'retry after backoff records attempt 2');
  eq(job.data.smtpCode,null,'successful retry clears the prior SMTP error code');
  eq(messageForApproval(c2.id).length,1,'retry after transient failure delivers exactly one message');
  eq(await jobCount(c2.id),1,'transient retry never creates a duplicate job');
  eq((await row(c2.id)).state,'submitted','successful retry leaves approval state submitted');
  eq((await signoffs(c2.id)).signoffs.map(s=>s.action).join(','),'submit','successful retry adds no approval decision');
  console.log('notification transport temporary failure/backoff/retry verified');

  // ============ 3. Permanent failure, manual retry, then success ============
  const c3=await makeSnapshot('TRANS-PERM');
  mode.value='perm';
  const c3MessagesBefore=messageForApproval(c3.id).length;
  await manager.execute('deliver',{actor:'system:services'});
  job=await jobFor(c3.id);
  eq(job.state,'dead','SMTP 550 settles the job dead');
  eq(job.data.attempts,1,'permanent failure records attempt 1');
  eq(job.data.smtpCode,550,'permanent failure records SMTP code 550');
  eq(Boolean(job.data.deliveryNote),true,'permanent failure records a delivery note');
  eq(job.data.acceptedAt,undefined,'permanent failure does not record acceptance');
  eq(messageForApproval(c3.id).length,c3MessagesBefore,'permanent failure delivers no message');
  eq((await row(c3.id)).state,'submitted','permanent failure does not alter approval state');
  eq((await signoffs(c3.id)).signoffs.map(s=>s.action).join(','),'submit','permanent failure adds no approval decision');
  eq(await jobCount(c3.id),1,'permanent failure creates no duplicate job');
  eq((await incidentRow(c3.id)).state,'open','permanent delivery failure does not resolve the approval incident');
  // Immediate deliver must not claim a dead job.
  const rcptBeforeDead=rcptCount;
  const afterDead=await manager.execute('deliver',{actor:'system:services'});
  eq(afterDead.claimed,0,'deliver does not automatically claim a dead job');
  eq(rcptCount,rcptBeforeDead,'deliver after permanent failure makes no new SMTP attempt');
  eq((await jobFor(c3.id)).state,'dead','dead job remains dead without manual retry');
  // Manual retry through the real route (NativeServices.execute -> /api/system-service retry).
  await manager.execute('retry',{id:job.id,actor:'system:services',reason:'Synthetic SMTP mailbox restored after permanent failure verification'});
  job=await jobFor(c3.id);
  eq(job.state,'queued','manual retry requeues the dead job');
  eq(job.data.attempts,0,'manual retry resets attempts');
  eq(job.data.manualRetry.by,'system:services','manual retry records actor');
  ok(job.data.manualRetry.reason.includes('Synthetic SMTP mailbox restored'),'manual retry records reason');
  eq(messageForApproval(c3.id).length,c3MessagesBefore,'manual retry alone does not send email');
  mode.value='success';
  const afterManual=await manager.execute('deliver',{actor:'system:services'});
  eq(afterManual.claimed,1,'manual retry is claimed by the next deliver');
  job=await jobFor(c3.id);
  eq(job.state,'sent','manual retry delivers successfully');
  eq(job.data.attempts,1,'manual retry delivery records one new attempt');
  eq(messageForApproval(c3.id).length,1,'manual retry delivers exactly one message');
  eq(await jobCount(c3.id),1,'manual retry never creates a duplicate job');
  eq((await row(c3.id)).state,'submitted','manual retry delivery leaves approval state submitted');
  eq((await signoffs(c3.id)).signoffs.map(s=>s.action).join(','),'submit','manual retry delivery adds no approval decision');
  eq((await incidentRow(c3.id)).state,'open','delivery success still leaves approval incident open until decision');
  console.log('notification transport permanent failure/manual retry verified');

  // ============ 4. Approval decision flow remains independent and duplicate-free ============
  // Complete the first approval after delivery to confirm delivery did not create duplicate signoffs.
  let c1row=await row(c1.id);
  await call('reviewer','control',{action:'review',id:c1.id,etag:c1row.etag});
  c1row=await row(c1.id);
  await call('approver','control',{action:'approve',id:c1.id,etag:c1row.etag});
  c1row=await row(c1.id);
  eq(c1row.state,'approved','approval decision flow completes independently of delivery state');
  eq((await signoffs(c1.id)).signoffs.map(s=>s.action).join(','),'submit,review,approve','approval decision flow has exactly one signoff per step after transport retries/success');
  eq((await incidentRow(c1.id)).state,'resolved','final approval resolves incident independently of delivery');
  eq(await jobCount(c1.id),2,'review creates only the next-step job; no duplicate delivery job for the sent step');
  ok(serviceLog.some(x=>x.action==='retry'&&x.status===200),'real system-service retry endpoint was exercised');
  ok(serviceLog.some(x=>x.action==='settle'&&x.status===200),'real system-service settle endpoint was exercised');
  ok(serviceLog.some(x=>x.action==='state'&&x.status===200),'NativeServices state call reached the real system-service route');
  ok(serviceLog.some(x=>x.action==='claim'&&x.status===200),'real system-service claim endpoint was exercised');
  ok(serviceLog.every(x=>x.status===200),'all NativeServices calls to the real system-service route succeeded');

  console.log(checks+' notification transport integration checks completed (real NativeServices worker, real system-service route, local TLS SMTP: success, 451 transient + backoff + retry, 550 permanent + manual retry, no duplicate jobs/decisions, approval independence)');
}finally{
  await manager?.stop().catch(()=>{});
  for(const s of sockets)s.destroy();
  if(smtp)await new Promise(r=>smtp.close(r));
  await f.cleanup().catch(()=>{});
  await rm(supportDir,{recursive:true,force:true,maxRetries:5,retryDelay:100}).catch(()=>{});
}
