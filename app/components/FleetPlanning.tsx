'use client';
import {useLanguage} from './LanguageProvider';
import {t, type Lang} from '../../lib/i18n';
import {useEffect, useState} from 'react';
import {apiFetch} from '../client-fetch';
import {RefreshCw, Activity, AlertTriangle} from 'lucide-react';

type SimTotals = { events: number; manHours: number; heavy: number; peakManHours: number; backlog: number; overloadMonths: number; capacityManHours?: number };
type SimYear = { year: string | number; heavy: number; line: number; components: number; manHours: number };
type SimMonth = { label: string; manHours: number; overload: boolean };
type SimRate = { source: string; sectors: number; hoursPerMonth?: number; cyclesPerMonth?: number };
type SimAircraft = { aircraftId: string; registration: string; warnings: { message?: string }[]; rates: SimRate; events: number; heavy: number; components: number; manHours: number; firstHeavy: string | null; peakMonth: string | null; backlog: number };
type SimResult = { totals: SimTotals; years: SimYear[]; months: SimMonth[]; aircraft: SimAircraft[]; warnings: { message: string }[]; options?: { capacityManHours?: number }; definitions?: Record<string, string> };

type HealthSummary = { belowThreshold: number; averageScore: number; healthy: number; watch: number; attentionCount: number; medianDefectRate: number | null };
type HealthAircraft = { aircraftId: string; registration: string; hours: number; sectors: number; bandClass: string; score: number; bandLabel: string; rate: number | null; rateSlope: number | null; openDefects: number; componentExposure: number | null; overdueTasks: number; soonTasks: number; projectedMonthsToThreshold: number | null; drivers: { label: string }[]; direction: string };
type HealthResult = { window: { months: number }; summary: HealthSummary; threshold: number; aircraft: HealthAircraft[]; dataQuality: string[]; definitions?: Record<string, string> };
type PredAircraft = { aircraftId: string; registration: string; hours: number; sectors: number; score: number; bandLabel: string; bandClass: string; rate: number | null; rateSlope: number | null; openDefects: number; componentExposure: number | null; overdueTasks: number; soonTasks: number; projectedMonthsToThreshold: number | null; predictedDefectsNextMonth: number | null; maintenanceTaskCount: number; componentsAtRisk: { componentId: string; name: string; exposure: number; predictedMonthsToLimit: number | null }[]; drivers: { label: string }[]; direction: string };
type PredResult = { window: { months: number }; summary: HealthSummary & { totalComponentsAtRisk?: number; totalPredictedDefects?: number }; threshold: number; aircraft: PredAircraft[]; dataQuality: string[]; definitions?: Record<string, string> };

const num = (value: unknown, digits = 0) => value === null || value === undefined ? '—' : Number(value).toLocaleString('en-US', {maximumFractionDigits: digits});
const pct = (value: number, max: number) => max > 0 ? Math.max(2, Math.round(value / max * 100)) : 0;
const directionLabels=(lang: Lang):Record<string,string>=>({deteriorating: t(lang,"pc8324380","صاعد"), improving: t(lang,"pff284f1b","هابط"), stable: t(lang,"p646ecd76","مستقر"), unknown: t(lang,"p0d3b0432","غير كافٍ")});

