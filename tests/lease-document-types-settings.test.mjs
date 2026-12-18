// Integration test for the dedicated `lease_document_types` settings kind.
// Verifies: normalizeSetting wiring, code='list' enforcement, no-delete audit
// protection, tolerant reader fallback, and empty-state behaviour when no
// categories are configured.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`export {normalizeAttachmentCategoryList,attachmentCategoriesFromSetting,ATTACHMENT_MODELS,ALLOWED_ATTACHMENT_EXTENSIONS,MAX_ATTACHMENT_CATEGORIES,MAX_ATTACHMENT_CATEGORY_LABEL,MIN_ATTACHMENT_SIZE_MB,MAX_ATTACHMENT_SIZE_MB,DEFAULT_ATTACHMENT_SIZE_MB,DEFAULT_ATTACHMENT_EXTENSIONS} from './lib/attachment-categories';export {normalizeSetting} from './lib/settings';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/lease-doc-types-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm'
});

const {normalizeAttachmentCategoryList,attachmentCategoriesFromSetting,ALLOWED_ATTACHMENT_EXTENSIONS,MAX_ATTACHMENT_CATEGORIES,MAX_ATTACHMENT_CATEGORY_LABEL,MIN_ATTACHMENT_SIZE_MB,MAX_ATTACHMENT_SIZE_MB,DEFAULT_ATTACHMENT_SIZE_MB,DEFAULT_ATTACHMENT_EXTENSIONS,normalizeSetting}=await import('../.sites-runtime/lease-doc-types-test.mjs');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++},throws=(fn,m)=>{assert.throws(fn,Error,m);checks++};

// 1) normalizeAttachmentCategoryList accepts a valid managed list
const item1={id:'custom_lease_doc_1',label:'عقد إيجار — نسخة',active:true,extensions:['pdf','docx'],maxSizeMB:10};
const item2={id:'custom_lease_doc_2',label:'تقرير حالة',active:true,extensions:['pdf','png','jpg'],maxSizeMB:5};
const normalized=normalizeAttachmentCategoryList({items:[item1,item2]});
eq(normalized.items.length,2,'two items accepted');
eq(normalized.items[0].id,'custom_lease_doc_1','first id preserved');
eq(normalized.items[0].label,'عقد إيجار — نسخة','first label preserved');
eq(normalized.items[0].extensions,['pdf','docx'],'extensions preserved');
eq(normalized.items[0].maxSizeMB,10,'maxSizeMB preserved');
eq(normalized.items[1].maxSizeMB,5,'second maxSizeMB preserved');

// 2) Validation: empty list rejected
throws(()=>normalizeAttachmentCategoryList({items:[]}),'empty list rejected');
throws(()=>normalizeAttachmentCategoryList({items:null}),'null items rejected');
throws(()=>normalizeAttachmentCategoryList({}),'missing items rejected');

// 3) Validation: invalid id rejected
throws(()=>normalizeAttachmentCategoryList({items:[{id:'bad id!',label:'doc',extensions:['pdf'],maxSizeMB:10}]}),'invalid id rejected');
throws(()=>normalizeAttachmentCategoryList({items:[{id:'unprefixed',label:'doc',extensions:['pdf'],maxSizeMB:10}]}),'unprefixed id rejected');

// 4) Validation: empty label rejected
throws(()=>normalizeAttachmentCategoryList({items:[{id:'custom_x',label:'',extensions:['pdf'],maxSizeMB:10}]}),'empty label rejected');

// 5) Validation: at least one extension required
throws(()=>normalizeAttachmentCategoryList({items:[{id:'custom_x',label:'doc',extensions:[],maxSizeMB:10}]}),'empty extensions rejected');

// 6) Validation: invalid extension rejected
throws(()=>normalizeAttachmentCategoryList({items:[{id:'custom_x',label:'doc',extensions:['exe'],maxSizeMB:10}]}),'invalid extension rejected');

// 7) Validation: duplicate id rejected
throws(()=>normalizeAttachmentCategoryList({items:[{id:'custom_a',label:'أ',extensions:['pdf'],maxSizeMB:10},{id:'custom_a',label:'ب',extensions:['pdf'],maxSizeMB:10}]}),'duplicate id rejected');

// 8) Validation: duplicate label rejected
throws(()=>normalizeAttachmentCategoryList({items:[{id:'custom_a',label:' same',extensions:['pdf'],maxSizeMB:10},{id:'custom_b',label:' same',extensions:['pdf'],maxSizeMB:10}]}),'duplicate label rejected');

