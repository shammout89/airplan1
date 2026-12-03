'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import { useState, useEffect } from 'react';
import { apiFetch } from '../client-fetch';
import { COLORS } from '../../lib/design-tokens';
import { Radio, Play, CheckCircle2, AlertTriangle, RefreshCw, X, Check, Terminal } from 'lucide-react';

interface AircraftOption {
  id: string;
  data: { name: string; model?: string; fleetStatus?: string };
}
interface AcarsStreamItem {
  id: string;
  code: string;
  state: string;
  created: string;
  data: {
    status?: string;
    details?: string;
    error?: string;
    registration?: string;
    flightNumber?: string;
    from?: string;
    to?: string;
    oooi?: { out?: string; off?: string; on?: string; in?: string };
    blockMinutes?: number;
    durationMinutes?: number;
    fuelOnBoardKg?: number;
    cycles?: number;
  };
}
interface AcarsStats { totalMessages: number; postedCount: number; rejectedCount: number }
interface AcarsResponse {
  error?: string;
  details?: string;
  stream?: AcarsStreamItem[];
  stats?: AcarsStats;
  result?: { details?: string };
}
interface AcarsManagerProps {
  aircraft: AircraftOption[];
  permissions: string[];
  onChanged: () => Promise<void>;
  onClose: () => void;
}
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function AcarsManager({ aircraft, onChanged, onClose }: AcarsManagerProps) {const {lang}=useLanguage();
  const [stream, setStream] = useState<AcarsStreamItem[]>([]);
  const [stats, setStats] = useState<AcarsStats>({ totalMessages: 0, postedCount: 0, rejectedCount: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [tab, setTab] = useState<'stream' | 'simulate' | 'manual'>('stream');

  // Simulator state
  const readyAircraft = aircraft.filter(a => a.data && a.data.fleetStatus !== 'maintenance' && a.data.fleetStatus !== 'stored');
  const [simPlane, setSimPlane] = useState(readyAircraft[0]?.id || '');
  const [simFlight, setSimFlight] = useState('RJ101');
  const [simFrom, setSimFrom] = useState('AMM');
  const [simTo, setSimTo] = useState('DXB');
  const [simDuration, setSimDuration] = useState('145');
  const [simFob, setSimFob] = useState('12500');

  // Manual telegram state
  const [customInput, setCustomInput] = useState('');

  async function loadStream(showSpinner = true) {const lang=currentLang();
    if (showSpinner) setLoading(true);
    try {
      const res = await apiFetch('/api/acars');
      const data = (await res.json()) as AcarsResponse;
      if (!res.ok) throw new Error(data.error || t(lang,"peaa8edd9","تعذر تحميل تدفق ACARS"));
      setStream(data.stream || []);
      setStats(data.stats ?? { totalMessages: 0, postedCount: 0, rejectedCount: 0 });
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // The first paint already shows the spinner. Loading on the next tick keeps
    // setState out of the effect body, which the hooks rule rejects.
    const timer = window.setTimeout(() => { void loadStream(false); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function handleSimulate() {const lang=currentLang();
    const plane = aircraft.find(a => a.id === simPlane);
    if (!plane) {
      setError(t(lang,"pcc30442b","يرجى اختيار طائرة صالحة للمحاكاة"));
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await apiFetch('/api/acars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'simulate',
          registration: plane.data.name,
          flightNumber: simFlight.trim().toUpperCase(),
          from: simFrom.trim().toUpperCase(),
          to: simTo.trim().toUpperCase(),
          durationMinutes: Number(simDuration) || 120,
          fuelOnBoardKg: Number(simFob) || 12000,
          autoIngest: true,
        }),
      });

      const data = (await res.json()) as AcarsResponse;
      if (!res.ok) throw new Error(data.error || data.result?.details || t(lang,"pa947114a","فشلت معالجة رسالة المحاكاة"));

      setToast(t(lang,"p84bba9f5","تم إرسال برقية ACARS وترحيل الرحلة {a} آلياً وتحديث عدادات {b}!",{a:simFlight,b:plane.data.name}));
      await onChanged();
      await loadStream();
      setTab('stream');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleManualIngest() {const lang=currentLang();
    if (!customInput.trim()) {
      setError(t(lang,"pb2b64bd1","يرجى كتابة أو لصق نص برقية ACARS أو حمولة JSON"));
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await apiFetch('/api/acars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: customInput }),
      });

      const data = (await res.json()) as AcarsResponse;
      if (!res.ok) throw new Error(data.error || data.details || t(lang,"pc2024a24","فشلت معالجة رسالة ACARS"));

      setToast(t(lang,"p68009a1c","تم استلام البرقية وترحيلها بنجاح: {a}",{a:String(data.details??"")}));
      setCustomInput('');
      await onChanged();
      await loadStream();
      setTab('stream');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const sampleArinc = `QU AMMCZXS
.AMM1XBA 251200
AGM
AN ${readyAircraft[0]?.data.name || 'JY-AYC'}
-  /FLT RJ101/DEP AMM/ARR DXB
-  /OUT 1205/OFF 1220/ON 1445/IN 1500
-  /FOB 12400`;

  return (
    <div className="overlay" role="presentation" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <section className="modal acars-modal" role="dialog" aria-modal="true" aria-label={t(lang,"pfd0724e4","إدارة وتدفق ACARS وحركات الطيران الحية")} style={{ maxWidth: '960px', width: '95%' }}>
        <div className="sectionhead" style={{ borderBottom: '1px solid var(--border)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Radio size={22} className="text-emerald-500 animate-pulse" />
              <h2>{t(lang,"p976baf74","تدفق ACARS وحركات الطيران الحية (Live Telemetry)")}</h2>
            </div>
            <p>{t(lang,"p6fea6b94","أتمتة بنسبة 100% لإدارة الرحلات والعدادات عبر تقارير OOOI المباشرة من قمرة القيادة.")}</p>
          </div>
          <button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label={t(lang,"p5bf826c5","إغلاق")}>
            <X />
          </button>
        </div>

        <div style={{ padding: '16px 24px', background: 'var(--panel-subtle)', borderBottom: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <span className="badge ok" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: COLORS.liveDot, display: 'inline-block' }}></span>
              {t(lang,"p94508896","وضع الأتمتة المباشرة: 100% تلقائي (Active)")}
            </span>
            <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
              {t(lang,"p721c511e","إجمالي البرقيات:")} <strong>{stats.totalMessages}</strong> {t(lang,"p460a600b","· مُرحّلة آلياً:")} <strong>{stats.postedCount}</strong>
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className={tab === 'stream' ? 'primary' : 'secondary'}
              onClick={() => setTab('stream')}
              style={{ fontSize: '13px', padding: '6px 12px' }}
            >
              {t(lang,"pfc83e343","السجل الحي (Live Stream)")}
            </button>
            <button
              type="button"
              className={tab === 'simulate' ? 'primary' : 'secondary'}
              onClick={() => setTab('simulate')}
              style={{ fontSize: '13px', padding: '6px 12px' }}
            >
              <Play size={13} style={{ display: 'inline', marginLeft: '4px' }} />
              {t(lang,"p63a4e7e4","محاكي برقيات ACARS")}
            </button>
            <button
              type="button"
              className={tab === 'manual' ? 'primary' : 'secondary'}
              onClick={() => setTab('manual')}
              style={{ fontSize: '13px', padding: '6px 12px' }}
            >
              <Terminal size={13} style={{ display: 'inline', marginLeft: '4px' }} />
              {t(lang,"p5e11356a","إدخال برقية / JSON")}
            </button>
          </div>
        </div>

        <div style={{ padding: '20px 24px', maxHeight: '60vh', overflowY: 'auto' }}>
          {toast && (
            <div className="notice" role="status" style={{ background: COLORS.successSurface, borderColor: COLORS.successBorder, color: COLORS.successText, marginBottom: '16px' }}>
              <CheckCircle2 size={16} /> {toast}
            </div>
          )}

          {error && (
            <div className="error" role="alert" style={{ marginBottom: '16px' }}>
              <AlertTriangle size={16} /> {error}
            </div>
          )}

          {tab === 'stream' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>{t(lang,"pc6a8054f","آخر برقيات وتحديثات العدادات اللحظية")}</h3>
                <button type="button" className="secondary" onClick={() => void loadStream()} disabled={loading} style={{ fontSize: '12px', padding: '4px 8px' }}>
                  <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> {t(lang,"p90257355","تحديث التدفق")}
                </button>
              </div>

              {loading ? (
                <div style={{ textAlign: 'center', padding: '32px', color: 'var(--muted)' }}>{t(lang,"p3ead956a","جارٍ تحميل برقيات ACARS الحية…")}</div>
              ) : stream.length === 0 ? (
                <div className="empty" style={{ padding: '32px 16px' }}>
                  <Radio size={36} style={{ color: 'var(--muted)', margin: '0 auto 12px' }} />
                  <h4>{t(lang,"p472b1c98","بانتظار وصول أول برقية ACARS حية")}</h4>
                  <p>{t(lang,"p1d26d0cf","يمكنك تجربة الترحيل اللحظي التلقائي فوراً عبر تبويب «محاكي برقيات ACARS» أعلاه.")}</p>
                </div>
              ) : (
                <div className="tablewrap">
                  <table style={{ width: '100%', fontSize: '13px' }}>
                    <thead>
                      <tr>
                        <th>{t(lang,"p3296ad7c","رقم الرسالة")}</th>
                        <th>{t(lang,"pbd1c8c01","الطائرة")}</th>
                        <th>{t(lang,"pa5707df7","الرحلة والمسار")}</th>
                        <th>{t(lang,"pc2bc245a","أحداث OOOI (UTC)")}</th>
                        <th>{t(lang,"pa730e0df","الاستخدام المحسوب")}</th>
                        <th>{t(lang,"pb17f349f","حالة الترحيل")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stream.map((item) => {
                        const d = item.data;
                        const isPosted = item.state === 'applied' || d.status === 'posted';
                        return (
                          <tr key={item.id}>
                            <td className="mono" style={{ fontSize: '12px' }}>{item.code}</td>
                            <td><strong>{d.registration}</strong></td>
                            <td>
                              <strong>{d.flightNumber}</strong>
                              <small className="mono" style={{ display: 'block', color: 'var(--muted)' }}>
                                {d.from} → {d.to}
                              </small>
                            </td>
                            <td>
                              <div className="mono" style={{ fontSize: '11px', lineHeight: 1.4 }}>
                                {d.oooi?.out && <div>OUT: {d.oooi.out.slice(11, 16)}</div>}
                                {d.oooi?.off && <div>OFF: {d.oooi.off.slice(11, 16)}</div>}
                                {d.oooi?.on && <div>ON: {d.oooi.on.slice(11, 16)}</div>}
                                {d.oooi?.in && <div>IN: {d.oooi.in.slice(11, 16)}</div>}
                              </div>
                            </td>
                            <td>
                              <strong>{d.durationMinutes}  {t(lang,"pb030187c","دقيقة")}</strong>
                              <small className="mono" style={{ display: 'block' }}>
                                {(Number(d.durationMinutes) / 60).toFixed(2)} FH · {d.cycles || 1} FC
                              </small>
                              {d.blockMinutes && <small style={{ color: 'var(--muted)' }}>Block: {d.blockMinutes}m</small>}
                            </td>
                            <td>
                              {isPosted ? (
                                <span className="badge ok" style={{ fontSize: '11px' }}>
                                  <Check size={11} style={{ display: 'inline', marginLeft: '3px' }} /> {t(lang,"pca6aff41","مُرحّل آلياً")}
                                </span>
                              ) : (
                                <span className="badge alert" style={{ fontSize: '11px' }}>
                                  {d.status || t(lang,"p7eb70f32","مرفوض")}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'simulate' && (
            <div>
              <div style={{ marginBottom: '16px', background: 'var(--panel-subtle)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <h4 style={{ margin: '0 0 6px 0', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Play size={15} className="text-emerald-500" />
                  {t(lang,"p392ec4be","محاكي التدفق المباشر لرسائل ACARS (Live OOOI Telemetry Dispatcher)")}
                </h4>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--muted)' }}>
                  {t(lang,"p0d655cd8","يقوم هذا المحاكي بتوليد برقية OOOI قياسية مطابقة لشبكات SITA/ARINC وإرسالها فوراً إلى محرك الترحيل الآلي لتحديث ساعات ودورات الطائرة والمحركات في السجل العام بنسبة 100% آلياً.")}
                </p>
              </div>

              <div className="formgrid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                <label>
                  {t(lang,"pe5867309","الطائرة المستهدفة *")}
                  <select value={simPlane} onChange={(e) => setSimPlane(e.target.value)}>
                    {readyAircraft.map((a) => (
                      <option key={a.id} value={a.id}>{a.data.name} ({a.data.model})</option>
                    ))}
                  </select>
                </label>

                <label>
                  {t(lang,"p9159036e","رقم الرحلة *")}
                  <input type="text" value={simFlight} onChange={(e) => setSimFlight(e.target.value)} />
                </label>

                <label>
                  {t(lang,"pd649026c","مطار الإقلاع (IATA) *")}
                  <input type="text" maxLength={4} value={simFrom} onChange={(e) => setSimFrom(e.target.value.toUpperCase())} />
                </label>

                <label>
                  {t(lang,"p1bf5ca5f","مطار الوصول (IATA) *")}
                  <input type="text" maxLength={4} value={simTo} onChange={(e) => setSimTo(e.target.value.toUpperCase())} />
                </label>

                <label>
                  {t(lang,"p713bcc53","مدة الطيران الفعلية (دقائق) *")}
                  <input type="number" min={10} max={1200} value={simDuration} onChange={(e) => setSimDuration(e.target.value)} />
                </label>

                <label>
                  {t(lang,"p4f7cc2aa","كمية الوقود المتبقي FOB (كجم)")}
                  <input type="number" value={simFob} onChange={(e) => setSimFob(e.target.value)} />
                </label>
              </div>

              <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button type="button" className="primary" disabled={busy || !simPlane} onClick={handleSimulate}>
                  {busy ? t(lang,"p63ed6bb9","جارٍ الإرسال والترحيل الآلي…") : t(lang,"pfe9d1f32","إرسال برقية ACARS وترحيل العدادات آلياً ✈️")}
                </button>
              </div>
            </div>
          )}

          {tab === 'manual' && (
            <div>
              <p style={{ fontSize: '13px', color: 'var(--muted)', marginBottom: '12px' }}>
                {t(lang,"p946114c5","الصق نص برقية ARINC 620 النصية أو حمولة JSON الواردة من مزود خدمة ACARS أو ADS-B ليقوم النظام بتحليلها وترحيل الرحلة وتحديث العدادات آلياً:")}
              </p>

              <div style={{ marginBottom: '12px' }}>
                <textarea
                  style={{ width: '100%', minHeight: '140px', fontFamily: 'monospace', fontSize: '12px', direction: 'ltr', textAlign: 'left' }}
                  placeholder={sampleArinc}
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setCustomInput(sampleArinc)}
                  style={{ fontSize: '12px' }}
                >
                  {t(lang,"pfad60d3b","استخدام نموذج برقية قياسي")}
                </button>

                <button
                  type="button"
                  className="primary"
                  disabled={busy || !customInput.trim()}
                  onClick={handleManualIngest}
                >
                  {busy ? t(lang,"pf5d1f8a1","جارٍ التحليل والترحيل…") : t(lang,"pba4f5dad","تحليل البرقية والترحيل التلقائي")}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="modalfoot" style={{ borderTop: '1px solid var(--border)', padding: '16px 24px', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
            {t(lang,"pc1a3ae34","مسار Webhook الخارجي المباشر:")} <code className="mono">/api/acars</code>
          </div>
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>
            {t(lang,"p5bf826c5","إغلاق")}
          </button>
        </div>
      </section>
    </div>
  );
}
