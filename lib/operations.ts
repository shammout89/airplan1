import {counter} from './recurrence';
export function roundHours(n:number){return Math.round(n*1e6)/1e6}
export function normalizedFlight(raw: Record<string,unknown>,now=Date.now()){
 const text=(k:string,max:number)=>{const v=typeof raw?.[k]==='string'?raw[k].trim().toUpperCase():'';if(!v||v.length>max)throw Error('تحقق من حقل الرحلة: '+k);return v};
 const reference=text('reference',120),flightNumber=text('flightNumber',30),from=text('from',4),to=text('to',4);
 if(!/^[A-Z0-9]{3,4}$/.test(from)||!/^[A-Z0-9]{3,4}$/.test(to))throw Error('رمز المطار يجب أن يتكون من 3 أو 4 أحرف/أرقام');
 const departure=String(raw.departure||'');if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(departure)||!Number.isFinite(Date.parse(departure))||new Date(departure).toISOString()!==departure||Date.parse(departure)<Date.UTC(1900,0,1))throw Error('أدخل وقت الإقلاع الفعلي بتوقيت UTC وبدقة الدقيقة');
 const durationMinutes=counter(raw.durationMinutes,'مدة الطيران بالدقائق',true),cycles=counter(raw.cycles,'دورات الرحلة',true);if(durationMinutes<1||durationMinutes>2880||cycles<1||cycles>100)throw Error('تحقق من مدة الرحلة ودوراتها');
 if(Date.parse(departure)+durationMinutes*60000>now)throw Error('لا يمكن ترحيل رحلة لم تنتهِ بعد');
 const notes=String(raw.notes||'').trim();if(notes.length>2000)throw Error('الملاحظات طويلة');

 // Phase A — provenance and OOOI manual capture (optional, backward-compatible)
 // source: data origin (ACARS auto-post, Journey Log manual, or manual entry)
 const sourceRaw=String(raw.source||'MANUAL').trim().toUpperCase();
 const source=['ACARS','JOURNEY_LOG','MANUAL'].includes(sourceRaw)?sourceRaw:'MANUAL';
 // evidenceRef: link to original flight record document (Journey Log number, ACARS message ID, etc.)
 const evidenceRef=String(raw.evidenceRef||'').trim();
 if(evidenceRef.length>200)throw Error('مرجع إثبات الرحلة طويل');
 // blockMinutes: block time (OUT→IN) in minutes; optional, defaults to air time when unset
 let blockMinutes:number|undefined;
 const bmRaw=raw.blockMinutes;
 if(bmRaw!==''&&bmRaw!=null&&bmRaw!==undefined){
   blockMinutes=counter(bmRaw,'وقت Block بالدقائق',true);
   if(blockMinutes<0||blockMinutes>2880)throw Error('تحقق من وقت Block');
 }
 // landingTime: actual landing (ON) UTC ISO; optional
 const landingTime=String(raw.landingTime||'').trim();
 if(landingTime&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(landingTime))throw Error('وقت الهبوط UTC غير صالح');
 // blockInTime: actual block-in (IN) UTC ISO; optional
 const blockInTime=String(raw.blockInTime||'').trim();
 if(blockInTime&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(blockInTime))throw Error('وقت إيقاف المحركات UTC غير صالح');
 // legNumber: sector sequence number for multi-leg flights; defaults to 1
 let legNumber=1;
 const lnRaw=raw.legNumber;
 if(lnRaw!==''&&lnRaw!=null&&lnRaw!==undefined){
   legNumber=counter(lnRaw,'رقم القطاع',true);
   if(legNumber<1)throw Error('رقم القطاع غير صالح');
 }

 // landings: per-flight landing count (Phase B, default 1)
 let landings=1;
 const lndRaw=raw.landings;
 if(lndRaw!==''&&lndRaw!=null&&lndRaw!==undefined){
   landings=counter(lndRaw,'عدد الهبوطات',true);
   if(landings<1)throw Error('عدد الهبوطات غير صالح');
 }
 // Reported totals (TAH/TAC) from an OOOI source: optional, verified against the derived counters in postActualFlight.
 const reportedTotal=(k:string)=>{const v=raw[k];if(v===''||v==null||v===undefined)return undefined;const n=Number(v);if(!Number.isFinite(n)||n<0||n>1e9)throw Error('تحقق من حقل الرحلة: '+k);return Math.round(n*1e6)/1e6};
 const tah=reportedTotal('tah'),tac=reportedTotal('tac');
 // Phase B — fuel consumption (kg): optional, manual entry; stored on flight record for utilization reporting.
 const fuelConsumption=reportedTotal('fuelConsumption');
 // Phase B — crew tracking: optional text field (pilot/co-pilot/cabin crew names); stored on flight record.
 const crew=String(raw.crew||'').trim();
 if(crew.length>500)throw Error('تحقق من حقل طاقم الرحلة');
 // Phase B — weight and balance: optional fields stored on flight record
 const weight=reportedTotal('weight');
 const balance=reportedTotal('balance');
 if(weight!==undefined&&(Number(weight)<0||Number(weight)>1e6))throw Error('تحقق من وزن الرحلة');
 if(balance!==undefined&&(Number(balance)<0||Number(balance)>1e6))throw Error('تحقق من مركز الثقل');
 // Phase B — delay/cancellation tracking: optional fields for flight delays and cancellations.
 const delayMinutes=reportedTotal('delayMinutes');
 const delayReason=String(raw.delayReason||'').trim();
 if(delayReason.length>500)throw Error('تحقق من سبب التأخير');
 const cancelled=raw.cancelled===true||raw.cancelled==='true';
 const cancellationReason=String(raw.cancellationReason||'').trim();
 if(cancellationReason.length>500)throw Error('تحقق من سبب الإلغاء');
 // approvalStatus: Phase C — tracking only, no posting gate (immediate-post preserved)
 // Default: ACARS -> 'auto', others -> 'approved'. Explicit value overrides if valid.
 const rawStatus=String(raw.approvalStatus||'').trim().toLowerCase();
 const validStatuses=['approved','auto','pending','rejected'];
 const defaultStatus=source==='ACARS'?'auto':'approved';
 const status=rawStatus&&validStatuses.includes(rawStatus)?rawStatus:defaultStatus;
 const result: Record<string,unknown>={reference,flightNumber,from,to,departure,durationMinutes,cycles,notes,source,legNumber,landings,approvalStatus:status};
 if(fuelConsumption!==undefined)result.fuelConsumption=fuelConsumption;
 if(crew)result.crew=crew;
 if(weight!==undefined)result.weight=weight;
 if(balance!==undefined)result.balance=balance;
 if(delayMinutes!==undefined)result.delayMinutes=delayMinutes;
 if(delayReason)result.delayReason=delayReason;
 if(cancelled)result.cancelled=true;
 if(cancellationReason)result.cancellationReason=cancellationReason;
 if(evidenceRef)result.evidenceRef=evidenceRef;
 if(tah!==undefined)result.tah=tah;
 if(tac!==undefined)result.tac=tac;
 if(blockMinutes!==undefined)result.blockMinutes=blockMinutes;
 if(landingTime)result.landingTime=landingTime;
 if(blockInTime)result.blockInTime=blockInTime;
 return result;
}
export function ledgerTotals(plane: Record<string,unknown>,minutesDelta=0,cyclesDelta=0){const planeRec=plane as Record<string,unknown>; if(!planeRec.usageOpening)throw Error('لم يُحدد الرصيد الافتتاحي');const minutes=Number(planeRec.usageMinutes||0)+minutesDelta,cycles=Number(planeRec.usageCycles||0)+cyclesDelta;if(!Number.isSafeInteger(minutes)||minutes<0||!Number.isSafeInteger(cycles)||cycles<0)throw Error('رصيد استخدام غير صالح');const uo=planeRec.usageOpening as Record<string,unknown>; const ua=(planeRec.usageAdjustments as Record<string,unknown>)||{}; const hours=counter(roundHours(Number(uo.hours)+minutes/60+Number(ua.hours||0)),'رصيد الساعات'),totalCycles=counter(Number(uo.cycles)+cycles+Number(ua.cycles||0),'رصيد الدورات',true);return {usageMinutes:minutes,usageCycles:cycles,hours,cycles:totalCycles};}
export function effectiveCompletion(original: Record<string,unknown>,overrides: Record<string,unknown>[]){const o=overrides.find(v=>v.kind==='completion'&&v.target_id===original.id);const od=(original.data && typeof original.data==='object')?original.data as Record<string,unknown>:{}; const odata=o&&o.data&&typeof o.data==='object'?o.data as Record<string,unknown>:{}; return o?{...od,...odata}:od}
