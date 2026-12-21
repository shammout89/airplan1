import assert from 'node:assert/strict';

import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';

await mkdir('.sites-runtime',{recursive:true});
await build({
 stdin:{
  contents:`
   export {default as AirworthinessDirectives} from './app/components/AirworthinessDirectives';
   export {normalizeDirective,normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,adDirectiveStates,complianceForecast,adMatrixSummary,adMatrixCsv,addDays,adEffectivity,adEffectivityLabel,adMsnRange,adDueHorizon} from './lib/fleet-compliance';
  `,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 outfile:'.sites-runtime/ad-test.mjs',
 bundle:true,
 platform:'node',
 format:'esm',
 jsx:'automatic',
 external:['react','react-dom','lucide-react']
});

const {AirworthinessDirectives,normalizeDirective,normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,adDirectiveStates,complianceForecast,adMatrixSummary,adMatrixCsv,addDays,adEffectivity,adEffectivityLabel,adMsnRange,adDueHorizon}=await import('../.sites-runtime/ad-test.mjs');
// 0.72.0 — the verdict is the only effectivity entry point; this alias keeps the
// boolean assertions short.
const applies=(directive,aircraft)=>adEffectivity(directive,aircraft).applicable;

// 1. Business logic checks
assert.throws(()=>normalizeCompliance({status:'compliant'},null,{id:'ad-1'},{id:'plane-1'}),/تاريخ الامتثال مطلوب/);
 // 0.70.0 — «غير منطبق» يلزم مبررًا
 assert.throws(()=>normalizeCompliance({status:'not_applicable',applicability:'not_applicable'},null,{id:'ad-1'},{id:'plane-1'}),/مبرر عدم الانطباق مطلوب/);
 const validNA=normalizeCompliance({status:'not_applicable',applicability:'not_applicable',applicabilityReason:'MSN خارج نطاق التوجيه'},null,{id:'ad-1'},{id:'plane-1'});
 assert.equal(validNA.applicability,'not_applicable');
 assert.equal(validNA.applicabilityReason,'MSN خارج نطاق التوجيه');
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-22'},null,{id:'ad-1'},{id:'plane-1'}),/مرجع الامتثال مطلوب/);
const validInProgress=normalizeCompliance({status:'in_progress'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(validInProgress.status,'in_progress');
const validCompliant=normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-2026-88',evidenceVersionId:'ver-1',notes:'تم الفحص بالموجات فوق الصوتية'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(validCompliant.status,'compliant');
assert.equal(validCompliant.evidenceVersionId,'ver-1');
const validAccomplished=normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-2026-88',accomplishedParts:['PN-1','PN-2']},null,{id:'ad-1'},{id:'plane-1'});
assert.deepEqual(validAccomplished.accomplishedParts,['PN-1','PN-2']);

// 0.18.0: directive management fields
const fullDirective=normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار الحقول الجديدة للتوجيه',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05',authority:'FAA',revision:'R2',complianceCategory:'inspection',recurring:true,recurringIntervalDays:200,supersedesNumber:'AD-2025-99',applicableModels:['A320']},null);
assert.equal(fullDirective.authority,'FAA');
assert.equal(fullDirective.revision,'R2');
assert.equal(fullDirective.complianceCategory,'inspection');
assert.equal(fullDirective.recurring,true);
assert.equal(fullDirective.recurringIntervalDays,200);
assert.equal(fullDirective.supersedesNumber,'AD-2025-99');
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار تكرار بلا بُعد محدد',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05',recurring:true},null),/بُعد تكرار واحداً على الأقل/);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار مدة بلا تكرار للتوجيه',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05',recurringIntervalDays:'30'},null),/تكراري/);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار فئة غير صالحة للتوجيه',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05',complianceCategory:'unknown'},null),/فئة الامتثال غير صالحة/);

// 0.70.0: professional AD fields persist when provided and are omitted when not (backward compat)
const profDirective=normalizeDirective({directiveNumber:'AD-2026-09',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار الحقول الاحترافية للتوجيه',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-09',effectiveDate:'2026-02-01',unsafeCondition:'تشقق في الوصلات الهيكلية',affectedComponents:'وصلات الجناح الرئيسي',partNumbers:'PN-123,PN-456',serialNumbers:'SN-001',serviceBulletinRef:'SB-2026-09',complianceRequirements:'فحص غير إتلافي كل 500 ساعة',initialComplianceDays:90,initialComplianceHours:500,initialComplianceCycles:300,initialComplianceDate:'2026-03-01',initialComplianceBasis:'counter',amoc:'AMOC-2026-09'},null);
assert.equal(profDirective.effectiveDate,'2026-02-01');
assert.equal(profDirective.unsafeCondition,'تشقق في الوصلات الهيكلية');
assert.equal(profDirective.affectedComponents,'وصلات الجناح الرئيسي');
assert.equal(profDirective.partNumbers,'PN-123,PN-456');
assert.equal(profDirective.serialNumbers,'SN-001');
assert.equal(profDirective.serviceBulletinRef,'SB-2026-09');
assert.equal(profDirective.complianceRequirements,'فحص غير إتلافي كل 500 ساعة');
assert.equal(profDirective.initialComplianceDays,90);
assert.equal(profDirective.initialComplianceHours,500);
assert.equal(profDirective.initialComplianceCycles,300);
assert.equal(profDirective.initialComplianceDate,'2026-03-01');
assert.equal(profDirective.initialComplianceBasis,'counter');
assert.equal(profDirective.amoc,'AMOC-2026-09');
// omitted professional fields do not appear on a plain directive
const plainDirective=normalizeDirective({directiveNumber:'AD-2026-10',directiveType:'ad',issueDate:'2026-01-01',subject:'توجيه بدون حقول احترافية',complianceMethod:'فحص تفصيلي',sourceReference:'FAA AD 2026-10'},null);
assert.equal(plainDirective.effectiveDate,undefined);
assert.equal(plainDirective.unsafeCondition,undefined);
assert.equal(plainDirective.amoc,undefined);
// invalid effective date rejected
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-11',directiveType:'ad',issueDate:'2026-01-01',subject:'تاريخ سريان غير صالح',complianceMethod:'فحص',sourceReference:'FAA AD',effectiveDate:'bad'},null),/تاريخ السريان غير صالح/);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-12',directiveType:'ad',issueDate:'2026-01-01',subject:'أساس حد أول غير صالح',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD',initialComplianceBasis:'bogus'},null),/أساس الحد الأول غير صالح/);

