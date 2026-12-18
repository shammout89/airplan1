'use client';
import {t, tr, type Lang} from '../../lib/i18n';
import {Plane} from 'lucide-react';
import {leaseTypes,leaseReturnLabels,leaseNoticeStates,leaseStateLabels} from '../../lib/lease-view';
import {planningStateLabels} from '../../lib/planning';

const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'—'};
const badgeFor=(state:string)=>state==='approved'?'ok':state==='draft'?'unknown':state==='submitted'||state==='reviewed'?'soon':state==='rejected'?'overdue':'unknown';

export interface LeasingContractListProps {
  lang: Lang;
  visibleContracts: any[];
  status: (row: any) => any;
  setSelected: (id: string | null) => void;
  actions: (row: any) => any;
  data: any;
  contracts: any[];
}
export function LeasingContractList({lang, visibleContracts, status, setSelected, actions, data, contracts}: LeasingContractListProps) {
  return (
  <div className="tablewrap"><table><thead><tr><th>{t(lang, "p521414b8", "العقد / الطائرة")}</th><th>{t(lang, "peeebba5b", "المؤجر والنوع")}</th><th>{t(lang, "p9b6a71ce", "نافذة الإيجار")}</th><th>{t(lang, "p23fe4084", "الاحتياطي المستحق")}</th><th>{t(lang, "p8bea5158", "توقع الإرجاع")}</th><th>{t(lang, "pc7ab8660", "الإشعار والتسوية")}</th><th>{t(lang, "pd6370401", "الحالة")}</th></tr></thead><tbody>


   {visibleContracts.map((row:any)=>{const s=status(row);return <tr key={row.id}>


    <td><button type="button" className="cellbutton" aria-label={t(lang, "p4bbf53d6", "تفاصيل العقد ")+row.code} onClick={()=>setSelected(row.id)}><strong>{row.code}</strong></button><small className="mono">{row.data.reference}</small><small><Plane size={12}/> {s?.aircraft||data.aircraft.find((a:{id:string;name?:string})=>a.id===row.data.aircraftId)?.name||'—'}</small></td>


    <td>{row.data.lessor}<small>{t(lang,'lease.type.'+row.data.leaseType,leaseTypes[row.data.leaseType]||row.data.leaseType)}</small></td>


    <td><small>{row.data.accrualStart} → {row.data.redeliveryDate}</small><small>{s?t(lang,"pd6b83c34","متبقٍ {a} يوم · {b} رحلة مسجلة",{a:String(fmt(s.daysToRedelivery)),b:String(s.accrual.flights)}):t(lang, "p050abd8f", "يلزم اعتماد العقد للحساب")}</small></td>


    <td>{s?<><strong>{fmt(s.totals.accrued)}</strong><small>{s.totals.remainingToCap===null?t(lang, "p02f4b482", "بلا سقوف"):t(lang, "p4c646b44", "متبقٍ حتى السقف ")+fmt(s.totals.remainingToCap)}</small></>:<span className="badge any">{t(lang, "pe1dff3b0", "غير معتمد")}</span>}</td>


    <td>{s?<><small>{t(lang,'lease.return.'+s.projection.returnLimits.hours.state,leaseReturnLabels[s.projection.returnLimits.hours.state])}  {t(lang, "pc4ee7ae5", "· ساعات")}</small><small>{t(lang,'lease.return.'+s.projection.returnLimits.cycles.state,leaseReturnLabels[s.projection.returnLimits.cycles.state])}  {t(lang, "pb362e58d", "· دورات")}</small></>: '—'}</td>


    <td>{s?<><small className={'badge '+(s.notice.state==='open'?'soon':'unknown')}>{t(lang,'lease.notice.'+s.notice.state,leaseNoticeStates[s.notice.state])}</small><small>{s.settlement.overdue?t(lang,"p39f5513e","{a} فترة تسوية متأخرة",{a:String(s.settlement.overdue)}):t(lang,"p6f16db4e","{a} من {b} فترة مسجلة",{a:String(s.settlement.recorded),b:String(s.settlement.periods)})}</small>{s.settlement.disputed>0&&<small className="badge soon">{s.settlement.disputed}  {t(lang, "p8015232e", "مطالبة غير مطابقة")}</small>}</>: '—'}</td>


    <td><span className={'badge '+badgeFor(row.state)}>{t(lang,planningStateLabels[row.state])||row.state}</span>{s&&<small>{t(lang,'lease.state.'+s.state,leaseStateLabels[s.state]||s.state)}</small>}</td>


   </tr>})}


  </tbody></table>


  {!contracts.length&&<div className="empty">{t(lang, "p5610e517", "لا توجد عقود إيجار مسجلة. ابدأ بعقد جديد لطائرة متحقق من بطاقتها.")}</div>}


  {!!contracts.length&&!visibleContracts.length&&<div className="empty">{t(lang, "p6fc8a439", "لا عقود في هذا التركيز الآن؛ أعد الاختيار إلى «كل العقود».")}</div>}


  </div>

  );
}
