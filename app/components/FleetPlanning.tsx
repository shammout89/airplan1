'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useEffect, useState} from 'react';
import {apiFetch} from '../client-fetch';
import {RefreshCw, Activity, AlertTriangle} from 'lucide-react';

const num = (value: any, digits = 0) => value === null || value === undefined ? '—' : Number(value).toLocaleString('en-US', {maximumFractionDigits: digits});
const pct = (value: number, max: number) => max > 0 ? Math.max(2, Math.round(value / max * 100)) : 0;
const directionLabels: Record<string, string> = {deteriorating: 'صاعد', improving: 'هابط', stable: 'مستقر', unknown: 'غير كافٍ'};

export default function FleetPlanning() {
  const [years, setYears] = useState(5);
  const [capacity, setCapacity] = useState('');
  const [months, setMonths] = useState(12);
  const [sim, setSim] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function load(active = true) {
    setBusy(true); setError('');
    try {
      const query = new URLSearchParams({years: String(years), months: String(months)});
      if (capacity !== '' && Number(capacity) > 0) query.set('capacityManHours', String(Number(capacity)));
      const [simulationResponse, healthResponse] = await Promise.all([apiFetch('/api/simulation?' + query), apiFetch('/api/health?months=' + months)]);
      const [simulation, trends]: any = await Promise.all([simulationResponse.json(), healthResponse.json()]);
      if (!simulationResponse.ok) throw Error(simulation.error);
      if (!healthResponse.ok) throw Error(trends.error);
      if (active) { setSim(simulation); setHealth(trends); }
    } catch (e: any) { if (active) setError(e.message); } finally { if (active) setBusy(false); }
  }
  useEffect(() => { let active = true; load(active); return () => { active = false; }; }, []);
  const maxYear = sim ? Math.max(...sim.years.map((y: any) => y.manHours), 1) : 1;
  const peakMonths = sim ? [...sim.months].sort((a: any, b: any) => b.manHours - a.manHours).slice(0, 6).filter((m: any) => m.manHours > 0) : [];
  return <section className="panel modulepanel">
    <div className="sectionhead">
      <div><h2>محاكاة الأسطول طويلة الأمد وصحة الطائرات</h2><p>توقع الاستحقاقات وساعات العمل لخمس إلى عشر سنوات من معدلات الاستخدام المسجلة وأعمار المكونات، مع مؤشر صحة تنبؤي لاتجاه الأعطال والاستهلاك.</p></div>
      <div className="programactions">
        <label className="inlinefield">الأفق<select value={years} onChange={(e) => setYears(Number(e.target.value))}><option value={5}>5 سنوات</option><option value={6}>6 سنوات</option><option value={7}>7 سنوات</option><option value={8}>8 سنوات</option><option value={9}>9 سنوات</option><option value={10}>10 سنوات</option></select></label>
        <label className="inlinefield">سعة العمل الشهرية (ساعة)<input type="number" min={0} max={1000000} step={10} value={capacity} placeholder="غير محددة" onChange={(e) => setCapacity(e.target.value)}/></label>
        <label className="inlinefield">نافذة الصحة<select value={months} onChange={(e) => setMonths(Number(e.target.value))}><option value={6}>6 أشهر</option><option value={12}>12 شهرًا</option><option value={18}>18 شهرًا</option><option value={24}>24 شهرًا</option></select></label>
        <button type="button" className="primary" disabled={busy} onClick={() => load()}><RefreshCw size={15}/> {busy ? 'جارٍ الحساب…' : 'تشغيل المحاكاة'}</button>
      </div>
    </div>
    {error && <div className="error" role="alert">{error}</div>}
    {!sim && !error && <div className="empty">جارٍ تحميل توقعات الأسطول…</div>}
    {sim && <>
      <div className="programmetrics">
        <div>أحداث متوقعة<b>{num(sim.totals.events)}</b></div>
        <div>ساعات عمل<b>{num(sim.totals.manHours)}</b></div>
        <div>فحوص ثقيلة<b>{num(sim.totals.heavy)}</b></div>
        <div>ذروة شهرية<b>{num(sim.totals.peakManHours)}</b></div>
        <div>متأخرات حالية<b>{num(sim.totals.backlog)}</b></div>
      </div>
      <div className="simulationlayout">
        <div>
          <h3>ساعات العمل حسب السنة</h3>
          <div className="tablewrap"><table><thead><tr><th>السنة</th><th>ثقيل</th><th>عادي</th><th>مكونات</th><th>ساعات العمل</th><th>الحمل</th></tr></thead><tbody>
            {sim.years.map((row: any) => <tr key={row.year}><td className="mono">{row.year}</td><td>{num(row.heavy)}</td><td>{num(row.line)}</td><td>{num(row.components)}</td><td>{num(row.manHours)}</td><td><span className="simtrack"><span className="simbar" style={{width: pct(row.manHours, maxYear) + '%'}}/></span></td></tr>)}
          </tbody></table></div>
        </div>
        <div>
          <h3>أعلى الأشهر تحميلًا</h3>
          {peakMonths.length ? <ul className="simpeaks">{peakMonths.map((month: any) => <li key={month.label}><span className="mono">{month.label}</span><span className="simtrack"><span className={'simbar ' + (month.overload ? 'over' : '')} style={{width: pct(month.manHours, sim.totals.peakManHours) + '%'}}/></span><strong>{num(month.manHours)}</strong>{month.overload ? <em>فوق السعة</em> : null}</li>)}</ul> : <div className="empty">لا أحداث داخل الأفق.</div>}
          <p className="hint">{sim.totals.overloadMonths ? sim.totals.overloadMonths + ' شهرًا تتجاوز السعة المعلنة.' : sim.options?.capacityManHours > 0 ? 'لا توجد أشهر تتجاوز السعة المعلنة داخل الأفق.' : 'لم تُحدد سعة شهرية، لذا لا يُقاس التحميل الزائد.'}</p>
        </div>
      </div>
      <h3>توقعات كل طائرة</h3>
      <div className="tablewrap"><table><thead><tr><th>الطائرة</th><th>الاستخدام</th><th>أحداث / ثقيل / مكونات</th><th>ساعات العمل</th><th>أول فحص ثقيل</th><th>أعلى شهر</th><th>متأخرات</th></tr></thead><tbody>
        {sim.aircraft.map((row: any) => <tr key={row.aircraftId}>
          <td><strong>{row.registration}</strong>{row.warnings.length ? <small><AlertTriangle size={12}/> {row.warnings.length} ملاحظة بيانات</small> : null}</td>
          <td><small>{num(row.rates.hoursPerMonth, 1)} FH / {num(row.rates.cyclesPerMonth, 1)} FC شهريًا</small><small>{row.rates.source === 'flights' ? row.rates.sectors + ' قطاعًا مسجلًا' : 'معدل سيناريو — لا سجل رحلات'}</small></td>
          <td>{num(row.events)} / {num(row.heavy)} / {num(row.components)}</td>
          <td><strong>{num(row.manHours)}</strong></td>
          <td className="mono">{row.firstHeavy || '—'}</td>
          <td className="mono">{row.peakMonth || '—'}</td>
          <td>{row.backlog ? <span className="badge overdue">{num(row.backlog)}</span> : '—'}</td>
        </tr>)}
      </tbody></table></div>
      {!sim.aircraft.length && <div className="empty">لا طائرات ضمن النطاق.</div>}
      {sim.warnings.length > 0 && <details className="simdefinitions"><summary>ملاحظات البيانات ({sim.warnings.length})</summary><ul className="simwarnings">{sim.warnings.map((warning: any, index: number) => <li key={index}>{warning.message}</li>)}</ul></details>}
    </>}
    {health && <>
      <div className="sectionhead"><div><h2>الصحة التنبؤية — آخر {health.window.months} شهرًا</h2><p>الدرجة من 0 إلى 100 تقيس ضغط الأعطال والاتجاه والاستهلاك والمهام المتأخرة؛ ليست بديلًا عن برنامج الاعتمادية المعتمد.</p></div><span className={'badge ' + (health.summary.belowThreshold ? 'soon' : 'ok')}><Activity size={13}/> {health.summary.belowThreshold} تحت حد {health.threshold}</span></div>
      <div className="programmetrics">
        <div>متوسط الدرجة<b>{num(health.summary.averageScore, 1)}</b></div>
        <div>مستقرة<b>{num(health.summary.healthy)}</b></div>
        <div>مراقبة<b>{num(health.summary.watch)}</b></div>
        <div>تحتاج تدخلًا<b>{num(health.summary.attentionCount)}</b></div>
        <div>وسيط الأعطال / 1000 FH<b>{health.summary.medianDefectRate === null ? '—' : num(health.summary.medianDefectRate, 2)}</b></div>
      </div>
      <div className="tablewrap"><table><thead><tr><th>الطائرة</th><th>الدرجة</th><th>معدل الأعطال</th><th>الاتجاه</th><th>مفتوحة</th><th>المكونات</th><th>المهام</th><th>التنبؤ</th></tr></thead><tbody>
        {health.aircraft.map((row: any) => <tr key={row.aircraftId}>
          <td><strong>{row.registration}</strong><small>{num(row.hours)} FH · {num(row.sectors)} قطاعًا</small></td>
          <td><span className={'badge ' + row.bandClass}>{row.score}</span><small>{row.bandLabel}</small></td>
          <td>{row.rate === null ? '—' : num(row.rate, 2) + ' / 1000 FH'}</td>
          <td>{directionLabels[row.direction]}{row.rateSlope !== null ? <small>{row.rateSlope > 0 ? '+' : ''}{num(row.rateSlope, 2)} شهريًا</small> : null}</td>
          <td>{num(row.openDefects)}</td>
          <td>{row.componentExposure === null ? '—' : num(row.componentExposure, 1) + '%'}</td>
          <td>{row.overdueTasks ? <span className="badge overdue">{row.overdueTasks} متأخرة</span> : row.soonTasks ? <span className="badge soon">{row.soonTasks} قريبة</span> : '—'}</td>
          <td>{row.projectedMonthsToThreshold ? <small>دون الحد خلال {row.projectedMonthsToThreshold} شهرًا</small> : row.score < health.threshold ? <small>تحت الحد الآن</small> : '—'}{row.drivers.length ? <small>أكبر عامل: {row.drivers[0].label}</small> : null}</td>
        </tr>)}
      </tbody></table></div>
      {health.dataQuality.length > 0 && <details className="simdefinitions"><summary>جودة البيانات ({health.dataQuality.length})</summary><ul className="simwarnings">{health.dataQuality.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></details>}
    </>}
    <details className="simdefinitions"><summary>الافتراضات والتعريفات</summary><ul>
      <li>{sim?.definitions?.heavy || 'الفحص الثقيل: مهمة متكررة بفاصل 12 شهرًا أو 1000 FH/FC على الأقل.'}</li>
      <li>{sim?.definitions?.manHours}</li>
      <li>{sim?.definitions?.capacity}</li>
      <li>{sim?.definitions?.components}</li>
      <li>{health?.definitions?.score}</li>
      <li>{health?.definitions?.trend}</li>
      <li>{health?.definitions?.projection}</li>
      <li>{health?.definitions?.scope}</li>
    </ul></details>
  </section>;
}
