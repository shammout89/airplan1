// 0.26.0 — Settings-managed aircraft certificate issuing authorities (synchronized
// dropdown like certificate types), plus the managed default validity months that
// powers the auto-suggested expiry in the new/renew certificate form. Validates the
// authority normalizer, the tolerant reader, the API write rule (unknown/inactive
// rejection with legacy-value exception), validity-month normalization, and the
// day-clamped month arithmetic — mirroring certificate-types-settings.test.mjs.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {defaultIssuingAuthorityItems,normalizeIssuingAuthorityList,issuingAuthorityItemsFromSetting,issuingAuthorityWriteError,BUILTIN_ISSUING_AUTHORITY_ITEMS,CUSTOM_ISSUING_AUTHORITY_PATTERN} from './lib/issuing-authorities';export {defaultCertificateTypeItems,normalizeCertificateTypeList,certificateItemsFromSetting,addMonthsISO,MAX_DEFAULT_VALIDITY_MONTHS} from './lib/certificate-types';export {normalizeSetting} from './lib/settings';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/cert-authorities-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm'
});

const {defaultIssuingAuthorityItems,normalizeIssuingAuthorityList,issuingAuthorityItemsFromSetting,issuingAuthorityWriteError,BUILTIN_ISSUING_AUTHORITY_ITEMS,CUSTOM_ISSUING_AUTHORITY_PATTERN,defaultCertificateTypeItems,normalizeCertificateTypeList,certificateItemsFromSetting,addMonthsISO,MAX_DEFAULT_VALIDITY_MONTHS,normalizeSetting}=await import('../.sites-runtime/cert-authorities-test.mjs');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++},throws=(fn,m)=>{assert.throws(fn,Error,m);checks++};

// 1) Four built-in authorities seeded as defaults, all active
eq(defaultIssuingAuthorityItems.length,4,'four built-in issuing authorities');
eq(defaultIssuingAuthorityItems.map(i=>i.id).sort().join(','),['carc','easa','faa','gcaa'].sort().join(','),'authority ids: CARC/GCAA/EASA/FAA');
eq(defaultIssuingAuthorityItems.every(i=>i.active===true&&i.builtin===true&&i.label),true,'defaults active, builtin and labeled');

// 2) normalizeIssuingAuthorityList accepts a valid managed list with custom entries
const base=defaultIssuingAuthorityItems.map(i=>({...i}));
const withCustom=[...base,{id:'custom_icao_bureau',label:'مكتب ICAO الإقليمي',active:true,builtin:false},{id:'custom_faa_aco',label:'مكتب FAA الإقليمي (ACO)'}];
const normalized=normalizeIssuingAuthorityList({items:withCustom});
eq(normalized.items.length,6,'managed list keeps built-ins plus additions');
eq(normalized.items[4].id,'custom_icao_bureau','custom id preserved');
eq(normalized.items[5].active,true,'active defaults to true');
eq(normalizeIssuingAuthorityList({items:[{id:'gcaa',label:'هيئة الطيران المدني العامة — محدثة'}]}).items[0].builtin,true,'builtin flag forced from the stable id');

// 3) Validation rejects malformed lists
throws(()=>normalizeIssuingAuthorityList({items:[]}),'empty list rejected');
throws(()=>normalizeIssuingAuthorityList({items:base.concat(Array.from({length:58},(_,n)=>({id:'custom_x'+n,label:'جهة '+n})))}),'list above 60 items rejected');
throws(()=>normalizeIssuingAuthorityList({items:[{id:'bad id!',label:'جهة'}]}),'invalid custom id rejected');
throws(()=>normalizeIssuingAuthorityList({items:[{id:'unprefixed_org',label:'جهة'}]}),'custom id without custom_ prefix rejected');
throws(()=>normalizeIssuingAuthorityList({items:[{id:'custom_ok',label:''}]}),'empty label rejected');
throws(()=>normalizeIssuingAuthorityList({items:[{id:'custom_ok',label:'x'.repeat(81)}]}),'label above 80 chars rejected');
throws(()=>normalizeIssuingAuthorityList({items:[{id:'custom_ok',label:'سطر\nبسطر'}]}),'control chars in label rejected');
throws(()=>normalizeIssuingAuthorityList({items:[{id:'custom_a',label:'نفس الجهة'},{id:'custom_b',label:'نفس الجهة'}]}),'duplicate label rejected');
throws(()=>normalizeIssuingAuthorityList({items:[{id:'custom_a',label:'واحدة'},{id:'custom_a',label:'أخرى'}]}),'duplicate id rejected');
throws(()=>normalizeIssuingAuthorityList({items:[{id:'unknown_builtin',label:'جهة غير مدمجة'}]}),'non-builtin non-custom id rejected');

