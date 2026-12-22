import {forecastOne} from './planning';
import {componentAircraftId, resolvedComponentLife} from './component-tree';
import {componentForecast} from './planning';
import {taskLimits} from './task-validation';
import {programToday} from './program';
import {aircraftPlanningBlock} from './aircraft';
import type {Lang} from './i18n';

const L=(lang:Lang|undefined,ar:string,en:string)=>lang==='en'?en:ar;

/** Deterministic 5–10 year projection of due maintenance and component life. */
export const simulationDefaults={years:5,hoursPerMonth:300,cyclesPerMonth:120,capacityManHours:0,heavy:{months:12,hours:1000,cycles:1000},manHours:{heavy:120,line:8,component:24}};
const monthDays=30.4375;
const round=(n:number,digits=2)=>Math.round(n*10**digits)/10**digits;
const num=(value:any,label:string,{min=0,max=1e9,integer=false}={})=>{const n=Number(value);if(value===''||value===null||value===undefined||!Number.isFinite(n)||n<min||n>max||integer&&!Number.isInteger(n))throw Error('تحقق من '+label);return n};

export function addDays(date:string,days:number){const d=new Date(date+'T00:00:00.000Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
export function addMonths(date:string,months:number){
  const d=new Date(date+'T00:00:00.000Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
  const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));
  return d.toISOString().slice(0,10);
}
function monthIndex(startMonth:string,date:string){const [y,m]=startMonth.split('-').map(Number),[y2,m2]=date.slice(0,7).split('-').map(Number);return (y2-y)*12+(m2-m)}

export function normalizeSimulationOptions(raw:any){
  const years=raw?.years===undefined||raw?.years===''?simulationDefaults.years:num(raw.years,'أفق المحاكاة (5–10 سنوات)',{min:5,max:10,integer:true});
  const hoursPerMonth=raw?.hoursPerMonth===undefined||raw?.hoursPerMonth===''?simulationDefaults.hoursPerMonth:num(raw.hoursPerMonth,'ساعات الطيران الشهرية',{max:20000});
  const cyclesPerMonth=raw?.cyclesPerMonth===undefined||raw?.cyclesPerMonth===''?simulationDefaults.cyclesPerMonth:num(raw.cyclesPerMonth,'دورات الطيران الشهرية',{max:20000});
  if(hoursPerMonth<=0&&cyclesPerMonth<=0)throw Error('حدد معدل استخدام موجبًا واحدًا على الأقل');
  const capacityManHours=raw?.capacityManHours===undefined||raw?.capacityManHours===''?0:num(raw.capacityManHours,'سعة العمل الشهرية (ساعة عمل)',{max:1e7});
  const manHours={heavy:num(raw?.manHours?.heavy??simulationDefaults.manHours.heavy,'ساعات العمل للفحص الثقيل',{min:0.5,max:100000}),line:num(raw?.manHours?.line??simulationDefaults.manHours.line,'ساعات العمل للمهمة العادية',{min:0.5,max:100000}),component:num(raw?.manHours?.component??simulationDefaults.manHours.component,'ساعات العمل لعمل المكوّن',{min:0.5,max:100000})};
  const heavy={months:num(raw?.heavy?.months??simulationDefaults.heavy.months,'حد الشهرية للفحص الثقيل',{min:1,max:120}),hours:num(raw?.heavy?.hours??simulationDefaults.heavy.hours,'حد الساعات للفحص الثقيل',{min:1,max:1e6}),cycles:num(raw?.heavy?.cycles??simulationDefaults.heavy.cycles,'حد الدورات للفحص الثقيل',{min:1,max:1e6})};
  return {years,hoursPerMonth,cyclesPerMonth,capacityManHours,manHours,heavy,aircraftId:typeof raw?.aircraftId==='string'?raw.aircraftId:''};
}

/** First day the twelve-month utilisation window looks back to. */
export function observedWindowStart(today=programToday()){return addMonths(today,-12)}
/** Observed monthly utilisation from the last twelve months of recorded flights. */
export function observedRates(c:any,aircraftId:string,today=programToday()){
  const start=observedWindowStart(today),rows=(c.flights||[]).filter((f:any)=>f.aircraft_id===aircraftId&&typeof f.data?.departure==='string'&&f.data.departure.slice(0,10)>start&&f.data.departure.slice(0,10)<=today);
  const hours=round(rows.reduce((n:number,f:any)=>n+Number(f.data.durationMinutes||0)/60,0),2),cycles=round(rows.reduce((n:number,f:any)=>n+Number(f.data.cycles||0),0),2);
  const first=rows.map((f:any)=>f.data.departure).sort()[0]||'';
  return {hoursPerMonth:round(hours/12,2),cyclesPerMonth:round(cycles/12,2),sectors:rows.length,windowStart:start,firstSector:first,shortHistory:!!first&&first>addMonths(start,1),source:rows.length?'flights':'default'};
}

/** Recurring interval for a task: schedule-v2 repeat rule, else the programme snapshot. */
export function repeatInterval(task:any){
  const repeat=task?.data?.schedule?.rules?.repeat||task?.data?.programSnapshot?.repeat;
  if(!repeat)return null;
  const days=repeat.calendar&&repeat.unit==='days'?Number(repeat.calendar):null;
  const months=repeat.calendar&&repeat.unit!=='days'?Number(repeat.calendar):null;
  const hours=repeat.hours===null||repeat.hours===undefined||repeat.hours===''?null:Number(repeat.hours);
  const cycles=repeat.cycles===null||repeat.cycles===undefined||repeat.cycles===''?null:Number(repeat.cycles);
  if(!months&&!days&&!hours&&!cycles)return null;
  return {months,days,hours,cycles,monthEquivalent:months??(days?round(days/monthDays,4):null)};
}

export function isHeavyInterval(repeat:any,heavy=simulationDefaults.heavy){
  if(!repeat)return false;
  return (repeat.monthEquivalent??0)>=heavy.months||(repeat.hours??0)>=heavy.hours||(repeat.cycles??0)>=heavy.cycles;
}

export function simulateFleet(c:any,rawOptions:any={},today=programToday(),lang:Lang='ar'){
  const options=normalizeSimulationOptions(rawOptions),startMonth=today.slice(0,7),horizon=options.years*12;
  const planes=(c.records||[]).filter((r:any)=>r.kind==='aircraft'&&(!options.aircraftId||r.id===options.aircraftId)&&r.data?.fleetStatus!=='retired');
  if(options.aircraftId&&!planes.length)throw Error('الطائرة غير موجودة أو خارج الأسطول');
  const months=Array.from({length:horizon},(_,index)=>{const label=addMonths(startMonth+'-01',index).slice(0,7);return {index,label,events:0,heavy:0,line:0,components:0,manHours:0,loadPercent:options.capacityManHours?0:null,overload:false}});
  const events:any[]=[],warnings:any[]=[],summaries:any[]=[];
  for(const plane of planes){
    const observed=observedRates(c,plane.id,today),usesHistory=observed.source==='flights';
    const rates={hoursPerMonth:usesHistory&&observed.hoursPerMonth>0?observed.hoursPerMonth:options.hoursPerMonth,cyclesPerMonth:usesHistory&&observed.cyclesPerMonth>0?observed.cyclesPerMonth:options.cyclesPerMonth};
    if(!usesHistory)warnings.push({code:'no_history',aircraftId:plane.id,message:plane.data?.name+' — '+L(lang,'لا رحلات مسجلة في آخر 12 شهرًا؛ استُخدم معدل السيناريو '+(rates.hoursPerMonth+' FH / '+rates.cyclesPerMonth+' FC شهريًا'),'No flights recorded in the last 12 months; used the scenario rate '+rates.hoursPerMonth+' FH / '+rates.cyclesPerMonth+' FC per month')});
    else if(observed.shortHistory)warnings.push({code:'short_history',aircraftId:plane.id,message:plane.data?.name+' — '+L(lang,'سجل الرحلات يبدأ داخل نافذة الاثني عشر شهرًا؛ المعدل قد يكون أقل من الفعلي','The flight record starts inside the 12-month window; the rate may be lower than actual')});
    const block=aircraftPlanningBlock(plane.data,lang);if(block)warnings.push({code:'planning_block',aircraftId:plane.id,message:plane.data?.name+' — '+block});
    const ratesPerDay={hoursPerDay:round(rates.hoursPerMonth/monthDays,4),cyclesPerDay:round(rates.cyclesPerMonth/monthDays,4)};
    let manHours=0,heavyCount=0,backlog=0,firstHeavy:string|null=null,peak={label:'',manHours:0},skipped=0;
    const push=(event:any)=>{const index=monthIndex(startMonth,event.at);if(index>=horizon){skipped++;return false}const bucket=months[index];bucket.events++;bucket.manHours=round(bucket.manHours+event.manHours);if(event.heavy){bucket.heavy++;heavyCount++;if(!firstHeavy)firstHeavy=bucket.label}else if(event.type==='component'){bucket.components++}else{bucket.line++}if(event.overdue)backlog++;manHours=round(manHours+event.manHours);if(bucket.manHours>peak.manHours)peak={label:bucket.label,manHours:bucket.manHours};events.push(event);return true};
    for(const task of (c.records||[]).filter((r:any)=>r.kind==='task'&&r.data?.aircraftId===plane.id&&!['closed','withdrawn'].includes(r.data?.status)&&(!r.data.reviewState||r.data.reviewState==='approved'))){
      let limits;try{limits=taskLimits(task.data)}catch(e:any){warnings.push({code:'task_limits',aircraftId:plane.id,message:plane.data?.name+' — '+(task.data?.name||task.code)+': '+e.message});continue}
      const repeat=repeatInterval(task),heavy=isHeavyInterval(repeat,options.heavy),man=Number.isFinite(Number(task.data.manHours))&&Number(task.data.manHours)>0?Number(task.data.manHours):options.manHours[heavy?'heavy':'line'];
      let due:any={date:limits.date,hours:limits.hours,cycles:limits.cycles},occurrences=0;
      while(occurrences<200){
        let forecast:any;try{forecast=forecastOne(due,plane.data,ratesPerDay,today)}catch(e:any){warnings.push({code:'task_forecast',aircraftId:plane.id,message:plane.data?.name+' — '+(task.data?.name||task.code)+': '+e.message});break}
        if(!forecast.date){if(forecast.partial)warnings.push({code:'task_partial',aircraftId:plane.id,message:plane.data?.name+' — '+(task.data?.name||task.code)+': '+L(lang,'تعذر توقع الاستحقاق بمعدل الاستخدام الحالي','Could not forecast the due date at the current utilisation rate')});break}
        const accepted=push({taskId:task.id,name:task.data?.name||task.code,aircraftId:plane.id,aircraft:plane.data?.name,type:'task',heavy,at:forecast.date,basis:forecast.basis,overdue:!!forecast.overdue,manHours:man});
        if(!repeat||!accepted)break;
        const nextDate=due.date&&repeat.days?addDays(due.date,repeat.days):due.date&&repeat.months?addMonths(due.date,repeat.months):'';
        due={date:nextDate,hours:due.hours!==''&&due.hours!=null&&repeat.hours?round(Number(due.hours)+repeat.hours,6):'',cycles:due.cycles!==''&&due.cycles!=null&&repeat.cycles?Number(due.cycles)+repeat.cycles:''};
        if(!due.date&&due.hours===''&&due.cycles===''){warnings.push({code:'no_repeat_axis',aircraftId:plane.id,message:plane.data?.name+' — '+(task.data?.name||task.code)+': '+L(lang,'التكرار لا يحدد أي محور يمكن متابعته','The repeat rule does not define any trackable axis')});break}
        occurrences++;
      }
      if(!repeat)warnings.push({code:'single_occurrence',aircraftId:plane.id,message:plane.data?.name+' — '+(task.data?.name||task.code)+': '+L(lang,'بلا قاعدة تكرار؛ تُحسب مرة واحدة','No repeat rule; counted once')});
    }
    for(const unit of (c.planning||[]).filter((r:any)=>r.kind==='component'&&r.state==='approved')){
      let mounted:string|null=null,life:any=null;try{mounted=componentAircraftId(unit,c.planning)}catch(e:any){warnings.push({code:'component_tree',aircraftId:plane.id,message:plane.data?.name+' — '+unit.code+': '+e.message});continue}
      if(mounted!==plane.id)continue;
      try{life=resolvedComponentLife(unit,c.planning,c.records)}catch(e:any){warnings.push({code:'component_life',aircraftId:plane.id,message:plane.data?.name+' — '+unit.code+': '+e.message});continue}
      const forecast=componentForecast(unit.data,life,ratesPerDay,today);
      if(!forecast.date){warnings.push({code:'component_no_limit',aircraftId:plane.id,message:plane.data?.name+' — '+unit.code+': '+L(lang,'لا حد عمر أو تاريخ انتهاء قابل للتوقع','No life limit or expiry date that can be forecast')});continue}
      push({taskId:unit.id,name:unit.code,aircraftId:plane.id,aircraft:plane.data?.name,type:'component',heavy:false,at:forecast.date,basis:forecast.basis,overdue:!!forecast.overdue,manHours:options.manHours.component});
    }
    const mine=events.filter((e:any)=>e.aircraftId===plane.id);
    summaries.push({aircraftId:plane.id,registration:plane.data?.name||plane.id,rates:{...rates,source:observed.source,sectors:observed.sectors},events:mine.length,heavy:mine.filter((e:any)=>e.heavy).length,components:mine.filter((e:any)=>e.type==='component').length,manHours:round(manHours),backlog,firstHeavy,peakMonth:peak.label,peakManHours:round(peak.manHours),beyondHorizon:skipped});
  }
  for(const bucket of months){bucket.manHours=round(bucket.manHours);bucket.loadPercent=options.capacityManHours?round(bucket.manHours/options.capacityManHours*100,1):null;bucket.overload=options.capacityManHours>0&&bucket.manHours>options.capacityManHours}
  const years=[...new Set(months.map(m=>m.label.slice(0,4)))].map(year=>{const rows=months.filter(m=>m.label.startsWith(year));return {year,events:rows.reduce((n,m)=>n+m.events,0),heavy:rows.reduce((n,m)=>n+m.heavy,0),line:rows.reduce((n,m)=>n+m.line,0),components:rows.reduce((n,m)=>n+m.components,0),manHours:round(rows.reduce((n,m)=>n+m.manHours,0))}});
  const peak=months.reduce((best,m)=>m.manHours>best.manHours?m:best,months[0]);
  const aircraft=summaries.map((s:any)=>({...s,warnings:warnings.filter((w:any)=>w.aircraftId===s.aircraftId).map((w:any)=>w.code)})).sort((a:any,b:any)=>b.manHours-a.manHours||a.registration.localeCompare(b.registration));
  return {asOf:today,horizonYears:options.years,horizonMonths:horizon,options:{...options},ratesBasis:L(lang,'متوسط آخر 12 شهرًا من الرحلات المسجلة لكل طائرة، وإلا معدل السيناريو','Average of the last 12 months of recorded flights for each aircraft; otherwise the scenario rate'),months,years,aircraft,events,totals:{events:events.length,heavy:events.filter(e=>e.heavy).length,line:events.filter(e=>e.type==='task'&&!e.heavy).length,components:events.filter(e=>e.type==='component').length,manHours:round(events.reduce((n,e)=>n+e.manHours,0)),perMonth:round(events.reduce((n,e)=>n+e.manHours,0)/horizon),backlog:events.filter(e=>e.overdue).length,overloadMonths:months.filter(m=>m.overload).length,peakMonth:peak?.label||null,peakManHours:peak?.manHours||0,beyondHorizon:aircraft.reduce((n:number,a:any)=>n+a.beyondHorizon,0)},warnings,definitions:{heavy:L(lang,`فحص ثقيل: مهمة متكررة بفاصل لا يقل عن ${options.heavy.months} شهرًا أو ${options.heavy.hours} FH أو ${options.heavy.cycles} FC؛ المهام بلا قاعدة تكرار تُحسب مرة واحدة وتُصنف عادية`,`Heavy check: a recurring task with an interval of at least ${options.heavy.months} months, ${options.heavy.hours} FH or ${options.heavy.cycles} FC; tasks without a repeat rule are counted once and classed as line`),manHours:L(lang,'ساعات عمل تقديرية لكل حدث (ثقيل / عادي / مكوّن) من مدخلات السيناريو، وليست قياسًا من الحزم الفعلية','Estimated man-hours per event (heavy / line / component) from the scenario inputs, not a measurement from actual work packages'),capacity:L(lang,'السعة الشهرية بالساعات العمل تُقارن بمجموع ساعات العمل المتوقعة؛ تجاوزها يعني شهرًا محمّلًا فوق السعة المعلنة','Monthly man-hour capacity is compared with total forecast man-hours; exceeding it means a month is loaded above declared capacity'),components:L(lang,'أعمار المكونات المركبة تُحسب من حدود العمر والعمرة وتاريخ الانتهاء ومعدل استخدام الطائرة، وتُحسب مرة واحدة داخل الأفق','Installed component ages are calculated from life limits, overhaul, expiry date and aircraft utilisation rate, and counted once inside the horizon')}};
}
