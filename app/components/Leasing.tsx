'use client';


import {useLanguage} from './LanguageProvider';


import {t, currentLang, type Lang} from '../../lib/i18n';


import {useEffect,useState,type FormEvent} from 'react';


import {apiFetch} from '../client-fetch';


import {Plus, Search} from 'lucide-react';


import {leaseReserveBases,leaseReturnLabels,leaseFormDefaults,leaseReturnConditions,leaseSettlementDefaults,leaseBillingDefaults,leaseInvoiceDefaults,leaseReference} from '../../lib/lease-view';
import {leaseBillingPeriods,leaseInvoiceView} from '../../lib/lease-billing';
import {lessorPaymentCategories,lessorPaymentMethods} from '../../lib/lease-payment';


import {planningStateLabels} from '../../lib/planning';


import {lessorItemsFromSetting,type LessorItem} from '../../lib/lessors';


import {attachmentCategoriesFromSetting,type AttachmentCategoryItem} from '../../lib/attachment-categories';


import {LeasingReserveModal} from './LeasingReserveModal';
import {LeasingRedeliveryModal} from './LeasingRedeliveryModal';
import {LeasingSettlementModal} from './LeasingSettlementModal';
import {LeasingContractDetail} from './LeasingContractDetail';
import {LeasingContractList} from './LeasingContractList';
import {LeasingContractFormModal} from './LeasingContractFormModal';
import {LeasingPaymentModal} from './LeasingPaymentModal';
import {LeasingInvoiceModal} from './LeasingInvoiceModal';
import {LeasingInvoicePaymentModal} from './LeasingInvoicePaymentModal';


import {useApprovalAccess,usePendingApproval} from './ApprovalAccess';





const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'—'};




const badgeFor=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':state==='submitted'||state==='reviewed'?'soon':state==='rejected'?'overdue':'unknown';


const conditionOrder=(lang: Lang,code:string)=>leaseReturnConditions.findIndex(c=>c.code===code);


type SettlementUiRow={id:string;state?:string;etag?:string;data:{contractId:string;periodIndex:number|string;claimed?:number|string;credited?:number|string;statementReference?:string;statementDate?:string;evidenceVersionIds?:string[];note?:string}};


type SettlementPeriodUi={index:number;label:string;from:string;to:string;dueDate:string;state:string;elapsed:boolean;accrued:number;accrual:{hours:number;cycles:number;months:number};settlement?:{id?:string;statementReference?:string;statementDate?:string;claimed?:number;credited?:number;variance?:number;outstanding?:number;claimState:string;creditState:string}|null};


type SettlementSummaryUi={overdue?:number;periods?:number;recorded?:number;pending?:number;outstanding?:number;disputed?:number;nextDue?:{aircraft?:string;dueDate?:string}|null};


type ControlPayload={error?:string;items?:SettlementUiRow[]};


type SettingsPayload={error?:string;settings?:{kind:string;code:string;data?:{items?:any}}[]};


type LeasingPayload={error?:string;partial?:boolean;contracts?:any[];totals?:Record<string,any>;settlement?:SettlementSummaryUi;lessorPayments?:any[]};





