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
  <div className="tablewrap"><table><thead><tr><th>{tr(lang, "العقد / الطائرة")}</th><th>{tr(lang, "المؤجر والنوع")}</th><th>{tr(lang, "نافذة الإيجار")}</th><th>{tr(lang, "الاحتياطي المستحق")}</th><th>{tr(lang, "توقع الإرجاع")}</th><th>{tr(lang, "الإشعار والتسوية")}</th><th>{tr(lang, "الحالة")}</th></tr></thead><tbody>


   {visibleContracts.map((row:any)=>{const s=status(row);return <tr key={row.id}>


    <td><button type="button" className="cellbutton" aria-label={tr(lang, "تفاصيل العقد ")+row.code} onClick={()=>setSelected(row.id)}><strong>{row.code}</strong></button><small className="mono">{row.data.reference}</small><small><Plane size={12}/> {s?.aircraft||data.aircraft.find((a:{id:string;name?:string})=>a.id===row.data.aircraftId)?.name||'—'}</small></td>


    <td>{row.data.lessor}<small>{leaseTypes[row.data.leaseType]||row.data.leaseType}</small></td>


    <td><small>{row.data.accrualStart} → {row.data.redeliveryDate}</small><small>{s?t(lang,"pd6b83c34","متبقٍ {a} يوم · {b} رحلة مسجلة",{a:String(fmt(s.daysToRedelivery)),b:String(s.accrual.flights)}):tr(lang, "يلزم اعتماد العقد للحساب")}</small></td>


    <td>{s?<><strong>{fmt(s.totals.accrued)}</strong><small>{s.totals.remainingToCap===null?tr(lang, "بلا سقوف"):tr(lang, "متبقٍ حتى السقف ")+fmt(s.totals.remainingToCap)}</small></>:<span className="badge any">{tr(lang, "غير معتمد")}</span>}</td>


    <td>{s?<><small>{leaseReturnLabels[s.projection.returnLimits.hours.state]}  {tr(lang, "· ساعات")}</small><small>{leaseReturnLabels[s.projection.returnLimits.cycles.state]}  {tr(lang, "· دورات")}</small></>: '—'}</td>


    <td>{s?<><small className={'badge '+(s.notice.state==='open'?'soon':'unknown')}>{leaseNoticeStates[s.notice.state]}</small><small>{s.settlement.overdue?t(lang,"p39f5513e","{a} فترة تسوية متأخرة",{a:String(s.settlement.overdue)}):t(lang,"p6f16db4e","{a} من {b} فترة مسجلة",{a:String(s.settlement.recorded),b:String(s.settlement.periods)})}</small>{s.settlement.disputed>0&&<small className="badge soon">{s.settlement.disputed}  {tr(lang, "مطالبة غير مطابقة")}</small>}</>: '—'}</td>


    <td><span className={'badge '+badgeFor(row.state)}>{t(lang,planningStateLabels[row.state])||row.state}</span>{s&&<small>{leaseStateLabels[s.state]||s.state}</small>}</td>


   </tr>})}


  </tbody></table>


  {!contracts.length&&<div className="empty">{tr(lang, "لا توجد عقود إيجار مسجلة. ابدأ بعقد جديد لطائرة متحقق من بطاقتها.")}</div>}


  {!!contracts.length&&!visibleContracts.length&&<div className="empty">{tr(lang, "لا عقود في هذا التركيز الآن؛ أعد الاختيار إلى «كل العقود».")}</div>}


  </div>

  );
}
