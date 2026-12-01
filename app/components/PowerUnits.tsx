'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import UnitTasks from './UnitTasks';
import UnitForecastProfile from './UnitForecastProfile';
import {useEffect,useState,useMemo} from 'react';
import {Search,Download,Plus,X,Wrench,Plane,AlertTriangle,Check,Clock} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import OperationalForm,{OpField,WorkflowActions,EvidenceList} from './OperationalForm';
import {unitKinds} from '../../lib/power-units';
import {planningStateLabels} from '../../lib/planning';
import {COLORS} from '../../lib/design-tokens';
const options=(o:Record<string,string>)=>Object.entries(o).map(([value,label])=>({value,label}));
const eventNames:Record<string,string>={unit_classification:'تصنيف وحدة',unit_usage:'قراءة استخدام',unit_correction:'تصحيح عدادات',unit_service:'صيانة وحدة'};
const STANDARD_POSITIONS=['POS 1 — يسار','POS 2 — يمين','POS 3 — ذيل/APU','POS 4','POS 5','POS 6'];
function profileFields(prefix='',includeTime=true):OpField[]{return [{key:prefix+'unitType',label:'نوع الوحدة',type:'select',required:true,options:options(unitKinds)},{key:prefix+'counterMode',label:'مصدر العدادات',type:'select',required:true,options:options({airframe:'يتبع استخدام الهيكل — للمحرك فقط',independent:'عداد مستقل'})},{key:prefix+'manufacturer',label:'المصنّع',required:true},{key:prefix+'model',label:'الطراز الدقيق',required:true},{key:prefix+'counterAsOf',label:'وقت مرجع الرصيد UTC',type:'datetime',required:true,show:includeTime},{key:prefix+'counterReference',label:'مرجع مصدر الرصيد',required:true},{key:prefix+'overhaulLimitHours',label:'فاصل العمرة بالساعات',type:'number'},{key:prefix+'overhaulLimitCycles',label:'فاصل العمرة بالدورات',type:'number',step:1},{key:prefix+'overhaulLimitMonths',label:'فاصل العمرة بالأشهر',type:'number',step:1},{key:prefix+'overhaulHours',label:'TSN عند آخر عمرة / التصنيع',type:'number'},{key:prefix+'overhaulCycles',label:'CSN عند آخر عمرة / التصنيع',type:'number',step:1},{key:prefix+'overhaulDate',label:'تاريخ مرجع العمرة / التصنيع',type:'date'},{key:prefix+'overhaulBaselineType',label:'نوع المرجع',type:'select',options:options({new:'تصنيع جديد — ليس عمرة',overhaul:'عمرة موثقة'})},{key:prefix+'overhaulReference',label:'مرجع شهادة العمرة / التصنيع'}]}
export default function PowerUnits({permissions,onChanged}:{permissions:string[],onChanged:()=>Promise<void>}){
 const [data,setData]=useState<any>({units:[],candidates:[],events:[],movements:[],aircraft:[],evidence:[]}),[selected,setSelected]=useState(''),[modal,setModal]=useState<any>(null),[form,setForm]=useState<any>({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[query,setQuery]=useState(''),[typeFilter,setTypeFilter]=useState('all'),[aircraftFilter,setAircraftFilter]=useState('all');const can=permissions.includes('edit_planning'),unit=data.units.find((u:any)=>u.id===selected),units=data.units;
 async function load(){const r=await apiFetch('/api/units'),j:any=await r.json();if(!r.ok)throw Error(j.error);setData(j)}useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function request(url:string,body:any){setBusy(true);setError('');try{const r=await apiFetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged();setMessage('حُفظ الإجراء. تغير العدادات والصيانة يطبق بعد الاعتماد المستقل.');return j}catch(e:any){setError(e.message);return null}finally{setBusy(false)}}
 function open(kind:string,row?:any){setModal({kind,row});setError('');if(row){const d=structuredClone(row.data),b=d.overhaulBaseline;setForm({...d,...(b?{overhaulHours:b.hours,overhaulCycles:b.cycles,overhaulDate:b.date,overhaulBaselineType:b.type,overhaulReference:b.reference}:{}),code:row.code});return}if(kind==='component')setForm({name:'',partNumber:'',serialNumber:'',category:'ROTABLE',condition:'quarantine',unitType:'engine',counterMode:'airframe',totalHours:'',totalCycles:'',limitHours:'',limitCycles:'',expiryDate:'',counterAsOf:'',counterReference:'',counterConfirmed:false,reference:'',location:'',notes:''});else if(kind==='movement')setForm({componentId:unit.id,action:unit.data.installation?'remove':'install',aircraftId:'',position:'',afterCondition:'quarantine',location:'',reference:'',notes:'',removalReason:'unknown'});else setForm({componentId:unit?.id||'',at:new Date().toISOString(),reference:'',observedHours:unit?.life?.hours??'',observedCycles:unit?.life?.cycles??'',serviceType:'inspection',evidenceVersionIds:[],notes:'',profile:{unitType:'apu',counterMode:'independent'},counterConfirmed:false})}
 async function save(e:any){e.preventDefault();const source=modal.kind==='component'||modal.kind==='movement'?'/api/planning':'/api/units',body={action:'save',kind:modal.kind,id:modal.row?.id,etag:modal.row?.etag,data:form};if(await request(source,body))setModal(null)}
 let fields:OpField[]=[];if(modal?.kind==='component')fields=[{key:'name',label:'اسم الوحدة',required:true},{key:'partNumber',label:'رقم القطعة PN',required:true},{key:'serialNumber',label:'الرقم التسلسلي SN',required:true},...profileFields(),{key:'category',label:'فئة المكوّن',type:'select',required:true,options:options({ROTABLE:'قابل للإصلاح',LLP:'محدود العمر'})},{key:'condition',label:'الحالة',type:'select',required:true,options:options({quarantine:'حجر / يحتاج شهادة',serviceable:'صالح حسب الشهادة',scrapped:'مستبعد'})},{key:'totalHours',label:'إجمالي TSN — لا يُصفّر بالعمرة',type:'number',required:true},{key:'totalCycles',label:'إجمالي CSN / دورات APU',type:'number',step:1,required:true},{key:'limitHours',label:'حد العمر الكلي بالساعات',type:'number'},{key:'limitCycles',label:'حد العمر الكلي بالدورات',type:'number',step:1},{key:'expiryDate',label:'انتهاء العمر بالتاريخ',type:'date'},{key:'reference',label:'مرجع سجل العمر / الشهادة',required:true},{key:'location',label:'الموقع'},{key:'counterConfirmed',label:'راجعت هوية الوحدة ورصيدها ومصدره',type:'checkbox',required:true}];else if(modal?.kind==='movement')fields=[{key:'action',label:'الحركة',type:'select',required:true,options:options({install:'تركيب',remove:'فك',condition:'تغيير حالة بشهادة'})},{key:'aircraftId',label:'الطائرة',type:'select',show:form.action==='install',required:form.action==='install',options:data.aircraft.map((p:any)=>({value:p.id,label:p.data.name}))},{key:'position',label:'موضع التركيب',type:'select',show:form.action==='install',required:form.action==='install',options:STANDARD_POSITIONS.map(p=>({value:p,label:p}))},{key:'afterCondition',label:'الحالة بعد الحركة',type:'select',show:form.action!=='install',required:form.action!=='install',options:options({quarantine:'حجر',serviceable:'صالح حسب الشهادة',scrapped:'مستبعد'})},{key:'removalReason',label:'سبب الفك لتحليل الموثوقية',type:'select',show:form.action==='remove',required:form.action==='remove',options:options({scheduled:'مجدول',unscheduled:'غير مجدول',fault_investigation:'تحقيق عطل',other:'آخر',unknown:'غير مصنف'})},{key:'location',label:'الموقع بعد الفك'},{key:'reference',label:'مرجع شهادة الحركة',required:true}];else if(modal){fields=[{key:'componentId',label:'الوحدة',type:'select',required:true,readOnly:modal.kind!=='unit_classification',options:(modal.kind==='unit_classification'?data.candidates:units).map((u:any)=>({value:u.id,label:u.code}))},{key:'at',label:'وقت السجل UTC',type:'datetime',required:true},{key:'reference',label:'مرجع السجل / القطاع / الشهادة',required:true,readOnly:!!modal.row}];if(modal.kind==='unit_classification')fields.push(...profileFields('profile.',false),{key:'counterConfirmed',label:'أكدت مطابقة الرصيد الحالي ومصدره دون تصفير العمر',type:'checkbox',required:true});if(['unit_usage','unit_correction'].includes(modal.kind))fields.push({key:'observedHours',label:'قراءة TSN الفعلية',type:'number',required:true},{key:'observedCycles',label:'قراءة CSN / دورات APU الفعلية',type:'number',step:1,required:true});if(modal.kind==='unit_correction')fields.push({key:'reason',label:'سبب التصحيح وأثره',type:'textarea',required:true});if(modal.kind==='unit_service')fields.push({key:'serviceType',label:'نوع الصيانة',type:'select',required:true,options:options({inspection:'فحص',repair:'إصلاح',overhaul:'عمرة — الوحدة مفكوكة وفي الحجر'})},{key:'performedBy',label:'جهة / منفذ الصيانة',required:true},{key:'workOrder',label:'أمر العمل / شهادة الصيانة',required:true});fields.push({key:'evidenceVersionIds',label:'إصدارات أدلة منشورة — تلزم قبل الإرسال',type:'multi',options:data.evidence.map((v:any)=>({value:v.id,label:v.file_name+' / '+v.revision}))})}fields.push({key:'notes',label:'ملاحظات',type:'textarea'});

 // Summary statistics
 const summary=useMemo(()=>{
  const total=units.length,engines=units.filter((u:any)=>u.data.unitType==='engine').length,apu=units.filter((u:any)=>u.data.unitType==='apu').length;
  const expired=units.filter((u:any)=>u.life?.status==='expired').length;
  const overhaulSoon=units.filter((u:any)=>{if(!u.life?.overhaulLeftHours)return false;const lim=u.data.overhaulLimitHours;return lim&&u.life.overhaulLeftHours/lim<=0.2}).length;
  return {total,engines,apu,expired,overhaulSoon};
 },[units]);

 // Filtered units
 const filteredUnits=useMemo(()=>{
  return units.filter((u:any)=>{
   if(typeFilter!=='all'&&u.data.unitType!==typeFilter)return false;
   if(aircraftFilter!=='all'&&(u.aircraftId||'')!==aircraftFilter)return false;
   if(query.trim()){const q=query.toLowerCase().trim();const hay=[u.data.name||'',u.data.partNumber||'',u.data.serialNumber||'',u.data.manufacturer||'',u.data.model||'',u.aircraft||''].join(' ').toLowerCase();if(!hay.includes(q))return false}
   return true;
  });
 },[units,query,typeFilter,aircraftFilter]);

 // Overhaul progress bar color
 const overhaulColor=(u:any)=>{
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
 const overhaulPct=(u:any)=>{
  if(!u.life?.sinceOverhaulHours||!u.data.overhaulLimitHours)return null;
  return Math.min(100,Math.round(u.life.sinceOverhaulHours/u.data.overhaulLimitHours*100));
 };

 return <div className="modulegrid">{unit&&<UnitTasks key={unit.id} unit={unit} permissions={permissions} onChanged={onChanged}/>}{unit&&<UnitForecastProfile unit={unit} canEdit={can} onChanged={load}/>}<div className="programhero"><div><div className="eyebrow">ENGINES / APU</div><h2>عمر الوحدة وسجلها مستقلان وواضحان.</h2><p>APU بعداد مستقل. العمرة تغير مرجع ما بعد العمرة وتحافظ على TSN وCSN. الفك والتركيب لا يصفران العمر.</p></div></div>
 {/* Summary stats */}
 {summary.total>0&&<div className="stats pu-summary">
  <div className="stat"><div>إجمالي الوحدات<span className="statdot blue"/></div><strong>{String(summary.total).padStart(2,'0')}</strong><small>{summary.engines} محرك · {summary.apu} APU</small></div>
  <div className="stat"><div>مستحق عمرة<span className="statdot red"/></div><strong>{String(summary.expired).padStart(2,'0')}</strong><small>بلغ حدًا مسجلًا</small></div>
  <div className="stat"><div>قريب من العمرة<span className="statdot amber"/></div><strong>{String(summary.overhaulSoon).padStart(2,'0')}</strong><small>أقل من 20% متبقي</small></div>
  <div className="stat"><div>ضمن الحدود<span className="statdot"/></div><strong>{String(summary.total-summary.expired-summary.overhaulSoon).padStart(2,'0')}</strong><small>أكثر من 20% متبقي</small></div>
 </div>}
 <div className="opactions">{can&&<><button type="button" className="primary" onClick={()=>open('component')}><Plus size={16}/> تسجيل محرك / APU</button><button type="button" className="secondary" disabled={!data.candidates.length} onClick={()=>open('unit_classification')}>تصنيف مكوّن موجود</button></>}<a className="secondary" href="/api/units?format=csv"><Download size={14}/> تصدير الوحدات</a></div>
 {message&&<div className="notice" role="status">{message}</div>}{error&&!modal&&<div className="error" role="alert">{error}</div>}
 {/* Search + filter toolbar */}
 {summary.total>0&&<div className="toolbar"><Search size={16}/><input placeholder="بحث بالاسم أو PN أو SN أو المصنّع…" value={query} onChange={e=>setQuery(e.target.value)}/><select value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="all">كل الأنواع</option><option value="engine">محركات</option><option value="apu">APU</option></select><select value={aircraftFilter} onChange={e=>setAircraftFilter(e.target.value)}><option value="all">كل الطائرات</option>{data.aircraft.map((p:any)=><option key={p.id} value={p.id}>{p.data.name}</option>)}</select><span>{filteredUnits.length} من {units.length}</span></div>}
 <div className="airgrid">{filteredUnits.map((u:any)=>{
  const oc=overhaulColor(u),op=overhaulPct(u);
  return <section className="panel aircard pu-card" key={u.id}>
  <div className="sectionhead"><span className="badge">{planningStateLabels[u.state]}</span>{u.life?.status==='expired'&&<span className="badge overdue"><AlertTriangle size={11}/> مستحق عمرة</span>}</div>
  <h2>{u.data.name}</h2>
  <p>{unitKinds[u.data.unitType]} · {u.data.model} · SN {u.data.serialNumber}</p>
  <small>{u.data.counterMode==='independent'?'عداد مستقل':'يتبع الهيكل أثناء التركيب'} · {u.aircraft||'غير مركب'}</small>
  {u.error?<p className="error">{u.error}</p>:<>
  <div className="airnumbers"><div><strong>{u.life.hours}</strong><small>TSN</small></div><div><strong>{u.life.cycles}</strong><small>CSN / دورات APU</small></div></div>
  {/* Overhaul progress bar */}
  {op!==null&&<div className="pu-overhaul-bar"><div className="pu-overhaul-label"><span>العمرة: {op}% مستهلك</span><span style={{color:oc}}>{u.life.overhaulLeftHours??'—'} FH متبقي</span></div><div className="pu-overhaul-track"><div className="pu-overhaul-fill" style={{width:op+'%',background:oc}}/></div></div>}
  <p>بعد مرجع العمرة: {u.life.sinceOverhaulHours??'غير محدد'} ساعة / {u.life.sinceOverhaulCycles??'غير محدد'} دورة</p>
  <p>متبقي: {u.life.overhaulLeftHours??'لا حد ساعات'} FH / {u.life.overhaulLeftCycles??'لا حد دورات'} FC · {u.life.overhaulDueDate||'لا حد تقويمي'}</p>
  <span className={'badge '+(u.life.status==='expired'?'overdue':u.life.limitsKnown?'ok':'unknown')}>{u.life.status==='expired'?'بلغ حدًا مسجلًا':u.life.limitsKnown?'ضمن الحدود المسجلة':'حدود الصيانة غير مسجلة'}</span>
  </>}
  <button type="button" className="secondary full" onClick={()=>setSelected(u.id)}>سجل الوحدة وإجراءاتها</button>
  {/* Quick actions on card */}
  {can&&u.state==='approved'&&<div className="pu-quick-actions">
   {u.data.counterMode==='independent'&&<button type="button" className="link" onClick={()=>{setSelected(u.id);open('unit_usage')}}><Clock size={12}/> قراءة</button>}
   <button type="button" className="link" onClick={()=>{setSelected(u.id);open('unit_service')}}><Wrench size={12}/> صيانة</button>
   <button type="button" className="link" onClick={()=>{setSelected(u.id);open('movement')}}><Plane size={12}/> {u.data.installation?'فك':'تركيب'}</button>
   <button type="button" className="link" onClick={()=>{setSelected(u.id);open('unit_correction')}}>تصحيح</button>
  </div>}
  <WorkflowActions row={u} permissions={permissions} busy={busy} onEdit={()=>open('component',u)} onAction={action=>request('/api/planning',{action,id:u.id,etag:u.etag})}/>
 </section>})}</div>
 {!units.length&&<div className="empty">سجّل الوحدة أو صنف مكوّنًا معتمدًا موجودًا.</div>}
 {units.length>0&&!filteredUnits.length&&<div className="empty">لا نتائج مطابقة للبحث.</div>}
 {unit&&<section className="panel modulepanel"><h2>{unit.data.name} — السجل والإجراءات</h2>
 {can&&unit.state==='approved'&&<div className="opactions">{unit.data.counterMode==='independent'&&<button type="button" className="primary" onClick={()=>open('unit_usage')}>تسجيل قراءة استخدام</button>}<button type="button" className="secondary" onClick={()=>open('unit_correction')}>طلب تصحيح عدادات</button><button type="button" className="secondary" onClick={()=>open('unit_service')}>تسجيل صيانة / عمرة</button><button type="button" className="secondary" onClick={()=>open('movement')}>{unit.data.installation?'طلب فك':'طلب تركيب / تغيير حالة'}</button></div>}
 {/* Timeline view */}
 {(()=>{
  const events=data.events.filter((r:any)=>r.data.componentId===unit.id);
  const moves=data.movements.filter((r:any)=>r.data.componentId===unit.id);
  const all=[...events.map((e:any)=>({...e,_type:'event',_time:e.data.at,_label:eventNames[e.kind]||e.kind})),...moves.map((m:any)=>({...m,_type:'move',_time:m.data.date,_label:m.data.action==='install'?'تركيب':m.data.action==='remove'?'فك':'تغيير حالة'}))].sort((a:any,b:any)=>(b._time||'').localeCompare(a._time||''));
  if(!all.length)return null;
  return <div className="pu-timeline"><h3>الخط الزمني للأحداث</h3><div className="pu-timeline-list">{all.map((r:any)=><div className="pu-timeline-item"key={r.id}><div className={'pu-timeline-dot '+r._type}/><div className="pu-timeline-content"><strong>{r._label} · {r.data.reference}</strong><small>{r._time?.slice(0,16).replace('T',' ')} · {planningStateLabels[r.state]}</small>{r.data.counters&&<small>رصيد المرجع: {r.data.counters.hours} TSN / {r.data.counters.cycles} CSN{r.data.observedHours!=null?' ← '+r.data.observedHours+' / '+r.data.observedCycles:''}</small>}{r.data.position&&<small>الموضع: {r.data.position}</small>}{r.data.afterCondition&&<small>الحالة بعد: {r.data.afterCondition}</small>}<EvidenceList rows={r.data.evidenceSnapshot}/><WorkflowActions row={r} permissions={permissions} busy={busy} onEdit={()=>open(r._type==='move'?'movement':r.kind,r)} onAction={action=>request(r._type==='move'?'/api/planning':'/api/units',{action,id:r.id,etag:r.etag})}/></div></div>)}</div></div>;
 })()}
 </section>}
 {modal&&<OperationalForm title={modal.kind==='component'?'بطاقة محرك / APU':modal.kind==='movement'?'حركة وحدة':eventNames[modal.kind]} fields={fields} form={form} setForm={d=>{if(d.unitType==='apu')d.counterMode='independent';if(d.profile?.unitType==='apu')d.profile.counterMode='independent';setForm(d)}} onSave={save} onClose={()=>setModal(null)} busy={busy} error={error}/>}</div>;
}