export default function Leasing({permissions,onChanged}:{permissions:string[],onChanged?:()=>Promise<void>}){const {lang}=useLanguage();
 const basisLabel=(b:string)=>t(lang,'lease.basis.'+b,leaseReserveBases[b]||b);


 const can=(p:string)=>permissions.includes(p),canAct=useApprovalAccess(permissions),pending=usePendingApproval();


 const [data,setData]=useState<any>({items:[],aircraft:[],total:0}),[report,setReport]=useState<any>({contracts:[],totals:{},settlement:{}}),[lessors,setLessors]=useState<LessorItem[]>([]),[attachmentCategories,setAttachmentCategories]=useState<AttachmentCategoryItem[]>([]),[selected,setSelected]=useState<string|null>(null),[form,setForm]=useState<any>(null),[settleForm,setSettleForm]=useState<any>(null),[focus,setFocus]=useState('all'),[search,setSearch]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');


 const [leaseFileCategories,setLeaseFileCategories]=useState<string[]>([]);


 const [leaseCategoryErrors,setLeaseCategoryErrors]=useState<Record<string,string>>({});


 const [settlementRows,setSettlementRows]=useState<SettlementUiRow[]>([]);
 const [invoiceRows,setInvoiceRows]=useState<any[]>([]);
 const [invoiceForm,setInvoiceForm]=useState<any>(null);
 const [invoicePayForm,setInvoicePayForm]=useState<any>(null);


 const [leaseFiles,setLeaseFiles]=useState<File[]>([]);


 const [componentReserves,setComponentReserves]=useState<any>({items:[],totals:{}});


 const [crForm,setCrForm]=useState<any>(null);


 const [redeliverySettlements,setRedeliverySettlements]=useState<any>({items:[],totals:{}});


 const [rdForm,setRdForm]=useState<any>(null);


 const [planningComponents,setPlanningComponents]=useState<any[]>([]);


 const [payForm,setPayForm]=useState<any>(null);
 const [lessorPayments,setLessorPayments]=useState<any[]>([]);
 const [lessorPayForm,setLessorPayForm]=useState<any>(null);


 async function load(){


  const [control,statements,invoices,leasing,settings,cr,rd,planning]=await Promise.all([apiFetch('/api/control?kind=lease_contract'),apiFetch('/api/control?kind=lease_settlement'),apiFetch('/api/control?kind=lease_invoice'),apiFetch('/api/leasing'),apiFetch('/api/settings'),apiFetch('/api/component-reserves'),apiFetch('/api/redelivery-settlements'),apiFetch('/api/planning')]);


  const loaded=await Promise.all([control.json(),statements.json(),invoices.json(),leasing.json(),settings.json(),cr.json(),rd.json(),planning.json()]);


  const [c,st,iv,l,s,crd,rdd,pl]=loaded as [ControlPayload,ControlPayload,ControlPayload,LeasingPayload,SettingsPayload,any,any,any];


  if(!control.ok)throw Error(c.error);if(!statements.ok)throw Error(st.error);if(!invoices.ok)throw Error(iv.error);if(!leasing.ok)throw Error(l.error);if(!settings.ok)throw Error(s.error);if(!cr.ok)throw Error(crd.error);if(!rd.ok)throw Error(rdd.error);if(!planning.ok)throw Error(pl.error||'planning');


  setData(c);setReport(l);setLessorPayments(Array.isArray(l.lessorPayments)?l.lessorPayments:[]);setSettlementRows(st.items||[]);setInvoiceRows(iv.items||[]);setComponentReserves(crd||{items:[],totals:{}});setRedeliverySettlements(rdd||{items:[],totals:{}});setPlanningComponents(Array.isArray(pl.components)?pl.components:[]);setLessors(lessorItemsFromSetting((s.settings||[]).find((x:{kind:string,code:string})=>x.kind==='lessors'&&x.code==='list')));


    const ldSetting=(s.settings||[]).find((x:{kind:string,code:string})=>x.kind==='lease_document_types'&&x.code==='list');

  setAttachmentCategories(attachmentCategoriesFromSetting(ldSetting));


  return l;


 }


 useEffect(()=>{load().catch(e=>setError(e.message))},[]);


 async function reload(){await load();await onChanged?.()}


 function openLessorPayForm(f?:any){setError('');setMessage('');setLessorPayForm(f||{contractId:(active?.state==='approved'?active.id:contracts.find((c:any)=>c.state==='approved')?.id||''),settlementId:'',category:'mr_credit',amount:'',currency:'USD',paidDate:todayISO,method:'bank_transfer',reference:'',notes:''})}
 function closeLessorPayForm(){setLessorPayForm(null);setError('')}
 async function saveLessorPayment(f:any){if(!f)return;const lang=currentLang();setBusy(true);setError('');setMessage('');try{const r=await apiFetch('/api/leasing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save-payment',id:f.id,etag:f.etag,data:f})});const j:any=await r.json();if(!r.ok)throw Error(j.error);setLessorPayForm(null);await load();setMessage(t(lang,'lease.lessorPayment.saved','تم تسجيل دفعة المؤجر إلى المشغل.'))}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 async function deleteLessorPayment(p:any){const lang=currentLang();if(!window.confirm(t(lang,'lease.lessorPayment.confirmDelete','هل تريد حذف دفعة المؤجر؟ لا يمكن التراجع.')))return;setBusy(true);setError('');setMessage('');try{const r=await apiFetch('/api/leasing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete-payment',id:p.id,etag:p.etag})});const j:any=await r.json();if(!r.ok)throw Error(j.error);await load();setMessage(t(lang,'lease.lessorPayment.deleted','تم حذف دفعة المؤجر.'))}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 async function request(body:any){const lang=currentLang();


  setBusy(true);setError('');setMessage('');


  try{const isFd=body instanceof FormData;const r=await apiFetch('/api/control',isFd?{method:'POST',body}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();if(!r.ok)throw Error(j.error);await reload();setMessage(t(lang, "pcc1ceb87", "تم حفظ الإجراء وتسجيله في سجل التدقيق."));return j}


  catch(e:any){setError(e.message);return null}finally{setBusy(false)}


 }


 async function open(row?:any){


  setError('');setMessage('');  setLeaseFiles([]);setLeaseFileCategories([]);setLeaseCategoryErrors({});


  const loaded:any=await load().catch(()=>null);


  if(!row){const firstVerified=(loaded?.aircraft||data.aircraft||[]).find((a:any)=>a?.data?.profileStatus==='verified')?.id||'';setForm(leaseFormDefaults(firstVerified));return}


  const d=structuredClone(row.data);


  setForm({...d,id:row.id,etag:row.etag,


   contractDate:d.contractDate||'',ampReference:d.ampReference||'',settlementCycle:d.settlementCycle||'monthly',


   returnNoticeDays:String(d.returnNoticeDays??90),terminationNoticeDate:d.terminationNoticeDate||'',securityDeposit:String(d.securityDeposit??''),phaseInCost:String(d.phaseInCost??''),phaseOutCost:String(d.phaseOutCost??''),rouAsset:String(d.rouAsset??''),leaseLiability:String(d.leaseLiability??''),discountRatePct:String(d.discountRatePct??''),redeliveryLocation:d.redeliveryLocation||'',


   returnConditions:[...(d.returnConditions||[])],


   plannedUtilization:{hoursPerDay:String(d.plannedUtilization?.hoursPerDay??''),cyclesPerDay:String(d.plannedUtilization?.cyclesPerDay??'')},


   returnLimits:{hours:String(d.returnLimits?.hours??''),cycles:String(d.returnLimits?.cycles??'')},


   reserves:(d.reserves||[]).map((r:any)=>({code:r.code,basis:r.basis,rate:String(r.rate),cap:r.cap?String(r.cap):'',openingBalance:r.openingBalance?String(r.openingBalance):''})),


    attachments:[...(d.attachments||[])],billing:(()=>{const b={...leaseBillingDefaults(),...(d.billing||{})};return {currency:String(b.currency||'USD'),method:String(b.method||'fixed'),monthlyRent:String(b.monthlyRent??''),hourlyRate:String(b.hourlyRate??''),cycleRate:String(b.cycleRate??''),overrunHours:String(b.overrunHours??''),overrunCycles:String(b.overrunCycles??''),escalationPct:String(b.escalationPct??0),paymentTermsDays:String(b.paymentTermsDays??30),graceDays:String(b.graceDays??0),lateFeePct:String(b.lateFeePct??0),fxRate:String(b.fxRate??1)};})()});


 }


 function reserve(index:number,key:string,value:any){setForm({...form,reserves:form.reserves.map((r:any,i:number)=>i===index?{...r,[key]:value}:r)})}


 function condition(code:string,on:boolean){const current:string[]=form.returnConditions||[];setForm({...form,returnConditions:(on?[...current.filter(c=>c!==code),code]:current.filter(c=>c!==code)).sort((a,b)=>conditionOrder(lang,a)-conditionOrder(lang,b))})}


 async function save(e:any){const lang=currentLang();


  e.preventDefault();


  if(!form.reserves.length){setError(t(lang, "p7d56ecc3", "أضف بندًا احتياطيًا واحدًا على الأقل"));return}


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


 function openInvoice(contractId:string, existing?:any){
  setError('');setMessage('');
  if(existing){const d=existing.data||{};setInvoiceForm({...d,id:existing.id,etag:existing.etag,periodIndex:String(d.periodIndex),invoiceDate:d.invoiceDate||new Date().toISOString().slice(0,10),adjustment:d.adjustment?String(d.adjustment):'',adjustmentNote:d.adjustmentNote||'',evidenceVersionIds:[...(d.evidenceVersionIds||[])],note:d.note||''});return;}
  const contract=data.items.find((r:any)=>r.id===contractId);
  const periods=contract?leaseBillingPeriods(contract.data||{}):[];
  const used=new Set((invoiceRows||[]).filter((r:any)=>r.data?.contractId===contractId&&r.state!=='rejected').map((r:any)=>Number(r.data?.periodIndex)));
  const first=periods.find((p:any)=>!used.has(p.index));
  if(!first){setError(t(currentLang(),'lease.billing.allInvoiced','كل فترات الفوترة لهذا العقد أصدرت بالفعل.'));return;}
  setInvoiceForm({...leaseInvoiceDefaults(contractId,String(first.index)),contractId,periodIndex:String(first.index)});
 }
 async function saveInvoice(f:any){
  const j=await request({action:'save',kind:'lease_invoice',id:f.id,etag:f.etag,data:f});
  if(j){setSelected(f.contractId);setInvoiceForm(null)}
 }
 function openInvoicePayment(row:any){
  const v=leaseInvoiceView(row,Date.now());
  setError('');setMessage('');
  setInvoicePayForm({id:row.id,etag:row.etag,invoiceCode:row.code,total:v.total,paid:v.paid,balance:v.balance,currency:v.currency,date:new Date().toISOString().slice(0,10),amount:'',method:'bank_transfer',reference:'',note:''});
 }
 async function saveInvoicePayment(f:any){
  const j=await request({action:'pay',kind:'lease_invoice',id:f.id,etag:f.etag,data:{amount:f.amount,date:f.date,method:f.method,reference:f.reference,note:f.note}});
  if(j)setInvoicePayForm(null);
 }
 function openReserve(row?:any){
  setError('');setMessage('');
  if(!row){const firstVerified=(data.aircraft||[]).find((a:any)=>a?.data?.profileStatus==='verified')?.id||'';setCrForm({aircraftId:firstVerified,componentId:'',contractId:'',componentType:'engine',name:'',reference:'',accrualStart:new Date().toISOString().slice(0,10),limits:{hours:'',cycles:'',expiryDate:''},consumedHours:'',consumedCycles:'',reserves:[{code:'ENGINE',basis:'flight_hour',rate:'',cap:'',openingBalance:''}],evidenceVersionIds:[],notes:''});return;}
  setCrForm({id:row.reserveId,etag:row.etag,aircraftId:row.aircraftId||'',componentId:row.componentId||'',contractId:row.contractId||'',componentType:row.componentType||'engine',name:row.name||'',reference:row.reference||'',accrualStart:row.accrualStart||'',limits:{hours:row.rawLimits?.hours??'',cycles:row.rawLimits?.cycles??'',expiryDate:row.rawLimits?.expiryDate??''},consumedHours:String(row.consumedHours??''),consumedCycles:String(row.consumedCycles??''),reserves:(row.reserves||[]).map((r:any)=>({code:r.code,basis:r.basis,rate:String(r.rate??''),cap:r.cap?String(r.cap):'',openingBalance:r.openingBalance?String(r.openingBalance):''})),evidenceVersionIds:[...(row.evidenceVersionIds||[])],notes:row.notes||''});
 }
 function openRedelivery(row?:any){
  setError('');setMessage('');
  if(!row){const firstVerified=(data.aircraft||[]).find((a:any)=>a?.data?.profileStatus==='verified')?.id||'';setRdForm({aircraftId:firstVerified,contractId:'',redeliveryDate:new Date().toISOString().slice(0,10),openingBalance:'',compensation:'',deductions:[],credits:[],conditionsMet:[],evidenceVersionIds:[],notes:''});return;}
  const d=row;
  setRdForm({id:d.id,etag:d.etag,state:d.state,aircraftId:d.aircraftId,contractId:d.contractId,redeliveryDate:d.redeliveryDate||'',openingBalance:d.openingBalance??'',compensation:d.compensation,deductionsTotal:d.deductionsTotal,creditsTotal:d.creditsTotal,net:d.net,deductions:(d.deductions||[]).map((x:any)=>({code:x.code,description:x.description||'',amount:String(x.amount??'')})),credits:(d.credits||[]).map((x:any)=>({code:x.code,description:x.description||'',amount:String(x.amount??'')})),conditionsMet:d.conditionsMet||[],notes:d.notes||'',evidenceVersionIds:[...(d.evidenceVersionIds||[])]});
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


  {row.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>open(row)}>{t(lang, "p792b8675", "تعديل المسودة")}</button>}


  {[['submit','draft',t(lang, "p5697d43a", "إرسال للمراجعة")],['review','submitted',t(lang, "p608c8a2e", "تأكيد المراجعة")],['approve','reviewed',t(lang, "pbf648e11", "اعتماد العقد")]].filter(([p,st])=>canAct(p,row.id)&&(row.state===st||(p==='approve'&&pending(row.id,'approve')))).map(([p,,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:row.id,etag:row.etag})}>{label}</button>)}


  {canSave&&['submitted','reviewed'].includes(row.state)&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:row.id,etag:row.etag})}>{t(lang, "pe25ffd52", "إعادة للمسودة")}</button>}


 </div>;


 // 0.61.0 — تركيز الشاشة على ما يحتاج إجراءً: نافذة إشعار الإرجاع، تسوية متأخرة، مطالبة غير مطابقة.


 const settlement:SettlementSummaryUi=report?.settlement||{};


 const visibleContracts=contracts.filter((row)=>{


  const s=status(row);


  if(search){const q=search.toLowerCase();const code=leaseReference(row).toLowerCase();const stored=String(row.code||'').toLowerCase();const lessor=String(row.data?.lessor||'').toLowerCase();const aircraft=String(s?.aircraft||'').toLowerCase();if(!code.includes(q)&&!stored.includes(q)&&!lessor.includes(q)&&!aircraft.includes(q))return false;}


  if(focus==='all')return true;


  if(!s)return false;


  if(focus==='notice')return s.notice.state==='open';


  if(focus==='settlement')return s.settlement.overdue>0;


  return s.settlement.disputed>0;


 });


 const settlementActions=(period:{settlement?:{id?:string}|null})=>{const record=settlementRows.find((r)=>r.id===period.settlement?.id);if(!record)return null;return <div className="programactions">


  {record.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>openSettlement(record.data.contractId,record.data.periodIndex,record)}>{t(lang, "p792b8675", "تعديل المسودة")}</button>}


  {[['submit','draft',t(lang, "p5697d43a", "إرسال للمراجعة")],['review','submitted',t(lang, "p608c8a2e", "تأكيد المراجعة")],['approve','reviewed',t(lang, "p8f59a3c8", "اعتماد التسوية")]].filter(([p,st])=>canAct(p,record.id)&&(record.state===st||(p==='approve'&&pending(record.id,'approve')))).map(([p,,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:record.id,etag:record.etag})}>{label}</button>)}


  {['submitted','reviewed'].includes(record.state||'')&&(can('manage_technical')||can('review')||can('approve'))&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'reject',id:record.id,etag:record.etag})}>{t(lang,'lease.reject','رفض')}</button>}


  {record.state==='approved'&&(Number(record.data.claimed||0)-Number(record.data.credited||0))>0.005&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>setPayForm({id:record.id,etag:record.etag,claimed:record.data.claimed,credited:record.data.credited})}>{t(lang,'lease.pay','تسجيل دفعة')}</button>}


 </div>};


 const settleContract=settleForm?contracts.find((r)=>r.id===settleForm.contractId):null;


 const settlePeriod=settleContract?((status(settleContract)?.settlements||[]) as SettlementPeriodUi[]).find((p)=>String(p.index)===String(settleForm.periodIndex)):null;


 const todayISO=new Date().toISOString().slice(0,10);


 const returnCard=(label:string,value:any)=>{


  if(!value)return null;


  return <div className="lease-return"><small>{label}</small><strong>{value.limit===null?t(lang, "p269a3dce", "غير مسجل"):fmt(value.limit)+t(lang, "pffe4b4ac", " إجمالي")}</strong><span className={'badge '+(value.state==='exceeded'?'overdue':value.state==='due'?'soon':value.state==='ok'?'ok':'unknown')}>{t(lang,'lease.return.'+value.state,leaseReturnLabels[value.state]||value.state)}</span><small>{value.projected===null?t(lang, "p2f612c5c", "لا توقع متاح"):t(lang, "p853da139", "متوقع ")+fmt(value.projected)+(value.remaining===null?'':t(lang, "p9a9df754", " · متبقٍ ")+fmt(value.remaining))}</small></div>;


 };



 return <section className="panel modulepanel leasepanel">


  <div className="sectionhead">


   <div><h2>{t(lang, "p61fa8823", "عقود الإيجار واحتياطي الصيانة (MR)")}</h2><p>{t(lang, "p784baf22", "تراكم الاحتياطي من دفتر الرحلات، توقع شروط إعادة التسليم، وتسوية كشوف المؤجر بفترات مطابقة لمطالباته.")}</p></div>


   <div className="programactions lease-toolbar">
  <div className="lease-search">
    <Search size={14} className="lease-toolbar-search-icon"/>
    <input type="search" className="lease-search-input" aria-label={t(lang, "lease.search", "بحث في العقود")} placeholder={t(lang, "lease.search.placeholder", "بحث: رمز العقد، المؤجر، الطائرة")} value={search} onChange={e=>setSearch(e.target.value)} />
  </div>
  <select className="lease-toolbar-select lease-toolbar-select-export" aria-label={t(lang, "lease.export", "تصدير محاسبي")} onChange={e=>{const f=e.target.value;if(f){window.location.href='/api/erp-export?format='+f;e.target.value='';}}}>
    <option value="">{t(lang, "lease.export.label", "تصدير محاسبي")}</option>
    <option value="csv">{t(lang, "lease.erpExport.csv", "CSV")}</option>
    <option value="json">{t(lang, "lease.erpExport.json", "JSON")}</option>
  </select>
  <select className="lease-toolbar-select lease-toolbar-select-focus" aria-label={t(lang, "pa975d12d", "تركيز العقود")} value={focus} onChange={e=>setFocus(e.target.value)}>
    <option value="all">{t(lang, "p2413e564", "كل العقود")}</option>
    <option value="notice">{t(lang, "p380c1402", "إشعار إرجاع مفتوح")}</option>
    <option value="settlement">{t(lang, "pe8781be9", "تسوية متأخرة")}</option>
    <option value="claim">{t(lang, "p567e8a4e", "مطالبة غير مطابقة")}</option>
  </select>
  {canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>open()}><Plus size={16}/> {t(lang, "pae147fb8", "عقد إيجار جديد")}</button>}
