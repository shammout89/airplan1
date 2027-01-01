import assert from 'node:assert/strict';import {build} from 'esbuild';
await build({entryPoints:['lib/aircraft.ts','lib/backup-format.ts','lib/importing.ts','lib/flexibility.ts'],outdir:'.sites-runtime/card-tests',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const {normalizeAircraft,aircraftPlanningReady,aircraftIdentityKey,aircraftCriticalChanged}=await import('../.sites-runtime/card-tests/aircraft.mjs');const {backupTables,sealSnapshot,validateSnapshot,canonical,sha256}=await import('../.sites-runtime/card-tests/backup-format.mjs');const {applyCustom}=await import('../.sites-runtime/card-tests/flexibility.mjs');let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++},reject=fn=>{assert.throws(fn);n++};
const options={activate:true,userId:'fixture-user',email:'fixture@example.test'},full={name:'SYN-001',manufacturer:'SYNTHETIC',model:'100-200',msn:'0001',registrationCountry:'TEST',hours:0,cycles:0,counterAsOf:'2026-01-01T00:00:00.000Z',counterSource:'TEST ONLY',counterConfirmed:true,fleetStatus:'in_service'};
const draft=normalizeAircraft({name:'SYN-DRAFT',profileStatus:'verified',profileVerifiedBy:'forged',usageOpening:{hours:999}});eq(draft.hours,null);eq(draft.cycles,null);eq(draft.profileStatus,'draft');eq(draft.profileVerifiedBy,undefined);eq(draft.usageOpening,undefined);eq(aircraftPlanningReady(draft),false);
const ready=normalizeAircraft(full,null,options);eq(aircraftPlanningReady(ready),true);eq(ready.hours,0);eq(ready.msn,'0001');eq(aircraftPlanningReady({...full}),false);eq(aircraftPlanningReady({...ready,profileVerifiedAt:''}),false);
// 0.39.0 — verify previously-dropped fields now persist through normalizeAircraft.
// Before 0.39.0, icaoType/engineModel/apuModel/mtow/nextAirworthinessReview/
// counterEvidenceFileIds were silently dropped because they were missing from
// aircraftCardFields. This test guards against regression.
const withNewFields=normalizeAircraft({...full,icaoType:'B738',engineModel:'CFM56-7B26',apuModel:'Honeywell 131-9B',mtow:'70530',nextAirworthinessReview:'2027-06-01',counterEvidenceFileIds:['ver-1','ver-2','ver-1'],counterEvidenceTypes:{'ver-1':'status_report','ver-2':'atl_page'}},null,options);
eq(withNewFields.icaoType,'B738','icaoType persisted');
eq(withNewFields.engineModel,'CFM56-7B26','engineModel persisted');
eq(withNewFields.apuModel,'Honeywell 131-9B','apuModel persisted');
eq(withNewFields.mtow,70530,'mtow persisted as integer');
eq(withNewFields.nextAirworthinessReview,'2027-06-01','nextAirworthinessReview persisted (future date allowed)');
eq(withNewFields.counterEvidenceFileIds.length,2,'counterEvidenceFileIds deduped (ver-1 appears twice)');
eq(withNewFields.counterEvidenceFileIds[0],'ver-1','first evidence file id');
eq(withNewFields.counterEvidenceFileIds[1],'ver-2','second evidence file id');
eq(withNewFields.counterEvidenceTypes,{'ver-1':'status_report','ver-2':'atl_page'},'evidence document types persisted');
// Empty/optional cases
const minimal=normalizeAircraft({name:'SYN-MIN',manufacturer:'X',model:'Y',msn:'1',registrationCountry:'Z',hours:0,cycles:0,counterAsOf:'2026-01-01T00:00:00.000Z',counterSource:'S',counterConfirmed:true,fleetStatus:'in_service'},null,options);
eq(minimal.icaoType,'','icaoType empty string when not provided');
eq(minimal.engineModel,'','engineModel empty string when not provided');
eq(minimal.mtow,null,'mtow null when blank');
eq(minimal.nextAirworthinessReview,'','nextAirworthinessReview empty when blank');
eq(Array.isArray(minimal.counterEvidenceFileIds)&&minimal.counterEvidenceFileIds.length,0,'counterEvidenceFileIds empty array when not provided');
// Reject invalid mtow
for(const bad of [{mtow:'abc'},{mtow:-1},{mtow:1.5},{mtow:2_000_000}])reject(()=>normalizeAircraft({...full,...bad},null,options));
// Reject invalid nextAirworthinessReview format
reject(()=>normalizeAircraft({...full,nextAirworthinessReview:'2027/06/01'},null,options));
// The next review is an upcoming due date: a past date is rejected, a future one accepted.
reject(()=>normalizeAircraft({...full,nextAirworthinessReview:'2020-01-01'},null,options));
reject(()=>normalizeAircraft({...full,nextAirworthinessReview:'2020-01-01'},null,{...options,activate:false}));
// Reject non-array counterEvidenceFileIds
reject(()=>normalizeAircraft({...full,counterEvidenceFileIds:'not-an-array'},null,options));
// 0.69.x — opening-balance evidence taxonomy.
// Activation is blocked while a required document type is missing, unknown type
// codes and map entries that do not reference a listed file are dropped, and a
// non-object map is refused.
reject(()=>normalizeAircraft({...full,counterEvidenceFileIds:['ver-1'],counterEvidenceTypes:{'ver-1':'status_report'}},null,options));
reject(()=>normalizeAircraft({...full,counterEvidenceFileIds:['ver-1'],counterEvidenceTypes:['status_report']},null,options));
const typesKept=normalizeAircraft({...full,counterEvidenceFileIds:['ver-1','ver-2'],counterEvidenceTypes:{'ver-1':'status_report','ver-2':'atl_page','stray':'status_report','ver-9':'nope'}},null,options);
eq(typesKept.counterEvidenceTypes,{'ver-1':'status_report','ver-2':'atl_page'},'only listed files with known types are kept');
eq(aircraftCriticalChanged({...ready,counterEvidenceTypes:{'ver-1':'status_report'}},{...ready,counterEvidenceTypes:{'ver-1':'other'}}),true,'changing an evidence type invalidates verification');
eq(aircraftPlanningReady(normalizeAircraft({...full,counterEvidenceFileIds:['ver-1']},null,options)),true,'legacy card with evidence but no type map is not blocked');
for(const bad of [{hours:null},{cycles:''},{manufacturer:''},{msn:''},{counterSource:''},{counterConfirmed:false},{counterAsOf:'2999-01-01T00:00:00.000Z'},{serviceDate:'2020-01-01'},{serviceDate:'2020-01-01',serviceHours:1,serviceCycles:0}])reject(()=>normalizeAircraft({...full,...bad},null,options));
for(const bad of [{cycles:1.5},{hours:-1},{manufactureDate:'2020-02-30'},{manufactureDate:'2020-02-01',deliveryDate:'2010-01-01'},{counterAsOf:'2026-01-01'},{hours:true}])reject(()=>normalizeAircraft({...full,...bad}));
eq(aircraftIdentityKey(full),aircraftIdentityKey({...full,manufacturer:' synthetic ',model:'100-200'}));eq(aircraftIdentityKey(full)===aircraftIdentityKey({...full,msn:'1'}),false);eq(aircraftCriticalChanged(ready,{...ready,owner:'Different owner'}),false);eq(aircraftCriticalChanged(ready,{...ready,msn:'0002'}),true);reject(()=>normalizeAircraft({...ready,model:'100-300'},ready));
const edited=normalizeAircraft({...ready,model:'100-300'},ready,{reason:'Synthetic correction'});eq(edited.profileStatus,'draft');eq(edited.profileVerifiedBy,undefined);eq(normalizeAircraft({...ready,owner:'Another owner'},ready).profileStatus,'verified');eq(aircraftPlanningReady({...ready,fleetStatus:'retired'}),false);
const ext=normalizeAircraft({...full,engineSerial:'eng-123',apuSerial:'apu-456',phaseInDate:'2024-01-01',phaseOutDate:'2027-12-31'},null,options);eq(ext.engineSerial,'eng-123');eq(ext.apuSerial,'apu-456');eq(ext.phaseInDate,'2024-01-01');eq(ext.phaseOutDate,'2027-12-31');reject(()=>normalizeAircraft({...full,phaseInDate:'2027-01-01',phaseOutDate:'2026-01-01'},null,options));reject(()=>normalizeAircraft({...full,phaseInDate:'2026-02-30'},null,options));
const extras=normalizeAircraft({...full,currentLocation:'Amman (QAIA)',acceptanceDate:'2024-06-01',acceptedBy:'QA Handler',marketValue:'1200000.456',bookValue:800000,valuationDate:'2025-12-31',valuationSource:'Synthetic appraisal'},null,options);eq(extras.currentLocation,'Amman (QAIA)');eq(extras.acceptanceDate,'2024-06-01');eq(extras.acceptedBy,'QA Handler');eq(extras.marketValue,1200000.46);eq(extras.bookValue,800000);eq(extras.valuationDate,'2025-12-31');eq(extras.valuationSource,'Synthetic appraisal');reject(()=>normalizeAircraft({...full,acceptanceDate:'2999-01-01'},null,options));reject(()=>normalizeAircraft({...full,acceptanceDate:'2026-02-30'},null,options));reject(()=>normalizeAircraft({...full,valuationDate:'2999-01-01'},null,options));reject(()=>normalizeAircraft({...full,marketValue:2e12},null,options));reject(()=>normalizeAircraft({...full,bookValue:-5},null,options));
const fields=[{key:'custom_required',entity:'aircraft',label:'Required synthetic field',type:'text',active:true,required:true}];eq(applyCustom(fields,'aircraft',draft,null,true,true).data.custom.custom_required,undefined);reject(()=>applyCustom(fields,'aircraft',draft));reject(()=>applyCustom(fields,'aircraft',{...draft,custom:{injected:'bad'}},null,true,true));
const tables=Object.fromEntries(Object.keys(backupTables).map(k=>[k,[]]));tables.records=[{id:'test-card',owner:'test-scope',kind:'aircraft',data:JSON.stringify(ready),updated:'2026-01-01T00:00:00.000Z'}];const snap=await sealSnapshot('test-scope',tables);eq(snap.schema,'aeroplan-business-v12');eq((await validateSnapshot(snap)).valid,true);
const {digest,...old}=snap;old.schema='aeroplan-business-v8';old.tables=structuredClone(tables);old.tables.records[0].data=JSON.stringify({name:'LEGACY',model:'OLD',hours:0,cycles:0});const legacy={...old,digest:await sha256(canonical(old))};eq((await validateSnapshot(legacy)).valid,true);eq(aircraftPlanningReady(JSON.parse(legacy.tables.records[0].data)),false);const invalid=structuredClone(tables);invalid.records[0].data=JSON.stringify({...ready,hours:null});await assert.rejects(()=>sealSnapshot('test-scope',invalid).then(validateSnapshot));n++;console.log(`${n} aircraft domain, draft flexibility and backup compatibility checks passed`);
