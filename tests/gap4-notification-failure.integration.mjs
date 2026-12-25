// gap4: Notification delivery failure, recording, retry and duplicate-prevention.
// Builds a submitted approval record with a real queued notification job, then drives
// the actual notification delivery state machine (claim -> settle transient/uncertain/
// sent -> dead -> manual retry) and verifies the approval decision stays intact.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,row,planeId}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};

await build({stdin:{contents:`export {evaluateNotifications,claimNotifications,settleNotification,retryNotification,notificationSummary} from './lib/notifications';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.sites-runtime/gap4-notifications.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]});
const napi=await import('../.sites-runtime/gap4-notifications.mjs');

const bindings=async(id)=>((await f.db.prepare("SELECT data FROM approval_bindings WHERE workspace_id=? AND entity='report_snapshot' AND target_id=? ORDER BY rowid DESC").bind(f.scope,id).all()).results||[]).map(r=>({...r,data:JSON.parse(r.data)}));
const incident=async(id)=>f.db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='alert_incident' AND code=?").bind(f.scope,'approval-step:report_snapshot:'+id).first();
const jobs=async(id)=>((await f.db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='notification_job' AND code LIKE ?").bind(f.scope,'approval-step-job:report_snapshot:'+id+':%').all()).results||[]).map(r=>({...r,data:JSON.parse(r.data)}));
const notifs=async(id)=>((await f.db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='user_notification' AND json_extract(data,'$.entity')=? AND json_extract(data,'$.targetId')=?").bind(f.scope,'report_snapshot',id).all()).results||[]).map(r=>({...r,data:JSON.parse(r.data)}));

try{
  await call('admin','settingsWrite',{kind:'approval',code:'report_snapshot',previousId:null,data:{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,mode:'three_person',approvers:['reviewer','approver'],procedureReference:'',changeReason:'SYNTHETIC notification failure coverage'}});
  async function submittedSnapshot(code){
    const saved=await call('planner','control',{action:'save',kind:'report_snapshot',data:{aircraftIds:[planeId],reportType:'due',snapshotPolicy:'require_current_source',title:'SYN '+code,reference:'SYN-'+code,from:'',to:''}});
    let r=await row(saved.id);
    await call('planner','control',{action:'submit',id:saved.id,etag:r.etag});
    return row(saved.id);
  }

  // Real approval submission queues one job, one open notification and an incident.
  const c1=await submittedSnapshot('NOTI-FAIL');
  eq(c1.state,'submitted','approval record is submitted');
  eq((await bindings(c1.id)).length,1,'submission freezes one approval binding');
  eq((await bindings(c1.id))[0].data.signoffs.map(s=>s.action).join(','),'submit','frozen binding records the submit signoff');
  eq((await incident(c1.id)).state,'open','approval step incident is open');
  let c1Jobs=await jobs(c1.id);
  eq(c1Jobs.length,1,'submission queues exactly one notification job');
  eq(c1Jobs[0].state,'queued','queued job starts in queued state');
  eq(c1Jobs[0].data.recipientId,'reviewer','job targets the next named approver');
  eq(c1Jobs[0].data.attempts,0,'new job has zero attempts');
  eq((await notifs(c1.id)).filter(n=>n.state==='open'&&n.data.userId==='reviewer').length,1,'pending approver has one open action notification');
  const job1Id=c1Jobs[0].id;

  // Transient SMTP failure: job re-queued, failure recorded, decision unchanged.
  const base=Date.now();
  const claimed=await napi.claimNotifications(f.db,base);
  const cl1=claimed.find(j=>j.id===job1Id);
  assert.ok(cl1,'job is claimed for sending');checks++;
  eq((await jobs(c1.id))[0].state,'sending','claimed job moves to sending');
  const settled=await napi.settleNotification(f.db,job1Id,cl1.attemptId,{status:'transient',note:'SYN SMTP temporary failure',smtpCode:451},base);
  eq(settled.state,'queued','transient failure re-queues the job');
  let job1=(await jobs(c1.id))[0];
  eq(job1.state,'queued','queued state persisted after transient failure');
  eq(job1.data.attempts,1,'first failure records attempts=1');
  eq(job1.data.smtpCode,451,'failure records the SMTP code');
  ok(String(job1.data.deliveryNote).includes('SYN SMTP temporary failure'),'failure note recorded on the job');
  ok(!job1.data.acceptedAt,'failed delivery has no acceptedAt timestamp');
  eq((await row(c1.id)).state,'submitted','failed delivery leaves the approval record submitted');
  eq((await bindings(c1.id))[0].data.signoffs.map(s=>s.action).join(','),'submit','failed delivery creates no approval decision');

  // Retry is not attempted before the scheduled backoff time.
  const early=await napi.claimNotifications(f.db,base+60000);
  ok(!early.some(j=>j.id===job1Id),'job is not claimed before its retry time');
  eq((await jobs(c1.id))[0].data.attempts,1,'attempts unchanged before the retry time');

  // Repeated transient failures reach the dead state after five attempts.
  let lastState='';
  for(let i=1;i<=4;i++){
    const now=base+i*3600000;
    const batch=await napi.claimNotifications(f.db,now);
    const item=batch.find(j=>j.id===job1Id);
    assert.ok(item,'job claimed for retry '+i);checks++;
    const res=await napi.settleNotification(f.db,job1Id,item.attemptId,{status:'transient',note:'SYN SMTP temporary failure '+i,smtpCode:451},now);
    lastState=res.state;
  }
  job1=(await jobs(c1.id))[0];
  eq(lastState,'dead','fifth transient failure marks the job dead');
  eq(job1.state,'dead','dead state is persisted');
  eq(job1.data.attempts,5,'attempts reach the limit of five');
  eq((await row(c1.id)).state,'submitted','dead delivery leaves the approval record submitted');
  eq((await bindings(c1.id))[0].data.signoffs.map(s=>s.action).join(','),'submit','dead delivery creates no approval decision');

  // Manual retry validates its reason and re-queues the dead job.
  await assert.rejects(()=>napi.retryNotification(f.db,job1Id,'system:services','short'),/سبب إعادة المحاولة/);checks++;
  const retried=await napi.retryNotification(f.db,job1Id,'system:services','Synthetic operator retry after checking SMTP server');
  eq(retried.ok,true,'manual retry accepted for dead job');
  job1=(await jobs(c1.id))[0];
  eq(job1.state,'queued','manual retry re-queues the dead job');
  eq(job1.data.attempts,0,'manual retry resets attempts');
  eq(job1.data.manualRetry.by,'system:services','manual retry records the actor');
  ok(job1.data.manualRetry.reason.includes('SMTP'),'manual retry records the reason');

  // Successful delivery after retry; approval decision and duplicate prevention remain intact.
  const batch2=await napi.claimNotifications(f.db,base+5*3600000);
  const cl2=batch2.find(j=>j.id===job1Id);
  assert.ok(cl2,'retried job is claimed');checks++;
  const sent=await napi.settleNotification(f.db,job1Id,cl2.attemptId,{status:'sent',note:'SYN SMTP accepted',smtpCode:250},base+5*3600000);
  eq(sent.state,'sent','settled send marks the job sent');
  job1=(await jobs(c1.id))[0];
  eq(job1.state,'sent','sent state persisted');
  ok(job1.data.acceptedAt,'sent job records acceptedAt');
  eq((await row(c1.id)).state,'submitted','delivery outcome does not change the approval record state');
  eq((await bindings(c1.id)).length,1,'delivery outcome creates no duplicate approval binding');
  eq((await bindings(c1.id))[0].data.signoffs.map(s=>s.action).join(','),'submit','delivery outcome creates no extra signoff or decision');
  eq((await jobs(c1.id)).length,1,'only one notification job exists for the approval step');
  eq((await notifs(c1.id)).filter(n=>n.state==='open'&&n.data.userId==='reviewer').length,1,'pending approver keeps one open action notification');
  eq((await incident(c1.id)).state,'open','incident stays open until a real approval decision');
  const ev=await napi.evaluateNotifications(f.db,null,base+6*3600000);
  ok(typeof ev.signals==='number','evaluateNotifications completes with the open approval incident');
  eq((await jobs(c1.id)).length,1,'evaluation does not duplicate the approval notification job');
  const again=await napi.claimNotifications(f.db,base+6*3600000);
  ok(!again.some(j=>j.id===job1Id),'sent job is not claimed again');
  console.log('notification transient failure, dead state, manual retry and sent delivery verified');

  // Interrupted send: stale sending row becomes uncertain; manual retry succeeds; no decision created.
  const c2=await submittedSnapshot('NOTI-UNCERTAIN');
  const job2Id=(await jobs(c2.id))[0].id;
  const now2=Date.now()+5000;
  const cl3=(await napi.claimNotifications(f.db,now2)).find(j=>j.id===job2Id);
  assert.ok(cl3,'second job is claimed');checks++;
  await f.db.prepare('UPDATE extension_items SET updated=? WHERE id=?').bind(new Date(now2-300000).toISOString(),job2Id).run();
  await napi.claimNotifications(f.db,now2);
  let job2=(await jobs(c2.id))[0];
  eq(job2.state,'uncertain','interrupted sending attempt is marked uncertain');
  ok(String(job2.data.deliveryNote).includes('انقطع التنفيذ'),'uncertain state records the delivery note');
  eq((await row(c2.id)).state,'submitted','uncertain delivery leaves the approval record submitted');
  eq((await bindings(c2.id))[0].data.signoffs.map(s=>s.action).join(','),'submit','uncertain delivery creates no approval decision');
  const retry2=await napi.retryNotification(f.db,job2Id,'system:services','Synthetic retry after uncertain SMTP timeout');
  eq(retry2.ok,true,'manual retry accepted for uncertain job');
  const cl4=(await napi.claimNotifications(f.db,now2+1000)).find(j=>j.id===job2Id);
  assert.ok(cl4,'uncertain-retried job is claimed');checks++;
  const sent2=await napi.settleNotification(f.db,job2Id,cl4.attemptId,{status:'sent',note:'SYN SMTP accepted after retry',smtpCode:250},now2+1000);
  eq(sent2.state,'sent','retried uncertain job is marked sent');
  eq((await row(c2.id)).state,'submitted','delivery success still creates no approval decision');
  eq((await bindings(c2.id)).length,1,'no duplicate binding for the second record');
  eq((await jobs(c2.id)).length,1,'no duplicate job for the second record');
  console.log('notification uncertain failure and retry verified');

  console.log(checks+' gap4 notification failure checks completed (transient, dead, uncertain, manual retry, sent delivery, persisted approval decision and duplicate prevention)');
}finally{
  await f.cleanup();
}