// 4) Audit protection: no deletion of prior items; deactivate/relabel allowed
const prior={items:base.concat([{id:'custom_old_office',label:'مكتب قديم مسجل',active:false,builtin:false}])};
throws(()=>normalizeIssuingAuthorityList({items:base},prior),'deleting a prior item is rejected');
const deactivated=normalizeIssuingAuthorityList({items:prior.items.map(i=>i.id==='gcaa'?{...i,active:false}:i)},prior);
eq(deactivated.items.find(i=>i.id==='gcaa').active,false,'deactivating a built-in authority is allowed');
const relabeled=normalizeIssuingAuthorityList({items:prior.items.map(i=>i.id==='custom_old_office'?{...i,label:'مكتب قديم — تسمية جديدة'}:i)},prior);
eq(relabeled.items.find(i=>i.id==='custom_old_office').label,'مكتب قديم — تسمية جديدة','relabeling a prior item is allowed');

// 5) normalizeSetting wiring: only code 'list' accepted, prior flows through
eq(normalizeSetting('issuing_authorities','list',{items:withCustom},[]).items.length,6,'normalizeSetting accepts issuing_authorities/list');
throws(()=>normalizeSetting('issuing_authorities','other',{items:withCustom},[]),'non-list code rejected');
throws(()=>normalizeSetting('issuing_authorities','list',{items:base},[],prior),'normalizeSetting enforces no-delete via prior');

// 6) Tolerant reader: defaults on absence, coerces/cleans garbage without throwing
eq(issuingAuthorityItemsFromSetting(null).length,4,'missing setting falls back to defaults');
eq(issuingAuthorityItemsFromSetting({data:{}}).length,4,'setting without items falls back to defaults');
const messy=issuingAuthorityItemsFromSetting({data:{items:[{id:'gcaa',label:'هيئة الطيران المدني العامة (GCAA)',active:false},{id:'custom_good',label:'جهة جيدة'},{id:'garbage!!',label:'فات'},{id:'custom_dup',label:'أ'},{id:'custom_dup',label:'ب'},{id:'easa'}]}});
eq(messy.length,4,'invalid/duplicate entries dropped, two valid built-ins + one custom kept');
eq(messy.find(i=>i.id==='gcaa').active,false,'deactivated builtin passes through');
eq(messy.find(i=>i.id==='easa').label,'easa','missing label falls back to the id');

// 7) API write rule: unknown/inactive rejected for new records, legacy values kept
const items=issuingAuthorityItemsFromSetting({data:{items:withCustom.map(i=>i.id==='gcaa'?{...i,active:false}:i)}});
eq(issuingAuthorityWriteError('',items),'','empty authority always allowed (optional field)');
eq(issuingAuthorityWriteError('easa',items),'','managed active authority accepted');
ok(issuingAuthorityWriteError('unknown_office',items).includes('غير معتمدة'),'unknown authority rejected for new records');
eq(issuingAuthorityWriteError('دائرة الكاموا',items,'دائرة الكاموا'),'','legacy free-text value kept when updating the same record');
ok(issuingAuthorityWriteError('دائرة الكاموا',items).includes('غير معتمدة'),'legacy free-text value rejected for new records');
ok(issuingAuthorityWriteError('gcaa',items).includes('معطّلة'),'inactive managed authority rejected for new records');
eq(issuingAuthorityWriteError('gcaa',items,'gcaa'),'','inactive authority accepted when updating the record that holds it');
ok(CUSTOM_ISSUING_AUTHORITY_PATTERN.test('custom_a-B_9')&&!CUSTOM_ISSUING_AUTHORITY_PATTERN.test('custom_')&&!CUSTOM_ISSUING_AUTHORITY_PATTERN.test('custom_'+('x'.repeat(41))),'authority pattern boundaries: min length, non-empty suffix, 40-char cap');

