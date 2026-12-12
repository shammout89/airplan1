'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import UnitTasks from './UnitTasks';
import UnitForecastProfile from './UnitForecastProfile';
import {useEffect,useState,useMemo} from 'react';
import { Search, Download, Plus, Wrench, Plane, AlertTriangle, Clock } from 'lucide-react';
import {apiFetch} from '../client-fetch';
import OperationalForm,{OpField,WorkflowActions,EvidenceList} from './OperationalForm';
import {unitKinds} from '../../lib/power-units';
import {planningStateLabels} from '../../lib/planning';
import {COLORS} from '../../lib/design-tokens';
const options=(o:Record<string,string>)=>Object.entries(o).map(([value,label])=>({value,label}));
const eventNames=(lang:unknown):unknown=>({unit_classification:t(lang,"p3fe2e6cf","تصنيف وحدة"),unit_usage:t(lang,"p3558cac7","قراءة استخدام"),unit_correction:t(lang,"p1296ce09","تصحيح عدادات"),unit_service:t(lang,"pf08eff69","صيانة وحدة")});
const STANDARD_POSITIONS=(lang:unknown):unknown=>([t(lang,"pcc34ba6d","POS 1 — يسار"),t(lang,"p686bf7d3","POS 2 — يمين"),t(lang,"paf16997c","POS 3 — ذيل/APU"),'POS 4','POS 5','POS 6']);
function profileFields(prefix='',includeTime=true):OpField[]{const lang=currentLang();return [{key:prefix+'unitType',label:t(lang,"paa4ce6ee","نوع الوحدة"),type:'select',required:true,options:options(unitKinds)},{key:prefix+'counterMode',label:t(lang,"pe3de78ac","مصدر العدادات"),type:'select',required:true,options:options({airframe:t(lang,"p785d5288","يتبع استخدام الهيكل — للمحرك فقط"),independent:t(lang,"p366923aa","عداد مستقل")})},{key:prefix+'manufacturer',label:t(lang,"p969f8134","المصنّع"),required:true},{key:prefix+'model',label:t(lang,"pf061b0f8","الطراز الدقيق"),required:true},{key:prefix+'counterAsOf',label:t(lang,"p14f4f9de","وقت مرجع الرصيد UTC"),type:'datetime',required:true,show:includeTime},{key:prefix+'counterReference',label:t(lang,"pfad5580a","مرجع مصدر الرصيد"),required:true},{key:prefix+'overhaulLimitHours',label:t(lang,"p3010c4f4","فاصل العمرة بالساعات"),type:'number'},{key:prefix+'overhaulLimitCycles',label:t(lang,"p262e0eae","فاصل العمرة بالدورات"),type:'number',step:1},{key:prefix+'overhaulLimitMonths',label:t(lang,"p78eb0116","فاصل العمرة بالأشهر"),type:'number',step:1},{key:prefix+'overhaulHours',label:t(lang,"pae660f7b","TSN عند آخر عمرة / التصنيع"),type:'number'},{key:prefix+'overhaulCycles',label:t(lang,"peef9dc56","CSN عند آخر عمرة / التصنيع"),type:'number',step:1},{key:prefix+'overhaulDate',label:t(lang,"p1ab92662","تاريخ مرجع العمرة / التصنيع"),type:'date'},{key:prefix+'overhaulBaselineType',label:t(lang,"p6d0593fe","نوع المرجع"),type:'select',options:options({new:t(lang,"p18668549","تصنيع جديد — ليس عمرة"),overhaul:t(lang,"p95a26a5f","عمرة موثقة")})},{key:prefix+'overhaulReference',label:t(lang,"p4bb54d65","مرجع شهادة العمرة / التصنيع")}]}
export default function PowerUnits({permissions,onChanged}:{permissions:string[],onChanged:()=>Promise<void>}){const {lang}=useLanguage();
 const [data,setData]=useState<unknown>({units:[],candidates:[],events:[],movements:[],aircraft:[],evidence:[]}),[selected,setSelected]=useState(''),[modal,setModal]=useState<unknown>(null),[form,setForm]=useState<unknown>({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[query,setQuery]=useState(''),[typeFilter,setTypeFilter]=useState('all'),[aircraftFilter,setAircraftFilter]=useState('all');const can=permissions.includes('edit_planning'),unit=data.units.find((u:unknown)=>u.id===selected),units=data.units;
 async function load(){const r=await apiFetch('/api/units'),j:unknown=await r.json();if(!r.ok)throw Error(j.error);setData(j)}useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function request(url:string,body:unknown){const lang=currentLang();setBusy(true);setError('');try{const r=await apiFetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:unknown=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged();setMessage(t(lang,"p46cc1536","حُفظ الإجراء. تغير العدادات والصيانة يطبق بعد الاعتماد المستقل."));return j}catch(e:unknown){setError(e.message);return null}finally{setBusy(false)}}
 function open(kind:string,row?:unknown){setModal({kind,row});setError('');if(row){const d=structuredClone(row.data),b=d.overhaulBaseline;setForm({...d,...(b?{overhaulHours:b.hours,overhaulCycles:b.cycles,overhaulDate:b.date,overhaulBaselineType:b.type,overhaulReference:b.reference}:{}),code:row.code});return}if(kind==='component')setForm({name:'',partNumber:'',serialNumber:'',category:'ROTABLE',condition:'quarantine',unitType:'engine',counterMode:'airframe',totalHours:'',totalCycles:'',limitHours:'',limitCycles:'',expiryDate:'',counterAsOf:'',counterReference:'',counterConfirmed:false,reference:'',location:'',notes:''});else if(kind==='movement')setForm({componentId:unit.id,action:unit.data.installation?'remove':'install',aircraftId:'',position:'',afterCondition:'quarantine',location:'',reference:'',notes:'',removalReason:'unknown'});else setForm({componentId:unit?.id||'',at:new Date().toISOString(),reference:'',observedHours:unit?.life?.hours??'',observedCycles:unit?.life?.cycles??'',serviceType:'inspection',evidenceVersionIds:[],notes:'',profile:{unitType:'apu',counterMode:'independent'},counterConfirmed:false})}
 async function save(e:unknown){e.preventDefault();const source=modal.kind==='component'||modal.kind==='movement'?'/api/planning':'/api/units',body={action:'save',kind:modal.kind,id:modal.row?.id,etag:modal.row?.etag,data:form};if(await request(source,body))setModal(null)}
 let fields:OpField[]=[];if(modal?.kind==='component')fields=[{key:'name',label:t(lang,"p5c2ae54e","اسم الوحدة"),required:true},{key:'partNumber',label:t(lang,"p8bf51622","رقم القطعة PN"),required:true},{key:'serialNumber',label:t(lang,"pb6b2c1a8","الرقم التسلسلي SN"),required:true},...profileFields(),{key:'category',label:t(lang,"pc325616c","فئة المكوّن"),type:'select',required:true,options:options({ROTABLE:t(lang,"pe25256bc","قابل للإصلاح"),LLP:t(lang,"p12ee47b6","محدود العمر")})},{key:'condition',label:t(lang,"pd6370401","الحالة"),type:'select',required:true,options:options({quarantine:t(lang,"p90889076","حجر / يحتاج شهادة"),serviceable:t(lang,"p3ce7ff24","صالح حسب الشهادة"),scrapped:t(lang,"pd76f6b15","مستبعد")})},{key:'totalHours',label:t(lang,"p88be0f3d","إجمالي TSN — لا يُصفّر بالعمرة"),type:'number',required:true},{key:'totalCycles',label:t(lang,"p7fe5981e","إجمالي CSN / دورات APU"),type:'number',step:1,required:true},{key:'limitHours',label:t(lang,"pffc01429","حد العمر الكلي بالساعات"),type:'number'},{key:'limitCycles',label:t(lang,"pa33446b9","حد العمر الكلي بالدورات"),type:'number',step:1},{key:'expiryDate',label:t(lang,"p23f59859","انتهاء العمر بالتاريخ"),type:'date'},{key:'reference',label:t(lang,"pda1bd4aa","مرجع سجل العمر / الشهادة"),required:true},{key:'location',label:t(lang,"pae203974","الموقع")},{key:'counterConfirmed',label:t(lang,"pc392e75f","راجعت هوية الوحدة ورصيدها ومصدره"),type:'checkbox',required:true}];else if(modal?.kind==='movement')fields=[{key:'action',label:t(lang,"p15cf94ac","الحركة"),type:'select',required:true,options:options({install:t(lang,"p264cb44f","تركيب"),remove:t(lang,"pbd676d89","فك"),condition:t(lang,"pf38e6937","تغيير حالة بشهادة")})},{key:'aircraftId',label:t(lang,"pbd1c8c01","الطائرة"),type:'select',show:form.action==='install',required:form.action==='install',options:data.aircraft.map((p:unknown)=>({value:p.id,label:p.data.name}))},{key:'position',label:t(lang,"pd478a62b","موضع التركيب"),type:'select',show:form.action==='install',required:form.action==='install',options:STANDARD_POSITIONS(lang).map((p:unknown)=>({value:p,label:p}))},{key:'afterCondition',label:t(lang,"pf37df5a6","الحالة بعد الحركة"),type:'select',show:form.action!=='install',required:form.action!=='install',options:options({quarantine:t(lang,"pb40dd208","حجر"),serviceable:t(lang,"p3ce7ff24","صالح حسب الشهادة"),scrapped:t(lang,"pd76f6b15","مستبعد")})},{key:'removalReason',label:t(lang,"pec373db5","سبب الفك لتحليل الموثوقية"),type:'select',show:form.action==='remove',required:form.action==='remove',options:options({scheduled:t(lang,"pd4955673","مجدول"),unscheduled:t(lang,"p72892a78","غير مجدول"),fault_investigation:t(lang,"p1a7bd714","تحقيق عطل"),other:t(lang,"pe653785d","آخر"),unknown:t(lang,"p3c6aa52e","غير مصنف")})},{key:'location',label:t(lang,"pd42ebfaf","الموقع بعد الفك")},{key:'reference',label:t(lang,"pd2d2bff0","مرجع شهادة الحركة"),required:true}];else if(modal){fields=[{key:'componentId',label:t(lang,"p44501491","الوحدة"),type:'select',required:true,readOnly:modal.kind!=='unit_classification',options:(modal.kind==='unit_classification'?data.candidates:units).map((u:unknown)=>({value:u.id,label:u.code}))},{key:'at',label:t(lang,"p051f0dca","وقت السجل UTC"),type:'datetime',required:true},{key:'reference',label:t(lang,"p5ebb975f","مرجع السجل / القطاع / الشهادة"),required:true,readOnly:!!modal.row}];if(modal.kind==='unit_classification')fields.push(...profileFields('profile.',false),{key:'counterConfirmed',label:t(lang,"p1478a575","أكدت مطابقة الرصيد الحالي ومصدره دون تصفير العمر"),type:'checkbox',required:true});if(['unit_usage','unit_correction'].includes(modal.kind))fields.push({key:'observedHours',label:t(lang,"p11d61de6","قراءة TSN الفعلية"),type:'number',required:true},{key:'observedCycles',label:t(lang,"p7659d7ea","قراءة CSN / دورات APU الفعلية"),type:'number',step:1,required:true});if(modal.kind==='unit_correction')fields.push({key:'reason',label:t(lang,"pf247e046","سبب التصحيح وأثره"),type:'textarea',required:true});if(modal.kind==='unit_service')fields.push({key:'serviceType',label:t(lang,"pb6ac3419","نوع الصيانة"),type:'select',required:true,options:options({inspection:t(lang,"p3813ee16","فحص"),repair:t(lang,"p9070c794","إصلاح"),overhaul:t(lang,"p447a4ed1","عمرة — الوحدة مفكوكة وفي الحجر")})},{key:'performedBy',label:t(lang,"p2d7f7517","جهة / منفذ الصيانة"),required:true},{key:'workOrder',label:t(lang,"pf0491a90","أمر العمل / شهادة الصيانة"),required:true});fields.push({key:'evidenceVersionIds',label:t(lang,"p8b7c81d9","إصدارات أدلة منشورة — تلزم قبل الإرسال"),type:'multi',options:data.evidence.map((v:unknown)=>({value:v.id,label:v.file_name+' / '+v.revision}))})}fields.push({key:'notes',label:t(lang,"p48065634","ملاحظات"),type:'textarea'});

 // Summary statistics
 const summary=useMemo(()=>{
  const total=units.length,engines=units.filter((u:unknown)=>u.data.unitType==='engine').length,apu=units.filter((u:unknown)=>u.data.unitType==='apu').length;
  const expired=units.filter((u:unknown)=>u.life?.status==='expired').length;
  const overhaulSoon=units.filter((u:unknown)=>{if(!u.life?.overhaulLeftHours)return false;const lim=u.data.overhaulLimitHours;return lim&&u.life.overhaulLeftHours/lim<=0.2}).length;
  return {total,engines,apu,expired,overhaulSoon};
 },[units]);

 // Filtered units
 const filteredUnits=useMemo(()=>{
  return units.filter((u:unknown)=>{
   if(typeFilter!=='all'&&u.data.unitType!==typeFilter)return false;
   if(aircraftFilter!=='all'&&(u.aircraftId||'')!==aircraftFilter)return false;
   if(query.trim()){const q=query.toLowerCase().trim();const hay=[u.data.name||'',u.data.partNumber||'',u.data.serialNumber||'',u.data.manufacturer||'',u.data.model||'',u.aircraft||''].join(' ').toLowerCase();if(!hay.includes(q))return false}
   return true;
  });
 },[units,query,typeFilter,aircraftFilter]);

 // Overhaul progress bar color
 const overhaulColor=(u:unknown)=>{
  if(!u.life?.overhaulLeftHours&&!u.life?.overhaulLeftCycles&&!u.life?.overhaulLeftDays)return COLORS.neutral;
  if(u.life.status==='expired')return COLORS.danger;
  const lim=u.data.overhaulLimitHours||u.data.overhaulLimitCycles;
  if(!lim)return COLORS.neutral;
  const left=u.life.overhaulLeftHours||u.life.overhaulLeftCycles;
  const pct=left/lim*100;
  if(pct<=10)return COLORS.danger;
  if(pct<=20)return COLORS.warning;
  return COLORS.success;
 };

 // Overhaul progress percentage
 const overhaulPct=(u:unknown)=>{
  if(!u.life?.sinceOverhaulHours||!u.data.overhaulLimitHours)return null;
  return Math.min(100,Math.round(u.life.sinceOverhaulHours/u.data.overhaulLimitHours*100));
 };

 return <div className="modulegrid">{unit&&<UnitTasks key={unit.id} unit={unit} permissions={permissions} onChanged={onChanged}/>}{unit&&<UnitForecastProfile unit={unit} canEdit={can} onChanged={load}/>}<div className="programhero"><div><div className="eyebrow">ENGINES / APU</div><h2>{t(lang,"p7392af2a","عمر الوحدة وسجلها مستقلان وواضحان.")}</h2><p>{t(lang,"pfddee9da","APU بعداد مستقل. العمرة تغير مرجع ما بعد العمرة وتحافظ على TSN وCSN. الفك والتركيب لا يصفران العمر.")}</p></div></div>
 {/* Summary stats */}
 {summary.total>0&&<div className="stats pu-summary">
  <div className="stat"><div>{t(lang,"p65f3b898","إجمالي الوحدات")}<span className="statdot blue"/></div><strong>{String(summary.total).padStart(2,'0')}</strong><small>{summary.engines}  {t(lang,"paae3e208","محرك · {a} APU",{a:summary.apu})}</small></div>
  <div className="stat"><div>{t(lang,"pda8e7b1a","مستحق عمرة")}<span className="statdot red"/></div><strong>{String(summary.expired).padStart(2,'0')}</strong><small>{t(lang,"pda3a83d4","بلغ حدًا مسجلًا")}</small></div>
  <div className="stat"><div>{t(lang,"p6002a778","قريب من العمرة")}<span className="statdot amber"/></div><strong>{String(summary.overhaulSoon).padStart(2,'0')}</strong><small>{t(lang,"p7b7e2663","أقل من 20% متبقي")}</small></div>
  <div className="stat"><div>{t(lang,"p0a281cda","ضمن الحدود")}<span className="statdot"/></div><strong>{String(summary.total-summary.expired-summary.overhaulSoon).padStart(2,'0')}</strong><small>{t(lang,"p5e3efa9d","أكثر من 20% متبقي")}</small></div>
 </div>}
 <div className="opactions">{can&&<><button type="button" className="primary" onClick={()=>open('component')}><Plus size={16}/> {t(lang,"p273be5d4","تسجيل محرك / APU")}</button><button type="button" className="secondary" disabled={!data.candidates.length} onClick={()=>open('unit_classification')}>{t(lang,"p00a63042","تصنيف مكوّن موجود")}</button></>}<a className="secondary" href="/api/units?format=csv"><Download size={14}/> {t(lang,"p3120153b","تصدير الوحدات")}</a></div>
 {message&&<div className="notice" role="status">{message}</div>}{error&&!modal&&<div className="error" role="alert">{error}</div>}
 {/* Search + filter toolbar */}
 {summary.total>0&&<div className="toolbar"><Search size={16}/><input placeholder={t(lang,"p02d7a295","بحث بالاسم أو PN أو SN أو المصنّع…")} value={query} onChange={e=>setQuery(e.target.value)}/><select value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="all">{t(lang,"pd7dbbe51","كل الأنواع")}</option><option value="engine">{t(lang,"p3a6a4141","محركات")}</option><option value="apu">APU</option></select><select value={aircraftFilter} onChange={e=>setAircraftFilter(e.target.value)}><option value="all">{t(lang,"p57db368c","كل الطائرات")}</option>{data.aircraft.map((p:unknown)=><option key={p.id} value={p.id}>{p.data.name}</option>)}</select><span>{filteredUnits.length}  {t(lang,"p84d28ac9","من {a}",{a:units.length})}</span></div>}
 <div className="airgrid">{filteredUnits.map((u:unknown)=>{
  const oc=overhaulColor(u),op=overhaulPct(u);
  return <section className="panel aircard pu-card" key={u.id}>
  <div className="sectionhead"><span className="badge">{t(lang,planningStateLabels[u.state])}</span>{u.life?.status==='expired'&&<span className="badge overdue"><AlertTriangle size={11}/> {t(lang,"pda8e7b1a","مستحق عمرة")}</span>}</div>
  <h2>{u.data.name}</h2>
  <p>{unitKinds[u.data.unitType]} · {u.data.model} · SN {u.data.serialNumber}</p>
  <small>{u.data.counterMode==='independent'?t(lang,"p366923aa","عداد مستقل"):t(lang,"p9ef829e5","يتبع الهيكل أثناء التركيب")} · {u.aircraft||t(lang,"p3158b8a9","غير مركب")}</small>
  {u.error?<p className="error">{u.error}</p>:<>
  <div className="airnumbers"><div><strong>{u.life.hours}</strong><small>TSN</small></div><div><strong>{u.life.cycles}</strong><small>{t(lang,"p648c6651","CSN / دورات APU")}</small></div></div>
  {/* Overhaul progress bar */}
  {op!==null&&<div className="pu-overhaul-bar"><div className="pu-overhaul-label"><span>{t(lang,"pf1f11853","العمرة: {a}% مستهلك",{a:op})}</span><span style={{color:oc}}>{u.life.overhaulLeftHours??'—'}  {t(lang,"p408e4618","FH متبقي")}</span></div><div className="pu-overhaul-track"><div className="pu-overhaul-fill" style={{width:op+'%',background:oc}}/></div></div>}
  <p>{t(lang,"p589912a4","بعد مرجع العمرة: {a} ساعة / {b} دورة",{a:u.life.sinceOverhaulHours??t(lang,"pb2c702e7","غير محدد"),b:u.life.sinceOverhaulCycles??t(lang,"pb2c702e7","غير محدد")})}</p>
  <p>{t(lang,"p9b445f06","متبقي: {a} FH / {b} FC · {c}",{a:u.life.overhaulLeftHours??t(lang,"p714e4183","لا حد ساعات"),b:u.life.overhaulLeftCycles??t(lang,"pc9d04711","لا حد دورات"),c:u.life.overhaulDueDate||t(lang,"pe28d4a68","لا حد تقويمي")})}</p>
  <span className={'badge '+(u.life.status==='expired'?'overdue':u.life.limitsKnown?'ok':'unknown')}>{u.life.status==='expired'?t(lang,"pda3a83d4","بلغ حدًا مسجلًا"):u.life.limitsKnown?t(lang,"pf539559f","ضمن الحدود المسجلة"):t(lang,"p21d5e9f6","حدود الصيانة غير مسجلة")}</span>
  </>}
  <button type="button" className="secondary full" onClick={()=>setSelected(u.id)}>{t(lang,"pdfb0b0ed","سجل الوحدة وإجراءاتها")}</button>
  {/* Quick actions on card */}
  {can&&u.state==='approved'&&<div className="pu-quick-actions">
   {u.data.counterMode==='independent'&&<button type="button" className="link" onClick={()=>{setSelected(u.id);open('unit_usage')}}><Clock size={12}/> {t(lang,"pc2393282","قراءة")}</button>}
   <button type="button" className="link" onClick={()=>{setSelected(u.id);open('unit_service')}}><Wrench size={12}/> {t(lang,"pcf947ed2","صيانة")}</button>
   <button type="button" className="link" onClick={()=>{setSelected(u.id);open('movement')}}><Plane size={12}/> {u.data.installation?t(lang,"pbd676d89","فك"):t(lang,"p264cb44f","تركيب")}</button>
   <button type="button" className="link" onClick={()=>{setSelected(u.id);open('unit_correction')}}>{t(lang,"p9031e12b","تصحيح")}</button>
  </div>}
  <WorkflowActions row={u} permissions={permissions} busy={busy} onEdit={()=>open('component',u)} onAction={action=>request('/api/planning',{action,id:u.id,etag:u.etag})}/>
 </section>})}</div>
 {!units.length&&<div className="empty">{t(lang,"p423870dd","سجّل الوحدة أو صنف مكوّنًا معتمدًا موجودًا.")}</div>}
 {units.length>0&&!filteredUnits.length&&<div className="empty">{t(lang,"p5dcf000c","لا نتائج مطابقة للبحث.")}</div>}
 {unit&&<section className="panel modulepanel"><h2>{unit.data.name}  {t(lang,"p56fb122b","— السجل والإجراءات")}</h2>
 {can&&unit.state==='approved'&&<div className="opactions">{unit.data.counterMode==='independent'&&<button type="button" className="primary" onClick={()=>open('unit_usage')}>{t(lang,"pa5ecb3d8","تسجيل قراءة استخدام")}</button>}<button type="button" className="secondary" onClick={()=>open('unit_correction')}>{t(lang,"p648999b7","طلب تصحيح عدادات")}</button><button type="button" className="secondary" onClick={()=>open('unit_service')}>{t(lang,"p9018d734","تسجيل صيانة / عمرة")}</button><button type="button" className="secondary" onClick={()=>open('movement')}>{unit.data.installation?t(lang,"pa12a0d5f","طلب فك"):t(lang,"p36b38a7c","طلب تركيب / تغيير حالة")}</button></div>}
 {/* Timeline view */}
 {(()=>{
  const events=data.events.filter((r:unknown)=>r.data.componentId===unit.id);
  const moves=data.movements.filter((r:unknown)=>r.data.componentId===unit.id);
  const all=[...events.map((e:unknown)=>({...e,_type:'event',_time:e.data.at,_label:eventNames(lang)[e.kind]||e.kind})),...moves.map((m:unknown)=>({...m,_type:'move',_time:m.data.date,_label:m.data.action==='install'?t(lang,"p264cb44f","تركيب"):m.data.action==='remove'?t(lang,"pbd676d89","فك"):t(lang,"pc6a5a59c","تغيير حالة")}))].sort((a:unknown,b:unknown)=>(b._time||'').localeCompare(a._time||''));
  if(!all.length)return null;
  return <div className="pu-timeline"><h3>{t(lang,"pd629e2d8","الخط الزمني للأحداث")}</h3><div className="pu-timeline-list">{all.map((r:unknown)=><div className="pu-timeline-item"key={r.id}><div className={'pu-timeline-dot '+r._type}/><div className="pu-timeline-content"><strong>{r._label} · {r.data.reference}</strong><small>{r._time?.slice(0,16).replace('T',' ')} · {t(lang,planningStateLabels[r.state])}</small>{r.data.counters&&<small>{t(lang,"p689f6381","رصيد المرجع: {a} TSN / {b} CSN{c}",{a:r.data.counters.hours,b:r.data.counters.cycles,c:r.data.observedHours!=null?' ← '+r.data.observedHours+' / '+r.data.observedCycles:''})}</small>}{r.data.position&&<small>{t(lang,"p143bd655","الموضع: {a}",{a:r.data.position})}</small>}{r.data.afterCondition&&<small>{t(lang,"peb2e2192","الحالة بعد: {a}",{a:r.data.afterCondition})}</small>}<EvidenceList rows={r.data.evidenceSnapshot}/><WorkflowActions row={r} permissions={permissions} busy={busy} onEdit={()=>open(r._type==='move'?'movement':r.kind,r)} onAction={action=>request(r._type==='move'?'/api/planning':'/api/units',{action,id:r.id,etag:r.etag})}/></div></div>)}</div></div>;
 })()}
 </section>}
 {modal&&<OperationalForm title={modal.kind==='component'?t(lang,"p8364d230","بطاقة محرك / APU"):modal.kind==='movement'?t(lang,"p8a1099ca","حركة وحدة"):eventNames(lang)[modal.kind]} fields={fields} form={form} setForm={d=>{if(d.unitType==='apu')d.counterMode='independent';if(d.profile?.unitType==='apu')d.profile.counterMode='independent';setForm(d)}} onSave={save} onClose={()=>setModal(null)} busy={busy} error={error}/>}</div>;
}
