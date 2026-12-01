'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {Plus,X,RefreshCw,Handshake,CircleAlert} from 'lucide-react';
import {currencies,repairOrderReasons,repairOutcomes,repairOrderStateLabels,poolTypes,loanDirections,poolStateLabels,loanStateLabels} from '../../lib/pool-labels';
import {planningStateLabels} from '../../lib/planning';

const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:2}):'—'};
const money=(rows:any[])=>(rows||[]).length?rows.map(r=>fmt(r.amount)+' '+r.currency).join(' · '):'—';
const badge=(state:string)=>state==='overdue'?'overdue':['due_soon','out','due'].includes(state)?'soon':state==='approved'||state==='returned'?'ok':'unknown';
const approval=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':'soon';

const emptyOrder=(aircraftId='')=>({aircraftId,componentId:'',vendor:'',orderNumber:'',reason:'scheduled',sentDate:'',expectedReturnDate:'',scope:'',costEstimate:{amount:'',currency:'USD'},warrantyMonths:'0',shippingReference:'',notes:'',evidenceVersionIds:[]});
const emptyPool=()=>({poolType:'rotable',name:'',provider:'',agreementRef:'',model:'',feePerDay:'',currency:'USD',maxLoanDays:'30',returnCondition:'',contactEmail:'',notes:'',evidenceVersionIds:[]});
const emptyLoan=(poolId='',aircraftId='')=>({poolId,direction:'borrowed',aircraftId,componentId:'',partNumber:'',serialNumber:'',outDate:'',dueDate:'',returnDate:'',exchangeRef:'',recipient:'',notes:'',evidenceVersionIds:[]});
const emptyReceipt=(orderId='')=>({orderId,receivedDate:'',outcome:'serviceable',certificateRef:'',workPerformed:'',hours:'',cycles:'',costActual:{amount:'',currency:'USD'},newSerialNumber:'',notes:'',evidenceVersionIds:[]});

