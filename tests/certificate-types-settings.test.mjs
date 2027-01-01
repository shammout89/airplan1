// 0.25.0 — Settings-managed aircraft certificate types synchronized with the
// new-certificate form. Validates the managed list normalizer, the tolerant
// reader, managed expiry enforcement, custom-type acceptance on the restore
// path, and the normalizeSetting wiring — mirroring reason-code-settings.test.mjs.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {defaultCertificateTypeItems,normalizeCertificateTypeList,certificateItemsFromSetting,certificateExpiryRequiredIds,BUILTIN_CERTIFICATE_TYPE_ITEMS,CUSTOM_CERTIFICATE_TYPE_PATTERN} from './lib/certificate-types';export {normalizeSetting} from './lib/settings';export {certificateExpiryError,normalizeCertificate,certificateTypes,CERTIFICATES_REQUIRING_EXPIRY} from './lib/fleet-compliance';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/cert-types-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm'
});

const {defaultCertificateTypeItems,normalizeCertificateTypeList,certificateItemsFromSetting,certificateExpiryRequiredIds,BUILTIN_CERTIFICATE_TYPE_ITEMS,CUSTOM_CERTIFICATE_TYPE_PATTERN,normalizeSetting,certificateExpiryError,normalizeCertificate,certificateTypes,CERTIFICATES_REQUIRING_EXPIRY}=await import('../.sites-runtime/cert-types-test.mjs');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++},throws=(fn,m)=>{assert.throws(fn,Error,m);checks++};

// 1) Six built-in types seeded as defaults; expiry behaviour matches CERTIFICATES_REQUIRING_EXPIRY
eq(defaultCertificateTypeItems.length,12,'twelve built-in certificate types');
eq(defaultCertificateTypeItems.every(i=>i.active===true&&i.builtin===true),true,'defaults active and builtin');
eq(defaultCertificateTypeItems.filter(i=>i.requiresExpiry).map(i=>i.id).sort().join(','),CERTIFICATES_REQUIRING_EXPIRY.slice().sort().join(','),'requiresExpiry mapping matches the renewable documents list');
eq(defaultCertificateTypeItems.filter(i=>!i.requiresExpiry).map(i=>i.id).sort().join(','),['apu_certificate','cofa','engine_certificate','etops','noise','other','rvsm','weight_balance'].join(','),'optional-expiry types stay optional');
eq(certificateTypes.map(t=>t.id+'/'+t.label).join('|'),defaultCertificateTypeItems.map(i=>i.id+'/'+i.label).join('|'),'fleet-compliance certificateTypes mirrors the builtin labels');

// 2) normalizeCertificateTypeList accepts a valid managed list with custom types
const base=defaultCertificateTypeItems.map(i=>({...i}));
const withCustom=[...base,{id:'custom_camo_warranty_2026',label:'شهادة ضمان المُصنّع',active:true,requiresExpiry:false,builtin:false},{id:'custom_annual_review',label:'وثيقة المراجعة السنوية',active:true,requiresExpiry:true}];
const normalized=normalizeCertificateTypeList({items:withCustom});
eq(normalized.items.length,14,'managed list keeps built-ins plus additions');
eq(normalized.items[12].id,'custom_camo_warranty_2026','custom id preserved');
eq(normalized.items[13].requiresExpiry,true,'custom renewable flag preserved');
eq(normalizeCertificateTypeList({items:[{id:'custom_x1',label:'نوع بدون حالة'}]}).items[0].active,true,'active defaults to true');
eq(normalizeCertificateTypeList({items:[{id:'custom_x2',label:'نوع بدون سلوك انتهاء'}]}).items[0].requiresExpiry,false,'custom requiresExpiry defaults to false');
eq(normalizeCertificateTypeList({items:[{id:'other',label:'أخرى — محدثة'}]}).items[0].builtin,true,'builtin flag forced from the stable id');