// 9) maxSizeMB clamping
const clamped=normalizeAttachmentCategoryList({items:[{id:'custom_c',label:'clamped',extensions:['pdf'],maxSizeMB:200}]});
eq(clamped.items[0].maxSizeMB,DEFAULT_ATTACHMENT_SIZE_MB,'maxSizeMB defaults when above max');

const clampedLow=normalizeAttachmentCategoryList({items:[{id:'custom_d',label:'low',extensions:['pdf'],maxSizeMB:0}]});
eq(clampedLow.items[0].maxSizeMB,DEFAULT_ATTACHMENT_SIZE_MB,'maxSizeMB defaults when below min');

// 10) Audit protection: no deletion of prior items
const prior={items:[{id:'custom_old',label:'old doc',active:true,extensions:['pdf'],maxSizeMB:10}]};
throws(()=>normalizeAttachmentCategoryList({items:[]},prior),'deleting prior item rejected');
const deactivated=normalizeAttachmentCategoryList({items:[{id:'custom_old',label:'old doc',active:false,extensions:['pdf'],maxSizeMB:10}]},prior);
eq(deactivated.items[0].active,false,'deactivating prior item allowed');

// 11) normalizeSetting wiring: lease_document_types with code 'list'
const settingResult=normalizeSetting('lease_document_types','list',{items:[item1]},[]);
eq(settingResult.items.length,1,'normalizeSetting accepts lease_document_types/list');
eq(settingResult.items[0].id,'custom_lease_doc_1','item preserved through normalizeSetting');

// 12) normalizeSetting rejects non-'list' code
throws(()=>normalizeSetting('lease_document_types','lease_contract',{items:[item1]},[]),'non-list code rejected');
throws(()=>normalizeSetting('lease_document_types','other',{items:[item1]},[]),'arbitrary code rejected');

// 13) normalizeSetting enforces no-delete via prior
const priorSetting={items:[{id:'custom_old',label:'old',active:true,extensions:['pdf'],maxSizeMB:10}]};
throws(()=>normalizeSetting('lease_document_types','list',{items:[]},[],priorSetting),'normalizeSetting enforces no-delete');

// 14) Tolerant reader: empty/missing returns empty array (no defaults for lease_document_types)
eq(attachmentCategoriesFromSetting(null).length,0,'null setting returns empty array');
eq(attachmentCategoriesFromSetting({data:{}}).length,0,'setting without items returns empty array');
eq(attachmentCategoriesFromSetting({data:{items:[]}}).length,0,'empty items returns empty array');

// 15) Tolerant reader: valid items pass through
const read=attachmentCategoriesFromSetting({data:{items:[{id:'custom_r1',label:'readable',active:true,extensions:['pdf'],maxSizeMB:8}]}});
eq(read.length,1,'one valid item read');
eq(read[0].id,'custom_r1','read id preserved');
eq(read[0].label,'readable','read label preserved');
eq(read[0].maxSizeMB,8,'read maxSizeMB preserved');

// 16) Tolerant reader: invalid entries dropped
const messy=attachmentCategoriesFromSetting({data:{items:[
 {id:'custom_good',label:'good',active:true,extensions:['pdf'],maxSizeMB:10},
 {id:'bad id!',label:'bad',extensions:['pdf'],maxSizeMB:10},
 {id:'custom_dup',label:'a'},{id:'custom_dup',label:'b'},
 {id:'custom_noext',label:'noext',extensions:[],maxSizeMB:10}
]}});
eq(messy.length,3,'invalid id dropped, duplicates collapsed, empty-ext defaulted');
eq(messy[0].id,'custom_good','first valid entry preserved');

// 17) Empty-state: when no categories configured, activeCats is empty
const emptyCats=attachmentCategoriesFromSetting(null);
const activeCats=emptyCats.filter((c)=>c.active!==false);
eq(activeCats.length,0,'no active categories when unconfigured');

// 18) maxSizeMB clamping in reader
const clampedRead=attachmentCategoriesFromSetting({data:{items:[{id:'custom_cl',label:'clamped',extensions:['pdf'],maxSizeMB:999}]}});
eq(clampedRead[0].maxSizeMB,DEFAULT_ATTACHMENT_SIZE_MB,'reader defaults maxSizeMB when out of range');

const defaultExtRead=attachmentCategoriesFromSetting({data:{items:[{id:'custom_de',label:'defaultext',maxSizeMB:10}]}});
eq(defaultExtRead[0].extensions.length>0,true,'reader defaults extensions when missing');

console.log(`${checks} lease document types settings checks passed: normalization, validation, no-delete audit protection, normalizeSetting wiring, tolerant reader, and empty-state fallback.`);
