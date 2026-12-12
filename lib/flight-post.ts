import {AccessError} from './permissions';
import {requirePermission} from './access';
import {requireAircraftInScope} from './aircraft-scope';
import {requireAircraftReady} from './aircraft';
import {normalizedFlight,ledgerTotals,roundHours} from './operations';
import {domainContext} from './domain';
import {aircraftDefectWarnings} from './defects';
export async function postActualFlight(db:unknown,a:unknown,body:unknown,now=new Date().toISOString()){const token=crypto.randomUUID();
 requirePermission(a,'log_usage');const row:unknown=await db.prepare("SELECT * FROM records WHERE id=? AND owner=? AND kind='aircraft'").bind(body.aircraftId,a.scope).first();if(!row)throw new AccessError('الطائرة غير موجودة',404);const plane=JSON.parse(row.data);requireAircraftInScope(a,{id:row.id,...plane});requireAircraftReady(plane);if(body.aircraftRevision!==plane._revision)throw new AccessError('تغيرت عدادات الطائرة. حدّث البيانات قبل الترحيل',409);
 // 0.42.0 — block flight posting when fleetStatus is maintenance/stored (clear message)
 if(plane.fleetStatus==='maintenance')throw Error('الطائرة تحت الصيانة — لا يمكن ترحيل رحلات. أعدها للخدمة أولاً.');
 if(plane.fleetStatus==='stored')throw Error('الطائرة مخزنة — لا يمكن ترحيل رحلات. أعدها للخدمة أولاً.');
 // 0.42.0 — block flight posting when airworthiness review has expired (AMOS/TRAX pattern:
 // an aircraft with an expired ARC cannot legally fly; the operator must renew it first).
 if(plane.nextAirworthinessReview){const today=now.slice(0,10);if(plane.nextAirworthinessReview<today)throw Error('مراجعة الصلاحية انتهت في '+plane.nextAirworthinessReview+' — جدد المراجعة قبل ترحيل رحلات جديدة.')}
 if(plane.storagePlanId)throw Error('الطائرة في تخزين نشط؛ وثق العودة للخدمة قبل ترحيل استخدام جديد');const data=normalizedFlight(body.data);if(plane.configurationAsOf&&data.departure<plane.configurationAsOf)throw Error('الرحلة تسبق آخر مرجع تكوين معتمد؛ راجع التسلسل التاريخي أولًا');const duplicate=await db.prepare('SELECT id FROM flights WHERE workspace_id=? AND aircraft_id=? AND (reference=? OR departure=?)').bind(a.scope,row.id,data.reference,data.departure).first();if(duplicate)throw new AccessError('هذه الرحلة أو مرجع القطاع مُرحّل بالفعل',409);
 const start={...plane};if(!start.usageOpening){const opening=String(body.openingAsOf||'');if(body.confirmOpening!==true||!Number.isFinite(Date.parse(opening))||new Date(opening).toISOString()!==opening||opening>data.departure||Date.parse(opening)<Date.UTC(1900,0,1))throw Error('أكد الرصيد الافتتاحي وأدخل تاريخه بتوقيت UTC قبل أول رحلة');if(plane.counterSnapshot&&opening!==plane.counterSnapshot.asOf)throw Error('تاريخ افتتاح سجل الرحلات يجب أن يطابق مرجع العدادات المتحقق منه في بطاقة الطائرة');start.usageOpening={hours:roundHours(Number(plane.hours)),cycles:Number(plane.cycles),asOf:opening};start.usageMinutes=0;start.usageCycles=0;start.usageAdjustments={hours:0,cycles:0};}
 if(start.usageLastDeparture&&data.departure<start.usageLastDeparture)throw Error('الرحلة أقدم من آخر رحلة مُرحَّلة. يلزم ترتيب الترحيل زمنيًا');
 if(data.departure<start.usageOpening.asOf)throw Error('الرحلة أقدم من الرصيد الافتتاحي. يلزم ترتيب الترحيل زمنيًا');
 if(start.usageLastDeparture){const last:unknown=await db.prepare(`SELECT f.data AS original_data,e.data AS effective_data FROM flights f LEFT JOIN effective_values e ON e.workspace_id=f.workspace_id AND e.kind='flight' AND e.target_id=f.id WHERE f.workspace_id=? AND f.aircraft_id=? ORDER BY f.departure DESC LIMIT 1`).bind(a.scope,row.id).first();if(last){const effective=JSON.parse(last.effective_data||last.original_data);if(Date.parse(data.departure)<Date.parse(effective.departure)+effective.durationMinutes*60000)throw Error('تتداخل هذه الرحلة مع الرحلة السابقة للطائرة');}}
 // 0.42.0 — select id+etag+data so we can update independent component counters after flight posting
 const installed=await db.prepare("SELECT id,etag,data FROM planning_items WHERE workspace_id=? AND kind='component' AND state='approved'").bind(a.scope).all();const installedRows=installed.results.map((r:unknown)=>({...r,data:JSON.parse(r.data)}));if(installedRows.some((r:unknown)=>r.data.installation?.aircraftId===row.id&&data.departure<r.data.installation.at))throw Error('لا يمكن ترحيل رحلة أقدم من آخر مرجع تركيب مكوّن؛ راجع الترتيب الزمني');
 const totals=ledgerTotals(start,data.durationMinutes,data.cycles);const defectContext=await domainContext(db,a.scope),flightEnd=new Date(Date.parse(data.departure)+data.durationMinutes*60000).toISOString(),defectWarnings=aircraftDefectWarnings(defectContext,row.id,{at:flightEnd,hours:totals.hours,cycles:totals.cycles,flight:data});let defectException=null;if(defectWarnings.length){const reason=String(body.defectExceptionReason||'').trim();if(body.acknowledgeDefectWarnings!==true||reason.length<10||reason.length>1000)throw new AccessError('توجد قيود أعطال أو مؤجلات؛ راجعها وسجل سبب ترحيل الاستخدام الفعلي كاستثناء موثق',409);defectException={acknowledgedBy:a.userId,reason,at:now,warnings:defectWarnings};}const after={...start,...totals,usageLastDeparture:data.departure,_revision:token};const flightId=crypto.randomUUID();const original={...data,...(body.integrationProof?{integrationProof:body.integrationProof}:{}),defectException,counterBefore:{hours:Number(plane.hours),cycles:Number(plane.cycles)},counterAfter:{hours:totals.hours,cycles:totals.cycles}};
 // 0.42.0 — auto-update independent component counters (engine/APU) from flight posting.
 // Mirrors AMOS/TRAX: when a flight is posted, independent counters accumulate flight time
 // and cycles automatically. lastUnitReading stays unchanged (it is a manual observed
 // reading); totalHours/totalCycles reflect the cumulative usage including this flight.
 // Only components installed on this aircraft before the flight departure are updated.
 const independentOnPlane=installedRows.filter((r:unknown)=>r.data.installation?.aircraftId===row.id&&['engine','apu'].includes(r.data.unitType)&&r.data.counterMode==='independent'&&data.departure>=r.data.installation.at);
 // Phase B — capture per-flight engine/APU counter snapshots (before) for the flight record.
 const engineSnapshotsBefore=independentOnPlane.filter((r:unknown)=>r.data.unitType==='engine').map((r:unknown)=>({id:r.id,before:{hours:Number(r.data.totalHours||0),cycles:Number(r.data.totalCycles||0)}}));
 const apuSnapshotsBefore=independentOnPlane.filter((r:unknown)=>r.data.unitType==='apu').map((r:unknown)=>({id:r.id,before:{hours:Number(r.data.totalHours||0),cycles:Number(r.data.totalCycles||0)}}));
 const engineSnapshots=engineSnapshotsBefore.map((s:unknown)=>({...s,after:{hours:roundHours(s.before.hours+data.durationMinutes/60),cycles:s.before.cycles+data.cycles}}));
 const apuSnapshots=apuSnapshotsBefore.map((s:unknown)=>({...s,after:{hours:roundHours(s.before.hours+data.durationMinutes/60),cycles:s.before.cycles+data.cycles}}));
 const landings=Number(data.landings||1);
 // Merge Phase B snapshots into original
 Object.assign(original,{engineSnapshots,apuSnapshots,landings});
 const componentStatements=independentOnPlane.map((r:unknown)=>{const newTotalHours=roundHours(Number(r.data.totalHours||0)+data.durationMinutes/60);const newTotalCycles=Number(r.data.totalCycles||0)+data.cycles;const newEtag=crypto.randomUUID();const newData={...r.data,totalHours:newTotalHours,totalCycles:newTotalCycles};return db.prepare('UPDATE planning_items SET data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=?').bind(JSON.stringify(newData),newEtag,now,r.id,a.scope,r.etag)});
 const result=await db.batch([db.prepare('UPDATE records SET data=?,updated=? WHERE id=? AND owner=? AND data=?').bind(JSON.stringify(after),now,row.id,a.scope,row.data),db.prepare('INSERT INTO flights(id,workspace_id,aircraft_id,reference,departure,data,posted_by,created) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND owner=? AND data=?)').bind(flightId,a.scope,row.id,data.reference,data.departure,JSON.stringify(original),a.email,now,row.id,a.scope,JSON.stringify(after)),db.prepare('INSERT INTO audit(id,owner,action,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM flights WHERE id=?)').bind(crypto.randomUUID(),a.scope,`${a.email} — ترحيل رحلة ${data.flightNumber} / ${data.reference}: ${data.durationMinutes} دقيقة / ${data.cycles} دورة`,now,flightId),...componentStatements]);
 if(!result[0].meta.changes)throw new AccessError('تغير الرصيد أثناء الترحيل. لم تُرحّل الرحلة',409);
 // 0.42.0 — verify each independent component was updated (etag guard prevents stale writes)
 for(let i=0;i<componentStatements.length;i++){if(!result[3+i].meta.changes)throw new AccessError('تغيرت بيانات مكوّن مستقل أثناء الترحيل. لم تُرحّل الرحلة',409)}
 return {ok:true,id:flightId};
}
