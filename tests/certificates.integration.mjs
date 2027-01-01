// 0.23.0 — Aircraft certificates screen upgrade: summary strip, filters, urgency
// sorting, edit/renew flow, modal UX. Validates business logic, pure UI helpers,
// and the rendered component across add/edit/filter/delete scenarios (JSDOM).
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`
   export {default as AircraftCertificates,certDaysRemaining,certDaysPhrase,certSummary,filterCerts,certStatusClass,certFormStatus,certDuplicateWarning,certTypeHints,certFileList} from './app/components/AircraftCertificates';
   export {normalizeCertificate,validateCertFile,certificateStatus,certificateTypes,MAX_CERT_FILE_SIZE,ALLOWED_CERT_FILE_TYPES,certificateExpiryError,CERTIFICATES_REQUIRING_EXPIRY} from './lib/fleet-compliance';
   export {certificateItemsFromSetting,normalizeCertificateTypeList,defaultCertificateTypeItems,certificateExpiryRequiredIds} from './lib/certificate-types';
   export {certificateIssueDateError,certificateExpiryDateError,certificateEffectiveDateError,certificateValidityMonthsError} from './lib/certificate-issue-date';
  `,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/cert-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {AircraftCertificates,certDaysRemaining,certDaysPhrase,certSummary,filterCerts,certStatusClass,certFormStatus,certDuplicateWarning,certTypeHints,certFileList,normalizeCertificate,validateCertFile,certificateStatus,MAX_CERT_FILE_SIZE,certificateExpiryError,CERTIFICATES_REQUIRING_EXPIRY,certificateItemsFromSetting,normalizeCertificateTypeList,defaultCertificateTypeItems,certificateExpiryRequiredIds,certificateIssueDateError,certificateExpiryDateError,certificateEffectiveDateError,certificateValidityMonthsError}=await import('../.sites-runtime/cert-test.mjs');

let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++};

// ─── 1. Business logic: normalizeCertificate ──────────────────────────────
const base={aircraftId:'plane-1',certificateType:'cofa',certificateNumber:'GCAA-CofA-2026-041',issueDate:'2025-06-01',expiryDate:'2027-06-01',issuingAuthority:'الهيئة العامة للطيران المدني',notes:'شهادة صلاحية طيران سارية'};
const valid=normalizeCertificate(base,null,{id:'plane-1',data:{name:'JY-AAA'}});
eq(valid.certificateNumber,'GCAA-CofA-2026-041');eq(valid.state,'active');
eq(valid.code,'plane-1|cofa|1');checks++;
const normA=normalizeCertificate({...base},null,{id:'plane-1',data:{name:'JY-AAA'}},'rec-a');
const normB=normalizeCertificate({...base},null,{id:'plane-1',data:{name:'JY-AAA'}},'rec-b');
eq(normA.code,'plane-1|cofa|rec-a','new certificate code embeds its record id');
eq(normB.code,'plane-1|cofa|rec-b','second certificate same aircraft+type gets a different unique code');
ok(normA.code!==normB.code,'two certificates of the same aircraft+type do not share a code');
const normEdit=normalizeCertificate({...base},{data:{...base,code:'plane-1|cofa|rec-a'}},{id:'plane-1',data:{name:'JY-AAA'}},'rec-other');
eq(normEdit.code,'plane-1|cofa|rec-a','edit preserves the stored code');
eq(valid.fileVersionId,'','fresh record without file has empty fileVersionId');
const withFile=normalizeCertificate({...base,fileVersionId:'ver-9'},null,{id:'plane-1',data:{name:'JY-AAA'}});
eq(withFile.fileVersionId,'ver-9');
const rejections=[
 ['نوع شهادة غير صالح',{...base,certificateType:'unknown'},/نوع الشهادة غير صالح/],
 ['رقم قصير',{...base,certificateNumber:'A1'},/رقم الشهادة غير صالح/],
 ['انتهاء قبل الإصدار',{...base,expiryDate:'2025-01-01'},/تاريخ الانتهاء قبل الإصدار/],
 ['تاريخ إصدار مشوه',{...base,issueDate:'2025-6-1'},/تاريخ الإصدار غير صالح/],
 ['تاريخ انتهاء مشوه',{...base,expiryDate:'2027-06'},/تاريخ الانتهاء غير صالح/],
 ['سنة انتهاء غير صحيحة',{...base,expiryDate:'202333-03-12'},/1900/],
 ['يوم انتهاء غير موجود',{...base,expiryDate:'2027-02-30'},/تاريخ الانتهاء غير صالح/],
 ['سنة سريان غير صحيحة',{...base,effectiveDate:'202600-12-31'},/1900/],
 ['يوم سريان غير موجود',{...base,effectiveDate:'2025-04-31'},/تاريخ السريان غير صالح/],
 ['جهة إصدار قصيرة',{...base,issuingAuthority:'X'},/جهة الإصدار غير صالحة/],
 ['ملاحظات طويلة',{...base,notes:'x'.repeat(2001)},/الملاحظات طويلة جداً/],
];
for(const [name,bad,rx] of rejections){assert.throws(()=>normalizeCertificate(bad,null,{id:'plane-1',data:{name:'JY-AAA'}}),rx,name);checks++}
// Issue date validation: mandatory and a sane calendar year (rejects 202666)
ok(certificateIssueDateError('').includes('مطلوب'),'empty issue date is rejected');
ok(certificateIssueDateError('202666-12-31').includes('1900'),'six-digit issue year 202666 is rejected');
ok(certificateIssueDateError('2101-01-01').includes('1900'),'issue year above 2100 is rejected');
ok(certificateIssueDateError('2025-02-30').includes('غير صالح'),'impossible calendar issue date is rejected');
eq(certificateIssueDateError('2025-06-01'),'','valid issue date accepted');
eq(certificateIssueDateError('2100-12-31'),'','upper year boundary accepted');
assert.throws(()=>normalizeCertificate({...base,issueDate:'202666-12-31'},null,{id:'plane-1',data:{name:'JY-AAA'}}),/1900/,'normalizeCertificate rejects six-digit issue year');checks++;
// Expiry/effective/validity field validation helpers
ok(certificateExpiryDateError('202333-03-12').includes('1900'),'six-digit expiry year 202333 is rejected');
ok(certificateExpiryDateError('2025-02-30').includes('غير صالح'),'impossible calendar expiry date is rejected');
eq(certificateExpiryDateError(''),'','optional empty expiry accepted by date helper');
eq(certificateExpiryDateError('2025-06-01'),'','valid expiry date accepted');
ok(certificateEffectiveDateError('').includes('مطلوب'),'empty effective date is rejected');
ok(certificateEffectiveDateError('202600-12-31').includes('1900'),'six-digit effective year 202600 is rejected');
ok(certificateEffectiveDateError('2025-02-30').includes('غير صالح'),'impossible calendar effective date is rejected');
eq(certificateEffectiveDateError('2025-06-01'),'','valid effective date accepted');
ok(certificateValidityMonthsError('').includes('مطلوب'),'empty validity months is rejected');
ok(certificateValidityMonthsError('0').includes('أكبر من 0'),'zero validity months is rejected');
ok(certificateValidityMonthsError('-1').includes('أكبر من 0'),'negative validity months is rejected');
ok(certificateValidityMonthsError('12.5').includes('عددًا صحيحًا'),'fractional validity months is rejected');
ok(certificateValidityMonthsError('121').includes('120'),'validity months above 120 is rejected');
eq(certificateValidityMonthsError('1'),'','minimum validity months 1 accepted');
eq(certificateValidityMonthsError('120'),'','maximum validity months 120 accepted');
eq(certificateValidityMonthsError('12'),'','typical validity months 12 accepted');
// Edit preserves the old file when no replacement is given (server-side rule)
const edited=normalizeCertificate({...base,fileVersionId:''},{data:{...base,fileVersionId:'ver-keep'}},{id:'plane-1',data:{name:'JY-AAA'}});
eq(edited.fileVersionId,'ver-keep');

