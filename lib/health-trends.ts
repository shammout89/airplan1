import {due} from './due';
import {programToday} from './program';
import {addMonths} from './fleet-simulation';
import {componentAircraftId, resolvedComponentLife} from './component-tree';
import {componentMaxConsumedPercent} from './component-status';
import type {Lang} from './i18n';

const L=(lang:Lang|undefined,ar:string,en:string)=>lang==='en'?en:ar;

/** Predictive health score: a transparent internal heuristic, not a regulatory reliability programme. */
export const healthBands=[{id:'healthy',min:80,label:'مستقر',cls:'ok'},{id:'watch',min:60,label:'مراقبة',cls:'soon'},{id:'attention',min:0,label:'يحتاج تدخلًا',cls:'overdue'}];
export const healthWeights={rateMax:30,ratePerUnit:2,trendMax:20,trendPerUnit:8,openMax:12,openPerDefect:3,taskOverdue:15,taskSoon:6,componentCritical:12,componentWarn:6};
const round=(n:number,digits=2)=>Math.round(n*10**digits)/10**digits;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
const median=(values:number[])=>{const s=[...values].sort((a,b)=>a-b);if(!s.length)return null;const mid=Math.floor(s.length/2);return s.length%2?s[mid]:round((s[mid-1]+s[mid])/2)};
function bandFor(score:number){return healthBands.find(b=>score>=b.min)||healthBands[0]}
export function normalizeHealthOptions(raw:any){
  const months=raw?.months===undefined||raw?.months===''?12:Number(raw.months);
  if(!Number.isInteger(months)||months<6||months>24)throw Error('نافذة تحليل الصحة من 6 إلى 24 شهرًا');
  const threshold=raw?.threshold===undefined||raw?.threshold===''?60:Number(raw.threshold);
  if(!Number.isFinite(threshold)||threshold<1||threshold>99)throw Error('حد التنبيه للصحة بين 1 و99');
  return {months,threshold,aircraftId:typeof raw?.aircraftId==='string'?raw.aircraftId:''};
}
function slopeOf(points:{x:number,y:number}[]){
  if(points.length<3)return null;
  const n=points.length,meanX=points.reduce((s,p)=>s+p.x,0)/n,meanY=points.reduce((s,p)=>s+p.y,0)/n;
  const denominator=points.reduce((s,p)=>s+(p.x-meanX)**2,0);
  if(!denominator)return null;
  return round(points.reduce((s,p)=>s+(p.x-meanX)*(p.y-meanY),0)/denominator,4);
}
// The analysis window starts on the first day of the oldest month; the flight journal
// only needs rows at or after it (domainContext flightsSince), and future rows are
// simply ignored below, so this lower bound is exactly equivalent to the full context.
export function healthFlightWindow(rawOptions:{months?:unknown}={},today=programToday()){
  const options=normalizeHealthOptions(rawOptions);
  return addMonths(today,-(options.months-1)).slice(0,7)+'-01T00:00:00.000Z';
}
export function healthTrends(c:any,rawOptions:any={},today=programToday(),lang:Lang='ar'){
  const options=normalizeHealthOptions(rawOptions),start=healthFlightWindow(rawOptions,today),from=start.slice(0,10),end=new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString();
  const keys=Array.from({length:options.months},(_,i)=>addMonths(from,i).slice(0,7));
  const records:any[]=c.records||[],items:any[]=c.items||[],planning:any[]=c.planning||[],allFlights:any[]=c.flights||[];
  const planes=records.filter((r:any)=>r.kind==='aircraft'&&(!options.aircraftId||r.id===options.aircraftId));
  if(options.aircraftId&&!planes.length)throw Error('الطائرة غير موجودة');
  const defects=items.filter((r:any)=>r.kind==='defect'&&r.state!=='void'&&typeof r.data?.discoveredAt==='string'&&r.data.discoveredAt>=start&&r.data.discoveredAt<end);
  const removals=planning.filter((r:any)=>r.kind==='movement'&&r.state==='approved'&&r.data?.action==='remove');
  const dataQuality:string[]=[];
  const rows=planes.map((plane:any)=>{
    const id=plane.id,flights=allFlights.filter((f:any)=>f.aircraft_id===id&&typeof f.data?.departure==='string'&&f.data.departure>=start&&f.data.departure<end);
    const mine=defects.filter((d:any)=>d.data.aircraftId===id);
    const removed=removals.filter((m:any)=>m.data.aircraftId===id&&String(m.data.at||m.data.date||m.updated||'')>=start&&String(m.data.at||m.data.date||m.updated||'')<end);
    const series=keys.map(month=>{const f=flights.filter((x:any)=>x.data.departure.startsWith(month)),d=mine.filter((x:any)=>x.data.discoveredAt.startsWith(month)),hours=round(f.reduce((n:number,x:any)=>n+Number(x.data.durationMinutes||0)/60,0),2);return {month,hours,cycles:f.reduce((n:number,x:any)=>n+Number(x.data.cycles||0),0),sectors:f.length,defects:d.length,removals:removed.filter((x:any)=>String(x.data.at||x.data.date||x.updated||'').startsWith(month)).length,rate:hours>0?round(d.length/hours*1000,2):null}});
    const hours=round(series.reduce((n,s)=>n+s.hours,0),2),cycles=series.reduce((n,s)=>n+s.cycles,0),sectors=series.reduce((n,s)=>n+s.sectors,0);
    const rate=hours>0?round(mine.length/hours*1000,2):null;
    const ratePoints=series.map((s,i)=>({x:i,y:s.rate})).filter((p):p is {x:number,y:number}=>p.y!==null);
    const rateSlope=slopeOf(ratePoints),hoursSlope=slopeOf(series.map((s,i)=>({x:i,y:s.hours})));
    const openDefects=items.filter((r:any)=>r.kind==='defect'&&r.data?.aircraftId===id&&!['closed','void'].includes(r.state));
    const tasks=records.filter((r:any)=>r.kind==='task'&&r.data?.aircraftId===id&&!['closed','withdrawn'].includes(r.data?.status));
    const statuses=tasks.map((t:any)=>due(t.data,plane.data,today).status);
    const overdue=statuses.filter(s=>s==='overdue').length,soon=statuses.filter(s=>s==='soon').length;
    let exposure:number|null=null,lifeUnavailable=0;
    for(const unit of planning.filter((r:any)=>r.kind==='component'&&r.state==='approved')){
      let mounted:string|null=null,life:any=null;
      try{mounted=componentAircraftId(unit,c.planning);if(mounted!==id)continue;life=resolvedComponentLife(unit,c.planning,c.records)}catch{lifeUnavailable++;continue}
      const percent=componentMaxConsumedPercent({data:unit.data,life});
      if(percent!==null)exposure=Math.max(exposure??0,percent);
    }
    if(lifeUnavailable)dataQuality.push(plane.data?.name+' — '+L(lang,'تعذر حساب عمر '+lifeUnavailable+' مكوّن؛ نسبة الاستهلاك قد تكون منقوصة','unable to calculate the life of '+lifeUnavailable+' component(s); the consumption percentage may be incomplete'));
    if(!sectors)dataQuality.push(plane.data?.name+' — '+L(lang,'لا استخدام مسجل في النافذة؛ معدل الأعطال غير محدد','no recorded usage in the window; the defect rate is undefined'));
    const ratePenalty=rate===null?0:clamp(round(rate*healthWeights.ratePerUnit),0,healthWeights.rateMax);
    const trendPenalty=rateSlope===null||rateSlope<=0?0:clamp(round(rateSlope*healthWeights.trendPerUnit),0,healthWeights.trendMax);
    const openPenalty=clamp(openDefects.length*healthWeights.openPerDefect,0,healthWeights.openMax);
    const taskPenalty=overdue?healthWeights.taskOverdue:soon?healthWeights.taskSoon:0;
    const componentPenalty=exposure===null?0:exposure>=90?healthWeights.componentCritical:exposure>=75?healthWeights.componentWarn:0;
    const score=clamp(100-ratePenalty-trendPenalty-openPenalty-taskPenalty-componentPenalty,0,100);
    const band=bandFor(score);
    const direction=rateSlope===null?'unknown':rateSlope>0.05?'deteriorating':rateSlope<-0.05?'improving':'stable';
    const otherPenalty=100-score-ratePenalty;
    let crossing:number|null=null;
    if(rate!==null&&rateSlope!==null&&rateSlope>0)for(let month=1;month<=60;month++){const projected=rate+rateSlope*month,projectedScore=100-otherPenalty-clamp(round(projected*healthWeights.ratePerUnit),0,healthWeights.rateMax);if(projectedScore<options.threshold){crossing=month;break}}
    const drivers=[
      {label:L(lang,'معدل الأعطال '+ (rate===null?'غير محدد':rate+' لكل 1000 FH'),'Defect rate '+(rate===null?'undefined':rate+' per 1000 FH')),points:ratePenalty},
      {label:L(lang,'اتجاه الأعطال '+(rateSlope===null?'غير كافٍ':rateSlope>0?'صاعد':'هابط'),'Defect trend '+(rateSlope===null?'insufficient':rateSlope>0?'rising':'falling')),points:trendPenalty},
      {label:L(lang,'أعطال مفتوحة: '+openDefects.length,'Open defects: '+openDefects.length),points:openPenalty},
      {label:L(lang,overdue?'مهام متأخرة: '+overdue:soon?'مهام قريبة الاستحقاق: '+soon:'لا مهام متأخرة',overdue?'Overdue tasks: '+overdue:soon?'Tasks due soon: '+soon:'No overdue tasks'),points:taskPenalty},
      {label:L(lang,exposure===null?'استهلاك المكونات غير محدد':'أعلى استهلاك مكوّن '+exposure+'%',exposure===null?'Component consumption undefined':'Highest component consumption '+exposure+'%'),points:componentPenalty}
    ].filter(d=>d.points>0).sort((a,b)=>b.points-a.points);
    return {aircraftId:id,registration:plane.data?.name||id,sectors,hours,cycles,defects:mine.length,removals:removed.length,rate,rateSlope,hoursSlope,utilisationPerMonth:round(hours/options.months),openDefects:openDefects.length,overdueTasks:overdue,soonTasks:soon,componentExposure:exposure,score,band:band.id,bandLabel:L(lang,band.label,band.id==='healthy'?'Stable':band.id==='watch'?'Monitoring':'Needs intervention'),bandClass:band.cls,direction,projectedMonthsToThreshold:crossing,drivers,series};
  });
  const medianRate=median(rows.filter(r=>r.rate!==null).map(r=>r.rate as number));
  const attention=rows.filter(r=>r.score<options.threshold).sort((a,b)=>a.score-b.score);
  const summary={aircraft:rows.length,healthy:rows.filter(r=>r.band==='healthy').length,watch:rows.filter(r=>r.band==='watch').length,attentionCount:rows.filter(r=>r.band==='attention').length,averageScore:rows.length?round(rows.reduce((n,r)=>n+r.score,0)/rows.length,1):null,medianDefectRate:medianRate,totalOpenDefects:rows.reduce((n,r)=>n+r.openDefects,0),belowThreshold:attention.length,attention:attention.map(r=>({aircraftId:r.aircraftId,registration:r.registration,score:r.score,projectedMonthsToThreshold:r.projectedMonthsToThreshold}))};
  if(!rows.reduce((n,r)=>n+r.defects,0))dataQuality.push(L(lang,'لا بلاغات أعطال مسجلة في النافذة؛ المؤشر لا يفرق بين الأداء الجيد ونقص التسجيل','No defect reports recorded in the window; the indicator cannot tell good performance from missing records'));
  return {asOf:today,window:{months:options.months,from:from.slice(0,7),to:today.slice(0,7)},threshold:options.threshold,bands:healthBands,summary,aircraft:rows.sort((a,b)=>a.score-b.score||b.defects-a.defects),dataQuality,definitions:{score:L(lang,`درجة 0–100 = 100 − عقوبة المعدل (حتى ${healthWeights.rateMax}، وحدة لكل ${1/healthWeights.ratePerUnit} عطل/1000 FH) − عقوبة الاتجاه (حتى ${healthWeights.trendMax}) − الأعطال المفتوحة (حتى ${healthWeights.openMax}) − المهام المتأخرة ${healthWeights.taskOverdue}/القريبة ${healthWeights.taskSoon} − استهلاك المكونات ${healthWeights.componentCritical} عند 90% و${healthWeights.componentWarn} عند 75%`,`Score 0–100 = 100 − rate penalty (up to ${healthWeights.rateMax}, one unit per ${1/healthWeights.ratePerUnit} defects/1000 FH) − trend penalty (up to ${healthWeights.trendMax}) − open defects (up to ${healthWeights.openMax}) − overdue tasks ${healthWeights.taskOverdue} / due-soon ${healthWeights.taskSoon} − component consumption ${healthWeights.componentCritical} at 90% and ${healthWeights.componentWarn} at 75%`),trend:L(lang,'ميل خطي بالمراجعة الصغرى على معدل الأعطال الشهري لكل 1000 FH؛ يحتاج ثلاث نقاط شهرية على الأقل ذات استخدام مسجل','Least-squares linear slope of the monthly defect rate per 1000 FH; needs at least three monthly points with recorded usage'),projection:L(lang,'الأشهر حتى عبور حد التنبيه تفترض استمرار ميل المعدل وحده مع ثبات بقية العوامل؛ ليست تنبؤًا إحصائيًا معتمدًا','Months until crossing the alert threshold assume the rate slope continues alone while other factors stay fixed; this is not an approved statistical forecast'),scope:L(lang,'مؤشر داخلي للمراقبة المبكرة؛ لا يستبدل برنامج الاعتمادية المعتمد ولا نسب الالتزام في تقرير الاعتمادية','Internal early-warning indicator; it does not replace the approved reliability programme or the compliance percentages in the reliability report')}};
}
