'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useEffect,useState,type FormEvent} from 'react';
import {apiFetch} from '../client-fetch';
import {Plus,X,Trash2,Plane,Wallet,Gauge,CalendarClock,Upload,FileText,Paperclip} from 'lucide-react';
import {leaseTypes,leaseReserveBases,leaseStateLabels,leaseReturnLabels,maxLeaseReserves,leaseFormDefaults,leaseSettlementCycles,leaseReturnConditions,leaseSettlementDefaults,leaseSettlementStates,leaseClaimStates,leaseCreditStates,leaseNoticeStates,leaseClaimTolerancePct} from '../../lib/lease-view';
import {planningStateLabels} from '../../lib/planning';
import {lessorItemsFromSetting,type LessorItem} from '../../lib/lessors';
import {attachmentCategoriesFromSetting,type AttachmentCategoryItem,attachmentCategoryFileError,attachmentAcceptString} from '../../lib/attachment-categories';
import {EvidenceList} from './OperationalForm';

const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'—'};
const basisLabel=(b:string)=>leaseReserveBases[b]||b;
const badgeFor=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':state==='submitted'||state==='reviewed'?'soon':'unknown';
const conditionOrder=(code:string)=>leaseReturnConditions.findIndex(c=>c.code===code);
type SettlementUiRow={id:string;state?:string;etag?:string;data:{contractId:string;periodIndex:number|string;claimed?:number|string;credited?:number|string;statementReference?:string;statementDate?:string;evidenceVersionIds?:string[];note?:string}};
type SettlementPeriodUi={index:number;label:string;from:string;to:string;dueDate:string;state:string;elapsed:boolean;accrued:number;accrual:{hours:number;cycles:number;months:number};settlement?:{id?:string;statementReference?:string;statementDate?:string;claimed?:number;credited?:number;variance?:number;outstanding?:number;claimState:string;creditState:string}|null};
type SettlementSummaryUi={overdue?:number;periods?:number;recorded?:number;pending?:number;outstanding?:number;disputed?:number;nextDue?:{aircraft?:string;dueDate?:string}|null};
type ControlPayload={error?:string;items?:SettlementUiRow[]};
type SettingsPayload={error?:string;settings?:{kind:string;code:string;data?:{items?:unknown}}[]};
type LeasingPayload={error?:string;partial?:boolean;contracts?:unknown[];totals?:Record<string,unknown>;settlement?:SettlementSummaryUi};