// ─── 2. File security: validateCertFile ───────────────────────────────────
eq(validateCertFile({name:'CofA JY-AAA.pdf',type:'application/pdf',size:1024}),'CofA JY-AAA.pdf');
eq(validateCertFile({name:'../../evil.pdf',type:'application/pdf',size:10}),'.evil.pdf');
eq(validateCertFile({name:'a..b.pdf',type:'application/pdf',size:10}),'a.b.pdf');
const fileRejections=[
 ['امتداد غير مسموح',{name:'cert.exe',type:'application/pdf',size:10},/الأنواع المسموحة/],
 ['نوع محتوى غير مسموح',{name:'cert.pdf',type:'application/x-msdownload',size:10},/نوع المحتوى غير مسموح/],
 ['حجم كبير',{name:'cert.pdf',type:'application/pdf',size:MAX_CERT_FILE_SIZE+1},/ميجابايت/],
 ['ملف فارغ',{name:'cert.pdf',type:'application/pdf',size:0},/الملف فارغ/],
 ['اسم مفقود',{name:'',type:'application/pdf',size:10},/اسم الملف غير صالح/],
];
for(const [name,bad,rx] of fileRejections){assert.throws(()=>validateCertFile(bad),rx,name);checks++}

// ─── 3. Status boundaries (must match server certificateStatus; it compares against real now) ──
const realNow=new Date().toISOString().slice(0,10);
const statusDay=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
eq(certificateStatus('').id,'no_expiry');eq(certificateStatus('').label,'بلا تاريخ انتهاء');eq(certificateStatus(realNow).id,'expiring_soon');
eq(certificateStatus(statusDay(-1)).id,'expired');eq(certificateStatus(statusDay(30)).id,'expiring_soon');
eq(certificateStatus(statusDay(31)).id,'valid');

// ─── 3b. Type-aware mandatory expiry (write-path rule; backup path stays permissive) ──
eq(CERTIFICATES_REQUIRING_EXPIRY.join(','),'cofr,insurance,radio_license,arc','renewable document types');
for(const t of ['cofr','insurance','radio_license'])ok(certificateExpiryError(t,'').includes('تاريخ الانتهاء مطلوب'),`empty expiry rejected for ${t}`);
ok(certificateExpiryError('cofr','   ').includes('مطلوب'),'whitespace-only expiry rejected');
ok(certificateExpiryError('cofr','2027-6-1').includes('مطلوب'),'malformed expiry rejected');
eq(certificateExpiryError('cofr','2027-06-01'),'','valid expiry accepted');
eq(certificateExpiryError('cofa',''),'','CofA needs no expiry');eq(certificateExpiryError('noise',''),'','noise cert needs no expiry');eq(certificateExpiryError('other',''),'','other type stays optional');
// Legacy row without expiry still restores through normalizeCertificate (backup safety)
ok(normalizeCertificate({...base,certificateType:'insurance',expiryDate:''},null,{id:'plane-1',data:{name:'JY-AAA'}}),'legacy insurance row without expiry survives normalizeCertificate (restore path)');

// ─── 4. Pure UI helpers ───────────────────────────────────────────────────
const today='2026-06-15';
eq(certDaysRemaining('2026-06-15',today),0);eq(certDaysRemaining('2026-06-16',today),1);
eq(certDaysRemaining('2026-06-14',today),-1);eq(certDaysRemaining('2026-07-15',today),30);
eq(certDaysRemaining('2026-07-16',today),31);eq(certDaysRemaining('',today),null);
eq(certDaysRemaining('2026-6-15',today),null);eq(certDaysRemaining('garbage',today),null);
eq(certDaysPhrase(0),'ينتهي اليوم');eq(certDaysPhrase(1),'ينتهي غدًا');eq(certDaysPhrase(2),'ينتهي بعد يومين');
eq(certDaysPhrase(23),'ينتهي بعد 23 يومًا');eq(certDaysPhrase(-1),'منتهٍ منذ يوم');eq(certDaysPhrase(-2),'منتهٍ منذ يومين');
eq(certDaysPhrase(5),'ينتهي بعد 5 أيام');eq(certDaysPhrase(-10),'منتهٍ منذ 10 أيام');eq(certDaysPhrase(11),'ينتهي بعد 11 يومًا');eq(certDaysPhrase(null),'');
eq(certStatusClass.valid,'ok');eq(certStatusClass.expiring_soon,'soon');eq(certStatusClass.expired,'overdue');
const day=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10);
const mk=(id,expiry)=>({id,aircraftId:'p1',certificateType:'cofa',certificateNumber:'N-'+id,issueDate:day(-400),expiryDate:expiry,issuingAuthority:'GCAA',notes:'',status:'',statusLabel:'',file:null});
const fixture=[mk('valid',day(200)),mk('soon',day(15)),mk('expired',day(-10)),mk('none','')];
eq(certSummary(fixture,today),{total:4,valid:1,expiring_soon:1,expired:1,no_expiry:1});
eq(certSummary([],today).total,0);
const types=[{id:'cofa',label:'شهادة الصلاحية للطيران (CofA)'},{id:'cofr',label:'شهادة التسجيل (CofR)'}];
const planes=[{id:'p1',name:'JY-AAA',model:'A320'},{id:'p2',name:'JY-BBB',model:'737-800'}];
const f2=filterCerts(fixture,planes,types,{query:'',type:'',status:'',sort:'expiry'},today);
eq(f2.map(c=>c.id),['expired','soon','valid','none'],'urgency-first ordering, no-expiry last');
const f3=filterCerts(fixture,planes,types,{query:'N-expired',type:'',status:'',sort:'expiry'},today);
eq(f3.map(c=>c.id),['expired'],'search by certificate number');
const f4=filterCerts(fixture,planes,types,{query:'',type:'',status:'expiring_soon',sort:'expiry'},today);
eq(f4.map(c=>c.id),['soon'],'status filter');
const f5=filterCerts(fixture,planes,types,{query:'',type:'',status:'no_expiry',sort:'expiry'},today);
eq(f5.map(c=>c.id),['none'],'no-expiry filter');
const f6=filterCerts(fixture,planes,types,{query:'',type:'',status:'',sort:'aircraft'},today);
eq(f6.length,4,'aircraft sort keeps all rows');
const f7=filterCerts([{...mk('x',''),aircraftId:'p1'},...fixture.map(c=>({...c,aircraftId:'p2'}))],planes,types,{query:'JY-BBB',type:'',status:'',sort:'expiry'},today);
eq(f7.length,4,'search matches aircraft name');
const f8=filterCerts(fixture,planes,types,{query:'A320',type:'',status:'',sort:'expiry'},today);
eq(f8.length,4,'search matches aircraft model across rows');
checks++;

