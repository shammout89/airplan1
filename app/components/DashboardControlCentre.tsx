'use client';
import {useEffect,useState} from 'react';
import {ResponsiveContainer,BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip} from 'recharts';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t,type Lang} from '../../lib/i18n';
import {COLORS} from '../../lib/design-tokens';

// P0-4: dashboard control centre. Every value comes from GET /api/dashboard;
// the user chooses which KPI cards are visible (saved in this browser).
const KPIS = ['readiness', 'ad', 'certificates', 'defects', 'utilization', 'costs'] as const;
type Kpi = typeof KPIS[number];
const STORAGE_KEY = 'aeroplan.dashboard.kpis';

function alertText(lang: Lang, a: any) {
  switch (a.category) {
    case 'grounded': return t(lang, 'dash.alertGrounded', 'الطائرة {a} غير جاهزة ({b} عطل مفتوح)', {a: a.registration, b: a.count});
    case 'overdueDefect': return t(lang, 'dash.alertOverdueDefect', 'مؤجل متجاوز المهلة: {a} — {b}', {a: a.registration, b: a.title});
    case 'expiredCert': return t(lang, 'dash.alertExpiredCert', 'شهادة منتهية: {a} — {b} ({c})', {a: a.registration, b: a.type, c: a.expiryDate});
    case 'expiringCert': return t(lang, 'dash.alertExpiringCert', 'شهادة قريبة الانتهاء: {a} — {b} ({c})', {a: a.registration, b: a.type, c: a.expiryDate});
    case 'adOverdue': return t(lang, 'dash.alertAdOverdue', 'توجيهات متجاوزة الموعد: {a}', {a: a.count});
    case 'adDueSoon': return t(lang, 'dash.alertAdDueSoon', 'توجيهات قريبة الاستحقاق: {a}', {a: a.count});
    case 'adPending': return t(lang, 'dash.alertAdPending', 'توجيهات بانتظار التصنيف: {a}', {a: a.count});
    default: return a.id;
  }
}

