// gap3: Release Acceptance specialized engine - full lifecycle coverage.
// Real acceptance workflow: result -> independent review -> rejection path ->
// re-result -> acceptance -> all-cases approval -> owner signoff, with persisted
// acceptance_checks rows and audit rows, plus failure/denial paths.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,evidence}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};
const acceptanceRows=async(caseId,event)=>{const rows=(await f.db.prepare('SELECT * FROM acceptance_checks WHERE workspace_id=?').bind(f.scope).all()).results;return rows.map(r=>({...r,data:JSON.parse(r.data)})).filter(r=>r.case_id===caseId&&r.data.event===event)};
const auditCount=async(fragment)=>{const r=await f.db.prepare('SELECT COUNT(*) n FROM audit WHERE owner=? AND action LIKE ?').bind(f.scope,'%'+fragment+'%').first();return Number(r.n)};

try{
  // Workspace owner member to exercise the owner-only signoff step.
  const nowIso=new Date().toISOString();
  await f.db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('owner-member',f.scope,'owner@example.test','owner','admin','active',nowIso,nowIso).run();

  const st=await call('admin','acceptance',null,200);
  ok(typeof st.release==='string'&&st.release.length>0,'acceptance state exposes the release');
  ok(Array.isArray(st.cases)&&st.cases.length>5,'acceptance state exposes the case catalogue');
  eq(st.releaseStatus,'not_accepted','fresh acceptance state is not accepted');
  const caseId=st.cases[0].id;

  // Permission and validation failure paths.
  await call('viewer','acceptance',{release:st.release,definitions:st.definitions,action:'result',caseId,result:'passed',evidenceType:'synthetic',observed:'Synthetic observation text long enough',reference:'SYN-ACC-DENIED'},403);
  await call('admin','acceptance',{release:st.release,definitions:st.definitions,action:'result',caseId,result:'invalid_value',evidenceType:'synthetic',observed:'Synthetic observation text long enough',reference:'SYN-ACC-INVALID'},400);
  await call('admin','acceptance',{release:st.release,definitions:st.definitions,action:'result',caseId,result:'passed',evidenceType:'synthetic',observed:'short',reference:'SYN-ACC-SHORT'},400);
  await call('admin','acceptance',{release:st.release,definitions:'stale-definitions',action:'result',caseId,result:'passed',evidenceType:'synthetic',observed:'Synthetic observation text long enough',reference:'SYN-ACC-STALE'},409);
  await call('admin','acceptance',{release:st.release,definitions:st.definitions,action:'result',caseId:st.cases[1].id,result:'passed',evidenceType:'company_case',engineeringReviewed:true,observed:'Synthetic company observation long enough',reference:'SYN-ACC-NOEVID',evidenceVersionIds:[]},400);
  eq((await acceptanceRows(caseId,'result')).length,0,'rejected acceptance requests did not persist a result');

  // Result submission (operational company_case) with published evidence.
  const resultBody={release:st.release,definitions:st.definitions,action:'result',caseId,result:'passed',evidenceType:'company_case',engineeringReviewed:true,evidenceVersionIds:[evidence],observed:'Synthetic observed acceptance result for case one',reference:'SYN-ACC-REF-1'};
  const res1=await call('admin','acceptance',resultBody);
  ok(res1.id,'result submission returns the stored check id');
  const resultRows=await acceptanceRows(caseId,'result');
  eq(resultRows.length,1,'result row persisted in acceptance_checks');
  eq(resultRows[0].data.result,'passed','persisted result value');
  eq(resultRows[0].id,res1.id,'returned id matches the persisted result row');
  ok((await auditCount('قبول '+st.release+' / result / '+caseId))>=1,'result audit recorded');
  let state=await call('admin','acceptance',null,200);
  eq(state.cases.find(c=>c.id===caseId).status,'awaiting_review','result moves the case to awaiting_review');
  eq(state.approved,0,'no case is approved before review');

  // Review failure paths: self-review, short note, non-independent actor.
  await call('admin','acceptance',{release:st.release,definitions:st.definitions,action:'review',resultId:res1.id,decision:'accept',note:'Synthetic self review note long enough'},403);
  await call('reviewer','acceptance',{release:st.release,definitions:st.definitions,action:'review',resultId:res1.id,decision:'reject',note:'short'},400);
  await call('reviewer','acceptance',{release:st.release,definitions:st.definitions,action:'review',resultId:'NONEXISTENT',decision:'reject',note:'Synthetic review note for missing result'},409);

  // Rejection path: independent reviewer rejects the result; case becomes failed.
  const rej=await call('reviewer','acceptance',{release:st.release,definitions:st.definitions,action:'review',resultId:res1.id,decision:'reject',note:'Synthetic rejection review note for case one'});
  ok(rej.id,'rejection review row returned');
  const rejRows=await acceptanceRows(caseId,'review');
  eq(rejRows.length,1,'review row persisted');
  eq(rejRows[0].data.decision,'reject','persisted review decision is reject');
  eq(rejRows[0].data.actorId,'reviewer','review records the independent actor');
  state=await call('admin','acceptance',null,200);
  eq(state.cases.find(c=>c.id===caseId).status,'failed','review rejection marks the case failed');
  ok((await auditCount('قبول '+st.release+' / review / '+caseId))>=1,'review audit recorded');

  // Re-submit a new result for the same case and accept it.
  const res2=await call('admin','acceptance',{...resultBody,observed:'Synthetic second observed result after rejection',reference:'SYN-ACC-REF-2'});
  state=await call('admin','acceptance',null,200);
  eq(state.cases.find(c=>c.id===caseId).status,'awaiting_review','newest result supersedes the rejected one');
  const acc=await call('reviewer','acceptance',{release:st.release,definitions:st.definitions,action:'review',resultId:res2.id,decision:'accept',note:'Synthetic acceptance review note for case one'});
  ok(acc.id,'acceptance review row returned');
  state=await call('admin','acceptance',null,200);
  eq(state.cases.find(c=>c.id===caseId).status,'approved','accepted company_case result approves the case');
  eq(state.approved,1,'approved count reflects the accepted case');
  eq((await acceptanceRows(caseId,'review')).filter(r=>r.data.decision==='accept').length,1,'accept review persisted');

  // Signoff failure paths: non-owner, incomplete cases, stale fingerprint, missing confirmation.
  await call('admin','acceptance',{release:st.release,definitions:st.definitions,action:'signoff',fingerprint:state.fingerprint,confirm:true,reference:'SYN-ACC-SIGNOFF'},403);
  await call('owner','acceptance',{release:st.release,definitions:st.definitions,action:'signoff',fingerprint:state.fingerprint,confirm:true,reference:'SYN-ACC-SIGNOFF'},409);
  eq((await acceptanceRows('__release__','signoff')).length,0,'incomplete acceptance did not persist a signoff');

  // Complete every remaining case with result + independent acceptance.
  for(const c of state.cases.filter(x=>x.status!=='approved')){
    const r=await call('admin','acceptance',{...resultBody,caseId:c.id,observed:'Synthetic observed acceptance result for '+c.id,reference:'SYN-ACC-REF-'+c.id});
    await call('reviewer','acceptance',{release:st.release,definitions:st.definitions,action:'review',resultId:r.id,decision:'accept',note:'Synthetic acceptance review note for '+c.id});
  }
  state=await call('admin','acceptance',null,200);
  eq(state.allApproved,true,'all acceptance cases are approved after full result/review cycle');
  eq(state.approved,state.total,'approved count equals the total case count');
  eq(state.releaseStatus,'not_accepted','release is not accepted before owner signoff');

  await call('owner','acceptance',{release:st.release,definitions:st.definitions,action:'signoff',fingerprint:'wrong-fingerprint',confirm:true,reference:'SYN-ACC-SIGNOFF'},409);
  await call('owner','acceptance',{release:st.release,definitions:st.definitions,action:'signoff',fingerprint:state.fingerprint,reference:'SYN-ACC-SIGNOFF'},400);
  eq((await acceptanceRows('__release__','signoff')).length,0,'invalid signoff attempts persisted nothing');
  const sign=await call('owner','acceptance',{release:st.release,definitions:st.definitions,action:'signoff',fingerprint:state.fingerprint,confirm:true,reference:'SYN ACCEPTANCE SIGNOFF'});
  ok(sign.ok,'owner signoff accepted');
  const signRows=await acceptanceRows('__release__','signoff');
  eq(signRows.length,1,'signoff row persisted in acceptance_checks');
  eq(signRows[0].data.reference,'SYN ACCEPTANCE SIGNOFF','signoff persists the reference');
  eq(signRows[0].data.fingerprint,state.fingerprint,'signoff persists the release fingerprint');
  ok((await auditCount('قبول '+st.release+' / signoff / __release__'))>=1,'signoff audit recorded');
  state=await call('admin','acceptance',null,200);
  eq(state.releaseStatus,'accepted','release status becomes accepted after signoff');
  eq(state.signoff.data.reference,'SYN ACCEPTANCE SIGNOFF','signed acceptance state exposes the reference');
  console.log('gap3 release acceptance lifecycle verified');

  console.log(checks+' gap3 release acceptance checks completed (result, review rejection, re-result, independent acceptance, all-case completion, owner signoff, persisted rows and audit)');
}finally{
  await f.cleanup();
}
