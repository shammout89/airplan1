'use client';
import {t, tr, type Lang} from '../../lib/i18n';
import {X,FileText} from 'lucide-react';
import {leaseTypes,leaseReturnLabels,leaseNoticeStates,leaseStateLabels,leaseSettlementCycles,leaseClaimStates,leaseCreditStates,leaseSettlementStates,leaseClaimTolerancePct} from '../../lib/lease-view';
import {planningStateLabels} from '../../lib/planning';
import {EvidenceList} from './OperationalForm';
import {LeasingBillingPanel} from './LeasingBillingPanel';

type SettlementPeriodUi={index:number;label:string;from:string;to:string;dueDate:string;state:string;elapsed:boolean;accrued:number;accrual:{hours:number;cycles:number;months:number};settlement?:{id?:string;statementReference?:string;statementDate?:string;claimed?:number;credited?:number;variance?:number;outstanding?:number;claimState:string;creditState:string}|null};

const badgeFor=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':state==='submitted'||state==='reviewed'?'soon':state==='rejected'?'overdue':'unknown';

export interface LeasingContractDetailProps {
  lang: Lang;
  busy: boolean;
  canSave: boolean;
  can: (p: string) => boolean;
  active: any;
  detail: any;
  actions: (row: any) => any;
  returnCard: (label: string, value: any) => any;
  settlementActions: (period: any) => any;
  openSettlement: (contractId: string, periodIndex: string | number, existing?: any) => void;
  setPayForm: (f: any) => void;
  setSettleForm: (f: any) => void;
  setSelected: (id: string | null) => void;
  data: any;
  status: (row: any) => any;
  contracts: any[];
  settlementRows: any[];
  fmt: (n: any) => string;
  basisLabel: (b: string) => string;
  invoiceRows?: any[];
  onNewInvoice?: () => void;
  onEditInvoice?: (row: any) => void;
  onPayInvoice?: (row: any) => void;
  invoiceAction?: (body: any) => void;
  canAct?: (p: string, id: string) => boolean;
  pending?: (id: string, p: string) => boolean;
}
const leaseAssumption = (lang: Lang, line: string, detail: any) => {
 if (line.startsWith('معدل الاستخدام')) return t(lang,'lease.assumption.observed','معدل الاستخدام من متوسط الرحلات المسجلة داخل نافذة الإيجار ({a} رحلة خلال {b} يومًا).',{a:String(detail?.accrual?.flights ?? 0),b:String(detail?.accrual?.windowDays ?? 0)});
 if (line.startsWith('لا يوجد سجل استخدام')) return t(lang,'lease.assumption.noLog','لا يوجد سجل استخدام كافٍ؛ استُخدم افتراض الاستخدام اليومي في العقد.');
 if (line.startsWith('لا حركات مسجلة')) return t(lang,'lease.assumption.noForecast','لا حركات مسجلة ولا افتراض استخدام؛ لا يمكن توقع رصيد الإرجاع.');
 if (line.startsWith('حدود الإرجاع تقدير')) return t(lang,'lease.assumption.planned','حدود الإرجاع تقدير تخطيطي يعتمد على الافتراض اليومي لا على جدول تشغيل ملزم.');
 if (line.startsWith('عدادات الطائرة')) return t(lang,'lease.assumption.counters','عدادات الطائرة غير قابلة للقراءة؛ تعذر مقارنة حدود الإرجاع.');
 if (line.startsWith('الاحتياطي يتراكم')) return t(lang,'lease.assumption.reserve','الاحتياطي يتراكم من دفتر الرحلات المسجل فقط، والرصيد الافتتاحي يمثل تراكمًا سابقًا أُدخل يدويًا.');
 return line;
};
export function LeasingContractDetail({lang, busy, canSave, can, active, detail, actions, returnCard, settlementActions, openSettlement, setPayForm, setSettleForm, setSelected, data, status, contracts, settlementRows, fmt, basisLabel, invoiceRows = [], onNewInvoice, onEditInvoice, onPayInvoice, invoiceAction, canAct, pending}: LeasingContractDetailProps) {
  if (!active) return null;
  return (
<section className="panel planningdetail lease-detail">
   <div className="sectionhead"><div><h2>{active.code} — {active.data.lessor}</h2><p>{t(lang,'lease.type.'+active.data.leaseType,leaseTypes[active.data.leaseType])}  {t(lang,"p56394d65","· مرجع {a}",{a:active.data.reference})}</p></div><span className={'badge '+badgeFor(active.state)}>{t(lang,planningStateLabels[active.state])||active.state}</span></div>
   {actions(active)}
   {detail?<>
    <div className="programmeta">
     <div><small>{t(lang, "pbd1c8c01", "الطائرة")}</small><strong>{detail.aircraft}</strong></div>
     <div><small>{t(lang, "p2ec6c5c7", "نافذة التراكم")}</small><strong>{detail.accrualStart} → {detail.redeliveryDate}</strong></div>
     <div><small>{t(lang, "p3233e463", "متبقٍ للإرجاع")}</small><strong>{fmt(detail.daysToRedelivery)}  {t(lang, "pefc446ef", "يوم")}</strong><small>{t(lang,'lease.state.'+detail.state,leaseStateLabels[detail.state])}</small></div>
     <div><small>{t(lang, "pe37a146d", "مصدر معدل الاستخدام")}</small><strong>{detail.utilization.source==='observed'?t(lang, "p37916d93", "رحلات مسجلة"):t(lang, "p5a889629", "افتراض العقد")}</strong><small>{fmt(detail.utilization.hoursPerDay)}  {t(lang,"pf7206f06","FH/يوم · {a} FC/يوم",{a:fmt(detail.utilization.cyclesPerDay)})}</small></div>
     <div><small>{t(lang,"pa0dfaa7d","إشعار الإرجاع قبل {a} يومًا",{a:detail.notice.days})}</small><strong>{t(lang,'lease.notice.'+detail.notice.state,leaseNoticeStates[detail.notice.state]||detail.notice.state)}</strong><small>{t(lang,"pa86aa203","تُفتح النافذة {a}{b}",{a:detail.notice.opensOn,b:detail.notice.state==='upcoming'?t(lang,"p60a1e60a"," · بعد {a} يوم",{a:String(detail.notice.daysToOpen)}):''})}</small></div>
    </div>
    <div className="tablewrap"><table><thead><tr><th>{t(lang, "p81cf467c", "البند")}</th><th>{t(lang, "pb92d8199", "الأساس")}</th><th>{t(lang, "p4159f7f1", "المعدل")}</th><th>{t(lang, "peb914a30", "افتتاحي")}</th><th>{t(lang, "p4d85ce79", "مستحق اليوم")}</th><th>{t(lang, "pbb09c6a6", "السقف / المتبقي")}</th><th>{t(lang, "pb24df67b", "متوقع عند الإرجاع")}</th><th>{t(lang, "p53b73f68", "إضافة متوقعة")}</th></tr></thead><tbody>
     {detail.reserves.map((r:any)=><tr key={r.code}><td><strong className="mono">{r.code}</strong>{r.capped&&<small className="badge soon">{t(lang, "p812c64c4", "بلغ السقف")}</small>}</td><td>{basisLabel(r.basis)}</td><td>{fmt(r.rate)}</td><td>{fmt(r.openingBalance)}</td><td><strong>{fmt(r.accrued)}</strong></td><td>{r.cap>0?<><small>{fmt(r.cap)}</small><small>{t(lang,"p57406ccd","متبقٍ {a}",{a:fmt(r.remainingToCap)})}</small></>:t(lang, "p2beee240", "بلا سقف")}</td><td>{fmt(r.projectedAtRedelivery)}</td><td>{fmt(r.additionalToRedelivery)}</td></tr>)}
    </tbody></table></div>
    <div className="lease-returngrid">
     <div className="lease-accrual"><small>{t(lang, "p0bbbd9a3", "زمن الطيران المسجل داخل النافذة")}</small><strong>{fmt(detail.accrual.hours)} FH · {fmt(detail.accrual.cycles)} FC</strong><small>{detail.accrual.flights}  {t(lang,"pc6f76380","رحلة · {a} يومًا · {b} شهرًا كاملًا للاحتساب الشهري",{a:detail.accrual.windowDays,b:detail.accrual.months})}</small></div>
     {returnCard(t(lang, "p944ce165", "حد الإرجاع — الساعات"),detail.projection.returnLimits.hours)}
     {returnCard(t(lang, "p082dd0d3", "حد الإرجاع — الدورات"),detail.projection.returnLimits.cycles)}
    </div>
    <div className="lease-settlement">
     <h3>{t(lang,"p3a4f8e5f","تسويات احتياطي الصيانة — دورة {a}",{a:t(lang,'lease.cycle.'+(active.data.settlementCycle||'monthly'),leaseSettlementCycles[active.data.settlementCycle||'monthly'])})}</h3>
     <p className="hint">{t(lang,"pbde39100","تُسجل بعد نهاية الفترة، وتُطابق مطالبة المؤجر مع المستحق المحسوب من دفتر الرحلات (سماحية {a}% أو وحدة واحدة). المطالبات المعتمدة {b} · ائتمان مفتوح {c} · فروق غير مطابقة {d}.",{a:leaseClaimTolerancePct,b:fmt(detail.settlement.claimed),c:fmt(detail.settlement.outstanding),d:fmt(detail.settlement.disputed)})}</p>
     <div className="tablewrap"><table><thead><tr><th>{t(lang, "p42cd7d14", "الفترة")}</th><th>{t(lang, "pc4c933e2", "استحقاق الفترة")}</th><th>{t(lang, "p3ee81dbb", "الاستحقاق")}</th><th>{t(lang, "p48465dae", "كشف المؤجر")}</th><th>{t(lang, "pb06d8810", "الفرق والائتمان")}</th><th>{t(lang, "pd6370401", "الحالة")}</th><th>{t(lang, "p1cba3af7", "إجراء")}</th></tr></thead><tbody>
      {detail.settlements.map((p:SettlementPeriodUi)=><tr key={p.index}>
       <td><strong>#{p.index+1}</strong><small>{p.label}</small></td>
       <td><strong>{fmt(p.accrued)}</strong><small>{fmt(p.accrual.hours)} FH · {fmt(p.accrual.cycles)} FC{p.accrual.months?t(lang,"p2ff693d9"," · {a} شهر",{a:String(p.accrual.months)}):''}</small></td>
       <td><small>{p.dueDate}</small>{p.state==='overdue'&&<small className="badge overdue">{t(lang, "p6c9994ae", "فات موعد السداد")}</small>}</td>
       <td>{p.settlement?<><strong>{p.settlement.statementReference}</strong><small>{p.settlement.statementDate}  {t(lang,"p4dd3dcb8","· مطالبة {a} · ائتمان {b}",{a:fmt(p.settlement.claimed),b:fmt(p.settlement.credited)})}</small></>:<span className="badge any">{t(lang, "pd28a5c84", "لم يُسجل")}</span>}</td>
       <td>{p.settlement?<><strong>{fmt(p.settlement.variance)}</strong><small className={'badge '+(p.settlement.claimState==='matched'?'ok':p.settlement.claimState==='unverified'?'unknown':'soon')}>{t(lang,'lease.claim.'+p.settlement.claimState,leaseClaimStates[p.settlement.claimState]||p.settlement.claimState)}</small><small>{t(lang,'lease.credit.'+p.settlement.creditState,leaseCreditStates[p.settlement.creditState]||p.settlement.creditState)}{p.settlement.outstanding?t(lang, "p76146206", " · متبقٍ ")+fmt(p.settlement.outstanding):''}</small></>: '—'}</td>
       <td><span className={'badge '+(p.state==='overdue'?'overdue':p.state==='due'||p.state==='pending'?'soon':p.state==='recorded'?'ok':'unknown')}>{t(lang,'lease.sstate.'+p.state,leaseSettlementStates[p.state]||p.state)}</span></td>
       <td>{p.settlement?settlementActions(p):p.elapsed&&canSave?<button type="button" className="secondary" disabled={busy} onClick={()=>openSettlement(active.id,p.index)}>{t(lang, "p67c8f41d", "تسجيل كشف المؤجر")}</button>:<small className="hint">{t(lang,"pc61ac449","بعد {a}",{a:p.to})}</small>}</td>
      </tr>)}
     </tbody></table></div>
    </div>
    {active.state==='approved'&&onNewInvoice&&onEditInvoice&&onPayInvoice&&invoiceAction&&canAct&&pending&&<LeasingBillingPanel lang={lang} busy={busy} canSave={canSave} can={can} canAct={canAct} pending={pending} contract={active} invoiceRows={invoiceRows} fmt={fmt} onNewInvoice={onNewInvoice} onEditInvoice={onEditInvoice} onPayInvoice={onPayInvoice} onAction={invoiceAction}/>}
    <ul className="hint lease-assumptions">{detail.assumptions.map((line:string,i:number)=><li key={i}>{leaseAssumption(lang,line,detail)}</li>)}</ul>
    <EvidenceList rows={active.data.evidenceSnapshot||[]}/>
    {!!(active.data.attachments||[]).length&&<div className="lease-attachments-saved"><h4>{t(lang, "pb6cbdc87", "مرفقات العقد")}</h4><ul className="lease-attachment-list">{(active.data.attachments||[]).map((a: {versionId:string;name:string;size:number;categoryName?:string},i:number)=><li key={a.versionId||i} className="lease-attachment-item saved"><FileText size={13}/>{a.categoryName&&<strong className="lease-attachment-cat">{a.categoryName} — </strong>}<a href={'/api/documents?version='+encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer">{a.name}</a><span className="lease-attachment-size">{(Number(a.size)/1024).toFixed(1)}  {t(lang, "p2b0b09b4", "كيلوبايت")}</span></li>)}</ul></div>}
   </>:<div className="notice">{t(lang, "pe6361274", "يبدأ حساب الاحتياطي وتوقع الإرجاع بعد اعتماد العقد.")}</div>}
  </section>
  );
}
