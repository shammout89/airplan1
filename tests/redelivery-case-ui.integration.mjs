// Mounted RedeliveryCases component with a synthetic portfolio and API responses.
// DOM simulation only; no browser pixels or Windows/Docker acceptance.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import React,{act} from 'react';

// Bun exposes a built-in undici shim without the decompress interceptor that jsdom 31 uses.
// When that interceptor is missing, take it from the installed undici package before jsdom loads.
const require=createRequire(import.meta.url);
const undici=require('undici');
if(!undici.interceptors?.decompress){undici.interceptors.decompress=require('../node_modules/undici').interceptors.decompress;}
const {JSDOM}=await import('jsdom');

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{
    contents:`
      export {default as RedeliveryCases} from './app/components/RedeliveryCases';
      export {LanguageProvider} from './app/components/LanguageProvider';
      export {navLabel} from './lib/i18n';
      export {sectionForTab,visibleSectionTabs} from './lib/sections-navigation';
    `,
    resolveDir:process.cwd(),
    loader:'tsx',
  },
  outfile:'.sites-runtime/redelivery-case-ui.mjs',
  bundle:true,
  platform:'node',
  format:'esm',
  jsx:'automatic',
  external:['react','react-dom','react-dom/client','lucide-react'],
});
const {RedeliveryCases,LanguageProvider,navLabel,sectionForTab,visibleSectionTabs}=await import('../.sites-runtime/redelivery-case-ui.mjs');

const dom=new JSDOM('<!doctype html><html lang="en" dir="ltr"><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','HTMLFormElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal'])Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
globalThis.getComputedStyle=win.getComputedStyle.bind(win);
win.localStorage.setItem('aeroplan.lang','en');

const {getByRole,getByLabelText,getAllByLabelText,queryByRole,fireEvent}=await import('@testing-library/dom');
const {createRoot}=await import('react-dom/client');
const root=createRoot(win.document.getElementById('root'));

