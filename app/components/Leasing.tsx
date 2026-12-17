'use client';


import {useLanguage} from './LanguageProvider';


import { t, tr, currentLang , type Lang} from '../../lib/i18n';


import {useEffect,useState,type FormEvent} from 'react';


import {apiFetch} from '../client-fetch';


import {Plus,X,Trash2,Plane,Wallet,Gauge,CalendarClock,Upload,FileText,Paperclip,Download} from 'lucide-react';


import {leaseTypes,leaseReserveBases,leaseStateLabels,leaseReturnLabels,maxLeaseReserves,leaseFormDefaults,leaseSettlementCycles,leaseReturnConditions,leaseSettlementDefaults,leaseSettlementStates,leaseClaimStates,leaseCreditStates,leaseNoticeStates,leaseClaimTolerancePct} from '../../lib/lease-view';


import {planningStateLabels} from '../../lib/planning';


import {lessorItemsFromSetting,type LessorItem} from '../../lib/lessors';
import {redeliveryDeductionCodes,redeliveryCreditCodes} from '../../lib/redelivery-settlement';


import {attachmentCategoriesFromSetting,type AttachmentCategoryItem,attachmentCategoryFileError,attachmentAcceptString} from '../../lib/attachment-categories';


import {EvidenceList} from './OperationalForm';
import {LeasingReserveModal} from './LeasingReserveModal';
import {LeasingRedeliveryModal} from './LeasingRedeliveryModal';
import {LeasingSettlementModal} from './LeasingSettlementModal';
import {LeasingContractDetail} from './LeasingContractDetail';
import {LeasingContractList} from './LeasingContractList';
import {LeasingContractFormModal} from './LeasingContractFormModal';
import {LeasingPaymentModal} from './LeasingPaymentModal';


import {useApprovalAccess,usePendingApproval} from './ApprovalAccess';





const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return 'â€”';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'â€”'};


const basisLabel=(b:string)=>leaseReserveBases[b]||b;


const badgeFor=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':state==='submitted'||state==='reviewed'?'soon':state==='rejected'?'overdue':'unknown';


const conditionOrder=(lang: Lang,code:string)=>leaseReturnConditions.findIndex(c=>c.code===code);


type SettlementUiRow={id:string;state?:string;etag?:string;data:{contractId:string;periodIndex:number|string;claimed?:number|string;credited?:number|string;statementReference?:string;statementDate?:string;evidenceVersionIds?:string[];note?:string}};


type SettlementPeriodUi={index:number;label:string;from:string;to:string;dueDate:string;state:string;elapsed:boolean;accrued:number;accrual:{hours:number;cycles:number;months:number};settlement?:{id?:string;statementReference?:string;statementDate?:string;claimed?:number;credited?:number;variance?:number;outstanding?:number;claimState:string;creditState:string}|null};


type SettlementSummaryUi={overdue?:number;periods?:number;recorded?:number;pending?:number;outstanding?:number;disputed?:number;nextDue?:{aircraft?:string;dueDate?:string}|null};


type ControlPayload={error?:string;items?:SettlementUiRow[]};


type SettingsPayload={error?:string;settings?:{kind:string;code:string;data?:{items?:any}}[]};


type LeasingPayload={error?:string;partial?:boolean;contracts?:any[];totals?:Record<string,any>;settlement?:SettlementSummaryUi};





