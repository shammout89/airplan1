// Mounted ReturnToLessorPackage component with live-shaped /api/leasing,
// /api/control and /api/return-package responses. DOM simulation only.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{
    contents:`
      export {default as ReturnToLessorPackage} from './app/components/ReturnToLessorPackage';
      export {LanguageProvider} from './app/components/LanguageProvider';
    `,
    resolveDir:process.cwd(),
    loader:'tsx',
  },
  outfile:'.sites-runtime/return-package-ui.mjs',
  bundle:true,
  platform:'node',
  format:'esm',
  jsx:'automatic',
  external:['react','react-dom','react-dom/client','lucide-react'],
});
const {ReturnToLessorPackage,LanguageProvider}=await import('../.sites-runtime/return-package-ui.mjs');

const dom=new JSDOM('<!doctype html><html lang="en" dir="ltr"><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','HTMLFormElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal'])Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
globalThis.getComputedStyle=win.getComputedStyle.bind(win);
win.localStorage.setItem('aeroplan.lang','en');

const {getByRole,fireEvent}=await import('@testing-library/dom');
const {createRoot}=await import('react-dom/client');
const root=createRoot(win.document.getElementById('root'));

const AIRCRAFT_ID='4ac52a47-4d46-4bf3-bb29-e6148dad252b';
const CONTRACT_ID='36b58c19-3bea-49f6-afa3-9284565c18b1';
const AR=/[\u0600-\u06FF]/;
const packageBody={
  format:'AeroPlan-return-package-v1',
  aircraftId:AIRCRAFT_ID,
  aircraftName:'N101AP',
  generatedAt:'2026-12-29T09:00:00.000Z',
  leaseContractId:CONTRACT_ID,
  digest:'a'.repeat(64),
  signature:null,
  readiness:{
    ready:true,
    blockers:[],
    checks:[
      {key:'ad_compliance',ok:true,detail:'لا توجيهات معلقة أو متجاوزة'},
      {key:'components',ok:true,detail:'لا مكونات بلغت الحد'},
      {key:'evidence',ok:true,detail:'1 شاهد منشور'},
      {key:'lease_contract',ok:true,detail:'عقد إيجار معتمد'},
      {key:'reserve',ok:true,detail:'لا مستحقات معلقة'},
    ],
  },
  totals:{adApplicable:1,adCompliant:0,adOverdue:0,adDueSoon:0,adPending:1,components:1,componentsExpired:0,componentsCritical:0,reserveAccrued:20,reserveProjectedAtRedelivery:40,reserveOutstanding:0,evidencePublished:1},
  sections:[
    {kind:'ad_compliance',label:'امتثال التوجيهات الإلزامية',count:1,items:[{id:'ad1',state:'pending',summary:'AD-2026-001 · pending · التالي 2027-01-15'}]},
    {kind:'components',label:'حالة المكوّنات',count:1,items:[{id:'c1',state:'critical',summary:'Pump · PN PN1 / SN SN1 · ENG-1 · قريب من الحد · المتبقي 5 يوم'}]},
    {kind:'maintenance_reserve',label:'احتياطي الصيانة (MR)',count:1,items:[{id:'MR1',state:'capped',summary:'MR1 · المستحق 20 / السقف 100 · المتوقع عند الإرجاع 40'}]},
    {kind:'evidence',label:'الشواهد المنشورة',count:1,items:[{id:'v1',state:'published',via:'direct',viaLabel:'رابط مباشر',summary:'release.pdf · إصدار A · SHA-256 abcdef123456'}]},
  ],
  assumptions:[
    'امتثال التوجيهات مشتق من سجلات الامتثال المسجلة ومن انطباق النطاق والطراز وMSN؛ لا يُصدر حكمًا نيابة عن السلطة.',
    'حالة المكوّنات مشتقة من العدادات والحدود المسجلة في سجل المكوّن والطائرة.',
  ],
};
const calls=[];
globalThis.fetch=async(url,init={})=>{
  const u=String(url);
  calls.push({url:u,method:init.method||'GET'});
  if(u.includes('/api/leasing'))return Response.json({
    contracts:[{contractId:CONTRACT_ID,reference:'LEASE-2022-0147',code:'lease_contract-'+CONTRACT_ID,aircraftId:AIRCRAFT_ID,aircraft:'N101AP',lessor:'Avolon Aerospace Leasing'}],
    aircraft:[{id:AIRCRAFT_ID,name:'N101AP',hours:1000,cycles:500,profileStatus:'verified'}],
  });
  if(u.includes('/api/control?kind=lease_contract'))return Response.json({error:'forbidden'},{status:403});
  if(u.includes('/api/lessor-portal/tokens'))return Response.json({tokens:[]});
  if(u.includes('/api/return-package'))return Response.json({ok:true,signed:false,package:packageBody});
  throw Error('Unexpected fetch: '+u);
};
const settle=async(ms=50)=>{await act(async()=>{await new Promise(r=>setTimeout(r,ms))})};
const click=async(el)=>{await act(async()=>{fireEvent.click(el)});await settle()};
const btn=(name,exact=true)=>getByRole(win.document.body,'button',{name,exact});
let checks=0;
const ok=(value,message)=>{assert.ok(value,message);checks++};

