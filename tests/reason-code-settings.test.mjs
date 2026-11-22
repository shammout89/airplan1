import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {correctionReasonCodes,reasonCodeLabel,isValidReasonCode,defaultReasonItems,normalizeReasonList} from './lib/correction-reasons';export {normalizeSetting} from './lib/settings';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/reason-code-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm'
});

const {correctionReasonCodes,reasonCodeLabel,isValidReasonCode,defaultReasonItems,normalizeReasonList,normalizeSetting}=await import('../.sites-runtime/reason-code-test.mjs');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},throws=(fn,m)=>{assert.throws(fn,Error,m);checks++};

// 1) Six built-in codes seeded as default items, all active, with stable ids
eq(defaultReasonItems.length,6,'six default reason codes');
eq(defaultReasonItems.every(i=>i.active===true&&i.builtin===true&&i.id==='builtin-'+i.code),true,'defaults active, builtin, stable ids');
eq(Object.keys(correctionReasonCodes).length,6,'six built-in label entries');
eq(reasonCodeLabel('no_such_code'),'غير محدد','unknown code falls back to غير محدد');
eq(isValidReasonCode('data_entry'),true,'data_entry is a built-in code');
eq(isValidReasonCode('custom_x'),false,'custom code is not built-in');

// 2) normalizeReasonList accepts a valid managed list and normalizes shapes
const base=defaultReasonItems.map(i=>({...i}));
const withCustom=[...base,{id:'custom-1',code:'camo_acars_2024',label:'انقطاع بيانات ACARS — قرار دائرة الكاموا',active:true}];
const normalized=normalizeReasonList({items:withCustom});
eq(normalized.items.length,7,'managed list keeps built-ins plus addition');
eq(normalized.items[6].code,'camo_acars_2024','addition preserved');
eq(normalizeReasonList({items:[{code:'x1',label:'رمز بدون حالة'}]}).items[0].active,true,'active defaults to true');
eq(normalizeReasonList({items:[{code:'x2',label:'بدون معرف'}]}).items[0].id,'code-x2','id generated from code when absent');

// 3) Validation rejects malformed lists
throws(()=>normalizeReasonList({items:[]}),'empty list rejected');
throws(()=>normalizeReasonList({items:base.concat(Array.from({length:55},(_,n)=>({code:'c'+n,label:'رمز '+n})))}),'list above 60 items rejected');
throws(()=>normalizeReasonList({items:[{code:'bad code!',label:'رمز'}]}),'invalid code key rejected');
throws(()=>normalizeReasonList({items:[{code:'ok_key',label:''}]}),'empty label rejected');
throws(()=>normalizeReasonList({items:[{code:'ok_key',label:'x'.repeat(81)}]}),'label above 80 chars rejected');
throws(()=>normalizeReasonList({items:[{code:'dup',label:'أ'},{code:'dup',label:'ب'}]}),'duplicate code rejected');
throws(()=>normalizeReasonList({items:[{code:'a1',label:'نفس التسمية'},{code:'a2',label:'نفس التسمية'}]}),'duplicate label rejected');

// 4) Audit protection: no deletion and no code mutation of prior items
const prior={items:base};
throws(()=>normalizeReasonList({items:base.slice(0,5)},prior),'deleting a prior item is rejected');
throws(()=>normalizeReasonList({items:base.map(i=>i.code==='data_entry'?{...i,code:'renamed_key'}:i)},prior),'mutating a prior code is rejected');
const relabeled=normalizeReasonList({items:base.map(i=>i.code==='data_entry'?{...i,label:'خطأ إدخال بيانات — محدث'}:i)},prior);
eq(relabeled.items.find(i=>i.code==='data_entry').label,'خطأ إدخال بيانات — محدث','relabeling a prior item is allowed');
const deactivated=normalizeReasonList({items:base.map(i=>i.code==='other'?{...i,active:false}:i)},prior);
eq(deactivated.items.find(i=>i.code==='other').active,false,'deactivating a prior item is allowed');

// 5) normalizeSetting wiring: only code 'list' is accepted, prior flows through
eq(normalizeSetting('correction_reasons','list',{items:withCustom},[]).items.length,7,'normalizeSetting accepts correction_reasons/list');
throws(()=>normalizeSetting('correction_reasons','other',{items:withCustom},[]),'non-list code rejected');
throws(()=>normalizeSetting('correction_reasons','list',{items:base.slice(1)},[],prior),'normalizeSetting enforces no-delete via prior');

console.log(`${checks} correction reason code settings checks passed: six seeded defaults, managed list normalization, malformed input rejection, no-delete/no-mutation audit protection, relabel/deactivate allowed and normalizeSetting wiring.`);
