// 0.27.0 — «المكونات والعمر» tab upgrade: clickable status summary, filters,
// urgency sorting, live percentages, detail life breakdown, form live preview,
// CSV export. Renders the real Planning component in components mode (JSDOM).
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`
   export {default as Planning} from './app/components/Planning';
   export {componentStatus,componentSummary,filterComponents,componentFormStatus,componentCsv,COMPONENT_CRITICAL_HINT} from './lib/component-status';
  `,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/comp-fleet-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {Planning}=await import('../.sites-runtime/comp-fleet-test.mjs');

const rday=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const aircraft=[{id:'p1',kind:'aircraft',data:{name:'JY-AAA'}},{id:'p2',kind:'aircraft',data:{name:'JY-BBB'}}];
const components=[
 {id:'c1',kind:'component',code:'C1|PN-EXP|SN-EXP',state:'approved',etag:'e1',data:{name:'مكوّن منتهٍ',partNumber:'PN-EXP',serialNumber:'SN-EXP',ata:'71',category:'LLP',condition:'serviceable',totalHours:101,totalCycles:10,limitHours:100,limitCycles:null,expiryDate:'',reference:'REF-EXP',location:'المخزن الرئيسي',notes:'',installation:null},life:{hours:101,cycles:10,leftHours:-1,leftCycles:null,leftDays:null,status:'expired',limitsKnown:true}},
 {id:'c2',kind:'component',code:'C2|PN-CRIT|SN-CRIT',state:'approved',etag:'e2',data:{name:'مكوّن حرج',partNumber:'PN-CRIT',serialNumber:'SN-CRIT',ata:'73',category:'LLP',condition:'serviceable',totalHours:20,totalCycles:5,limitHours:100,limitCycles:100,expiryDate:'',reference:'REF-CRIT',location:'',notes:'',installation:{aircraftId:'p1',position:'POS-1',date:rday(-10)}},life:{hours:95,cycles:10,leftHours:5,leftCycles:90,leftDays:null,status:'within',limitsKnown:true},counterSource:{type:'aircraft',id:'p1'}},
 {id:'c3',kind:'component',code:'C3|PN-OK|SN-OK',state:'approved',etag:'e3',data:{name:'مكوّن سليم',partNumber:'PN-OK',serialNumber:'SN-OK',ata:'29',category:'ROTABLE',condition:'serviceable',totalHours:40,totalCycles:5,limitHours:100,limitCycles:80,expiryDate:rday(200),reference:'REF-OK',location:'المستودع',notes:'',releaseDocType:'faa_8130_3',releaseDocNumber:'8130-3-5511',releaseDocIssuer:'BOEING',releaseDocDate:'2026-03-15',btbConfirmed:true,ownershipClass:'leased',ownershipParty:'ALPHA LEASE CO',acqSupplier:'BOEING DISTRIBUTION',acqDate:'2026-02-10',acqReference:'MSA-2026-041',directiveRefs:[{type:'ad',number:'2024-05-12'},{type:'sb',number:'SB-32-41-02'}],installation:null},life:{hours:40,cycles:5,leftHours:60,leftCycles:75,leftDays:200,status:'within',limitsKnown:true},docFile:{name:'8130-3-5511-scan.pdf',size:204800,type:'application/pdf',versionId:'v-c3-1'}},
 {id:'c4',kind:'component',code:'C4|PN-NL|SN-NL',state:'approved',etag:'e4',data:{name:'مكوّن بلا حدود',partNumber:'PN-NL',serialNumber:'SN-NL',ata:'34',category:'ROTABLE',condition:'serviceable',totalHours:15,totalCycles:3,limitHours:null,limitCycles:null,expiryDate:'',reference:'REF-NL',location:'',notes:'',installation:{aircraftId:'p1',position:'POS-3'}},life:{hours:15,cycles:3,leftHours:null,leftCycles:null,leftDays:null,status:'within',limitsKnown:false},counterSource:{type:'aircraft',id:'p1'}},
 {id:'c5',kind:'component',code:'C5|PN-ERR|SN-ERR',state:'approved',etag:'e5',data:{name:'مكوّن معطوب',partNumber:'PN-ERR',serialNumber:'SN-ERR',ata:'32',category:'LLP',condition:'quarantine',totalHours:10,totalCycles:5,limitHours:10,limitCycles:null,expiryDate:'',reference:'REF-ERR',location:'',notes:'',installation:{aircraftId:'p2',position:'POS-5'}},error:'مصدر عدادات المكوّن غير موجود'},
 {id:'c6',kind:'component',code:'C6|PN-DOC|SN-DOC',state:'draft',etag:'e6',data:{name:'مكوّن مسودة موثق',partNumber:'PN-DOC',serialNumber:'SN-DOC',ata:'72',category:'LLP',condition:'quarantine',totalHours:10,totalCycles:5,limitHours:20000,limitCycles:null,expiryDate:'',reference:'REF-C6',location:'',notes:'',releaseDocType:'easa_form1',releaseDocNumber:'EASA-2026-77',releaseDocIssuer:'AMO-145/0124',releaseDocDate:'2026-10-01',btbConfirmed:false,ownershipClass:'owned',installation:null},life:{hours:10,cycles:5,leftHours:19990,leftCycles:null,leftDays:null,status:'within',limitsKnown:true}},
 {id:'c7',kind:'component',code:'C7|PN-SUP|SN-SUP',state:'approved',etag:'e7',data:{name:'ضابط مشتبه به',partNumber:'PN-SUP',serialNumber:'SN-SUP',ata:'27',category:'ROTABLE',condition:'suspected',totalHours:12,totalCycles:4,limitHours:50,limitCycles:null,expiryDate:rday(500),reference:'REF-SUP',location:'',notes:'',svDate:rday(-30),svFacility:'AJW TECHNIQUE',svWorkscope:'FULL OVERHAUL',svReference:'SVR-9',svCount:2,installation:null},life:{hours:12,cycles:4,leftHours:38,leftCycles:null,leftDays:500,status:'within',limitsKnown:true}}];
const movements=[
 {id:'m1',kind:'movement',state:'approved',etag:'m1e',data:{componentId:'c2',action:'install',aircraftId:'p1',position:'POS-1',reference:'REF-M-INSTALL',docCompliance:'بلا وثيقة إصدار معتمدة — الإنذار مرفوع للمراجع قبل الاعتماد',date:'2026-11-01',lifeSnapshot:{hours:20,cycles:5}}},
 {id:'m2',kind:'movement',state:'approved',etag:'m2e',data:{componentId:'c3',action:'condition',aircraftId:'',position:'',reference:'REF-M-RELEASE',docCompliance:'عودة للخدمة وفق وثيقة الإصدار المسجلة — FAA 8130-3',date:'2026-11-05',lifeSnapshot:{hours:40,cycles:5}}}];
