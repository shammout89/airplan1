'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect,useRef,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {Plus,X,RefreshCw,Handshake,CircleAlert} from 'lucide-react';
import {useApprovalAccess,usePendingApproval} from './ApprovalAccess';
import {currencies,repairOrderReasons,repairOutcomes,repairOrderStateLabels,poolTypes,loanDirections,poolStateLabels,loanStateLabels,componentConditions} from '../../lib/pool-labels';
import {planningStateLabels} from '../../lib/planning';

const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:2}):'—'};
const money=(rows:any[])=>(rows||[]).length?rows.map(r=>fmt(r.amount)+' '+r.currency).join(' · '):'—';
const badge=(state:string)=>state==='overdue'?'overdue':['due_soon','out','due'].includes(state)?'soon':state==='approved'||state==='returned'?'ok':'unknown';
const approval=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':'soon';

const emptyOrder=(aircraftId='')=>({aircraftId,componentId:'',vendor:'',orderNumber:'',reason:'scheduled',sentDate:'',expectedReturnDate:'',scope:'',costEstimate:{amount:'',currency:'USD'},warrantyMonths:'0',shippingReference:'',notes:'',conditionAtSend:'serviceable',evidenceVersionIds:[]});
const emptyPool=()=>({poolType:'rotable',name:'',provider:'',agreementRef:'',model:'',feePerDay:'',currency:'USD',maxLoanDays:'30',returnCondition:'',contactEmail:'',notes:'',evidenceVersionIds:[]});
const emptyLoan=(poolId='',aircraftId='')=>({poolId,direction:'borrowed',aircraftId,componentId:'',partNumber:'',serialNumber:'',outDate:'',dueDate:'',returnDate:'',exchangeRef:'',recipient:'',notes:'',evidenceVersionIds:[]});
const emptyReceipt=(orderId='')=>({orderId,receivedDate:'',outcome:'serviceable',certificateRef:'',workPerformed:'',hours:'',cycles:'',costActual:{amount:'',currency:'USD'},newSerialNumber:'',notes:'',conditionAtReceive:'serviceable',evidenceVersionIds:[]});