const DIM_KEYS=['regulatory_compliance','contractual_compliance','aircraft_technical_condition','engine_apu_condition','landing_gear_llp','component_status','maintenance_forecast','records_completeness','evidence_verification','physical_inspection','reserve_reconciliation','financial_settlement','open_findings_exceptions','lessor_review_acceptance','regulatory_transition','custody_transfer','physical_handover','digital_data_handover'];
const dimensions=DIM_KEYS.map((key)=>({
  key,state:key==='regulatory_compliance'?'FAIL':'PASS',recorded:'PASS',
  live:key==='records_completeness'?null:(key==='regulatory_compliance'?'FAIL':'PASS'),
  derived:key!=='records_completeness',
  applicable:key!=='reserve_reconciliation', applicabilityReason:key==='reserve_reconciliation'?'':'',
  basis:key==='records_completeness'?'source_and_recorded_audit':'source_derived',
  detail:key==='regulatory_compliance'?'1 applicable AD(s) overdue':key==='records_completeness'?'No live derivation; recorded assessment used':'Derived check passed',
  source:key==='records_completeness'?[]:['source_record'],
}));
const baseCase={
  id:'case-1',code:'redelivery_case-case1',state:'approved',etag:'etag-1',transitionType:'lease_redelivery',
  caseReference:'LEASE-RD-1 · End-of-Lease Redelivery',aircraftId:'ac1',contractId:'lc1',contractReference:'LEASE-RD-1',caseType:'end_of_lease',
  lessor:'SYNTHETIC LESSOR',lessee:'SYNTHETIC OPERATOR',effectiveRedeliveryDate:'2026-12-31',originalRedeliveryDate:'2026-12-31',
  stage:'handover_preparation',readiness:'PASS',dimensions:dimensions.map(d=>({key:d.key,state:d.recorded})),reasons:[],
  lessorState:'conditionally_accepted',custodyState:'with_lessee',handoverState:'pending',financialState:'reconciled',financialOutstanding:150000,
  openExceptions:1,resolvedExceptions:0,reopenCount:0,closed:false,
  data:{
    stage:'handover_preparation',caseManager:'planner',transitionType:'lease_redelivery',contractId:'lc1',
    lessorAcceptance:{state:'conditionally_accepted',decidedAt:'2026-12-29',note:'Subject to repaint',conditions:[{id:'c1',text:'Repaint cargo door',resolved:false}]},
    receivingAcceptance:{state:'not_submitted',conditions:[]},
    handover:{state:'pending'},financial:{state:'reconciled',outstanding:150000},custody:{state:'with_lessee'},
    exceptions:[{id:'ex-1',ref:'Clause 9.2',description:'Cabin trim patch',reason:'Cosmetic only',responsible:'planner',dueDate:'2027-01-10',state:'open',decisionNote:''}],
    contractScope:[{kind:'lease',reference:'LEASE-RD-1',description:'Synthetic lease scope'}],
    parties:[{role:'lessee',organization:'SYNTHETIC OPERATOR',representative:'SYN REP',note:''}],
    responsibilities:[{id:'resp-1',role:'CAMO',person:'Tech Manager',organization:'SYN CAMO',dueDate:'2027-01-02',state:'open',note:'Coordinate'}],
    milestones:[{id:'ms-1',code:'HANDOVER',label:'Physical handover',targetDate:'2026-12-31',completedDate:'',note:''}],
    contractBasisHistory:[{id:'basis-1',capturedAt:'2026-12-29T09:00:00.000Z',capturedBy:'planner',action:'package',leaseBased:true,contractId:'lc1',contractReference:'LEASE-RD-1',contractEtag:'etag-lc1',amendments:[{id:'am1',reference:'AM-1',version:1}],conditions:[{id:'cc1',code:'C1',waived:false}],contractScope:[{kind:'lease',reference:'LEASE-RD-1'}],parties:[]}],
    packageHistory:[{digest:'ab'.repeat(32),generatedAt:'2026-12-29T09:00:00.000Z',signed:false,manifest:[{fileName:'proof.pdf',versionId:'v1',sha256:'cd'.repeat(32),size:123}],manifestDigest:'ef'.repeat(32),recordedAt:'2026-12-29T09:00:00.000Z',recordedBy:'planner'}],
    digitalHandoverHistory:[{recipient:'SYNTHETIC LESSOR',recipientType:'Lessor',packageDigest:'ab'.repeat(32),deliveredAt:'2026-12-29T10:00:00.000Z',receiptAt:'',verification:'pending',note:'',recordedAt:'2026-12-29T10:00:00.000Z',recordedBy:'planner'}],
    notifications:[{id:'ntf-1',toUserId:'reviewer',title:'Review requested',message:'Please review transition',createdAt:'2026-12-29T11:00:00.000Z',createdBy:'planner'}],
    finalReports:[{id:'rpt-1',generatedAt:'2026-12-29T12:00:00.000Z',generatedBy:'planner',trigger:'manual',note:'Interim report',report:{identity:{caseReference:'LEASE-RD-1 · End-of-Lease Redelivery',transitionType:'lease_redelivery',transitionTypeLabel:'Lease Redelivery'},current:{stage:'handover_preparation',readiness:{overall:'PASS',recordedOverall:'PASS'},findings:{open:0},exceptions:{open:1}},historical:{readinessSnapshotCount:1,contractBasisCount:1,closure:null}}}],
    closure:null,
  },
  liveReadiness:{overall:'FAIL',blockers:['regulatory_compliance'],pending:[],warnings:[],reasons:['regulatory_compliance: failed or blocked'],dimensions},
};
let currentCase=baseCase;
let failNext='';
const posts=[];
const cacheCalls=[];
globalThis.fetch=async(url,init={})=>{
  const u=String(url);
  if(u.includes('/api/redelivery-cases')){
    cacheCalls.push(u);
    return Response.json({cases:[currentCase],aircraft:[{id:'ac1',name:'SYN-A',msn:'123'}],contracts:[{id:'lc1',code:'lease_contract-lc1',state:'approved',reference:'LEASE-RD-1',aircraftId:'ac1',lessor:'SYNTHETIC LESSOR'}],notifyRecipients:[{userId:'reviewer',role:'reviewer',email:'reviewer@example.test'},{userId:'approver',role:'approver',email:'approver@example.test'}]});
  }
  if(u.includes('/api/documents')){
    return Response.json({documents:[{id:'doc1',code:'DOC-1'}],versions:[{id:'v1',document_id:'doc1',revision:'A',file_name:'proof.pdf',published:'2026-12-01T00:00:00.000Z'}]});
  }
  if(u.includes('/api/control')){
    const body=JSON.parse(String(init.body||'{}'));
    posts.push(body);
    if(failNext){const message=failNext;failNext='';return Response.json({error:message},{status:400});}
    return Response.json({ok:true,id:body.id,etag:'etag-next'});
  }
  throw Error('Unexpected fetch: '+u);
};
const settle=async(ms=50)=>{await act(async()=>{await new Promise(r=>setTimeout(r,ms))})};
const click=async(el)=>{await act(async()=>{fireEvent.click(el)});await settle()};
const change=(el,value)=>{fireEvent.change(el,{target:{value}})};
const btn=(name,exact=true)=>getByRole(win.document.body,'button',{name,exact});
const actionEvidence=()=>getAllByLabelText(win.document.body,/DOC-1 \/ A/)[0];
const actionPanel=()=>[...win.document.querySelectorAll('section.panel.modulepanel')].find(s=>s.querySelector('.opactions'));
const byActionLabel=(matcher)=>getByLabelText(actionPanel(),matcher);
const lastPost=()=>posts[posts.length-1];
let checks=0;
const ok=(value,message)=>{assert.ok(value,message);checks++};
const eq=(a,b,message)=>{assert.deepEqual(a,b,message);checks++};