export default function DashboardControlCentre() {
  const {lang} = useLanguage();
  const [data, setData] = useState<any>(null), [error, setError] = useState('');
  const [visible, setVisible] = useState<Kpi[]>([...KPIS]);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(saved)) {
        const picked = KPIS.filter((k) => saved.includes(k));
        if (picked.length) setVisible(picked);
      }
    } catch {}
    apiFetch('/api/dashboard').then(async (r) => {
      const j: any = await r.json();
      if (!r.ok) throw Error(j.error);
      setData(j);
    }).catch((e) => setError(e.message));
  }, []);

  function toggle(kpi: Kpi) {
    setVisible((prev) => {
      const next = prev.includes(kpi) ? prev.filter((x) => x !== kpi) : KPIS.filter((k) => k === kpi || prev.includes(k));
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  const kpis = data?.kpis;
  const utilization = kpis?.utilization;
  const noData = t(lang as Lang, 'dash.nodata', 'لا بيانات');
  const label = (k: Kpi) => ({
    readiness: t(lang as Lang, 'dash.kpiReadiness', 'جاهزية الأسطول'),
    ad: t(lang as Lang, 'dash.kpiAd', 'دقة التوجيهات (AD)'),
    certificates: t(lang as Lang, 'dash.kpiCertificates', 'الشهادات'),
    defects: t(lang as Lang, 'dash.kpiDefects', 'الأعطال المؤجّلة'),
    utilization: t(lang as Lang, 'dash.kpiUtilization', 'الاستخدام (FH/FC)'),
    costs: t(lang as Lang, 'dash.kpiCosts', 'التكاليف التقديرية'),
  } as Record<Kpi, string>)[k];

  function card(k: Kpi) {
    if (!kpis) return null;
    if (k === 'readiness') {
      const r = kpis.fleetReadiness;
      return <div className="stat" key={k}><div>{label(k)}</div><strong>{r.available ? r.total : noData}</strong><small>{r.available ? t(lang as Lang, 'dash.readinessBreak', 'صالح {a} · مؤجل {b} · غير جاهز {c}', {a: r.airworthy, b: r.deferred, c: r.grounded}) : ''}</small></div>;
    }
    if (k === 'ad') {
      const a = kpis.adAccuracy;
      return <div className="stat" key={k}><div>{label(k)}</div><strong>{a.available && a.accuracyPct != null ? a.accuracyPct + '%' : noData}</strong><small>{a.available ? t(lang as Lang, 'dash.adBreak', 'ممتثل {a} · متجاوز {b} · قريب {c} · بانتظار {d}', {a: a.compliant, b: a.overdue, c: a.dueSoon, d: a.pending}) : ''}</small></div>;
    }
    if (k === 'certificates') {
      const c = kpis.certificates;
      return <div className="stat" key={k}><div>{label(k)}</div><strong>{c.available ? c.total : noData}</strong><small>{c.available ? t(lang as Lang, 'dash.certBreak', 'قريب {a} · منتهي {b}', {a: c.expiringSoon, b: c.expired}) : ''}</small></div>;
    }
    if (k === 'defects') {
      const d = kpis.deferredDefects;
      return <div className="stat" key={k}><div>{label(k)}</div><strong>{d.available ? d.deferred + d.overdue : noData}</strong><small>{d.available ? t(lang as Lang, 'dash.defectsBreak', 'مؤجل {a} · متجاوز {b}', {a: d.deferred, b: d.overdue}) + (d.nearestDueAt ? ' · ' + t(lang as Lang, 'dash.nearestDue', 'أقرب استحقاق: {a}', {a: new Date(d.nearestDueAt).toISOString()}) : '') : ''}</small></div>;
    }
    if (k === 'utilization') {
      const u = kpis.utilization;
      return <div className="stat" key={k}><div>{label(k)}</div><strong>{u.available ? u.hours + ' FH' : noData}</strong><small>{u.available ? t(lang as Lang, 'dash.utilBreak', '{a} FC · {b} رحلة خلال {c} يومًا', {a: u.cycles, b: u.flights, c: u.windowDays}) : ''}</small></div>;
    }
    const e = kpis.estimatedCosts;
    return <div className="stat" key={k}><div>{label(k)}</div><strong>{e.available && e.invoiced != null ? e.invoiced.toLocaleString('en-US') + ' ' + e.currency : noData}</strong><small>{e.available ? t(lang as Lang, 'dash.costBreak', 'غير مسدد {a} · استحقاق احتياطي {b}', {a: e.outstanding != null ? e.outstanding : noData, b: e.reserveAccrued != null ? e.reserveAccrued : noData}) : ''}</small></div>;
  }

  return <section className="panel modulepanel" aria-label={t(lang as Lang, 'dash.title', 'مركز تحكم لوحة القيادة')}>
    <div className="sectionhead">
      <div><h2>{t(lang as Lang, 'dash.title', 'مركز تحكم لوحة القيادة')}</h2><p>{t(lang as Lang, 'dash.hint', 'كل مؤشر من مصدر واحد (/api/dashboard). عند نقص البيانات تظهر «لا بيانات» بدل قيم تقديرية.')}</p></div>
    </div>
    <div className="toolbar" role="group" aria-label={t(lang as Lang, 'dash.choose', 'اختر بطاقات المؤشرات')}>
      {KPIS.map((k) => <label className="check" key={k}><input type="checkbox" checked={visible.includes(k)} onChange={() => toggle(k)} />{label(k)}</label>)}
    </div>
    {error ? <div className="error" role="alert">{error}</div> : !data ? <p role="status">{t(lang as Lang, 'dash.loading', 'جارٍ تحميل مؤشرات لوحة القيادة…')}</p> : <>
      <div role="status" aria-live="polite" aria-label={t(lang as Lang, 'dash.alertsLabel', 'تنبيهات لوحة القيادة')}>
        {data.alerts.length ? <div className="reasonlist">{data.alerts.map((a: any) => <div className="reasonrow" key={a.id}><span className={'badge ' + (a.severity === 'critical' ? 'overdue' : 'soon')}>{a.severity === 'critical' ? t(lang as Lang, 'dash.critical', 'حرج') : t(lang as Lang, 'dash.warning', 'تحذير')}</span><a href={a.href}>{alertText(lang as Lang, a)}</a></div>)}</div> : <p>{t(lang as Lang, 'dash.noAlerts', 'لا توجد تنبيهات مجمّعة حاليًا.')}</p>}
      </div>
      {visible.length ? <section className="stats">{visible.map(card)}</section> : null}
      {visible.includes('utilization') && utilization?.available && <div style={{width: '100%', height: 220}} role="img" aria-label={t(lang as Lang, 'dash.chartLabel', 'استخدام الأسطول اليومي')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={utilization.series || []}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" /><YAxis yAxisId="hours" /><YAxis yAxisId="cycles" orientation="right" />
            <Tooltip />
            <Bar yAxisId="hours" dataKey="hours" name="FH" fill={COLORS.info} />
            <Bar yAxisId="cycles" dataKey="cycles" name="FC" fill={COLORS.success} />
          </BarChart>
        </ResponsiveContainer>
      </div>}
    </>}
  </section>;
}