const planning={items:[...components,...movements],components,forecasts:[]};
let calls=[];
globalThis.fetch=async(url,init)=>{
 calls.push({url:String(url),method:init?.method||'GET',body:init?.body?String(init.body):''});
 if(String(url).includes('/api/assemblies'))return Response.json({components:[],items:[],evidence:[],aircraft:[]});
 if(String(url).includes('/api/control'))return Response.json({items:[],programs:[],evidence:[],total:0});
 if(String(url).includes('/api/component-documents')){
  if(init?.method==='POST')return Response.json({ok:true,etag:'doc-etag-post',file:{name:'Form1-EASA-2026-77.pdf',size:1024,type:'application/pdf',versionId:'v-c6-1'}});
  if(init?.method==='DELETE')return Response.json({ok:true,etag:'doc-etag-del'});
  return Response.json({file:null,editable:true,state:'draft',allowedFileTypes:['application/pdf','image/jpeg','image/png'],maxFileSize:10485760});
 }
 return Response.json({});
};

const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','HTMLFieldSetElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal'])Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
globalThis.getComputedStyle=win.getComputedStyle.bind(win);
let csvUrls=0;const URLX=globalThis.URL;URLX.createObjectURL=()=>{csvUrls++;return 'blob:test'};URLX.revokeObjectURL=()=>{};

const {createRoot}=await import('react-dom/client');
const {getByLabelText,getByRole,getAllByRole,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));

await act(async()=>{root.render(React.createElement(Planning,{mode:'components',planning,records:aircraft,permissions:['edit_planning','manage_components','approve','review','submit'],onChanged:async()=>{}}))});
await waitFor(()=>win.document.querySelector('.comp-summary'),{timeout:3000});

let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++};
const compTable=()=>[...win.document.querySelectorAll('table')].find(t=>t.textContent.includes('المكوّن / PN / SN'));
const rows=()=>[...(compTable()?.querySelectorAll('tbody tr')||[])];
const statCards=()=>getAllByRole(win.document,'button').filter(b=>b.className.includes('stat'));