export default function Leasing({permissions,onChanged}:{permissions:string[],onChanged?:()=>Promise<void>}){const {lang}=useLanguage();


 const can=(p:string)=>permissions.includes(p),canAct=useApprovalAccess(permissions),pending=usePendingApproval();


 const [data,setData]=useState<any>({items:[],aircraft:[],total:0}),[report,setReport]=useState<any>({contracts:[],totals:{},settlement:{}}),[lessors,setLessors]=useState<LessorItem[]>([]),[attachmentCategories,setAttachmentCategories]=useState<AttachmentCategoryItem[]>([]),[selected,setSelected]=useState<string|null>(null),[form,setForm]=useState<any>(null),[settleForm,setSettleForm]=useState<any>(null),[focus,setFocus]=useState('all'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');


 const [leaseFileCategories,setLeaseFileCategories]=useState<string[]>([]);


 const [leaseCategoryErrors,setLeaseCategoryErrors]=useState<Record<string,string>>({});


 const [settlementRows,setSettlementRows]=useState<SettlementUiRow[]>([]);


 const [leaseFiles,setLeaseFiles]=useState<File[]>([]);


 const [componentReserves,setComponentReserves]=useState<any>({items:[],totals:{}});


 const [crForm,setCrForm]=useState<any>(null);


 const [redeliverySettlements,setRedeliverySettlements]=useState<any>({items:[],totals:{}});


 const [rdForm,setRdForm]=useState<any>(null);


 const [planningComponents,setPlanningComponents]=useState<any[]>([]);


 const [payForm,setPayForm]=useState<any>(null);


 async function load(){


  const [control,statements,leasing,settings,cr,rd,planning]=await Promise.all([apiFetch('/api/control?kind=lease_contract'),apiFetch('/api/control?kind=lease_settlement'),apiFetch('/api/leasing'),apiFetch('/api/settings'),apiFetch('/api/component-reserves'),apiFetch('/api/redelivery-settlements'),apiFetch('/api/planning')]);


  const loaded=await Promise.all([control.json(),statements.json(),leasing.json(),settings.json(),cr.json(),rd.json(),planning.json()]);


  const [c,st,l,s,crd,rdd,pl]=loaded as [ControlPayload,ControlPayload,LeasingPayload,SettingsPayload,any,any,any];


  if(!control.ok)throw Error(c.error);if(!statements.ok)throw Error(st.error);if(!leasing.ok)throw Error(l.error);if(!settings.ok)throw Error(s.error);if(!cr.ok)throw Error(crd.error);if(!rd.ok)throw Error(rdd.error);if(!planning.ok)throw Error(pl.error||'planning');


  setData(c);setReport(l);setSettlementRows(st.items||[]);setComponentReserves(crd||{items:[],totals:{}});setRedeliverySettlements(rdd||{items:[],totals:{}});setPlanningComponents(Array.isArray(pl.components)?pl.components:[]);setLessors(lessorItemsFromSetting((s.settings||[]).find((x:{kind:string,code:string})=>x.kind==='lessors'&&x.code==='list')));


  const acSetting=(s.settings||[]).find((x:{kind:string,code:string})=>x.kind==='attachment_categories'&&(x.code==='lease_contract'||x.code==='list'));


  setAttachmentCategories(attachmentCategoriesFromSetting(acSetting));


  return l;


 }


 useEffect(()=>{load().catch(e=>setError(e.message))},[]);


 async function reload(){await load();await onChanged?.()}


 async function request(body:any){const lang=currentLang();


  setBusy(true);setError('');setMessage('');


  try{const isFd=body instanceof FormData;const r=await apiFetch('/api/control',isFd?{method:'POST',body}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();if(!r.ok)throw Error(j.error);await reload();setMessage(t(lang, "pcc1ceb87", "طھظ… ط­ظپط¸ ط§ظ„ط¥ط¬ط±ط§ط، ظˆطھط³ط¬ظٹظ„ظ‡ ظپظٹ ط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚."));return j}


  catch(e:any){setError(e.message);return null}finally{setBusy(false)}


 }


 async function open(row?:any){


  setError('');setMessage('');  setLeaseFiles([]);setLeaseFileCategories([]);setLeaseCategoryErrors({});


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


 function condition(code:string,on:boolean){const current:string[]=form.returnConditions||[];setForm({...form,returnConditions:(on?[...current.filter(c=>c!==code),code]:current.filter(c=>c!==code)).sort((a,b)=>conditionOrder(lang,a)-conditionOrder(lang,b))})}


 async function save(e:any){const lang=currentLang();


  e.preventDefault();


  if(!form.reserves.length){setError(t(lang, "p7d56ecc3", "ط£ط¶ظپ ط¨ظ†ط¯ظ‹ط§ ط§ط­طھظٹط§ط·ظٹظ‹ط§ ظˆط§ط­ط¯ظ‹ط§ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„"));return}


  const keptAttachments=Array.isArray(form.attachments)?form.attachments:[];


  const payload={action:'save',kind:'lease_contract',id:form.id,etag:form.etag,data:{...form,attachments:keptAttachments}};


  let body:any=payload;


  if(leaseFiles.length){


   const fd=new FormData();


   fd.append('payload',JSON.stringify(payload));


   leaseFiles.forEach((f,i)=>{fd.append('file',f,f.name);fd.append('fileCategory',leaseFileCategories[i]||'');});


   body=fd;


  }


  const j=await request(body);


  if(j){setForm(null);setSelected(j.id);setReport(null);setLeaseFiles([]);setLeaseFileCategories([]);await load()}


 }


 // طھط³ظˆظٹط© ظƒط´ظپ ط§ظ„ظ…ط¤ط¬ط±: ط³ط¬ظ„ ظ…ط³طھظ‚ظ„ ظ…ط¹طھظ…ط¯طŒ ظ„ط§ ظٹط¹ط¯ظ‘ظ„ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¹ظ‚ط¯ ظˆظ„ط§ ط¯ظپطھط± ط§ظ„ط±ط­ظ„ط§طھ.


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


 // ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…ط¤ط¬ط±ط© ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ: ط§ظ„ظ…ظپط¹ظ‘ظ„ط© ظپظ‚ط· ظ‚ط§ط¨ظ„ط© ظ„ظ„ط§ط®طھظٹط§ط±طŒ ظˆطھظڈط¶ط§ظپ طھط³ظ…ظٹط© ط§ظ„ط³ط¬ظ„


 // ط§ظ„ظ…ط­ظپظˆط¸ط© ط¥ظ† ظ„ظ… طھط¹ط¯ ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط© (ط¹ظ‚ط¯ ظ‚ط¯ظٹظ… ط£ظˆ ط¬ظ‡ط© ط¹ظڈط·ظ‘ظ„طھ) ظپظ„ط§ طھظ†ظƒط³ط± ظ‚ظٹظ…ط© ط§ظ„ط¹ظ‚ط¯.


 const activeLessors:LessorItem[]=lessors.filter(l=>l.active!==false);


 const lessorChoices:string[]=[...activeLessors.map(l=>l.label),...(form?.lessor&&!activeLessors.some(l=>l.label===form.lessor)?[String(form.lessor)]:[])];


 const actions=(row:any)=><div className="programactions">


  {row.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>open(row)}>{t(lang, "p792b8675", "طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³ظˆط¯ط©")}</button>}


  {[['submit','draft',t(lang, "p5697d43a", "ط¥ط±ط³ط§ظ„ ظ„ظ„ظ…ط±ط§ط¬ط¹ط©")],['review','submitted',t(lang, "p608c8a2e", "طھط£ظƒظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط©")],['approve','reviewed',t(lang, "pbf648e11", "ط§ط¹طھظ…ط§ط¯ ط§ظ„ط¹ظ‚ط¯")]].filter(([p,st])=>canAct(p,row.id)&&(row.state===st||(p==='approve'&&pending(row.id,'approve')))).map(([p,,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:row.id,etag:row.etag})}>{label}</button>)}


  {canSave&&['submitted','reviewed'].includes(row.state)&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:row.id,etag:row.etag})}>{t(lang, "pe25ffd52", "ط¥ط¹ط§ط¯ط© ظ„ظ„ظ…ط³ظˆط¯ط©")}</button>}


 </div>;


 // 0.61.0 â€” طھط±ظƒظٹط² ط§ظ„ط´ط§ط´ط© ط¹ظ„ظ‰ ظ…ط§ ظٹط­طھط§ط¬ ط¥ط¬ط±ط§ط،ظ‹: ظ†ط§ظپط°ط© ط¥ط´ط¹ط§ط± ط§ظ„ط¥ط±ط¬ط§ط¹طŒ طھط³ظˆظٹط© ظ…طھط£ط®ط±ط©طŒ ظ…ط·ط§ظ„ط¨ط© ط؛ظٹط± ظ…ط·ط§ط¨ظ‚ط©.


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


  {record.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>openSettlement(record.data.contractId,record.data.periodIndex,record)}>{t(lang, "p792b8675", "طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³ظˆط¯ط©")}</button>}


  {[['submit','draft',t(lang, "p5697d43a", "ط¥ط±ط³ط§ظ„ ظ„ظ„ظ…ط±ط§ط¬ط¹ط©")],['review','submitted',t(lang, "p608c8a2e", "طھط£ظƒظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط©")],['approve','reviewed',t(lang, "p8f59a3c8", "ط§ط¹طھظ…ط§ط¯ ط§ظ„طھط³ظˆظٹط©")]].filter(([p,st])=>canAct(p,record.id)&&(record.state===st||(p==='approve'&&pending(record.id,'approve')))).map(([p,,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:record.id,etag:record.etag})}>{label}</button>)}


  {['submitted','reviewed'].includes(record.state||'')&&(can('manage_technical')||can('review')||can('approve'))&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'reject',id:record.id,etag:record.etag})}>{t(lang,'lease.reject','ط±ظپط¶')}</button>}


  {record.state==='approved'&&(Number(record.data.claimed||0)-Number(record.data.credited||0))>0.005&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>setPayForm({id:record.id,etag:record.etag,claimed:record.data.claimed,credited:record.data.credited})}>{t(lang,'lease.pay','طھط³ط¬ظٹظ„ ط¯ظپط¹ط©')}</button>}


 </div>};


 const settleContract=settleForm?contracts.find((r)=>r.id===settleForm.contractId):null;


 const settlePeriod=settleContract?((status(settleContract)?.settlements||[]) as SettlementPeriodUi[]).find((p)=>String(p.index)===String(settleForm.periodIndex)):null;


 const todayISO=new Date().toISOString().slice(0,10);


 const returnCard=(label:string,value:any)=>{


  if(!value)return null;


  return <div className="lease-return"><small>{label}</small><strong>{value.limit===null?t(lang, "p269a3dce", "ط؛ظٹط± ظ…ط³ط¬ظ„"):fmt(value.limit)+t(lang, "pffe4b4ac", " ط¥ط¬ظ…ط§ظ„ظٹ")}</strong><span className={'badge '+(value.state==='exceeded'?'overdue':value.state==='due'?'soon':value.state==='ok'?'ok':'unknown')}>{leaseReturnLabels[value.state]||value.state}</span><small>{value.projected===null?t(lang, "p2f612c5c", "ظ„ط§ طھظˆظ‚ط¹ ظ…طھط§ط­"):t(lang, "p853da139", "ظ…طھظˆظ‚ط¹ ")+fmt(value.projected)+(value.remaining===null?'':t(lang, "p9a9df754", " آ· ظ…طھط¨ظ‚ظچ ")+fmt(value.remaining))}</small></div>;


 };


 function exportCsv(){


  const esc=(v:unknown)=>`"${String(v??'').replace(/"/g,'""')}"`;


  const rows=[['ط§ظ„ط¹ظ‚ط¯','ط§ظ„ط·ط§ط¦ط±ط©','ط§ظ„ظ…ط¤ط¬ط±','ط§ظ„ظ†ظˆط¹','ط¨ط¯ط§ظٹط© ط§ظ„طھط±ط§ظƒظ…','ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ…','ط§ظ„ظ…ط³طھط­ظ‚','ط§ظ„ظ…طھظˆظ‚ط¹ ط¹ظ†ط¯ ط§ظ„ط¥ط±ط¬ط§ط¹','ط§ظ„ط­ط§ظ„ط©']];


  for(const r of contracts){const s=status(r);rows.push([r.code,s?.aircraft||'',r.data.lessor,leaseTypes[r.data.leaseType]||r.data.leaseType,r.data.accrualStart,r.data.redeliveryDate,s?String(s.totals.accrued):'',s&&s.totals.projectedAtRedelivery!==null?String(s.totals.projectedAtRedelivery):'',r.state]);}


  const csv='\uFEFF'+rows.map(r=>r.map(esc).join(',')).join('\n');


  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});


  const url=URL.createObjectURL(blob);


  try{const a=document.createElement('a');a.href=url;a.download='leasing-mr.csv';a.click();}finally{URL.revokeObjectURL(url);}


 }


 return <section className="panel modulepanel leasepanel">


  <div className="sectionhead">


   <div><h2>{t(lang, "p61fa8823", "ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© (MR)")}</h2><p>{t(lang, "p784baf22", "طھط±ط§ظƒظ… ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظ…ظ† ط¯ظپطھط± ط§ظ„ط±ط­ظ„ط§طھطŒ طھظˆظ‚ط¹ ط´ط±ظˆط· ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ…طŒ ظˆطھط³ظˆظٹط© ظƒط´ظˆظپ ط§ظ„ظ…ط¤ط¬ط± ط¨ظپطھط±ط§طھ ظ…ط·ط§ط¨ظ‚ط© ظ„ظ…ط·ط§ظ„ط¨ط§طھظ‡.")}</p></div>


   <div className="programactions"><button type="button" className="secondary" onClick={exportCsv}><Download size={16}/> {t(lang,'lease.exportCsv','طھطµط¯ظٹط± CSV')}</button><select aria-label={t(lang, "pa975d12d", "طھط±ظƒظٹط² ط§ظ„ط¹ظ‚ظˆط¯")} value={focus} onChange={e=>setFocus(e.target.value)} style={{maxWidth:210}}><option value="all">{t(lang, "p2413e564", "ظƒظ„ ط§ظ„ط¹ظ‚ظˆط¯")}</option><option value="notice">{t(lang, "p380c1402", "ط¥ط´ط¹ط§ط± ط¥ط±ط¬ط§ط¹ ظ…ظپطھظˆط­")}</option><option value="settlement">{t(lang, "pe8781be9", "طھط³ظˆظٹط© ظ…طھط£ط®ط±ط©")}</option><option value="claim">{t(lang, "p567e8a4e", "ظ…ط·ط§ظ„ط¨ط© ط؛ظٹط± ظ…ط·ط§ط¨ظ‚ط©")}</option></select>{canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>open()}><Plus size={16}/> {t(lang, "pae147fb8", "ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ط¬ط¯ظٹط¯")}</button>}</div>


  </div>


  {message&&<div className="notice" role="status">{message}</div>}


  {error&&!form&&<div className="error" role="alert">{error}</div>}


  <div className="stats lease-stats">


   <div className="stat"><div>{t(lang, "pec1b9732", "ط¹ظ‚ظˆط¯ ظ…ط¹طھظ…ط¯ط©")}<span className="statdot blue"/></div><strong>{fmt(totals.contracts??0)}</strong><small>{t(lang, "pdc31d83f", "ط¶ظ…ظ† ظ†ط·ط§ظ‚ طµظ„ط§ط­ظٹط§طھظƒ")}</small></div>


   <div className="stat"><div>{t(lang, "pdf09a99e", "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ط³طھط­ظ‚")}<span className="statdot green"/></div><strong>{fmt(totals.accrued)}</strong><small>{t(lang, "p47ad9197", "ط±طµظٹط¯ MR ط§ظ„ظ…طھط±ط§ظƒظ… ط­طھظ‰ ط§ظ„ظٹظˆظ…")}</small></div>


   <div className="stat"><div>{t(lang, "pddaad492", "طھط±ط§ظƒظ… ظ…طھظˆظ‚ط¹ ط­طھظ‰ ط§ظ„ط¥ط±ط¬ط§ط¹")}<span className="statdot amber"/></div><strong>{fmt(totals.additionalToRedelivery)}</strong><small>{totals.projectedAtRedelivery===null?t(lang, "p2f612c5c", "ظ„ط§ طھظˆظ‚ط¹ ظ…طھط§ط­"):t(lang, "p90ce07eb", "ط¥ط¬ظ…ط§ظ„ظٹ ظ…طھظˆظ‚ط¹ ")+fmt(totals.projectedAtRedelivery)}</small></div>


   <div className="stat"><div>{t(lang, "p870fe6a3", "طھظ†ط¨ظٹظ‡ط§طھ ط´ط±ظˆط· ط§ظ„ط¥ط±ط¬ط§ط¹")}<span className="statdot red"/></div><strong>{fmt(totals.returnAlerts??0)}</strong><small>{totals.nextRedelivery?t(lang,"p4b35d732","ط£ظ‚ط±ط¨ طھط³ظ„ظٹظ…: {a} ط¨ط¹ط¯ {b} ظٹظˆظ…",{a:String(totals.nextRedelivery.aircraft),b:String(fmt(totals.nextRedelivery.days))}):t(lang, "p42b13b53", "ظ„ط§ ط¹ظ‚ظˆط¯ ط³ط§ط±ظٹط©")}</small></div>


   <div className="stat"><div>{t(lang, "p4f106436", "ظپطھط±ط§طھ طھط³ظˆظٹط© ظ…طھط£ط®ط±ط©")}<span className="statdot red"/></div><strong>{String(settlement.overdue??0).padStart(2,'0')}</strong><small>{t(lang,"p87cc2d7b","ظ…ظ† ط£طµظ„ {a} ظپطھط±ط© آ· {b} ظ…ط³ط¬ظ„ط©{c}",{a:fmt(settlement.periods??0),b:fmt(settlement.recorded??0),c:settlement.pending?t(lang,"p0dcb1765"," آ· {a} ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯",{a:String(settlement.pending)}):''})}</small></div>


   <div className="stat"><div>{t(lang, "p15a2b3d9", "ط§ط¦طھظ…ط§ظ† ظ…ظپطھظˆط­")}<span className="statdot amber"/></div><strong>{fmt(settlement.outstanding)}</strong><small>{settlement.nextDue?t(lang,"peaac9f91","ط£ظ‚ط±ط¨ ط§ط³طھط­ظ‚ط§ظ‚: {a} آ· {b}",{a:String(settlement.nextDue.aircraft),b:String(settlement.nextDue.dueDate)}):t(lang, "p4159071b", "ظ„ط§ ظƒط´ظˆظپ ظ…ط¹ظ„ظ‚ط©")}{settlement.disputed?t(lang,"pbabad33b"," آ· {a} ظ…ط·ط§ظ„ط¨ط© ط؛ظٹط± ظ…ط·ط§ط¨ظ‚ط©",{a:String(settlement.disputed)}):''}</small></div>


  </div>


  {report?.partial&&<div className="notice" role="status">{t(lang, "p81354914", "ط¨ط¹ط¶ ط§ظ„ط¹ظ‚ظˆط¯ ط¨ظ„ط§ ط³ط¬ظ„ ط§ط³طھط®ط¯ط§ظ… ظƒط§ظپظچ ط£ظˆ ط¨ظ„ط§ ط§ظپطھط±ط§ط¶ ط§ط³طھط®ط¯ط§ظ…ط› ط­ظ‚ظˆظ„ ط§ظ„طھظˆظ‚ط¹ طھط¸ظ‡ط± آ«â€”آ» ط¨ط¯ظ„ طھظ‚ط¯ظٹط± ط؛ظٹط± ظ…ظˆط«ظˆظ‚.")}</div>}


  <LeasingContractList lang={lang} visibleContracts={visibleContracts} status={status} setSelected={setSelected} actions={actions} data={data} contracts={contracts}/>

  <LeasingContractDetail lang={lang} busy={busy} canSave={canSave} can={can} active={active} detail={detail} actions={actions} returnCard={returnCard} settlementActions={settlementActions} openSettlement={openSettlement} setPayForm={setPayForm} setSettleForm={setSettleForm} setSelected={setSelected} data={data} status={status} contracts={contracts} settlementRows={settlementRows} fmt={fmt} basisLabel={basisLabel}/>
  <section className="panel modulepanel" style={{marginTop:16}}>


   <div className="sectionhead"><div><h2>{t(lang,'cr.title','ط§ط­طھظٹط§ط·ظٹ طµظٹط§ظ†ط© ط§ظ„ظ…ظƒظˆظ†ط§طھ (ظ…ط­ط±ظƒ / APU / tren ط§ظ„ظ‡ط¨ظˆط·)')}</h2><p>{t(lang,'cr.hint','طھطھط¨ط¹ ط­ط¯ظˆط¯ ظˆطھط±ط§ظƒظ… ط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© ظ„ظƒظ„ ظ…ظƒظˆظ†طŒ ظ…ط­ط³ظˆط¨ ظ…ظ† ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ظƒظˆظ†.')}</p></div><div className="programactions">{canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>setCrForm({aircraftId:data.aircraft?.[0]?.id||'',componentId:'',componentType:'engine',name:'',reference:'',accrualStart:new Date().toISOString().slice(0,10),limits:{hours:'',cycles:'',expiryDate:''},consumedHours:'',consumedCycles:'',reserves:[{code:'ENGINE',basis:'flight_hour',rate:'',cap:'',openingBalance:''}],notes:''})}><Plus size={16}/> {t(lang,'cr.new','ط§ط­طھظٹط§ط·ظٹ ظ…ظƒظˆظ† ط¬ط¯ظٹط¯')}</button>}</div></div>


   <div className="tablewrap"><table><thead><tr><th>{t(lang,'cr.code','ط§ظ„ط±ظ…ط²')}</th><th>{t(lang,'cr.type','ط§ظ„ظ†ظˆط¹')}</th><th>{t(lang,'cr.aircraft','ط§ظ„ط·ط§ط¦ط±ط©')}</th><th>{t(lang,'cr.accrued','ط§ظ„ظ…طھط±ط§ظƒظ…')}</th><th>{t(lang,'cr.limits','ط§ظ„ط­ط¯ظˆط¯')}</th><th>{t(lang,'cr.state','ط§ظ„ط­ط§ظ„ط©')}</th></tr></thead><tbody>


    {(componentReserves.items||[]).map((r:any)=><tr key={r.reserveId}><td><strong className="mono">{r.code}</strong><small>{r.name}</small></td><td>{t(lang,'cr.type.'+r.componentType,r.componentType)}</td><td>{r.aircraft||'â€”'}</td><td><strong>{fmt(r.totals?.accrued)}</strong></td><td><small>{r.limits?.hours?.state||'â€”'} FH آ· {r.limits?.cycles?.state||'â€”'} FC</small></td><td><span className={'badge '+badgeFor(r.state)}>{r.state}</span></td></tr>)}


   </tbody></table>


   {!(componentReserves.items||[]).length&&<div className="empty">{t(lang,'cr.empty','ظ„ط§ طھظˆط¬ط¯ ط§ط­طھظٹط§ط·ظٹط§طھ ظ…ظƒظˆظ†ط§طھ ظ…ط³ط¬ظ„ط©.')}</div>}


   </div>


  </section>


  <LeasingReserveModal lang={lang} busy={busy} canSave={canSave} form={crForm} setForm={setCrForm} data={data} planningComponents={planningComponents} onSave={async (f:any)=>{const j=await request({action:'save',kind:'component_reserve',data:f});if(j){setCrForm(null);await load()}}} onClose={()=>setCrForm(null)}/>
  <LeasingPaymentModal lang={lang} busy={busy} form={payForm} setForm={setPayForm} onSave={async(f:any)=>{const j=await request({action:'pay',kind:'lease_settlement',id:f.id,etag:f.etag,data:{credited:f.credited}});if(j){setPayForm(null);await load()}}} onClose={()=>setPayForm(null)}/>



  <section className="panel modulepanel" style={{marginTop:16}}>


   <div className="sectionhead"><div><h2>{t(lang,'rd.title','طھط³ظˆظٹط© ط¥ط±ط¬ط§ط¹ ط·ط§ط¦ط±ط© (طھط¹ظˆظٹط¶/ط®طµظˆظ…ط§طھ/ط§ط¹طھظ…ط§ط¯ط§طھ)')}</h2><p>{t(lang,'rd.hint','ط­ط§ط³ط¨ط© طھط³ظˆظٹط© ظ†ظ‡ط§ظٹط© ط§ظ„ط¥ظٹط¬ط§ط±: طھط¹ظˆظٹط¶ ظˆط®طµظˆظ…ط§طھ ظˆط§ط¹طھظ…ط§ط¯ط§طھ ظˆطµط§ظپظٹ ط§ظ„ظ…ط¨ظ„ط؛.')}</p></div><div className="programactions">{canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>setRdForm({aircraftId:data.aircraft?.[0]?.id||'',contractId:'',redeliveryDate:new Date().toISOString().slice(0,10),hoursAtRedelivery:'',cyclesAtRedelivery:'',openingBalance:'',compensation:'',deductions:[],credits:[],conditionsMet:[],notes:''})}><Plus size={16}/> {t(lang,'rd.new','طھط³ظˆظٹط© ط¥ط±ط¬ط§ط¹ ط¬ط¯ظٹط¯ط©')}</button>}</div></div>


   <div className="tablewrap"><table><thead><tr><th>{t(lang,'cr.code','ط§ظ„ط±ظ…ط²')}</th><th>{t(lang,'cr.aircraft','ط§ظ„ط·ط§ط¦ط±ط©')}</th><th>{t(lang,'rd.net','ط§ظ„طµط§ظپظٹ')}</th><th>{t(lang,'cr.state','ط§ظ„ط­ط§ظ„ط©')}</th></tr></thead><tbody>


    {(redeliverySettlements.items||[]).map((r:any)=><tr key={r.id||r.code}><td><strong className="mono">{r.code||'â€”'}</strong></td><td>{data.aircraft.find((a:any)=>a.id===r.aircraftId)?.data?.name||r.aircraftId}</td><td><strong>{fmt(r.net)}</strong></td><td><span className={'badge '+badgeFor(r.state||'draft')}>{r.state||'draft'}</span></td></tr>)}


   </tbody></table>


   {!(redeliverySettlements.items||[]).length&&<div className="empty">{t(lang,'rd.empty','ظ„ط§ طھظˆط¬ط¯ طھط³ظˆظٹط§طھ ط¥ط±ط¬ط§ط¹ ظ…ط³ط¬ظ„ط©.')}</div>}


   </div>


  </section>


  <LeasingContractFormModal lang={lang} busy={busy} canSave={canSave} form={form} setForm={setForm} data={data} activeLessors={activeLessors} lessorChoices={lessorChoices} attachmentCategories={attachmentCategories} leaseFiles={leaseFiles} setLeaseFiles={setLeaseFiles} leaseFileCategories={leaseFileCategories} setLeaseFileCategories={setLeaseFileCategories} leaseCategoryErrors={leaseCategoryErrors} setLeaseCategoryErrors={setLeaseCategoryErrors} error={error} reserve={reserve} condition={condition} onSave={save} onClose={()=>setForm(null)}/>
  <LeasingSettlementModal lang={lang} busy={busy} canSave={canSave} form={settleForm} setForm={setSettleForm} settleContract={settleContract} settlePeriod={settlePeriod} todayISO={todayISO} error={error} data={data} onSave={saveSettlement} onClose={()=>setSettleForm(null)}/>
  <LeasingRedeliveryModal lang={lang} busy={busy} canSave={canSave} form={rdForm} setForm={setRdForm} data={data} contracts={contracts} status={status} onSave={async (f:any)=>{const j=await request({action:'save',kind:'redelivery_settlement',data:f});if(j){setRdForm(null);await load()}}} onClose={()=>setRdForm(null)}/>
 </section>;


}

