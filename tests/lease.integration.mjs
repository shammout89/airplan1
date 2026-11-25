import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();const {api,db,scope,planeId,call,eq}=f;
const stamp=new Date().toISOString();
const lease=(extra={})=>({aircraftId:planeId,lessor:'SYNTHETIC LESSOR',reference:'LEASE-SYN-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',plannedUtilization:{hoursPerDay:4,cyclesPerDay:2},returnLimits:{hours:'',cycles:''},reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:0},{code:'ENGINE',basis:'flight_cycle',rate:20,cap:100,openingBalance:0},{code:'MONTHLY',basis:'calendar_month',rate:1000,cap:5000,openingBalance:500}],notes:'SYNTHETIC LEASE',evidenceVersionIds:[f.evidence],...extra});
const flight=(id,departure,durationMinutes,cycles)=>db.prepare('INSERT INTO flights VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,planeId,id,departure,JSON.stringify({reference:id,flightNumber:id,departure,from:'AAA',to:'BBB',durationMinutes,cycles}),'planner',stamp).run();
try{
 // The flight journal inside the lease window drives every accrued figure.
 flight('SYN-SECTOR-1','2026-02-01T10:00:00.000Z',100,1);
 flight('SYN-SECTOR-2','2026-03-01T10:00:00.000Z',200,2);
 flight('SYN-SECTOR-3','2025-12-01T10:00:00.000Z',600,6);
 // Only technical staff prepare contracts; a viewer is refused at the API boundary.
 await call('viewer','control',{action:'save',kind:'lease_contract',data:lease()},403);
 const saved=await call('planner','control',{action:'save',kind:'lease_contract',data:lease()});
 const stored=await f.row(saved.id);
 eq(stored.kind,'lease_contract');
 eq(stored.state,'draft');
 eq(stored.data.reserves.length,3);
 eq(stored.data.reference,'LEASE-SYN-1');
 // Draft contracts are not part of the portfolio until the three-stage approval completes.
 const draftPortfolio=await call('viewer','leasing');
 eq(draftPortfolio.totals.contracts,0);
 await f.approve('control',saved.id);
 eq((await f.row(saved.id)).state,'approved');
 // An identical window for the same tail is now rejected by the record normalizer.
 await call('planner','control',{action:'save',kind:'lease_contract',data:lease({reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:1}]})},400);
 const portfolio=await call('viewer','leasing');
 eq(portfolio.totals.contracts,1);
 eq(portfolio.contracts.length,1);
 const status=portfolio.contracts[0];
 eq(status.contractId,saved.id);
 eq(status.aircraft,'SYN-A');
 eq(status.accrual.flights,2);
 eq(status.accrual.hours,5);
 eq(status.accrual.cycles,3);
 eq(status.utilization.source,'observed');
 eq(status.reserves[0].accrued,500);
 eq(status.reserves[1].accrued,60);
 eq(status.reserves[1].remainingToCap,40);
 eq(status.reserves[2].accrued,5000);
 eq(status.totals.accrued,5560);
 eq(status.totals.remainingToCap,40);
 eq(status.partial,false);
 eq(status.state,'active');
 eq(portfolio.aircraft.some((a)=>a.id===planeId),true);
 // A second contract overlapping the live lease window is refused for the same tail.
 const overlap=await call('planner','control',{action:'save',kind:'lease_contract',data:lease({reference:'LEASE-SYN-2',accrualStart:'2026-06-01',redeliveryDate:'2027-06-01',reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:1}]})},400);
 eq(overlap.error.includes('يتداخل'),true);
 const stillOne=(await call('viewer','leasing')).totals.contracts;
 eq(stillOne,1);
 eq((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='lease_contract'").first()).n,1);
 // A malformed reserve set is refused before anything is stored.
 await call('planner','control',{action:'save',kind:'lease_contract',data:lease({reference:'LEASE-SYN-3',reserves:[{code:'AF',basis:'flight_hour',rate:0}]})},400);
 // Backup seal/validate understands the new extension kind and rejects a resealed, structurally corrupted reserve set.
 const leaseRows=(await db.prepare("SELECT * FROM extension_items WHERE kind IN ('lease_contract','aircraft_reference','aircraft_reference_revision','document')").all()).results;
 const planes=(await db.prepare('SELECT * FROM records').all()).results;
 const versions=(await db.prepare('SELECT * FROM document_versions').all()).results;
 const files=versions.map((v)=>({versionId:v.id,sourceKey:v.storage_key,backupKey:'backups/'+scope+'/lease-test/'+v.id,digest:v.digest,size:Number(v.size)}));
 const snapshot=await api.sealSnapshot(scope,{extension_items:leaseRows,records:planes,document_versions:versions},undefined,files);
 const validation=await api.validateSnapshot(snapshot,scope);
 eq(validation.valid,true);
 eq(validation.counts.extension_items,leaseRows.length);
 const tampered=JSON.parse(JSON.stringify(snapshot));
 const target=tampered.tables.extension_items.find((r)=>JSON.parse(r.data).reference==='LEASE-SYN-1');
 const parsed=JSON.parse(target.data);
 parsed.reserves.push({...parsed.reserves[0]});
 target.data=JSON.stringify(parsed);
 const resealed=await api.sealSnapshot(scope,{extension_items:tampered.tables.extension_items,records:tampered.tables.records,document_versions:tampered.tables.document_versions},tampered.createdAt,files);
 await assert.rejects(()=>api.validateSnapshot(resealed,scope),/بند احتياطي مكرر/);
 // The read model still serves scoped aircraft after the rejected approval.
 const byAircraft=await call('viewer','leasing',undefined,200,'?aircraftId='+planeId);
 eq(byAircraft.contracts.length,1);
 console.log(`${f.checks} lease integration checks passed: staged approval, journal-driven accrual, cap totals, overlap rejection, validation refusal and backup tamper detection.`);
}finally{await f.cleanup()}