</div>


  </div>


  <div className={message?'notice':'sr-live'} role="status" aria-live="polite" aria-atomic="true">{message}</div>


  {error&&!form&&!lessorPayForm&&<div className="error" role="alert">{error}</div>}


  <div className="stats lease-stats">


   <div className="stat"><div>{t(lang, "pec1b9732", "عقود معتمدة")}<span className="statdot blue"/></div><strong>{fmt(totals.contracts??0)}</strong><small>{t(lang, "pdc31d83f", "ضمن نطاق صلاحياتك")}</small></div>


   <div className="stat"><div>{t(lang, "pdf09a99e", "إجمالي الاحتياطي المستحق")}<span className="statdot green"/></div><strong>{fmt(totals.accrued)}</strong><small>{t(lang, "p47ad9197", "رصيد MR المتراكم حتى اليوم")}</small></div>


   <div className="stat"><div>{t(lang, "pddaad492", "تراكم متوقع حتى الإرجاع")}<span className="statdot amber"/></div><strong>{fmt(totals.additionalToRedelivery)}</strong><small>{totals.projectedAtRedelivery===null?t(lang, "p2f612c5c", "لا توقع متاح"):t(lang, "p90ce07eb", "إجمالي متوقع ")+fmt(totals.projectedAtRedelivery)}</small></div>


   <div className="stat"><div>{t(lang, "p870fe6a3", "تنبيهات شروط الإرجاع")}<span className="statdot red"/></div><strong>{fmt(totals.returnAlerts??0)}</strong><small>{totals.nextRedelivery?t(lang,"p4b35d732","أقرب تسليم: {a} بعد {b} يوم",{a:String(totals.nextRedelivery.aircraft),b:String(fmt(totals.nextRedelivery.days))}):t(lang, "p42b13b53", "لا عقود سارية")}</small></div>


   <div className="stat"><div>{t(lang, "p4f106436", "فترات تسوية متأخرة")}<span className="statdot red"/></div><strong>{String(settlement.overdue??0).padStart(2,'0')}</strong><small>{t(lang,"p87cc2d7b","من أصل {a} فترة · {b} مسجلة{c}",{a:fmt(settlement.periods??0),b:fmt(settlement.recorded??0),c:settlement.pending?t(lang,"p0dcb1765"," · {a} بانتظار الاعتماد",{a:String(settlement.pending)}):''})}</small></div>


   <div className="stat"><div>{t(lang, "p15a2b3d9", "ائتمان مفتوح")}<span className="statdot amber"/></div><strong>{fmt(settlement.outstanding)}</strong><small>{settlement.nextDue?t(lang,"peaac9f91","أقرب استحقاق: {a} · {b}",{a:String(settlement.nextDue.aircraft),b:String(settlement.nextDue.dueDate)}):t(lang, "p4159071b", "لا كشوف معلقة")}{settlement.disputed?t(lang,"pbabad33b"," · {a} مطالبة غير مطابقة",{a:String(settlement.disputed)}):''}</small></div>


  </div>


  {report?.partial&&<div className="notice" role="status">{t(lang, "p81354914", "بعض العقود بلا سجل استخدام كافٍ أو بلا افتراض استخدام؛ حقول التوقع تظهر «—» بدل تقدير غير موثوق.")}</div>}


  <LeasingContractList lang={lang} visibleContracts={visibleContracts} status={status} setSelected={setSelected} actions={actions} data={data} contracts={contracts}/>

  <LeasingContractDetail lang={lang} busy={busy} canSave={canSave} can={can} active={active} detail={detail} actions={actions} returnCard={returnCard} settlementActions={settlementActions} openSettlement={openSettlement} setPayForm={setPayForm} setSettleForm={setSettleForm} setSelected={setSelected} data={data} status={status} contracts={contracts} settlementRows={settlementRows} fmt={fmt} basisLabel={basisLabel} invoiceRows={invoiceRows} onNewInvoice={()=>active&&openInvoice(active.id)} onEditInvoice={(row:any)=>openInvoice(row.data?.contractId||row.contractId,row)} onPayInvoice={openInvoicePayment} invoiceAction={request} canAct={canAct} pending={pending}/>
  <section className="panel modulepanel" style={{marginTop:16}}>


   <div className="sectionhead"><div><h2>{t(lang,'cr.title','احتياطي صيانة المكونات (محرك / APU / معدات الهبوط)')}</h2><p>{t(lang,'cr.hint','تتبع حدود وتراكم احتياطي الصيانة لكل مكون، محسوب من عدادات المكون.')}</p></div><div className="programactions">{canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>openReserve()}><Plus size={16}/> {t(lang,'cr.new','احتياطي مكون جديد')}</button>}</div></div>


   <div className="tablewrap"><table><thead><tr><th>{t(lang,'cr.code','الرمز')}</th><th>{t(lang,'cr.type','النوع')}</th><th>{t(lang,'cr.aircraft','الطائرة')}</th><th>{t(lang,'cr.contract','عقد الإيجار')}</th><th>{t(lang,'cr.accrued','المتراكم')}</th><th>{t(lang,'cr.limits','الحدود')}</th><th>{t(lang,'cr.state','الحالة')}</th><th>{t(lang,'cr.actions','إجراء')}</th></tr></thead><tbody>


    {(componentReserves.items||[]).map((r:any)=><tr key={r.reserveId}><td><strong className="mono">{r.code}</strong><small>{r.name}</small></td><td>{t(lang,'cr.type.'+r.componentType,r.componentType)}</td><td>{r.aircraft||'—'}</td><td>{(()=>{const c=contracts.find((x:any)=>x.id===r.contractId);return c?leaseReference(c):'—'})()}</td><td><strong>{fmt(r.totals?.accrued)}</strong></td><td><small>{r.limits?.hours?.state||'—'} FH · {r.limits?.cycles?.state||'—'} FC</small></td><td><span className={'badge '+badgeFor(r.state)}>{r.state}</span></td><td><div className="programactions">{r.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>openReserve(r)}>{t(lang,'cr.editAction','تعديل')}</button>}{r.state==='draft'&&canAct('submit',r.reserveId)&&<button type="button" className="primary" disabled={busy} onClick={()=>request({action:'submit',id:r.reserveId,etag:r.etag})}>{t(lang,'rd.submit','إرسال للمراجعة')}</button>}{r.state==='submitted'&&canAct('review',r.reserveId)&&<button type="button" className="primary" disabled={busy} onClick={()=>request({action:'review',id:r.reserveId,etag:r.etag})}>{t(lang,'rd.review','تأكيد المراجعة')}</button>}{r.state==='reviewed'&&canAct('approve',r.reserveId)&&<button type="button" className="primary" disabled={busy} onClick={()=>request({action:'approve',id:r.reserveId,etag:r.etag})}>{t(lang,'cr.approve','اعتماد')}</button>}{['submitted','reviewed'].includes(r.state)&&(canSave||can('review')||can('approve'))&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:r.reserveId,etag:r.etag})}>{t(lang,'lease.billing.return','إعادة للمسودة')}</button>}{['submitted','reviewed'].includes(r.state)&&(canSave||can('review')||can('approve'))&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'reject',id:r.reserveId,etag:r.etag})}>{t(lang,'lease.billing.reject','رفض')}</button>}</div></td></tr>)}


   </tbody></table>


   {!(componentReserves.items||[]).length&&<div className="empty">{t(lang,'cr.empty','لا توجد احتياطيات مكونات مسجلة.')}</div>}


   </div>


  </section>


  <LeasingReserveModal lang={lang} busy={busy} canSave={canSave} form={crForm} setForm={setCrForm} data={data} planningComponents={planningComponents} contracts={contracts} onSave={async (f:any)=>{const j=await request({action:'save',kind:'component_reserve',id:f.id,etag:f.etag,data:f});if(j){setCrForm(null);await load()}}} onClose={()=>setCrForm(null)}/>
  <LeasingPaymentModal lang={lang} busy={busy} form={payForm} setForm={setPayForm} onSave={async(f:any)=>{const j=await request({action:'pay',kind:'lease_settlement',id:f.id,etag:f.etag,data:{credited:f.credited}});if(j){setPayForm(null);await load()}}} onClose={()=>setPayForm(null)}/>
  {lessorPayForm&&<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={lessorPayForm.id?t(lang,'lease.lessorPayment.editTitle','تعديل دفعة المؤجر'):t(lang,'lease.lessorPayment.new','تسجيل دفعة من المؤجر')}><div className="sectionhead"><h2>{lessorPayForm.id?t(lang,'lease.lessorPayment.editTitle','تعديل دفعة المؤجر'):t(lang,'lease.lessorPayment.new','تسجيل دفعة من المؤجر')}</h2><button type="button" className="iconbutton" aria-label={t(lang,'common.close','إغلاق')} disabled={busy} onClick={closeLessorPayForm}>×</button></div>
   <form onSubmit={async(e)=>{e.preventDefault();await saveLessorPayment(lessorPayForm)}}>{error&&<p className="error" role="alert">{error}</p>}<fieldset disabled={busy}>
    <div className="formgrid">
     <label>{t(lang,'lease.lessorPayment.col.contract','عقد الإيجار')}<select required disabled={!!lessorPayForm.id} value={lessorPayForm.contractId} onChange={e=>setLessorPayForm({...lessorPayForm,contractId:e.target.value,settlementId:''})}><option value="">—</option>{contracts.filter((c:any)=>c.state==='approved'||c.id===lessorPayForm.contractId).map((c:any)=><option key={c.id} value={c.id}>{leaseReference(c)} — {c.data?.lessor}</option>)}</select></label>
     <label>{t(lang,'lease.lessorPayment.settlement','تسوية الاحتياطي (اختياري)')}<select value={lessorPayForm.settlementId||''} onChange={e=>setLessorPayForm({...lessorPayForm,settlementId:e.target.value})}><option value="">—</option>{settlementRows.filter((x:any)=>x.state==='approved'&&x.data?.contractId===lessorPayForm.contractId).map((x:any)=><option key={x.id} value={x.id}>{x.code} — {t(lang,'lease.lessorPayment.period','فترة')} {Number(x.data?.periodIndex)+1} — {t(lang,'lease.lessorPayment.claimed','مطالبة')} {x.data?.claimed} / {t(lang,'lease.lessorPayment.credited','ائتمان')} {x.data?.credited||0}</option>)}</select></label>
     <label>{t(lang,'lease.lessorPayment.col.category','التصنيف')}<select value={lessorPayForm.category} onChange={e=>setLessorPayForm({...lessorPayForm,category:e.target.value})}>{Object.keys(lessorPaymentCategories).map(k=><option key={k} value={k}>{t(lang,'lease.lessorPayment.cat.'+k,lessorPaymentCategories[k])}</option>)}</select></label>
     <label>{t(lang,'lease.lessorPayment.col.amount','المبلغ')}<input required type="number" min="0.01" step="any" value={lessorPayForm.amount} onChange={e=>setLessorPayForm({...lessorPayForm,amount:e.target.value})}/></label>
     <label>{t(lang,'lease.lessorPayment.currency','العملة')}<input required maxLength={3} value={lessorPayForm.currency} onChange={e=>setLessorPayForm({...lessorPayForm,currency:e.target.value.toUpperCase()})}/></label>
     <label>{t(lang,'lease.lessorPayment.col.date','تاريخ الدفع')}<input required type="date" max={todayISO} value={lessorPayForm.paidDate} onChange={e=>setLessorPayForm({...lessorPayForm,paidDate:e.target.value})}/></label>
     <label>{t(lang,'lease.lessorPayment.col.method','الطريقة')}<select value={lessorPayForm.method} onChange={e=>setLessorPayForm({...lessorPayForm,method:e.target.value})}>{Object.keys(lessorPaymentMethods).map(k=><option key={k} value={k}>{t(lang,'lease.lessorPayment.method.'+k,lessorPaymentMethods[k])}</option>)}</select></label>
     <label>{t(lang,'lease.lessorPayment.col.reference','المرجع')}<input maxLength={120} value={lessorPayForm.reference||''} onChange={e=>setLessorPayForm({...lessorPayForm,reference:e.target.value})}/></label>
     <label>{t(lang,'lease.lessorPayment.notes','ملاحظات')}<textarea maxLength={1000} value={lessorPayForm.notes||''} onChange={e=>setLessorPayForm({...lessorPayForm,notes:e.target.value})}/></label>
    </div>
   </fieldset>
   <div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{t(lang,'lease.lessorPayment.save','حفظ الدفعة')}</button><button type="button" className="secondary" disabled={busy} onClick={closeLessorPayForm}>{t(lang,'lease.lessorPayment.cancel','إلغاء')}</button></div>
   </form>
  </section></div>}



  <section className="panel modulepanel" style={{marginTop:16}}>


   <div className="sectionhead"><div><h2>{t(lang,'rd.title','تسوية إرجاع طائرة (تعويض/خصومات/اعتمادات)')}</h2><p>{t(lang,'rd.hint','حاسبة تسوية نهاية الإيجار: تعويض وخصومات واعتمادات وصافي المبلغ.')}</p></div><div className="programactions">{canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>openRedelivery()}><Plus size={16}/> {t(lang,'rd.new','تسوية إرجاع جديدة')}</button>}</div></div>


   <div className="tablewrap"><table><thead><tr><th>{t(lang,'cr.code','الرمز')}</th><th>{t(lang,'cr.aircraft','الطائرة')}</th><th>{t(lang,'rd.net','الصافي')}</th><th>{t(lang,'cr.state','الحالة')}</th><th>{t(lang,'rd.action','إجراء')}</th></tr></thead><tbody>


    {(redeliverySettlements.items||[]).map((r:any)=><tr key={r.id||r.code}><td><strong className="mono">{r.code||'—'}</strong></td><td>{(()=>{const a=data.aircraft.find((x:any)=>x.id===r.aircraftId);return a?.data?.name||a?.name||'—'})()}</td><td><strong>{fmt(r.net)}</strong></td><td><span className={'badge '+badgeFor(r.state||'draft')}>{t(lang,planningStateLabels[r.state||'draft']||r.state||'draft')}</span></td><td><div className="programactions">{(canSave||r.state&&r.state!=='draft')&&<button type="button" className="secondary" disabled={busy} onClick={()=>openRedelivery(r)}>{r.state&&r.state!=='draft'?t(lang,'rd.view','عرض'):t(lang,'rd.edit','تعديل التسوية')}</button>}{(!r.state||r.state==='draft')&&canAct('submit',r.id)&&<button type="button" className="primary" disabled={busy} onClick={()=>request({action:'submit',id:r.id,etag:r.etag})}>{t(lang,'rd.submit','إرسال للمراجعة')}</button>}{r.state==='submitted'&&canAct('review',r.id)&&<button type="button" className="primary" disabled={busy} onClick={()=>request({action:'review',id:r.id,etag:r.etag})}>{t(lang,'rd.review','تأكيد المراجعة')}</button>}{r.state==='reviewed'&&canAct('approve',r.id)&&<button type="button" className="primary" disabled={busy} onClick={()=>request({action:'approve',id:r.id,etag:r.etag})}>{t(lang,'rd.approve','اعتماد التسوية')}</button>}{['submitted','reviewed'].includes(r.state||'')&&(canSave||can('review')||can('approve'))&&<><button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:r.id,etag:r.etag})}>{t(lang,'rd.return','إعادة للمسودة')}</button><button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'reject',id:r.id,etag:r.etag})}>{t(lang,'rd.reject','رفض')}</button></>}</div></td></tr>)}


   </tbody></table>


   {!(redeliverySettlements.items||[]).length&&<div className="empty">{t(lang,'rd.empty','لا توجد تسويات إرجاع مسجلة.')}</div>}


   </div>


  </section>


  <section className="panel modulepanel" style={{marginTop:16}}>
   <div className="sectionhead"><div><h2>{t(lang,'lease.lessorPayment.title','دفعات المؤجر إلى المشغل')}</h2><p>{t(lang,'lease.lessorPayment.hint','تسجيل المبالغ التي يدفعها المؤجر للمشغل: ائتمان احتياطي الصيانة، استرداد الوديعة، تعويض تكاليف. ترتبط دفعات ائتمان الاحتياطي بتسوية معتمدة ولا تتجاوز رصيدها المتبقي.')}</p></div>{canSave&&<button type="button" className="primary" disabled={busy||!contracts.some((c:any)=>c.state==='approved')} onClick={()=>openLessorPayForm()}><Plus size={16}/> {t(lang,'lease.lessorPayment.new','تسجيل دفعة من المؤجر')}</button>}</div>
   {error&&!lessorPayForm&&<p className="error" role="alert">{error}</p>}
   <div className="tablewrap"><table><thead><tr><th>{t(lang,'lease.lessorPayment.col.code','الرمز')}</th><th>{t(lang,'lease.lessorPayment.col.contract','عقد الإيجار')}</th><th>{t(lang,'lease.lessorPayment.col.category','التصنيف')}</th><th>{t(lang,'lease.lessorPayment.col.amount','المبلغ')}</th><th>{t(lang,'lease.lessorPayment.col.date','تاريخ الدفع')}</th><th>{t(lang,'lease.lessorPayment.col.method','الطريقة')}</th><th>{t(lang,'lease.lessorPayment.col.reference','المرجع')}</th><th>{t(lang,'lease.lessorPayment.col.actions','إجراءات')}</th></tr></thead><tbody>
    {lessorPayments.map((p:any)=>{const ct=contracts.find((c:any)=>c.id===p.data?.contractId);const st=settlementRows.find((x:any)=>x.id===p.data?.settlementId);return <tr key={p.id}><td className="mono">{p.code||'—'}</td><td>{ct?leaseReference(ct):'—'}{st?` · ${t(lang,'lease.lessorPayment.period','فترة')} ${Number(st.data?.periodIndex)+1}`:''}</td><td>{t(lang,'lease.lessorPayment.cat.'+String(p.data?.category||''),lessorPaymentCategories[String(p.data?.category||'')]||String(p.data?.category||''))}</td><td><strong>{p.data?.currency} {p.data?.amount}</strong></td><td className="mono">{p.data?.paidDate}</td><td>{t(lang,'lease.lessorPayment.method.'+String(p.data?.method||''),lessorPaymentMethods[String(p.data?.method||'')]||String(p.data?.method||''))}</td><td>{p.data?.reference||'—'}{p.data?.notes?` · ${p.data.notes}`:''}</td><td><div className="programactions">{canSave&&<><button type="button" className="iconbutton" disabled={busy} title={t(lang,'lease.lessorPayment.edit','تعديل الدفعة')} aria-label={t(lang,'lease.lessorPayment.edit','تعديل الدفعة')} onClick={()=>openLessorPayForm({id:p.id,etag:p.etag,...p.data})}>✎</button><button type="button" className="iconbutton" disabled={busy} title={t(lang,'lease.lessorPayment.delete','حذف الدفعة')} aria-label={t(lang,'lease.lessorPayment.delete','حذف الدفعة')} onClick={()=>deleteLessorPayment(p)}>×</button></>}</div></td></tr>})}
   </tbody></table></div>
   {!lessorPayments.length&&<div className="empty">{t(lang,'lease.lessorPayment.empty','لا توجد دفعات من المؤجر مسجلة.')}</div>}
  </section>


  <LeasingContractFormModal lang={lang} busy={busy} canSave={canSave} form={form} setForm={setForm} data={data} activeLessors={activeLessors} lessorChoices={lessorChoices} attachmentCategories={attachmentCategories} leaseFiles={leaseFiles} setLeaseFiles={setLeaseFiles} leaseFileCategories={leaseFileCategories} setLeaseFileCategories={setLeaseFileCategories} leaseCategoryErrors={leaseCategoryErrors} setLeaseCategoryErrors={setLeaseCategoryErrors} error={error} reserve={reserve} condition={condition} onSave={save} onClose={()=>setForm(null)}/>
  <LeasingSettlementModal lang={lang} busy={busy} canSave={canSave} form={settleForm} setForm={setSettleForm} settleContract={settleContract} settlePeriod={settlePeriod} todayISO={todayISO} error={error} data={data} onSave={saveSettlement} onClose={()=>setSettleForm(null)}/>
  <LeasingRedeliveryModal lang={lang} busy={busy} canSave={canSave} form={rdForm} setForm={setRdForm} data={data} contracts={contracts} status={status} onSave={async (f:any)=>{const j=await request({action:'save',kind:'redelivery_settlement',id:f.id,etag:f.etag,data:f});if(j){setRdForm(null);await load()}}} onClose={()=>setRdForm(null)}/>
  <LeasingInvoiceModal lang={lang} busy={busy} canSave={canSave} form={invoiceForm} setForm={setInvoiceForm} contract={invoiceForm?contracts.find((c:any)=>c.id===invoiceForm.contractId):null} invoiceRows={invoiceRows} data={data} onSave={saveInvoice} onClose={()=>setInvoiceForm(null)}/>
  <LeasingInvoicePaymentModal lang={lang} busy={busy} form={invoicePayForm} setForm={setInvoicePayForm} onSave={saveInvoicePayment} onClose={()=>setInvoicePayForm(null)}/>
 </section>;


}

