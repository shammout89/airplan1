import {healthTrends,healthFlightWindow} from './health-trends';
import {componentAircraftId,resolvedComponentLife} from './component-tree';
import {componentMaxConsumedPercent} from './component-status';
import type {Lang} from './i18n';

const L=(lang:Lang|undefined,ar:string,en:string)=>lang==='en'?en:ar;

/** Explainable predictive maintenance analytics: extends the predictive health
 *  score with component-replacement horizons and projected defect counts, using
 *  only recorded usage and recorded component life. No opaque model. */
export function predictiveMaintenance(c:any,rawOptions:any={},today:string=new Date().toISOString().slice(0,10),lang:Lang='ar'){
  const result:any=healthTrends(c,rawOptions,today,lang);
  const planning:any[]=c.planning||[];
  const components=planning.filter((r:any)=>r.kind==='component'&&r.state==='approved');

  const enrichedAircraft=result.aircraft.map((row:any)=>{
    const id=row.aircraftId;
    const installed=components.filter((u:any)=>{
      try{return componentAircraftId(u,components)===id;}catch{return false;}
    });
    const atRisk:any[]=[];
    for(const u of installed){
      let exposure:number|null=null,life:any=null;
      try{life=resolvedComponentLife(u,components,c.records||[]);exposure=componentMaxConsumedPercent({data:u.data,life});}catch{exposure=null;}
      if(exposure===null||exposure<75)continue;
      const remainingHours=life&&typeof life.leftHours==='number'?life.leftHours:null;
      const remainingCycles=life&&typeof life.leftCycles==='number'?life.leftCycles:null;
      const remainingDays=life&&typeof life.leftDays==='number'?life.leftDays:null;
      const hpm=row.utilisationPerMonth||0;
      const cpm=row.cycles?Math.round((row.cycles/result.window.months)*10)/10:0;
      const estimates:number[]=[];
      if(remainingHours!==null&&hpm>0)estimates.push(remainingHours/hpm);
      if(remainingCycles!==null&&cpm>0)estimates.push(remainingCycles/cpm);
      if(remainingDays!==null)estimates.push(remainingDays/30.44);
      const predictedMonths=estimates.length?Math.round(Math.min(...estimates)*10)/10:null;
      atRisk.push({componentId:u.id,name:u.data?.name||u.id,exposure,remainingHours,remainingCycles,remainingDays,predictedMonthsToLimit:predictedMonths});
    }
    atRisk.sort((a:any,b:any)=>(b.exposure||0)-(a.exposure||0));

    let predictedDefectsNextMonth:number|null=null;
    if(row.rate!==null&&row.utilisationPerMonth>0){
      const projectedRate=row.rateSlope===null?row.rate:row.rate+row.rateSlope;
      predictedDefectsNextMonth=Math.max(0,Math.round((projectedRate*row.utilisationPerMonth/1000)*100)/100);
    }

    return {
      aircraftId:id,
      registration:row.registration,
      score:row.score,
      bandLabel:row.bandLabel,
      bandClass:row.bandClass,
      hours:row.hours,
      defects:row.defects,
      rate:row.rate,
      predictedDefectsNextMonth,
      componentsAtRisk:atRisk,
    };
  });

  const totalComponentsAtRisk=enrichedAircraft.reduce((n:number,r:any)=>n+r.componentsAtRisk.length,0);
  const totalPredictedDefects=Math.round(enrichedAircraft.reduce((n:number,r:any)=>n+(r.predictedDefectsNextMonth||0),0)*100)/100;

  const dataQuality=[...result.dataQuality];
  if(totalComponentsAtRisk===0&&components.length)dataQuality.push(L(lang,'لا مكونات مركبة تقترب من الحد في النافذة — إما استهلاك منخفض أو بيانات عمر غير كافية','No installed components approach the limit in the window — either low consumption or insufficient life data'));

  return {
    asOf:result.asOf,
    window:result.window,
    threshold:result.threshold,
    bands:result.bands,
    summary:{...result.summary,totalComponentsAtRisk,totalPredictedDefects},
    aircraft:enrichedAircraft,
    dataQuality,
    definitions:{...result.definitions,
      predictiveMaintenance:L(lang,'تحليل استباقي: عدد الأعطال المتوقع للشهر القادم = (معدل الأعطال ± ميله) × استخدام الشهر ÷ 1000؛ آفاق المكونات = المتبقي ÷ معدل استخدام الطائرة (FH/FC/أيام)؛ كل قيمة مشتقة من بيانات مسجلة فقط','Predictive analytics: expected defects next month = (defect rate ± slope) × monthly utilisation ÷ 1000; component horizons = remaining life ÷ aircraft utilisation rate (FH/FC/days); every value comes only from recorded data'),
      componentsAtRisk:L(lang,'المكونات المركبة التي استهلاكها ≥75%، مع ترتيب حسب الاستهلاك','Installed components with consumption ≥75%, sorted by consumption'),
    },
  };
}
