// 0.61.0 — شاشة عقود الإيجار واحتياطي الصيانة: جدول فترات التسوية، مطابقة كشف
// المؤجر، تنبيه إشعار الإرجاع، وتركيز الشاشة — فحص DOM آلي بمكوّنات الإنتاج و
// CSS الإنتاج و API/SQLite حقيقية. ليس لقطة شاشة ولا قبول متصفح/Windows.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><head></head><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true}),win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal','FormData'])Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.getComputedStyle=win.getComputedStyle.bind(win);
win.HTMLElement.prototype.scrollIntoView=function(){};
const style=win.document.createElement('style');
style.textContent=readFileSync('app/globals.css','utf8');
win.document.head.append(style);

await mkdir('.sites-runtime',{recursive:true});
const bindings={name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}};
await build({stdin:{contents:`export {rolePermissions} from './lib/permissions';export {GET as settingsView,POST as settingsWrite} from './app/api/settings/route';export {GET as leasing} from './app/api/leasing/route';export {GET as controls,POST as control} from './app/api/control/route';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.sites-runtime/lease-settlement-ui-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[bindings]});
const api=await import('../.sites-runtime/lease-settlement-ui-api.mjs');
await build({stdin:{contents:`export {default as Leasing} from './app/components/Leasing';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.sites-runtime/lease-settlement-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react-dom','lucide-react']});
const {Leasing}=await import('../.sites-runtime/lease-settlement-ui.mjs');
const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
const {default:userEvent}=await import('@testing-library/user-event');
const root=createRoot(win.document.getElementById('root')),user=userEvent.setup({document:win.document,delay:null});
let actor='planner',writes=[],checks=0;
const eq=(a,b,message)=>{assert.deepEqual(a,b,message);checks++},ok=(value,message)=>{assert(value,message);checks++};
const headers=who=>{globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'})};
globalThis.fetch=async(url,init={})=>{
 const request=new Request(new URL(String(url),'https://test.local'),{...init,headers:{origin:'https://test.local',...Object.fromEntries(new Headers(init?.headers))}});
 const path=new URL(request.url).pathname,method=(init.method||'GET').toUpperCase();
 headers(actor);
 if(path==='/api/settings'&&method==='GET')return api.settingsView(request);
 if(path==='/api/settings')return api.settingsWrite(request);
 if(path==='/api/leasing')return api.leasing(request);
 if(path==='/api/control'&&method==='GET')return api.controls(request);
 if(path==='/api/control'){const body=await request.clone().json(),response=await api.control(request);writes.push({path,body,status:response.status,result:await response.clone().json()});return response}
 if(path==='/api/component-reserves')return Response.json({items:[],totals:{records:0,accrued:null,alerts:0},partial:false,aircraft:[]});
 if(path==='/api/redelivery-settlements')return Response.json({items:[],totals:{records:0},asOf:new Date().toISOString()});
 if(path==='/api/planning')return Response.json({components:[]});
 throw Error('Unexpected fetch: '+method+' '+path);
};
const settled=async()=>{await act(async()=>{await new Promise(resolve=>setTimeout(resolve,25))})};
const click=async el=>{await act(async()=>{await user.click(el)});await settled()};
const change=async(el,value)=>{await act(async()=>{fireEvent.change(el,{target:{value}})})};
const page=()=>win.document.body;

try{
 const stamp=new Date().toISOString();
 const lease={aircraftId:f.planeId,lessor:'SYNTHETIC LESSOR',reference:'LEASE-DOM-1',leaseType:'dry',accrualStart:'2025-01-01',redeliveryDate:'2026-12-31',settlementCycle:'monthly',returnNoticeDays:90,plannedUtilization:{hoursPerDay:4,cyclesPerDay:2},returnLimits:{hours:'',cycles:''},reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:0},{code:'ENGINE',basis:'flight_cycle',rate:20,cap:100,openingBalance:0}],notes:'SYNTHETIC LEASE',evidenceVersionIds:[f.evidence]};
 await f.db.prepare('INSERT INTO flights VALUES(?,?,?,?,?,?,?,?)').bind('SYN-DOM-1',f.scope,f.planeId,'SYN-DOM-1','2025-01-10T10:00:00.000Z',JSON.stringify({reference:'SYN-DOM-1',flightNumber:'SYN-DOM-1',departure:'2025-01-10T10:00:00.000Z',from:'AAA',to:'BBB',durationMinutes:600,cycles:2}),'planner',stamp).run();
 const contract=await f.call('planner','control',{action:'save',kind:'lease_contract',data:lease});
 await f.approve('control',contract.id);
 const january=await f.call('planner','control',{action:'save',kind:'lease_settlement',data:{contractId:contract.id,periodIndex:0,statementReference:'MR-2025-01',statementDate:'2025-02-10',claimed:1040,credited:1040,evidenceVersionIds:[f.evidence],note:'SYNTHETIC'}});
 await f.approve('control',january.id);
 const pending=await f.call('planner','control',{action:'save',kind:'lease_settlement',data:{contractId:contract.id,periodIndex:1,statementReference:'MR-2025-02',statementDate:'2025-03-10',claimed:250,credited:0,evidenceVersionIds:[f.evidence],note:''}});

 actor='planner';writes=[];
 await act(async()=>root.render(React.createElement(Leasing,{permissions:api.rolePermissions.planner,onChanged:async()=>{}})));
 await settled();
 ok(page().textContent.includes('فترات تسوية متأخرة'),'overdue settlement stat');
 ok(page().textContent.includes('ائتمان مفتوح'),'open credit stat');
 ok(page().textContent.includes('إشعار إرجاع مفتوح'),'notice focus option');
 eq(page().querySelectorAll('.lease-settlement').length,0,'settlement detail stays closed until opened');
 // The list itself carries the notice/settlement summary before any selection.
 const list=page().querySelector('.tablewrap table');
 ok(list.textContent.includes('الإشعار والتسوية'));
 const summary=(await (await fetch('/api/leasing')).json()).contracts[0].settlement;
 ok(list.textContent.includes(`${summary.overdue} فترة تسوية متأخرة`),list.textContent);
 ok(list.textContent.includes('نافذة إشعار الإرجاع مفتوحة'));

 // Opening a contract detail must not require saving the contract form.
 await click(getByRole(page(),'button',{name:'تفاصيل العقد lease_contract-'+contract.id}));
 const detail=page().querySelector('.lease-settlement');
 ok(detail,'settlement section rendered');
 ok(detail.querySelector('h3').textContent.includes('تسويات احتياطي الصيانة — دورة شهري'));
 eq(detail.querySelectorAll('tbody tr').length,24);
 const first=detail.querySelectorAll('tbody tr')[0].textContent;
 for(const text of ['#1','2025-01-01 → 2025-01-31','MR-2025-01','مطابقة','مسجلة','مطابقة ومسددة','1,040'])ok(first.includes(text),text+' in first period row');
 const second=detail.querySelectorAll('tbody tr')[1].textContent;
 ok(second.includes('بانتظار الاعتماد'),'draft statement is pending');
 ok(second.includes('MR-2025-02'));
 const panel=page().querySelector('.lease-detail');
 ok(panel.textContent.includes('إشعار الإرجاع قبل 90 يومًا'),'notice lead time shown');
 ok(panel.textContent.includes('نافذة إشعار الإرجاع مفتوحة'));

 // Focus filters narrow the contract list to what needs an action.
 const focus=getByLabelText(page(),'تركيز العقود');
 eq(focus.value,'all');
 await change(focus,'claim');
 await settled();
 eq(page().querySelectorAll('.tablewrap table')[0].querySelectorAll('tbody tr').length,0);
 ok(page().textContent.includes('لا عقود في هذا التركيز الآن'));
 await change(focus,'settlement');
 await settled();
 eq(page().querySelectorAll('.tablewrap table')[0].querySelectorAll('tbody tr').length,1);
 await change(focus,'all');
 await settled();
 eq(page().querySelectorAll('.tablewrap table')[0].querySelectorAll('tbody tr').length,1);

 // The settlement dialog derives its period from the contract cadence and saves a
 // controlled statement, closing back on the contract detail.
 await click(getByRole(page(),'button',{name:'تفاصيل العقد lease_contract-'+contract.id}));
 const detailAgain=page().querySelector('.lease-settlement');
 const unreserved=[...detailAgain.querySelectorAll('tbody tr')].find(row=>row.textContent.includes('تسجيل كشف المؤجر'));
 ok(unreserved,'an elapsed period offers statement entry');
 await click(getByRole(unreserved,'button',{name:'تسجيل كشف المؤجر'}));
 const dialog=()=>win.document.querySelector('[role=dialog]');
 ok(dialog(),'settlement dialog opened');
 ok(dialog().textContent.includes('كشف المؤجر — lease_contract-'+contract.id));
 const periodField=[...dialog().querySelectorAll('label')].find(l=>l.textContent.startsWith('فترة التسوية')).querySelector('input');
 eq(periodField.readOnly,true);
 eq(periodField.value,'#3 · 2025-03-01 → 2025-03-31');
 ok(dialog().textContent.includes('حفظ المسودة'));
 await change(getByLabelText(dialog(),/مرجع كشف المؤجر/),'MR-2025-03');
 await change(getByLabelText(dialog(),/تاريخ كشف المؤجر/),'2025-04-10');
 await change(getByLabelText(dialog(),/المبلغ المطالب به في الكشف/),'10');
 await click(getByRole(dialog(),'button',{name:'حفظ المسودة',exact:true}));
 await waitFor(()=>assert.equal(writes.length,1));
 ok(writes[0].status===200,'settlement save refused: '+JSON.stringify(writes[0].result));
 eq(writes[0].body.kind,'lease_settlement');
 eq(writes[0].body.data.contractId,contract.id);
 eq(String(writes[0].body.data.periodIndex),'2');
 eq(writes[0].body.data.claimed,'10');
 eq(queryByRole(page(),'dialog'),null,'settlement dialog closes after save');
 await settled();
 eq(page().querySelectorAll('.lease-settlement tbody tr').length,24,'detail stays open on the same contract');
 eq(page().querySelectorAll('.lease-settlement tbody tr')[2].textContent.includes('MR-2025-03'),true);
 eq((await f.row(pending.id)).state,'draft');

 console.log(`${checks} lease settlement screen checks passed: the contract list summarises notice and settlement state, a detail opens without saving the form, period rows carry claim/credit/state labels, focus filters narrow the list, and the statement dialog derives its period and saves a controlled settlement. DOM/CSS simulation only — no browser pixels.`);
}finally{await f.cleanup()}
