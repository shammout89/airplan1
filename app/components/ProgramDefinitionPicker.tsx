'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t as tr} from '../../lib/i18n';
export default function ProgramDefinitionPicker({programId,aircraftId,value,onChange,targetType='aircraft'}:unknown){
 const {lang}=useLanguage();
 const [q,setQ]=useState(''),[offset,setOffset]=useState(0),[page,setPage]=useState<unknown>({tasks:[],total:0}),[error,setError]=useState('');
 useEffect(()=>{setQ('');setOffset(0)},[programId]);
 useEffect(()=>{let live=true;const t=setTimeout(()=>{apiFetch('/api/program-tasks?programId='+encodeURIComponent(programId)+'&targetType='+encodeURIComponent(targetType)+'&q='+encodeURIComponent(q)+'&offset='+offset).then(async r=>{const j:unknown=await r.json();if(!r.ok)throw Error(j.error);if(live){setPage(j);setError('')}}).catch(e=>{if(live)setError(e.message)})},150);return()=>{live=false;clearTimeout(t)}},[programId,q,offset,targetType]);
 return <div><label>{tr(lang,'pdp.search',tr(lang,"paeb93a5d","بحث تعريف المهمة"))}<input value={q} onChange={e=>{setQ(e.target.value);setOffset(0)}} placeholder={tr(lang,'pdp.placeholder',tr(lang,"p183c1f9b","رمز أو وصف أو مرجع"))}/></label>{error&&<p className="error">{error}</p>}<label>{tr(lang,"p4be216c6","تعريف المهمة")}<select required value={value||''} onChange={e=>onChange(page.tasks.find((t:unknown)=>t.code===e.target.value))}><option value="">{tr(lang,'pdp.choose',tr(lang,"p3bae3701","اختر تعريفًا من النتائج…"))}</option>{value&&!page.tasks.some((t:unknown)=>t.code===value)&&<option value={value}>{value} — {tr(lang,'pdp.current',tr(lang,"p4f375a81","الاختيار الحالي"))}</option>}{page.tasks.filter((t:unknown)=>targetType!=='aircraft'||t.allAircraft||t.aircraftIds.includes(aircraftId)).map((t:unknown)=><option key={t.code} value={t.code}>{t.code} — {t.title}</option>)}</select></label><div className="actions"><button type="button" className="secondary" disabled={!offset} onClick={()=>setOffset(Math.max(0,offset-50))}>{tr(lang,'pdp.prev',tr(lang,"pf533ebab","السابق"))}</button><small>{Math.min(offset+1,page.total)}–{Math.min(offset+50,page.total)} / {page.total}</small><button type="button" className="secondary" disabled={offset+50>=page.total} onClick={()=>setOffset(offset+50)}>{tr(lang,'pdp.next',tr(lang,"p2fa61978","التالي"))}</button></div></div>;
}