// ─── 4b. Form helpers: live status preview + duplicate warning + type hints ──
eq(certFormStatus(null),null,'no preview without expiry');
eq(certFormStatus(-1),{id:'expired',label:'منتهي',cls:'overdue'});
eq(certFormStatus(0),{id:'expiring_soon',label:'قريب الانتهاء',cls:'soon'});
eq(certFormStatus(30).id,'expiring_soon');
eq(certFormStatus(31),{id:'valid',label:'ساري',cls:'ok'});
eq(certStatusClass.no_expiry,'closed','no-expiry badge maps to neutral style');
const dupCerts=[{id:'a',aircraftId:'p1',certificateType:'insurance',expiryDate:'2026-07-01',statusLabel:'ساري'},{id:'b',aircraftId:'p1',certificateType:'insurance',expiryDate:''}];
ok(certDuplicateWarning(dupCerts,'p1','insurance').includes('توجد شهادة أخرى'),'duplicate detected');
ok(certDuplicateWarning(dupCerts,'p1','insurance').includes('تنتهي 2026-07-01'),'duplicate warning shows existing expiry');
ok(certDuplicateWarning(dupCerts,'p1','insurance','a').includes('بلا تاريخ انتهاء'),'excludeId exempts the edited record');
ok(certDuplicateWarning(dupCerts,'p1','insurance').includes('سيضيف شهادة جديدة مستقلة'),'add-new semantics disclosed');
ok(!certDuplicateWarning(dupCerts,'p1','insurance').includes('سيستبدل'),'warning no longer says it replaces the existing certificate');
eq(certDuplicateWarning(dupCerts,'p2','insurance'),'','no warning for another aircraft');
eq(certDuplicateWarning(dupCerts,'p1','cofr'),'','no warning for another type');
eq(certDuplicateWarning(dupCerts,'','insurance'),'','no warning without aircraft');
eq(certDuplicateWarning(dupCerts,'p1',''),'','no warning without type');
ok(certTypeHints('ar').cofa.includes('فارغًا'),'CofA hint allows empty expiry');ok(certTypeHints('ar').noise.includes('بلا تاريخ انتهاء'),'noise hint documents no-expiry norm');

// ─── 5. DOM scenarios ─────────────────────────────────────────────────────
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/',pretendToBeVisual:true});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','HTMLFieldSetElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal'])Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
globalThis.getComputedStyle=win.getComputedStyle.bind(win);
const relDay=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const certTypes=[
 {id:'cofa',label:'شهادة الصلاحية للطيران (CofA)',active:true,requiresExpiry:false,builtin:true},{id:'cofr',label:'شهادة التسجيل (CofR)',active:true,requiresExpiry:true,builtin:true},
 {id:'insurance',label:'وثيقة التأمين',active:true,requiresExpiry:true,builtin:true},{id:'radio_license',label:'رخصة المحطة اللاسلكية',active:true,requiresExpiry:true,builtin:true},
 {id:'noise',label:'شهادة الضوضاء',active:true,requiresExpiry:false,builtin:true},{id:'other',label:'أخرى',active:false,requiresExpiry:false,builtin:true},
 {id:'custom_learning_pool',label:'وثيقة تدريب الصيانة',active:true,requiresExpiry:false,builtin:false},
 {id:'custom_camo_mandate',label:'جدارية الصلاحية المؤقتة',active:true,requiresExpiry:true,builtin:false}];
