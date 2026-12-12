'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect,useState,type FormEvent} from 'react';
import {apiFetch} from '../client-fetch';
import {Plus,X,Trash2,Plane,Wallet,Gauge,CalendarClock,Upload,FileText,Paperclip} from 'lucide-react';
import {leaseTypes,leaseReserveBases,leaseStateLabels,leaseReturnLabels,maxLeaseReserves,leaseFormDefaults,leaseSettlementCycles,leaseReturnConditions,leaseSettlementDefaults,leaseSettlementStates,leaseClaimStates,leaseCreditStates,leaseNoticeStates,leaseClaimTolerancePct} from '../../lib/lease-view';
import {planningStateLabels} from '../../lib/planning';
import {lessorItemsFromSetting,type LessorItem} from '../../lib/lessors';
import {attachmentCategoriesFromSetting,type AttachmentCategoryItem,attachmentCategoryFileError,attachmentAcceptString} from '../../lib/attachment-categories';
import {EvidenceList} from './OperationalForm';
import {useApprovalAccess,usePendingApproval} from './ApprovalAccess';

const fmt=(n:unknown)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'—'};
const basisLabel=(b:string)=>leaseReserveBases[b]||b;
const badgeFor=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':state==='submitted'||state==='reviewed'?'soon':'unknown';
const conditionOrder=(lang:unknown,code:string)=>leaseReturnConditions.findIndex(c=>c.code===code);
type SettlementUiRow={id:string;state?:string;etag?:string;data:{contractId:string;periodIndex:number|string;claimed?:number|string;credited?:number|string;statementReference?:string;statementDate?:string;evidenceVersionIds?:string[];note?:string}};
type SettlementPeriodUi={index:number;label:string;from:string;to:string;dueDate:string;state:string;elapsed:boolean;accrued:number;accrual:{hours:number;cycles:number;months:number};settlement?:{id?:string;statementReference?:string;statementDate?:string;claimed?:number;credited?:number;variance?:number;outstanding?:number;claimState:string;creditState:string}|null};
type SettlementSummaryUi={overdue?:number;periods?:number;recorded?:number;pending?:number;outstanding?:number;disputed?:number;nextDue?:{aircraft?:string;dueDate?:string}|null};
type ControlPayload={error?:string;items?:SettlementUiRow[]};
type SettingsPayload={error?:string;settings?:{kind:string;code:string;data?:{items?:unknown}}[]};
type LeasingPayload={error?:string;partial?:boolean;contracts?:unknown[];totals?:Record<string,unknown>;settlement?:SettlementSummaryUi};

