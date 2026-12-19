import {healthTrends,normalizeHealthOptions,healthFlightWindow} from './health-trends';
import {componentAircraftId,resolvedComponentLife} from './component-tree';
import {componentMaxConsumedPercent} from './component-status';

/** Explainable predictive maintenance analytics: extends the predictive health
 *  score with component-replacement horizons, projected defect counts and
 *  maintenance workload, using only recorded usage and recorded component life.
 *  No opaque model is involved; every number carries its driver in `drivers`. */
export function normalizePredictiveMaintenanceOptions(raw:any){
  const base=normalizeHealthOptions(raw);
  return base;
}

export function predictiveMaintenanceFlightWindow(rawOptions:any={},today?:string){
  return healthFlightWindow(rawOptions,today);
}

function monthsBetweenDays(days:number|null){
  if(days===null||!Number.isFinite(days)||days<0)return null;
  return Math.round((days/30.44)*10)/10;
}

export function predictiveMaintenance(c:any,rawOptions:any={},today=new (globalThis as any).Date().toISOString().slice(0,10)){
  // today default handled by caller; keep signature compatible with healthTrends
  const result:any=healthTrends(c,rawOptions,today);
  const planning:any[]=c.planning||[];
  const components=planning.filter((r:any)=>r.kind==='component'&&r.state==='approved');
  const tasks:any[]=(c.records||[]).filter((r:any)=>r.kind==='task');
  const hoursPerMonth=(row:any)=>row.utilisationPerMonth||0;
  const cyclesPerMonth=(row:any)=>row.cycles?Math.round((row.cycles/result.window.months)*10)/10:0;

  const enrichedAircraft=result.aircraft.map((row:any)=>{
    const id=row.aircraftId;
    const installed=components.filter((u:any)=>{
      try{return componentAircraftId(u,components)===id;}catch{return false;}
    });
    const atRisk:any[]=[];
    let minMonths:number|null=null;
    for(const u of installed){
      let exposure:number|null=null,life:any=null;
      try{life=resolvedComponentLife(u,components,c.records||[]);exposure=componentMaxConsumedPercent({data:u.data,life});}catch{exposure=null;}
      if(exposure===null)continue;
      // estimate remaining months from remaining life vs. this aircraft's usage rate
      let remainingHours:number|null=null,remainingCycles:number|null=null,remainingDays:number|null=null;
      if(life){
        if(typeof life.leftHours==='number')remainingHours=life.leftHours;
        if(typeof life.leftCycles==='number')remainingCycles=life.leftCycles;
        if(typeof life.leftDays==='number')remainingDays=life.leftDays;
      }
      const hpm=hoursPerMonth(row),cpm=cyclesPerMonth(row);
      const monthEstimates:number[]=[];
      if(remainingHours!==null&&hpm>0)monthEstimates.push(remainingHours/hpm);
      if(remainingCycles!==null&&cpm>0)monthEstimates.push(remainingCycles/cpm);
      if(remainingDays!==null)monthEstimates.push(remainingDays/30.44);
      const predictedMonths=monthEstimates.length?Math.round(Math.min(...monthEstimates)*10)/10:null;
      if(exposure>=75|| (remainingDays!==null&&remainingDays<=90)){
        atRisk.push({componentId:u.id,name:u.data?.name||u.id,exposure,remainingHours,remainingCycles,remainingDays,predictedMonthsToLimit:predictedMonths});
      }
      if(predictedMonths!==null&&(minMonths===null||predictedMonths<minMonths))minMonths=predictedMonths;
    }
    atRisk.sort((a:any,b:any)=>(b.exposure||0)-(a.exposure||0));

    // projected defect count next month: use projected rate (rate + slope) times utilisation
    let predictedDefectsNextMonth:number|null=null;
    if(row.rate!==null&&row.utilisationPerMonth>0){
      const projectedRate=row.rateSlope===null?row.rate:row.rate+row.rateSlope;
      predictedDefectsNextMonth=Math.round((projectedRate*row.utilisationPerMonth/1000)*100)/100;
      if(predictedDefectsNextMonth<0)predictedDefectsNextMonth=0;
    }

    const openTasks=tasks.filter((t:any)=>t.data?.aircraftId===id&&!['closed','withdrawn'].includes(t.data?.status));
    const maintenanceTaskCount=openTasks.length;

    return {...row,
      componentsAtRisk:atRisk,
      predictedDefectsNextMonth,
      maintenanceTaskCount,
      nearestComponentLimitMonths:minMonths,
    };
  });

  const totalComponentsAtRisk=enrichedAircraft.reduce((n:number,r:any)=>n+r.componentsAtRisk.length,0);
  const totalPredictedDefects=Math.round(enrichedAircraft.reduce((n:number,r:any)=>n+(r.predictedDefectsNextMonth||0),0)*100)/100;

  const dataQuality=[...result.dataQuality];
  if(!totalComponentsAtRisk&&components.length)dataQuality.push('لا مكونات مركبة تقترب من الحد في النافذة — إما استهلاك منخفض أو بيانات عمر غير كافية');
  if(totalPredictedDefects===0&&result.aircraft.reduce((n:number,r:any)=>n+r.defects,0)>0)dataQuality.push('التنبؤ بعدد الأعطال للشهر القادم صفر — قد يشير إلى تحسن أو إلى نقص بيانات استخدام');

  return {
    asOf:result.asOf,
    window:result.window,
    threshold:result.threshold,
    bands:result.bands,
    summary:{...result.summary,totalComponentsAtRisk,totalPredictedDefects},
    aircraft:enrichedAircraft,
    dataQuality,
    definitions:{...result.definitions,
      predictiveMaintenance:'تحليل استباقي: عدد الأعطال المتوقع للشهر القادم = (معدل الأعطال ± ميله) × استخدام الشهر ÷ 1000؛ آفاق المكونات = المتبقي ÷ معدل استخدام الطائرة (FH/FC/أيام)؛ كل قيمة مشتقة من بيانات مسجلة فقط',
      componentsAtRisk:'المكونات المركبة التي استهلاكها ≥75% أو بقاؤها ≤90 يومًا، مع ترتيب حسب الاستهلاك',
    },
  };
}