try{
  await act(async()=>{root.render(React.createElement(LanguageProvider,null,React.createElement(ReturnToLessorPackage,{permissions:['read']})))});
  for(let i=0;i<40;i++){if(win.document.querySelector('select option[value="'+AIRCRAFT_ID+'"]'))break;await settle(25)}
  const select=win.document.querySelector('select');
  ok(!!select,'aircraft selector renders');
  const option=[...select.options].find(o=>o.value===AIRCRAFT_ID);
  ok(!!option,'verified aircraft option is present');
  assert.equal(option.textContent.trim(),'N101AP','selector shows the aircraft registration');
  ok(!win.document.body.textContent.includes(AIRCRAFT_ID),'selector does not show the aircraft UUID');

  await click(btn('Generate package'));
  for(let i=0;i<30;i++){if(win.document.body.textContent.includes('LEASE-2022-0147'))break;await settle(25)}
  ok(win.document.body.textContent.includes('Lease contract: LEASE-2022-0147'),'contract badge shows the readable lease reference');
  ok(!win.document.body.textContent.includes(CONTRACT_ID),'contract badge does not show the contract UUID');
  ok(win.document.body.textContent.includes('N101AP'),'package header shows the aircraft registration');
  ok(win.document.body.textContent.includes('AD compliance')&&win.document.body.textContent.includes('Component status')&&win.document.body.textContent.includes('Maintenance reserve')&&win.document.body.textContent.includes('Published evidence'),'section labels and tabs are English');
  ok(win.document.body.textContent.includes('Approved lease contract'),'English readiness detail is shown');
  checks++;

  // Every package tab must stay English in English mode.
  for(const [tab,expected] of [['Component status','Near limit'],['Maintenance reserve','Accrued 20 / Cap 100'],['Published evidence','Rev A'],['Assumptions and data limits','AD compliance is derived']]){
    const button=[...win.document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(tab));
    ok(!!button,'tab exists: '+tab);
    await click(button);
    const text=win.document.body.textContent;
    ok(text.includes(expected),'English item/assumption text is shown for '+tab);
    ok(!AR.test(text),'no Arabic labels or values remain on '+tab);
    checks++;
  }
  ok(calls.some(c=>c.url.includes('/api/return-package')),'package endpoint was called');

  console.log(`${checks} return package UI checks passed: selector shows N101AP (not UUID), badge shows LEASE-2022-0147 (not UUID), and all labels/values stay English across tabs. DOM simulation only.`);
}finally{
  await act(async()=>root.unmount());
  dom.window.close();
}