export default function Leasing({permissions,onChanged}:{permissions:string[],onChanged?:()=>Promise<void>}){const {lang}=useLanguage();
 const can=(p:string)=>permissions.includes(p),canAct=useApprovalAccess(permissions),pending=usePendingApproval();
 const [data,setData]=useState<unknown>({items:[],aircraft:[],total:0}),[report,setReport]=useState<unknown>({contracts:[],totals:{},settlement:{}}),[lessors,setLessors]=useState<LessorItem[]>([]),[attachmentCategories,setAttachmentCategories]=useState<AttachmentCategoryItem[]>([]),[selected,setSelected]=useState<string|null>(null),[form,setForm]=useState<unknown>(null),[settleForm,setSettleForm]=useState<unknown>(null),[focus,setFocus]=useState('all'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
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
 async function request(body:unknown){const lang=currentLang();
  setBusy(true);setError('');setMessage('');
  try{const isFd=body instanceof FormData;const r=await apiFetch('/api/control',isFd?{method:'POST',body}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:unknown=await r.json();if(!r.ok)throw Error(j.error);await reload();setMessage(t(lang,"p6c5e0177","تم حفظ الإجراء وتسجيله في سجل التدقيق."));return j}
  catch(e:unknown){setError(e.message);return null}finally{setBusy(false)}
 }
 async function open(row?:unknown){
  setError('');setMessage('');  setLeaseFiles([]);setLeaseFileCategories([]);setLeaseCategoryErrors({});setLeaseDragOver(false);
  const loaded:unknown=await load().catch(()=>null);
  if(!row){setForm(leaseFormDefaults(loaded?.aircraft?.[0]?.id||data.aircraft[0]?.id||''));return}
  const d=structuredClone(row.data);
  setForm({...d,id:row.id,etag:row.etag,
   contractDate:d.contractDate||'',ampReference:d.ampReference||'',settlementCycle:d.settlementCycle||'monthly',
   returnNoticeDays:String(d.returnNoticeDays??90),redeliveryLocation:d.redeliveryLocation||'',
   returnConditions:[...(d.returnConditions||[])],
   plannedUtilization:{hoursPerDay:String(d.plannedUtilization?.hoursPerDay??''),cyclesPerDay:String(d.plannedUtilization?.cyclesPerDay??'')},
   returnLimits:{hours:String(d.returnLimits?.hours??''),cycles:String(d.returnLimits?.cycles??'')},
   reserves:(d.reserves||[]).map((r:unknown)=>({code:r.code,basis:r.basis,rate:String(r.rate),cap:r.cap?String(r.cap):'',openingBalance:r.openingBalance?String(r.openingBalance):''})),
   attachments:[...(d.attachments||[])]});
 }
 function reserve(index:number,key:string,value:unknown){setForm({...form,reserves:form.reserves.map((r:unknown,i:number)=>i===index?{...r,[key]:value}:r)})}
 function condition(code:string,on:boolean){const current:string[]=form.returnConditions||[];setForm({...form,returnConditions:(on?[...current.filter(c=>c!==code),code]:current.filter(c=>c!==code)).sort((a,b)=>conditionOrder(lang,a)-conditionOrder(lang,b))})}
 async function save(e:unknown){const lang=currentLang();
  e.preventDefault();
  if(!form.reserves.length){setError(t(lang,"p32269a6c","أضف بندًا احتياطيًا واحدًا على الأقل"));return}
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
 const contracts:unknown[]=data.items||[];
 const active=contracts.find((r:unknown)=>r.id===selected)||null;
 const status=(row:unknown)=>report?.contracts?.find((c:unknown)=>c.contractId===row.id)||null;
 const detail=active?status(active):null;
 const totals=report?.totals||{};
 const canSave=can('manage_technical');
 // الجهات المؤجرة من الإعدادات: المفعّلة فقط قابلة للاختيار، وتُضاف تسمية السجل
 // المحفوظة إن لم تعد في القائمة (عقد قديم أو جهة عُطّلت) فلا تنكسر قيمة العقد.
 const activeLessors:LessorItem[]=lessors.filter(l=>l.active!==false);
 const lessorChoices:string[]=[...activeLessors.map(l=>l.label),...(form?.lessor&&!activeLessors.some(l=>l.label===form.lessor)?[String(form.lessor)]:[])];
 const actions=(row:unknown)=><div className="programactions">
  {row.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>open(row)}>{t(lang,"p6cb5794a","تعديل المسودة")}</button>}
  {[['submit','draft',t(lang,"pedf29691","إرسال للمراجعة")],['review','submitted',t(lang,"p3b31078d","تأكيد المراجعة")],['approve','reviewed',t(lang,"pf48d0189","اعتماد العقد")]].filter(([p,st])=>canAct(p,row.id)&&(row.state===st||(p==='approve'&&pending(row.id,'approve')))).map(([p,,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:row.id,etag:row.etag})}>{label}</button>)}
  {canSave&&['submitted','reviewed'].includes(row.state)&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:row.id,etag:row.etag})}>{t(lang,"p3d050c54","إعادة للمسودة")}</button>}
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
  {record.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>openSettlement(record.data.contractId,record.data.periodIndex,record)}>{t(lang,"p6cb5794a","تعديل المسودة")}</button>}
  {[['submit','draft',t(lang,"pedf29691","إرسال للمراجعة")],['review','submitted',t(lang,"p3b31078d","تأكيد المراجعة")],['approve','reviewed',t(lang,"p110a1617","اعتماد التسوية")]].filter(([p,st])=>canAct(p,record.id)&&(record.state===st||(p==='approve'&&pending(record.id,'approve')))).map(([p,,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:record.id,etag:record.etag})}>{label}</button>)}
 </div>};
 const settleContract=settleForm?contracts.find((r)=>r.id===settleForm.contractId):null;
 const settlePeriod=settleContract?((status(settleContract)?.settlements||[]) as SettlementPeriodUi[]).find((p)=>String(p.index)===String(settleForm.periodIndex)):null;
 const todayISO=new Date().toISOString().slice(0,10);
 const returnCard=(label:string,value:unknown)=>{
  if(!value)return null;
  return <div className="lease-return"><small>{label}</small><strong>{value.limit===null?t(lang,"p217215b7","غير مسجل"):fmt(value.limit)+t(lang,"p54530a75"," إجمالي")}</strong><span className={'badge '+(value.state==='exceeded'?'overdue':value.state==='due'?'soon':value.state==='ok'?'ok':'unknown')}>{leaseReturnLabels[value.state]||value.state}</span><small>{value.projected===null?t(lang,"p6bf5a046","لا توقع متاح"):t(lang,"pe374d075","متوقع ")+fmt(value.projected)+(value.remaining===null?'':t(lang,"p76146206"," · متبقٍ ")+fmt(value.remaining))}</small></div>;
 };
 return <section className="panel modulepanel leasepanel">
  <div className="sectionhead">
   <div><h2>{t(lang,"pb50013c9","عقود الإيجار واحتياطي الصيانة (MR)")}</h2><p>{t(lang,"pfbddf5ed","تراكم الاحتياطي من دفتر الرحلات، توقع شروط إعادة التسليم، وتسوية كشوف المؤجر بفترات مطابقة لمطالباته.")}</p></div>
   <div className="programactions"><select aria-label={t(lang,"p8d062220","تركيز العقود")} value={focus} onChange={e=>setFocus(e.target.value)} style={{maxWidth:210}}><option value="all">{t(lang,"p1bcaf375","كل العقود")}</option><option value="notice">{t(lang,"pc7f0719d","إشعار إرجاع مفتوح")}</option><option value="settlement">{t(lang,"p905db887","تسوية متأخرة")}</option><option value="claim">{t(lang,"p8015232e","مطالبة غير مطابقة")}</option></select>{canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>open()}><Plus size={16}/> {t(lang,"p7f804d48","عقد إيجار جديد")}</button>}</div>
  </div>
  {message&&<div className="notice" role="status">{message}</div>}
  {error&&!form&&<div className="error" role="alert">{error}</div>}
  <div className="stats lease-stats">
   <div className="stat"><div>{t(lang,"p21b0f709","عقود معتمدة")}<span className="statdot blue"/></div><strong>{fmt(totals.contracts??0)}</strong><small>{t(lang,"p761927f9","ضمن نطاق صلاحياتك")}</small></div>
   <div className="stat"><div>{t(lang,"pb63f8999","إجمالي الاحتياطي المستحق")}<span className="statdot green"/></div><strong>{fmt(totals.accrued)}</strong><small>{t(lang,"p8203b2e9","رصيد MR المتراكم حتى اليوم")}</small></div>
   <div className="stat"><div>{t(lang,"p83bbfe1e","تراكم متوقع حتى الإرجاع")}<span className="statdot amber"/></div><strong>{fmt(totals.additionalToRedelivery)}</strong><small>{totals.projectedAtRedelivery===null?t(lang,"p6bf5a046","لا توقع متاح"):t(lang,"p4fed4042","إجمالي متوقع ")+fmt(totals.projectedAtRedelivery)}</small></div>
   <div className="stat"><div>{t(lang,"p86b6bc2d","تنبيهات شروط الإرجاع")}<span className="statdot red"/></div><strong>{fmt(totals.returnAlerts??0)}</strong><small>{totals.nextRedelivery?t(lang,"p4b35d732","أقرب تسليم: {a} بعد {b} يوم",{a:String(totals.nextRedelivery.aircraft),b:String(fmt(totals.nextRedelivery.days))}):t(lang,"p3efb09f3","لا عقود سارية")}</small></div>
   <div className="stat"><div>{t(lang,"p83b2aecc","فترات تسوية متأخرة")}<span className="statdot red"/></div><strong>{String(settlement.overdue??0).padStart(2,'0')}</strong><small>{t(lang,"p87cc2d7b","من أصل {a} فترة · {b} مسجلة{c}",{a:fmt(settlement.periods??0),b:fmt(settlement.recorded??0),c:settlement.pending?t(lang,"p0dcb1765"," · {a} بانتظار الاعتماد",{a:String(settlement.pending)}):''})}</small></div>
   <div className="stat"><div>{t(lang,"p00273ade","ائتمان مفتوح")}<span className="statdot amber"/></div><strong>{fmt(settlement.outstanding)}</strong><small>{settlement.nextDue?t(lang,"peaac9f91","أقرب استحقاق: {a} · {b}",{a:String(settlement.nextDue.aircraft),b:String(settlement.nextDue.dueDate)}):t(lang,"p59c154cb","لا كشوف معلقة")}{settlement.disputed?t(lang,"pbabad33b"," · {a} مطالبة غير مطابقة",{a:String(settlement.disputed)}):''}</small></div>
  </div>
  {report?.partial&&<div className="notice" role="status">{t(lang,"p59ce53ee","بعض العقود بلا سجل استخدام كافٍ أو بلا افتراض استخدام؛ حقول التوقع تظهر «—» بدل تقدير غير موثوق.")}</div>}
  <div className="tablewrap"><table><thead><tr><th>{t(lang,"p521414b8","العقد / الطائرة")}</th><th>{t(lang,"peeebba5b","المؤجر والنوع")}</th><th>{t(lang,"p9b6a71ce","نافذة الإيجار")}</th><th>{t(lang,"p23fe4084","الاحتياطي المستحق")}</th><th>{t(lang,"p8bea5158","توقع الإرجاع")}</th><th>{t(lang,"pc7ab8660","الإشعار والتسوية")}</th><th>{t(lang,"pd6370401","الحالة")}</th></tr></thead><tbody>
   {visibleContracts.map((row)=>{const s=status(row);return <tr key={row.id}>
    <td><button type="button" className="cellbutton" aria-label={t(lang,"p4bbf53d6","تفاصيل العقد ")+row.code} onClick={()=>setSelected(row.id)}><strong>{row.code}</strong></button><small className="mono">{row.data.reference}</small><small><Plane size={12}/> {s?.aircraft||data.aircraft.find((a:{id:string;name?:string})=>a.id===row.data.aircraftId)?.name||'—'}</small></td>
    <td>{row.data.lessor}<small>{leaseTypes[row.data.leaseType]||row.data.leaseType}</small></td>
    <td><small>{row.data.accrualStart} → {row.data.redeliveryDate}</small><small>{s?t(lang,"pd6b83c34","متبقٍ {a} يوم · {b} رحلة مسجلة",{a:String(fmt(s.daysToRedelivery)),b:String(s.accrual.flights)}):t(lang,"p050abd8f","يلزم اعتماد العقد للحساب")}</small></td>
    <td>{s?<><strong>{fmt(s.totals.accrued)}</strong><small>{s.totals.remainingToCap===null?t(lang,"p02f4b482","بلا سقوف"):t(lang,"p4c646b44","متبقٍ حتى السقف ")+fmt(s.totals.remainingToCap)}</small></>:<span className="badge unknown">{t(lang,"pe1dff3b0","غير معتمد")}</span>}</td>
    <td>{s?<><small>{leaseReturnLabels[s.projection.returnLimits.hours.state]}  {t(lang,"pc4ee7ae5","· ساعات")}</small><small>{leaseReturnLabels[s.projection.returnLimits.cycles.state]}  {t(lang,"pb362e58d","· دورات")}</small></>: '—'}</td>
    <td>{s?<><small className={'badge '+(s.notice.state==='open'?'soon':'unknown')}>{leaseNoticeStates[s.notice.state]}</small><small>{s.settlement.overdue?t(lang,"p39f5513e","{a} فترة تسوية متأخرة",{a:String(s.settlement.overdue)}):t(lang,"p6f16db4e","{a} من {b} فترة مسجلة",{a:String(s.settlement.recorded),b:String(s.settlement.periods)})}</small>{s.settlement.disputed>0&&<small className="badge soon">{s.settlement.disputed}  {t(lang,"p8015232e","مطالبة غير مطابقة")}</small>}</>: '—'}</td>
    <td><span className={'badge '+badgeFor(row.state)}>{t(lang,planningStateLabels[row.state])||row.state}</span>{s&&<small>{leaseStateLabels[s.state]||s.state}</small>}</td>
   </tr>})}
  </tbody></table>
  {!contracts.length&&<div className="empty">{t(lang,"p5610e517","لا توجد عقود إيجار مسجلة. ابدأ بعقد جديد لطائرة متحقق من بطاقتها.")}</div>}
  {!!contracts.length&&!visibleContracts.length&&<div className="empty">{t(lang,"p6fc8a439","لا عقود في هذا التركيز الآن؛ أعد الاختيار إلى «كل العقود».")}</div>}
  </div>
  {active&&<section className="panel planningdetail lease-detail">
   <div className="sectionhead"><div><h2>{active.code} — {active.data.lessor}</h2><p>{leaseTypes[active.data.leaseType]}  {t(lang,"p56394d65","· مرجع {a}",{a:active.data.reference})}</p></div><span className={'badge '+badgeFor(active.state)}>{t(lang,planningStateLabels[active.state])||active.state}</span></div>
   {actions(active)}
   {detail?<>
    <div className="programmeta">
     <div><small>{t(lang,"pbd1c8c01","الطائرة")}</small><strong>{detail.aircraft}</strong></div>
     <div><small>{t(lang,"p2ec6c5c7","نافذة التراكم")}</small><strong>{detail.accrualStart} → {detail.redeliveryDate}</strong></div>
     <div><small>{t(lang,"p3233e463","متبقٍ للإرجاع")}</small><strong>{fmt(detail.daysToRedelivery)}  {t(lang,"pefc446ef","يوم")}</strong><small>{leaseStateLabels[detail.state]}</small></div>
     <div><small>{t(lang,"pe37a146d","مصدر معدل الاستخدام")}</small><strong>{detail.utilization.source==='observed'?t(lang,"p37916d93","رحلات مسجلة"):t(lang,"p5a889629","افتراض العقد")}</strong><small>{fmt(detail.utilization.hoursPerDay)}  {t(lang,"pf7206f06","FH/يوم · {a} FC/يوم",{a:fmt(detail.utilization.cyclesPerDay)})}</small></div>
     <div><small>{t(lang,"pa0dfaa7d","إشعار الإرجاع قبل {a} يومًا",{a:detail.notice.days})}</small><strong>{leaseNoticeStates[detail.notice.state]||detail.notice.state}</strong><small>{t(lang,"pa86aa203","تُفتح النافذة {a}{b}",{a:detail.notice.opensOn,b:detail.notice.state==='upcoming'?t(lang,"p60a1e60a"," · بعد {a} يوم",{a:String(detail.notice.daysToOpen)}):''})}</small></div>
    </div>
    <div className="tablewrap"><table><thead><tr><th>{t(lang,"p81cf467c","البند")}</th><th>{t(lang,"pb92d8199","الأساس")}</th><th>{t(lang,"p4159f7f1","المعدل")}</th><th>{t(lang,"peb914a30","افتتاحي")}</th><th>{t(lang,"p4d85ce79","مستحق اليوم")}</th><th>{t(lang,"pbb09c6a6","السقف / المتبقي")}</th><th>{t(lang,"pb24df67b","متوقع عند الإرجاع")}</th><th>{t(lang,"p53b73f68","إضافة متوقعة")}</th></tr></thead><tbody>
     {detail.reserves.map((r:unknown)=><tr key={r.code}><td><strong className="mono">{r.code}</strong>{r.capped&&<small className="badge soon">{t(lang,"p812c64c4","بلغ السقف")}</small>}</td><td>{basisLabel(r.basis)}</td><td>{fmt(r.rate)}</td><td>{fmt(r.openingBalance)}</td><td><strong>{fmt(r.accrued)}</strong></td><td>{r.cap>0?<><small>{fmt(r.cap)}</small><small>{t(lang,"p57406ccd","متبقٍ {a}",{a:fmt(r.remainingToCap)})}</small></>:t(lang,"p2beee240","بلا سقف")}</td><td>{fmt(r.projectedAtRedelivery)}</td><td>{fmt(r.additionalToRedelivery)}</td></tr>)}
    </tbody></table></div>
    <div className="lease-returngrid">
     <div className="lease-accrual"><small>{t(lang,"p0bbbd9a3","زمن الطيران المسجل داخل النافذة")}</small><strong>{fmt(detail.accrual.hours)} FH · {fmt(detail.accrual.cycles)} FC</strong><small>{detail.accrual.flights}  {t(lang,"pc6f76380","رحلة · {a} يومًا · {b} شهرًا كاملًا للاحتساب الشهري",{a:detail.accrual.windowDays,b:detail.accrual.months})}</small></div>
     {returnCard(t(lang,"p944ce165","حد الإرجاع — الساعات"),detail.projection.returnLimits.hours)}
     {returnCard(t(lang,"p082dd0d3","حد الإرجاع — الدورات"),detail.projection.returnLimits.cycles)}
    </div>
    <div className="lease-settlement">
     <h3>{t(lang,"p3a4f8e5f","تسويات احتياطي الصيانة — دورة {a}",{a:leaseSettlementCycles[active.data.settlementCycle||'monthly']})}</h3>
     <p className="hint">{t(lang,"pbde39100","تُسجل بعد نهاية الفترة، وتُطابق مطالبة المؤجر مع المستحق المحسوب من دفتر الرحلات (سماحية {a}% أو وحدة واحدة). المطالبات المعتمدة {b} · ائتمان مفتوح {c} · فروق غير مطابقة {d}.",{a:leaseClaimTolerancePct,b:fmt(detail.settlement.claimed),c:fmt(detail.settlement.outstanding),d:fmt(detail.settlement.disputed)})}</p>
     <div className="tablewrap"><table><thead><tr><th>{t(lang,"p42cd7d14","الفترة")}</th><th>{t(lang,"pc4c933e2","استحقاق الفترة")}</th><th>{t(lang,"p3ee81dbb","الاستحقاق")}</th><th>{t(lang,"p48465dae","كشف المؤجر")}</th><th>{t(lang,"pb06d8810","الفرق والائتمان")}</th><th>{t(lang,"pd6370401","الحالة")}</th><th>{t(lang,"p1cba3af7","إجراء")}</th></tr></thead><tbody>
      {detail.settlements.map((p:SettlementPeriodUi)=><tr key={p.index}>
       <td><strong>#{p.index+1}</strong><small>{p.label}</small></td>
       <td><strong>{fmt(p.accrued)}</strong><small>{fmt(p.accrual.hours)} FH · {fmt(p.accrual.cycles)} FC{p.accrual.months?t(lang,"p2ff693d9"," · {a} شهر",{a:String(p.accrual.months)}):''}</small></td>
       <td><small>{p.dueDate}</small>{p.state==='overdue'&&<small className="badge overdue">{t(lang,"p6c9994ae","فات موعد السداد")}</small>}</td>
       <td>{p.settlement?<><strong>{p.settlement.statementReference}</strong><small>{p.settlement.statementDate}  {t(lang,"p4dd3dcb8","· مطالبة {a} · ائتمان {b}",{a:fmt(p.settlement.claimed),b:fmt(p.settlement.credited)})}</small></>:<span className="badge unknown">{t(lang,"pd28a5c84","لم يُسجل")}</span>}</td>
       <td>{p.settlement?<><strong>{fmt(p.settlement.variance)}</strong><small className={'badge '+(p.settlement.claimState==='matched'?'ok':p.settlement.claimState==='unverified'?'unknown':'soon')}>{leaseClaimStates[p.settlement.claimState]||p.settlement.claimState}</small><small>{leaseCreditStates[p.settlement.creditState]||p.settlement.creditState}{p.settlement.outstanding?t(lang,"p76146206"," · متبقٍ ")+fmt(p.settlement.outstanding):''}</small></>: '—'}</td>
       <td><span className={'badge '+(p.state==='overdue'?'overdue':p.state==='due'||p.state==='pending'?'soon':p.state==='recorded'?'ok':'unknown')}>{leaseSettlementStates[p.state]||p.state}</span></td>
       <td>{p.settlement?settlementActions(p):p.elapsed&&canSave?<button type="button" className="secondary" disabled={busy} onClick={()=>openSettlement(active.id,p.index)}>{t(lang,"p67c8f41d","تسجيل كشف المؤجر")}</button>:<small className="hint">{t(lang,"pc61ac449","بعد {a}",{a:p.to})}</small>}</td>
      </tr>)}
     </tbody></table></div>
    </div>
    <ul className="hint lease-assumptions">{detail.assumptions.map((line:string,i:number)=><li key={i}>{line}</li>)}</ul>
    <EvidenceList rows={active.data.evidenceSnapshot||[]}/>
    {!!(active.data.attachments||[]).length&&<div className="lease-attachments-saved"><h4>{t(lang,"pb6cbdc87","مرفقات العقد")}</h4><ul className="lease-attachment-list">{(active.data.attachments||[]).map((a: {versionId:string;name:string;size:number;categoryName?:string},i:number)=><li key={a.versionId||i} className="lease-attachment-item saved"><FileText size={13}/>{a.categoryName&&<strong className="lease-attachment-cat">{a.categoryName} — </strong>}<a href={'/api/documents?version='+encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer">{a.name}</a><span className="lease-attachment-size">{(Number(a.size)/1024).toFixed(1)}  {t(lang,"p2b0b09b4","كيلوبايت")}</span></li>)}</ul></div>}
   </>:<div className="notice">{t(lang,"pe6361274","يبدأ حساب الاحتياطي وتوقع الإرجاع بعد اعتماد العقد.")}</div>}
  </section>}
  {form&&<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={t(lang,"p37a940ca","عقد إيجار طائرة")}>
   <div className="sectionhead"><h2>{form.id?t(lang,"p0ed84ba0","تعديل عقد الإيجار"):t(lang,"p7f804d48","عقد إيجار جديد")}</h2><button type="button" className="iconbutton" disabled={busy} onClick={()=>setForm(null)} aria-label={t(lang,"p5bf826c5","إغلاق")}><X/></button></div>
   <form onSubmit={save}>
    <fieldset className="formfieldset" disabled={busy}>
     <div className="lease-form-body">
      {error&&<div className="error" role="alert">{error}</div>}
      {!activeLessors.length&&<div className="notice" role="status">{t(lang,"p7ba62718","لا توجد جهات مؤجرة مفعّلة في الإعدادات؛ فعّل جهة من «الإعدادات ← تهيئة النظام ← الجهات المؤجرة» قبل إنشاء عقد جديد.")}</div>}
      <div className="lease-form-section">
       <h3>{t(lang,"p57837eda","أطراف العقد ومرجعيته")}</h3>
       <div className="formgrid">
        <label>{t(lang,"pbd1c8c01","الطائرة")}<select required value={form.aircraftId} disabled={!!form.id} onChange={e=>setForm({...form,aircraftId:e.target.value})}><option value="">{t(lang,"pbfb9bd45","اختر…")}</option>{data.aircraft.map((a:unknown)=><option key={a.id} value={a.id}>{a.data.name}</option>)}</select></label>
        <label>{t(lang,"pc8420520","الجهة المؤجرة")}<select required value={form.lessor||''} onChange={e=>setForm({...form,lessor:e.target.value})}><option value="">{t(lang,"pbfb9bd45","اختر…")}</option>{lessorChoices.map((label:string)=><option key={label} value={label}>{label}{activeLessors.some(l=>l.label===label)?'':t(lang,"p6d8c3356"," — معطّلة في الإعدادات")}</option>)}</select><small className="hint">{t(lang,"pf4133f79","تُدار القائمة من الإعدادات ← تهيئة النظام ← الجهات المؤجرة.")}</small></label>
        <label>{t(lang,"p5761b7e4","مرجع العقد")}<input required maxLength={100} readOnly={!!form.id} value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})}/></label>
        <label>{t(lang,"p0060869e","نوع الإيجار")}<select value={form.leaseType} onChange={e=>setForm({...form,leaseType:e.target.value})}>{Object.entries(leaseTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>{t(lang,"pf9e22c86","تاريخ توقيع العقد")}<input type="date" value={form.contractDate||''} min="1900-01-01" onChange={e=>setForm({...form,contractDate:e.target.value})}/><small className="hint">{t(lang,"p59b88092","اختياري — تاريخ توقيع العقد الأصلي للتوثيق.")}</small></label>
        <label>{t(lang,"p1969e23a","مرجع برنامج الصيانة المعتمد (AMP)")}<input maxLength={100} value={form.ampReference||''} onChange={e=>setForm({...form,ampReference:e.target.value})}/><small className="hint">{t(lang,"p7623db96","البرنامج الساري على الطائرة وقت التسليم.")}</small></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"p999ae582","نافذة الإيجار والاستخدام المتوقع")}</h3>
       <div className="formgrid">
        <label>{t(lang,"pcb261d85","بداية تراكم الاحتياطي")}<input type="date" required value={form.accrualStart} onChange={e=>setForm({...form,accrualStart:e.target.value})}/></label>
        <label>{t(lang,"p83abe489","تاريخ إعادة التسليم")}<input type="date" required value={form.redeliveryDate} onChange={e=>setForm({...form,redeliveryDate:e.target.value})}/></label>
        <label>{t(lang,"p91333ce2","ساعات الاستخدام اليومية المتوقعة FH")}<input type="number" min={0} max={24} step="any" value={form.plannedUtilization?.hoursPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,hoursPerDay:e.target.value}})}/><small className="hint">{t(lang,"pbf32006f","تُستخدم للتوقع عندما لا يوجد سجل رحلات كافٍ.")}</small></label>
        <label>{t(lang,"pc104c58c","دورات الاستخدام اليومية المتوقعة FC")}<input type="number" min={0} max={1000} step="any" value={form.plannedUtilization?.cyclesPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,cyclesPerDay:e.target.value}})}/></label>
        <label>{t(lang,"p9b4781c8","دورية تسوية كشف الاحتياطي")}<select value={form.settlementCycle||'monthly'} onChange={e=>setForm({...form,settlementCycle:e.target.value})}>{Object.entries(leaseSettlementCycles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><small className="hint">{t(lang,"p4eb0f40b","وتيرة استلام كشف الاحتياطي وتسويته مع المؤجر.")}</small></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"pcbf7cc7d","حدود إعادة التسليم وشروطها")}</h3>
       <div className="formgrid">
        <label>{t(lang,"p8f521118","حد إعادة التسليم — ساعات الطائرة")}<input type="number" min={1} step="any" value={form.returnLimits?.hours??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,hours:e.target.value}})} placeholder={t(lang,"pa40192c1","اتركه فارغًا إن لم يُسجل")}/></label>
        <label>{t(lang,"pbd255dda","حد إعادة التسليم — دورات الطائرة")}<input type="number" min={1} step="any" value={form.returnLimits?.cycles??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,cycles:e.target.value}})} placeholder={t(lang,"pa40192c1","اتركه فارغًا إن لم يُسجل")}/></label>
        <label>{t(lang,"p71655fa0","مهلة إشعار الإرجاع قبل التسليم")}<input type="number" required min={1} max={365} step={1} value={form.returnNoticeDays??'90'} onChange={e=>setForm({...form,returnNoticeDays:e.target.value})}/><small className="hint">{t(lang,"p5fde4a06","بالأيام — تُستخدم للتنبيه قبل موعد إعادة التسليم.")}</small></label>
        <label>{t(lang,"p7b548eb1","مكان إعادة التسليم")}<input maxLength={100} value={form.redeliveryLocation||''} onChange={e=>setForm({...form,redeliveryLocation:e.target.value})} placeholder={t(lang,"p16d4986a","مطار أو منشأة الإرجاع (اختياري)")}/></label>
       </div>
       <div className="lease-returnconditions">{(leaseReturnConditions||[]).map(c=><label key={c.code}><input type="checkbox" checked={(form.returnConditions||[]).includes(c.code)} onChange={e=>condition(c.code,e.target.checked)}/>{c.label}</label>)}</div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"p806114d8","بنود احتياطي الصيانة — حتى {a} بنود",{a:maxLeaseReserves})}</h3>
       <div className="tablewrap"><table><thead><tr><th>{t(lang,"p9c64331d","الرمز")}</th><th>{t(lang,"pb92d8199","الأساس")}</th><th>{t(lang,"p21abcc01","المعدل لكل وحدة")}</th><th>{t(lang,"pf47e8bd9","السقف (0 = بلا سقف)")}</th><th>{t(lang,"p4dc348ae","رصيد افتتاحي")}</th><th></th></tr></thead><tbody>
        {form.reserves.map((r:unknown,i:number)=><tr key={i}>
         <td><input required maxLength={60} value={r.code} onChange={e=>reserve(i,'code',e.target.value.toUpperCase())}/></td>
         <td><select aria-label={t(lang,"p73ca0fa4","أساس احتساب البند ")+(i+1)} value={r.basis} onChange={e=>reserve(i,'basis',e.target.value)}>{Object.entries(leaseReserveBases).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></td>
         <td><input type="number" required min={0} step="any" aria-label={t(lang,"p31c3fcfd","معدل البند ")+(i+1)} value={r.rate} onChange={e=>reserve(i,'rate',e.target.value)}/></td>
         <td><input type="number" min={0} step="any" aria-label={t(lang,"p19985227","سقف البند ")+(i+1)} value={r.cap} onChange={e=>reserve(i,'cap',e.target.value)}/></td>
         <td><input type="number" min={0} step="any" aria-label={t(lang,"p0d535db0","الرصيد الافتتاحي للبند ")+(i+1)} value={r.openingBalance} onChange={e=>reserve(i,'openingBalance',e.target.value)}/></td>
         <td>{form.reserves.length>1&&<button type="button" className="iconbutton" aria-label={t(lang,"p3d324578","حذف البند")} onClick={()=>setForm({...form,reserves:form.reserves.filter((_:unknown,j:number)=>j!==i)})}><Trash2 size={15}/></button>}</td>
        </tr>)}
       </tbody></table></div>
       {form.reserves.length<maxLeaseReserves&&<button type="button" className="secondary" onClick={()=>setForm({...form,reserves:[...form.reserves,{code:'',basis:'flight_hour',rate:'',cap:'',openingBalance:''}]})}><Plus size={15}/> {t(lang,"pdf1f6b31","إضافة بند")}</button>}
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"p34a92f34","المستندات والملاحظات")}</h3>
              <div className="formgrid">
        <label className="cert-notes">{t(lang,"p48065634","ملاحظات")}<textarea rows={3} maxLength={2000} value={form.notes??''} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
       </div>
              <div className="lease-attachments">
        <div className="lease-attachments-head"><h4>{t(lang,"pd2dd7c75","مرفقات عقد الإيجار — تصنيفات مُعرّفة")}</h4><small className="hint">{t(lang,"p2dbd7143","لكل تصنيف مرفق واحد (اختياري). القيود (امتداد/حجم) لكل تصنيف تُعرّف من الإعدادات ← تهيئة النظام ← تصنيفات المرفقات.")}</small></div>
        {attachmentCategories.filter(c=>c.active!==false).length===0&&(
         <div className="lease-attachments-empty" role="status">
          <Paperclip size={18}/>
          <div><strong>{t(lang,"pdc006db2","لا توجد تصنيفات مرفقات مفعّلة لهذا النموذج.")}</strong><small className="hint">{t(lang,"p634f09d0","أضفها من «الإعدادات ← تهيئة النظام ← تصنيفات المرفقات» (اختياري). يمكن حفظ العقد بدون مرفقات.")}</small></div>
         </div>
        )}
        <div className="lease-category-grid" role="list">
         {attachmentCategories.filter(c=>c.active!==false).map((cat:AttachmentCategoryItem)=>{
          const existing=(form.attachments||[]).find((a:unknown)=>a.categoryId===cat.id);
          const pendingIndex=leaseFileCategories.findIndex((cid:string)=>cid===cat.id);
          const pendingFile=pendingIndex>=0?leaseFiles[pendingIndex]:null;
          const rowError=leaseCategoryErrors[cat.id];
          const state=existing&&!pendingFile?'saved':pendingFile?'pending':'empty';
          const handleFile=(f:File|null,replace:boolean)=>{
           if(!f)return;
           const err=attachmentCategoryFileError(cat,f.name,f.size);
           if(err){setLeaseCategoryErrors(prev=>({...prev,[cat.id]:err}));return;}
           setLeaseCategoryErrors(prev=>{const next={...prev};delete next[cat.id];return next;});
           if(existing&&replace)setForm({...form,attachments:(form.attachments||[]).filter((a:unknown)=>a.versionId!==existing.versionId)});
           setLeaseFiles(prev=>[...prev,f]);
           setLeaseFileCategories(prev=>[...prev,cat.id]);
          };
          return <div key={cat.id} className={'lease-cat-card lease-cat-'+state} role="listitem">
           <div className="lease-cat-head">
            <strong className="lease-cat-label">{cat.label}</strong>
            <span className={'lease-cat-badge lease-cat-badge-'+state}>{state==='saved'?t(lang,"p15f0f9de","محفوظ"):state==='pending'?t(lang,"pd6e7dcde","معلّق"):t(lang,"p26614bfb","فارغ")}</span>
           </div>
           <small className="lease-cat-constraints">{cat.extensions.join(', ')}  {t(lang,"pce46c05a","· حد {a} م.ب.",{a:cat.maxSizeMB})}</small>
           {rowError&&<small className="lease-cat-error" role="alert">{rowError}</small>}
           {(existing&&!pendingFile)&&<div className="lease-cat-saved"><FileText size={13}/><a href={'/api/documents?version='+encodeURIComponent(existing.versionId)} target="_blank" rel="noreferrer">{existing.name}</a><span className="lease-attachment-size">{(Number(existing.size)/1024).toFixed(1)}  {t(lang,"pb82f53db","ك.ب.")}</span><button type="button" className="iconbutton" aria-label={t(lang,"p7a7b225d","إزالة المرفق")} onClick={()=>setForm({...form,attachments:(form.attachments||[]).filter((a:unknown)=>a.versionId!==existing.versionId)})}><X size={13}/></button></div>}
           {pendingFile&&<div className="lease-cat-pending"><FileText size={13}/><span className="lease-attachment-name">{pendingFile.name}</span><span className="lease-attachment-size">{(pendingFile.size/1024).toFixed(1)}  {t(lang,"pb82f53db","ك.ب.")}</span><button type="button" className="iconbutton" aria-label={t(lang,"p705993e9","إزالة الملف")} onClick={()=>{const idx=pendingIndex;setLeaseFiles(prev=>prev.filter((_,j)=>j!==idx));setLeaseFileCategories(prev=>prev.filter((_,j)=>j!==idx))}}><X size={13}/></button></div>}
           <div className="lease-cat-actions">
            {state==='empty'&&<label className="secondary lease-upload-btn"><input type="file" accept={attachmentAcceptString(cat)} onChange={e=>{handleFile(e.target.files?.[0]??null,false);e.currentTarget.value=''}} aria-label={t(lang,"p2abab5b9","رفع ")+cat.label}/><Upload size={14}/> {t(lang,"pb3241849","رفع")}</label>}
            {state!=='empty'&&<label className="secondary lease-upload-btn"><input type="file" accept={attachmentAcceptString(cat)} onChange={e=>{handleFile(e.target.files?.[0]??null,true);e.currentTarget.value=''}} aria-label={t(lang,"p69eea157","استبدال ")+cat.label}/><Upload size={14}/> {t(lang,"pb5ce96d4","استبدال")}</label>}
           </div>
          </div>;
         })}
        </div>
        {!!(form.attachments||[]).filter((a:unknown)=>!a.categoryId).length&&(
         <div className="lease-attachments-legacy">
          <small className="hint">{t(lang,"p51f9999b","مرفقات بدون تصنيف (قديمة):")}</small>
          <ul className="lease-attachment-list">{(form.attachments||[]).filter((a:unknown)=>!a.categoryId).map((a: {versionId:string;name:string;size:number},i:number)=><li key={a.versionId||i} className="lease-attachment-item saved"><FileText size={13}/><a href={'/api/documents?version='+encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer">{a.name}</a><span className="lease-attachment-size">{(Number(a.size)/1024).toFixed(1)}  {t(lang,"p2b0b09b4","كيلوبايت")}</span><button type="button" className="iconbutton" aria-label={t(lang,"p9c45b24d","إزالة المرفق المحفوظ")} onClick={()=>setForm({...form,attachments:(form.attachments||[]).filter((x:unknown)=>x.versionId!==a.versionId)})}><X size={13}/></button></li>)}</ul>
         </div>
        )}
       </div>
       <div className="hint" style={{display:'flex',gap:16,flexWrap:'wrap',marginTop:12}}><span><Wallet size={13}/> {t(lang,"p3dd140b3","الرصيد الافتتاحي يمثل تراكمًا سابقًا أُدخل يدويًا.")}</span><span><Gauge size={13}/> {t(lang,"p3a6298b4","التراكم اللاحق من دفتر الرحلات المسجل.")}</span><span><CalendarClock size={13}/> {t(lang,"p7f1d3745","التوقع حتى تاريخ إعادة التسليم.")}</span></div>
      </div>
     </div>
    </fieldset>
    <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?t(lang,"p97f917e1","جارٍ الحفظ…"):t(lang,"p76bbdf87","حفظ المسودة")}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setForm(null)}>{t(lang,"pe776b020","إلغاء")}</button></div>
   </form>
  </section></div>}
  {settleForm&&<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={t(lang,"p2a49b90c","تسوية احتياطي الصيانة مع كشف المؤجر")}>
   <div className="sectionhead"><div><h2>{t(lang,"pa95e3764","كشف المؤجر — {a}",{a:settleContract?settleContract.code:'—'})}</h2><p>{settleContract?settleContract.data.lessor+t(lang,"p5d46dbb8"," · دورة ")+leaseSettlementCycles[settleContract.data.settlementCycle||'monthly']:'—'}{settlePeriod?t(lang,"pad9564d6"," · الفترة #")+(settlePeriod.index+1)+' ('+settlePeriod.label+')':''}</p></div><button type="button" className="iconbutton" aria-label={t(lang,"p5bf826c5","إغلاق")} onClick={()=>{setSettleForm(null);setError('')}}><X size={18}/></button></div>
   <form onSubmit={saveSettlement}>
    <fieldset disabled={busy}>
     {error&&<div className="error" role="alert">{error}</div>}
     <div className="lease-form-section"><h3>{t(lang,"p87447ed7","الفترة والمطالبة")}</h3><div className="formgrid">
      <label>{t(lang,"pd0312e58","مرجع كشف المؤجر")}<input required maxLength={100} value={settleForm.statementReference||''} onChange={e=>setSettleForm({...settleForm,statementReference:e.target.value})} placeholder={t(lang,"p47432a99","رقم الكشف أو الفاتورة")}/></label>
      <label>{t(lang,"p47d4dce8","تاريخ كشف المؤجر")}<input type="date" required min={settlePeriod?.from||''} max={todayISO} value={settleForm.statementDate||''} onChange={e=>setSettleForm({...settleForm,statementDate:e.target.value})}/></label>
      <label>{t(lang,"p4d61f723","المبلغ المطالب به في الكشف")}<input type="number" required min={0} step="any" value={settleForm.claimed??''} onChange={e=>setSettleForm({...settleForm,claimed:e.target.value})}/></label>
      <label>{t(lang,"p76b24c79","الائتمان المسجل من المؤجر")}<input type="number" min={0} step="any" value={settleForm.credited??''} onChange={e=>setSettleForm({...settleForm,credited:e.target.value})} placeholder={t(lang,"p0e0beae4","اتركه فارغًا قبل وصول الائتمان")}/></label>
      <label>{t(lang,"pede5fb98","المستحق المحسوب من دفتر الرحلات")}<input readOnly value={settlePeriod?fmt(settlePeriod.accrued):'—'}/><small className="hint">{t(lang,"pec67cd6a","تُعلن المقارنة الفرق عند الاعتماد (سماحية {a}% أو وحدة).",{a:leaseClaimTolerancePct})}</small></label>
      <label>{t(lang,"p17d85a3e","فترة التسوية")}<input readOnly value={settlePeriod?'#'+(settlePeriod.index+1)+' · '+settlePeriod.label:'—'}/><small className="hint">{t(lang,"pb372a0c2","تُشتق من دورة العقد ولا تتغير بعد الحفظ؛ وتُسجل بعد نهاية الفترة فقط.")}</small></label>
     </div></div>
     <div className="lease-form-section"><h3>{t(lang,"p58f5d77a","الدليل والملاحظات")}</h3><div className="formgrid">
      <label>{t(lang,"p7986b912","كشف المؤجر المنشور — مطلوب للاعتماد")}<select multiple value={settleForm.evidenceVersionIds||[]} onChange={e=>setSettleForm({...settleForm,evidenceVersionIds:Array.from(e.target.selectedOptions).map(o=>o.value)})}>{(data.evidence||[]).map((v:unknown)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select><small className="hint">{t(lang,"pfce851f3","كما في بقية السجلات المتحكمة: لا اعتماد بلا دليل منشور.")}</small></label>
      <label className="cert-notes">{t(lang,"p48065634","ملاحظات")}<textarea rows={3} maxLength={1000} value={settleForm.note||''} onChange={e=>setSettleForm({...settleForm,note:e.target.value})}/></label>
     </div></div>
    </fieldset>
    <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?t(lang,"p97f917e1","جارٍ الحفظ…"):t(lang,"p76bbdf87","حفظ المسودة")}</button><button type="button" className="secondary" disabled={busy} onClick={()=>{setSettleForm(null);setError('')}}>{t(lang,"pe776b020","إلغاء")}</button></div>
   </form>
  </section></div>}
 </section>;
}
