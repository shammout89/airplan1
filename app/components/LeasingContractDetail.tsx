'use client';
import {t, tr, type Lang} from '../../lib/i18n';
import {X,FileText} from 'lucide-react';
import {leaseTypes,leaseReturnLabels,leaseNoticeStates,leaseStateLabels,leaseSettlementCycles,leaseClaimStates,leaseCreditStates,leaseSettlementStates,leaseClaimTolerancePct} from '../../lib/lease-view';
import {planningStateLabels} from '../../lib/planning';
import {EvidenceList} from './OperationalForm';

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
}
export function LeasingContractDetail({lang, busy, canSave, can, active, detail, actions, returnCard, settlementActions, openSettlement, setPayForm, setSettleForm, setSelected, data, status, contracts, settlementRows, fmt, basisLabel}: LeasingContractDetailProps) {
  if (!active) return null;
  return (
<section className="panel planningdetail lease-detail">
   <div className="sectionhead"><div><h2>{active.code} — {active.data.lessor}</h2><p>{leaseTypes[active.data.leaseType]}  {t(lang,"p56394d65","· مرجع {a}",{a:active.data.reference})}</p></div><span className={'badge '+badgeFor(active.state)}>{t(lang,planningStateLabels[active.state])||active.state}</span></div>
   {actions(active)}
   {detail?<>
    <div className="programmeta">
     <div><small>{tr(lang, "الطائرة")}</small><strong>{detail.aircraft}</strong></div>
     <div><small>{tr(lang, "نافذة التراكم")}</small><strong>{detail.accrualStart} → {detail.redeliveryDate}</strong></div>
     <div><small>{tr(lang, "متبقٍ للإرجاع")}</small><strong>{fmt(detail.daysToRedelivery)}  {tr(lang, "يوم")}</strong><small>{leaseStateLabels[detail.state]}</small></div>
     <div><small>{tr(lang, "مصدر معدل الاستخدام")}</small><strong>{detail.utilization.source==='observed'?tr(lang, "رحلات مسجلة"):tr(lang, "افتراض العقد")}</strong><small>{fmt(detail.utilization.hoursPerDay)}  {t(lang,"pf7206f06","FH/يوم · {a} FC/يوم",{a:fmt(detail.utilization.cyclesPerDay)})}</small></div>
     <div><small>{t(lang,"pa0dfaa7d","إشعار الإرجاع قبل {a} يومًا",{a:detail.notice.days})}</small><strong>{leaseNoticeStates[detail.notice.state]||detail.notice.state}</strong><small>{t(lang,"pa86aa203","تُفتح النافذة {a}{b}",{a:detail.notice.opensOn,b:detail.notice.state==='upcoming'?t(lang,"p60a1e60a"," · بعد {a} يوم",{a:String(detail.notice.daysToOpen)}):''})}</small></div>
    </div>
    <div className="tablewrap"><table><thead><tr><th>{tr(lang, "البند")}</th><th>{tr(lang, "الأساس")}</th><th>{tr(lang, "المعدل")}</th><th>{tr(lang, "افتتاحي")}</th><th>{tr(lang, "مستحق اليوم")}</th><th>{tr(lang, "السقف / المتبقي")}</th><th>{tr(lang, "متوقع عند الإرجاع")}</th><th>{tr(lang, "إضافة متوقعة")}</th></tr></thead><tbody>
     {detail.reserves.map((r:any)=><tr key={r.code}><td><strong className="mono">{r.code}</strong>{r.capped&&<small className="badge soon">{tr(lang, "بلغ السقف")}</small>}</td><td>{basisLabel(r.basis)}</td><td>{fmt(r.rate)}</td><td>{fmt(r.openingBalance)}</td><td><strong>{fmt(r.accrued)}</strong></td><td>{r.cap>0?<><small>{fmt(r.cap)}</small><small>{t(lang,"p57406ccd","متبقٍ {a}",{a:fmt(r.remainingToCap)})}</small></>:tr(lang, "بلا سقف")}</td><td>{fmt(r.projectedAtRedelivery)}</td><td>{fmt(r.additionalToRedelivery)}</td></tr>)}
    </tbody></table></div>
    <div className="lease-returngrid">
     <div className="lease-accrual"><small>{tr(lang, "زمن الطيران المسجل داخل النافذة")}</small><strong>{fmt(detail.accrual.hours)} FH · {fmt(detail.accrual.cycles)} FC</strong><small>{detail.accrual.flights}  {t(lang,"pc6f76380","رحلة · {a} يومًا · {b} شهرًا كاملًا للاحتساب الشهري",{a:detail.accrual.windowDays,b:detail.accrual.months})}</small></div>
     {returnCard(tr(lang, "حد الإرجاع — الساعات"),detail.projection.returnLimits.hours)}
     {returnCard(tr(lang, "حد الإرجاع — الدورات"),detail.projection.returnLimits.cycles)}
    </div>
    <div className="lease-settlement">
     <h3>{t(lang,"p3a4f8e5f","تسويات احتياطي الصيانة — دورة {a}",{a:leaseSettlementCycles[active.data.settlementCycle||'monthly']})}</h3>
     <p className="hint">{t(lang,"pbde39100","تُسجل بعد نهاية الفترة، وتُطابق مطالبة المؤجر مع المستحق المحسوب من دفتر الرحلات (سماحية {a}% أو وحدة واحدة). المطالبات المعتمدة {b} · ائتمان مفتوح {c} · فروق غير مطابقة {d}.",{a:leaseClaimTolerancePct,b:fmt(detail.settlement.claimed),c:fmt(detail.settlement.outstanding),d:fmt(detail.settlement.disputed)})}</p>
     <div className="tablewrap"><table><thead><tr><th>{tr(lang, "الفترة")}</th><th>{tr(lang, "استحقاق الفترة")}</th><th>{tr(lang, "الاستحقاق")}</th><th>{tr(lang, "كشف المؤجر")}</th><th>{tr(lang, "الفرق والائتمان")}</th><th>{tr(lang, "الحالة")}</th><th>{tr(lang, "إجراء")}</th></tr></thead><tbody>
      {detail.settlements.map((p:SettlementPeriodUi)=><tr key={p.index}>
       <td><strong>#{p.index+1}</strong><small>{p.label}</small></td>
       <td><strong>{fmt(p.accrued)}</strong><small>{fmt(p.accrual.hours)} FH · {fmt(p.accrual.cycles)} FC{p.accrual.months?t(lang,"p2ff693d9"," · {a} شهر",{a:String(p.accrual.months)}):''}</small></td>
       <td><small>{p.dueDate}</small>{p.state==='overdue'&&<small className="badge overdue">{tr(lang, "فات موعد السداد")}</small>}</td>
       <td>{p.settlement?<><strong>{p.settlement.statementReference}</strong><small>{p.settlement.statementDate}  {t(lang,"p4dd3dcb8","· مطالبة {a} · ائتمان {b}",{a:fmt(p.settlement.claimed),b:fmt(p.settlement.credited)})}</small></>:<span className="badge any">{tr(lang, "لم يُسجل")}</span>}</td>
       <td>{p.settlement?<><strong>{fmt(p.settlement.variance)}</strong><small className={'badge '+(p.settlement.claimState==='matched'?'ok':p.settlement.claimState==='unverified'?'unknown':'soon')}>{leaseClaimStates[p.settlement.claimState]||p.settlement.claimState}</small><small>{leaseCreditStates[p.settlement.creditState]||p.settlement.creditState}{p.settlement.outstanding?tr(lang, " · متبقٍ ")+fmt(p.settlement.outstanding):''}</small></>: '—'}</td>
       <td><span className={'badge '+(p.state==='overdue'?'overdue':p.state==='due'||p.state==='pending'?'soon':p.state==='recorded'?'ok':'unknown')}>{leaseSettlementStates[p.state]||p.state}</span></td>
       <td>{p.settlement?settlementActions(p):p.elapsed&&canSave?<button type="button" className="secondary" disabled={busy} onClick={()=>openSettlement(active.id,p.index)}>{tr(lang, "تسجيل كشف المؤجر")}</button>:<small className="hint">{t(lang,"pc61ac449","بعد {a}",{a:p.to})}</small>}</td>
      </tr>)}
     </tbody></table></div>
    </div>
    <ul className="hint lease-assumptions">{detail.assumptions.map((line:string,i:number)=><li key={i}>{line}</li>)}</ul>
    <EvidenceList rows={active.data.evidenceSnapshot||[]}/>
    {!!(active.data.attachments||[]).length&&<div className="lease-attachments-saved"><h4>{tr(lang, "مرفقات العقد")}</h4><ul className="lease-attachment-list">{(active.data.attachments||[]).map((a: {versionId:string;name:string;size:number;categoryName?:string},i:number)=><li key={a.versionId||i} className="lease-attachment-item saved"><FileText size={13}/>{a.categoryName&&<strong className="lease-attachment-cat">{a.categoryName} — </strong>}<a href={'/api/documents?version='+encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer">{a.name}</a><span className="lease-attachment-size">{(Number(a.size)/1024).toFixed(1)}  {tr(lang, "كيلوبايت")}</span></li>)}</ul></div>}
   </>:<div className="notice">{tr(lang, "يبدأ حساب الاحتياطي وتوقع الإرجاع بعد اعتماد العقد.")}</div>}
  </section>
  );
}