// 3) Validation rejects malformed lists
throws(()=>normalizeCertificateTypeList({items:[]}),'empty list rejected');
throws(()=>normalizeCertificateTypeList({items:base.concat(Array.from({length:55},(_,n)=>({id:'custom_x'+n,label:'نوع '+n})))}),'list above 60 items rejected');
throws(()=>normalizeCertificateTypeList({items:[{id:'bad id!',label:'نوع'}]}),'invalid custom id rejected');
throws(()=>normalizeCertificateTypeList({items:[{id:'unprefixed_type',label:'نوع'}]}),'custom id without custom_ prefix rejected');
throws(()=>normalizeCertificateTypeList({items:[{id:'custom_ok',label:''}]}),'empty label rejected');
throws(()=>normalizeCertificateTypeList({items:[{id:'custom_ok',label:'x'.repeat(81)}]}),'label above 80 chars rejected');
throws(()=>normalizeCertificateTypeList({items:[{id:'custom_ok',label:'سطر\nبسطر'}]}),'control chars in label rejected');
throws(()=>normalizeCertificateTypeList({items:[{id:'custom_a',label:'نفس التسمية'},{id:'custom_b',label:'نفس التسمية'}]}),'duplicate label rejected');
throws(()=>normalizeCertificateTypeList({items:[{id:'custom_a',label:'واحدة'},{id:'custom_a',label:'أخرى'}]}),'duplicate id rejected');
throws(()=>normalizeCertificateTypeList({items:[{id:'unknown_builtin',label:'نوع غير مدمج'}]}),'non-builtin non-custom id rejected');

// 4) Audit protection: no deletion and no id mutation of prior items; deactivate/relabel allowed
const prior={items:base.concat([{id:'custom_old_pool',label:'وثيقة قديمة مسجلة',active:false,requiresExpiry:true,builtin:false}])};
throws(()=>normalizeCertificateTypeList({items:base},prior),'deleting a prior item is rejected');
const deactivated=normalizeCertificateTypeList({items:prior.items.map(i=>i.id==='cofr'?{...i,active:false}:i)},prior);
eq(deactivated.items.find(i=>i.id==='cofr').active,false,'deactivating a built-in type is allowed (user decision #2)');
const relabeled=normalizeCertificateTypeList({items:prior.items.map(i=>i.id==='custom_old_pool'?{...i,label:'وثيقة قديمة — تسمية جديدة'}:i)},prior);
eq(relabeled.items.find(i=>i.id==='custom_old_pool').label,'وثيقة قديمة — تسمية جديدة','relabeling a prior item is allowed');
const forcedExpiry=normalizeCertificateTypeList({items:prior.items.map(i=>i.id==='cofa'?{...i,requiresExpiry:true}:i)},prior);
eq(forcedExpiry.items.find(i=>i.id==='cofa').requiresExpiry,false,'builtin requiresExpiry behaviour is fixed (user decision #1)');

// 4b) New built-in types merge into saved lists without losing saved state
const oldSaved=[
 {id:'cofa',label:'CofA محلي',active:true,requiresExpiry:false,builtin:true},
 {id:'cofr',label:'شهادة التسجيل (CofR)',active:false,requiresExpiry:true,builtin:true},
 {id:'insurance',label:'وثيقة التأمين',active:true,requiresExpiry:true,builtin:true},
 {id:'radio_license',label:'رخصة المحطة اللاسلكية',active:true,requiresExpiry:true,builtin:true},
 {id:'noise',label:'شهادة الضوضاء',active:true,requiresExpiry:false,builtin:true},
 {id:'other',label:'أخرى',active:true,requiresExpiry:false,builtin:true},
 {id:'custom_legacy_6',label:'وثيقة قديمة محفوظة',active:false,requiresExpiry:true,builtin:false},
];
const mergedReader=certificateItemsFromSetting({data:{items:oldSaved}});
eq(mergedReader.length,13,'old saved list plus six new built-ins');
eq(mergedReader.find(i=>i.id==='cofa').label,'CofA محلي','saved built-in relabel preserved');
eq(mergedReader.find(i=>i.id==='cofr').active,false,'saved built-in deactivation preserved');
eq(mergedReader.find(i=>i.id==='custom_legacy_6').active,false,'saved custom item state preserved');
eq(mergedReader.slice(-6).map(i=>i.id).sort().join(','),['apu_certificate','arc','engine_certificate','etops','rvsm','weight_balance'].join(','),'new built-ins appended in default order');
eq(mergedReader.find(i=>i.id==='arc').requiresExpiry,true,'new built-in carries its fixed expiry rule');
const mergedNormalized=normalizeCertificateTypeList({items:oldSaved},{items:oldSaved});
eq(mergedNormalized.items.length,13,'normalizer heals saved list with missing built-ins');
eq(mergedNormalized.items.find(i=>i.id==='cofr').active,false,'normalizer keeps saved deactivation while merging');
eq(mergedNormalized.items.find(i=>i.id==='arc').builtin,true,'merged built-in marked builtin');
const mergedSetting=normalizeSetting('certificate_types','list',{items:oldSaved},[],{items:oldSaved});
eq(mergedSetting.items.length,13,'settings save path merges new built-ins too');
const sixBuiltins=oldSaved.slice(0,6),manyCustom=Array.from({length:48},(_,n)=>({id:'custom_m'+n,label:'نوع '+n}));
eq(normalizeCertificateTypeList({items:[...sixBuiltins,...manyCustom]}).items.length,60,'merged list at the 60 item cap is accepted');
throws(()=>normalizeCertificateTypeList({items:[...sixBuiltins,...manyCustom,{id:'custom_over',label:'زيادة'}]}),'merged list above the 60 item cap is rejected');

