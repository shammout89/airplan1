// Regression coverage for Reopen in Operations and Planning.
// Exercises real lifecycle: create -> submit -> reject (return) -> reopen -> draft,
// including ownership/role denials, state gates, stale-etag concurrency and audit records.
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call,planeId}=f;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert.ok(v,m);checks++};
const auditCount=async(fragment)=>{const r=await f.db.prepare('SELECT COUNT(*) n FROM audit WHERE owner=? AND action LIKE ?').bind(f.scope,'%'+fragment+'%').first();return Number(r.n)};

const corr=async(id)=>{const r=await f.db.prepare('SELECT * FROM corrections WHERE id=?').bind(id).first();assert.ok(r,'correction exists '+id);return {...r,data:JSON.parse(r.data)}};
const planRow=async(id)=>{const r=await f.db.prepare('SELECT * FROM planning_items WHERE id=?').bind(id).first();assert.ok(r,'planning row exists '+id);return {...r,data:JSON.parse(r.data)}};

try{
  // ============ OPERATIONS: corrections reopen ============
  const c1=await call('planner','operations',{action:'saveCorrection',kind:'counters',targetId:planeId,proposed:{hours:1005,cycles:505},reason:'Synthetic correction for reopen coverage',reference:'SYN-CORR-REOPEN'});
  let cur=await corr(c1.id);
  eq(cur.state,'draft','correction saved as draft');
  await call('planner','operations',{action:'submit',id:c1.id,etag:cur.etag});
  cur=await corr(c1.id);
  eq(cur.state,'submitted','correction submitted');
  eq(cur.submitted_by,'planner','correction records the submitter');
  await call('planner','operations',{action:'reopen',id:c1.id,etag:cur.etag},409);
  cur=await corr(c1.id);
  eq(cur.state,'submitted','reopen of a non-rejected correction is rejected (state gate)');
  await call('reviewer2','operations',{action:'return',id:c1.id,etag:cur.etag,rejectionReason:'Synthetic rejection reason for reopen'});
  cur=await corr(c1.id);
  eq(cur.state,'rejected','operations return produces the rejected state');
  eq(cur.data.rejectedBy,'reviewer2','rejection records the rejecting actor');
  eq(cur.submitted_by,'planner','rejection preserves the submitter for reopen ownership');
  ok((await auditCount('تصحيح return / counters / SYN-CORR-REOPEN'))>=1,'correction rejection audit recorded');

  // Invalid / unauthorized reopen attempts do not change persisted state.
  await call('viewer','operations',{action:'reopen',id:c1.id,etag:cur.etag},403);
  await call('reviewer2','operations',{action:'reopen',id:c1.id,etag:cur.etag},403);
  cur=await corr(c1.id);
  eq(cur.state,'rejected','unauthorized reopen keeps the rejected state');
  await call('planner','operations',{action:'reopen',id:c1.id,etag:'stale-etag-value'},409);
  cur=await corr(c1.id);
  eq(cur.state,'rejected','stale etag reopen is rejected and keeps state');

  // Submitter reopen succeeds and clears rejection metadata.
  await call('planner','operations',{action:'reopen',id:c1.id,etag:cur.etag});
  cur=await corr(c1.id);
  eq(cur.state,'draft','submitter reopen returns the correction to draft');
  eq(cur.submitted_by,null,'reopen clears the submitted actor');
  eq(cur.data.rejectionReason||'', '','reopen clears the stored rejection reason');
  eq(cur.data.meta?.rejectionReason||'','','reopen clears the rejection reason metadata');
  ok((await auditCount('تصحيح reopen / counters / SYN-CORR-REOPEN'))>=1,'correction reopen audit recorded');
  await call('planner','operations',{action:'reopen',id:c1.id,etag:cur.etag},403);
  console.log('operations reopen lifecycle verified');

  // Concurrency: a second rejected correction with an outdated etag cannot reopen over a newer state.
  const c2=await call('planner','operations',{action:'saveCorrection',kind:'counters',targetId:planeId,proposed:{hours:1006,cycles:506},reason:'Synthetic correction for concurrent reopen',reference:'SYN-CORR-REOPEN-2'});
  let cur2=await corr(c2.id);
  await call('planner','operations',{action:'submit',id:c2.id,etag:cur2.etag});
  cur2=await corr(c2.id);
  await call('reviewer2','operations',{action:'return',id:c2.id,etag:cur2.etag,rejectionReason:'Synthetic second rejection reason'});
  cur2=await corr(c2.id);
  const staleEtag=cur2.etag;
  await call('planner','operations',{action:'reopen',id:c2.id,etag:cur2.etag});
  cur2=await corr(c2.id);
  eq(cur2.state,'draft','first reopen succeeds');
  await call('planner','operations',{action:'reopen',id:c2.id,etag:staleEtag},409);
  cur2=await corr(c2.id);
  eq(cur2.state,'draft','stale etag retry cannot overwrite the reopened state');
  console.log('operations reopen concurrency verified');

  // ============ PLANNING: work package reopen ============
  const res=await call('planner','planning',{action:'save',kind:'resource',data:{code:'SYN-RES-REOPEN',name:'SYN Reopen Resource',type:'manpower',capacity:2,reference:'SYN RES REF'}});
  eq((await planRow(res.id)).state,'active','planning resource is active');
  const taskId=await f.newTask('PKG-REOPEN');
  const start=new Date(Date.now()+86400000);start.setUTCHours(8,0,0,0);
  const end=new Date(start.getTime()+4*3600000);
  const pkgData={code:'PKG-REOPEN',name:'SYN Package Reopen',aircraftId:planeId,start:start.toISOString(),end:end.toISOString(),taskIds:[taskId],resources:[{resourceId:res.id,quantity:1}],plannedManHours:2,station:'AMM',reference:'SYN PKG REF',riskReference:'Synthetic risk acceptance for reopen coverage',notes:''};
  const p1=await call('planner','planning',{action:'save',kind:'package',data:pkgData});
  let pr=await planRow(p1.id);
  eq(pr.state,'draft','planning package saved as draft');
  await call('planner','planning',{action:'submit',id:p1.id,etag:pr.etag});
  pr=await planRow(p1.id);
  eq(pr.state,'submitted','planning package submitted');
  await call('planner','planning',{action:'reopen',id:p1.id,etag:pr.etag},409);
  pr=await planRow(p1.id);
  eq(pr.state,'submitted','reopen of a non-rejected planning package is rejected (state gate)');

  // Unauthorized returns are denied (module edit_planning permission is required).
  await call('viewer','planning',{action:'return',id:p1.id,etag:pr.etag,rejectionReason:'No permission'},403);
  await call('reviewer2','planning',{action:'return',id:p1.id,etag:pr.etag,rejectionReason:'No permission'},403);
  await call('admin','planning',{action:'reject',id:p1.id,etag:pr.etag},400);
  pr=await planRow(p1.id);
  eq(pr.state,'submitted','invalid reject leaves planning package unchanged');
  await call('admin','planning',{action:'return',id:p1.id,etag:pr.etag,rejectionReason:'Synthetic planning rejection for reopen'});
  pr=await planRow(p1.id);
  eq(pr.state,'rejected','planning return produces the rejected state');
  eq(pr.data.rejectedBy,'admin','planning rejection records the rejecting actor');
  eq(pr.data.rejectionReason,'Synthetic planning rejection for reopen','planning rejection persists the reason');
  ok((await auditCount('تخطيط package / return: PKG-REOPEN'))>=1,'planning rejection audit recorded');

  // Reopen is restricted to the submitter (or workspace owner), not merely the admin role.
  await call('admin','planning',{action:'reopen',id:p1.id,etag:pr.etag},403);
  await call('reviewer2','planning',{action:'reopen',id:p1.id,etag:pr.etag},403);
  await call('planner','planning',{action:'reopen',id:p1.id,etag:'stale-etag-value'},409);
  pr=await planRow(p1.id);
  eq(pr.state,'rejected','denied and stale reopen attempts keep the rejected state');
  await call('planner','planning',{action:'reopen',id:p1.id,etag:pr.etag});
  pr=await planRow(p1.id);
  eq(pr.state,'draft','submitter reopen returns the planning package to draft');
  eq(pr.data.rejectionReason,undefined,'planning reopen clears the rejection reason');
  eq(pr.data.rejectedBy,undefined,'planning reopen clears the rejecting actor');
  ok((await auditCount('تخطيط package / reopen: PKG-REOPEN'))>=1,'planning reopen audit recorded');
  await call('planner','planning',{action:'reopen',id:p1.id,etag:pr.etag},403);
  console.log('planning reopen lifecycle verified');

  // Concurrency: stale etag cannot overwrite a newer planning state.
  const res2=await call('planner','planning',{action:'save',kind:'resource',data:{code:'SYN-RES-REOPEN-2',name:'SYN Reopen Resource 2',type:'manpower',capacity:1,reference:'SYN RES REF 2'}});
  const task2=await f.newTask('PKG-REOPEN-2');
  const start2=new Date(Date.now()+2*86400000);start2.setUTCHours(8,0,0,0);
  const end2=new Date(start2.getTime()+2*3600000);
  const p2=await call('planner','planning',{action:'save',kind:'package',data:{...pkgData,code:'PKG-REOPEN-2',name:'SYN Package Reopen 2',start:start2.toISOString(),end:end2.toISOString(),taskIds:[task2],resources:[{resourceId:res2.id,quantity:1}]}});
  const pr2=await planRow(p2.id);
  await call('planner','planning',{action:'submit',id:p2.id,etag:pr2.etag});
  let pr2s=await planRow(p2.id);
  await call('admin','planning',{action:'return',id:p2.id,etag:pr2s.etag,rejectionReason:'Synthetic second planning rejection'});
  pr2s=await planRow(p2.id);
  await call('planner','planning',{action:'reopen',id:p2.id,etag:pr2s.etag});
  const reopened=await planRow(p2.id);
  eq(reopened.state,'draft','second package reopened');
  await call('planner','planning',{action:'reopen',id:p2.id,etag:reopened.etag},403);
  eq((await planRow(p2.id)).state,'draft','reopen retry after reopening is denied and keeps the draft state');
  console.log('planning reopen concurrency verified');

  console.log(checks+' gap2 reopen checks completed (operations and planning reopen lifecycle, authorization, audit and stale-etag protection)');
}finally{
  await f.cleanup();
}