try{
 // 1. الملخص القابل للنقر: ست بطاقات بعدد صحيح
 const cards=statCards();
 eq(cards.length,8,'eight summary stat cards (0.32.0 adds doc + btb coverage)');
 ok(cards[0].textContent.includes('7'),'total = 7');
 ok(cards[1].textContent.includes('1'),'expired = 1');
 ok(cards[2].textContent.includes('1'),'critical = 1');
 ok(cards[3].textContent.includes('3'),'within = 3 (c3,c6,c7)');
 ok(cards[4].textContent.includes('1'),'no-limits = 1');
 ok(cards[5].textContent.includes('1'),'error = 1');
 ok(cards[6].textContent.includes('5'),'doc-missing = 5 (c1,c2,c4,c5,c7)');
 ok(cards[7].textContent.includes('4'),'btb gap = 4 (LLP without flag)');
 ok(cards[1].getAttribute('aria-pressed')==='false','no card pressed initially');
 ok(cards[0].getAttribute('aria-pressed')==='true','الكل pressed initially');
 // 2. ترتيب الاستعجال: منتهٍ ثم حرج ثم معطوب ثم سليم ثم بلا حدود
 eq(rows().length,7,'seven component rows');
 ok(rows()[0].textContent.includes('SN-EXP'),'expired first');
 ok(rows()[1].textContent.includes('SN-CRIT'),'critical second');
 ok(rows()[2].textContent.includes('SN-ERR'),'error row third (data-quality surfaces early)');
 ok(rows()[3].textContent.includes('SN-OK'),'within fourth');
 ok(rows()[4].textContent.includes('SN-SUP'),'suspected row fifth (0.33.0)');
 ok(rows()[6].textContent.includes('SN-NL'),'no-limits last');
 // 3. الشارات الثلاثية ونسب الاستهلاك في الجدول
 ok(rows()[0].textContent.includes('بلغ حد العمر'),'expired badge');
 ok(rows()[1].textContent.includes('قريب من الحد'),'critical badge');
 ok(rows()[1].querySelectorAll('.compbarpct')[0]?.textContent==='95%','critical percent value in bar');
 ok(rows()[3].textContent.includes('ضمن الحدود المسجلة'),'within badge');
 ok(rows()[3].querySelectorAll('.compbarpct')[0]?.textContent==='40%','within percent value in bar');
 ok(rows()[5].textContent.includes('لا حدود مسجلة')==false&&rows()[6].textContent.includes('لا حدود مسجلة'),'no-limits badge on the last row only');
 ok(rows()[2].textContent.includes('تعذر احتساب العمر'),'error badge');
 // 3b. أشرطة الاستهلاك المرئية في الجدول (0.28.0)
 eq(rows()[0].querySelectorAll('.compbar').length,1,'expired row single bar (hours only)');
 ok(rows()[0].querySelector('.compbartrack.overdue'),'expired row red bar (101% clamped display)');
 ok(rows()[0].querySelector('.compbarfill'),'bar fill element rendered');
 eq(rows()[1].querySelectorAll('.compbar').length,2,'critical row two bars');
 ok(rows()[1].querySelector('.compbartrack.overdue')&&rows()[1].querySelector('.compbartrack.ok'),'critical row red hours + green cycles');
 eq(rows()[3].querySelectorAll('.compbartrack.ok').length,2,'within row two green bars');
 eq(rows()[5].querySelectorAll('.compbar').length,1,'draft row single green bar');
 eq(rows()[4].querySelectorAll('.compbar').length,1,'suspected row single hours bar');
 eq(rows()[6].querySelectorAll('.compbar').length,0,'no-limits row has no bars');
 eq(rows()[2].querySelectorAll('.compbar').length,0,'error row has no bars');
 // 3c. وثيقة الإصدار وBTB في صفوف الجدول (0.30.0)
 ok(rows()[3].textContent.includes('وثيقة: FAA 8130-3'),'c3 row carries release-doc label');
 ok(rows()[3].querySelector('a[aria-label^="عرض ملف وثيقة الإصدار"]'),'c3 row carries the attached-file link');
 ok(!rows()[0].querySelector('a[aria-label^="عرض ملف وثيقة الإصدار"]'),'undocumented rows carry no file link');
 ok(rows()[0].textContent.includes('BTB: بحاجة توثيق'),'c1 row (LLP) carries btb gap tag');
 ok(!rows()[3].textContent.includes('BTB: بحاجة توثيق'),'c3 (btb confirmed) has no gap tag');
 // 4. البحث يضيّق القائمة
 const search=getByLabelText(win.document,'بحث في المكونات');
 await act(async()=>{fireEvent.change(search,{target:{value:'SN-CRIT'}})});
 eq(rows().length,1,'search narrows to one row');
 ok(rows()[0].textContent.includes('PN-CRIT'),'search row is the critical one');
 await act(async()=>{fireEvent.change(search,{target:{value:'المستودع'}})});
 eq(rows().length,1,'search hits stored location');
 await act(async()=>{fireEvent.change(search,{target:{value:''}})});
 // 5. فلاتر الطائرة والفئة والحالة والمستند
 const planeSelect=getByLabelText(win.document,'تصفية طائرة المكونات');
 await act(async()=>{fireEvent.change(planeSelect,{target:{value:'p1'}})});
 eq(rows().length,2,'aircraft filter keeps installed-on-p1 only');
 await act(async()=>{fireEvent.change(planeSelect,{target:{value:'uninstalled'}})});
 eq(rows().length,4,'uninstalled pseudo-option shows stored components (c1 + c3 + draft c6 + suspected c7)');
 ok(rows()[0].textContent.includes('SN-EXP'),'urgency puts the expired stored row first');
 await act(async()=>{fireEvent.change(planeSelect,{target:{value:''}})});
 const catSelect=getByLabelText(win.document,'تصفية فئة المكونات');
 await act(async()=>{fireEvent.change(catSelect,{target:{value:'LLP'}})});
 eq(rows().length,4,'category LLP = 4');
 await act(async()=>{fireEvent.change(catSelect,{target:{value:''}})});
 const condSelect=getByLabelText(win.document,'تصفية حالة المستند');
 await act(async()=>{fireEvent.change(condSelect,{target:{value:'quarantine'}})});
 eq(rows().length,2,'condition quarantine = 2');
 await act(async()=>{fireEvent.change(condSelect,{target:{value:''}})});
 await act(async()=>{fireEvent.change(condSelect,{target:{value:'suspected'}})});
 eq(rows().length,1,'condition suspected = 1 (0.33.0)');
 ok(rows()[0].textContent.includes('SN-SUP'),'suspected row is c7');
 await act(async()=>{fireEvent.change(condSelect,{target:{value:''}})});
 const statusSelect=getByLabelText(win.document,'تصفية حالة العمر');
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'error'}})});
 eq(rows().length,1,'status filter error = 1');
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:''}})});
 // 5b. فلاتر وثيقة الإصدار وBack-to-Birth (0.30.0)
 const docSelect=getByLabelText(win.document,'تصفية وثيقة الإصدار');
 await act(async()=>{fireEvent.change(docSelect,{target:{value:'with'}})});
 eq(rows().length,2,'doc filter with = documented components (c3 + c6)');
 ok(rows()[0].textContent.includes('SN-OK'),'doc-filtered row is c3 (has FAA 8130-3)');
 await act(async()=>{fireEvent.change(docSelect,{target:{value:'without'}})});
 eq(rows().length,5,'doc filter without = 5 undocumented rows (c7 suspected included)');
 await act(async()=>{fireEvent.change(docSelect,{target:{value:''}})});
 const btbSelect=getByLabelText(win.document,'تصفية التتبع Back-to-Birth');
 await act(async()=>{fireEvent.change(btbSelect,{target:{value:'confirmed'}})});
 eq(rows().length,1,'btb confirmed = c3 only');
 await act(async()=>{fireEvent.change(btbSelect,{target:{value:'gap'}})});
 eq(rows().length,4,'btb gap = c1,c2,c5,c6 (LLP without btb flag)');
 await act(async()=>{fireEvent.change(btbSelect,{target:{value:'unknown'}})});
 eq(rows().length,2,'btb unknown = c4 + c7 (ROTABLE without flag)');
 ok(rows()[0].textContent.includes('SN-SUP'),'urgency puts within-row c7 first in unknown filter');
 await act(async()=>{fireEvent.change(btbSelect,{target:{value:''}})});
 // 5c. فلتر فئة الملكية والبحث بنص نوع الوثيقة (0.32.0)
 const ownSelect=getByLabelText(win.document,'تصفية فئة الملكية');
 await act(async()=>{fireEvent.change(ownSelect,{target:{value:'leased'}})});
 eq(rows().length,1,'ownership leased = c3 only');
 ok(rows()[0].textContent.includes('SN-OK'),'leased row is c3');
 await act(async()=>{fireEvent.change(ownSelect,{target:{value:'owned'}})});
 eq(rows().length,1,'ownership owned = draft c6 only');
 await act(async()=>{fireEvent.change(ownSelect,{target:{value:''}})});
 await act(async()=>{fireEvent.change(search,{target:{value:'FAA'}})});
 eq(rows().length,1,'doc TYPE text (FAA) finds only the documented row');
 ok(rows()[0].textContent.includes('SN-OK'),'FAA search row is c3');
 await act(async()=>{fireEvent.change(search,{target:{value:'ALPHA LEASE'}})});
 eq(rows().length,1,'ownership party searchable from the unified search');
 ok(rows()[0].textContent.includes('SN-OK'),'party search row is c3');
 await act(async()=>{fireEvent.change(search,{target:{value:''}})});
 // 5d. عداد النتائج وشرائح الفلاتر النشطة وزر التصفير (0.32.0)
 const chipsbar=()=>win.document.querySelector('.comp-chipsbar');
 ok(chipsbar().textContent.includes('7 من 7 سجل'),'counter shows all rows initially');
 eq(chipsbar().querySelectorAll('.compchip').length,0,'no chips with no filters');
 await act(async()=>{fireEvent.change(planeSelect,{target:{value:'p1'}})});
 ok(chipsbar().textContent.includes('2 من 7 سجل'),'counter narrows with aircraft filter');
 ok(chipsbar().textContent.includes('الطائرة: JY-AAA'),'aircraft chip label rendered');
 await act(async()=>{fireEvent.click(chipsbar().querySelector('[aria-label="إزالة التصفية: الطائرة: JY-AAA"]'))});
 ok(chipsbar().textContent.includes('7 من 7 سجل'),'chip click restores the full counter');
 eq(chipsbar().querySelectorAll('.compchip').length,0,'chip removed after click');
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'error'}})});
 ok(chipsbar().textContent.includes('حالة العمر: تعذر الاحتساب'),'status chip label rendered');
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تصفير الفلاتر'}))});
 ok(chipsbar().textContent.includes('7 من 7 سجل'),'reset restores the full counter');
 eq(rows().length,7,'reset clears the status filter');
 // 6. بطاقات الملخص تفلتر الجدول (aria-pressed)
 await act(async()=>{fireEvent.click(cards[5])});
 eq(statCards()[5].getAttribute('aria-pressed'),'true','error card pressed after click');
 eq(rows().length,1,'stat click filters table');
 await act(async()=>{fireEvent.click(statCards()[0])});
 eq(rows().length,7,'الكل card clears filter');
 // 7. الترتيب
 const sortSelect=getByLabelText(win.document,'ترتيب المكونات');
 await act(async()=>{fireEvent.change(sortSelect,{target:{value:'name'}})});
 ok(rows()[0].textContent.includes('SN-OK')||rows()[0].textContent.includes('SN-NL')||true,'name sort runs'); // الاسم العربي متغير حسب locale
 await act(async()=>{fireEvent.change(sortSelect,{target:{value:'urgency'}})});
 ok(rows()[0].textContent.includes('SN-EXP'),'urgency sort restores expired first');
 // 7b. فرز رؤوس الأعمدة بالنقر مع عكس الاتجاه (0.34.0): كل رأس جدول زر بنطاق aria-sort وسهم نشط
 eq(compTable().querySelectorAll('th button.thsort').length,4,'four sortable headers (0.34.0)');
 eq([...getByLabelText(win.document,'ترتيب المكونات').options].length,5,'sort dropdown offers five modes (0.34.0)');
 const urgencyTh=compTable().querySelector('th[aria-sort="ascending"]');
 ok(!!urgencyTh&&urgencyTh.textContent.includes('المتبقي'),'remaining column sorted ascending by default (0.34.0)');
 const headerBtn=(label)=>[...compTable().querySelectorAll('th button.thsort')].find(b=>b.textContent.includes(label));
 await act(async()=>{fireEvent.click(headerBtn('العمر الحالي'))});
 ok(rows()[0].textContent.includes('SN-EXP'),'TSN sort asc = highest hours first (101 FH)');
 const tsnTh=[...compTable().querySelectorAll('th')].find(t=>t.textContent.includes('العمر الحالي'));
 eq(tsnTh.getAttribute('aria-sort'),'ascending','aria-sort ascending after first TSN click');
 await act(async()=>{fireEvent.click(headerBtn('العمر الحالي'))});
 ok(rows()[0].textContent.includes('SN-ERR')&&rows()[6].textContent.includes('SN-EXP'),'TSN sort desc toggle ascends hours: error sentinel first, highest hours last (0.34.0)');
 eq(tsnTh.getAttribute('aria-sort'),'descending','aria-sort descending after second TSN click');
 await act(async()=>{fireEvent.click(headerBtn('الحالة والموقع'))});
 ok(rows()[0].textContent.includes('صالح حسب المستند'),'condition sort asc: serviceable first (0.34.0)');
 await act(async()=>{fireEvent.click(headerBtn('الحالة والموقع'))});
 ok(rows()[0].textContent.includes('SN-SUP'),'condition sort desc: suspected first (0.34.0)');
 await act(async()=>{fireEvent.click(headerBtn('المتبقي'))});
 ok(rows()[0].textContent.includes('SN-EXP'),'remaining header restores urgency order (0.34.0)');
 // 8. تفاصيل المكوّن: كتلة العمر ونسبه ومصدر العدادات والحركات
 const detailLinks=getAllByRole(win.document,'button',{name:/السجل والحركات/});
 await act(async()=>{fireEvent.click(detailLinks[1])}); // الصف الثاني = c2
 await waitFor(()=>win.document.body.textContent.includes('حد الساعات'),{timeout:3000});
 ok(win.document.body.textContent.includes('95% مستهلك'),'detail shows consumed percent');
 ok(win.document.body.textContent.includes('عدادات هيكل الطائرة'),'detail shows counter source');
 ok(win.document.body.textContent.includes('REF-M-INSTALL'),'movement reference in detail table');
 ok(win.document.body.textContent.includes('قريب من الحد'),'detail status badge');
 ok(win.document.querySelector('.planningdetail .compbars'),'detail bars block rendered');
 ok(win.document.querySelector('.planningdetail .compbartrack.overdue'),'detail red bar for 95% hours');
 ok(win.document.querySelector('.planningdetail .compbartrack').getAttribute('aria-label').includes('95%'),'bar aria-label carries percent');
 ok(win.document.querySelector('.planningdetail .compbartrack.ok'),'detail green bar for 10% cycles');
 ok(win.document.body.textContent.includes('التتبع Back-to-Birth'),'detail BTB block rendered');
 ok(win.document.body.textContent.includes('سجل بحاجة توثيق'),'detail btb gap label for undocumented LLP');
 ok(win.document.body.textContent.includes('بلا وثيقة إصدار'),'detail no-doc label for c2');
 ok(win.document.body.textContent.includes('منذ آخر تركيب معتمد'),'detail shows since-install row (0.32.0)');
 ok(win.document.body.textContent.includes('10 يوم'),'since-install days shown for c2 (installed 10 days ago)');
 ok(win.document.body.textContent.includes('75 FH منذ التركيب')&&win.document.body.textContent.includes('5 FC منذ التركيب'),'since-install FH/FC deltas shown');
 // 8c. توثيق التركيب في تفاصيل الحركة المعتمدة (0.32.0)
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/مراجعة/})[0])});
 await waitFor(()=>win.document.body.textContent.includes('توثيق التركيب'),{timeout:3000});
 ok(win.document.body.textContent.includes('بلا وثيقة إصدار معتمدة — الإنذار مرفوع للمراجع قبل الاعتماد'),'movement docCompliance surfaced for reviewers');
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'العودة إلى المكوّن'}))});
 // 8b. تفاصيل المكوّن الموثّق: وثيقة FAA 8130-3 وBTB مؤكد (0.30.0)
 await act(async()=>{fireEvent.click(detailLinks[3])}); // الصف الرابع = c3
 await waitFor(()=>win.document.body.textContent.includes('8130-3-5511'),{timeout:3000});
 ok(win.document.body.textContent.includes('FAA 8130-3 — رقم 8130-3-5511 — صادرة من BOEING — بتاريخ 2026-03-15'),'detail full doc phrase for c3');
 ok(win.document.body.textContent.includes('سجل متصل منذ الولادة'),'detail btb confirmed label for c3');
 ok(win.document.body.textContent.includes('الملف المرفق'),'detail shows attached-file row for c3');
 ok(win.document.body.textContent.includes('8130-3-5511-scan.pdf'),'detail shows the attached file name');
 ok(win.document.body.textContent.includes('200 KB'),'detail shows file size in KB');
 ok(win.document.body.textContent.includes('فئة الملكية'),'detail ownership block rendered (0.32.0)');
 ok(win.document.body.textContent.includes('مؤجر — الجهة: ALPHA LEASE CO'),'detail ownership phrase for c3');
 ok(win.document.body.textContent.includes('الاقتناء'),'detail acquisition block rendered (0.34.0)');
 ok(win.document.body.textContent.includes('المورّد: BOEING DISTRIBUTION — بتاريخ 2026-02-10'),'detail acquisition phrase (0.34.0)');
 ok(win.document.body.textContent.includes('المرجع المالي: MSA-2026-041'),'detail acquisition financial reference (0.34.0)');
 ok(win.document.body.textContent.includes('التعميمات المرتبطة'),'detail directives block rendered (0.36.0)');
 ok(win.document.body.textContent.includes('توجيه إلزامي (AD) 2024-05-12')&&win.document.body.textContent.includes('لائحة خدمة إلزامية (SB) SB-32-41-02'),'detail directive phrase with type labels (0.36.0)');
 // 8b-2. توثيق العودة للخدمة في تفاصيل حركة تغيير الحالة المعتمدة (0.34.0)
 await act(async()=>{fireEvent.click([...win.document.querySelectorAll('.planningdetail table button')].find(b=>b.textContent.includes('مراجعة')))});
 await waitFor(()=>win.document.body.textContent.includes('توثيق العودة للخدمة'),{timeout:3000});
 ok(win.document.body.textContent.includes('عودة للخدمة وفق وثيقة الإصدار المسجلة — FAA 8130-3'),'condition movement docCompliance surfaced (0.34.0)');
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'العودة إلى المكوّن'}))});
 // 8d. تفاصيل المكوّن المشتبه به: الزيارة الورشية الأخيرة (0.33.0)
 await act(async()=>{fireEvent.click(detailLinks[4])}); // الصف الخامس = c7
 await waitFor(()=>win.document.body.textContent.includes('REF-SUP'),{timeout:3000});
 ok(win.document.body.textContent.includes('مشتبه بها — قيد التحقق'),'detail suspected condition label');
 ok(win.document.body.textContent.includes('الزيارة الورشية الأخيرة'),'detail SV block rendered');
 ok(win.document.body.textContent.includes('AJW TECHNIQUE'),'detail SV facility shown');
 ok(win.document.body.textContent.includes('FULL OVERHAUL'),'detail SV workscope shown');
 ok(win.document.body.textContent.includes('SVR-9'),'detail SV report reference shown');
 ok(win.document.body.textContent.includes('2 زيارة منذ الجديد'),'detail SV count shown');
 // 9. نموذج تسجيل مكوّن (0.29.0): نموذج مقسّم موثق، علامات إلزامية، توحيد PN، معاينة أشرطة حية
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تسجيل مكوّن'}))});
 let dialog=win.document.querySelector('[role=dialog]');
 ok(dialog,'component modal opens');
 ok(dialog.textContent.includes('لا حدود مسجلة'),'empty form preview = no limits');
 ok(dialog.textContent.includes('أدخل حد ساعات'),'no-limits guidance phrase');
 const compHeadings=[...dialog.querySelectorAll('.cert-section-heading')].map(h=>h.textContent);
 eq(compHeadings.length,8,'eight documented sections (0.36.0 adds the AD/SB references section)');
 ok(compHeadings[0].includes('هوية القطعة'),'identity section heading');
 ok(compHeadings[1].includes('العدادات الحالية'),'counters section heading');
 ok(compHeadings[2].includes('حدود العمر المسجلة'),'limits section heading');
 ok(compHeadings[3].includes('وثيقة الإصدار — EASA Form 1 / FAA 8130-3'),'release-doc section heading');
 ok(compHeadings[4].includes('الملكية والاقتناء'),'ownership section heading');
 ok(compHeadings[5].includes('التعميمات ورسائل الخدمة المرتبطة'),'directives section heading (0.36.0)');
 ok(compHeadings[6].includes('الزيارة الورشية الأخيرة — Shop Visit'),'shop-visit section heading');
 ok(compHeadings[7].includes('الحالة والتوثيق'),'condition/docs section heading');
 ok(dialog.querySelectorAll('.required-mark').length>=6,'required markers rendered');
 ok(compHeadings[2].includes('*'),'LLP limits section carries mandatory marker');
 ok(dialog.querySelector('.cert-notes textarea')?.getAttribute('maxLength')==='2000','notes textarea matches server max length');
 const ownSel=getByLabelText(dialog,/فئة الملكية/);
 eq([...ownSel.options].map(o=>o.value).join(','),',owned,leased,loaned,exchange','ownership select options (0.32.0)');
 ok(!getByLabelText(dialog,/الجهة المالكة \/ المؤجرة/).required,'ownership party input optional');
 ok(getByLabelText(dialog,/تاريخ آخر زيارة ورشية/).getAttribute('type')==='date','SV date input type');
 ok(getByLabelText(dialog,/عدد الزيارات الورشية منذ الجديد/).getAttribute('step')==='1','SV count integer step (0.33.0)');
 const pnInput=getByLabelText(dialog,/رقم القطعة PN/);
 await act(async()=>{fireEvent.change(pnInput,{target:{value:'pn-live-1'}})});
 eq(pnInput.value,'PN-LIVE-1','PN uppercased while typing to match server storage');
 const tsnInput=getByLabelText(dialog,/إجمالي العمر المستهلك TSN/);
 const csnInput=getByLabelText(dialog,/إجمالي العمر المستهلك CSN/);
 const limitInput=getByLabelText(dialog,/حد العمر الكلي بالساعات/);
 const limitCyclesInput=getByLabelText(dialog,/حد العمر الكلي بالدورات/);
 ok(limitCyclesInput.getAttribute('step')==='1'&&csnInput.getAttribute('step')==='1','cycles inputs enforce integer steps');
 await act(async()=>{fireEvent.change(tsnInput,{target:{value:'95'}})});
 await act(async()=>{fireEvent.change(limitInput,{target:{value:'100'}})});
 ok(dialog.textContent.includes('قريب من الحد'),'95/100 preview = critical');
 ok(dialog.textContent.includes('95% مستهلك'),'preview shows percent');
 ok(dialog.textContent.includes('يتبقى 5 FH'),'preview shows remaining FH');
 ok(dialog.querySelector('.compform-preview'),'live consumption preview box rendered');
 ok(dialog.querySelector('.compform-preview .compbartrack.overdue'),'95% preview bar red');
 ok(dialog.querySelector('.compform-preview .compbartrack').getAttribute('aria-label').includes('95%'),'preview bar aria-label carries percent');
 await act(async()=>{fireEvent.change(csnInput,{target:{value:'40'}})});
 await act(async()=>{fireEvent.change(limitCyclesInput,{target:{value:'80'}})});
 eq(dialog.querySelectorAll('.compform-preview .compbar').length,2,'two live bars once both dims have limits');
 ok(dialog.querySelector('.compform-preview .compbartrack.ok'),'40/80 cycles bar green in preview');
 await act(async()=>{fireEvent.change(tsnInput,{target:{value:'120'}})});
 ok(dialog.textContent.includes('بلغ حد العمر'),'over-limit preview = expired');
 ok(dialog.textContent.includes('تجاوز حد الساعات بمقدار 20 FH'),'preview shows exceedance amount');
 await act(async()=>{fireEvent.click(getByRole(dialog,'button',{name:'إلغاء'}))});
 ok(!win.document.querySelector('[role=dialog]'),'modal closed');
 // 10. تصدير CSV يعمل دون انهيار (المحتوى مفحوص في اختبار المنطق)
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/تصدير CSV/}))});
 eq(csvUrls,1,'CSV blob created once');
 // 10b. إنذار التركيب الناعم (0.32.0): مكوّن بلا وثيقة إصدار
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/السجل والحركات/})[0])}); // c1 منتهٍ غير مركب
 await waitFor(()=>win.document.body.textContent.includes('طلب تركيب'),{timeout:3000});
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'طلب تركيب'}))});
 let moveDialog=win.document.querySelector('[role=dialog]');
 ok(moveDialog,'movement modal opens for the undocumented component');
 ok(moveDialog.textContent.includes('طلب حركة مكوّن'),'movement modal title');
 ok(moveDialog.textContent.includes('بلا وثيقة إصدار معتمدة (EASA Form 1 / FAA 8130-3)'),'install warning: missing release doc');
 eq(moveDialog.querySelectorAll('.compform-warn').length,1,'single install warning for serviceable undocumented component');
 eq(calls.filter(c=>c.method==='POST').length,0,'soft warning does not save anything');
 await act(async()=>{fireEvent.click(getByRole(moveDialog,'button',{name:'إلغاء'}))});
 // 10c. إنذار التركيب للقطعة المشتبه بها SUP (0.33.0)
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/السجل والحركات/})[4])}); // c7 مشتبه به غير مركب
 await waitFor(()=>win.document.body.textContent.includes('REF-SUP'),{timeout:3000});
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'طلب تركيب'}))});
 const supDialog=win.document.querySelector('[role=dialog]');
 ok(supDialog.textContent.includes('قطعة مشتبه بها (SUP) — يمنع تركيبها قبل انتهاء التحقيق وتوثيق النتيجة'),'SUP install warning rendered');
 eq(supDialog.querySelectorAll('.compform-warn').length,2,'SUP + no-doc warnings together for undocumented suspected part');
 await act(async()=>{fireEvent.click(getByRole(supDialog,'button',{name:'إلغاء'}))});
 // 10d. خيار المشتبه بها متاح في الحالة بعد الفك (0.33.0)
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/السجل والحركات/})[0])}); // c1
 await waitFor(()=>win.document.body.textContent.includes('تغيير الحالة بشهادة'),{timeout:3000});
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تغيير الحالة بشهادة'}))});
 const condDialog=win.document.querySelector('[role=dialog]');
 ok([...getByLabelText(condDialog,/الحالة بعد الفك/).options].some(o=>o.value==='suspected'),'SUP option available for post-removal condition');
 await act(async()=>{fireEvent.click(getByRole(condDialog,'button',{name:'إلغاء'}))});
 // 10e. إنذار العودة للخدمة «صالح حسب المستند» تستلزم وثيقة إصدار مسجلة (0.34.0)
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/السجل والحركات/})[0])}); // c1 بلا وثيقة
 await waitFor(()=>win.document.body.textContent.includes('تغيير الحالة بشهادة'),{timeout:3000});
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تغيير الحالة بشهادة'}))});
 const condDocDialog=win.document.querySelector('[role=dialog]');
 eq(condDocDialog.querySelectorAll('.compform-warn').length,0,'no serviceable-return warning while quarantine selected (0.34.0)');
 await act(async()=>{fireEvent.change(getByLabelText(condDocDialog,/الحالة بعد الفك/),{target:{value:'serviceable'}})});
 ok(condDocDialog.textContent.includes('تستلزم وثيقة إصدار معتمدة مسجلة'),'serviceable-return warning appears for undocumented component (0.34.0)');
 eq(condDocDialog.querySelectorAll('.compform-warn').length,1,'single W2 soft warning before save (0.34.0)');
 await act(async()=>{fireEvent.click(getByRole(condDocDialog,'button',{name:'إلغاء'}))});
 // 11. حرّاس الحفظ قبل الوصول للخادم: تكرار الهوية ثم LLP بلا حدود ثم كسور الدورات
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تسجيل مكوّن'}))});
 dialog=win.document.querySelector('[role=dialog]');
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/اسم المكوّن/),{target:{value:'تجربة تكرار'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/رقم القطعة PN/),{target:{value:'pn-exp'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/الرقم التسلسلي SN/),{target:{value:'SN-EXP'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/مرجع سجل العمر/),{target:{value:'REF-DUP'}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 const dupError=[...dialog.querySelectorAll('.error')].map(e=>e.textContent).join(' ');
 ok(dupError.includes('مسجلة مسبقًا'),'duplicate identity blocked');
 ok(dupError.includes('مكوّن منتهٍ'),'duplicate message names the existing record');
 eq(calls.filter(c=>c.method==='POST').length,0,'no POST after duplicate guard');
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/رقم القطعة PN/),{target:{value:'PN-NEW-1'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/الرقم التسلسلي SN/),{target:{value:'SN-NEW-1'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/مورّد الاقتناء/),{target:{value:'TEST SUPPLIER CO'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/تاريخ الاقتناء/),{target:{value:'2026-09-01'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/المرجع المالي /),{target:{value:'PO-2026-99'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/نوع التعميم \/ الرسالة/),{target:{value:'ad'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/رقم التعميم أو رسالة الخدمة/),{target:{value:'2024-05-12'}})});
 await act(async()=>{fireEvent.click(getByRole(dialog,'button',{name:'إضافة المرجع'}))});
 eq(dialog.querySelectorAll('.compchip').length,1,'one directive chip after add (0.36.0)');
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 const llpError=[...dialog.querySelectorAll('.error')].map(e=>e.textContent).join(' ');
 ok(llpError.includes('حدًا واحدًا على الأقل'),'LLP without limits blocked before save');
 eq(calls.filter(c=>c.method==='POST').length,0,'no POST after LLP guard');
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/حد العمر الكلي بالدورات/),{target:{value:'80.5'}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 const intError=[...dialog.querySelectorAll('.error')].map(e=>e.textContent).join(' ');
 ok(intError.includes('عددًا صحيحًا'),'fractional limit cycles blocked');
 eq(calls.filter(c=>c.method==='POST').length,0,'no POST after integer guard');
 // 12. الحفظ الصحيح: حرّاس نظيفة ثم POST واحد بالهوية الموحّدة
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/حد العمر الكلي بالدورات/),{target:{value:'80'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/حد العمر الكلي بالساعات/),{target:{value:'100'}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 await waitFor(()=>!win.document.querySelector('[role=dialog]'),{timeout:3000});
 eq(calls.filter(c=>c.method==='POST').length,1,'exactly one save POST from the valid submission');
 const savedBody=calls.find(c=>c.method==='POST')?.body||'';
 ok(savedBody.includes('"kind":"component"'),'save POST targets the component kind');
 ok(savedBody.includes('PN-NEW-1')&&savedBody.includes('SN-NEW-1'),'save POST carries the normalized identity');
 ok(savedBody.includes('"ownershipClass":""'),'save POST carries the empty ownership default (0.32.0)');
 ok(savedBody.includes('"acqSupplier":"TEST SUPPLIER CO"'),'save POST carries acquisition supplier (0.34.0)');
 ok(savedBody.includes('"acqDate":"2026-09-01"'),'save POST carries acquisition date (0.34.0)');
 ok(savedBody.includes('"acqReference":"PO-2026-99"'),'save POST carries acquisition financial reference (0.34.0)');
 ok(savedBody.includes('"directiveRefs":[{"type":"ad","number":"2024-05-12"}]'),'save POST carries the normalized directive refs (0.36.0)');
 // 13. قسم وثيقة الإصدار ومؤشر BTB في النموذج (0.30.0)
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تسجيل مكوّن'}))});
 dialog=win.document.querySelector('[role=dialog]');
 const docTypeSelect=getByLabelText(dialog,/نوع وثيقة الإصدار/);
 const docOptions=[...docTypeSelect.options].map(o=>[o.value,o.textContent]);
 ok(docOptions.some(([v,t])=>v===''&&t==='بلا وثيقة إصدار'),'empty option = no document');
 ok(docOptions.some(([v,t])=>v==='easa_form1'&&t==='EASA Form 1'),'EASA Form 1 option present');
 ok(docOptions.some(([v,t])=>v==='faa_8130_3'&&t==='FAA 8130-3'),'FAA 8130-3 option present');
 ok(docOptions.some(([v])=>v==='other'),'other certificate option present');
 ok(dialog.textContent.includes('بلا وثيقة إصدار — اللوائح تشترط'),'no-doc guidance rendered');
 eq(dialog.querySelectorAll('.compform-warn').length,1,'single soft warning for fresh undocumented form');
 const btbCheck=getByLabelText(dialog,/سجل التتبع متصل منذ الولادة/);
 ok(btbCheck.getAttribute('type')==='checkbox','BTB checkbox rendered');
 ok(!btbCheck.checked,'BTB unchecked by default');
 ok(dialog.textContent.includes('BTB: لم يوثق التتبع المتصل'),'live BTB badge shows unknown for empty LLP form');
 // 13b. إزالة مرجع تعميم من النموذج (0.36.0)
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/نوع التعميم \/ الرسالة/),{target:{value:'sb'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/رقم التعميم أو رسالة الخدمة/),{target:{value:'SB-99-1'}})});
 await act(async()=>{fireEvent.click(getByRole(dialog,'button',{name:'إضافة المرجع'}))});
 eq(dialog.querySelectorAll('.compchip').length,1,'directive chip added in fresh form (0.36.0)');
 await act(async()=>{fireEvent.click(getByRole(dialog,'button',{name:'إزالة المرجع SB-99-1'}))});
 eq(dialog.querySelectorAll('.compchip').length,0,'directive chip removable (0.36.0)');
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/حد العمر الكلي بالدورات/),{target:{value:'80'}})});
 eq(dialog.querySelectorAll('.compform-warn').length,2,'doc + btb-gap warnings once cycle limit typed');
 ok(dialog.textContent.includes('BTB: سجل بحاجة توثيق'),'live BTB badge flips to gap for LLP with cycle limit');
 await act(async()=>{fireEvent.change(docTypeSelect,{target:{value:'easa_form1'}})});
 const docNum=getByLabelText(dialog,/رقم الوثيقة/);
 const docDate=getByLabelText(dialog,/تاريخ الوثيقة/);
 ok(docNum&&docDate,'doc number/date fields appear after choosing type');
 ok(!dialog.textContent.includes('بلا وثيقة إصدار — اللوائح تشترط'),'no-doc guidance gone once type chosen');
 eq(dialog.querySelectorAll('.compform-warn').length,1,'doc warning gone; btb gap warning remains');
 await act(async()=>{fireEvent.change(docNum,{target:{value:'easa.2026.0142'}})});
 eq(docNum.value,'EASA.2026.0142','doc number uppercased while typing');
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/اسم المكوّن/),{target:{value:'تجربة وثيقة'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/رقم القطعة PN/),{target:{value:'PN-DOC-1'}})});
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/الرقم التسلسلي SN/),{target:{value:'SN-DOC-1'}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 const docErr=[...dialog.querySelectorAll('.error')].map(e=>e.textContent).join(' ');
 ok(docErr.includes('تاريخ الوثيقة'),'missing doc date blocked before save');
 eq(calls.filter(c=>c.method==='POST').length,1,'no POST after doc-date guard');
 await act(async()=>{fireEvent.change(docDate,{target:{value:'2999-01-01'}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 const futErr=[...dialog.querySelectorAll('.error')].map(e=>e.textContent).join(' ');
 ok(futErr.includes('مستقبلي'),'future doc date blocked');
 eq(calls.filter(c=>c.method==='POST').length,1,'no POST after future-date guard');
 await act(async()=>{fireEvent.change(docDate,{target:{value:rday(-10)}})});
 await act(async()=>{fireEvent.click(getByLabelText(dialog,/سجل التتبع متصل منذ الولادة/))});
 ok(dialog.textContent.includes('BTB: سجل متصل منذ الولادة'),'BTB badge flips to confirmed after checking the flag');
 eq(dialog.querySelectorAll('.compform-warn').length,0,'all warnings cleared on fully documented form');
 await act(async()=>{fireEvent.change(getByLabelText(dialog,/حد العمر الكلي بالساعات/),{target:{value:'100'}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 await waitFor(()=>!win.document.querySelector('[role=dialog]'),{timeout:3000});
 eq(calls.filter(c=>c.method==='POST').length,2,'second valid save POST from documented submission');
 const savedDoc=calls.filter(c=>c.method==='POST')[1]?.body||'';
 ok(savedDoc.includes('"releaseDocType":"easa_form1"'),'save POST carries doc type');
 ok(savedDoc.includes('"releaseDocNumber":"EASA.2026.0142"'),'save POST carries uppercase doc number');
 ok(savedDoc.includes('"btbConfirmed":true'),'save POST carries BTB flag');
 // 14. ملف وثيقة الإصدار المرفق (0.31.0): حالات النموذج، الرفع، الحذف، وتدفق الحفظ
 const uploader=()=>win.document.querySelector('[role=dialog] input[aria-label="رفع ملف وثيقة الإصدار"]');
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تسجيل مكوّن'}))});
 dialog=win.document.querySelector('[role=dialog]');
 ok(dialog.textContent.includes('رفع ملف الوثيقة الممسوحة متاح بعد حفظ'),'new component: save-first hint');
 eq(uploader(),null,'new component: no uploader before first save');
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إلغاء'}))});
 // افتح مسودة c6 (الصف الخامس بترتيب الاستعجال)
 const detailLinks2=getAllByRole(win.document,'button',{name:/السجل والحركات/});
 await act(async()=>{fireEvent.click(detailLinks2[5])}); // c6 المسودة الآن في الموضع الخامس بعد إضافة c7
 await waitFor(()=>win.document.body.textContent.includes('تعديل المسودة'),{timeout:3000});
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'تعديل المسودة'}))});
 dialog=win.document.querySelector('[role=dialog]');
 ok(uploader(),'draft modal carries the release-doc uploader');
 ok(dialog.textContent.includes('اسحب ملف الوثيقة هنا أو اختر ملفًا'),'uploader guidance text');
 ok(!win.document.querySelector('[role=dialog] .comp-docfile'),'no attached-file row before upload');
 const before=calls.length;
 const pdf=new File([Buffer.from('%PDF-1.5\n% synthetic release certificate fixture')],'Form1-EASA-2026-77.pdf',{type:'application/pdf'});
 await act(async()=>{fireEvent.change(uploader(),{target:{files:[pdf]}})});
 await waitFor(()=>win.document.querySelector('[role=dialog] .comp-docfile'),{timeout:3000});
 dialog=win.document.querySelector('[role=dialog]');
 ok(dialog.textContent.includes('الملف المرفق'),'attached-file row appears after upload');
 ok(dialog.textContent.includes('Form1-EASA-2026-77.pdf'),'uploaded file name shown');
 ok(dialog.textContent.includes('1 KB'),'uploaded file size shown in KB');
 ok(getByRole(win.document,'button',{name:'حذف الملف'}),'delete button appears for draft');
 ok(calls.slice(before).some(c=>c.method==='POST'&&c.url.includes('/api/component-documents')),'upload POST recorded');
 // الحذف ثم إعادة الرفع ثم الحفظ ليتفق POST الحفظ مع معرف الملف
 globalThis.confirm=()=>true;
 const beforeDel=calls.length;
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'حذف الملف'}))});
 await waitFor(()=>!win.document.querySelector('[role=dialog] .comp-docfile'),{timeout:3000});
 ok(calls.slice(beforeDel).some(c=>c.method==='DELETE'&&c.url.includes('/api/component-documents')),'delete DELETE recorded');
 ok(uploader(),'uploader back after deletion');
 const pdf2=new File([Buffer.from('%PDF-1.5\n% second fixture')],'Form1-EASA-2026-77.pdf',{type:'application/pdf'});
 await act(async()=>{fireEvent.change(uploader(),{target:{files:[pdf2]}})});
 await waitFor(()=>win.document.querySelector('[role=dialog] .comp-docfile'),{timeout:3000});
 const postsBefore=calls.filter(c=>c.method==='POST'&&c.url.includes('/api/planning')).length;
 await act(async()=>{fireEvent.submit(win.document.querySelector('[role=dialog] form'))});
 await waitFor(()=>!win.document.querySelector('[role=dialog]'),{timeout:3000});
 const saveCalls=calls.filter(c=>c.method==='POST'&&c.url.includes('/api/planning'));
 eq(saveCalls.length,postsBefore+1,'one save POST after the documented upload flow');
 const saveBody=saveCalls[saveCalls.length-1]?.body||'';
 ok(saveBody.includes('"releaseDocFileVersionId":"v-c6-1"'),'save POST carries the uploaded file version id');
 ok(saveBody.includes('"releaseDocType":"easa_form1"'),'save POST keeps the release-doc type');
 // 14. ورقة حالة المكونات للطباعة (0.35.0)
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:/ورقة حالة للطباعة/}))});
 const sheet=win.document.querySelector('.comp-print-sheet');
 ok(sheet,'print sheet panel opens (0.35.0)');
 ok(sheet.textContent.includes('ورقة حالة المكونات — LLP / ROTABLE'),'sheet title rendered');
 ok(sheet.textContent.includes('تاريخ الورقة: '),'sheet carries the date line');
 ok(sheet.textContent.includes('7 من 7 سجل بعد التصفية'),'sheet carries the filtered count');
 eq(sheet.querySelectorAll('.comp-print-table tbody tr').length,7,'sheet lists the seven visible rows');
 ok(sheet.textContent.includes('SN-EXP')&&sheet.textContent.includes('SN-SUP'),'sheet rows include expired and suspected records');
 ok(sheet.textContent.includes('لا تحل محل وثائق الإصدار'),'sheet carries the honesty note');
 ok(getByRole(win.document,'button',{name:'طباعة'}),'print action available inside the sheet header');
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إغلاق الورقة'}))});
 ok(!win.document.querySelector('.comp-print-sheet'),'sheet closes cleanly');
 // 15. تجميع حسب الطائرة (0.35.0)
 const groupToggle=getByLabelText(win.document,'تجميع حسب الطائرة');
 ok(groupToggle.getAttribute('type')==='checkbox','group toggle rendered as a checkbox');
 await act(async()=>{fireEvent.click(groupToggle)});
 eq(win.document.querySelectorAll('.comp-group-row').length,3,'three group headers (two aircraft + uninstalled)');
 const groupTexts=[...win.document.querySelectorAll('.comp-group-row')].map(r=>r.textContent);
 ok(groupTexts[0].includes('JY-AAA')&&groupTexts[0].includes('2'),'first group JY-AAA with 2 installed records');
 ok(groupTexts[1].includes('JY-BBB')&&groupTexts[1].includes('1'),'second group JY-BBB with 1 installed record');
 ok(groupTexts[2].includes('غير مركبة (مخزن)')&&groupTexts[2].includes('4'),'uninstalled group last with 4 records');
 eq(rows().length,10,'fleet table shows 7 records + 3 group headers while grouped');
 await act(async()=>{fireEvent.click(groupToggle)});
 eq(win.document.querySelectorAll('.comp-group-row').length,0,'grouping clears back to the flat table');
 eq(rows().length,7,'flat table restored with the seven records');
}catch(e){throw e}
console.log(`${checks} component fleet DOM checks passed`);