// 5) normalizeSetting wiring: only code 'list' accepted, prior flows through
eq(normalizeSetting('certificate_types','list',{items:withCustom},[]).items.length,14,'normalizeSetting accepts certificate_types/list');
throws(()=>normalizeSetting('certificate_types','other',{items:withCustom},[]),'non-list code rejected');
throws(()=>normalizeSetting('certificate_types','list',{items:base},[],prior),'normalizeSetting enforces no-delete via prior');

// 6) Tolerant reader: defaults on absence, coerces/cleans garbage without throwing
eq(certificateItemsFromSetting(null).length,12,'missing setting falls back to defaults');
eq(certificateItemsFromSetting({data:{}}).length,12,'setting without items falls back to defaults');
const messy=certificateItemsFromSetting({data:{items:[{id:'cofr',label:'شهادة التسجيل (CofR)',active:false},{id:'custom_good',label:'وثيقة جيدة',requiresExpiry:true},{id:'garbage!!',label:'فات'},{id:'custom_dup',label:'أ'},{id:'custom_dup',label:'ب'},{id:'other'}]}});
eq(messy.length,14,'invalid/duplicate entries dropped; valid entries plus missing built-ins kept');
eq(messy.find(i=>i.id==='cofr').active,false,'deactivated builtin passes through');
eq(messy.find(i=>i.id==='custom_good').requiresExpiry,true,'custom renewable flag read');
eq(messy.find(i=>i.id==='other').label,'other','missing label falls back to the id');

// 7) Managed expiry enforcement: custom renewable/optional behave like built-ins
const items=certificateItemsFromSetting({data:{items:withCustom}});
eq(certificateExpiryRequiredIds(items).sort().join(','),['arc','cofr','insurance','radio_license','custom_annual_review'].sort().join(','),'expiry-required ids derive from the managed list');
ok(certificateExpiryError('custom_annual_review','',items).includes('تاريخ الانتهاء مطلوب'),'custom renewable type enforces expiry');
eq(certificateExpiryError('custom_camo_warranty_2026','',items),'','custom optional type allows empty expiry');
ok(certificateExpiryError('cofr','',items).includes('مطلوب'),'builtin renewable still enforced with managed list');
eq(certificateExpiryError('cofa','',items),'','builtin optional still allowed with managed list');
ok(certificateExpiryError('cofr','').includes('مطلوب'),'without a managed list the built-in defaults apply');
eq(certificateExpiryError('custom_annual_review',''),'','custom type without a managed list stays permissive (restore path)');

// 8) normalizeCertificate accepts safe custom ids and rejects garbage (restore path)
const plane={id:'plane-1',data:{name:'JY-AAA'}};
ok(normalizeCertificate({aircraftId:'plane-1',certificateType:'custom_annual_review',certificateNumber:'AR-2026-7',issueDate:'2025-06-01',expiryDate:'2026-06-01',issuingAuthority:'دائرة الكاموا',notes:''},null,plane),'custom type survives normalizeCertificate (restore path)');
throws(()=>normalizeCertificate({...base[0],certificateType:'weird type!!'},null,plane),'garbage type id rejected');
ok(CUSTOM_CERTIFICATE_TYPE_PATTERN.test('custom_a-B_9')&&!CUSTOM_CERTIFICATE_TYPE_PATTERN.test('custom_')&&!CUSTOM_CERTIFICATE_TYPE_PATTERN.test('custom_'+('x'.repeat(41))),'pattern boundaries: min length, non-empty suffix, 40-char cap');

console.log(`${checks} certificate type settings checks passed: twelve seeded built-ins with fixed expiry behaviour, managed list normalization, malformed input rejection, no-delete audit protection with deactivate/relabel allowed, fixed builtin expiry behaviour, normalizeSetting wiring, tolerant reader fallback, managed custom-type expiry enforcement and restore-path custom acceptance.`);
