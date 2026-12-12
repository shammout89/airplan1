'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
const utc=(v:string)=>!v?'':v.endsWith('Z')?v:new Date(v+':00.000Z').toISOString();
export default function TaskScheduleEditor({taskIds,tasks,plan,start,end,manHours,onChange}:unknown){
 const {lang}=useLanguage();
 const rows=taskIds.map((id:string)=>plan?.find((s:unknown)=>s.taskId===id)||{taskId:id,start:utc(start),end:utc(end),manHours:Number(manHours||0)/Math.max(1,taskIds.length),dependencies:[],resourceIds:[]});
 const update=(id:string,key:string,value:unknown)=>onChange(rows.map((r:unknown)=>r.taskId===id?{...r,[key]:value}:r));
 return <section><h3>{t(lang,'tse.title','جدول تنفيذ كل مهمة — UTC')}</h3><p className="hint">{t(lang,'tse.hint','حدد الإنجاز قبل حد المهمة. المهام السابقة يجب أن تنتهي قبل بداية المهمة التابعة. مجموع جهد المهام يحدد جهد الحزمة.')}</p>{rows.map((r:unknown)=><div className="panel" key={r.taskId}><strong>{tasks.find((t:unknown)=>t.id===r.taskId)?.data.name}</strong><div className="formgrid"><label>{t(lang,'tse.start','بداية المهمة')}<input type="datetime-local" required value={r.start?.slice(0,16)||''} onChange={e=>update(r.taskId,'start',utc(e.target.value))}/></label><label>{t(lang,'tse.end','نهاية المهمة')}<input type="datetime-local" required value={r.end?.slice(0,16)||''} onChange={e=>update(r.taskId,'end',utc(e.target.value))}/></label><label>{t(lang,'tse.manHours','ساعات العمل البشرية')}<input type="number" min="0" step="0.000001" value={r.manHours} onChange={e=>update(r.taskId,'manHours',Number(e.target.value))}/></label><label>{t(lang,'tse.deps','مهام يجب إنجازها أولًا')}<select multiple value={r.dependencies} onChange={e=>update(r.taskId,'dependencies',Array.from(e.target.selectedOptions,x=>x.value))}>{taskIds.filter((id:string)=>id!==r.taskId).map((id:string)=><option key={id} value={id}>{tasks.find((t:unknown)=>t.id===id)?.data.name}</option>)}</select></label></div></div>)}</section>;
}