export default function RepairPools({permissions,onChanged}:{permissions:string[],onChanged?:()=>Promise<void>}){
 const can=(p:string)=>permissions.includes(p);
 const [data,setData]=useState<any>({orders:[],pools:[],loans:[],receipts:[],aircraft:[],components:[],evidence:[]});
 const [report,setReport]=useState<any>(null);
 const [form,setForm]=useState<any>(null);
 const [selected,setSelected]=useState<string|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function load(){
  const responses=await Promise.all(['repair_order','component_pool','pool_loan','repair_receipt'].map(kind=>apiFetch('/api/control?kind='+kind)).concat([apiFetch('/api/pools')]));
  const bodies:any[]=await Promise.all(responses.map(r=>r.json()));
  const failed=responses.findIndex(r=>!r.ok);
  if(failed>=0)throw Error(bodies[failed].error||'تعذر تحميل أوامر الإصلاح');
  const [orders,pools,loans,receipts,report]:any[]=bodies;
  setData({orders:orders.items||[],pools:pools.items||[],loans:loans.items||[],receipts:receipts.items||[],aircraft:orders.aircraft||[],components:orders.components||[],evidence:orders.evidence||[]});
  setReport(report);
 }
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function request(body:any,success='تم حفظ السجل وتسجيله في سجل التدقيق.'){
  setBusy(true);setError('');setMessage('');
  try{
   const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();
   if(!r.ok)throw Error(j.error);
   await load();await onChanged?.();setMessage(success);return j;
  }catch(e:any){setError(e.message);return null}finally{setBusy(false)}
 }
 const actions=(row:any)=><div className="programactions">
  {row.state==='draft'&&can('manage_technical')&&<button type="button" className="secondary" disabled={busy} onClick={()=>openOrder(row)}>تعديل المسودة</button>}
  {[['submit','draft','إرسال للمراجعة'],['review','submitted','تأكيد المراجعة'],['approve','reviewed','اعتماد']].filter(([p,st])=>can(p)&&row.state===st).map(([p,st,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:row.id,etag:row.etag})}>{label}</button>)}
  {can('manage_technical')&&['submitted','reviewed'].includes(row.state)&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:row.id,etag:row.etag})}>إعادة للمسودة</button>}
 </div>;
 function openOrder(row?:any){
  setError('');setMessage('');
  if(!row){setForm({type:'order',data:emptyOrder(data.aircraft[0]?.id||'')});return}
  const d=structuredClone(row.data);
  setForm({type:'order',id:row.id,etag:row.etag,data:{...d,costEstimate:{amount:String(d.costEstimate?.amount??''),currency:d.costEstimate?.currency||'USD'},warrantyMonths:String(d.warrantyMonths??0)}});
 }
 function openPool(row?:any){
  setError('');setMessage('');
  if(!row){setForm({type:'pool',data:emptyPool()});return}
  const d=structuredClone(row.data);
  setForm({type:'pool',id:row.id,etag:row.etag,data:{...d,feePerDay:String(d.feePerDay??''),maxLoanDays:String(d.maxLoanDays??'')}});
 }
 function openLoan(poolId?:string,row?:any){
  setError('');setMessage('');
  if(!row){setForm({type:'loan',data:emptyLoan(poolId||report?.poolOptions?.[0]?.id||'',data.aircraft[0]?.id||'')});return}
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
   <div><h2>أوامر الإصلاح ومجمعات المكونات</h2><p>إرسال الوحدات إلى ورش خارجية، توثيق استلامها بشهادة إفراج، وإعارة وحدات دوارة من وإلى المجمعات.</p></div>
   <div className="programactions"><button type="button" className="secondary" disabled={busy} onClick={()=>load().catch(e=>setError(e.message))}><RefreshCw size={15}/> تحديث</button>{canOrder&&<button type="button" className="primary" disabled={busy} onClick={()=>openOrder()}><Plus size={16}/> أمر إصلاح</button>}{canInventory&&<button type="button" className="primary" disabled={busy} onClick={()=>openPool()}><Plus size={16}/> مجمع مكونات</button>}</div>
  </div>
  {message&&<div className="notice" role="status">{message}</div>}
  {error&&!form&&<div className="error" role="alert">{error}</div>}
  <div className="stats pool-stats">
   <div className="stat"><div>أوامر مفتوحة<span className="statdot blue"/></div><strong>{fmt(totals.openOrders??0)}</strong><small>{fmt(totals.approvedOrders??0)} أمرًا معتمدًا</small></div>
   <div className="stat"><div>أوامر متأخرة<span className="statdot red"/></div><strong>{fmt(totals.overdueOrders??0)}</strong><small>{fmt(totals.dueSoonOrders??0)} عودة خلال 7 أيام</small></div>
   <div className="stat"><div>إعارات مفتوحة<span className="statdot amber"/></div><strong>{fmt(totals.openLoans??0)}</strong><small>{fmt(totals.overdueLoans??0)} متأخرة الإرجاع</small></div>
   <div className="stat"><div>أجرة إعارة مستحقة<span className="statdot green"/></div><strong>{money(totals.loanCosts)}</strong><small>{money(totals.loanIncome)!=='—'?'إيراد إعارة: '+money(totals.loanIncome):'تقدير من أيام الإعارة'}</small></div>
  </div>
  {report?.totals?.unserviceableReturns>0&&<div className="notice" role="status"><CircleAlert size={14}/> {report.totals.unserviceableReturns} وحدة عادت غير صالحة أو مشطوبة؛ راجع أثرها على صلاحية الطائرة.</div>}
  <div className="tablewrap"><table><thead><tr><th>أمر الإصلاح</th><th>الهدف</th><th>الورشة والسبب</th><th>التواريخ</th><th>التكلفة</th><th>الحالة</th><th></th></tr></thead><tbody>
   {orders.map((row:any)=>{const s=orderStatus(row);return <tr key={row.id} className={selected===row.id?'selected':''}>
    <td><button type="button" className="link" onClick={()=>setSelected(row.id)}><strong className="mono">{row.data.orderNumber}</strong></button><small className="mono">{row.code}</small></td>
    <td><small>{s?.aircraft||data.aircraft.find((a:any)=>a.id===row.data.aircraftId)?.data?.name||'—'}</small>{row.data.componentId&&<small>مكون: {data.components.find((c:any)=>c.id===row.data.componentId)?.data?.name||row.data.componentId}</small>}</td>
    <td>{row.data.vendor}<small>{repairOrderReasons[row.data.reason]||row.data.reason}</small></td>
    <td><small>إرسال {row.data.sentDate}</small><small>{row.data.expectedReturnDate?'عودة متوقعة '+row.data.expectedReturnDate:'بلا تاريخ عودة'}</small></td>
    <td>{fmt(row.data.costEstimate?.amount)}<small>{row.data.costEstimate?.currency||''}</small></td>
    <td><span className={'badge '+badge(row.state==='approved'?s?.state||'unknown':'pending')}>{row.state==='approved'?repairOrderStateLabels[s?.state||'unknown']:repairOrderStateLabels.pending}</span>{s?.daysLate>0&&<small className="error-text">تأخر {fmt(s.daysLate)} يوم</small>}{s?.receipt&&<small>استلام {s.receipt.receivedDate}</small>}</td>
    <td><span className={'badge '+approval(row.state)}>{planningStateLabels[row.state]||row.state}</span></td>
   </tr>})}
  </tbody></table>
  {!orders.length&&<div className="empty">لا توجد أوامر إصلاح. أنشئ أمرًا لورشة خارجية بعد اعتماد الطائرة أو المكون.</div>}
  </div>
  {activeOrder&&<section className="panel planningdetail pool-detail">
   <div className="sectionhead"><div><h2>{activeOrder.data.orderNumber} — {activeOrder.data.vendor}</h2><p>{repairOrderReasons[activeOrder.data.reason]} · {activeOrder.data.scope.slice(0,160)}</p></div><span className={'badge '+approval(activeOrder.state)}>{planningStateLabels[activeOrder.state]||activeOrder.state}</span></div>
   {actions(activeOrder)}
   {detail?<>
    <div className="programmeta">
     <div><small>الحالة التشغيلية</small><strong>{repairOrderStateLabels[detail.state]||detail.state}</strong><small>{detail.daysOpen} يومًا منذ الإرسال</small></div>
     <div><small>العودة المتوقعة</small><strong>{detail.expectedReturnDate||'—'}</strong><small>{detail.daysLate>0?`متأخر ${detail.daysLate} يومًا`:'لا تأخير مسجل'}</small></div>
     <div><small>الضمان</small><strong>{activeOrder.data.warrantyMonths} شهرًا</strong><small>{activeOrder.data.shippingReference||'بلا مرجع شحن'}</small></div>
     <div><small>التكلفة التقديرية</small><strong>{fmt(detail.costEstimate.amount)} {detail.costEstimate.currency}</strong><small>{detail.costActual?`الفعلي: ${fmt(detail.costActual.amount)} ${detail.costActual.currency}`:'لم يُسجل استلام'}</small></div>
    </div>
    {detail.receipt?<div className="pool-receipt">
     <h3>استلام الوحدة</h3>
     <div className="programmeta">
      <div><small>تاريخ الاستلام</small><strong>{detail.receipt.receivedDate}</strong></div>
      <div><small>النتيجة</small><strong>{repairOutcomes[detail.receipt.outcome]||detail.receipt.outcome}</strong></div>
      <div><small>شهادة الإفراج</small><strong className="mono">{detail.receipt.certificateRef}</strong></div>
      <div><small>العداد عند الاستلام</small><strong>{fmt(detail.receipt.hours)} FH · {fmt(detail.receipt.cycles)} FC</strong></div>
      <div><small>الرقم التسلسلي الجديد</small><strong className="mono">{detail.receipt.newSerialNumber||'—'}</strong></div>
     </div>
    </div>:<div className="notice">{activeOrder.state==='approved'?(canOrder?'سجّل الاستلام عند عودة الوحدة مع شهادة الإفراج.':<>بانتظار تسجيل الاستلام من فريق الصيانة.</>):'يُسجل الاستلام بعد اعتماد أمر الإصلاح.'}{activeOrder.state==='approved'&&canOrder&&<button type="button" className="primary" disabled={busy} onClick={()=>openReceipt(activeOrder)}>تسجيل الاستلام</button>}</div>}
   </>:<div className="notice">تظهر الحالة التشغيلية بعد اعتماد أمر الإصلاح.</div>}
  </section>}
  <div className="sectionhead poolfleet"><div><h2>مجمعات المكونات والإعارات</h2><p>أجرة الإعارة تقديرية من أيام الاحتجاز ومعدل المجمع؛ الأرقام لا تُرحّل إلى الفواتير تلقائيًا.</p></div></div>
  <div className="tablewrap"><table><thead><tr><th>المجمع</th><th>الجهة والاتفاقية</th><th>المعدل اليومي</th><th>الحد الأقصى</th><th>الإعارات</th><th>الحالة</th><th></th></tr></thead><tbody>
   {data.pools.map((row:any)=>{const s=report?.pools?.find((p:any)=>p.poolId===row.id);return <tr key={row.id}>
    <td><strong>{row.data.name}</strong><small>{poolTypes[row.data.poolType]||row.data.poolType}{row.data.model?' · '+row.data.model:''}</small></td>
    <td>{row.data.provider}<small className="mono">{row.data.agreementRef}</small></td>
    <td>{fmt(row.data.feePerDay)}<small>{row.data.currency}</small></td>
    <td>{fmt(row.data.maxLoanDays)}<small>يومًا</small></td>
    <td><small>مفتوحة {fmt(s?.openLoans??0)}</small><small className={s?.overdueLoans?'error-text':''}>متأخرة {fmt(s?.overdueLoans??0)}</small></td>
    <td><span className={'badge '+approval(row.state)}>{planningStateLabels[row.state]||poolStateLabels[row.state]||row.state}</span></td>
    <td>{row.state==='approved'&&canInventory?<button type="button" className="secondary" disabled={busy} onClick={()=>openLoan(row.id)}><Handshake size={14}/> إعارة</button>:null}</td>
   </tr>})}
  </tbody></table>
  {!data.pools.length&&<div className="empty">لا توجد مجمعات مكونات مسجلة.</div>}
  </div>
  <div className="tablewrap"><table><thead><tr><th>الوحدة</th><th>المجمع</th><th>الاتجاه والطائرة</th><th>الخروج / الاستحقاق</th><th>المدة والأجرة</th><th>الحالة</th><th></th></tr></thead><tbody>
   {(report?.loans||[]).map((loan:any)=><tr key={loan.loanId}>
    <td><strong className="mono">{loan.serialNumber}</strong><small className="mono">{loan.partNumber}</small></td>
    <td>{loan.poolName}<small className="mono">{loanPool(loan.poolId)?.agreementRef||''}</small></td>
    <td>{loanDirections[loan.direction]||loan.direction}<small>{loan.aircraft||'—'}{loan.componentId?' · '+loan.componentId:''}</small></td>
    <td><small>خروج {loan.outDate}</small><small>استحقاق {loan.dueDate}{loan.returnDate?' · أُعيدت '+loan.returnDate:''}</small></td>
    <td>{fmt(loan.daysOut)} يومًا<small>{fmt(loan.fee.amount)} {loan.fee.currency} ({loan.fee.direction==='cost'?'تكلفة':'إيراد'})</small></td>
    <td><span className={'badge '+badge(loan.state)}>{loanStateLabels[loan.state]||loan.state}</span>{loan.overdueDays>0&&<small className="error-text">تأخر {loan.overdueDays} يومًا</small>}{loan.beyondPoolTerm&&<small className="error-text">تجاوز مدة الاتفاقية</small>}</td>
    <td>{canInventory&&!loan.returnDate&&<button type="button" className="secondary" disabled={busy} onClick={()=>{const row=data.loans.find((r:any)=>r.id===loan.loanId);if(row)openLoan(row.data.poolId,row)}}>تسجيل الإرجاع</button>}</td>
   </tr>)}
  </tbody></table>
  {!(report?.loans||[]).length&&<div className="empty">لا توجد إعارات معتمدة.</div>}
  </div>
  {form&&<div className="overlay"><section className="modal programmodal" role="dialog" aria-modal="true" aria-label={form.type==='order'?'أمر إصلاح خارجي':form.type==='pool'?'مجمع مكونات':form.type==='loan'?'إعارة مكون':'استلام إصلاح'}>
   <div className="sectionhead"><h2>{form.id?'تعديل':form.type==='order'?'أمر إصلاح جديد':form.type==='pool'?'مجمع مكونات جديد':form.type==='loan'?'إعارة مكون':'استلام وحدة من الإصلاح'}</h2><button type="button" className="iconbutton" disabled={busy} onClick={()=>setForm(null)} aria-label="إغلاق"><X/></button></div>
   <form onSubmit={save}><fieldset className="formfieldset" disabled={busy}>
    {error&&<div className="error" role="alert">{error}</div>}
    {form.type==='order'&&<div className="formgrid">
     <label>الطائرة<select required value={form.data.aircraftId} disabled={!!form.id} onChange={e=>set('aircraftId',e.target.value)}><option value="">اختر…</option>{data.aircraft.map((a:any)=><option key={a.id} value={a.id}>{a.data?.name||a.id}</option>)}</select></label>
     <label>أو المكون (بدل الطائرة)<select value={form.data.componentId} disabled={!!form.id} onChange={e=>set('componentId',e.target.value)}><option value="">بدون مكون</option>{data.components.map((c:any)=><option key={c.id} value={c.id}>{c.data?.name||c.code}</option>)}</select><small className="hint">اختيار مكون يلغي تحديد الطائرة.</small></label>
     <label>ورشة الإصلاح<input required maxLength={150} value={form.data.vendor} onChange={e=>set('vendor',e.target.value)}/></label>
     <label>رقم أمر الإصلاح<input required maxLength={80} readOnly={!!form.id} value={form.data.orderNumber} onChange={e=>set('orderNumber',e.target.value)}/></label>
     <label>السبب<select value={form.data.reason} onChange={e=>set('reason',e.target.value)}>{Object.entries(repairOrderReasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label>تاريخ الإرسال<input type="date" required value={form.data.sentDate} onChange={e=>set('sentDate',e.target.value)}/></label>
     <label>العودة المتوقعة<input type="date" value={form.data.expectedReturnDate} onChange={e=>set('expectedReturnDate',e.target.value)}/></label>
     <label>مدة الضمان (أشهر)<input type="number" min={0} max={120} value={form.data.warrantyMonths} onChange={e=>set('warrantyMonths',e.target.value)}/></label>
     <label>التكلفة التقديرية<input type="number" min={0} step="any" value={form.data.costEstimate?.amount??''} onChange={e=>setForm({...form,data:{...form.data,costEstimate:{...form.data.costEstimate,amount:e.target.value}}})}/></label>
     <label>العملة<select value={form.data.costEstimate?.currency} onChange={e=>setForm({...form,data:{...form.data,costEstimate:{...form.data.costEstimate,currency:e.target.value}}})}>{Object.entries(currencies).map(([k,v])=><option key={k} value={k}>{k} — {v}</option>)}</select></label>
     <label>مرجع الشحن<input maxLength={100} value={form.data.shippingReference} onChange={e=>set('shippingReference',e.target.value)}/></label>
     <label className="cert-notes">نطاق العمل المطلوب<textarea required rows={3} maxLength={2000} value={form.data.scope} onChange={e=>set('scope',e.target.value)}/></label>
     <label className="cert-notes">ملاحظات<textarea rows={2} maxLength={2000} value={form.data.notes} onChange={e=>set('notes',e.target.value)}/></label>
     <label>مستندات منشورة (مطلوبة للاعتماد)<select multiple value={form.data.evidenceVersionIds||[]} onChange={e=>set('evidenceVersionIds',Array.from(e.target.selectedOptions).map(o=>o.value))}>{data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select></label>
    </div>}
    {form.type==='pool'&&<div className="formgrid">
     <label>نوع المجمع<select value={form.data.poolType} onChange={e=>set('poolType',e.target.value)}>{Object.entries(poolTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label>اسم المجمع<input required maxLength={150} value={form.data.name} onChange={e=>set('name',e.target.value)}/></label>
     <label>الجهة<input required maxLength={150} value={form.data.provider} onChange={e=>set('provider',e.target.value)}/></label>
     <label>مرجع الاتفاقية<input required maxLength={100} readOnly={!!form.id} value={form.data.agreementRef} onChange={e=>set('agreementRef',e.target.value)}/></label>
     <label>طراز الانطباق<input maxLength={80} value={form.data.model} onChange={e=>set('model',e.target.value)}/></label>
     <label>الأجرة اليومية<input type="number" min={0} step="any" value={form.data.feePerDay} onChange={e=>set('feePerDay',e.target.value)}/></label>
     <label>العملة<select value={form.data.currency} onChange={e=>set('currency',e.target.value)}>{Object.entries(currencies).map(([k,v])=><option key={k} value={k}>{k} — {v}</option>)}</select></label>
     <label>الحد الأقصى لأيام الإعارة<input type="number" required min={1} max={3650} value={form.data.maxLoanDays} onChange={e=>set('maxLoanDays',e.target.value)}/></label>
     <label>بريد جهة المجمع<input type="email" maxLength={200} value={form.data.contactEmail} onChange={e=>set('contactEmail',e.target.value)}/></label>
     <label className="cert-notes">شرط الإرجاع<textarea rows={2} maxLength={500} value={form.data.returnCondition} onChange={e=>set('returnCondition',e.target.value)}/></label>
     <label className="cert-notes">ملاحظات<textarea rows={2} maxLength={2000} value={form.data.notes} onChange={e=>set('notes',e.target.value)}/></label>
     <label>مستندات منشورة (الاتفاقية — مطلوبة للاعتماد)<select multiple value={form.data.evidenceVersionIds||[]} onChange={e=>set('evidenceVersionIds',Array.from(e.target.selectedOptions).map(o=>o.value))}>{data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select></label>
    </div>}
    {form.type==='loan'&&<div className="formgrid">
     <label>المجمع<select required disabled={!!form.id} value={form.data.poolId} onChange={e=>set('poolId',e.target.value)}><option value="">اختر…</option>{(report?.poolOptions||[]).map((p:any)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
     <label>الاتجاه<select disabled={!!form.id} value={form.data.direction} onChange={e=>set('direction',e.target.value)}>{Object.entries(loanDirections).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label>الطائرة<select required={form.data.direction==='borrowed'} value={form.data.aircraftId} onChange={e=>set('aircraftId',e.target.value)}><option value="">بدون</option>{data.aircraft.map((a:any)=><option key={a.id} value={a.id}>{a.data?.name||a.id}</option>)}</select></label>
     <label>المكون المرتبط<select value={form.data.componentId} onChange={e=>set('componentId',e.target.value)}><option value="">بدون</option>{data.components.map((c:any)=><option key={c.id} value={c.id}>{c.data?.name||c.code}</option>)}</select></label>
     <label>رقم القطعة<input required maxLength={80} value={form.data.partNumber} onChange={e=>set('partNumber',e.target.value)}/></label>
     <label>الرقم التسلسلي<input required maxLength={80} readOnly={!!form.id} value={form.data.serialNumber} onChange={e=>set('serialNumber',e.target.value)}/></label>
     <label>تاريخ الخروج<input type="date" required value={form.data.outDate} onChange={e=>set('outDate',e.target.value)}/></label>
     <label>تاريخ الاستحقاق<input type="date" required value={form.data.dueDate} onChange={e=>set('dueDate',e.target.value)}/></label>
     <label>تاريخ الإرجاع<input type="date" value={form.data.returnDate} onChange={e=>set('returnDate',e.target.value)}/></label>
     <label>مرجع التبديل<input maxLength={100} value={form.data.exchangeRef} onChange={e=>set('exchangeRef',e.target.value)}/></label>
     <label>الجهة المستلمة (للإعارة الخارجية)<input maxLength={150} value={form.data.recipient} onChange={e=>set('recipient',e.target.value)}/></label>
     <label className="cert-notes">ملاحظات<textarea rows={2} maxLength={2000} value={form.data.notes} onChange={e=>set('notes',e.target.value)}/></label>
     <label>مستندات منشورة (مطلوبة للاعتماد)<select multiple value={form.data.evidenceVersionIds||[]} onChange={e=>set('evidenceVersionIds',Array.from(e.target.selectedOptions).map(o=>o.value))}>{data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select></label>
    </div>}
    {form.type==='receipt'&&<div className="formgrid">
     <label>تاريخ الاستلام<input type="date" required value={form.data.receivedDate} onChange={e=>set('receivedDate',e.target.value)}/></label>
     <label>النتيجة<select value={form.data.outcome} onChange={e=>set('outcome',e.target.value)}>{Object.entries(repairOutcomes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label>مرجع شهادة الإفراج (Form 1 / 8130-3)<input required maxLength={120} value={form.data.certificateRef} onChange={e=>set('certificateRef',e.target.value)}/></label>
     <label>الساعات عند الاستلام<input type="number" min={0} step="any" value={form.data.hours} onChange={e=>set('hours',e.target.value)}/></label>
     <label>الدورات عند الاستلام<input type="number" min={0} value={form.data.cycles} onChange={e=>set('cycles',e.target.value)}/></label>
     <label>الرقم التسلسلي الجديد<input maxLength={80} value={form.data.newSerialNumber} onChange={e=>set('newSerialNumber',e.target.value)}/></label>
     <label>التكلفة الفعلية<input type="number" min={0} step="any" value={form.data.costActual?.amount??''} onChange={e=>setForm({...form,data:{...form.data,costActual:{...form.data.costActual,amount:e.target.value}}})}/></label>
     <label>العملة<select value={form.data.costActual?.currency} onChange={e=>setForm({...form,data:{...form.data,costActual:{...form.data.costActual,currency:e.target.value}}})}>{Object.entries(currencies).map(([k,v])=><option key={k} value={k}>{k} — {v}</option>)}</select></label>
     <label className="cert-notes">العمل المنفذ<textarea rows={2} maxLength={2000} value={form.data.workPerformed} onChange={e=>set('workPerformed',e.target.value)}/></label>
     <label className="cert-notes">ملاحظات<textarea rows={2} maxLength={2000} value={form.data.notes} onChange={e=>set('notes',e.target.value)}/></label>
     <label>مستندات منشورة (شهادة الإفراج — مطلوبة للاعتماد)<select multiple value={form.data.evidenceVersionIds||[]} onChange={e=>set('evidenceVersionIds',Array.from(e.target.selectedOptions).map(o=>o.value))}>{data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select></label>
    </div>}
   </fieldset>
   <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!(form.type==='order'?canOrder:form.type==='pool'||form.type==='loan'?canInventory:canOrder)}>{busy?'جارٍ الحفظ…':'حفظ المسودة'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setForm(null)}>إلغاء</button></div>
   </form>
  </section></div>}
 </section>;
}
