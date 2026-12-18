// 0.58.0 — نموذج عقد الإيجار: إعادة محاذاة النموذج في أقسام موحّدة، الحقول
// الدولية الجديدة، وتحويل «الجهة المؤجرة» إلى قائمة منسدلة متزامنة مع تبويب
// «تهيئة النظام ← الجهات المؤجرة».
//
// هذا فحص DOM/CSS آلي بمكوّنات الإنتاج و CSS الإنتاج و API/SQLite حقيقية. يثبت
// بنية المحاذاة (رأس وتذييل ثابتان، جسم واحد قابل للتمرير بحشوة موحّدة، وكل
// حقل داخل قسم) وتزامن القائمة بعد حفظها من شاشة الإعدادات. ليس لقطة شاشة ولا
// قبول متصفح/Windows؛ التحقق البصري بالبكسل يبقى خطوة منفصلة.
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
await build({stdin:{contents:`export {rolePermissions} from './lib/permissions';export {GET as settingsView,POST as settingsWrite} from './app/api/settings/route';export {GET as leasing} from './app/api/leasing/route';export {GET as controls,POST as control} from './app/api/control/route';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.sites-runtime/lease-sync-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[bindings]});
const api=await import('../.sites-runtime/lease-sync-api.mjs');
await build({stdin:{contents:`export {default as Configuration} from './app/components/Configuration';export {default as Leasing} from './app/components/Leasing';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.sites-runtime/lease-sync-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react-dom','lucide-react']});
const {Configuration,Leasing}=await import('../.sites-runtime/lease-sync-ui.mjs');
const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
const {default:userEvent}=await import('@testing-library/user-event');
const root=createRoot(win.document.getElementById('root')),user=userEvent.setup({document:win.document,delay:null});
let actor='admin',writes=[],checks=0,changed=0;
const eq=(a,b,message)=>{assert.deepEqual(a,b,message);checks++},ok=(value,message)=>{assert(value,message);checks++};
const headers=who=>{globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'})};

globalThis.fetch=async(url,init={})=>{
 const request=new Request(new URL(String(url),'https://test.local'),{...init,headers:{origin:'https://test.local',...Object.fromEntries(new Headers(init?.headers))}});
 const path=new URL(request.url).pathname,method=(init.method||'GET').toUpperCase();
 headers(actor);
 if(path==='/api/settings'&&method==='GET')return api.settingsView(request);
 if(path==='/api/settings'){const body=await request.clone().json(),response=await api.settingsWrite(request);writes.push({path,body,status:response.status,result:await response.clone().json()});return response}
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
 // أقلّه جهة واحدة موجودة مسبقًا من شاشة الإعدادات.
 const initial=await f.call('admin','settingsWrite',{kind:'lessors',code:'list',data:{items:[{id:'custom_syn_a',label:'SYNTHETIC LEASING A',active:true}]},previousId:null});
 ok(initial.id);

 // ---- 1) تبويب «الجهات المؤجرة» في تهيئة النظام: عرض، إضافة، وحفظ فعلي.
 actor='admin';changed=0;writes=[];
 await act(async()=>root.render(React.createElement(Configuration,{fields:[],onChanged:async()=>{changed++}})));
 await settled();
 await click(getByRole(page(),'button',{name:'الجهات المؤجرة',exact:true}));
 const settingsPanel=getByRole(page(),'button',{name:'حفظ إصدار الإعداد',exact:true}).form;
 ok(settingsPanel,'settings form rendered');
 ok(page().textContent.includes('الجهات المؤجرة (Lessors) المتاحة في قائمة'),'lessor tab explanation');
 ok(page().textContent.includes('لا حذف — التعطيل فقط'),'no-delete rule stated');
 const rows=()=>[...page().querySelectorAll('.reasonrow')];
 eq(rows().length,1);
 eq(rows()[0].querySelector('input').value,'SYNTHETIC LEASING A');
 await click(getByRole(settingsPanel,'button',{name:'إضافة جهة جديدة',exact:true}));
 eq(rows().length,2);
 await change(rows()[1].querySelector('input'),'SYNTHETIC LEASING B');
 await click(getByRole(settingsPanel,'button',{name:'حفظ إصدار الإعداد',exact:true}));
 await waitFor(()=>assert.equal(writes.length,1));
 eq(writes[0].status,200);
 eq(writes[0].body.kind,'lessors');eq(writes[0].body.code,'list');
 eq(changed,1,'settings change notifies the shell');
 eq(rows().length,2);
 ok(page().textContent.includes('حُفظ الإعداد بإصدار جديد'));
 const storedSetting=JSON.parse((await f.db.prepare("SELECT data FROM settings_versions WHERE workspace_id=? AND kind='lessors' ORDER BY rowid DESC LIMIT 1").bind(f.scope).first()).data);
 eq(storedSetting.items.map(i=>i.label),['SYNTHETIC LEASING A','SYNTHETIC LEASING B']);
 eq(storedSetting.items.every(i=>i.id.startsWith('custom_')),true);

 // ---- 2) النموذج: التزامن مع القائمة، بنية المحاذاة، والحقول الجديدة.
 actor='planner';writes=[];
 await act(async()=>root.render(React.createElement(Leasing,{permissions:api.rolePermissions.planner,onChanged:async()=>{}})));
 await settled();
 await click(getByRole(page(),'button',{name:/عقد إيجار جديد/}));
 const dialog=()=>win.document.querySelector('[role=dialog]');
 const body=dialog().querySelector('.lease-form-body'),head=dialog().querySelector('.sectionhead'),form=dialog().querySelector('form'),foot=dialog().querySelector('.modalfoot'),computed=x=>win.getComputedStyle(x);
 ok(dialog().classList.contains('lease-modal'));
 eq(dialog().children[0],head);
 eq(dialog().children[1],form);
 eq(form.lastElementChild,foot);
 eq(computed(dialog()).display,'flex');
 eq(computed(dialog()).flexDirection,'column');
 eq(computed(dialog()).overflow,'hidden');
 eq(computed(dialog()).width,'1060px');
 eq(computed(dialog()).maxWidth,'100%');
 eq(form.contains(head),false,'the header stays outside the scrolling form');
 // التمرير على النموذج لأن fieldset ليس حاوية تمرير موثوقة في المتصفحات.
 eq(computed(form).display,'block');
 eq(computed(form).overflowY,'auto');
 eq(computed(form).minHeight,'0px');
 eq(computed(body).paddingTop,'22px');
 eq(computed(body).paddingRight,'26px');
 eq(computed(body).overflowY,'visible','the body is the padded content, not a second scroll area');
 eq(computed(foot).position,'sticky');
 eq(computed(foot).bottom,'0px');
 eq(body.contains(foot),false,'fixed footer stays outside the scroll body');
 eq(body.contains(head),false);
 const sections=[...dialog().querySelectorAll('.lease-form-section')];
 eq(sections.length,6);
 eq(sections.map(s=>s.querySelector('h3').textContent.trim()),['أطراف العقد ومرجعيته','نافذة الإيجار والاستخدام المتوقع','شروط الفوترة والإيجار','حدود إعادة التسليم وشروطها','بنود احتياطي الصيانة — حتى 12 بنود','المستندات والملاحظات']);
 const grids=[...dialog().querySelectorAll('.formgrid')];
 eq(grids.length,5);
 eq(grids.every(g=>g.parentElement.classList.contains('lease-form-section')),true,'every grid lives inside a padded section');
 eq(grids.every(g=>computed(g).paddingLeft==='0px'&&computed(g).paddingRight==='0px'),true,'the section owns the padding, not each grid');
 eq(grids.every(g=>computed(g).display==='grid'),true);
 eq([...dialog().querySelectorAll('input,select,textarea')].every(el=>el.closest('.lease-form-section')),true,'no control outside a section');
 const lessor=getByLabelText(dialog(),/الجهة المؤجرة/);
 eq(lessor.tagName,'SELECT');
 eq([...lessor.options].map(o=>o.value),['','SYNTHETIC LEASING A','SYNTHETIC LEASING B'],'dropdown is fed by the saved settings list');
 eq(lessor.required,true);
 ok(dialog().textContent.includes('تُدار القائمة من الإعدادات ← تهيئة النظام ← الجهات المؤجرة'),'settings hint on the field');
 for(const label of ['تاريخ توقيع العقد','مرجع برنامج الصيانة المعتمد (AMP)','أساس احتساب البند 1'])ok(dialog().textContent.includes(label)||dialog().querySelector('[aria-label="'+label+'"]'),label);
 const cycle=getByLabelText(dialog(),/دورية تسوية كشف الاحتياطي/);
 eq([...cycle.options].map(o=>o.value),['monthly','quarterly','semi_annual','annual']);
 eq(cycle.value,'monthly');
 eq(getByLabelText(dialog(),/مهلة إشعار الإرجاع قبل التسليم/).value,'90');
 ok(getByLabelText(dialog(),/مكان إعادة التسليم/));
 eq(dialog().querySelectorAll('.lease-returnconditions input[type=checkbox]').length,7);

 // ---- 3) حفظ العقد بالحقول الجديدة والجهة المختارة من القائمة.
 await change(getByLabelText(dialog(),/^مرجع العقد/),'LEASE-UI-001');
 await change(getByLabelText(dialog(),/تاريخ توقيع العقد/),'2025-12-15');
 await change(getByLabelText(dialog(),/بداية تراكم الاحتياطي/),'2026-01-01');
 await change(getByLabelText(dialog(),/تاريخ إعادة التسليم/),'2026-12-31');
 await change(getByLabelText(dialog(),/دورية تسوية كشف الاحتياطي/),'quarterly');
 await change(getByLabelText(dialog(),/مهلة إشعار الإرجاع قبل التسليم/),'60');
 await change(getByLabelText(dialog(),/مكان إعادة التسليم/),'OJAI');
 await change(getByLabelText(dialog(),/مرجع برنامج الصيانة المعتمد/),'AMP-SYN-1');
 await change(getByLabelText(dialog(),'معدل البند 1'),'100');
 await change(getByLabelText(dialog(),/^الإيجار الشهري/),'50000');
 await change(lessor,'SYNTHETIC LEASING B');
 await click(getByLabelText(dialog(),/فحص C-Check ساري المفعول/));
 await click(getByLabelText(dialog(),/سجلات الصيانة كاملة ومحدثة/));
 await click(getByRole(foot,'button',{name:'حفظ المسودة',exact:true}));
 await waitFor(()=>assert.equal(writes.length,1));
 ok(writes[0].status===200,'lease save refused: '+JSON.stringify(writes[0].result));
 const sent=writes[0].body.data;
 eq(sent.lessor,'SYNTHETIC LEASING B');
 eq(sent.contractDate,'2025-12-15');
 eq(sent.settlementCycle,'quarterly');
 eq(sent.returnNoticeDays,'60');
 eq(sent.redeliveryLocation,'OJAI');
 eq(sent.ampReference,'AMP-SYN-1');
 eq([...sent.returnConditions].sort(),['c_check','records']);
 eq(queryByRole(page(),'dialog'),null,'dialog closes after a successful save');
 const saved=await f.db.prepare("SELECT * FROM extension_items WHERE kind='lease_contract' ORDER BY rowid DESC LIMIT 1").first();
 const savedData=JSON.parse(saved.data);
 eq(savedData.settlementCycle,'quarterly');eq(savedData.returnNoticeDays,60);eq(savedData.returnConditions,['c_check','records']);
 eq(saved.state,'draft');

 // ---- 4) تعديل العقد يستعيد القيم الجديدة من السجل.
 await click(getByRole(page(),'button',{name:'تعديل المسودة',exact:true}));
 eq(getByLabelText(dialog(),/الجهة المؤجرة/).value,'SYNTHETIC LEASING B');
 eq(getByLabelText(dialog(),/دورية تسوية كشف الاحتياطي/).value,'quarterly');
 eq(getByLabelText(dialog(),/مهلة إشعار الإرجاع قبل التسليم/).value,'60');
 eq(getByLabelText(dialog(),/مكان إعادة التسليم/).value,'OJAI');
 eq(getByLabelText(dialog(),/فحص C-Check ساري المفعول/).checked,true);
 eq(getByLabelText(dialog(),/سجلات الصيانة كاملة ومحدثة/).checked,true);

 // ---- 5) تعطيل الجهة من الإعدادات يظهر فورًا في النموذج مع إبقاء قيمة السجل.
 const latest=await f.db.prepare("SELECT id FROM settings_versions WHERE workspace_id=? AND kind='lessors' ORDER BY rowid DESC LIMIT 1").bind(f.scope).first();
 await f.call('admin','settingsWrite',{kind:'lessors',code:'list',data:{items:[{id:'custom_syn_a',label:'SYNTHETIC LEASING A',active:false},{id:'custom_syn_b',label:'SYNTHETIC LEASING B',active:false}]},previousId:latest.id});
 actor='planner';
 await click(getByRole(dialog(),'button',{name:'إلغاء',exact:true}));
 await settled();
 await click(getByRole(page(),'button',{name:'تعديل المسودة',exact:true}));
 const legacy=getByLabelText(dialog(),/الجهة المؤجرة/);
 eq(legacy.value,'SYNTHETIC LEASING B');
 eq([...legacy.options].map(o=>o.value),['','SYNTHETIC LEASING B'],'only the preserved record value remains selectable');
 ok([...legacy.options][1].textContent.includes('معطّلة في الإعدادات'));
 ok(dialog().textContent.includes('لا توجد جهات مؤجرة مفعّلة'));
 writes=[];
 await click(getByRole(dialog().querySelector('.modalfoot'),'button',{name:'حفظ المسودة',exact:true}));
 await waitFor(()=>assert.equal(writes.length,1));
 ok(writes[0].status===200,'preserved lessor edit refused: '+JSON.stringify(writes[0].result));
 await settled();

 console.log(`${checks} lease-form/settings checks passed: the settings tab adds a lessor that the contract dropdown reads immediately, the modal scrolls a single padded body under a fixed header with a sticky footer and every field inside a section, the international terms round-trip through API and SQLite, and a deactivated lessor remains readable/editable on its record. DOM/CSS simulation only — no browser pixels.`);
}finally{await f.cleanup()}