// 0.70.0: per-aircraft applicability decision persists and validates
const appComp=normalizeCompliance({status:'not_applicable',applicability:'not_applicable',applicabilityReason:'MSN خارج نطاق التوجيه',assessedBy:'planner-1',assessedAt:'2026-11-22'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(appComp.applicability,'not_applicable');
assert.equal(appComp.applicabilityReason,'MSN خارج نطاق التوجيه');
assert.equal(appComp.assessedBy,'planner-1');
assert.equal(appComp.assessedAt,'2026-11-22');
const appComp2=normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1',applicability:'applicable'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(appComp2.applicability,'applicable');
assert.throws(()=>normalizeCompliance({status:'in_progress',applicability:'bogus'},null,{id:'ad-1'},{id:'plane-1'}),/قرار الانطباق غير صالح/);
assert.throws(()=>normalizeCompliance({status:'in_progress',applicability:'not_applicable',applicabilityReason:'x'},null,{id:'ad-1'},{id:'plane-1'}),/مبرر عدم الانطباق مطلوب/);
// unverified is a stored applicability decision: reason required and status forced to pending
const appUnv=normalizeCompliance({status:'in_progress',applicability:'unverified',applicabilityReason:'MSN غير مسجل على بطاقة الطائرة'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(appUnv.applicability,'unverified');
assert.equal(appUnv.applicabilityReason,'MSN غير مسجل على بطاقة الطائرة');
assert.equal(appUnv.status,'pending');
assert.throws(()=>normalizeCompliance({status:'pending',applicability:'unverified'},null,{id:'ad-1'},{id:'plane-1'}),/مبرر عدم التحقق مطلوب/);
assert.throws(()=>normalizeCompliance({status:'in_progress',applicability:'unverified',applicabilityReason:'x'},null,{id:'ad-1'},{id:'plane-1'}),/مبرر عدم التحقق مطلوب/);
assert.throws(()=>normalizeCompliance({status:'in_progress',assessedBy:'x'.repeat(200)},null,{id:'ad-1'},{id:'plane-1'}),/المسؤول عن التقييم غير صالح/);
assert.throws(()=>normalizeCompliance({status:'in_progress',assessedAt:'13/11/2026'},null,{id:'ad-1'},{id:'plane-1'}),/تاريخ التقييم غير صالح/);
// pending default when applicability omitted
const pendingComp=normalizeCompliance({status:'in_progress'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(pendingComp.applicability,undefined);

// 0.56.0: recurring by flight hours / cycles — the «الأصالة الكاملة» pattern (same three dimensions as lib/recurrence.ts)
const hoursOnly=normalizeDirective({directiveNumber:'AD-2026-03',directiveType:'ad',issueDate:'2026-01-01',subject:'تكراري بالساعات فقط بلا أيام',complianceMethod:'فحص غير إتلافي كل 500 ساعة طيران',sourceReference:'FAA AD 2026-03',recurring:true,recurringIntervalHours:500},null);
assert.equal(hoursOnly.recurringIntervalHours,500);
assert.equal(hoursOnly.recurringIntervalDays,undefined);
const cyclesOnly=normalizeDirective({directiveNumber:'AD-2026-04',directiveType:'ad',issueDate:'2026-01-01',subject:'تكراري بالدورات فقط بلا أيام',complianceMethod:'فحص كل 300 دورة',sourceReference:'EASA AD 2026-04',recurring:true,recurringIntervalCycles:300},null);
assert.equal(cyclesOnly.recurringIntervalCycles,300);
const mixedDims=normalizeDirective({directiveNumber:'AD-2026-05',directiveType:'ad',issueDate:'2026-01-01',subject:'تكراري مزدوج الأبعاد أيام وساعات',complianceMethod:'فحص كل 90 يوماً أو 400 ساعة',sourceReference:'GACA AD 2026-05',recurring:true,recurringIntervalDays:90,recurringIntervalHours:400},null);
assert.equal(mixedDims.recurringIntervalDays,90);assert.equal(mixedDims.recurringIntervalHours,400);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-05',directiveType:'ad',issueDate:'2026-01-01',subject:'فاصل ساعات مرفوض متجاوز',complianceMethod:'فحص تفصيلي دوري',sourceReference:'FAA AD',recurring:true,recurringIntervalHours:1000001},null),/فاصل الساعات غير صالح/);
// الدلالة الموحدة: 0 = «غير مفعّل» (غياب البُعد) لا خطأ — الواجهة ترسل 0 للحقول الفارغة
const zeroDisabled=normalizeDirective({directiveNumber:'AD-2026-06',directiveType:'ad',issueDate:'2026-01-01',subject:'الصفر يعني غير مفعّل في الفواصل',complianceMethod:'فحص تفصيلي دوري',sourceReference:'FAA AD',recurring:true,recurringIntervalDays:200,recurringIntervalHours:0,recurringIntervalCycles:0},null);
assert.equal(zeroDisabled.recurringIntervalDays,200);
assert.equal(zeroDisabled.recurringIntervalHours,undefined);
assert.equal(zeroDisabled.recurringIntervalCycles,undefined);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-06',directiveType:'ad',issueDate:'2026-01-01',subject:'كل الأبعاد أصفار ترفض',complianceMethod:'فحص تفصيلي دوري',sourceReference:'FAA AD',recurring:true,recurringIntervalDays:0,recurringIntervalHours:0,recurringIntervalCycles:0},null),/بُعد تكرار واحداً على الأقل/);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-05',directiveType:'ad',issueDate:'2026-01-01',subject:'فاصل دورات مرفوض كسر',complianceMethod:'فحص تفصيلي دوري',sourceReference:'FAA AD',recurring:true,recurringIntervalCycles:300.5},null),/فاصل الدورات غير صالح/);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-05',directiveType:'ad',issueDate:'2026-01-01',subject:'فواصل بلا تكراري مرفوضة',complianceMethod:'فحص تفصيلي دوري',sourceReference:'FAA AD',recurringIntervalHours:100},null),/حدد التوجيه كتكراري/);
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-05',directiveType:'ad',issueDate:'2026-01-01',subject:'فاصل دورات بلا تكراري مرفوض',complianceMethod:'فحص تفصيلي دوري',sourceReference:'FAA AD',recurringIntervalCycles:100},null),/حدد التوجيه كتكراري/);

// 0.57.0: authority remains an optional managed key in normalizeDirective — the MANDATORY gate lives
// in the API route (certificateExpiryError pattern) so legacy backup rows keep restoring unchanged.
const authTrim=normalizeDirective({directiveNumber:'AD-2026-07',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار تجهيز الجهة المصدرة',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-07',authority:'  FAA  '},null);
assert.equal(authTrim.authority,'FAA');
assert.throws(()=>normalizeDirective({directiveNumber:'AD-2026-08',directiveType:'ad',issueDate:'2026-01-01',subject:'جهة قصيرة مرفوضة',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD',authority:'X'},null),/الجهة المصدرة غير صالحة/);

// 0.56.0: compliance counter readings — mandatory for counter-based directives, guarded like aircraft counters
const hourly={id:'ad-h',data:{recurring:true,recurringIntervalHours:500}};
const cyclic={id:'ad-c',data:{recurring:true,recurringIntervalCycles:300}};
const ac={id:'plane-1',data:{name:'JY-TEST',hours:1200,cycles:600}};
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1'},null,hourly,ac),/قراءة ساعات الطائرة عند الامتثال مطلوبة/);
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1'},null,cyclic,ac),/قراءة دورات الطائرة عند الامتثال مطلوبة/);
const readOk=normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1',complianceHours:'700',complianceCycles:'350'},null,hourly,ac);
assert.equal(readOk.complianceHours,700);assert.equal(readOk.complianceCycles,350);
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1',complianceHours:'1300'},null,hourly,ac),/قراءة الساعات تتجاوز عداد الطائرة الحالي/);
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1',complianceCycles:'700'},null,cyclic,ac),/قراءة الدورات تتجاوز عداد الطائرة الحالي/);
const fractionalOk=normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1',complianceHours:'700.5'},null,hourly,ac);
assert.equal(fractionalOk.complianceHours,700.5); // كسور الساعات مقبولة بنمط خطة الصيانة (نصف ساعة)
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1',complianceCycles:'350.5'},null,cyclic,ac),/قراءة الدورات عند الامتثال غير صالحة/); // الدورات أعداد صحيحة فقط
const prev={data:{complianceHours:700,complianceCycles:350}};
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-23',complianceReference:'WO-2',complianceHours:'600'},prev,hourly,ac),/لا يمكن الرجوع بقراءة الساعات/);
assert.throws(()=>normalizeCompliance({status:'compliant',complianceDate:'2026-11-23',complianceReference:'WO-2',complianceCycles:'340'},prev,cyclic,ac),/لا يمكن الرجوع بقراءة الدورات/);
// قراءة على توجيه غير عدادي اختيارية لكنها تُتحقق، والمحفوظ القديم يبقى عند غياب المدخل
const calOk=normalizeCompliance({status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-1',complianceHours:'800'},null,{id:'ad-x',data:{}},ac);
assert.equal(calOk.complianceHours,800);
const preserved=normalizeCompliance({status:'in_progress'},prev,hourly,ac);
assert.equal(preserved.complianceHours,700);assert.equal(preserved.complianceCycles,350);
const legacyNoReads=normalizeCompliance({status:'in_progress'},null,hourly,ac);
assert.equal(legacyNoReads.complianceHours,undefined);assert.equal(legacyNoReads.complianceCycles,undefined);
// Unknown lifecycle override is safely ignored (the API route validates b.state itself)
const ignoredOverride=normalizeDirective({directiveNumber:'AD-2026-02',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار تجاهل حالة غير معروفة',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-02-05'},null,'deleted');
assert.equal(ignoredOverride.state,'active');

// 0.18.0: backward compatibility — a 0.17.1 record normalizes to exactly the same keys,
// so the backup validator canonical check stays green for existing data.
const legacyShape={directiveNumber:'AD-2026-01',directiveType:'ad',issueDate:'2026-10-01',deadline:'2026-12-31',subject:'فحص هيكل الجناح الرئيسي',applicableModels:[],complianceMethod:'فحص غير إتلافي كل 500 ساعة',sourceReference:'EASA AD 2026-0100',state:'active',code:'AD-2026-01'};
const renormalized=normalizeDirective(legacyShape,{state:'active'});
assert.equal(JSON.stringify(Object.keys(renormalized).sort()),JSON.stringify(Object.keys(legacyShape).sort()));
const legacyCompliance={directiveId:'ad-1',aircraftId:'plane-1',status:'compliant',complianceDate:'2026-02-20',complianceReference:'WO-1',evidenceVersionId:'ver-1',notes:'',state:'active',code:'ad-1|plane-1'};
const renormalizedCompliance=normalizeCompliance(legacyCompliance,{state:'active'},{id:'ad-1'},{id:'plane-1'});
assert.equal(JSON.stringify(Object.keys(renormalizedCompliance).sort()),JSON.stringify(Object.keys(legacyCompliance).sort()));
// New optional per-tail planning fields validate and persist when provided
const planned=normalizeCompliance({status:'in_progress',plannedDate:'2026-12-01',dueDate:'2026-12-15'},null,{id:'ad-1'},{id:'plane-1'});
assert.equal(planned.plannedDate,'2026-12-01');
assert.equal(planned.dueDate,'2026-12-15');
assert.throws(()=>normalizeCompliance({status:'in_progress',plannedDate:'13/12/2026'},null,{id:'ad-1'},{id:'plane-1'}),/التاريخ المخطط غير صالح/);

// 0.18.0: lifecycle + forecasting engine (international MRO model)
const T='2026-11-22';
const recurringDirective=state=>({state,data:{recurring:true,recurringIntervalDays:100,deadline:'2027-12-31'}});
let forecast=complianceForecast(recurringDirective('active'),{status:'compliant',complianceDate:addDays(T,-101)},T);
assert.equal(forecast.dueState,'overdue'); // next due = T-1 → passed
assert.equal(forecast.nextDueDate,addDays(T,-1)); // missed date stays visible for regulators
forecast=complianceForecast(recurringDirective('active'),{status:'compliant',complianceDate:addDays(T,-80)},T);
assert.equal(forecast.dueState,'due_soon'); // next due = T+20
assert.equal(forecast.nextDueDate,addDays(T,20));
assert.equal(forecast.basis,'تكراري — الدورة القادمة');
forecast=complianceForecast(recurringDirective('active'),{status:'compliant',complianceDate:addDays(T,-50)},T);
assert.equal(forecast.dueState,'ok'); // next due = T+50
forecast=complianceForecast({state:'active',data:{}},{status:'compliant',complianceDate:T},T);
assert.equal(forecast.dueState,'ok');assert.equal(forecast.nextDueDate,null);
forecast=complianceForecast({state:'active',data:{deadline:'2026-01-01'}},null,T);
assert.equal(forecast.dueState,'overdue');assert.equal(forecast.basis,'الموعد النهائي');
forecast=complianceForecast({state:'active',data:{deadline:addDays(T,10)}},null,T);
assert.equal(forecast.dueState,'due_soon');
forecast=complianceForecast({state:'active',data:{}},{plannedDate:'2026-11-01'},T);
assert.equal(forecast.dueState,'overdue');assert.equal(forecast.basis,'التاريخ المخطط');
forecast=complianceForecast({state:'active',data:{deadline:'2027-06-01'}},{status:'in_progress',dueDate:'2027-01-15'},T);
assert.equal(forecast.dueState,'ok');assert.equal(forecast.basis,'استحقاق الطائرة');
forecast=complianceForecast({state:'active',data:{deadline:'2026-01-01'}},{status:'not_applicable'},T);
assert.equal(forecast.dueState,null);
forecast=complianceForecast({state:'superseded',data:{deadline:'2026-01-01'}},null,T);
assert.equal(forecast.dueState,null);

// 0.56.0: counter-based forecast — last reading + interval vs the aircraft's current counters
const hDir={state:'active',data:{recurring:true,recurringIntervalHours:500}};
const cDir={state:'active',data:{recurring:true,recurringIntervalCycles:300}};
forecast=complianceForecast(hDir,{status:'compliant',complianceDate:'2026-10-01',complianceHours:700},'2026-11-22',{data:{hours:900,cycles:0}});
assert.equal(forecast.dueState,'ok');assert.equal(forecast.nextDueCounter.hours,1200);assert.equal(forecast.basis,'تكراري — عند بلوغ ساعات الطيران');assert.equal(forecast.nextDueDate,null);
forecast=complianceForecast(hDir,{status:'compliant',complianceDate:'2026-10-01',complianceHours:700},'2026-11-22',{data:{hours:1150,cycles:0}});
assert.equal(forecast.dueState,'due_soon'); // left = 1200-1150 = 50 ≤ 100
forecast=complianceForecast(hDir,{status:'compliant',complianceDate:'2026-10-01',complianceHours:700},'2026-11-22',{data:{hours:1200,cycles:0}});
assert.equal(forecast.dueState,'overdue');
forecast=complianceForecast(cDir,{status:'compliant',complianceDate:'2026-10-01',complianceCycles:400},'2026-11-22',{data:{hours:0,cycles:600}});
assert.equal(forecast.dueState,'ok');assert.equal(forecast.nextDueCounter.cycles,700); // left = 700-600 = 100 > 50
forecast=complianceForecast(cDir,{status:'compliant',complianceDate:'2026-10-01',complianceCycles:400},'2026-11-22',{data:{hours:0,cycles:680}});
assert.equal(forecast.dueState,'due_soon'); // left = 700-680 = 20 ≤ 50
forecast=complianceForecast(cDir,{status:'compliant',complianceDate:'2026-10-01',complianceCycles:400},'2026-11-22',{data:{hours:0,cycles:750}});
assert.equal(forecast.dueState,'overdue');
// بدون الطائرة: البُعد العدادي لا يمكن تقييمه — حالة محايدة مع العرض
forecast=complianceForecast(hDir,{status:'compliant',complianceDate:'2026-10-01',complianceHours:700},'2026-11-22');
assert.equal(forecast.dueState,'ok');assert.equal(forecast.nextDueCounter.hours,1200);
// بُعدان معاً: الأسوأ يفوز، وكل بُعد يحمل قيمته
const mixedDir={state:'active',data:{recurring:true,recurringIntervalDays:30,recurringIntervalHours:500}};
forecast=complianceForecast(mixedDir,{status:'compliant',complianceDate:'2026-01-01',complianceHours:100},'2026-11-22',{data:{hours:110,cycles:0}});
assert.equal(forecast.dueState,'overdue'); // calendar next due 2026-01-31 passed, hours still ok
assert.equal(forecast.nextDueDate,'2026-01-31');assert.equal(forecast.nextDueCounter.hours,600);
forecast=complianceForecast(mixedDir,{status:'compliant',complianceDate:'2026-11-01',complianceHours:550},'2026-11-22',{data:{hours:1100,cycles:0}});
// hours: target=550+500=1050 vs counter 1100 → overdue؛ calendar: next due 2026-12-01 → due_soon → الأسوأ overdue يفوز
assert.equal(forecast.dueState,'overdue');assert.equal(forecast.nextDueDate,'2026-12-01');assert.equal(forecast.nextDueCounter.hours,1050);
// سجل قديم بلا قراءة على توجيه ساعي: محايد كما قبل 0.56.0
forecast=complianceForecast(hDir,{status:'compliant',complianceDate:'2026-10-01'},'2026-11-22',{data:{hours:900,cycles:0}});
assert.equal(forecast.dueState,'ok');assert.equal(forecast.nextDueCounter,undefined);

// 0.18.0: summary counters
const sampleMatrix=[{directive:{state:'active',data:{}},aircraft:[
 {aircraft:{id:'p1'},compliance:{status:'compliant'},forecast:{dueState:'ok'}},
 {aircraft:{id:'p1'},compliance:{status:'in_progress'},forecast:{dueState:null}},
 {aircraft:{id:'p1'},compliance:null,forecast:{dueState:'overdue'}},
 {aircraft:{id:'p1'},compliance:null,forecast:{dueState:'due_soon'}},
]}];
const summaryCounts=adMatrixSummary(sampleMatrix);
assert.equal(summaryCounts.total,4);assert.equal(summaryCounts.compliant,1);assert.equal(summaryCounts.inProgress,1);
assert.equal(summaryCounts.overdue,1);assert.equal(summaryCounts.dueSoon,1);assert.equal(summaryCounts.pending,0);
assert.equal(adMatrixSummary([]).total,0);

// 0.18.0: model effectivity
assert.equal(applies({data:{applicableModels:['A320']}},{model:'a320'}),true);
assert.equal(applies({data:{applicableModels:['A320']}},{model:'B737'}),false);
assert.equal(applies({data:{applicableModels:[]}},{model:'any model'}),true);
assert.equal(applies({data:{applicableModels:['A320']}},{model:''}),false);
// 0.58.0: international model matching — token normalization + one-way family prefix
assert.equal(applies({data:{applicableModels:['A320']}},{model:'A-320'}),true,'separator normalization matches the fleet spelling');
assert.equal(applies({data:{applicableModels:['A-320']}},{model:'A320'}),true,'legacy hyphenated directive matches the plain fleet model');
assert.equal(applies({data:{applicableModels:['a 320']}},{model:'A320'}),true,'case and space normalization');
assert.equal(applies({data:{applicableModels:['A320']}},{model:'A320neo'}),true,'family prefix covers the neo variant');
assert.equal(applies({data:{applicableModels:['A320']}},{model:'A320-200'}),true,'family prefix covers the series variant');
assert.equal(applies({data:{applicableModels:['A320']}},{model:'A321'}),false,'a different model never matches by prefix');
assert.equal(applies({data:{applicableModels:['A320']}},{model:'A321neo'}),false,'A321neo is a different model');
assert.equal(applies({data:{applicableModels:['737']}},{model:'737-800'}),true,'base series covers numbered series');
assert.equal(applies({data:{applicableModels:['737']}},{model:'737MAX'}),true,'base series covers MAX');
// 0.71.0 — مطالبات الكتالوج (العائلة والطراز الدقيق) تدخل مراجعة الانطباق نفسها،
// فالتوجيه المقيد بعائلة أو بطراز دقيق يصل إلى الطائرة عبر بطاقتها لا عبر نص المشغل.
const catalogCard={model:'A320-200',family:'A320 Family'};
assert.equal(applies({data:{applicableModels:['A320 Family']}},catalogCard),true,'the card family name matches a family-scoped directive');
assert.equal(applies({data:{applicableModels:['A320-200']}},catalogCard),true,'the card exact model matches an exact-model directive');
assert.equal(applies({data:{applicableModels:['A320-200']}},{model:'A320'}),false,'a shorter operator text does not invent the exact model');
assert.equal(applies({data:{applicableModels:['B737-800']}},catalogCard),false,'another family never matches through the card');
assert.equal(applies({data:{applicableModels:['A320-200'],msnFrom:1000,msnTo:2000}},{...catalogCard,msn:'1500'}),true,'the verdict keeps the same classification through the card');
// 0.69.x — انطباق مرجعي على بيانات الطراز الأساسية: مرجع الطراز المحفوظ في التوجيه
// يقابله مرجع الطراز على بطاقة الطائرة، فتبقى المطابقة صحيحة بعد إعادة تسمية الطراز،
// ولا يرث طراز مختلف الانطباق من اسم قديم. غياب المرجع يعود لمطابقة الاسم.
const refBase=(extra={})=>normalizeDirective({directiveNumber:'AD-2026-90',directiveType:'ad',issueDate:'2026-01-01',subject:'انطباق مرجعي على بيانات الطراز',complianceMethod:'فحص وفق النشرة المعتمدة',sourceReference:'EASA AD 2026-0090',applicableModels:['A320','B737'],...extra},null);
const refDirective=refBase({applicableModelRefs:[{id:'var-320',name:'A320'},{id:'var-320',name:'A320'},{id:'var-b737',name:'B737'}]});
assert.deepEqual(refDirective.applicableModelRefs,[{id:'var-320',name:'A320'},{id:'var-b737',name:'B737'}],'model references deduped by id');
assert.equal('applicableModelRefs' in refBase(),false,'records without references keep the canonical shape (backup compatibility)');
assert.throws(()=>refBase({applicableModelRefs:[{id:'var-330',name:'A330'}]}),/يجب أن يطابق طرازاً/,'a reference must point at a listed model');
assert.throws(()=>refBase({applicableModelRefs:'var-320'}),/غير صالحة/,'reference list must be an array');
assert.throws(()=>refBase({applicableModelRefs:[{id:'',name:'A320'}]}),/غير صالح/,'reference id is required');
const refWrapped={data:refDirective};
assert.equal(applies(refWrapped,{model:'RENAMED FAMILY',variantId:'var-320'}),true,'the master-data reference decides even when the card name differs');
assert.equal(applies(refWrapped,{model:'A320',variantId:'var-999'}),false,'a different variant id does not inherit effectivity from a stale name');
assert.equal(applies(refWrapped,{model:'A320'}),true,'an aircraft without a variant id falls back to name matching');
const mixedRefs={data:refBase({applicableModelRefs:[{id:'var-320',name:'A320'}]})};
assert.equal(applies(mixedRefs,{model:'B737',variantId:'var-999'}),true,'models selected without a catalog reference still match by name');
assert.equal(applies(mixedRefs,{model:'B737',variantId:'var-320'}),true,'a referenced model stays in scope for cards without a matching reference');
assert.equal(adEffectivity(refWrapped,{data:{model:'A320',msn:'1500',catalogRefs:{variant:'var-320'}}}).applicable,true,'adEffectivity reads the aircraft card catalog reference');
assert.equal(adEffectivity(mixedRefs,{data:{model:'B737',msn:'1500',catalogRefs:{variant:'var-999'}}}).applicable,true,'a name-only model still matches when the reference differs');
assert.equal(adEffectivity({data:refBase({applicableModels:['A320'],applicableModelRefs:[{id:'var-320',name:'A320'}]})},{data:{model:'A320',msn:'1500',catalogRefs:{variant:'var-999'}}}).applicable,false,'fully referenced scope rejects another variant with the same name');
assert.equal(applies({data:{applicableModels:['A320NEO']}},{model:'A320'}),false,'one-way: a narrower directive never widens to the plain model');
assert.equal(applies({data:{applicableModels:['A320neo']}},{model:'A320NEO'}),true,'variant exact match after normalization');
assert.equal(applies({data:{applicableModels:['A320','B737']}},{model:'B737-900'}),true,'any listed family may match');

// 0.60.0 — MSN effectivity (serial window inside the published model scope)
const msnBase={directiveNumber:'AD-2026-900',directiveType:'ad',issueDate:'2026-01-01',subject:'توجيه بمجال MSN محدد',complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',sourceReference:'FAA AD 2026-900'};
const msnDirective=normalizeDirective({...msnBase,applicableModels:['A320'],msnFrom:'1001',msnTo:'2500'},null);
assert.equal(msnDirective.msnFrom,1001);assert.equal(msnDirective.msnTo,2500);
const msnScoped={data:msnDirective}; // the stored record shape the helpers read
assert.equal(msnDirective.msnFrom,Number(msnDirective.msnFrom),'MSN stored numerically');
assert.equal('msnFrom' in normalizeDirective({...msnBase,applicableModels:[]},null),false,'rows without a serial window keep no MSN keys');
assert.throws(()=>normalizeDirective({...msnBase,msnFrom:1001},null),/مجال MSN يحتاج الحدّين/);
assert.throws(()=>normalizeDirective({...msnBase,msnFrom:2501,msnTo:2500},null),/بداية مجال MSN يجب ألا تتجاوز/);
assert.throws(()=>normalizeDirective({...msnBase,msnFrom:-1,msnTo:10},null),/بداية مجال MSN غير صالح/);
assert.throws(()=>normalizeDirective({...msnBase,msnFrom:1.5,msnTo:10},null),/بداية مجال MSN غير صالح/);
assert.deepEqual(adMsnRange(msnScoped),{from:1001,to:2500});
assert.equal(adMsnRange({data:{applicableModels:['A320']}}),null);
assert.equal(applies(msnScoped,{model:'A320',msn:'1500'}),true,'serial inside the window applies');
assert.equal(applies(msnScoped,{model:'A320',msn:'1001'}),true,'lower bound is inclusive');
assert.equal(applies(msnScoped,{model:'A320',msn:'2500'}),true,'upper bound is inclusive');
assert.equal(applies(msnScoped,{model:'A320',msn:'2501'}),false,'serial above the window is outside effectivity');
assert.equal(applies(msnScoped,{model:'A320',msn:'900'}),false,'serial below the window is outside effectivity');
assert.equal(applies(msnScoped,{model:'A320'}),true,'an aircraft without MSN stays subject to assessment');
assert.equal(applies(msnScoped,{model:'B737',msn:'1500'}),false,'the model scope still applies before the serial window');
assert.equal(adEffectivity(msnScoped,{data:{model:'A320',msn:'1500'}}).applicable,true);
assert.equal(adEffectivity(msnScoped,{data:{model:'A320',msn:'199999'}}).applicable,false);
assert.equal(adEffectivity(msnScoped,{data:{model:'A320',msn:'199999'}}).reason,'ad.reason.msnOutOfRange');
assert.deepEqual(adEffectivity(msnScoped,{data:{model:'A320',msn:'199999'}}).reasonVars,{msn:'199999',from:1001,to:2500});
assert.equal(adEffectivity(msnScoped,{data:{model:'A320'}}).unverified,true,'missing MSN keeps the tail in scope but flagged for manual check');
assert.equal(adEffectivity({data:{applicableModels:['A320']}},{data:{model:'B737',msn:'1500'}}).applicable,false);
assert.equal(adEffectivityLabel(msnScoped),'A320 · MSN 1001–2500');
assert.equal(adEffectivityLabel({data:{applicableModels:[]}}),'كل الأسطول');

// 0.60.0 — 30/60/90-day workload horizon (cumulative, calendar dimension only)
const horizonToday='2026-11-30';
const horizonMatrix=[{aircraft:[
 {forecast:{nextDueDate:addDays(horizonToday,10)}},
 {forecast:{nextDueDate:addDays(horizonToday,45)}},
 {forecast:{nextDueDate:addDays(horizonToday,80)}},
 {forecast:{nextDueDate:addDays(horizonToday,120)}},
 {forecast:{nextDueDate:addDays(horizonToday,-5)}},
 {forecast:{nextDueDate:null,nextDueCounter:{hours:1200}}},
]}];
assert.deepEqual(adDueHorizon(horizonMatrix,horizonToday),{d30:1,d60:2,d90:3});
assert.deepEqual(adDueHorizon([],horizonToday),{d30:0,d60:0,d90:0});

// 0.18.0: regulator CSV export
const csvMatrix=[{directive:{state:'active',data:{directiveNumber:'AD-2026-01',directiveType:'ad',authority:'EASA',revision:'R1',complianceCategory:'inspection',issueDate:'2026-10-01',deadline:'2026-12-31'}},aircraft:[{aircraft:{id:'p1'},compliance:{status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-9',notes:'تم الفحص, OK'},forecast:{dueState:'ok',nextDueDate:null,basis:''}}]}];
const csv=adMatrixCsv(csvMatrix,[{id:'p1',name:'JY-TEST',model:'A320',msn:'1500',catalogRefs:{family:'fam-a320',variant:'var-320'},catalogSnapshot:{family:{name:'A320 Family'},variant:{name:'A320-200'}}}],adDirectiveTypes,adComplianceCategories);
assert.ok(csv.startsWith('\uFEFF'));
assert.ok(csv.includes('رقم التوجيه'));
assert.ok(csv.includes('فاصل الساعات'));assert.ok(csv.includes('فاصل الدورات')); // 0.56.0 counter columns
assert.ok(csv.includes('ساعات عند الامتثال'));assert.ok(csv.includes('دورات عند الامتثال'));
assert.ok(csv.includes('MSN'));assert.ok(csv.includes('1500'),'regulator CSV carries the airframe serial');
assert.ok(csv.includes('العائلة')&&csv.includes('الطراز الدقيق'),'regulator CSV names the catalog family and exact variant columns');
assert.ok(csv.includes('A320 Family')&&csv.includes('A320-200'),'catalog family/variant names come from the aircraft card snapshot');
assert.ok(csv.includes('الانطباق'));assert.ok(csv.includes('داخل النطاق'),'regulator CSV states the effectivity verdict');
// 0.71.0 — the regulator CSV uses the same catalog claims as the screen: an exact-model
// directive reaches a tail whose operator text is only the family, with the same verdict.
const csvCatalog=adMatrixCsv([{directive:{state:'active',data:{directiveNumber:'AD-2026-902',directiveType:'ad',applicableModels:['A320 Family']}},aircraft:[{aircraft:{id:'p1'},compliance:null,forecast:{}}]}],[{id:'p1',name:'JY-TEST',model:'A320-200',family:'A320 Family',msn:'1500'}],adDirectiveTypes,adComplianceCategories);
assert.ok(csvCatalog.includes('داخل النطاق'),'the regulator CSV matches the catalog family claim');
const csvNoClaim=adMatrixCsv([{directive:{state:'active',data:{directiveNumber:'AD-2026-903',directiveType:'ad',applicableModels:['A320-200']}},aircraft:[{aircraft:{id:'p1'},compliance:null,forecast:{}}]}],[{id:'p1',name:'JY-TEST',model:'A320',msn:'1500'}],adDirectiveTypes,adComplianceCategories);
assert.ok(csvNoClaim.includes('خارج النطاق — الطراز خارج نطاق التوجيه'),'without the catalog claim the same directive stays out of scope');
const csvOut=adMatrixCsv([{directive:{state:'active',data:{directiveNumber:'AD-2026-901',directiveType:'ad',applicableModels:[],msnFrom:2000,msnTo:3000}},aircraft:[{aircraft:{id:'p1'},compliance:null,forecast:{}}]}],[{id:'p1',name:'JY-TEST',model:'A320',msn:'1500'}],adDirectiveTypes,adComplianceCategories);
assert.ok(csvOut.includes('خارج النطاق — MSN 1500 خارج مجال 2000–3000'),'out-of-scope tail is exported with its reason');
assert.ok(csv.includes('JY-TEST'));
assert.ok(csv.includes('"تم الفحص, OK"')); // ASCII comma is quoted
assert.ok(csv.includes('ممتثل'));
const csvAcc=adMatrixCsv([{directive:{state:'active',data:{directiveNumber:'AD-2026-01',directiveType:'ad',authority:'EASA',revision:'R1',complianceCategory:'inspection',issueDate:'2026-10-01',deadline:'2026-12-31'}},aircraft:[{aircraft:{id:'p1'},compliance:{status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-9',accomplishedParts:['PN-1','PN-2']},forecast:{dueState:'ok',nextDueDate:null,basis:''}}]}],[{id:'p1',name:'JY-TEST',model:'A320',msn:'1500'}],adDirectiveTypes,adComplianceCategories);
assert.ok(csvAcc.includes('الأجزاء المنجزة'));
assert.ok(csvAcc.includes('PN-1;PN-2'));
// 0.73.0 item 5: component-level rows in exports
const csvComp=adMatrixCsv([{directive:{state:'active',data:{directiveNumber:'AD-COMP-01',directiveType:'ad',authority:'EASA',revision:'R1',complianceCategory:'inspection',issueDate:'2026-10-01',deadline:'2026-12-31'}},aircraft:[],components:[{component:{id:'c1',name:'Bleed Valve',componentType:'other',partNumber:'PN-X',serialNumber:'SN-1',currentAircraftId:'p1'},compliance:{status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-C'},forecast:{dueState:'ok',nextDueDate:null,basis:''}}]}],[{id:'p1',name:'JY-TEST',model:'A320',msn:'1500'}],adDirectiveTypes,adComplianceCategories);
assert.ok(csvComp.includes('مكوّن'),'component-level rows are exported');
assert.ok(csvComp.includes('PN-X'),'component part number is exported');
assert.ok(csvComp.includes('AD-COMP-01'));

// 2. Full UI + API payload flow in JSDOM
const dom=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="root"></div></body></html>',{url:'https://test.local/?tab=ad_directives'});
const win=dom.window;
for(const name of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','Text','Document','Event','EventTarget','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','MutationObserver','AbortController','AbortSignal']){
 Object.defineProperty(globalThis,name,{value:name==='window'?win:name==='document'?win.document:win[name],configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

const directives=[{
 id:'ad-1',
 kind:'ad_directive',
 code:'AD-2026-01',
 state:'active',
 etag:'etag-1',
 data:{
  directiveNumber:'AD-2026-01',
  directiveType:'ad',
  issueDate:'2026-10-01',
  deadline:'2026-12-31',
  subject:'فحص هيكل الجناح الرئيسي',
  applicableModels:[],
  complianceMethod:'فحص غير إتلافي كل 500 ساعة',
  sourceReference:'EASA AD 2026-0100'
 }
}];
const aircraft=[{id:'plane-1',data:{name:'JY-TEST',model:'A320'}},{id:'plane-2',data:{name:'JY-BETA',model:'A321'}}];
const complianceStore=new Map();
const requests=[];
let etagSeq=2;

complianceStore.set('ad-1|plane-1',{id:'comp-1',status:'compliant',complianceDate:'2026-11-22',complianceReference:'WO-2026-88',evidenceVersionId:'ver-1',notes:''});

function buildCompliancePayload(){
 const active=directives.filter(d=>d.state==='active');
 const archivedDirectives=directives.filter(d=>d.state!=='active');
 return {
  matrix:active.map(d=>({
   directive:d,
   aircraft:aircraft.map(p=>{
    const comp=complianceStore.get(d.id+'|'+p.id)||null;
    return {aircraft:p,compliance:comp};
   })
  })),
  states:adComplianceStates,
  types:adDirectiveTypes,
  directives:active,
  archived:archivedDirectives.map(d=>({id:d.id,state:d.state,data:d.data,etag:d.etag,updated:'2026-11-22T00:00:00.000Z'})),
  aircraft:aircraft.map(p=>({id:p.id,name:p.data.name,model:p.data.model}))
 };
}

globalThis.fetch=async(url,init)=>{
 const u=new URL(String(url),'https://test.local');
 requests.push({method:init?.method||'GET',path:u.pathname,body:init&&init.body&&typeof init.body?.get==='function'?{form:true,payload:JSON.parse(init.body.get('payload')||'{}'),file:init.body.get('file')?.name||null}:init.body?JSON.parse(String(init.body)):null});
 if(u.pathname==='/api/documents'){
  return Response.json({documents:[{id:'doc-1',code:'DOC-AD',data:{title:'ملف التوجيه'}}],versions:[{id:'ver-1',document_id:'doc-1',revision:'R1',file_name:'easa-ad.pdf',published:'2026-10-01',digest:'abc'}]});
 }
 // 0.57.0 — قائمة الجهات المصدرة المُدارة من تهيئة النظام
 if(u.pathname==='/api/directive-authorities')return Response.json({authorities:[{id:'auth-1',data:{name:'FAA'},etag:'a1'},{id:'auth-2',data:{name:'EASA'},etag:'a2'},{id:'auth-3',data:{name:'Airbus'},etag:'a3'},{id:'auth-4',data:{name:'GACA (السعودية)'},etag:'a4'}]});
 if(u.pathname==='/api/airworthiness-directives/compliance'&&(init?.method||'GET')==='GET'){
  return Response.json(buildCompliancePayload());
 }
 if(u.pathname==='/api/airworthiness-directives/compliance'&&init?.method==='POST'){
  const body=JSON.parse(String(init.body));
  const d=directives.find(x=>x.id===body.directiveId);
  const p=aircraft.find(x=>x.id===body.aircraftId);
  const normalized=normalizeCompliance(body,null,d,p);
  complianceStore.set(normalized.code,{
   id:'comp-1',
   status:normalized.status,
   complianceDate:normalized.complianceDate,
   complianceReference:normalized.complianceReference,
   evidenceVersionId:normalized.evidenceVersionId,
   notes:normalized.notes,
   plannedDate:normalized.plannedDate,
   dueDate:normalized.dueDate
  });
  return Response.json({ok:true});
 }
 if(u.pathname==='/api/airworthiness-directives'&&init?.method==='POST'){
  // 0.55.0 — الـ stub يحاكي الخادم: فك multipart عند وجود ملف وتسجيل بيانات النسخة، أو عقد JSON القديم كما هو
  const isForm=init.body&&typeof init.body.get==='function';
  const body=isForm?JSON.parse(init.body.get('payload')||'{}'):JSON.parse(String(init.body));
  if(body.id){
   const d=directives.find(x=>x.id===body.id);
   assert.ok(d,'editing a missing directive must fail');
   assert.equal(body.etag,d.etag,'stale etag must not be accepted by the mock');
   const valid=normalizeDirective(body.data,d,body.state);
   d.data=valid;d.state=valid.state;d.etag='etag-'+(etagSeq++);
   return Response.json({ok:true,id:d.id});
  }
  const valid=normalizeDirective(body.data||body,null,body.state);
  const created={id:'ad-'+(directives.length+1),kind:'ad_directive',code:valid.code,state:valid.state,etag:'etag-'+(etagSeq++),data:valid};
  if(isForm)created.data={...valid,fileVersionId:'ver-ad-'+created.id,file:{name:init.body.get('file')?.name||'source.pdf',size:37,type:'application/pdf',digest:'synthetic-ad-digest'}};
  directives.push(created);
  return Response.json({ok:true,id:created.id});
 }
 throw Error('Unexpected request: '+u.pathname);
};

const {createRoot}=await import('react-dom/client');
const {getByRole,getByLabelText,queryByRole,queryByLabelText,fireEvent,waitFor}=await import('@testing-library/dom');
const root=createRoot(win.document.getElementById('root'));

try{
 // Render with manage_technical permission and an existing directive — previously crashed because view.matrix was undefined!
 await act(async()=>{
  root.render(React.createElement(AirworthinessDirectives,{
   permissions:['read','manage_technical'],
   onChanged:async()=>{}
  }));
 });

 await waitFor(()=>{
  assert(win.document.body.textContent.includes('AD-2026-01'));
 });
 assert(win.document.body.textContent.includes('توجيه إلزامي (AD)'));
 assert(win.document.body.textContent.includes('JY-TEST'));
 assert(requests.some(r=>r.method==='GET'&&r.path==='/api/airworthiness-directives/compliance'));

 // 0.18.0: KPI summary cards render from the computed matrix
 assert(win.document.body.textContent.includes('إجمالي الخلايا'));
 assert(win.document.body.textContent.includes('قريب الاستحقاق'));
 assert(win.document.body.textContent.includes('متجاوز الموعد'));

 // Fleet summary is the default view; switch to the matrix before touching a cell status.
 const matrixBtn=[...win.document.querySelectorAll('button')].find(b=>b.textContent?.trim()==='عرض المصفوفة');
 assert.ok(matrixBtn,'matrix view toggle present');
 await act(async()=>{fireEvent.click(matrixBtn)});
 // Quick change to in_progress -> posts directly without modal
 const statusSelect=getByLabelText(win.document,'حالة امتثال AD-2026-01 للطائرة JY-TEST');
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'in_progress'}})});
 await waitFor(()=>{
  assert.equal(statusSelect.value,'in_progress');
 });

 // Change to compliant -> must NOT post prematurely; must open modal to collect date & reference
 const postCountBefore=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives/compliance').length;
 await act(async()=>{fireEvent.change(statusSelect,{target:{value:'compliant'}})});
 const compDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(compDialog.textContent.includes('امتثال التوجيه AD-2026-01'));
 assert.equal(requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives/compliance').length,postCountBefore);

 const dateInput=compDialog.querySelector('input[type="date"]');
 const refInput=getByLabelText(compDialog,'مرجع الامتثال');
 const notesInput=compDialog.querySelector('textarea');
 await act(async()=>{
  fireEvent.change(dateInput,{target:{value:'2026-11-22'}});
  fireEvent.change(refInput,{target:{value:'WO-2026-99'}});
  fireEvent.change(notesInput,{target:{value:'اكتمل الفحص بنجاح'}});
 });
 // 0.18.0: per-tail planning dates — compliance date stays the FIRST date input
 const compDateInputs=compDialog.querySelectorAll('input[type="date"]');
 assert.equal(compDateInputs.length,3);
 await act(async()=>{
  fireEvent.change(compDateInputs[1],{target:{value:'2026-12-01'}});
  fireEvent.change(compDateInputs[2],{target:{value:'2026-12-15'}});
 });
 await act(async()=>{
  fireEvent.click(getByRole(compDialog,'button',{name:'حفظ حالة الامتثال'}));
 });
 await waitFor(()=>{
  assert.equal(queryByRole(win.document,'dialog'),null);
 });
 await waitFor(()=>{
  assert.equal(statusSelect.value,'compliant');
 });
 const lastCompPost=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives/compliance').at(-1);
 assert.equal(lastCompPost.body.status,'compliant');
 assert.equal(lastCompPost.body.complianceDate,'2026-11-22');
 assert.equal(lastCompPost.body.complianceReference,'WO-2026-99');
 assert.equal(lastCompPost.body.plannedDate,'2026-12-01');
 assert.equal(lastCompPost.body.dueDate,'2026-12-15');
 assert.equal(lastCompPost.body.notes,'اكتمل الفحص بنجاح');

 // Add a new directive via modal and verify matrix reloads cleanly
 await act(async()=>{
  fireEvent.click(getByRole(win.document,'button',{name:'إضافة توجيه'}));
 });
 const addDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 const inputs=addDialog.querySelectorAll('input');
 await act(async()=>{
  fireEvent.change(inputs[0],{target:{value:'SB-2026-07'}});
  fireEvent.change(addDialog.querySelector('select'),{target:{value:'sb_mandatory'}});
  fireEvent.change(inputs[1],{target:{value:'2026-11-01'}});
  fireEvent.change(inputs[3],{target:{value:'تحديث برمجية وحدة التحكم'}});
 });
 // 0.18.0: fill the new management fields — 0.57.0: authority is a settings-backed mandatory select,
 // and applicable models come from the fleet chips with the explicit «كل الأسطول» option
 await act(async()=>{
  fireEvent.change(getByLabelText(addDialog,'الجهة المصدرة'),{target:{value:'Airbus'}});
  fireEvent.change(getByLabelText(addDialog,'فئة الامتثال'),{target:{value:'modification'}});
 });
 const addChips=addDialog.querySelector('[role=group][aria-label="الطرازات المنطبقة"]');
 await act(async()=>{fireEvent.click(getByLabelText(addChips,'كل الأسطول'))});
 await act(async()=>{fireEvent.click(getByLabelText(addChips,'الطراز A320'))});
 await act(async()=>{fireEvent.click(getByLabelText(addChips,'الطراز A321'))});
 await act(async()=>{
  fireEvent.change(getByLabelText(addDialog,'مستند مصدر التوجيه'),{target:{files:[new File(['%PDF-1.4 synthetic directive source document'],'sb-source.pdf',{type:'application/pdf'})]}});
  fireEvent.change(addDialog.querySelector('textarea'),{target:{value:'تحديث برمجي خلال التوقف المجدول'}});
 });
 await act(async()=>{
  fireEvent.click(getByRole(addDialog,'button',{name:'حفظ التوجيه'}));
 });
 await waitFor(()=>{
  assert.equal(queryByRole(win.document,'dialog'),null);
  assert(win.document.body.textContent.includes('SB-2026-07'));
 });
 // 0.55.0 — الحفظ يمر عبر multipart عند وجود ملف: حمولة payload نصية والملف مرفق باسمه
 const sbPost=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives'&&!(r.body&&(r.body.id||(r.body.payload&&r.body.payload.id)))).at(-1);
 assert.equal(sbPost.body.file,'sb-source.pdf');
 assert.equal(sbPost.body.payload.data.authority,'Airbus');
 assert.equal(sbPost.body.payload.data.complianceCategory,'modification');
 assert.deepEqual(sbPost.body.payload.data.applicableModels,['A320','A321']);
 assert.equal(sbPost.body.payload.state,'active');
 assert.equal(sbPost.body.payload.data.sourceReference,'sb-source.pdf');

 
// 0.18.0: search filter hides the non-matching directive row (scope to matrix rows:
// the action queue above the table still surfaces due directives by subject).
const matrixRowsText=()=>[...win.document.querySelectorAll('table tbody tr')].map(r=>r.textContent||'').join(' ');
const searchInput=getByLabelText(win.document,'بحث في التوجيهات');
await act(async()=>{fireEvent.change(searchInput,{target:{value:'SB-2026-07'}})});
assert(!matrixRowsText().includes('فحص هيكل الجناح الرئيسي'));
await act(async()=>{fireEvent.change(searchInput,{target:{value:''}})});
assert(matrixRowsText().includes('فحص هيكل الجناح الرئيسي'));

// 0.18.0: type filter
const typeFilter=getByLabelText(win.document,'تصفية النوع');
await act(async()=>{fireEvent.change(typeFilter,{target:{value:'sb_mandatory'}})});
assert(!matrixRowsText().includes('فحص هيكل الجناح الرئيسي'));
await act(async()=>{fireEvent.change(typeFilter,{target:{value:'all'}})});
assert(matrixRowsText().includes('فحص هيكل الجناح الرئيسي'));

 
// 0.18.0: edit directive — new revision metadata and lifecycle (supersede → archive → restore)
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'تعديل التوجيه AD-2026-01'))});
 const editDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(editDialog.textContent.includes('تعديل التوجيه'));
 await act(async()=>{
  fireEvent.change(getByLabelText(editDialog,'الجهة المصدرة'),{target:{value:'EASA'}});
  fireEvent.change(getByLabelText(editDialog,/حالة التوجيه/),{target:{value:'superseded'}});
 });
 await act(async()=>{
  fireEvent.click(getByRole(editDialog,'button',{name:'حفظ التغييرات'}));
 });
 await waitFor(()=>{
  assert.equal(queryByRole(win.document,'dialog'),null);
  assert(win.document.body.textContent.includes('الأرشيف (1)'));
 });
 const editPost=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives'&&r.body.id).at(-1);
 assert.equal(editPost.body.id,'ad-1');
 assert.equal(editPost.body.etag,'etag-1');
 assert.equal(editPost.body.state,'superseded');
 assert.equal(editPost.body.data.authority,'EASA');
 assert(!win.document.body.textContent.includes('فحص هيكل الجناح الرئيسي'));

 await act(async()=>{fireEvent.click(getByRole(win.document,'button',{name:'الأرشيف (1)'}))});
 assert(win.document.body.textContent.includes('مُستبدل بإصدار أحدث'));
 await act(async()=>{fireEvent.click(getByLabelText(win.document,'إعادة تفعيل التوجيه AD-2026-01'))});
 await waitFor(()=>{
  assert(win.document.body.textContent.includes('فحص هيكل الجناح الرئيسي'));
 });
 const restorePost=requests.filter(r=>r.method==='POST'&&r.path==='/api/airworthiness-directives'&&r.body.id).at(-1);
 assert.equal(restorePost.body.state,'active');

 
// Read-only user can inspect compliance details in modal, cannot save
 await act(async()=>{
  root.render(React.createElement(AirworthinessDirectives,{
   permissions:['read'],
   onChanged:async()=>{}
  }));
 });
 // The active view toggle is styled primary; read-only must show no add action.
assert.equal(win.document.querySelector('.ad-hero-actions button.primary'),null);
assert(![...win.document.querySelectorAll('button')].some(b=>b.textContent?.trim()==='إضافة توجيه'),'read-only user sees no add-directive button');
 const detailsBtn=getByLabelText(win.document,'تفاصيل الامتثال AD-2026-01 للطائرة JY-TEST');
 await act(async()=>{fireEvent.click(detailsBtn)});
 const roDialog=await waitFor(()=>getByRole(win.document,'dialog'));
 assert(roDialog.textContent.includes('اكتمل الفحص بنجاح'));
 await act(async()=>{fireEvent.keyDown(win.window,{key:'Escape'})});
 assert.equal(queryByRole(win.document,'dialog'),null);

 
console.log('AirworthinessDirectives checks passed (0.56.0 counter-based recurring dimensions): engine + UI flow — matrix load, compliant modal validation, directive creation with management fields, hours/cycles recurring validation and counter-based forecasting, filters, lifecycle supersede/restore, and read-only inspection.');
}finally{
 await act(async()=>root.unmount());
 win.close();
}

// ── 0.59.0: supersession linking at the API layer on a real SQLite workspace ──
// يثبت العقد الخادمي بنمط الأنظمة العالمية: الربط بالسابق بـ ID، ملء الرقم تلقائياً،
// تحويل السابق إلى «مُستبدل» في العمود والبيانات معاً داخل الدفعة الذرية (فتبقى النسخة
// الاحتياطية قابلة للتحقق بمدققها canonical)، ومنع ربط الذات والتفرّع والدورة والتكرار.
const {mkdtemp,rm}=await import('node:fs/promises');
const os=await import('node:os'),path=await import('node:path');
const {LocalDatabase}=await import('../selfhost/storage.mjs');
const {migrate}=await import('../selfhost/migrate.mjs');
await build({
 stdin:{contents:`export {GET as list,POST as write} from './app/api/airworthiness-directives/route';`,
  resolveDir:process.cwd(),loader:'ts'},
 outfile:'.sites-runtime/ad-link-route.mjs',bundle:true,platform:'node',format:'esm',
 plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});
const linkDir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-ad-link-')),linkDb=new LocalDatabase(path.join(linkDir,'test.sqlite'));
try{
 await migrate(linkDb);
 const at=new Date().toISOString(),ws='maintenance-department';
 await linkDb.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws,'SYNTHETIC','owner',at).run();
 await linkDb.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('owner',ws,'owner@example.test','owner','admin','active',at,at).run();
 // الربط البيئي يجب أن يسبق تحميل الوحدة: وحدة الربط تصدّر env وقت التهيئة.
 globalThis.__env={DB:linkDb};
 const route=await import('../.sites-runtime/ad-link-route.mjs');
 async function ad(body,status=200){
  globalThis.__headers=new Headers({'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'});
  const res=await route[body?'write':'list'](new Request('https://test.local/api/airworthiness-directives',{method:body?'POST':'GET',headers:{origin:'https://test.local','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}));
  const j=await res.json();assert.equal(res.status,status,'AD route: '+JSON.stringify(j));return j;
 }
 const base={directiveType:'ad',applicableModels:['A320'],complianceMethod:'فحص تفصيلي وفق النشرة المعتمدة',authority:'FAA'};
 const a=await ad({data:{...base,directiveNumber:'AD-2026-500',issueDate:'2026-05-01',subject:'توجيه أصلي لسلسلة الإصدارات التجريبية',sourceReference:'FAA AD 2026-500',revision:'R1'}});assert(a.id);
 const b=await ad({data:{...base,directiveNumber:'AD-2026-500',issueDate:'2026-06-01',subject:'إصدار لاحق يحل محل الأصلي في السلسلة',sourceReference:'FAA AD 2026-500 R2',revision:'R2',supersedesId:a.id}});assert(b.id);
 const listed=(await ad()).directives;
 const rowA=listed.find(d=>d.id===a.id),rowB=listed.find(d=>d.id===b.id);
 assert.equal(rowA.state,'superseded');assert.equal(rowA.data.state,'superseded');
 assert.equal(rowB.state,'active');assert.equal(rowB.data.supersedesId,a.id);
 assert.equal(rowB.data.supersedesNumber,'AD-2026-500','يُملأ رقم السابق تلقائياً');
 assert.equal(rowB.code,'AD-2026-500 / R2','رمز العمود فريد بالإصدار مع بقاء رقم التوجيه في البيانات');
 assert.equal(rowB.data.directiveNumber,'AD-2026-500');
 const rawA=await linkDb.prepare('SELECT state,data FROM extension_items WHERE id=?').bind(a.id).first(),parsedA=JSON.parse(rawA.data);
 assert.equal(rawA.state,'superseded');assert.equal(parsedA.state,'superseded','العمود والبيانات متسقان في الدفعة نفسها');
 assert.deepEqual(normalizeDirective(parsedA,{state:rawA.state}),parsedA,'مدقق النسخة الاحتياطية canonical للتوجيه المُستبدل');
 await ad({id:rowB.id,etag:rowB.etag,data:{...rowB.data,supersedesId:rowB.id}},400);
 await ad({data:{...base,directiveNumber:'AD-2026-501',issueDate:'2026-07-01',subject:'إصدار ثالث يحاول استبدال سابق له خليفة',sourceReference:'FAA AD 2026-501',revision:'R2',supersedesId:a.id}},409);
 await ad({data:{...base,directiveNumber:'AD-2026-500',issueDate:'2026-07-02',subject:'رقم توجيه مكرر بلا ربط إصدار',sourceReference:'FAA AD 2026-500 X'}},409);
 await ad({id:rowA.id,etag:rowA.etag,data:{...rowA.data,supersedesId:b.id}},400);
 const afterCycle=(await ad()).directives;
 assert.equal(afterCycle.find(d=>d.id===a.id).state,'superseded','طلب مرفوض لا يغيّر حالة السلسلة');
 assert.equal(afterCycle.find(d=>d.id===b.id).state,'active');
 console.log('AD 0.59.0 supersession linking (API + real SQLite): prior auto-superseded in column and data, canonical backup check, self-link/branch/cycle/duplicate-code guards.');
}finally{linkDb.close();await rm(linkDir,{recursive:true,force:true, maxRetries:5, retryDelay:100})}