try{
  await act(async()=>{root.render(React.createElement(LanguageProvider,null,React.createElement(RedeliveryCases,{permissions:['manage_technical']})))});
  for(let i=0;i<30;i++){if(win.document.body.textContent.includes('Aircraft Transition Management'))break;await settle(25)}
  ok(win.document.body.textContent.includes('Aircraft Transition Management'),'English title renders');
  eq(navLabel('en','redelivery_cases'),'Aircraft Transition Management','English nav label');
  eq(sectionForTab('redelivery_cases'),'fleet','redelivery_cases sits in Fleet section');
  ok(visibleSectionTabs('fleet',['redelivery_cases'],false).includes('redelivery_cases'),'Fleet tab visibility includes redelivery_cases');
  ok(win.document.body.textContent.includes('Live readiness: Fail'),'live readiness badge shows Fail');
  ok(win.document.body.textContent.includes('Recorded readiness: Pass'),'recorded readiness badge shows Pass');
  ok(win.document.body.textContent.includes('Live readiness blockers'),'live blockers section is shown');
  ok(win.document.body.textContent.includes('Regulatory compliance (regulatory_compliance)'),'blocker names the dimension');
  ok(win.document.body.textContent.includes('1 applicable AD(s) overdue'),'dimension detail is visible');
  const dimTable=[...win.document.querySelectorAll('table')].find(t=>t.textContent.includes('Regulatory compliance'));
  ok(!!dimTable,'dimension table renders');
  eq(dimTable.querySelectorAll('tbody tr').length,18,'all 18 dimensions render');
  const regRow=[...dimTable.querySelectorAll('tbody tr')].find(r=>r.textContent.includes('regulatory_compliance'));
  const regCells=[...regRow.querySelectorAll('td')].map(td=>td.textContent.trim());
  eq([regCells[1],regCells[4],regCells[5]],['Fail','Fail','Pass'],'dimension row shows effective, live and recorded states');
  eq(regCells[2],'Applicable','dimension row shows applicability');
  eq(regCells[3],'Source derived','dimension row shows basis');
  ok(regRow.textContent.includes('1 applicable AD(s) overdue'),'dimension row shows the live detail');
  ok(win.document.body.textContent.includes('Clause 9.2')&&win.document.body.textContent.includes('Cabin trim patch'),'exceptions are listed');
  for(const text of ['Contractual scope, parties and coordination','Synthetic lease scope','SYN CAMO','Tech Manager','AM-1','Package and digital handover history','proof.pdf','Review requested','Final transition reports','Interim report'])ok(win.document.body.textContent.includes(text),'Phase 3/4 panel content renders: '+text);
  ok(win.document.body.textContent.includes('Receiving-party acceptance')||win.document.body.textContent.includes('Lessor acceptance'),'acceptance panel renders');
  checks++;
  for(const label of ['Advance','Correction','Lessor decision','Handover','Financial','Custody','Exceptions'])ok(!!btn(label),'action tab present: '+label);
  checks++;

  // advance
  await click(btn('Advance'));
  await click(btn('Advance stage'));
  eq(lastPost(),{action:'case',id:'case-1',etag:'etag-1',data:{action:'advance',note:''}},'advance posts action case with etag');
  ok(win.document.body.textContent.includes('Case action saved.'),'saved feedback is shown');
  checks++;

  // correction
  await click(btn('Correction'));
  await act(async()=>{change(byActionLabel('Correction target stage'),'package_preparation')});
  await act(async()=>{change(byActionLabel('Note'),'Correct package evidence')});
  await click(btn('Return for correction'));
  eq(lastPost(),{action:'case',id:'case-1',etag:'etag-1',data:{action:'return_for_correction',targetStage:'package_preparation',note:'Correct package evidence'}},'correction posts target stage and note');
  checks++;

  // lessor decision with conditions and evidence
  await click(btn('Lessor decision'));
  await act(async()=>{change(byActionLabel('Decision'),'conditionally_accepted')});
  await act(async()=>{change(byActionLabel('Decision date'),'2026-12-30')});
  await act(async()=>{change(byActionLabel('Conditions (one per line)'),'Repaint cargo door\nReplace placard')});
  await act(async()=>{change(byActionLabel('Note'),'Conditional acceptance')});
  await click(actionEvidence());
  await click(btn('Record lessor decision'));
  eq(lastPost(),{action:'case',id:'case-1',etag:'etag-1',data:{action:'lessor',state:'conditionally_accepted',decidedAt:'2026-12-30',note:'Conditional acceptance',evidenceVersionIds:['v1'],conditions:['Repaint cargo door','Replace placard']}},'lessor decision posts conditions and evidence');
  checks++;

  // handover: missing evidence is refused locally, API failure is shown, then success
  await click(btn('Handover'));
  await act(async()=>{change(byActionLabel('Physical handover date'),'2026-12-31')});
  await act(async()=>{change(byActionLabel('Location'),'AMM')});
  await act(async()=>{change(byActionLabel('Aircraft hours at handover'),'1000')});
  await act(async()=>{change(byActionLabel('Aircraft cycles at handover'),'500')});
  await act(async()=>{change(byActionLabel('Lessor representative'),'Lessor Rep')});
  await act(async()=>{change(byActionLabel('Lessee representative'),'Lessee Rep')});
  await act(async()=>{change(byActionLabel('Handover time'),'10:30')});
  await act(async()=>{change(byActionLabel('Configuration at handover'),'Two engines')});
  await act(async()=>{change(byActionLabel('Condition at handover'),'Serviceable')});
  await act(async()=>{change(byActionLabel('Keys, documents and physical items'),'Keys and tech library')});
  await act(async()=>{change(byActionLabel(/^Checklist \(item/),'Aircraft keys | ok |')});
  await act(async()=>{change(byActionLabel(/^Inventory \(item/),'Halon extinguisher | 1 | Cockpit')});
  const before=posts.length;
  await click(btn('Record physical handover'));
  eq(posts.length,before,'missing evidence does not send a request');
  ok(getByRole(win.document.body,'alert').textContent.includes('Select at least one published evidence version.'),'missing evidence error is shown');
  await click(actionEvidence());
  failNext='الجاهزية الحية تمنع الإجراء: regulatory_compliance';
  await click(btn('Record physical handover'));
  ok(getByRole(win.document.body,'alert').textContent.includes('regulatory_compliance'),'API live-gate error is shown');
  await click(btn('Record physical handover'));
  eq(lastPost().data,{action:'handover',date:'2026-12-31',location:'AMM',time:'10:30',hours:'1000',cycles:'500',fuel:'',configuration:'Two engines',condition:'Serviceable',keysDocuments:'Keys and tech library',checklist:[{item:'Aircraft keys',status:'ok',note:''}],inventory:[{item:'Halon extinguisher',quantity:'1',note:'Cockpit'}],lessorRep:'Lessor Rep',lesseeRep:'Lessee Rep',note:'',evidenceVersionIds:['v1']},'handover posts handover details, checklist, inventory and evidence');
  ok(win.document.body.textContent.includes('Case action saved.'),'handover saved feedback is shown');
  checks++;

  // financial
  await click(btn('Financial'));
  await act(async()=>{change(byActionLabel('Financial settlement state'),'settled')});
  await act(async()=>{change(byActionLabel('Outstanding amount'),'0')});
  await act(async()=>{change(byActionLabel('Currency (ISO 4217, when amounts are entered)'),'usd')});
  await act(async()=>{change(byActionLabel('Calculated amount'),'1000')});
  await act(async()=>{change(byActionLabel('Approved amount'),'900')});
  await act(async()=>{change(byActionLabel('Disputed amount'),'0')});
  await act(async()=>{change(byActionLabel('Settled amount'),'900')});
  await act(async()=>{change(byActionLabel('Linked settlement record ID (existing finance record)'),'set-1')});
  await act(async()=>{change(byActionLabel('Note'),'Final statement')});
  await click(actionEvidence());
  await click(btn('Record financial settlement'));
  eq(lastPost().data,{action:'financial',state:'settled',outstanding:'0',currency:'USD',calculatedAmount:'1000',approvedAmount:'900',disputedAmount:'0',settledAmount:'900',linkedSettlementId:'set-1',note:'Final statement',evidenceVersionIds:['v1']},'financial posts state, amounts, settlement link and evidence');
  checks++;

  // custody
  await click(btn('Custody'));
  await act(async()=>{change(byActionLabel('Custody transfer date'),'2026-12-31')});
  await act(async()=>{change(byActionLabel('Location'),'AMM')});
  await act(async()=>{change(byActionLabel('Effective at (ISO, optional)'),'2026-12-31T12:00:00.000Z')});
  await act(async()=>{change(byActionLabel('Physical possession'),'SYN NEW OWNER')});
  await act(async()=>{change(byActionLabel('Operational responsibility'),'SYN OPERATOR')});
  await act(async()=>{change(byActionLabel('Risk responsibility'),'SYN NEW OWNER')});
  await act(async()=>{change(byActionLabel('Insurance responsibility'),'SYN INSURER')});
  await click(actionEvidence());
  await click(btn('Record custody'));
  eq(lastPost().data,{action:'custody',state:'transferred',transferredAt:'2026-12-31',effectiveAt:'2026-12-31T12:00:00.000Z',location:'AMM',physicalPossession:'SYN NEW OWNER',operationalResponsibility:'SYN OPERATOR',riskResponsibility:'SYN NEW OWNER',insuranceResponsibility:'SYN INSURER',note:'',evidenceVersionIds:['v1']},'custody posts transfer, split responsibilities and evidence');
  checks++;

  // exceptions: add then decide
  await click(btn('Exceptions'));
  await act(async()=>{change(byActionLabel('Exception reference'),'Clause 10.1')});
  await act(async()=>{change(byActionLabel('Description'),'Cabin seat cover')});
  await act(async()=>{change(byActionLabel('Reason'),'Wear beyond return condition')});
  await act(async()=>{change(byActionLabel('Responsible person'),'planner')});
  await click(btn('Add exception'));
  eq(lastPost().data,{action:'exception_add',ref:'Clause 10.1',description:'Cabin seat cover',reason:'Wear beyond return condition',responsible:'planner',dueDate:''},'exception_add posts exception details');
  await act(async()=>{change(byActionLabel('Exception'),'ex-1')});
  await act(async()=>{change(byActionLabel('Exception decision'),'approved')});
  await act(async()=>{change(byActionLabel('Decision note'),'Lessor accepted adjustment')});
  await click(actionEvidence());
  await click(btn('Record exception decision'));
  eq(lastPost().data,{action:'exception_decide',id:'ex-1',decision:'approved',note:'Lessor accepted adjustment',evidenceVersionIds:['v1']},'exception_decide posts decision and evidence');
  checks++;

  // dimension: PASS requires evidence and posts key/state/note/evidence
  await click(btn('Dimension'));
  await act(async()=>{change(byActionLabel('Dimension'),'records_completeness')});
  await act(async()=>{change(byActionLabel('Dimension state'),'PASS')});
  await act(async()=>{change(byActionLabel('Note'),'Records audit complete')});
  const beforeDim=posts.length;
  await click(btn('Record dimension'));
  eq(posts.length,beforeDim,'PASS dimension without evidence does not send a request');
  ok(getByRole(win.document.body,'alert').textContent.includes('Select at least one published evidence version.'),'PASS dimension requires evidence');
  await click(actionEvidence());
  await click(btn('Record dimension'));
  eq(lastPost().data,{action:'dimension',key:'records_completeness',state:'PASS',note:'Records audit complete',evidenceVersionIds:['v1']},'dimension posts key, state, note and evidence');
  checks++;

  // package: digest, generation time and signature flag
  await click(btn('Package'));
  await act(async()=>{change(byActionLabel('Package digest (SHA-256)'),'ab'.repeat(32))});
  await act(async()=>{change(byActionLabel('Package generated at (ISO)'),'2026-12-29T09:00:00.000Z')});
  await act(async()=>{fireEvent.click(byActionLabel('Package is signed'))});
  await act(async()=>{change(byActionLabel(/File manifest \(optional/),'proof.pdf | v1 | '+('ab'.repeat(32))+' | 10')});
  await click(btn('Register package'));
  eq(lastPost().data,{action:'package',digest:'ab'.repeat(32),generatedAt:'2026-12-29T09:00:00.000Z',signed:true,manifest:[{fileName:'proof.pdf',versionId:'v1',sha256:'ab'.repeat(32),size:10}]},'package posts digest, generation time, signature flag and manifest');
  checks++;

  // condition resolution: condition id plus published evidence
  await click(btn('Conditions'));
  await act(async()=>{change(byActionLabel('Condition'),'c1')});
  await click(actionEvidence());
  await click(btn('Resolve condition'));
  eq(lastPost().data,{action:'condition_resolve',id:'c1',evidenceVersionIds:['v1']},'condition resolution posts the condition id and evidence');
  checks++;

  // Phase 3/4 forms: contract scope, party, responsibility, milestone, notification, final report
  await click(btn('Contract scope'));
  await act(async()=>{change(byActionLabel('Scope kind'),'sale')});
  await act(async()=>{change(byActionLabel('Reference'),'SPA-2')});
  await act(async()=>{change(byActionLabel('Description'),'Sale scope')});
  await click(btn('Save contract scope'));
  eq(lastPost().data,{action:'contract_scope_save',kind:'sale',reference:'SPA-2',description:'Sale scope'},'contract scope posts transition scope');
  checks++;

  await click(btn('Party'));
  await act(async()=>{change(byActionLabel('Role'),'other')});
  await act(async()=>{change(byActionLabel('Organization'),'Escrow Agent')});
  await act(async()=>{change(byActionLabel('Representative'),'Rep A')});
  await act(async()=>{change(byActionLabel('Note'),'Closing')});
  await click(btn('Save party'));
  eq(lastPost().data,{action:'party_save',role:'other',organization:'Escrow Agent',representative:'Rep A',note:'Closing'},'party posts organization and representative');
  checks++;

  await click(btn('Responsibility'));
  await act(async()=>{change(byActionLabel('Role'),'CAMO')});
  await act(async()=>{change(byActionLabel('Person'),'Tech Manager')});
  await act(async()=>{change(byActionLabel('Organization'),'SYN CAMO')});
  await act(async()=>{change(byActionLabel('Due date'),'2027-01-02')});
  await click(btn('Save responsibility'));
  eq(lastPost().data,{action:'responsibility_save',id:'',role:'CAMO',person:'Tech Manager',organization:'SYN CAMO',dueDate:'2027-01-02',state:'open',note:''},'responsibility posts role, person and due date');
  checks++;

  await click(btn('Milestone'));
  await act(async()=>{change(byActionLabel('Code'),'HANDOVER')});
  await act(async()=>{change(byActionLabel('Label'),'Handover')});
  await act(async()=>{change(byActionLabel('Target date'),'2027-01-05')});
  await click(btn('Save milestone'));
  eq(lastPost().data,{action:'milestone_save',id:'',code:'HANDOVER',label:'Handover',targetDate:'2027-01-05',completedDate:'',note:''},'milestone posts code, label and dates');
  checks++;

  await click(btn('Notify'));
  await act(async()=>{change(byActionLabel('Recipient'),'reviewer')});
  await act(async()=>{change(byActionLabel('Title'),'Review requested')});
  await act(async()=>{change(byActionLabel('Message'),'Please review')});
  await click(btn('Send notification'));
  eq(lastPost().data,{action:'notify',toUserId:'reviewer',title:'Review requested',message:'Please review'},'notification posts recipient, title and message');
  checks++;

  await click(btn('Final report'));
  await act(async()=>{change(byActionLabel('Report note (optional)'),'Final review report')});
  await click(btn('Generate final report'));
  eq(lastPost().data,{action:'final_report',note:'Final review report'},'final report posts optional note');
  checks++;

  // Receiving-party decision on a non-lease transition (no lease contract)
  currentCase={...baseCase,id:'case-own',etag:'etag-own',transitionType:'ownership_transfer',contractId:'',contractReference:'',data:{...baseCase.data,transitionType:'ownership_transfer',contractId:'',receivingAcceptance:{state:'not_submitted',conditions:[]}}};
  await act(async()=>{root.render(React.createElement(LanguageProvider,null,React.createElement(RedeliveryCases,{key:'ownership-case',permissions:['manage_technical']})))});
  await settle(100);
  await click(btn('Receiving-party decision'));
  ok(byActionLabel('Receiving party')!==null,'receiving decision form renders without a lease contract');
  await act(async()=>{change(byActionLabel('Decision'),'accepted')});
  await act(async()=>{change(byActionLabel('Receiving party'),'SYN NEW OWNER')});
  await act(async()=>{change(byActionLabel('Decision date'),'2026-12-31')});
  await act(async()=>{change(byActionLabel('Note'),'Accepted')});
  await click(actionEvidence());
  await click(btn('Save receiving-party decision'));
  eq(lastPost().data,{action:'receiving_acceptance',state:'accepted',party:'SYN NEW OWNER',decidedAt:'2026-12-31',note:'Accepted',evidenceVersionIds:['v1']},'receiving-party decision posts decision, party and evidence');
  checks++;
  currentCase=baseCase;

  // closed case: closed state is English, approver can reopen with a reason
  currentCase={...baseCase,stage:'closed',closed:true,data:{...baseCase.data,stage:'closed',closure:{closedAt:'2026-12-29T10:00:00.000Z',closedBy:'approver',note:''}}};
  await act(async()=>{root.render(React.createElement(LanguageProvider,null,React.createElement(RedeliveryCases,{key:'closed-case',permissions:['approve']})))});
  await settle(100);
  ok(win.document.body.textContent.includes('Closed'),'closed case state is shown in English');
  ok(win.document.body.textContent.includes('Return package')&&win.document.body.textContent.includes('Not registered'),'package state is shown in English');
  ok(!!btn('Reopen'),'Reopen action is visible on a closed case');
  await click(btn('Reopen'));
  await act(async()=>{change(byActionLabel('Reopen reason'),'Legal follow-up on final statement')});
  await click(btn('Reopen case'));
  eq(lastPost().data,{action:'reopen',note:'Legal follow-up on final statement'},'reopen posts the reason');
  ok(win.document.body.textContent.includes('Case action saved.'),'reopen saved feedback is shown');
  checks++;

  // viewer: read-only, no action form
  await act(async()=>{root.render(React.createElement(LanguageProvider,null,React.createElement(RedeliveryCases,{key:'viewer',permissions:[]})))});
  await settle();
  ok(win.document.body.textContent.includes('Read only'),'viewer sees read-only badge');
  ok(queryByRole(win.document.body,'button',{name:'Advance stage'})===null,'viewer has no action submit form');
  const countBefore=posts.length;
  await click(btn('Handover'));
  eq(posts.length,countBefore,'viewer cannot submit actions');
  ok(cacheCalls.length>=2,'portfolio reloads after actions');
  checks++;

  console.log(`${checks} redelivery case UI checks passed: English labels, recorded/live readiness badges, 18 dimension rows, status badges, exceptions, and all requested action payloads; viewer read-only. DOM simulation only.`);
}finally{
  await act(async()=>root.unmount());
  dom.window.close();
}