const aircraft=[{id:'p1',name:'JY-AAA',model:'A320',profileStatus:'verified'},{id:'p2',name:'JY-BBB',model:'737-800',profileStatus:'verified'}];
const fixtureCerts=[
 {id:'c1',aircraftId:'p1',certificateType:'cofa',certificateNumber:'GCAA-CofA-041',issueDate:relDay(-400),expiryDate:relDay(200),issuingAuthority:'GCAA',placeOfIssue:'amman-carc',regulationReference:'CAR 21',validityMonths:12,effectiveDate:relDay(-400),notes:'',status:'valid',statusLabel:'ساري',file:{name:'cofa.pdf',size:10240,type:'application/pdf',versionId:'v1'},files:[{name:'cofa.pdf',size:10240,type:'application/pdf',versionId:'v1'},{name:'cofa-attachment.pdf',size:2048,type:'application/pdf',versionId:'v2'}]},
 {id:'c2',aircraftId:'p1',certificateType:'insurance',certificateNumber:'INS-2026-7',issueDate:relDay(-100),expiryDate:relDay(15),issuingAuthority:'مجمع تأمين',placeOfIssue:'amman-carc',regulationReference:'CAR 21',validityMonths:12,effectiveDate:relDay(-100),notes:'',status:'expiring_soon',statusLabel:'قريب الانتهاء',file:null},
 {id:'c3',aircraftId:'p2',certificateType:'cofr',certificateNumber:'REG-88',issueDate:relDay(-500),expiryDate:relDay(-10),issuingAuthority:'GCAA',placeOfIssue:'amman-carc',regulationReference:'CAR 21',validityMonths:12,effectiveDate:relDay(-500),notes:'',status:'expired',statusLabel:'منتهي',file:null},
 {id:'c4',aircraftId:'p2',certificateType:'radio_license',certificateNumber:'',issueDate:'',expiryDate:'',issuingAuthority:'',notes:'',status:'valid',statusLabel:'ساري',file:null}
];
let calls=[];
globalThis.fetch=async(url,init)=>{
 calls.push({url:String(url),method:init?.method||'GET',body:init?.body});
 if(String(url).includes('/api/aircraft-certificates'))return Response.json({certificates:fixtureCerts,aircraft,types:certTypes,placesOfIssue:[{id:'amman-carc',label:'Amman, Jordan (CARC)',active:true,builtin:true},{id:'cologne-easa',label:'Cologne, Germany (EASA)',active:true,builtin:true},{id:'custom_disabled_place',label:'Disabled place',active:false,builtin:false}],expiryRequiredTypes:['cofr','insurance','radio_license','custom_camo_mandate'],allowedFileTypes:['application/pdf','image/jpeg','image/png'],maxFileSize:10485760});
 return Response.json({});
};
let confirmAnswer=true;globalThis.confirm=()=>confirmAnswer;
const {createRoot}=await import('react-dom/client');
const {getByLabelText,getByRole,getAllByRole,queryAllByRole,queryByRole,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));
let onChangedCalls=0;
const render=async(perms=['read','manage_technical'])=>{
 await act(async()=>{root.render(React.createElement(AircraftCertificates,{permissions:perms,onChanged:async()=>{onChangedCalls++}}))});
 await waitFor(()=>win.document.querySelector('table'),{timeout:3000});
};
try{
 await render();
 // 5a. Summary strip counts
 const statCards=()=>getAllByRole(win.document,'button',{name:/الكل|سارية|قريب الانتهاء|منتهية|بدون انتهاء/}).filter(b=>b.className.includes('stat'));
 const statButtons=statCards();
 eq(statButtons.length,5,'five summary stat cards');
 eq(statButtons[0].textContent.includes('4'),true,'total = 4');
 eq(statButtons[1].textContent.includes('1'),true,'valid = 1');
 eq(statButtons[2].textContent.includes('1'),true,'expiring = 1');
 eq(statButtons[3].textContent.includes('1'),true,'expired = 1');
 eq(statButtons[4].textContent.includes('1'),true,'no-expiry = 1');
 // 5b. Urgency ordering + badges + days phrases
 const rows=[...win.document.querySelectorAll('tbody tr:not(.cert-group-header)')];
 eq(rows.length,4,'all four rows render');
 eq(rows[0].textContent.includes('REG-88'),true,'expired certificate first');
 eq(rows[0].textContent.includes('منتهي'),true,'expired badge');
 eq(rows[0].textContent.includes('منتهٍ منذ'),true,'expired days phrase');
 eq(rows[1].textContent.includes('بلا تاريخ انتهاء'),true,'no-expiry hint (grouped by aircraft)');
 eq(rows[2].textContent.includes('قريب الانتهاء'),true,'due-soon badge');
 eq(rows[2].textContent.includes('ينتهي بعد 15 يومًا'),true,'due-soon days phrase');
 eq(rows[3].textContent.includes('ساري'),true,'valid badge');
 ok(rows[3].textContent.includes('ينتهي بعد 200 يومًا')||rows[3].textContent.includes('ينتهي بعد 199 يومًا'),'valid days phrase');
 eq(rows[3].querySelector('a')?.href.includes('v1'),true,'file view link present on the valid row that has a file');
 eq(rows[3].querySelectorAll('a').length,2,'all certificate files listed in the table row');
 ok(rows[3].textContent.includes('cofa-attachment.pdf'),'second certificate file name shown');
 // 5c. Search narrows
 const search=getByLabelText(win.document,'بحث في الشهادات');
 await act(async()=>{fireEvent.change(search,{target:{value:'REG-88'}})});
 eq(win.document.querySelectorAll('tbody tr:not(.cert-group-header)').length,1,'search narrows to one row');
 await act(async()=>{fireEvent.change(search,{target:{value:''}})});
 // 5d. Status select filter
 const statusSelect=getByLabelText(win.document,'تصفية حالة الشهادة');
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'expired'}})});
 eq(win.document.querySelectorAll('tbody tr:not(.cert-group-header)').length,1,'status filter narrows');
 eq(win.document.querySelector('tbody tr:not(.cert-group-header)').textContent.includes('REG-88'),true,'filtered row is the expired one');
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:''}})});
 // 5e. Type filter
 const typeSelect=getByLabelText(win.document,'تصفية نوع الشهادة');
 await act(async()=>{fireEvent.change(typeSelect,{target:{value:'insurance'}})});
 eq(win.document.querySelectorAll('tbody tr:not(.cert-group-header)').length,1,'type filter narrows');
 await act(async()=>{fireEvent.change(typeSelect,{target:{value:''}})});
 // 5f. Stat card click filters (aria-pressed)
 await act(async()=>{fireEvent.click(statButtons[3])});
 eq(statCards()[3].getAttribute('aria-pressed'),'true','expired card pressed after click');
 eq(win.document.querySelectorAll('tbody tr:not(.cert-group-header)').length,1,'stat click filters table');
 await act(async()=>{fireEvent.click(statCards()[0])});
 eq(win.document.querySelectorAll('tbody tr:not(.cert-group-header)').length,4,'الكل card clears filter');
 // 5g. Sort select
 const sortSelect=getByLabelText(win.document,'ترتيب الشهادات');
 await act(async()=>{fireEvent.change(sortSelect,{target:{value:'aircraft'}})});
 const afterSort=[...win.document.querySelectorAll('tbody tr:not(.cert-group-header)')];
 ok(win.document.querySelector('tbody tr.cert-group-header')?.textContent.includes('JY-AAA'),'aircraft sort puts JY-AAA group first');
 await act(async()=>{fireEvent.change(sortSelect,{target:{value:'expiry'}})});
 // 5h. Add modal + client validation without hitting the server
 calls=[];
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة شهادة طائرة'}))});
 ok(win.document.querySelector('[role=dialog]'),'add modal opens');
 const dialog=win.document.querySelector('[role=dialog]');
 eq(win.document.querySelector('[role=dialog] h2').textContent,'شهادة طائرة جديدة','add modal title');
 const aircraftSelect=getByLabelText(dialog,'الطائرة'),typeSelect2=getByLabelText(dialog,'نوع الشهادة');
 const issueInput=getByLabelText(dialog,'تاريخ الإصدار'),expiryInput=getByLabelText(dialog,'تاريخ الانتهاء');
 const placeSelect=getByLabelText(dialog,'مكان الإصدار'),regInput=getByLabelText(dialog,'المرجع التنظيمي');
 const validityInput=getByLabelText(dialog,'مدة الصلاحية (أشهر)'),effectiveInput=getByLabelText(dialog,'تاريخ السريان');
 const fileInputAdd=getByLabelText(dialog,'ملف الشهادة');
 ok(!aircraftSelect.disabled,'aircraft enabled in add mode');
 eq(placeSelect.tagName,'SELECT','place of issue is a dropdown');
 ok([...placeSelect.options].some(o=>o.value==='amman-carc'),'managed place of issue appears in dropdown');
 ok(![...placeSelect.options].some(o=>o.value==='custom_disabled_place'),'inactive place of issue hidden in add mode');
 ok(placeSelect.required,'place of issue is required');
 ok(regInput.required,'regulation reference is required');
 ok(issueInput.required,'issue date is required');
 ok(validityInput.required,'validity months is required');
 ok(effectiveInput.required,'effective date is required');
 ok(fileInputAdd.disabled,'file upload is disabled before required fields are completed');
 ok(!expiryInput.required,'expiry date remains optional for non-renewable cofa');
 await act(async()=>{fireEvent.change(aircraftSelect,{target:{value:'p1'}})});
 await act(async()=>{fireEvent.change(typeSelect2,{target:{value:'cofa'}})});
 await act(async()=>{fireEvent.change(issueInput,{target:{value:relDay(0)}})});
 await act(async()=>{fireEvent.change(expiryInput,{target:{value:relDay(-100)}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('تاريخ الانتهاء يجب أن يكون في تاريخ الإصدار أو بعده'),'client-side expiry/issue validation message');
 eq(calls.filter(c=>c.method==='POST').length,0,'invalid form never reaches the server');
 // 5h-2: invalid expiry year, mandatory validity/effective/place/regulation block save until filled
 await act(async()=>{fireEvent.change(expiryInput,{target:{value:'202333-03-12'}})});
 ok(dialog.textContent.includes('سنة تاريخ الانتهاء يجب أن تكون بين 1900 و2100'),'invalid expiry year 202333 shown inline');
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('سنة تاريخ الانتهاء يجب أن تكون بين 1900 و2100'),'invalid expiry year blocked client-side');
 eq(calls.filter(c=>c.method==='POST').length,0,'invalid expiry year never reaches the server');
 await act(async()=>{fireEvent.change(expiryInput,{target:{value:relDay(365)}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('تاريخ السريان مطلوب'),'missing effective date blocked client-side');
 eq(calls.filter(c=>c.method==='POST').length,0,'missing effective date never reaches the server');
 await act(async()=>{fireEvent.change(effectiveInput,{target:{value:'202600-12-31'}})});
 ok(dialog.textContent.includes('سنة تاريخ السريان يجب أن تكون بين 1900 و2100'),'invalid effective year 202600 shown inline');
 await act(async()=>{fireEvent.change(effectiveInput,{target:{value:relDay(0)}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('مدة الصلاحية مطلوبة'),'missing validity months blocked client-side');
 eq(calls.filter(c=>c.method==='POST').length,0,'missing validity months never reaches the server');
 await act(async()=>{fireEvent.change(validityInput,{target:{value:'0'}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('أكبر من 0'),'zero validity months blocked client-side');
 eq(calls.filter(c=>c.method==='POST').length,0,'zero validity months never reaches the server');
 await act(async()=>{fireEvent.change(validityInput,{target:{value:'12'}})});
 ok(fileInputAdd.disabled,'file upload stays disabled without place/regulation');
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('مكان الإصدار مطلوب'),'missing place of issue blocked client-side');
 eq(calls.filter(c=>c.method==='POST').length,0,'missing place of issue never reaches the server');
 await act(async()=>{fireEvent.change(placeSelect,{target:{value:'amman-carc'}})});
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('المرجع التنظيمي مطلوب'),'missing regulation reference blocked client-side');
 eq(calls.filter(c=>c.method==='POST').length,0,'missing regulation reference never reaches the server');
 ok(fileInputAdd.disabled,'file upload still disabled without regulation reference');
 // 5i. Valid submit → POST FormData + reload + toast + close
 await act(async()=>{fireEvent.change(regInput,{target:{value:'CAR 21'}})});
 ok(!fileInputAdd.disabled,'file upload enabled once all required fields are valid');
 await act(async()=>{fireEvent.submit(dialog.querySelector('form'))});
 await waitFor(()=>win.document.body.textContent.includes('تم حفظ الشهادة'));
 const post=calls.find(c=>c.method==='POST');
 ok(post,'POST issued');
 ok(post.body instanceof FormData,'save uses multipart FormData');
 eq(post.body.get('aircraftId'),'p1');eq(post.body.get('certificateType'),'cofa');
 eq(post.body.get('expiryDate'),relDay(365));
 eq(post.body.get('placeOfIssue'),'amman-carc','place of issue sent to the server');
 eq(post.body.get('regulationReference'),'CAR 21','regulation reference sent to the server');
 eq(post.body.get('issueDate'),relDay(0),'issue date sent to the server');
 eq(post.body.get('validityMonths'),'12','validity months sent to the server');
 eq(post.body.get('effectiveDate'),relDay(0),'effective date sent to the server');
 eq(post.body.has('file'),false,'no file entry when none selected');
 eq(post.body.has('id'),false,'add sends no id so a new independent record is created');
 eq(onChangedCalls,1,'onChanged called after save');
 ok(!win.document.querySelector('[role=dialog]'),'modal closed after save');
 // 5j. Edit modal: prefilled, locked aircraft/type, keeps file when none selected
 // (row order is urgency-first: c3 expired, c2 soon, c1 valid, c4 no-expiry → edit button [2] is c1)
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/تعديل شهادة/})[3])});
 const editDialog=win.document.querySelector('[role=dialog]');
 eq(win.document.querySelector('[role=dialog] h2').textContent,'تعديل / تجديد الشهادة','edit modal title');
 ok(win.document.querySelector('[role=dialog] h2')?.textContent,'edit dialog header');
 const editAircraft=getByLabelText(editDialog,'الطائرة');
 ok(editAircraft.disabled,'aircraft locked in edit mode');
 ok(getByLabelText(editDialog,'نوع الشهادة').disabled,'type locked in edit mode');
 eq(editAircraft.value,'p1','aircraft prefilled');
 eq(getByLabelText(editDialog,'رقم الشهادة').value,'GCAA-CofA-041','number prefilled');
 eq(getByLabelText(editDialog,'مكان الإصدار').tagName,'SELECT','edit place of issue is a dropdown');
 eq(getByLabelText(editDialog,'مكان الإصدار').value,'amman-carc','place of issue prefilled');
 eq(getByLabelText(editDialog,'المرجع التنظيمي').value,'CAR 21','regulation reference prefilled');
 eq(getByLabelText(editDialog,'مدة الصلاحية (أشهر)').value,'12','validity months prefilled');
 eq(getByLabelText(editDialog,'تاريخ السريان').value,relDay(-400),'effective date prefilled');
 ok(editDialog.textContent.includes('cofa.pdf'),'current file shown');
 ok(editDialog.textContent.includes('cofa-attachment.pdf'),'all current files shown in edit modal');
 ok(editDialog.textContent.includes('الملفات الحالية (2)'),'current files count shown when more than one');
 calls=[];
 await act(async()=>{fireEvent.change(getByLabelText(editDialog,'تاريخ الانتهاء'),{target:{value:relDay(600)}})});
 await act(async()=>{fireEvent.submit(editDialog.querySelector('form'))});
 await waitFor(()=>win.document.body.textContent.includes('تم حفظ تعديلات الشهادة'));
 const editPost=calls.find(c=>c.method==='POST');
 ok(editPost,'edit POST issued');
 eq(editPost.body.get('aircraftId'),'p1','edit POST keeps same aircraft+type');
 eq(editPost.body.get('id'),'c1','edit POST sends the certificate id so only that record is updated');
 eq(editPost.body.has('file'),false,'no file key → server preserves existing file');
 eq(onChangedCalls,2,'onChanged called after edit');
 // 5k. Escape closes modal
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/تعديل شهادة/})[0])});
 ok(win.document.querySelector('[role=dialog]'),'edit modal open for escape test');
 await act(async()=>{fireEvent.keyDown(win.document.body,{key:'Escape',bubbles:true})});
 ok(!win.document.querySelector('[role=dialog]'),'escape closes modal');
 // 5l. File validation in the modal (bad type, oversize)
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة شهادة طائرة'}))});
 const fileDialog=win.document.querySelector('[role=dialog]');
 const fileInput=getByLabelText(fileDialog,'ملف الشهادة');
 ok(fileInput.disabled,'document upload disabled before required fields are filled');
 const bad=new win.File(['x'],'virus.exe',{type:'application/x-msdownload'});
 await act(async()=>{fireEvent.change(fileInput,{target:{files:[bad]}})});
 ok(win.document.body.textContent.includes('أكمل جميع الحقول الإلزامية'),'upload attempt before required fields is blocked with a message');
 ok(!win.document.body.textContent.includes('نوع الملف غير مسموح'),'file type is not checked while upload is locked');
 await act(async()=>{fireEvent.change(getByLabelText(fileDialog,'الطائرة'),{target:{value:'p1'}})});
 await act(async()=>{fireEvent.change(getByLabelText(fileDialog,'تاريخ الإصدار'),{target:{value:relDay(0)}})});
 await act(async()=>{fireEvent.change(getByLabelText(fileDialog,'مدة الصلاحية (أشهر)'),{target:{value:'12'}})});
 await act(async()=>{fireEvent.change(getByLabelText(fileDialog,'تاريخ السريان'),{target:{value:relDay(0)}})});
 await act(async()=>{fireEvent.change(getByLabelText(fileDialog,'مكان الإصدار'),{target:{value:'amman-carc'}})});
 await act(async()=>{fireEvent.change(getByLabelText(fileDialog,'المرجع التنظيمي'),{target:{value:'CAR 21'}})});
 ok(!fileInput.disabled,'document upload enabled after all required fields are valid');
 await act(async()=>{fireEvent.change(fileInput,{target:{files:[bad]}})});
 ok(win.document.body.textContent.includes('نوع الملف غير مسموح'),'bad file type rejected');
 const big=new win.File([new ArrayBuffer(11*1024*1024)],'huge.pdf',{type:'application/pdf'});
 await act(async()=>{fireEvent.change(fileInput,{target:{files:[big]}})});
 ok(win.document.body.textContent.includes('ميجابايت'),'oversize file rejected');
 const good=new win.File(['%PDF-1.4'],'cofa.pdf',{type:'application/pdf'});
 await act(async()=>{fireEvent.change(fileInput,{target:{files:[good]}})});
 ok(win.document.body.textContent.includes('cofa.pdf'),'valid file accepted and named');
 ok(!win.document.body.textContent.includes('نوع الملف غير مسموح'),'previous error cleared on valid file');
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'إلغاء اختيار الملف'))});
 ok(!fileDialog.textContent.includes('KB —'),'clearing selected file removes the meta line');
 await act(async()=>{fireEvent.click(getByRole(fileDialog,'button',{name:'إغلاق'}))});
 ok(!win.document.querySelector('[role=dialog]'),'close button dismisses modal');
 // 5m. Delete flow (confirm true → DELETE; confirm false → nothing)
 confirmAnswer=false;calls=[];
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/حذف شهادة/})[0])});
 eq(calls.filter(c=>c.method==='DELETE').length,0,'declined confirm never deletes');
 confirmAnswer=true;
 await act(async()=>{fireEvent.click(getAllByRole(win.document,'button',{name:/حذف شهادة/})[0])});
 await waitFor(()=>calls.some(c=>c.method==='DELETE'));
 const delCall=calls.find(c=>c.method==='DELETE');
 ok(delCall&&String(delCall.body).includes('"id":"c3"'),'delete posts the certificate id of the first urgency row — got: '+String(delCall?.body));
 // 5n. Viewer permissions: read-only surface
 await act(async()=>{root.unmount()});
 onChangedCalls=0;calls=[];
 const root2=createRoot(win.document.getElementById('root'));
 await act(async()=>{root2.render(React.createElement(AircraftCertificates,{permissions:['read'],onChanged:async()=>{onChangedCalls++}}))});
 await waitFor(()=>win.document.querySelector('table'));
 ok(!queryByRole(win.document,'button',{name:'إضافة شهادة طائرة'}),'viewer sees no add button');
 eq(queryAllByRole(win.document,'button',{name:/تعديل شهادة|حذف شهادة/}).length,0,'viewer sees no edit/delete buttons');
 eq(win.document.querySelectorAll('tbody tr:not(.cert-group-header)').length,4,'viewer still sees the full table');
 ok(win.document.body.textContent.includes('ساري'),'viewer sees status badges');
 await act(async()=>{root2.unmount()});
 // Certificate saved with a now-deactivated type ('other') — its label must still
 // resolve in the table and the type must stay selectable when editing that row.
 fixtureCerts.push({id:'c5',aircraftId:'p1',certificateType:'other',certificateNumber:'NC-9',issueDate:'',expiryDate:'',issuingAuthority:'',placeOfIssue:'',regulationReference:'',notes:'',status:'valid',statusLabel:'ساري',file:null});
 const expiryRequiredMark=(d)=>[...d.querySelectorAll('label')].find(l=>l.textContent.includes('تاريخ الانتهاء'))?.querySelector('.required-mark')||null;
 // ─── 5o. New-certificate form: type-aware expiry + duplicate warning + live badge ──
 const root3=createRoot(win.document.getElementById('root'));
 await act(async()=>{root3.render(React.createElement(AircraftCertificates,{permissions:['read','manage_technical'],onChanged:async()=>{onChangedCalls++}}))});
 await waitFor(()=>win.document.querySelector('table'));
 calls=[];
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة شهادة طائرة'}))});
 const fDialog=win.document.querySelector('[role=dialog]');
 const fAircraft=getByLabelText(fDialog,'الطائرة'),fType=getByLabelText(fDialog,'نوع الشهادة'),fExpiry=getByLabelText(fDialog,'تاريخ الانتهاء');
 const fIssue=getByLabelText(fDialog,'تاريخ الإصدار'),fPlace=getByLabelText(fDialog,'مكان الإصدار'),fReg=getByLabelText(fDialog,'المرجع التنظيمي');
 const fValidity=getByLabelText(fDialog,'مدة الصلاحية (أشهر)'),fEffective=getByLabelText(fDialog,'تاريخ السريان');
 await act(async()=>{fireEvent.change(fIssue,{target:{value:relDay(-100)}})});
 // 5o-1: duplicate warning appears for aircraft+type with an existing certificate
 await act(async()=>{fireEvent.change(fAircraft,{target:{value:'p1'}})});
 await act(async()=>{fireEvent.change(fType,{target:{value:'insurance'}})});
 ok(fDialog.textContent.includes('توجد شهادة أخرى'),'duplicate warning rendered for p1+insurance');
 ok(fDialog.textContent.includes('سيضيف شهادة جديدة مستقلة'),'warning discloses add-new semantics');
 // 5o-2: warning clears when the pair no longer conflicts
 await act(async()=>{fireEvent.change(fType,{target:{value:'noise'}})});
 ok(!fDialog.textContent.includes('توجد شهادة أخرى'),'warning clears for a non-conflicting pair');
 ok(fDialog.textContent.includes('شهادة الضوضاء صادرة عادةً بلا تاريخ انتهاء'),'noise type hint shown');
 // 5o-3: renewable type → required marker + hint, empty expiry blocked client-side with Arabic message
 await act(async()=>{fireEvent.change(fType,{target:{value:'cofr'}})});
 ok(expiryRequiredMark(fDialog),'required marker shown for renewable type');
 ok(fDialog.textContent.includes('وثيقة قابلة للتجديد'),'renewable hint shown');
 await act(async()=>{fireEvent.change(fIssue,{target:{value:relDay(-100)}})});
 await act(async()=>{fireEvent.submit(fDialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('تاريخ الانتهاء مطلوب لهذا النوع من الشهادات'),'empty expiry blocked with Arabic message');
 eq(calls.filter(c=>c.method==='POST').length,0,'blocked save never reaches the server');
 // 5o-4: live badge preview tracks the typed expiry date
 await act(async()=>{fireEvent.change(fExpiry,{target:{value:relDay(15)}})});
 ok(fDialog.textContent.includes('قريب الانتهاء'),'live badge shows expiring-soon inside the form');
 await act(async()=>{fireEvent.change(fExpiry,{target:{value:relDay(400)}})});
 ok(fDialog.textContent.includes('ساري'),'live badge shows valid inside the form');
 // 5o-5: valid renewable save passes client gate and issues POST
 await act(async()=>{fireEvent.change(fValidity,{target:{value:'12'}})});
 await act(async()=>{fireEvent.change(fEffective,{target:{value:relDay(-100)}})});
 await act(async()=>{fireEvent.change(fPlace,{target:{value:'cologne-easa'}})});
 await act(async()=>{fireEvent.change(fReg,{target:{value:'EASA Part-21'}})});
 await act(async()=>{fireEvent.submit(fDialog.querySelector('form'))});
 await waitFor(()=>calls.some(c=>c.method==='POST'),{timeout:3000});
 const cofrPost=calls.find(c=>c.method==='POST');
 ok(cofrPost,'renewable certificate POST issued after filling mandatory expiry');
 eq(cofrPost.body.get('certificateType'),'cofr');eq(cofrPost.body.get('expiryDate'),relDay(400));
 eq(cofrPost.body.get('placeOfIssue'),'cologne-easa');eq(cofrPost.body.get('regulationReference'),'EASA Part-21');
 eq(cofrPost.body.get('validityMonths'),'12');eq(cofrPost.body.get('effectiveDate'),relDay(-100));
 // 5o-6: no-expiry table row shows a neutral badge (not green ساري)
 const noneRow=[...win.document.querySelectorAll('tbody tr:not(.cert-group-header)')].find(r=>r.textContent.includes('بلا تاريخ انتهاء'));
 ok(noneRow,'no-expiry row exists');
 ok(noneRow.querySelector('.badge').className.includes('closed'),'no-expiry row uses neutral badge');
 ok(noneRow.textContent.includes('أكمل تاريخ الانتهاء'),'no-expiry row nudges completion');
 // ─── 5p. Settings-managed type list synchronization ───────────────────────
 // 5p-1: deactivated type label still resolves in the table (c5 uses inactive 'other')
 const inactiveRow=[...win.document.querySelectorAll('tbody tr:not(.cert-group-header)')].find(r=>r.textContent.includes('NC-9'));
 ok(inactiveRow,'row saved with a deactivated type is still listed');
 ok(inactiveRow.textContent.includes('أخرى'),'deactivated type label resolves for old records');
 // 5p-2: add-modal dropdown lists ACTIVE types only (custom types included)
 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة شهادة طائرة'}))});
 const sDialog=win.document.querySelector('[role=dialog]');
 const sType=getByLabelText(sDialog,'نوع الشهادة');
 const optionValues=[...sType.querySelectorAll('option')].map(o=>o.value);
 ok(optionValues.includes('custom_learning_pool'),'active custom type appears in the form dropdown');
 ok(optionValues.includes('custom_camo_mandate'),'active renewable custom type appears in the form dropdown');
 ok(!optionValues.includes('other'),'deactivated built-in type hidden from the form dropdown');
 eq(sType.value,'cofa','first active type is the default selection');
 // 5p-3: filter dropdown keeps ALL types so old records stay filterable
 const filterType=getByLabelText(win.document,'تصفية نوع الشهادة');
 ok([...filterType.querySelectorAll('option')].some(o=>o.value==='other'),'deactivated type still filterable');
 // 5p-4: optional custom type → custom hint, no required marker
 await act(async()=>{fireEvent.change(sType,{target:{value:'custom_learning_pool'}})});
 ok(sDialog.textContent.includes('نوع مخصص'),'optional custom type shows the custom hint');
 ok(!expiryRequiredMark(sDialog),'optional custom type does not force expiry');
 // 5p-5: renewable custom type → required marker + client-side empty-expiry block
 await act(async()=>{fireEvent.change(sType,{target:{value:'custom_camo_mandate'}})});
 ok(expiryRequiredMark(sDialog),'renewable custom type shows the required marker');
 ok(sDialog.textContent.includes('وثيقة قابلة للتجديد'),'renewable custom type shows the renewable hint');
 await act(async()=>{fireEvent.change(getByLabelText(sDialog,'تاريخ الإصدار'),{target:{value:relDay(-10)}})});
 calls=[];
 await act(async()=>{fireEvent.submit(sDialog.querySelector('form'))});
 ok(win.document.body.textContent.includes('تاريخ الانتهاء مطلوب لهذا النوع من الشهادات'),'renewable custom type blocks empty expiry client-side');
 eq(calls.filter(c=>c.method==='POST').length,0,'blocked custom-renewable save never reaches the server');
 // 5p-6: editing a record whose type is now deactivated keeps the type visible and marked
 await act(async()=>{fireEvent.click(getByLabelText(sDialog,'إغلاق').closest('button'))});
 const editButtons=getAllByRole(win.document,'button',{name:/تعديل شهادة/});
 await act(async()=>{fireEvent.click(editButtons[editButtons.length-1])});
 const eDialog=win.document.querySelector('[role=dialog]');
 const eType=getByLabelText(eDialog,'نوع الشهادة');
 eq(eType.value,'other','edit keeps the deactivated type selected');
 ok([...eType.querySelectorAll('option')].some(o=>o.value==='other'&&o.textContent.includes('معطل')),'deactivated type visible in edit mode with a disabled tag');
 await act(async()=>{fireEvent.click(getByRole(eDialog,'button',{name:'إلغاء'}))});
 ok(!win.document.querySelector('[role=dialog]'),'cancel closes the edit dialog');
 await act(async()=>{root3.unmount()});
// ─── 6. Multi-file save/load ─────────────────────────────────────────────
// 6a. Logic: multiple file version ids are preserved
const mfNorm=normalizeCertificate({...base,fileVersionIds:['v-a','v-b']},null,{id:'plane-1',data:{name:'JY-AAA'}});
eq(mfNorm.fileVersionId,'v-a','multi-file: primary id is first');
eq(mfNorm.fileVersionIds,['v-a','v-b'],'multi-file: all ids preserved');
// 6b. Logic: legacy single id is normalised to an array
const legacyNorm=normalizeCertificate({...base,fileVersionId:'v-legacy'},null,{id:'plane-1',data:{name:'JY-AAA'}});
eq(legacyNorm.fileVersionIds,['v-legacy'],'legacy single file becomes a one-element array');
// 6c. Logic: empty replacement preserves the existing file ids
const preservedNorm=normalizeCertificate({...base,fileVersionIds:[]},{data:{...base,fileVersionId:'v-keep',fileVersionIds:['v-keep']}},{id:'plane-1',data:{name:'JY-AAA'}});
eq(preservedNorm.fileVersionIds,['v-keep'],'empty replacement preserves existing files');
// 6d. DOM: selecting two files sends two file entries
const root4=createRoot(win.document.getElementById('root'));
await act(async()=>{root4.render(React.createElement(AircraftCertificates,{permissions:['read','manage_technical'],onChanged:async()=>{onChangedCalls++}}))});
await waitFor(()=>win.document.querySelector('table'));
calls=[];
await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة شهادة طائرة'}))});
const mfDialog=win.document.querySelector('[role=dialog]');
const mfAircraft=getByLabelText(mfDialog,'الطائرة'),mfType=getByLabelText(mfDialog,'نوع الشهادة');
const mfIssue=getByLabelText(mfDialog,'تاريخ الإصدار'),mfExpiry=getByLabelText(mfDialog,'تاريخ الانتهاء');
const mfInput=getByLabelText(mfDialog,'ملف الشهادة');
ok(mfInput.disabled,'multi-file upload disabled until required fields are completed');
await act(async()=>{fireEvent.change(mfAircraft,{target:{value:'p1'}})});
await act(async()=>{fireEvent.change(mfType,{target:{value:'cofa'}})});
await act(async()=>{fireEvent.change(mfIssue,{target:{value:relDay(0)}})});
await act(async()=>{fireEvent.change(mfExpiry,{target:{value:relDay(365)}})});
await act(async()=>{fireEvent.change(getByLabelText(mfDialog,'مدة الصلاحية (أشهر)'),{target:{value:'12'}})});
await act(async()=>{fireEvent.change(getByLabelText(mfDialog,'تاريخ السريان'),{target:{value:relDay(0)}})});
await act(async()=>{fireEvent.change(getByLabelText(mfDialog,'مكان الإصدار'),{target:{value:'amman-carc'}})});
await act(async()=>{fireEvent.change(getByLabelText(mfDialog,'المرجع التنظيمي'),{target:{value:'CAR 21'}})});
ok(!mfInput.disabled,'multi-file upload enabled after all required fields are valid');
const mf1=new win.File(['%PDF-1.4'],'a.pdf',{type:'application/pdf'});
const mf2=new win.File(['%PDF-1.4'],'b.pdf',{type:'application/pdf'});
await act(async()=>{fireEvent.change(mfInput,{target:{files:[mf1,mf2]}})});
await act(async()=>{fireEvent.submit(mfDialog.querySelector('form'))});
await waitFor(()=>calls.some(c=>c.method==='POST'));
const mfPost=calls.find(c=>c.method==='POST');
eq(mfPost.body.getAll('file').length,2,'two selected files are sent as two file entries');
eq(mfPost.body.has('id'),false,'multi-file add sends no id (new independent certificate)');
await act(async()=>{fireEvent.click(getByRole(mfDialog,'button',{name:'إغلاق'}))});
await act(async()=>{root4.unmount()});
// 6e. Logic: file list helper prefers files[] and keeps legacy single-file records
eq(certFileList({file:{name:'one.pdf'}}).length,1,'certFileList falls back to legacy single file');
eq(certFileList({file:{name:'one.pdf'},files:[{name:'a.pdf'},{name:'b.pdf'}]}).length,2,'certFileList prefers the files array');
eq(certFileList(null).length,0,'certFileList tolerates empty records');
// 6f. DOM: separate selections append; duplicate ignored; per-file remove; remaining files sent
const root5=createRoot(win.document.getElementById('root'));
await act(async()=>{root5.render(React.createElement(AircraftCertificates,{permissions:['read','manage_technical'],onChanged:async()=>{onChangedCalls++}}))});
await waitFor(()=>win.document.querySelector('table'));
calls=[];
await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'إضافة شهادة طائرة'}))});
const mf2Dialog=win.document.querySelector('[role=dialog]');
await act(async()=>{fireEvent.change(getByLabelText(mf2Dialog,'الطائرة'),{target:{value:'p1'}})});
await act(async()=>{fireEvent.change(getByLabelText(mf2Dialog,'نوع الشهادة'),{target:{value:'cofa'}})});
await act(async()=>{fireEvent.change(getByLabelText(mf2Dialog,'تاريخ الإصدار'),{target:{value:relDay(0)}})});
await act(async()=>{fireEvent.change(getByLabelText(mf2Dialog,'تاريخ الانتهاء'),{target:{value:relDay(365)}})});
await act(async()=>{fireEvent.change(getByLabelText(mf2Dialog,'مدة الصلاحية (أشهر)'),{target:{value:'12'}})});
await act(async()=>{fireEvent.change(getByLabelText(mf2Dialog,'تاريخ السريان'),{target:{value:relDay(0)}})});
await act(async()=>{fireEvent.change(getByLabelText(mf2Dialog,'مكان الإصدار'),{target:{value:'amman-carc'}})});
await act(async()=>{fireEvent.change(getByLabelText(mf2Dialog,'المرجع التنظيمي'),{target:{value:'CAR 21'}})});
const stepInput=getByLabelText(mf2Dialog,'ملف الشهادة');
const sf1=new win.File(['%PDF-1.4'],'page-1.pdf',{type:'application/pdf'});
const sf2=new win.File(['%PDF-1.4'],'page-2.pdf',{type:'application/pdf'});
await act(async()=>{fireEvent.change(stepInput,{target:{files:[sf1]}})});
await act(async()=>{fireEvent.change(stepInput,{target:{files:[sf2]}})});
ok(mf2Dialog.textContent.includes('page-1.pdf')&&mf2Dialog.textContent.includes('page-2.pdf'),'second selection appends instead of replacing');
ok(mf2Dialog.textContent.includes('الملفات المختارة (2)'),'selected files count shown for multiple files');
await act(async()=>{fireEvent.change(stepInput,{target:{files:[sf2]}})});
eq(mf2Dialog.querySelectorAll('button[aria-label^="إزالة الملف"]').length,2,'duplicate selection is ignored');
await act(async()=>{fireEvent.click(getByLabelText(mf2Dialog,'إزالة الملف page-1.pdf'))});
ok(!mf2Dialog.textContent.includes('page-1.pdf'),'removing one selected file deletes only that file');
ok(mf2Dialog.textContent.includes('page-2.pdf'),'other selected file stays after removal');
const sf3=new win.File(['%PDF-1.4'],'page-3.pdf',{type:'application/pdf'});
await act(async()=>{fireEvent.change(stepInput,{target:{files:[sf3]}})});
await act(async()=>{fireEvent.submit(mf2Dialog.querySelector('form'))});
await waitFor(()=>calls.some(c=>c.method==='POST'));
const stepPost=calls.find(c=>c.method==='POST');
eq(stepPost.body.getAll('file').length,2,'both remaining selected files are sent');
eq(stepPost.body.has('id'),false,'second certificate same aircraft+type posts without id');
await act(async()=>{root5.unmount()});

 console.log(`\nRESULT: ${checks} checks passed, 0 failed`);
}catch(e){console.error('FAIL:',e.message);process.exit(1)}