export default function RepairPools({permissions,onChanged}:{permissions:string[],onChanged?:()=>Promise<void>}){const {lang}=useLanguage();
 const can=(p:string)=>permissions.includes(p),canAct=useApprovalAccess(permissions),pending=usePendingApproval();
 const [data,setData]=useState<any>({orders:[],pools:[],loans:[],receipts:[],aircraft:[],components:[],evidence:[]});
 const [report,setReport]=useState<any>(null);
 const [form,setForm]=useState<any>(null);
 const [selected,setSelected]=useState<string|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function load(){const lang=currentLang();
  const responses=await Promise.all(['repair_order','component_pool','pool_loan','repair_receipt'].map(kind=>apiFetch('/api/control?kind='+kind)).concat([apiFetch('/api/pools')]));
  const bodies:any[]=await Promise.all(responses.map(r=>r.json()));
  const failed=responses.findIndex(r=>!r.ok);
  if(failed>=0)throw Error(bodies[failed].error||t(lang,"pac937909","تعذر تحميل أوامر الإصلاح"));
  const [orders,pools,loans,receipts,report]:any[]=bodies;
  setData({orders:orders.items||[],pools:pools.items||[],loans:loans.items||[],receipts:receipts.items||[],aircraft:orders.aircraft||[],components:orders.components||[],evidence:orders.evidence||[]});
  setReport(report);
 }
 useEffect(()=>{load().catch(e=>setError(t(currentLang(),e.message)))},[]);
 const dlgRef=useRef<HTMLElement|null>(null);const open=!!form;
 useEffect(()=>{if(!open)return;const opener=document.activeElement as HTMLElement|null;const dlg=dlgRef.current;const nodes=()=>Array.from(dlg?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')||[]).filter(n=>n.offsetParent!==null);const first=nodes()[0];(first||dlg)?.focus();const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();setForm(null);return}if(e.key!=='Tab')return;const list=nodes();if(!list.length){e.preventDefault();dlg?.focus();return}const i=list.indexOf(document.activeElement as HTMLElement);if(e.shiftKey){if(i<=0){e.preventDefault();list[list.length-1].focus()}}else if(i<0||i===list.length-1){e.preventDefault();list[0].focus()}};document.addEventListener('keydown',onKey);return()=>{document.removeEventListener('keydown',onKey);if(opener?.isConnected&&!opener.closest('[role="dialog"]'))opener.focus()}},[open]);

 async function request(body:any,success=t(lang,"pce5280d4","تم حفظ السجل وتسجيله في سجل التدقيق.")){
  setBusy(true);setError('');setMessage('');
  try{
   const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();
   if(!r.ok)throw Error(j.error);
   await load();await onChanged?.();setMessage(success);return j;
  }catch(e:any){setError(t(currentLang(),e.message));return null}finally{setBusy(false)}
 }
 const actions=(row:any)=><div className="programactions">
  {row.state==='draft'&&can('manage_technical')&&<button type="button" className="secondary" disabled={busy} onClick={()=>openOrder(row)}>{t(lang,"p6cb5794a","تعديل المسودة")}</button>}
  {[['submit','draft',t(lang,"pedf29691","إرسال للمراجعة")],['review','submitted',t(lang,"p3b31078d","تأكيد المراجعة")],['approve','reviewed',t(lang,"pf8ad8d23","اعتماد")]].filter(([p,st])=>canAct(p,row.id)&&(row.state===st||(p==='approve'&&pending(row.id,'approve')))).map(([p,st,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:row.id,etag:row.etag})}>{label}</button>)}
  {(can('manage_technical')||can('review')||can('approve'))&&['submitted','reviewed'].includes(row.state)&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:row.id,etag:row.etag})}>{t(lang,"p3d050c54","إعادة للمسودة")}</button>}
 </div>;
 function openOrder(row?:any){
  setError('');setMessage('');
  if(!row){setForm({type:'order',data:emptyOrder((data.aircraft||[]).find((a:any)=>a?.data?.profileStatus==='verified')?.id||'')});return}
  const d=structuredClone(row.data);
  setForm({type:'order',id:row.id,etag:row.etag,data:{...d,costEstimate:{amount:String(d.costEstimate?.amount??''),currency:d.costEstimate?.currency||'USD'},warrantyMonths:String(d.warrantyMonths??0),conditionAtSend:d.conditionAtSend||'serviceable'}});
 }
 function openPool(row?:any){
  setError('');setMessage('');
  if(!row){setForm({type:'pool',data:emptyPool()});return}
  const d=structuredClone(row.data);
  setForm({type:'pool',id:row.id,etag:row.etag,data:{...d,feePerDay:String(d.feePerDay??''),maxLoanDays:String(d.maxLoanDays??'')}});
 }
 function openLoan(poolId?:string,row?:any){
  setError('');setMessage('');
  if(!row){setForm({type:'loan',data:emptyLoan(poolId||report?.poolOptions?.[0]?.id||'',(data.aircraft||[]).find((a:any)=>a?.data?.profileStatus==='verified')?.id||'')});return}
  const d=structuredClone(row.data);
  setForm({type:'loan',id:row.id,etag:row.etag,data:{...d,returnDate:d.returnDate||''}});
 }
 function openReceipt(order:any){
  setError('');setMessage('');
  setForm({type:'receipt',data:emptyReceipt(order.id)});
 }
 const kindOf=(type:string)=>type==='order'?'repair_order':type==='pool'?'component_pool':type==='loan'?'pool_loan':'repair_receipt';
 async function save(e:any){
  e.preventDefault();
  const j=await request({action:'save',kind:kindOf(form.type),id:form.id,etag:form.etag,data:form.data});
  if(j){if(form.type==='order')setSelected(j.id);setForm(null)}
 }
 const set=(key:string,value:any)=>setForm({...form,data:{...form.data,[key]:value}});
 const totals=report?.totals||{};
 const orders:any[]=data.orders||[];
 const activeOrder=orders.find((r:any)=>r.id===selected)||null;
 const orderStatus=(row:any)=>report?.orders?.find((o:any)=>o.orderId===row.id)||null;
 const detail=activeOrder?orderStatus(activeOrder):null;
 const canOrder=can('manage_technical'),canInventory=can('manage_inventory');
 const loanPool=(loanId:string)=>report?.pools?.find((p:any)=>p.poolId===loanId);
 return <section className="panel modulepanel poolpanel">
  <div className="sectionhead">
   <div><h2>{t(lang,"p50040198","أوامر الإصلاح ومجمعات المكونات")}</h2><p>{t(lang,"pc070a6f1","إرسال الوحدات إلى ورش خارجية، توثيق استلامها بشهادة إفراج، وإعارة وحدات دوارة من وإلى المجمعات.")}</p></div>
   <div className="programactions"><button type="button" className="secondary" disabled={busy} onClick={()=>load().catch(e=>setError(e.message))}><RefreshCw size={15}/> {t(lang,"p4309a75e","تحديث")}</button>{canOrder&&<button type="button" className="primary" disabled={busy} onClick={()=>openOrder()}><Plus size={16}/> {t(lang,"p32fd2392","أمر إصلاح")}</button>}{canInventory&&<button type="button" className="primary" disabled={busy} onClick={()=>openPool()}><Plus size={16}/> {t(lang,"p48e8d4aa","مجمع مكونات")}</button>}</div>
  </div>
  {message&&<div className="notice" role="status">{message}</div>}
  {error&&!form&&<div className="error" role="alert">{error}</div>}
  <div className="stats pool-stats">
   <div className="stat"><div>{t(lang,"p1adfcf1c","أوامر مفتوحة")}<span className="statdot blue"/></div><strong>{fmt(totals.openOrders??0)}</strong><small>{fmt(totals.approvedOrders??0)}  {t(lang,"p11bc0612","أمرًا معتمدًا")}</small></div>
   <div className="stat"><div>{t(lang,"p8f8b61d5","أوامر متأخرة")}<span className="statdot red"/></div><strong>{fmt(totals.overdueOrders??0)}</strong><small>{fmt(totals.dueSoonOrders??0)}  {t(lang,"p67ba2bc7","عودة خلال 7 أيام")}</small></div>
   <div className="stat"><div>{t(lang,"p4fb525bd","إعارات مفتوحة")}<span className="statdot amber"/></div><strong>{fmt(totals.openLoans??0)}</strong><small>{fmt(totals.overdueLoans??0)}  {t(lang,"p5e429e22","متأخرة الإرجاع")}</small></div>
   <div className="stat"><div>{t(lang,"p00eb4bf1","أجرة إعارة مستحقة")}<span className="statdot green"/></div><strong>{money(totals.loanCosts)}</strong><small>{money(totals.loanIncome)!=='—'?t(lang,"p9ca96272","إيراد إعارة: ")+money(totals.loanIncome):t(lang,"pf38c64e5","تقدير من أيام الإعارة")}</small></div>
  </div>
  {report?.totals?.unserviceableReturns>0&&<div className="notice" role="status"><CircleAlert size={14}/> {report.totals.unserviceableReturns}  {t(lang,"pc614739a","وحدة عادت غير صالحة أو مشطوبة؛ راجع أثرها على صلاحية الطائرة.")}</div>}
  <div className="tablewrap"><table><thead><tr><th>{t(lang,"pb5a8622f","أمر الإصلاح")}</th><th>{t(lang,"pf0abcf22","الهدف")}</th><th>{t(lang,"p4e174af6","الورشة والسبب")}</th><th>{t(lang,"p0184c6f1","التواريخ")}</th><th>{t(lang,"p1d4e3efa","التكلفة")}</th><th>{t(lang,"pd6370401","الحالة")}</th><th></th></tr></thead><tbody>
   {orders.map((row:any)=>{const s=orderStatus(row);return <tr key={row.id} className={selected===row.id?'selected':''}>
    <td><button type="button" className="link" onClick={()=>setSelected(row.id)}><strong className="mono">{row.data.orderNumber}</strong></button><small className="mono">{row.code}</small></td>
    <td><small>{s?.aircraft||data.aircraft.find((a:any)=>a.id===row.data.aircraftId)?.data?.name||'—'}</small>{row.data.componentId&&<small>{t(lang,"p648067e9","مكون: {a}",{a:data.components.find((c:any)=>c.id===row.data.componentId)?.data?.name||row.data.componentId})}</small>}</td>
    <td>{row.data.vendor}<small>{t(lang,repairOrderReasons[row.data.reason])||row.data.reason}</small></td>
    <td><small>{t(lang,"pf6f000aa","إرسال {a}",{a:row.data.sentDate})}</small><small>{row.data.expectedReturnDate?t(lang,"p3dbf71fd","عودة متوقعة ")+row.data.expectedReturnDate:t(lang,"p62fc9ffb","بلا تاريخ عودة")}</small></td>
    <td>{fmt(row.data.costEstimate?.amount)}<small>{row.data.costEstimate?.currency||''}</small></td>
    <td><span className={'badge '+badge(row.state==='approved'?s?.state||'unknown':'pending')}>{row.state==='approved'?t(lang,repairOrderStateLabels[s?.state||'unknown']):t(lang,repairOrderStateLabels.pending)}</span>{s?.daysLate>0&&<small className="error-text">{t(lang,"pb04b5c31","تأخر {a} يوم",{a:fmt(s.daysLate)})}</small>}{s?.receipt&&<small>{t(lang,"p15f76bb4","استلام {a}",{a:s.receipt.receivedDate})}</small>}</td>
    <td><span className={'badge '+approval(row.state)}>{t(lang,planningStateLabels[row.state])||row.state}</span></td>
   </tr>})}
  </tbody></table>
  {!orders.length&&<div className="empty">{t(lang,"pf0de19be","لا توجد أوامر إصلاح. أنشئ أمرًا لورشة خارجية بعد اعتماد الطائرة أو المكون.")}</div>}
  </div>
  {activeOrder&&<section className="panel planningdetail pool-detail">
   <div className="sectionhead"><div><h2>{activeOrder.data.orderNumber} — {activeOrder.data.vendor}</h2><p>{t(lang,repairOrderReasons[activeOrder.data.reason])} · {activeOrder.data.scope.slice(0,160)}</p></div><span className={'badge '+approval(activeOrder.state)}>{t(lang,planningStateLabels[activeOrder.state])||activeOrder.state}</span></div>
   {actions(activeOrder)}
   {detail?<>
    <div className="programmeta">
     <div><small>{t(lang,"p3a403b7f","الحالة التشغيلية")}</small><strong>{t(lang,repairOrderStateLabels[detail.state])||detail.state}</strong><small>{detail.daysOpen}  {t(lang,"pc91f6299","يومًا منذ الإرسال")}</small></div>
     <div><small>{t(lang,"p09b786e8","العودة المتوقعة")}</small><strong>{detail.expectedReturnDate||'—'}</strong><small>{detail.daysLate>0?t(lang,"p724561ea","متأخر {a} يومًا",{a:String(detail.daysLate)}):t(lang,"pf8692a48","لا تأخير مسجل")}</small></div>
     <div><small>{t(lang,"p9e1bcb22","الضمان")}</small><strong>{activeOrder.data.warrantyMonths}  {t(lang,"p2ec99ebd","شهرًا")}</strong><small>{activeOrder.data.shippingReference||t(lang,"p18f3c8b9","بلا مرجع شحن")}</small></div>
     <div><small>{t(lang,"pconditionsend","Unit condition at send")}</small><strong>{t(lang,componentConditions[detail.conditionAtSend||'serviceable'])||detail.conditionAtSend}</strong></div>
     <div><small>{t(lang,"p18e4d8f4","التكلفة التقديرية")}</small><strong>{fmt(detail.costEstimate.amount)} {detail.costEstimate.currency}</strong><small>{detail.costActual?t(lang,"p8ab2265a","الفعلي: {a} {b}",{a:String(fmt(detail.costActual.amount)),b:String(detail.costActual.currency)}):t(lang,"pbaa81cae","لم يُسجل استلام")}</small></div>
    </div>
    {detail.receipt?<div className="pool-receipt">
     <h3>{t(lang,"pf001347d","استلام الوحدة")}</h3>
     <div className="programmeta">
      <div><small>{t(lang,"pdfcba0da","تاريخ الاستلام")}</small><strong>{detail.receipt.receivedDate}</strong></div>
      <div><small>{t(lang,"p09336069","النتيجة")}</small><strong>{t(lang,repairOutcomes[detail.receipt.outcome])||detail.receipt.outcome}</strong></div>
      <div><small>{t(lang,"p58055460","شهادة الإفراج")}</small><strong className="mono">{detail.receipt.certificateRef}</strong></div>
      <div><small>{t(lang,"pc49f0378","العداد عند الاستلام")}</small><strong>{fmt(detail.receipt.hours)} FH · {fmt(detail.receipt.cycles)} FC</strong></div>
      <div><small>{t(lang,"p8c19557c","الرقم التسلسلي الجديد")}</small><strong className="mono">{detail.receipt.newSerialNumber||'—'}</strong></div>
      <div><small>{t(lang,"pconditionrecv","Unit condition at receive")}</small><strong>{t(lang,componentConditions[detail.receipt.conditionAtReceive||'serviceable'])||detail.receipt.conditionAtReceive}</strong></div>
     </div>
    </div>:<div className="notice">{activeOrder.state==='approved'?(canOrder?t(lang,"p26cbceee","سجّل الاستلام عند عودة الوحدة مع شهادة الإفراج."):<>{t(lang,"p078d632c","بانتظار تسجيل الاستلام من فريق الصيانة.")}</>):t(lang,"p5bac0938","يُسجل الاستلام بعد اعتماد أمر الإصلاح.")}{activeOrder.state==='approved'&&canOrder&&<button type="button" className="primary" disabled={busy} onClick={()=>openReceipt(activeOrder)}>{t(lang,"p0517bbed","تسجيل الاستلام")}</button>}</div>}
   </>:<div className="notice">{t(lang,"p08066b3c","تظهر الحالة التشغيلية بعد اعتماد أمر الإصلاح.")}</div>}
  </section>}
  <div className="sectionhead poolfleet"><div><h2>{t(lang,"p06fa87e5","مجمعات المكونات والإعارات")}</h2><p>{t(lang,"p1a27041c","أجرة الإعارة تقديرية من أيام الاحتجاز ومعدل المجمع؛ الأرقام لا تُرحّل إلى الفواتير تلقائيًا.")}</p></div></div>
  <div className="tablewrap"><table><thead><tr><th>{t(lang,"pa9f12412","المجمع")}</th><th>{t(lang,"peb6f1440","الجهة والاتفاقية")}</th><th>{t(lang,"pb2865476","المعدل اليومي")}</th><th>{t(lang,"pf0a5da0a","الحد الأقصى")}</th><th>{t(lang,"p25c8ce20","الإعارات")}</th><th>{t(lang,"pd6370401","الحالة")}</th><th></th></tr></thead><tbody>
   {data.pools.map((row:any)=>{const s=report?.pools?.find((p:any)=>p.poolId===row.id);return <tr key={row.id}>
    <td><strong>{row.data.name}</strong><small>{t(lang,poolTypes[row.data.poolType])||row.data.poolType}{row.data.model?' · '+row.data.model:''}</small></td>
    <td>{row.data.provider}<small className="mono">{row.data.agreementRef}</small></td>
    <td>{fmt(row.data.feePerDay)}<small>{row.data.currency}</small></td>
    <td>{fmt(row.data.maxLoanDays)}<small>{t(lang,"p8faf56ac","يومًا")}</small></td>
    <td><small>{t(lang,"p639f4bc4","مفتوحة {a}",{a:fmt(s?.openLoans??0)})}</small><small className={s?.overdueLoans?'error-text':''}>{t(lang,"pe449c424","متأخرة {a}",{a:fmt(s?.overdueLoans??0)})}</small></td>
    <td><span className={'badge '+approval(row.state)}>{t(lang,planningStateLabels[row.state])||t(lang,poolStateLabels[row.state])||row.state}</span></td>
    <td>{row.state==='approved'&&canInventory?<button type="button" className="secondary" disabled={busy} onClick={()=>openLoan(row.id)}><Handshake size={14}/> {t(lang,"p8cdf25c0","إعارة")}</button>:null}</td>
   </tr>})}
  </tbody></table>
  {!data.pools.length&&<div className="empty">{t(lang,"p6e05e188","لا توجد مجمعات مكونات مسجلة.")}</div>}
  </div>
  <div className="tablewrap"><table><thead><tr><th>{t(lang,"p44501491","الوحدة")}</th><th>{t(lang,"pa9f12412","المجمع")}</th><th>{t(lang,"p93ec4216","الاتجاه والطائرة")}</th><th>{t(lang,"p286f2b62","الخروج / الاستحقاق")}</th><th>{t(lang,"pe79963de","المدة والأجرة")}</th><th>{t(lang,"pd6370401","الحالة")}</th><th></th></tr></thead><tbody>
   {(report?.loans||[]).map((loan:any)=><tr key={loan.loanId}>
    <td><strong className="mono">{loan.serialNumber}</strong><small className="mono">{loan.partNumber}</small></td>
    <td>{loan.poolName}<small className="mono">{loanPool(loan.poolId)?.agreementRef||''}</small></td>
    <td>{t(lang,loanDirections[loan.direction])||loan.direction}<small>{loan.aircraft||'—'}{loan.componentId?' · '+loan.componentId:''}</small></td>
    <td><small>{t(lang,"p94e7c97b","خروج {a}",{a:loan.outDate})}</small><small>{t(lang,"p7803db3e","استحقاق {a}{b}",{a:loan.dueDate,b:loan.returnDate?t(lang,"p35c3730b"," · أُعيدت ")+loan.returnDate:''})}</small></td>
    <td>{fmt(loan.daysOut)}  {t(lang,"p8faf56ac","يومًا")}<small>{fmt(loan.fee.amount)} {loan.fee.currency} ({loan.fee.direction==='cost'?t(lang,"p78b7f6b0","تكلفة"):t(lang,"pb0838600","إيراد")})</small></td>
    <td><span className={'badge '+badge(loan.state)}>{t(lang,loanStateLabels[loan.state])||loan.state}</span>{loan.overdueDays>0&&<small className="error-text">{t(lang,"p4f7da841","تأخر {a} يومًا",{a:loan.overdueDays})}</small>}{loan.beyondPoolTerm&&<small className="error-text">{t(lang,"p9d4f311d","تجاوز مدة الاتفاقية")}</small>}</td>
    <td>{canInventory&&!loan.returnDate&&<button type="button" className="secondary" disabled={busy} onClick={()=>{const row=data.loans.find((r:any)=>r.id===loan.loanId);if(row)openLoan(row.data.poolId,row)}}>{t(lang,"p5c48cf37","تسجيل الإرجاع")}</button>}</td>
   </tr>)}
  </tbody></table>
  {!(report?.loans||[]).length&&<div className="empty">{t(lang,"pdb54380e","لا توجد إعارات معتمدة.")}</div>}
  </div>
  {form&&<div className="overlay"><section ref={dlgRef} tabIndex={-1} className="modal programmodal" role="dialog" aria-modal="true" aria-label={form.type==='order'?t(lang,"pfaa89297","أمر إصلاح خارجي"):form.type==='pool'?t(lang,"p48e8d4aa","مجمع مكونات"):form.type==='loan'?t(lang,"pde542cf5","إعارة مكون"):t(lang,"pdd6eb173","استلام إصلاح")}>
   <div className="sectionhead"><h2>{form.id?t(lang,"pb4f76c3a","تعديل"):form.type==='order'?t(lang,"p3d0deb2d","أمر إصلاح جديد"):form.type==='pool'?t(lang,"p8bdeb245","مجمع مكونات جديد"):form.type==='loan'?t(lang,"pde542cf5","إعارة مكون"):t(lang,"pa52f7ec9","استلام وحدة من الإصلاح")}</h2><button type="button" className="iconbutton" disabled={busy} onClick={()=>setForm(null)} aria-label={t(lang,"p5bf826c5","إغلاق")}><X/></button></div>
   <form onSubmit={save}><fieldset className="formfieldset" disabled={busy}>
    {error&&<div className="error" role="alert">{error}</div>}
    {form.type==='order'&&<div className="formgrid">
     <label>{t(lang,"pbd1c8c01","الطائرة")}<select required value={form.data.aircraftId} disabled={!!form.id} onChange={e=>set('aircraftId',e.target.value)}><option value="">{t(lang,"pbfb9bd45","اختر…")}</option>{(data.aircraft||[]).filter((a:any)=>a?.data?.profileStatus==='verified').map((a:any)=><option key={a.id} value={a.id}>{a.data?.name||a.id}</option>)}</select></label>
     <label>{t(lang,"pa232f19b","أو المكون (بدل الطائرة)")}<select value={form.data.componentId} disabled={!!form.id} onChange={e=>set('componentId',e.target.value)}><option value="">{t(lang,"pde3382ed","بدون مكون")}</option>{data.components.map((c:any)=><option key={c.id} value={c.id}>{c.data?.name||c.code}</option>)}</select><small className="hint">{t(lang,"pd2f28379","اختيار مكون يلغي تحديد الطائرة.")}</small></label>
     <label>{t(lang,"pf94dd6bf","ورشة الإصلاح")}<input required maxLength={150} value={form.data.vendor} onChange={e=>set('vendor',e.target.value)}/></label>
     <label>{t(lang,"p53db4688","رقم أمر الإصلاح")}<input required maxLength={80} readOnly={!!form.id} value={form.data.orderNumber} onChange={e=>set('orderNumber',e.target.value)}/></label>
     <label>{t(lang,"pa2e93da9","السبب")}<select value={form.data.reason} onChange={e=>set('reason',e.target.value)}>{Object.entries(repairOrderReasons).map(([k,v])=><option key={k} value={k}>{t(lang,v)}</option>)}</select></label>
     <label>{t(lang,"pconditionsend","Unit condition at send")}<select value={form.data.conditionAtSend||'serviceable'} onChange={e=>set('conditionAtSend',e.target.value)}>{Object.entries(componentConditions).map(([k,v])=><option key={k} value={k}>{t(lang,v)}</option>)}</select></label>
     <label>{t(lang,"p2123d7a7","تاريخ الإرسال")}<input type="date" required value={form.data.sentDate} onChange={e=>set('sentDate',e.target.value)}/></label>
     <label>{t(lang,"p09b786e8","العودة المتوقعة")}<input type="date" value={form.data.expectedReturnDate} onChange={e=>set('expectedReturnDate',e.target.value)}/></label>
     <label>{t(lang,"p35e8482e","مدة الضمان (أشهر)")}<input type="number" min={0} max={120} value={form.data.warrantyMonths} onChange={e=>set('warrantyMonths',e.target.value)}/></label>
     <label>{t(lang,"p18e4d8f4","التكلفة التقديرية")}<input type="number" min={0} step="any" value={form.data.costEstimate?.amount??''} onChange={e=>setForm({...form,data:{...form.data,costEstimate:{...form.data.costEstimate,amount:e.target.value}}})}/></label>
     <label>{t(lang,"pb9357d91","العملة")}<select value={form.data.costEstimate?.currency} onChange={e=>setForm({...form,data:{...form.data,costEstimate:{...form.data.costEstimate,currency:e.target.value}}})}>{Object.entries(currencies).map(([k,v])=><option key={k} value={k}>{k} — {t(lang,v)}</option>)}</select></label>
     <label>{t(lang,"p522c0a03","مرجع الشحن")}<input maxLength={100} value={form.data.shippingReference} onChange={e=>set('shippingReference',e.target.value)}/></label>
     <label className="cert-notes">{t(lang,"p71567f46","نطاق العمل المطلوب")}<textarea required rows={3} maxLength={2000} value={form.data.scope} onChange={e=>set('scope',e.target.value)}/></label>
     <label className="cert-notes">{t(lang,"p48065634","ملاحظات")}<textarea rows={2} maxLength={2000} value={form.data.notes} onChange={e=>set('notes',e.target.value)}/></label>
     <label>{t(lang,"pb1eea55d","مستندات منشورة (مطلوبة للاعتماد)")}<select multiple value={form.data.evidenceVersionIds||[]} onChange={e=>set('evidenceVersionIds',Array.from(e.target.selectedOptions).map(o=>o.value))}>{data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select></label>
    </div>}
    {form.type==='pool'&&<div className="formgrid">
     <label>{t(lang,"p0ef511b5","نوع المجمع")}<select value={form.data.poolType} onChange={e=>set('poolType',e.target.value)}>{Object.entries(poolTypes).map(([k,v])=><option key={k} value={k}>{t(lang,v)}</option>)}</select></label>
     <label>{t(lang,"p57cec9aa","اسم المجمع")}<input required maxLength={150} value={form.data.name} onChange={e=>set('name',e.target.value)}/></label>
     <label>{t(lang,"pf541dca4","الجهة")}<input required maxLength={150} value={form.data.provider} onChange={e=>set('provider',e.target.value)}/></label>
     <label>{t(lang,"p64429007","مرجع الاتفاقية")}<input required maxLength={100} readOnly={!!form.id} value={form.data.agreementRef} onChange={e=>set('agreementRef',e.target.value)}/></label>
     <label>{t(lang,"p84f342f4","طراز الانطباق")}<input maxLength={80} value={form.data.model} onChange={e=>set('model',e.target.value)}/></label>
     <label>{t(lang,"pccd5d3ef","الأجرة اليومية")}<input type="number" min={0} step="any" value={form.data.feePerDay} onChange={e=>set('feePerDay',e.target.value)}/></label>
     <label>{t(lang,"pb9357d91","العملة")}<select value={form.data.currency} onChange={e=>set('currency',e.target.value)}>{Object.entries(currencies).map(([k,v])=><option key={k} value={k}>{k} — {t(lang,v)}</option>)}</select></label>
     <label>{t(lang,"pcbaddd7e","الحد الأقصى لأيام الإعارة")}<input type="number" required min={1} max={3650} value={form.data.maxLoanDays} onChange={e=>set('maxLoanDays',e.target.value)}/></label>
     <label>{t(lang,"p36f3c240","بريد جهة المجمع")}<input type="email" maxLength={200} value={form.data.contactEmail} onChange={e=>set('contactEmail',e.target.value)}/></label>
     <label className="cert-notes">{t(lang,"p9e47b394","شرط الإرجاع")}<textarea rows={2} maxLength={500} value={form.data.returnCondition} onChange={e=>set('returnCondition',e.target.value)}/></label>
     <label className="cert-notes">{t(lang,"p48065634","ملاحظات")}<textarea rows={2} maxLength={2000} value={form.data.notes} onChange={e=>set('notes',e.target.value)}/></label>
     <label>{t(lang,"p908778c6","مستندات منشورة (الاتفاقية — مطلوبة للاعتماد)")}<select multiple value={form.data.evidenceVersionIds||[]} onChange={e=>set('evidenceVersionIds',Array.from(e.target.selectedOptions).map(o=>o.value))}>{data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select></label>
    </div>}
    {form.type==='loan'&&<div className="formgrid">
     <label>{t(lang,"pa9f12412","المجمع")}<select required disabled={!!form.id} value={form.data.poolId} onChange={e=>set('poolId',e.target.value)}><option value="">{t(lang,"pbfb9bd45","اختر…")}</option>{(report?.poolOptions||[]).map((p:any)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
     <label>{t(lang,"p63db0822","الاتجاه")}<select disabled={!!form.id} value={form.data.direction} onChange={e=>set('direction',e.target.value)}>{Object.entries(loanDirections).map(([k,v])=><option key={k} value={k}>{t(lang,v)}</option>)}</select></label>
     <label>{t(lang,"pbd1c8c01","الطائرة")}<select required={form.data.direction==='borrowed'} value={form.data.aircraftId} onChange={e=>set('aircraftId',e.target.value)}><option value="">{t(lang,"p4a46afc8","بدون")}</option>{(data.aircraft||[]).filter((a:any)=>a?.data?.profileStatus==='verified').map((a:any)=><option key={a.id} value={a.id}>{a.data?.name||a.id}</option>)}</select></label>
     <label>{t(lang,"p72a26280","المكون المرتبط")}<select value={form.data.componentId} onChange={e=>set('componentId',e.target.value)}><option value="">{t(lang,"p4a46afc8","بدون")}</option>{data.components.map((c:any)=><option key={c.id} value={c.id}>{c.data?.name||c.code}</option>)}</select></label>
     <label>{t(lang,"pfa1f4593","رقم القطعة")}<input required maxLength={80} value={form.data.partNumber} onChange={e=>set('partNumber',e.target.value)}/></label>
     <label>{t(lang,"p44918b75","الرقم التسلسلي")}<input required maxLength={80} readOnly={!!form.id} value={form.data.serialNumber} onChange={e=>set('serialNumber',e.target.value)}/></label>
     <label>{t(lang,"p8f3e26bd","تاريخ الخروج")}<input type="date" required value={form.data.outDate} onChange={e=>set('outDate',e.target.value)}/></label>
     <label>{t(lang,"p05f00313","تاريخ الاستحقاق")}<input type="date" required value={form.data.dueDate} onChange={e=>set('dueDate',e.target.value)}/></label>
     <label>{t(lang,"p534ee048","تاريخ الإرجاع")}<input type="date" value={form.data.returnDate} onChange={e=>set('returnDate',e.target.value)}/></label>
     <label>{t(lang,"p101373db","مرجع التبديل")}<input maxLength={100} value={form.data.exchangeRef} onChange={e=>set('exchangeRef',e.target.value)}/></label>
     <label>{t(lang,"pc5ff9e35","الجهة المستلمة (للإعارة الخارجية)")}<input maxLength={150} value={form.data.recipient} onChange={e=>set('recipient',e.target.value)}/></label>
     <label className="cert-notes">{t(lang,"p48065634","ملاحظات")}<textarea rows={2} maxLength={2000} value={form.data.notes} onChange={e=>set('notes',e.target.value)}/></label>
     <label>{t(lang,"pb1eea55d","مستندات منشورة (مطلوبة للاعتماد)")}<select multiple value={form.data.evidenceVersionIds||[]} onChange={e=>set('evidenceVersionIds',Array.from(e.target.selectedOptions).map(o=>o.value))}>{data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select></label>
    </div>}
    {form.type==='receipt'&&<div className="formgrid">
     <label>{t(lang,"pdfcba0da","تاريخ الاستلام")}<input type="date" required value={form.data.receivedDate} onChange={e=>set('receivedDate',e.target.value)}/></label>
     <label>{t(lang,"p09336069","النتيجة")}<select value={form.data.outcome} onChange={e=>set('outcome',e.target.value)}>{Object.entries(repairOutcomes).map(([k,v])=><option key={k} value={k}>{t(lang,v)}</option>)}</select></label>
     <label>{t(lang,"pconditionrecv","Unit condition at receive")}<select value={form.data.conditionAtReceive||'serviceable'} onChange={e=>set('conditionAtReceive',e.target.value)}>{Object.entries(componentConditions).map(([k,v])=><option key={k} value={k}>{t(lang,v)}</option>)}</select></label>
     <label>{t(lang,"pbc95cc2a","مرجع شهادة الإفراج (Form 1 / 8130-3)")}<input required maxLength={120} value={form.data.certificateRef} onChange={e=>set('certificateRef',e.target.value)}/></label>
     <label>{t(lang,"p6aec0112","الساعات عند الاستلام")}<input type="number" min={0} step="any" value={form.data.hours} onChange={e=>set('hours',e.target.value)}/></label>
     <label>{t(lang,"pf6979e20","الدورات عند الاستلام")}<input type="number" min={0} value={form.data.cycles} onChange={e=>set('cycles',e.target.value)}/></label>
     <label>{t(lang,"p8c19557c","الرقم التسلسلي الجديد")}<input maxLength={80} value={form.data.newSerialNumber} onChange={e=>set('newSerialNumber',e.target.value)}/></label>
     <label>{t(lang,"p169fef97","التكلفة الفعلية")}<input type="number" min={0} step="any" value={form.data.costActual?.amount??''} onChange={e=>setForm({...form,data:{...form.data,costActual:{...form.data.costActual,amount:e.target.value}}})}/></label>
     <label>{t(lang,"pb9357d91","العملة")}<select value={form.data.costActual?.currency} onChange={e=>setForm({...form,data:{...form.data,costActual:{...form.data.costActual,currency:e.target.value}}})}>{Object.entries(currencies).map(([k,v])=><option key={k} value={k}>{k} — {t(lang,v)}</option>)}</select></label>
     <label className="cert-notes">{t(lang,"p1a803a77","العمل المنفذ")}<textarea rows={2} maxLength={2000} value={form.data.workPerformed} onChange={e=>set('workPerformed',e.target.value)}/></label>
     <label className="cert-notes">{t(lang,"p48065634","ملاحظات")}<textarea rows={2} maxLength={2000} value={form.data.notes} onChange={e=>set('notes',e.target.value)}/></label>
     <label>{t(lang,"p77bec890","مستندات منشورة (شهادة الإفراج — مطلوبة للاعتماد)")}<select multiple value={form.data.evidenceVersionIds||[]} onChange={e=>set('evidenceVersionIds',Array.from(e.target.selectedOptions).map(o=>o.value))}>{data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select></label>
    </div>}
   </fieldset>
   <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!(form.type==='order'?canOrder:form.type==='pool'||form.type==='loan'?canInventory:canOrder)}>{busy?t(lang,"p97f917e1","جارٍ الحفظ…"):t(lang,"p76bbdf87","حفظ المسودة")}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setForm(null)}>{t(lang,"pe776b020","إلغاء")}</button></div>
   </form>
  </section></div>}
 </section>;
}
