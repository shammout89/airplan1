'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {Plus,X,RefreshCw,Trash2,Plane,Wallet,Gauge,CalendarClock} from 'lucide-react';
import {leaseTypes,leaseReserveBases,leaseStateLabels,leaseReturnLabels,maxLeaseReserves,leaseFormDefaults} from '../../lib/lease-view';
import {planningStateLabels} from '../../lib/planning';
import {EvidenceList} from './OperationalForm';

const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'—'};
const basisLabel=(b:string)=>leaseReserveBases[b]||b;
const badgeFor=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':state==='submitted'||state==='reviewed'?'soon':'unknown';

export default function Leasing({permissions,onChanged}:{permissions:string[],onChanged?:()=>Promise<void>}){
 const can=(p:string)=>permissions.includes(p);
 const [data,setData]=useState<any>({items:[],aircraft:[],total:0}),[report,setReport]=useState<any>({contracts:[],totals:{}}),[selected,setSelected]=useState<string|null>(null),[form,setForm]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function load(){
  const [control,leasing]=await Promise.all([apiFetch('/api/control?kind=lease_contract'),apiFetch('/api/leasing')]);
  const [c,l]:any[]=await Promise.all([control.json(),leasing.json()]);
  if(!control.ok)throw Error(c.error);if(!leasing.ok)throw Error(l.error);
  setData(c);setReport(l);
 }
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function reload(){await load();await onChanged?.()}
 async function request(body:any){
  setBusy(true);setError('');setMessage('');
  try{const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();if(!r.ok)throw Error(j.error);await reload();setMessage('تم حفظ الإجراء وتسجيله في سجل التدقيق.');return j}
  catch(e:any){setError(e.message);return null}finally{setBusy(false)}
 }
 function open(row?:any){
  setError('');setMessage('');
  if(!row){setForm(leaseFormDefaults(data.aircraft[0]?.id||''));return}
  const d=structuredClone(row.data);
  setForm({...d,id:row.id,etag:row.etag,
   plannedUtilization:{hoursPerDay:String(d.plannedUtilization?.hoursPerDay??''),cyclesPerDay:String(d.plannedUtilization?.cyclesPerDay??'')},
   returnLimits:{hours:String(d.returnLimits?.hours??''),cycles:String(d.returnLimits?.cycles??'')},
   reserves:(d.reserves||[]).map((r:any)=>({code:r.code,basis:r.basis,rate:String(r.rate),cap:r.cap?String(r.cap):'',openingBalance:r.openingBalance?String(r.openingBalance):''}))});
 }
 function reserve(index:number,key:string,value:any){setForm({...form,reserves:form.reserves.map((r:any,i:number)=>i===index?{...r,[key]:value}:r)})}
 async function save(e:any){
  e.preventDefault();
  if(!form.reserves.length){setError('أضف بندًا احتياطيًا واحدًا على الأقل');return}
  const j=await request({action:'save',kind:'lease_contract',id:form.id,etag:form.etag,data:form});
  if(j){setForm(null);setSelected(j.id);setReport(null);await load()}
 }
 const contracts:any[]=data.items||[];
 const active=contracts.find((r:any)=>r.id===selected)||null;
 const status=(row:any)=>report?.contracts?.find((c:any)=>c.contractId===row.id)||null;
 const detail=active?status(active):null;
 const totals=report?.totals||{};
 const canSave=can('manage_technical');
 const actions=(row:any)=><div className="programactions">
  {row.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={busy} onClick={()=>open(row)}>تعديل المسودة</button>}
  {[['submit','draft','إرسال للمراجعة'],['review','submitted','تأكيد المراجعة'],['approve','reviewed','اعتماد العقد']].filter(([p,st])=>can(p)&&row.state===st).map(([p,st,label])=><button type="button" key={p} className="primary" disabled={busy} onClick={()=>request({action:p,id:row.id,etag:row.etag})}>{label}</button>)}
  {canSave&&['submitted','reviewed'].includes(row.state)&&<button type="button" className="secondary" disabled={busy} onClick={()=>request({action:'return',id:row.id,etag:row.etag})}>إعادة للمسودة</button>}
 </div>;
 const returnCard=(label:string,value:any)=>{
  if(!value)return null;
  return <div className="lease-return"><small>{label}</small><strong>{value.limit===null?'غير مسجل':fmt(value.limit)+' إجمالي'}</strong><span className={'badge '+(value.state==='exceeded'?'overdue':value.state==='due'?'soon':value.state==='ok'?'ok':'unknown')}>{leaseReturnLabels[value.state]||value.state}</span><small>{value.projected===null?'لا توقع متاح':'متوقع '+fmt(value.projected)+(value.remaining===null?'':' · متبقٍ '+fmt(value.remaining))}</small></div>;
 };
 return <section className="panel modulepanel leasepanel">
  <div className="sectionhead">
   <div><h2>عقود الإيجار واحتياطي الصيانة (MR)</h2><p>تراكم الاحتياطي من دفتر الرحلات، وتوقع شروط إعادة التسليم على تاريخ انتهاء العقد.</p></div>
   <div className="programactions"><button type="button" className="secondary" disabled={busy} onClick={()=>{setError('');load().catch(e=>setError(e.message))}}><RefreshCw size={15}/> تحديث</button>{canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>open()}><Plus size={16}/> عقد إيجار جديد</button>}</div>
  </div>
  {message&&<div className="notice" role="status">{message}</div>}
  {error&&!form&&<div className="error" role="alert">{error}</div>}
  <div className="stats lease-stats">
   <div className="stat"><div>عقود معتمدة<span className="statdot blue"/></div><strong>{fmt(totals.contracts??0)}</strong><small>ضمن نطاق صلاحياتك</small></div>
   <div className="stat"><div>إجمالي الاحتياطي المستحق<span className="statdot green"/></div><strong>{fmt(totals.accrued)}</strong><small>رصيد MR المتراكم حتى اليوم</small></div>
   <div className="stat"><div>تراكم متوقع حتى الإرجاع<span className="statdot amber"/></div><strong>{fmt(totals.additionalToRedelivery)}</strong><small>{totals.projectedAtRedelivery===null?'لا توقع متاح':'إجمالي متوقع '+fmt(totals.projectedAtRedelivery)}</small></div>
   <div className="stat"><div>تنبيهات شروط الإرجاع<span className="statdot red"/></div><strong>{fmt(totals.returnAlerts??0)}</strong><small>{totals.nextRedelivery?`أقرب تسليم: ${totals.nextRedelivery.aircraft} بعد ${fmt(totals.nextRedelivery.days)} يوم`:'لا عقود سارية'}</small></div>
  </div>
  {report?.partial&&<div className="notice" role="status">بعض العقود بلا سجل استخدام كافٍ أو بلا افتراض استخدام؛ حقول التوقع تظهر «—» بدل تقدير غير موثوق.</div>}
  <div className="tablewrap"><table><thead><tr><th>العقد / الطائرة</th><th>المؤجر والنوع</th><th>نافذة الإيجار</th><th>الاحتياطي المستحق</th><th>توقع الإرجاع</th><th>الحالة</th></tr></thead><tbody>
   {contracts.map((row:any)=>{const s=status(row);return <tr key={row.id}>
    <td><strong>{row.code}</strong><small className="mono">{row.data.reference}</small><small><Plane size={12}/> {s?.aircraft||data.aircraft.find((a:any)=>a.id===row.data.aircraftId)?.name||'—'}</small></td>
    <td>{row.data.lessor}<small>{leaseTypes[row.data.leaseType]||row.data.leaseType}</small></td>
    <td><small>{row.data.accrualStart} → {row.data.redeliveryDate}</small><small>{s?`متبقٍ ${fmt(s.daysToRedelivery)} يوم · ${s.accrual.flights} رحلة مسجلة`:'يلزم اعتماد العقد للحساب'}</small></td>
    <td>{s?<><strong>{fmt(s.totals.accrued)}</strong><small>{s.totals.remainingToCap===null?'بلا سقوف':'متبقٍ حتى السقف '+fmt(s.totals.remainingToCap)}</small></>:<span className="badge unknown">غير معتمد</span>}</td>
    <td>{s?<><small>{leaseReturnLabels[s.projection.returnLimits.hours.state]} · ساعات</small><small>{leaseReturnLabels[s.projection.returnLimits.cycles.state]} · دورات</small></>: '—'}</td>
    <td><span className={'badge '+badgeFor(row.state)}>{planningStateLabels[row.state]||row.state}</span>{s&&<small>{leaseStateLabels[s.state]||s.state}</small>}</td>
   </tr>})}
  </tbody></table>
  {!contracts.length&&<div className="empty">لا توجد عقود إيجار مسجلة. ابدأ بعقد جديد لطائرة متحقق من بطاقتها.</div>}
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
    </div>
    <div className="tablewrap"><table><thead><tr><th>البند</th><th>الأساس</th><th>المعدل</th><th>افتتاحي</th><th>مستحق اليوم</th><th>السقف / المتبقي</th><th>متوقع عند الإرجاع</th><th>إضافة متوقعة</th></tr></thead><tbody>
     {detail.reserves.map((r:any)=><tr key={r.code}><td><strong className="mono">{r.code}</strong>{r.capped&&<small className="badge soon">بلغ السقف</small>}</td><td>{basisLabel(r.basis)}</td><td>{fmt(r.rate)}</td><td>{fmt(r.openingBalance)}</td><td><strong>{fmt(r.accrued)}</strong></td><td>{r.cap>0?<><small>{fmt(r.cap)}</small><small>متبقٍ {fmt(r.remainingToCap)}</small></>:'بلا سقف'}</td><td>{fmt(r.projectedAtRedelivery)}</td><td>{fmt(r.additionalToRedelivery)}</td></tr>)}
    </tbody></table></div>
    <div className="lease-returngrid">
     <div className="lease-accrual"><small>زمن الطيران المسجل داخل النافذة</small><strong>{fmt(detail.accrual.hours)} FH · {fmt(detail.accrual.cycles)} FC</strong><small>{detail.accrual.flights} رحلة · {detail.accrual.windowDays} يومًا · {detail.accrual.months} شهرًا كاملًا للاحتساب الشهري</small></div>
     {returnCard('حد الإرجاع — الساعات',detail.projection.returnLimits.hours)}
     {returnCard('حد الإرجاع — الدورات',detail.projection.returnLimits.cycles)}
    </div>
    <ul className="hint lease-assumptions">{detail.assumptions.map((line:string,i:number)=><li key={i}>{line}</li>)}</ul>
    <EvidenceList rows={active.data.evidenceSnapshot||[]}/>
   </>:<div className="notice">يبدأ حساب الاحتياطي وتوقع الإرجاع بعد اعتماد العقد.</div>}
  </section>}
  {form&&<div className="overlay"><section className="modal programmodal" role="dialog" aria-modal="true" aria-label="عقد إيجار طائرة">
   <div className="sectionhead"><h2>{form.id?'تعديل عقد الإيجار':'عقد إيجار جديد'}</h2><button type="button" className="iconbutton" disabled={busy} onClick={()=>setForm(null)} aria-label="إغلاق"><X/></button></div>
   <form onSubmit={save}><fieldset className="formfieldset" disabled={busy}>
    {error&&<div className="error" role="alert">{error}</div>}
    <div className="formgrid">
     <label>الطائرة<select required value={form.aircraftId} disabled={!!form.id} onChange={e=>setForm({...form,aircraftId:e.target.value})}><option value="">اختر…</option>{data.aircraft.map((a:any)=><option key={a.id} value={a.id}>{a.data.name}</option>)}</select></label>
     <label>الجهة المؤجرة<input required maxLength={150} value={form.lessor} onChange={e=>setForm({...form,lessor:e.target.value})}/></label>
     <label>مرجع العقد<input required maxLength={100} readOnly={!!form.id} value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})}/></label>
     <label>نوع الإيجار<select value={form.leaseType} onChange={e=>setForm({...form,leaseType:e.target.value})}>{Object.entries(leaseTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label>بداية تراكم الاحتياطي<input type="date" required value={form.accrualStart} onChange={e=>setForm({...form,accrualStart:e.target.value})}/></label>
     <label>تاريخ إعادة التسليم<input type="date" required value={form.redeliveryDate} onChange={e=>setForm({...form,redeliveryDate:e.target.value})}/></label>
     <label>ساعات الاستخدام اليومية المتوقعة FH<input type="number" min={0} max={24} step="any" value={form.plannedUtilization?.hoursPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,hoursPerDay:e.target.value}})}/><small className="hint">تُستخدم للتوقع عندما لا يوجد سجل رحلات كافٍ.</small></label>
     <label>دورات الاستخدام اليومية المتوقعة FC<input type="number" min={0} max={1000} step="any" value={form.plannedUtilization?.cyclesPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,cyclesPerDay:e.target.value}})}/></label>
     <label>حد إعادة التسليم — ساعات الطائرة<input type="number" min={1} step="any" value={form.returnLimits?.hours??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,hours:e.target.value}})} placeholder="اتركه فارغًا إن لم يُسجل"/></label>
     <label>حد إعادة التسليم — دورات الطائرة<input type="number" min={1} step="any" value={form.returnLimits?.cycles??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,cycles:e.target.value}})} placeholder="اتركه فارغًا إن لم يُسجل"/></label>
    </div>
    <div className="cert-section-heading">بنود احتياطي الصيانة — حتى {maxLeaseReserves} بنود</div>
    <div className="tablewrap"><table><thead><tr><th>الرمز</th><th>الأساس</th><th>المعدل لكل وحدة</th><th>السقف (0 = بلا سقف)</th><th>رصيد افتتاحي</th><th></th></tr></thead><tbody>
     {form.reserves.map((r:any,i:number)=><tr key={i}>
      <td><input required maxLength={60} value={r.code} onChange={e=>reserve(i,'code',e.target.value.toUpperCase())}/></td>
      <td><select value={r.basis} onChange={e=>reserve(i,'basis',e.target.value)}>{Object.entries(leaseReserveBases).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></td>
      <td><input type="number" required min={0} step="any" value={r.rate} onChange={e=>reserve(i,'rate',e.target.value)}/></td>
      <td><input type="number" min={0} step="any" value={r.cap} onChange={e=>reserve(i,'cap',e.target.value)}/></td>
      <td><input type="number" min={0} step="any" value={r.openingBalance} onChange={e=>reserve(i,'openingBalance',e.target.value)}/></td>
      <td>{form.reserves.length>1&&<button type="button" className="iconbutton" aria-label="حذف البند" onClick={()=>setForm({...form,reserves:form.reserves.filter((_:any,j:number)=>j!==i)})}><Trash2 size={15}/></button>}</td>
     </tr>)}
    </tbody></table></div>
    {form.reserves.length<maxLeaseReserves&&<button type="button" className="secondary" onClick={()=>setForm({...form,reserves:[...form.reserves,{code:'',basis:'flight_hour',rate:'',cap:'',openingBalance:''}]})}><Plus size={15}/> إضافة بند</button>}
         <label>مستندات العقد المنشورة — مطلوبة للاعتماد<select multiple value={form.evidenceVersionIds||[]} onChange={e=>setForm({...form,evidenceVersionIds:Array.from(e.target.selectedOptions).map(o=>o.value)})}>{(data.evidence||[]).map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select><small className="hint">عقد الإيجار وملحق الاحتياطي المعتمد — إصدار منشور.</small></label>
    <label className="cert-notes">ملاحظات<textarea rows={3} maxLength={2000} value={form.notes??''} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
    <div className="hint" style={{display:'flex',gap:16,flexWrap:'wrap',marginTop:12}}><span><Wallet size={13}/> الرصيد الافتتاحي يمثل تراكمًا سابقًا أُدخل يدويًا.</span><span><Gauge size={13}/> التراكم اللاحق من دفتر الرحلات المسجل.</span><span><CalendarClock size={13}/> التوقع حتى تاريخ إعادة التسليم.</span></div>
   </fieldset>
   <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?'جارٍ الحفظ…':'حفظ المسودة'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setForm(null)}>إلغاء</button></div>
   </form>
  </section></div>}
 </section>;
}