export default function Leasing({permissions,onChanged}:{permissions:string[],onChanged?:()=>Promise<void>}){
 const can=(p:string)=>permissions.includes(p);
 const [data,setData]=useState<any>({items:[],aircraft:[],total:0}),[report,setReport]=useState<any>({contracts:[],totals:{},settlement:{}}),[lessors,setLessors]=useState<LessorItem[]>([]),[attachmentCategories,setAttachmentCategories]=useState<AttachmentCategoryItem[]>([]),[selected,setSelected]=useState<string|null>(null),[form,setForm]=useState<any>(null),[settleForm,setSettleForm]=useState<any>(null),[focus,setFocus]=useState('all'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [leaseFileCategories,setLeaseFileCategories]=useState<string[]>([]);
 const [leaseCategoryErrors,setLeaseCategoryErrors]=useState<Record<string,string>>({});
 const [settlementRows,setSettlementRows]=useState<SettlementUiRow[]>([]);
 const [leaseFiles,setLeaseFiles]=useState<File[]>([]);
 const [leaseDragOver,setLeaseDragOver]=useState(false);
 async function load(){
  const [control,statements,leasing,settings]=await Promise.all([apiFetch('/api/control?kind=lease_contract'),apiFetch('/api/control?kind=lease_settlement'),apiFetch('/api/leasing'),apiFetch('/api/settings')]);
  const loaded=await Promise.all([control.json(),statements.json(),leasing.json(),settings.json()]);
  const [c,st,l,s]=loaded as [ControlPayload,ControlPayload,LeasingPayload,SettingsPayload];
  if(!control.ok)throw Error(c.error);if(!statements.ok)throw Error(st.error);if(!leasing.ok)throw Error(l.error);if(!settings.ok)throw Error(s.error);
  setData(c);setReport(l);setSettlementRows(st.items||[]);setLessors(lessorItemsFromSetting((s.settings||[]).find((x:{kind:string,code:string})=>x.kind==='lessors'&&x.code==='list')));
  const acSetting=(s.settings||[]).find((x:{kind:string,code:string})=>x.kind==='attachment_categories'&&(x.code==='lease_contract'||x.code==='list'));
  setAttachmentCategories(attachmentCategoriesFromSetting(acSetting));
  return l;
 }
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function reload(){await load();await onChanged?.()}
 async function request(body:any){
  setBusy(true);setError('');setMessage('');
  try{const isFd=body instanceof FormData;const r=await apiFetch('/api/control',isFd?{method:'POST',body}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();if(!r.ok)throw Error(j.error);await reload();setMessage('تم حفظ الإجراء وتسجيله في سجل التدقيق.');return j}
  catch(e:any){setError(e.message);return null}finally{setBusy(false)}
 }
 async function open(row?:any){
  setError('');setMessage('');  setLeaseFiles([]);setLeaseFileCategories([]);setLeaseCategoryErrors({});setLeaseDragOver(false);
  const loaded:any=await load().catch(()=>null);
  if(!row){setForm(leaseFormDefaults(loaded?.aircraft?.[0]?.id||data.aircraft[0]?.id||''));return}
  const d=structuredClone(row.data);
  setForm({...d,id:row.id,etag:row.etag,
   contractDate:d.contractDate||'',ampReference:d.ampReference||'',settlementCycle:d.settlementCycle||'monthly',
   returnNoticeDays:String(d.returnNoticeDays??90),redeliveryLocation:d.redeliveryLocation||'',
   returnConditions:[...(d.returnConditions||[])],
   plannedUtilization:{hoursPerDay:String(d.plannedUtilization?.hoursPerDay??''),cyclesPerDay:String(d.plannedUtilization?.cyclesPerDay??'')},
   returnLimits:{hours:String(d.returnLimits?.hours??''),cycles:String(d.returnLimits?.cycles??'')},
   reserves:(d.reserves||[]).map((r:any)=>({code:r.code,basis:r.basis,rate:String(r.rate),cap:r.cap?String(r.cap):'',openingBalance:r.openingBalance?String(r.openingBalance):''})),
   attachments:[...(d.attachments||[])]});
 }
 function reserve(index:number,key:string,value:any){setForm({...form,reserves:form.reserves.map((r:any,i:number)=>i===index?{...r,[key]:value}:r)})}
 function condition(code:string,on:boolean){const current:string[]=form.returnConditions||[];setForm({...form,returnConditions:(on?[...current.filter(c=>c!==code),code]:current.filter(c=>c!==code)).sort((a,b)=>conditionOrder(a)-conditionOrder(b))})}
 async function save(e:any){
  e.preventDefault();
  if(!form.reserves.length){setError('أضف بندًا احتياطيًا واحدًا على الأقل');return}
  const keptAttachments=Array.isArray(form.attachments)?form.attachments:[];
  const payload={action:'save',kind:'lease_contract',id:form.id,etag:form.etag,data:{...form,attachments:keptAttachments}};
  let body:unknown=payload;
  if(leaseFiles.length){
   const fd=new FormData();
   fd.append('payload',JSON.stringify(payload));
   leaseFiles.forEach((f,i)=>{fd.append('file',f,f.name);fd.append('fileCategory',leaseFileCategories[i]||'');});
   body=fd;
  }
  const j=await request(body);
  if(j){setForm(null);setSelected(j.id);setReport(null);setLeaseFiles([]);setLeaseFileCategories([]);await load()}
 }
 // تسوية كشف المؤجر: سجل مستقل معتمد، لا يعدّل بيانات العقد ولا دفتر الرحلات.
 function openSettlement(contractId:string,periodIndex:string|number,existing?:SettlementUiRow){
  setError('');setMessage('');
  if(existing){const d=existing.data;setSettleForm({...d,id:existing.id,etag:existing.etag,periodIndex:String(d.periodIndex),claimed:String(d.claimed),credited:d.credited?String(d.credited):'',evidenceVersionIds:[...(d.evidenceVersionIds||[])],note:d.note||''});return}
  setSettleForm(leaseSettlementDefaults(contractId,String(periodIndex)));
 }
 async function saveSettlement(e:FormEvent){
  e.preventDefault();
  const j=await request({action:'save',kind:'lease_settlement',id:settleForm.id,etag:settleForm.etag,data:settleForm});
  if(j){setSelected(settleForm.contractId);setSettleForm(null)}
 }
 const contracts:any[]=data.items||[];
 const active=contracts.find((r:any)=>r.id===selected)||null;
 const status=(row:any)=>report?.contracts?.find((c:any)=>c.contractId===row.id)||null;
 const detail=active?status(active):null;
 const totals=report?.totals||{};
 const canSave=can('manage_technical');
 // الجهات المؤجرة من الإعدادات: المفعّلة فقط قابلة للاختيار، وتُضاف تسمية السجل
 // المحفوظة إن لم تعد في القائمة (عقد قديم أو جهة عُطّلت) فلا تنكسر قيمة العقد.
 const activeLessors:LessorItem[]=lessors.filter(l=>l.active!==false);
 const lessorChoices:string[]=[...activeLessors.map(l=>l.label),...(form?.lessor&&!activeLessors.some(l=>l.label===form.lessor)?[String(form.lessor)]:[])];
 const actions=(row:any)=><div className="programactions">
  {row.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>open(row)}>تعديل المسودة</button>}
  {[['submit','draft','إرسال للمراجعة'],['review','submitted','تأكيد المراجعة'],['approve','reviewed','اعتماد العقد']].filter(([p,st])=>can(p)&&row.state===st).map(([p,,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:row.id,etag:row.etag})}>{label}</button>)}
  {canSave&&['submitted','reviewed'].includes(row.state)&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:row.id,etag:row.etag})}>إعادة للمسودة</button>}
 </div>;
 // 0.61.0 — تركيز الشاشة على ما يحتاج إجراءً: نافذة إشعار الإرجاع، تسوية متأخرة، مطالبة غير مطابقة.
 const settlement:SettlementSummaryUi=report?.settlement||{};
 const visibleContracts=contracts.filter((row)=>{
  const s=status(row);
  if(focus==='all')return true;
  if(!s)return false;
  if(focus==='notice')return s.notice.state==='open';
  if(focus==='settlement')return s.settlement.overdue>0;
  return s.settlement.disputed>0;
 });
 const settlementActions=(period:{settlement?:{id?:string}|null})=>{const record=settlementRows.find((r)=>r.id===period.settlement?.id);if(!record)return null;return <div className="programactions">
  {record.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>openSettlement(record.data.contractId,record.data.periodIndex,record)}>تعديل المسودة</button>}
  {[['submit','draft','إرسال للمراجعة'],['review','submitted','تأكيد المراجعة'],['approve','reviewed','اعتماد التسوية']].filter(([p,st])=>can(p)&&record.state===st).map(([p,,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:record.id,etag:record.etag})}>{label}</button>)}
 </div>};
 const settleContract=settleForm?contracts.find((r)=>r.id===settleForm.contractId):null;
 const settlePeriod=settleContract?((status(settleContract)?.settlements||[]) as SettlementPeriodUi[]).find((p)=>String(p.index)===String(settleForm.periodIndex)):null;
 const todayISO=new Date().toISOString().slice(0,10);
 const returnCard=(label:string,value:any)=>{
  if(!value)return null;
  return <div className="lease-return"><small>{label}</small><strong>{value.limit===null?'غير مسجل':fmt(value.limit)+' إجمالي'}</strong><span className={'badge '+(value.state==='exceeded'?'overdue':value.state==='due'?'soon':value.state==='ok'?'ok':'unknown')}>{leaseReturnLabels[value.state]||value.state}</span><small>{value.projected===null?'لا توقع متاح':'متوقع '+fmt(value.projected)+(value.remaining===null?'':' · متبقٍ '+fmt(value.remaining))}</small></div>;
 };
 return <section className="panel modulepanel leasepanel">
  <div className="sectionhead">
   <div><h2>عقود الإيجار واحتياطي الصيانة (MR)</h2><p>تراكم الاحتياطي من دفتر الرحلات، توقع شروط إعادة التسليم، وتسوية كشوف المؤجر بفترات مطابقة لمطالباته.</p></div>
   <div className="programactions"><select aria-label="تركيز العقود" value={focus} onChange={e=>setFocus(e.target.value)} style={{maxWidth:210}}><option value="all">كل العقود</option><option value="notice">إشعار إرجاع مفتوح</option><option value="settlement">تسوية متأخرة</option><option value="claim">مطالبة غير مطابقة</option></select>{canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>open()}><Plus size={16}/> عقد إيجار جديد</button>}</div>
  </div>
  {message&&<div className="notice" role="status">{message}</div>}
  {error&&!form&&<div className="error" role="alert">{error}</div>}
  <div className="stats lease-stats">
   <div className="stat"><div>عقود معتمدة<span className="statdot blue"/></div><strong>{fmt(totals.contracts??0)}</strong><small>ضمن نطاق صلاحياتك</small></div>
   <div className="stat"><div>إجمالي الاحتياطي المستحق<span className="statdot green"/></div><strong>{fmt(totals.accrued)}</strong><small>رصيد MR المتراكم حتى اليوم</small></div>
   <div className="stat"><div>تراكم متوقع حتى الإرجاع<span className="statdot amber"/></div><strong>{fmt(totals.additionalToRedelivery)}</strong><small>{totals.projectedAtRedelivery===null?'لا توقع متاح':'إجمالي متوقع '+fmt(totals.projectedAtRedelivery)}</small></div>
   <div className="stat"><div>تنبيهات شروط الإرجاع<span className="statdot red"/></div><strong>{fmt(totals.returnAlerts??0)}</strong><small>{totals.nextRedelivery?`أقرب تسليم: ${totals.nextRedelivery.aircraft} بعد ${fmt(totals.nextRedelivery.days)} يوم`:'لا عقود سارية'}</small></div>
   <div className="stat"><div>فترات تسوية متأخرة<span className="statdot red"/></div><strong>{String(settlement.overdue??0).padStart(2,'0')}</strong><small>من أصل {fmt(settlement.periods??0)} فترة · {fmt(settlement.recorded??0)} مسجلة{settlement.pending?` · ${settlement.pending} بانتظار الاعتماد`:''}</small></div>
   <div className="stat"><div>ائتمان مفتوح<span className="statdot amber"/></div><strong>{fmt(settlement.outstanding)}</strong><small>{settlement.nextDue?`أقرب استحقاق: ${settlement.nextDue.aircraft} · ${settlement.nextDue.dueDate}`:'لا كشوف معلقة'}{settlement.disputed?` · ${settlement.disputed} مطالبة غير مطابقة`:''}</small></div>
  </div>
  {report?.partial&&<div className="notice" role="status">بعض العقود بلا سجل استخدام كافٍ أو بلا افتراض استخدام؛ حقول التوقع تظهر «—» بدل تقدير غير موثوق.</div>}
  <div className="tablewrap"><table><thead><tr><th>العقد / الطائرة</th><th>المؤجر والنوع</th><th>نافذة الإيجار</th><th>الاحتياطي المستحق</th><th>توقع الإرجاع</th><th>الإشعار والتسوية</th><th>الحالة</th></tr></thead><tbody>
   {visibleContracts.map((row)=>{const s=status(row);return <tr key={row.id}>
    <td><button type="button" className="cellbutton" aria-label={'تفاصيل العقد '+row.code} onClick={()=>setSelected(row.id)}><strong>{row.code}</strong></button><small className="mono">{row.data.reference}</small><small><Plane size={12}/> {s?.aircraft||data.aircraft.find((a:{id:string;name?:string})=>a.id===row.data.aircraftId)?.name||'—'}</small></td>
    <td>{row.data.lessor}<small>{leaseTypes[row.data.leaseType]||row.data.leaseType}</small></td>
    <td><small>{row.data.accrualStart} → {row.data.redeliveryDate}</small><small>{s?`متبقٍ ${fmt(s.daysToRedelivery)} يوم · ${s.accrual.flights} رحلة مسجلة`:'يلزم اعتماد العقد للحساب'}</small></td>
    <td>{s?<><strong>{fmt(s.totals.accrued)}</strong><small>{s.totals.remainingToCap===null?'بلا سقوف':'متبقٍ حتى السقف '+fmt(s.totals.remainingToCap)}</small></>:<span className="badge unknown">غير معتمد</span>}</td>
    <td>{s?<><small>{leaseReturnLabels[s.projection.returnLimits.hours.state]} · ساعات</small><small>{leaseReturnLabels[s.projection.returnLimits.cycles.state]} · دورات</small></>: '—'}</td>
    <td>{s?<><small className={'badge '+(s.notice.state==='open'?'soon':'unknown')}>{leaseNoticeStates[s.notice.state]}</small><small>{s.settlement.overdue?`${s.settlement.overdue} فترة تسوية متأخرة`:`${s.settlement.recorded} من ${s.settlement.periods} فترة مسجلة`}</small>{s.settlement.disputed>0&&<small className="badge soon">{s.settlement.disputed} مطالبة غير مطابقة</small>}</>: '—'}</td>
    <td><span className={'badge '+badgeFor(row.state)}>{planningStateLabels[row.state]||row.state}</span>{s&&<small>{leaseStateLabels[s.state]||s.state}</small>}</td>
   </tr>})}
  </tbody></table>
  {!contracts.length&&<div className="empty">لا توجد عقود إيجار مسجلة. ابدأ بعقد جديد لطائرة متحقق من بطاقتها.</div>}
  {!!contracts.length&&!visibleContracts.length&&<div className="empty">لا عقود في هذا التركيز الآن؛ أعد الاختيار إلى «كل العقود».</div>}
  </div>
  {active&&<section className="panel planningdetail lease-detail">
   <div className="sectionhead"><div><h2>{active.code} — {active.data.lessor}</h2><p>{leaseTypes[active.data.leaseType]} · مرجع {active.data.reference}</p></div><span className={'badge '+badgeFor(active.state)}>{planningStateLabels[active.state]||active.state}</span></div>
   {actions(active)}
   {detail?<>
    <div className="programmeta">
     <div><small>الطائرة</small><strong>{detail.aircraft}</strong></div>
     <div><small>نافذة التراكم</small><strong>{detail.accrualStart} → {detail.redeliveryDate}</strong></div>
     <div><small>متبقٍ للإرجاع</small><strong>{fmt(detail.daysToRedelivery)} يوم</strong><small>{leaseStateLabels[detail.state]}</small></div>
     <div><small>مصدر معدل الاستخدام</small><strong>{detail.utilization.source==='observed'?'رحلات مسجلة':'افتراض العقد'}</strong><small>{fmt(detail.utilization.hoursPerDay)} FH/يوم · {fmt(detail.utilization.cyclesPerDay)} FC/يوم</small></div>
     <div><small>إشعار الإرجاع قبل {detail.notice.days} يومًا</small><strong>{leaseNoticeStates[detail.notice.state]||detail.notice.state}</strong><small>تُفتح النافذة {detail.notice.opensOn}{detail.notice.state==='upcoming'?` · بعد ${detail.notice.daysToOpen} يوم`:''}</small></div>
    </div>
    <div className="tablewrap"><table><thead><tr><th>البند</th><th>الأساس</th><th>المعدل</th><th>افتتاحي</th><th>مستحق اليوم</th><th>السقف / المتبقي</th><th>متوقع عند الإرجاع</th><th>إضافة متوقعة</th></tr></thead><tbody>
     {detail.reserves.map((r:any)=><tr key={r.code}><td><strong className="mono">{r.code}</strong>{r.capped&&<small className="badge soon">بلغ السقف</small>}</td><td>{basisLabel(r.basis)}</td><td>{fmt(r.rate)}</td><td>{fmt(r.openingBalance)}</td><td><strong>{fmt(r.accrued)}</strong></td><td>{r.cap>0?<><small>{fmt(r.cap)}</small><small>متبقٍ {fmt(r.remainingToCap)}</small></>:'بلا سقف'}</td><td>{fmt(r.projectedAtRedelivery)}</td><td>{fmt(r.additionalToRedelivery)}</td></tr>)}
    </tbody></table></div>
    <div className="lease-returngrid">
     <div className="lease-accrual"><small>زمن الطيران المسجل داخل النافذة</small><strong>{fmt(detail.accrual.hours)} FH · {fmt(detail.accrual.cycles)} FC</strong><small>{detail.accrual.flights} رحلة · {detail.accrual.windowDays} يومًا · {detail.accrual.months} شهرًا كاملًا للاحتساب الشهري</small></div>
     {returnCard('حد الإرجاع — الساعات',detail.projection.returnLimits.hours)}
     {returnCard('حد الإرجاع — الدورات',detail.projection.returnLimits.cycles)}
    </div>
    <div className="lease-settlement">
     <h3>تسويات احتياطي الصيانة — دورة {leaseSettlementCycles[active.data.settlementCycle||'monthly']}</h3>
     <p className="hint">تُسجل بعد نهاية الفترة، وتُطابق مطالبة المؤجر مع المستحق المحسوب من دفتر الرحلات (سماحية {leaseClaimTolerancePct}% أو وحدة واحدة). المطالبات المعتمدة {fmt(detail.settlement.claimed)} · ائتمان مفتوح {fmt(detail.settlement.outstanding)} · فروق غير مطابقة {fmt(detail.settlement.disputed)}.</p>
     <div className="tablewrap"><table><thead><tr><th>الفترة</th><th>استحقاق الفترة</th><th>الاستحقاق</th><th>كشف المؤجر</th><th>الفرق والائتمان</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>
      {detail.settlements.map((p:SettlementPeriodUi)=><tr key={p.index}>
       <td><strong>#{p.index+1}</strong><small>{p.label}</small></td>
       <td><strong>{fmt(p.accrued)}</strong><small>{fmt(p.accrual.hours)} FH · {fmt(p.accrual.cycles)} FC{p.accrual.months?` · ${p.accrual.months} شهر`:''}</small></td>
       <td><small>{p.dueDate}</small>{p.state==='overdue'&&<small className="badge overdue">فات موعد السداد</small>}</td>
       <td>{p.settlement?<><strong>{p.settlement.statementReference}</strong><small>{p.settlement.statementDate} · مطالبة {fmt(p.settlement.claimed)} · ائتمان {fmt(p.settlement.credited)}</small></>:<span className="badge unknown">لم يُسجل</span>}</td>
       <td>{p.settlement?<><strong>{fmt(p.settlement.variance)}</strong><small className={'badge '+(p.settlement.claimState==='matched'?'ok':p.settlement.claimState==='unverified'?'unknown':'soon')}>{leaseClaimStates[p.settlement.claimState]||p.settlement.claimState}</small><small>{leaseCreditStates[p.settlement.creditState]||p.settlement.creditState}{p.settlement.outstanding?' · متبقٍ '+fmt(p.settlement.outstanding):''}</small></>: '—'}</td>
       <td><span className={'badge '+(p.state==='overdue'?'overdue':p.state==='due'||p.state==='pending'?'soon':p.state==='recorded'?'ok':'unknown')}>{leaseSettlementStates[p.state]||p.state}</span></td>
       <td>{p.settlement?settlementActions(p):p.elapsed&&canSave?<button type="button" className="secondary" disabled={busy} onClick={()=>openSettlement(active.id,p.index)}>تسجيل كشف المؤجر</button>:<small className="hint">بعد {p.to}</small>}</td>
      </tr>)}
     </tbody></table></div>
    </div>
    <ul className="hint lease-assumptions">{detail.assumptions.map((line:string,i:number)=><li key={i}>{line}</li>)}</ul>
    <EvidenceList rows={active.data.evidenceSnapshot||[]}/>
    {!!(active.data.attachments||[]).length&&<div className="lease-attachments-saved"><h4>مرفقات العقد</h4><ul className="lease-attachment-list">{(active.data.attachments||[]).map((a: {versionId:string;name:string;size:number;categoryName?:string},i:number)=><li key={a.versionId||i} className="lease-attachment-item saved"><FileText size={13}/>{a.categoryName&&<strong className="lease-attachment-cat">{a.categoryName} — </strong>}<a href={'/api/documents?version='+encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer">{a.name}</a><span className="lease-attachment-size">{(Number(a.size)/1024).toFixed(1)} كيلوبايت</span></li>)}</ul></div>}
   </>:<div className="notice">يبدأ حساب الاحتياطي وتوقع الإرجاع بعد اعتماد العقد.</div>}
  </section>}
  {form&&<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label="عقد إيجار طائرة">
   <div className="sectionhead"><h2>{form.id?'تعديل عقد الإيجار':'عقد إيجار جديد'}</h2><button type="button" className="iconbutton" disabled={busy} onClick={()=>setForm(null)} aria-label="إغلاق"><X/></button></div>
   <form onSubmit={save}>
    <fieldset className="formfieldset" disabled={busy}>
     <div className="lease-form-body">
      {error&&<div className="error" role="alert">{error}</div>}
      {!activeLessors.length&&<div className="notice" role="status">لا توجد جهات مؤجرة مفعّلة في الإعدادات؛ فعّل جهة من «الإعدادات ← تهيئة النظام ← الجهات المؤجرة» قبل إنشاء عقد جديد.</div>}
      <div className="lease-form-section">
       <h3>أطراف العقد ومرجعيته</h3>
       <div className="formgrid">
        <label>الطائرة<select required value={form.aircraftId} disabled={!!form.id} onChange={e=>setForm({...form,aircraftId:e.target.value})}><option value="">اختر…</option>{data.aircraft.map((a:any)=><option key={a.id} value={a.id}>{a.data.name}</option>)}</select></label>
        <label>الجهة المؤجرة<select required value={form.lessor||''} onChange={e=>setForm({...form,lessor:e.target.value})}><option value="">اختر…</option>{lessorChoices.map((label:string)=><option key={label} value={label}>{label}{activeLessors.some(l=>l.label===label)?'':' — معطّلة في الإعدادات'}</option>)}</select><small className="hint">تُدار القائمة من الإعدادات ← تهيئة النظام ← الجهات المؤجرة.</small></label>
        <label>مرجع العقد<input required maxLength={100} readOnly={!!form.id} value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})}/></label>
        <label>نوع الإيجار<select value={form.leaseType} onChange={e=>setForm({...form,leaseType:e.target.value})}>{Object.entries(leaseTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>تاريخ توقيع العقد<input type="date" value={form.contractDate||''} min="1900-01-01" onChange={e=>setForm({...form,contractDate:e.target.value})}/><small className="hint">اختياري — تاريخ توقيع العقد الأصلي للتوثيق.</small></label>
        <label>مرجع برنامج الصيانة المعتمد (AMP)<input maxLength={100} value={form.ampReference||''} onChange={e=>setForm({...form,ampReference:e.target.value})}/><small className="hint">البرنامج الساري على الطائرة وقت التسليم.</small></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>نافذة الإيجار والاستخدام المتوقع</h3>
       <div className="formgrid">
        <label>بداية تراكم الاحتياطي<input type="date" required value={form.accrualStart} onChange={e=>setForm({...form,accrualStart:e.target.value})}/></label>
        <label>تاريخ إعادة التسليم<input type="date" required value={form.redeliveryDate} onChange={e=>setForm({...form,redeliveryDate:e.target.value})}/></label>
        <label>ساعات الاستخدام اليومية المتوقعة FH<input type="number" min={0} max={24} step="any" value={form.plannedUtilization?.hoursPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,hoursPerDay:e.target.value}})}/><small className="hint">تُستخدم للتوقع عندما لا يوجد سجل رحلات كافٍ.</small></label>
        <label>دورات الاستخدام اليومية المتوقعة FC<input type="number" min={0} max={1000} step="any" value={form.plannedUtilization?.cyclesPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,cyclesPerDay:e.target.value}})}/></label>
        <label>دورية تسوية كشف الاحتياطي<select value={form.settlementCycle||'monthly'} onChange={e=>setForm({...form,settlementCycle:e.target.value})}>{Object.entries(leaseSettlementCycles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><small className="hint">وتيرة استلام كشف الاحتياطي وتسويته مع المؤجر.</small></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>حدود إعادة التسليم وشروطها</h3>
       <div className="formgrid">
        <label>حد إعادة التسليم — ساعات الطائرة<input type="number" min={1} step="any" value={form.returnLimits?.hours??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,hours:e.target.value}})} placeholder="اتركه فارغًا إن لم يُسجل"/></label>
        <label>حد إعادة التسليم — دورات الطائرة<input type="number" min={1} step="any" value={form.returnLimits?.cycles??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,cycles:e.target.value}})} placeholder="اتركه فارغًا إن لم يُسجل"/></label>
        <label>مهلة إشعار الإرجاع قبل التسليم<input type="number" required min={1} max={365} step={1} value={form.returnNoticeDays??'90'} onChange={e=>setForm({...form,returnNoticeDays:e.target.value})}/><small className="hint">بالأيام — تُستخدم للتنبيه قبل موعد إعادة التسليم.</small></label>
        <label>مكان إعادة التسليم<input maxLength={100} value={form.redeliveryLocation||''} onChange={e=>setForm({...form,redeliveryLocation:e.target.value})} placeholder="مطار أو منشأة الإرجاع (اختياري)"/></label>
       </div>
       <div className="lease-returnconditions">{(leaseReturnConditions||[]).map(c=><label key={c.code}><input type="checkbox" checked={(form.returnConditions||[]).includes(c.code)} onChange={e=>condition(c.code,e.target.checked)}/>{c.label}</label>)}</div>
      </div>
      <div className="lease-form-section">
       <h3>بنود احتياطي الصيانة — حتى {maxLeaseReserves} بنود</h3>
       <div className="tablewrap"><table><thead><tr><th>الرمز</th><th>الأساس</th><th>المعدل لكل وحدة</th><th>السقف (0 = بلا سقف)</th><th>رصيد افتتاحي</th><th></th></tr></thead><tbody>
        {form.reserves.map((r:any,i:number)=><tr key={i}>
         <td><input required maxLength={60} value={r.code} onChange={e=>reserve(i,'code',e.target.value.toUpperCase())}/></td>
         <td><select aria-label={'أساس احتساب البند '+(i+1)} value={r.basis} onChange={e=>reserve(i,'basis',e.target.value)}>{Object.entries(leaseReserveBases).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></td>
         <td><input type="number" required min={0} step="any" aria-label={'معدل البند '+(i+1)} value={r.rate} onChange={e=>reserve(i,'rate',e.target.value)}/></td>
         <td><input type="number" min={0} step="any" aria-label={'سقف البند '+(i+1)} value={r.cap} onChange={e=>reserve(i,'cap',e.target.value)}/></td>
         <td><input type="number" min={0} step="any" aria-label={'الرصيد الافتتاحي للبند '+(i+1)} value={r.openingBalance} onChange={e=>reserve(i,'openingBalance',e.target.value)}/></td>
         <td>{form.reserves.length>1&&<button type="button" className="iconbutton" aria-label="حذف البند" onClick={()=>setForm({...form,reserves:form.reserves.filter((_:any,j:number)=>j!==i)})}><Trash2 size={15}/></button>}</td>
        </tr>)}
       </tbody></table></div>
       {form.reserves.length<maxLeaseReserves&&<button type="button" className="secondary" onClick={()=>setForm({...form,reserves:[...form.reserves,{code:'',basis:'flight_hour',rate:'',cap:'',openingBalance:''}]})}><Plus size={15}/> إضافة بند</button>}
      </div>
      <div className="lease-form-section">
       <h3>المستندات والملاحظات</h3>
              <div className="formgrid">
        <label className="cert-notes">ملاحظات<textarea rows={3} maxLength={2000} value={form.notes??''} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
       </div>
              <div className="lease-attachments">
        <div className="lease-attachments-head"><h4>مرفقات عقد الإيجار — تصنيفات مُعرّفة</h4><small className="hint">لكل تصنيف مرفق واحد (اختياري). القيود (امتداد/حجم) لكل تصنيف تُعرّف من الإعدادات ← تهيئة النظام ← تصنيفات المرفقات.</small></div>
        {attachmentCategories.filter(c=>c.active!==false).length===0&&(
         <div className="lease-attachments-empty" role="status">
          <Paperclip size={18}/>
          <div><strong>لا توجد تصنيفات مرفقات مفعّلة لهذا النموذج.</strong><small className="hint">أضفها من «الإعدادات ← تهيئة النظام ← تصنيفات المرفقات» (اختياري). يمكن حفظ العقد بدون مرفقات.</small></div>
         </div>
        )}
        <div className="lease-category-grid" role="list">
         {attachmentCategories.filter(c=>c.active!==false).map((cat:AttachmentCategoryItem)=>{
          const existing=(form.attachments||[]).find((a:any)=>a.categoryId===cat.id);
          const pendingIndex=leaseFileCategories.findIndex((cid:string)=>cid===cat.id);
          const pendingFile=pendingIndex>=0?leaseFiles[pendingIndex]:null;
          const rowError=leaseCategoryErrors[cat.id];
          const state=existing&&!pendingFile?'saved':pendingFile?'pending':'empty';
          const handleFile=(f:File|null,replace:boolean)=>{
           if(!f)return;
           const err=attachmentCategoryFileError(cat,f.name,f.size);
           if(err){setLeaseCategoryErrors(prev=>({...prev,[cat.id]:err}));return;}
           setLeaseCategoryErrors(prev=>{const next={...prev};delete next[cat.id];return next;});
           if(existing&&replace)setForm({...form,attachments:(form.attachments||[]).filter((a:any)=>a.versionId!==existing.versionId)});
           setLeaseFiles(prev=>[...prev,f]);
           setLeaseFileCategories(prev=>[...prev,cat.id]);
          };
          return <div key={cat.id} className={'lease-cat-card lease-cat-'+state} role="listitem">
           <div className="lease-cat-head">
            <strong className="lease-cat-label">{cat.label}</strong>
            <span className={'lease-cat-badge lease-cat-badge-'+state}>{state==='saved'?'محفوظ':state==='pending'?'معلّق':'فارغ'}</span>
           </div>
           <small className="lease-cat-constraints">{cat.extensions.join(', ')} · حد {cat.maxSizeMB} م.ب.</small>
           {rowError&&<small className="lease-cat-error" role="alert">{rowError}</small>}
           {(existing&&!pendingFile)&&<div className="lease-cat-saved"><FileText size={13}/><a href={'/api/documents?version='+encodeURIComponent(existing.versionId)} target="_blank" rel="noreferrer">{existing.name}</a><span className="lease-attachment-size">{(Number(existing.size)/1024).toFixed(1)} ك.ب.</span><button type="button" className="iconbutton" aria-label="إزالة المرفق" onClick={()=>setForm({...form,attachments:(form.attachments||[]).filter((a:any)=>a.versionId!==existing.versionId)})}><X size={13}/></button></div>}
           {pendingFile&&<div className="lease-cat-pending"><FileText size={13}/><span className="lease-attachment-name">{pendingFile.name}</span><span className="lease-attachment-size">{(pendingFile.size/1024).toFixed(1)} ك.ب.</span><button type="button" className="iconbutton" aria-label="إزالة الملف" onClick={()=>{const idx=pendingIndex;setLeaseFiles(prev=>prev.filter((_,j)=>j!==idx));setLeaseFileCategories(prev=>prev.filter((_,j)=>j!==idx))}}><X size={13}/></button></div>}
           <div className="lease-cat-actions">
            {state==='empty'&&<label className="secondary lease-upload-btn"><input type="file" accept={attachmentAcceptString(cat)} onChange={e=>{handleFile(e.target.files?.[0]??null,false);e.currentTarget.value=''}} aria-label={'رفع '+cat.label}/><Upload size={14}/> رفع</label>}
            {state!=='empty'&&<label className="secondary lease-upload-btn"><input type="file" accept={attachmentAcceptString(cat)} onChange={e=>{handleFile(e.target.files?.[0]??null,true);e.currentTarget.value=''}} aria-label={'استبدال '+cat.label}/><Upload size={14}/> استبدال</label>}
           </div>
          </div>;
         })}
        </div>
        {!!(form.attachments||[]).filter((a:any)=>!a.categoryId).length&&(
         <div className="lease-attachments-legacy">
          <small className="hint">مرفقات بدون تصنيف (قديمة):</small>
          <ul className="lease-attachment-list">{(form.attachments||[]).filter((a:any)=>!a.categoryId).map((a: {versionId:string;name:string;size:number},i:number)=><li key={a.versionId||i} className="lease-attachment-item saved"><FileText size={13}/><a href={'/api/documents?version='+encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer">{a.name}</a><span className="lease-attachment-size">{(Number(a.size)/1024).toFixed(1)} كيلوبايت</span><button type="button" className="iconbutton" aria-label="إزالة المرفق المحفوظ" onClick={()=>setForm({...form,attachments:(form.attachments||[]).filter((x:any)=>x.versionId!==a.versionId)})}><X size={13}/></button></li>)}</ul>
         </div>
        )}
       </div>
       <div className="hint" style={{display:'flex',gap:16,flexWrap:'wrap',marginTop:12}}><span><Wallet size={13}/> الرصيد الافتتاحي يمثل تراكمًا سابقًا أُدخل يدويًا.</span><span><Gauge size={13}/> التراكم اللاحق من دفتر الرحلات المسجل.</span><span><CalendarClock size={13}/> التوقع حتى تاريخ إعادة التسليم.</span></div>
      </div>
     </div>
    </fieldset>
    <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?'جارٍ الحفظ…':'حفظ المسودة'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setForm(null)}>إلغاء</button></div>
   </form>
  </section></div>}
  {settleForm&&<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label="تسوية احتياطي الصيانة مع كشف المؤجر">
   <div className="sectionhead"><div><h2>كشف المؤجر — {settleContract?settleContract.code:'—'}</h2><p>{settleContract?settleContract.data.lessor+' · دورة '+leaseSettlementCycles[settleContract.data.settlementCycle||'monthly']:'—'}{settlePeriod?' · الفترة #'+(settlePeriod.index+1)+' ('+settlePeriod.label+')':''}</p></div><button type="button" className="iconbutton" aria-label="إغلاق" onClick={()=>{setSettleForm(null);setError('')}}><X size={18}/></button></div>
   <form onSubmit={saveSettlement}>
    <fieldset disabled={busy}>
     {error&&<div className="error" role="alert">{error}</div>}
     <div className="lease-form-section"><h3>الفترة والمطالبة</h3><div className="formgrid">
      <label>مرجع كشف المؤجر<input required maxLength={100} value={settleForm.statementReference||''} onChange={e=>setSettleForm({...settleForm,statementReference:e.target.value})} placeholder="رقم الكشف أو الفاتورة"/></label>
      <label>تاريخ كشف المؤجر<input type="date" required min={settlePeriod?.from||''} max={todayISO} value={settleForm.statementDate||''} onChange={e=>setSettleForm({...settleForm,statementDate:e.target.value})}/></label>
      <label>المبلغ المطالب به في الكشف<input type="number" required min={0} step="any" value={settleForm.claimed??''} onChange={e=>setSettleForm({...settleForm,claimed:e.target.value})}/></label>
      <label>الائتمان المسجل من المؤجر<input type="number" min={0} step="any" value={settleForm.credited??''} onChange={e=>setSettleForm({...settleForm,credited:e.target.value})} placeholder="اتركه فارغًا قبل وصول الائتمان"/></label>
      <label>المستحق المحسوب من دفتر الرحلات<input readOnly value={settlePeriod?fmt(settlePeriod.accrued):'—'}/><small className="hint">تُعلن المقارنة الفرق عند الاعتماد (سماحية {leaseClaimTolerancePct}% أو وحدة).</small></label>
      <label>فترة التسوية<input readOnly value={settlePeriod?'#'+(settlePeriod.index+1)+' · '+settlePeriod.label:'—'}/><small className="hint">تُشتق من دورة العقد ولا تتغير بعد الحفظ؛ وتُسجل بعد نهاية الفترة فقط.</small></label>
     </div></div>
     <div className="lease-form-section"><h3>الدليل والملاحظات</h3><div className="formgrid">
      <label>كشف المؤجر المنشور — مطلوب للاعتماد<select multiple value={settleForm.evidenceVersionIds||[]} onChange={e=>setSettleForm({...settleForm,evidenceVersionIds:Array.from(e.target.selectedOptions).map(o=>o.value)})}>{(data.evidence||[]).map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select><small className="hint">كما في بقية السجلات المتحكمة: لا اعتماد بلا دليل منشور.</small></label>
      <label className="cert-notes">ملاحظات<textarea rows={3} maxLength={1000} value={settleForm.note||''} onChange={e=>setSettleForm({...settleForm,note:e.target.value})}/></label>
     </div></div>
    </fieldset>
    <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?'جارٍ الحفظ…':'حفظ المسودة'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>{setSettleForm(null);setError('')}}>إلغاء</button></div>
   </form>
  </section></div>}
 </section>;
}