// 8) Managed default validity months: normalization bounds and tolerant clamping
const baseTypes=defaultCertificateTypeItems.map(i=>({...i}));
eq(MAX_DEFAULT_VALIDITY_MONTHS,120,'validity cap constant is 120 months');
eq(normalizeCertificateTypeList({items:baseTypes.map(i=>i.id==='insurance'?{...i,defaultValidityMonths:12}:i)}).items.find(i=>i.id==='insurance').defaultValidityMonths,12,'validity months accepted for built-ins (suggestion only, behaviour untouched)');
eq(normalizeCertificateTypeList({items:baseTypes}).items.every(i=>i.defaultValidityMonths===0),true,'missing validity months defaults to 0 (no suggestion)');
throws(()=>normalizeCertificateTypeList({items:baseTypes.map(i=>i.id==='insurance'?{...i,defaultValidityMonths:121}:i)}),'validity months above 120 rejected');
throws(()=>normalizeCertificateTypeList({items:baseTypes.map(i=>i.id==='insurance'?{...i,defaultValidityMonths:-1}:i)}),'negative validity months rejected');
throws(()=>normalizeCertificateTypeList({items:baseTypes.map(i=>i.id==='insurance'?{...i,defaultValidityMonths:2.5}:i)}),'fractional validity months rejected');
const messyTypes=certificateItemsFromSetting({data:{items:[{id:'insurance',label:'وثيقة التأمين',defaultValidityMonths:12},{id:'cofa',label:'CofA',defaultValidityMonths:1.5},{id:'cofr',label:'CofR',defaultValidityMonths:200},{id:'noise',label:'الضوضاء',defaultValidityMonths:'abc'}]}});
eq(messyTypes.find(i=>i.id==='insurance').defaultValidityMonths,12,'valid value passes through the tolerant reader');
eq(messyTypes.find(i=>i.id==='cofa').defaultValidityMonths,0,'fractional garbage clamped to 0');
eq(messyTypes.find(i=>i.id==='cofr').defaultValidityMonths,0,'above-cap garbage clamped to 0');
eq(messyTypes.find(i=>i.id==='noise').defaultValidityMonths,0,'non-numeric garbage clamped to 0');

// 9) addMonthsISO: day-clamped month arithmetic (international calendar semantics)
eq(addMonthsISO('2025-06-01',12),'2026-06-01','full year forward');
eq(addMonthsISO('2025-01-31',1),'2025-02-28','Jan 31 + 1 month clamps in a common year');
eq(addMonthsISO('2024-01-31',1),'2024-02-29','Jan 31 + 1 month clamps to Feb 29 in a leap year');
eq(addMonthsISO('2025-03-31',1),'2025-04-30','Mar 31 + 1 month clamps to Apr 30');
eq(addMonthsISO('2025-12-15',2),'2026-02-15','year wrap across December');
eq(addMonthsISO('2025-05-31',12),'2026-05-31','same day preserved after a full year');
eq(addMonthsISO('2025-06-01',120),'2035-06-01','cap boundary of 120 months');
eq(addMonthsISO('2025-02-30',1),'','impossible source date rejected');
eq(addMonthsISO('2025-06-01',0),'','zero months rejected');
eq(addMonthsISO('2025-06-01',121),'','above-cap months rejected');
eq(addMonthsISO('2025-06-01',1.5),'','fractional months rejected');
eq(addMonthsISO('2025-6-1',1),'','non-padded date rejected');
eq(addMonthsISO('',12),'','empty date rejected');
eq(addMonthsISO(undefined,12),'','undefined date rejected');

console.log(`${checks} issuing-authority and validity checks passed: four seeded built-ins, managed list normalization, malformed input rejection, no-delete audit protection with deactivate/relabel allowed, normalizeSetting wiring, tolerant reader fallback, API write rule (unknown/inactive rejection with legacy-value exception), managed default validity months bounds/clamping and day-clamped month arithmetic.`);
