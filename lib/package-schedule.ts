import {counter} from './recurrence';
import {validDate} from './program';

export type TaskSlot={taskId:string,start:string,end:string,manHours:number,dependencies:string[],resourceIds:string[]};
const instant=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;

export function packageSchedule(raw:Record<string,unknown>,tasks:Record<string,unknown>[],allocations:Record<string,unknown>[],resources:Record<string,unknown>[]){
 const ids=new Set<string>(tasks.map(t=>String(t.id)));
 const source=raw.taskPlan??tasks.map(t=>({taskId:String(t.id),start:raw.start,end:raw.end,manHours:Number(raw.plannedManHours)/tasks.length,dependencies:[],resourceIds:[]}));
 if(!Array.isArray(source)||source.length!==tasks.length||new Set(source.map(s=>s.taskId)).size!==tasks.length)throw Error('يلزم موعد تنفيذ واحد لكل مهمة في الحزمة');
 const rows:TaskSlot[]=source.map((s:Record<string,unknown>)=>{
  if(!ids.has(String(s.taskId))||!instant(s.start)||!instant(s.end)||String(s.start)>=String(s.end)||String(s.start)<String(raw.start)||String(s.end)>String(raw.end))throw Error('نافذة المهمة يجب أن تقع داخل نافذة الحزمة');
  const dependencies=(s.dependencies||[]) as unknown[],resourceIds=(s.resourceIds||[]) as unknown[];
  if(!Array.isArray(dependencies)||new Set(dependencies).size!==dependencies.length||dependencies.some(id=>id===s.taskId||!ids.has(String(id))))throw Error('مراجع تسلسل المهام غير صالحة');
  if(!Array.isArray(resourceIds)||new Set(resourceIds).size!==resourceIds.length||resourceIds.some(id=>!allocations.some(a=>a.resourceId===id)))throw Error('مورد المهمة غير محجوز للحزمة');
  return {taskId:String(s.taskId),start:String(s.start),end:String(s.end),manHours:counter(s.manHours,'جهد المهمة'),dependencies:dependencies as string[],resourceIds:resourceIds as string[]};
 });
 const map=new Map(rows.map(r=>[r.taskId,r])),visiting=new Set<string>(),done=new Set<string>();
 const visit=(id:string)=>{if(visiting.has(id))throw Error('اعتماد دائري بين مهام الحزمة');if(done.has(id))return;visiting.add(id);const row=map.get(id)!;for(const d of row.dependencies){visit(d);if(String(map.get(d)!.end)>String(row.start))throw Error('تبدأ مهمة قبل نهاية المهمة السابقة لها')}visiting.delete(id);done.add(id)};
 for(const id of ids)visit(id);
 const total=rows.reduce((n,r)=>n+r.manHours,0);
 if(Math.abs(total-Number(raw.plannedManHours))>0.000001)throw Error('مجموع جهد المهام لا يطابق ساعات الحزمة');
 const manpower=allocations.reduce((n,a)=>n+(resources.find(r=>String(r.id)===String(a.resourceId))?.data && (resources.find(r=>String(r.id)===String(a.resourceId)) as Record<string,unknown>).data && ((resources.find(r=>String(r.id)===String(a.resourceId)) as Record<string,unknown>).data as Record<string,unknown>).type==='manpower'?Number(a.quantity):0),0);
 for(const at of rows.map(r=>r.start)){
  const active=rows.filter(r=>r.start<=at&&r.end>at),required=active.reduce((n,r)=>n+r.manHours/((Date.parse(r.end)-Date.parse(r.start))/3600000),0);
  if(required>manpower+0.000001)throw Error('تتجاوز المهام المتزامنة طاقة الأفراد في جدول الحزمة');
  for(const a of allocations)if((resources.find(r=>String(r.id)===String(a.resourceId)) as Record<string,unknown>)?.data && (((resources.find(r=>String(r.id)===String(a.resourceId)) as Record<string,unknown>).data) as Record<string,unknown>)?.type!=='manpower'&&active.filter(r=>(r.resourceIds as string[]).includes(String(a.resourceId))).length>Number(a.quantity))throw Error('مورد مشترك محجوز لمهام متزامنة فوق سعته');
 }
 const byDuration=new Map<string,number>();
 const depth=(id:string):number=>{if(byDuration.has(id))return byDuration.get(id)!;const r=map.get(id)!,n=(Date.parse(String(r.end))-Date.parse(String(r.start)))/3600000+Math.max(0,...r.dependencies.map(depth));byDuration.set(id,n);return n};
 for(const id of ids)depth(id);
 return {rows,totalManHours:Math.round(total*1e6)/1e6,criticalPathHours:Math.max(0,...byDuration.values()),explicit:raw.taskPlan!==undefined};
}

export function packageDueWarnings(tasks:Record<string,unknown>[],schedule:ReturnType<typeof packageSchedule>,forecasts:Record<string,unknown>[]){
 return tasks.flatMap(t=>{
  const slot=schedule.rows.find(r=>r.taskId===String(t.id))!,f=forecasts.find(r=>String(r.taskId)===String(t.id)),calendar=(t.data as Record<string,unknown>)?.date;
  if(calendar&&!validDate(String(calendar)))throw Error('تاريخ استحقاق غير صالح في الحزمة');
  const atEnd=slot.end.slice(0,10),calendarRisk=!!calendar&&calendar<atEnd;
  return calendarRisk||(f as Record<string,unknown>)?.overdue||((f as Record<string,unknown>)?.date && String((f as Record<string,unknown>).date)<atEnd)?[{taskId:String(t.id),message:'يحتاج الإنجاز المخطط مراجعة مقابل حد المهمة',date:calendarRisk?calendar:(f as Record<string,unknown>)?.date,plannedEnd:slot.end,authorizedDate:((f as Record<string,unknown>)?.authorized as Record<string,unknown>)?.date||null,variationReference:(f as Record<string,unknown>)?.variationReference||null}]:[];
 });
}