export default function FleetPlanning() {const {lang}=useLanguage();
  const [years, setYears] = useState(5);
  const [capacity, setCapacity] = useState('');
  const [months, setMonths] = useState(12);
  const [sim, setSim] = useState<SimResult | null>(null);
  const [health, setHealth] = useState<HealthResult | null>(null);
  const [predictive, setPredictive] = useState<PredResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function load(active = true) {
    setBusy(true); setError('');
    try {
      const query = new URLSearchParams({years: String(years), months: String(months)});
      if (capacity !== '' && Number(capacity) > 0) query.set('capacityManHours', String(Number(capacity)));
      const [simulationResponse, healthResponse] = await Promise.all([apiFetch('/api/simulation?' + query), apiFetch('/api/health?months=' + months)]);
      const predResponse = await apiFetch('/api/predictive-maintenance?months=' + months);
      const [simulation, trends, pred] = await Promise.all([simulationResponse.json(), healthResponse.json(), predResponse.json()]);
      if (!simulationResponse.ok) throw Error(String((simulation as Record<string,unknown>)?.error));
      if (!healthResponse.ok) throw Error(String((trends as Record<string,unknown>)?.error));
      if (!predResponse.ok) throw Error(String((pred as Record<string,unknown>)?.error));
      if (active) { setSim(simulation as SimResult); setHealth(trends as HealthResult); setPredictive(pred as PredResult); }
    } catch (e: unknown) { if (active) setError(e instanceof Error ? e.message : String(e)); } finally { if (active) setBusy(false); }
  }
  useEffect(() => { let active = true; load(active); return () => { active = false; }; }, []);
  const maxYear = sim ? Math.max(...sim.years.map((y: SimYear) => y.manHours), 1) : 1;
  const peakMonths = sim ? [...sim.months].sort((a: SimMonth, b: SimMonth) => b.manHours - a.manHours).slice(0, 6).filter((m: SimMonth) => m.manHours > 0) : [];
  return <section className="panel modulepanel">
    <div className="sectionhead">
      <div><h2>{t(lang,"p40b4edd6","محاكاة الأسطول طويلة الأمد وصحة الطائرات")}</h2><p>{t(lang,"p487428c6","توقع الاستحقاقات وساعات العمل لخمس إلى عشر سنوات من معدلات الاستخدام المسجلة وأعمار المكونات، مع مؤشر صحة تنبؤي لاتجاه الأعطال والاستهلاك.")}</p></div>
      <div className="programactions">
        <label className="inlinefield">{t(lang,"p24478412","الأفق")}<select value={years} onChange={(e) => setYears(Number(e.target.value))}><option value={5}>{t(lang,"p4bcebba7","5 سنوات")}</option><option value={6}>{t(lang,"pc093f26e","6 سنوات")}</option><option value={7}>{t(lang,"p960dba33","7 سنوات")}</option><option value={8}>{t(lang,"p336d2a12","8 سنوات")}</option><option value={9}>{t(lang,"p8060be83","9 سنوات")}</option><option value={10}>{t(lang,"pc73fba15","10 سنوات")}</option></select></label>
        <label className="inlinefield">{t(lang,"p2c86f94c","سعة العمل الشهرية (ساعة)")}<input type="number" min={0} max={1000000} step={10} value={capacity} placeholder={t(lang,"p3bba7511","غير محددة")} onChange={(e) => setCapacity(e.target.value)}/></label>
        <label className="inlinefield">{t(lang,"p79f1c809","نافذة الصحة")}<select value={months} onChange={(e) => setMonths(Number(e.target.value))}><option value={6}>{t(lang,"pced5dbc8","6 أشهر")}</option><option value={12}>{t(lang,"p388a6151","12 شهرًا")}</option><option value={18}>{t(lang,"pb1d3e948","18 شهرًا")}</option><option value={24}>{t(lang,"p973480ab","24 شهرًا")}</option></select></label>
        <button type="button" className="primary" disabled={busy} onClick={() => load()}><RefreshCw size={15}/> {busy ? t(lang,"pa9da2c16","جارٍ الحساب…") : t(lang,"paf500bd5","تشغيل المحاكاة")}</button>
      </div>
    </div>
    {error && <div className="error" role="alert">{error}</div>}
    {!sim && !error && <div className="empty">{t(lang,"pbe905d54","جارٍ تحميل توقعات الأسطول…")}</div>}
    {sim && <>
      <div className="programmetrics">
        <div>{t(lang,"pdac08edc","أحداث متوقعة")}<b>{num(sim.totals.events)}</b></div>
        <div>{t(lang,"peec8a434","ساعات عمل")}<b>{num(sim.totals.manHours)}</b></div>
        <div>{t(lang,"p30626c2a","فحوص ثقيلة")}<b>{num(sim.totals.heavy)}</b></div>
        <div>{t(lang,"pb4c9efca","ذروة شهرية")}<b>{num(sim.totals.peakManHours)}</b></div>
        <div>{t(lang,"p760ddc06","متأخرات حالية")}<b>{num(sim.totals.backlog)}</b></div>
      </div>
      <div className="simulationlayout">
        <div>
          <h3>{t(lang,"p66358057","ساعات العمل حسب السنة")}</h3>
          <div className="tablewrap"><table><thead><tr><th>{t(lang,"pcdbf99d1","السنة")}</th><th>{t(lang,"pc53ea35b","ثقيل")}</th><th>{t(lang,"pa78a0bf7","عادي")}</th><th>{t(lang,"p681fd84d","مكونات")}</th><th>{t(lang,"p0be90459","ساعات العمل")}</th><th>{t(lang,"pfff356e1","الحمل")}</th></tr></thead><tbody>
            {sim.years.map((row: SimYear) => <tr key={row.year}><td className="mono">{row.year}</td><td>{num(row.heavy)}</td><td>{num(row.line)}</td><td>{num(row.components)}</td><td>{num(row.manHours)}</td><td><span className="simtrack"><span className="simbar" style={{width: pct(row.manHours, maxYear) + '%'}}/></span></td></tr>)}
          </tbody></table></div>
        </div>
        <div>
          <h3>{t(lang,"pbb899761","أعلى الأشهر تحميلًا")}</h3>
          {peakMonths.length ? <ul className="simpeaks">{peakMonths.map((month: SimMonth) => <li key={month.label}><span className="mono">{month.label}</span><span className="simtrack"><span className={'simbar ' + (month.overload ? 'over' : '')} style={{width: pct(month.manHours, sim.totals.peakManHours) + '%'}}/></span><strong>{num(month.manHours)}</strong>{month.overload ? <em>{t(lang,"p2c587e13","فوق السعة")}</em> : null}</li>)}</ul> : <div className="empty">{t(lang,"p23f9748d","لا أحداث داخل الأفق.")}</div>}
          <p className="hint">{sim.totals.overloadMonths ? sim.totals.overloadMonths + t(lang,"p53a8b5b0"," شهرًا تتجاوز السعة المعلنة.") : (sim.options?.capacityManHours ?? 0) > 0 ? t(lang,"p193b4e68","لا توجد أشهر تتجاوز السعة المعلنة داخل الأفق.") : t(lang,"pa9744dba","لم تُحدد سعة شهرية، لذا لا يُقاس التحميل الزائد.")}</p>
        </div>
      </div>
      <h3>{t(lang,"p8eb4581e","توقعات كل طائرة")}</h3>
      <div className="tablewrap"><table><thead><tr><th>{t(lang,"pbd1c8c01","الطائرة")}</th><th>{t(lang,"p8ce9ab61","الاستخدام")}</th><th>{t(lang,"p6c9a8c84","أحداث / ثقيل / مكونات")}</th><th>{t(lang,"p0be90459","ساعات العمل")}</th><th>{t(lang,"p4a66944f","أول فحص ثقيل")}</th><th>{t(lang,"p64f0bc05","أعلى شهر")}</th><th>{t(lang,"pbec5afa3","متأخرات")}</th></tr></thead><tbody>
        {sim.aircraft.map((row: SimAircraft) => <tr key={row.aircraftId}>
          <td><strong>{row.registration}</strong>{row.warnings.length ? <small><AlertTriangle size={12}/> {row.warnings.length}  {t(lang,"p5733848a","ملاحظة بيانات")}</small> : null}</td>
          <td><small>{num(row.rates.hoursPerMonth, 1)} FH / {num(row.rates.cyclesPerMonth, 1)}  {t(lang,"p118e77a3","FC شهريًا")}</small><small>{row.rates.source === 'flights' ? row.rates.sectors + t(lang,"p5dd94e5a"," قطاعًا مسجلًا") : t(lang,"p6dea9942","معدل سيناريو — لا سجل رحلات")}</small></td>
          <td>{num(row.events)} / {num(row.heavy)} / {num(row.components)}</td>
          <td><strong>{num(row.manHours)}</strong></td>
          <td className="mono">{row.firstHeavy || '—'}</td>
          <td className="mono">{row.peakMonth || '—'}</td>
          <td>{row.backlog ? <span className="badge overdue">{num(row.backlog)}</span> : '—'}</td>
        </tr>)}
      </tbody></table></div>
      {!sim.aircraft.length && <div className="empty">{t(lang,"p4e075990","لا طائرات ضمن النطاق.")}</div>}
      {sim.warnings.length > 0 && <details className="simdefinitions"><summary>{t(lang,"p9212be77","ملاحظات البيانات ({a})",{a:sim.warnings.length})}</summary><ul className="simwarnings">{sim.warnings.map((warning: { message: string }, index: number) => <li key={index}>{warning.message}</li>)}</ul></details>}
    </>}
    {health && <>
      <div className="sectionhead"><div><h2>{t(lang,"p1490dff5","الصحة التنبؤية — آخر {a} شهرًا",{a:health.window.months})}</h2><p>{t(lang,"p24da9023","الدرجة من 0 إلى 100 تقيس ضغط الأعطال والاتجاه والاستهلاك والمهام المتأخرة؛ ليست بديلًا عن برنامج الاعتمادية المعتمد.")}</p></div><span className={'badge ' + (health.summary.belowThreshold ? 'soon' : 'ok')}><Activity size={13}/> {health.summary.belowThreshold}  {t(lang,"p7888839c","تحت حد {a}",{a:health.threshold})}</span></div>
      <div className="programmetrics">
        <div>{t(lang,"p9997700b","متوسط الدرجة")}<b>{num(health.summary.averageScore, 1)}</b></div>
        <div>{t(lang,"pa3cebb95","مستقرة")}<b>{num(health.summary.healthy)}</b></div>
        <div>{t(lang,"p5915c398","مراقبة")}<b>{num(health.summary.watch)}</b></div>
        <div>{t(lang,"p6d6d14c4","تحتاج تدخلًا")}<b>{num(health.summary.attentionCount)}</b></div>
        <div>{t(lang,"p2c3bdffd","وسيط الأعطال / 1000 FH")}<b>{health.summary.medianDefectRate === null ? '—' : num(health.summary.medianDefectRate, 2)}</b></div>
      </div>
      <div className="tablewrap"><table><thead><tr><th>{t(lang,"pbd1c8c01","الطائرة")}</th><th>{t(lang,"p47e44452","الدرجة")}</th><th>{t(lang,"p4be9909d","معدل الأعطال")}</th><th>{t(lang,"p63db0822","الاتجاه")}</th><th>{t(lang,"pa036c9df","مفتوحة")}</th><th>{t(lang,"pa3b067fd","المكونات")}</th><th>{t(lang,"p385634c1","المهام")}</th><th>{t(lang,"p716242f8","التنبؤ")}</th></tr></thead><tbody>
        {health.aircraft.map((row: HealthAircraft) => <tr key={row.aircraftId}>
          <td><strong>{row.registration}</strong><small>{num(row.hours)} FH · {num(row.sectors)}  {t(lang,"p8de521ca","قطاعًا")}</small></td>
          <td><span className={'badge ' + row.bandClass}>{row.score}</span><small>{row.bandLabel}</small></td>
          <td>{row.rate === null ? '—' : num(row.rate, 2) + ' / 1000 FH'}</td>
          <td>{directionLabels(lang)[row.direction]}{row.rateSlope !== null ? <small>{row.rateSlope > 0 ? '+' : ''}{num(row.rateSlope, 2)}  {t(lang,"p497e7eb7","شهريًا")}</small> : null}</td>
          <td>{num(row.openDefects)}</td>
          <td>{row.componentExposure === null ? '—' : num(row.componentExposure, 1) + '%'}</td>
          <td>{row.overdueTasks ? <span className="badge overdue">{row.overdueTasks}  {t(lang,"p80ec5732","متأخرة")}</span> : row.soonTasks ? <span className="badge soon">{row.soonTasks}  {t(lang,"pb18e26f3","قريبة")}</span> : '—'}</td>
          <td>{row.projectedMonthsToThreshold ? <small>{t(lang,"p331f88bd","دون الحد خلال {a} شهرًا",{a:row.projectedMonthsToThreshold})}</small> : row.score < health.threshold ? <small>{t(lang,"p548e44c5","تحت الحد الآن")}</small> : '—'}{row.drivers.length ? <small>{t(lang,"pebf27a0a","أكبر عامل: {a}",{a:row.drivers[0].label})}</small> : null}</td>
        </tr>)}
      </tbody></table></div>
      {health.dataQuality.length > 0 && <details className="simdefinitions"><summary>{t(lang,"p4bcb2083","جودة البيانات ({a})",{a:health.dataQuality.length})}</summary><ul className="simwarnings">{health.dataQuality.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></details>}
    </>}
    {predictive && <>
      <div className="sectionhead"><div><h2>{t(lang,"pm.title","تحليلات صيانة استباقية")}</h2><p>{t(lang,"pm.subtitle","تحليلات قابلة للتفسير: درجة صحة، آفاق المكونات، والأعطال المتوقعة من بيانات مسجلة.")}</p></div><span className={'badge ' + (predictive.summary.belowThreshold ? 'soon' : 'ok')}><Activity size={13}/> {predictive.summary.totalComponentsAtRisk ?? 0}  {t(lang,"pm.componentsAtRisk","مكونات بخطر")}</span></div>
      <div className="programmetrics">
        <div>{t(lang,"pm.avgScore","متوسط الدرجة")}<b>{num(predictive.summary.averageScore, 1)}</b></div>
        <div>{t(lang,"pm.healthy","مستقرة")}<b>{num(predictive.summary.healthy)}</b></div>
        <div>{t(lang,"pm.watch","مراقبة")}<b>{num(predictive.summary.watch)}</b></div>
        <div>{t(lang,"pm.attention","تحتاج تدخلًا")}<b>{num(predictive.summary.attentionCount)}</b></div>
        <div>{t(lang,"pm.predictedDefects","الأعطال المتوقعة للشهر القادم")}<b>{num(predictive.summary.totalPredictedDefects ?? 0, 2)}</b></div>
      </div>
      <div className="tablewrap"><table><thead><tr><th>{t(lang,"pm.aircraft","الطائرة")}</th><th>{t(lang,"pm.score","الدرجة")}</th><th>{t(lang,"pm.defectRate","معدل الأعطال")}</th><th>{t(lang,"pm.direction","الاتجاه")}</th><th>{t(lang,"pm.openDefects","مفتوحة")}</th><th>{t(lang,"pm.componentExposure","استهلاك المكونات")}</th><th>{t(lang,"pm.tasks","المهام")}</th><th>{t(lang,"pm.prediction","التنبؤ")}</th></tr></thead><tbody>
        {predictive.aircraft.map((row: PredAircraft) => <tr key={row.aircraftId}>
          <td><strong>{row.registration}</strong><small>{num(row.hours)} FH · {num(row.sectors)}  {t(lang,"p8de521ca","قطاعًا")}</small></td>
          <td><span className={'badge ' + row.bandClass}>{row.score}</span><small>{row.bandLabel}</small></td>
          <td>{row.rate === null ? '—' : num(row.rate, 2) + ' / 1000 FH'}</td>
          <td>{directionLabels(lang)[row.direction]}{row.rateSlope !== null ? <small>{row.rateSlope > 0 ? '+' : ''}{num(row.rateSlope, 2)}  {t(lang,"p497e7eb7","شهريًا")}</small> : null}</td>
          <td>{num(row.openDefects)}</td>
          <td>{row.componentExposure === null ? '—' : num(row.componentExposure, 1) + '%'}</td>
          <td>{row.maintenanceTaskCount}</td>
          <td>{row.predictedDefectsNextMonth === null ? '—' : num(row.predictedDefectsNextMonth, 2)}{row.projectedMonthsToThreshold ? <small> · {t(lang,"p331f88bd","دون الحد خلال {a} شهرًا",{a:row.projectedMonthsToThreshold})}</small> : null}</td>
        </tr>)}
      </tbody></table></div>
      {predictive.aircraft.some((r: PredAircraft) => r.componentsAtRisk.length > 0) && <div className="tablewrap"><table><thead><tr><th>{t(lang,"pm.aircraft","الطائرة")}</th><th>{t(lang,"pm.atRisk","المكونات بخطر")}</th><th>{t(lang,"pm.componentExposure","الاستهلاك")}</th><th>{t(lang,"pm.prediction","التنبؤ (أشهر)")}</th></tr></thead><tbody>
        {predictive.aircraft.flatMap((row: PredAircraft) => row.componentsAtRisk.map((c) => <tr key={row.aircraftId + c.componentId}><td><strong>{row.registration}</strong></td><td>{c.name}</td><td>{num(c.exposure, 1)}%</td><td>{c.predictedMonthsToLimit === null ? '—' : num(c.predictedMonthsToLimit, 1)}</td></tr>))}
      </tbody></table></div>}
      {!predictive.aircraft.some((r: PredAircraft) => r.componentsAtRisk.length > 0) && <div className="empty">{t(lang,"pm.noAtRisk","لا مكونات قرب الحدود.")}</div>}
      {predictive.dataQuality.length > 0 && <details className="simdefinitions"><summary>{t(lang,"pm.dataQuality","جودة البيانات ({a})",{a:predictive.dataQuality.length})}</summary><ul className="simwarnings">{predictive.dataQuality.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul></details>}
    </>}
    <details className="simdefinitions"><summary>{t(lang,"p9752629a","الافتراضات والتعريفات")}</summary><ul>
      <li>{sim?.definitions?.heavy || t(lang,"p07cbd51b","الفحص الثقيل: مهمة متكررة بفاصل 12 شهرًا أو 1000 FH/FC على الأقل.")}</li>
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
