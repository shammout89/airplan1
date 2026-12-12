'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect, useState} from 'react';
import {apiFetch} from '../client-fetch';
import {Plus, X, RefreshCw, ShieldCheck, ShieldAlert, Wifi, WifiOff, Trash2, Send} from 'lucide-react';
import {fieldReportStates, fieldReportTypes, damageTypes, signingPayload} from '../../lib/field-protocol';
import {listOutbox, putOutbox, deleteOutbox, readDeviceState, writeDeviceState, clearDeviceState} from './field-store';
import DamageFormFields, {damagePayloadFromDraft, newDamageDraft} from './DamageFormFields';

const outboxLabels=(lang:unknown):unknown=>({queued: t(lang,"p801e974c","بانتظار الإرسال"), failed: t(lang,"pee5aea07","فشل الإرسال"), conflict: t(lang,"p2663019e","تعارض — يلزم مراجعة"), synced: t(lang,"p9467ef06","تم الاستلام")});
const statusBadge = (state: string) => (state === 'synced' || state === 'received' ? 'ok' : state === 'conflict' ? 'soon' : state === 'failed' ? 'overdue' : 'unknown');

export default function FieldReport({permissions, onChanged, onConvert}: {permissions: string[]; onChanged?: () => Promise<void>; onConvert?: (report: unknown) => void}) {const {lang}=useLanguage();
  const can = (p: string) => permissions.includes(p);
  const [device, setDevice] = useState<unknown>(null);
  const [outbox, setOutbox] = useState<any[]>([]);
  const [inbox, setInbox] = useState<any[]>([]);
  const [aircraft, setAircraft] = useState<any[]>([]);
  const [form, setForm] = useState<unknown>(null);
  const [label, setLabel] = useState('');
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function refresh() {
    setOutbox(await listOutbox());
    const response = await apiFetch('/api/field/sync');
    const json: unknown = await response.json();
    if (!response.ok) throw Error(json.error);
    setInbox(json.reports || []);
    setAircraft(json.aircraft || []);
  }
  useEffect(() => {
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    const onStatus = () => setOnline(navigator.onLine);
    window.addEventListener('online', onStatus);
    window.addEventListener('offline', onStatus);
    (async () => {
      setDevice(await readDeviceState());
      await refresh();
    })().catch((e) => setError(e.message));
    return () => { window.removeEventListener('online', onStatus); window.removeEventListener('offline', onStatus); };
  }, []);
  useEffect(() => {
    if (!online || !device || busy) return;
    if (!outbox.some((item) => item.status === 'queued' || item.status === 'failed')) return;
    syncAll().catch(() => undefined);
  }, [online, device?.deviceId, outbox.length]);

  async function register(event: unknown) {const lang=currentLang();
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const keys = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
      const publicJwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
      const privateJwk = await crypto.subtle.exportKey('jwk', keys.privateKey);
      const privateKey = await crypto.subtle.importKey('jwk', privateJwk as JsonWebKey, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
      const response = await apiFetch('/api/field/devices', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'register', label: label.trim() || t(lang,"p10a19cb4","جهاز ميدان"), publicJwk, platform: (navigator.userAgent || '').slice(0, 60)})});
      const json: unknown = await response.json();
      if (!response.ok) throw Error(json.error);
      const state = {deviceId: json.id, label: json.label, fingerprint: json.fingerprint, privateKey, publicJwk};
      await writeDeviceState(state);
      setDevice(state);
      setLabel('');
      setMessage(t(lang,"p80915bdf","سُجّل الجهاز وبصمة مفتاحه. أرسل البصمة للمشرف للتحقق، والتوقيع يتم على هذا الجهاز فقط."));
    } catch (e: unknown) { setError(e.message); } finally { setBusy(false); }
  }
  async function revoke() {const lang=currentLang();
    if (!device) return;
    setBusy(true); setError('');
    try {
      const response = await apiFetch('/api/field/devices', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'revoke', id: device.deviceId})});
      const json: unknown = await response.json();
      if (!response.ok) throw Error(json.error);
      await clearDeviceState();
      setDevice(null);
      setMessage(t(lang,"p8d05048f","أُلغي اعتماد هذا الجهاز محليًا وعلى الخادم."));
    } catch (e: unknown) { setError(e.message); } finally { setBusy(false); }
  }
  async function capture(event: unknown) {const lang=currentLang();
    event.preventDefault();
    setError(''); setMessage('');
    try {
      if (!device) throw Error(t(lang,"p10e08869","سجّل الجهاز أولًا قبل التقاط تقرير موقّع"));
      const payload = damagePayloadFromDraft(form);
      const packet = {deviceId: device.deviceId, clientId: crypto.randomUUID(), capturedAt: new Date().toISOString(), aircraftId: form.aircraftId, type: 'damage', payload, baseEntityId: '', baseRevision: ''};
      const signature = await signPacket(packet, device.privateKey);
      await putOutbox({...packet, signature, status: 'queued', lastError: ''});
      setForm(null);
      setOutbox(await listOutbox());
      setMessage(t(lang,"pc2a4a7e7","حُفظ التقرير موقّعًا في طابور الجهاز. سيُرسل عند توفر الاتصال."));
      if (online) await syncAll();
    } catch (e: unknown) { setError(e.message); }
  }
  async function signPacket(packet: unknown, privateKey: CryptoKey) {
    const bytes = new Uint8Array(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, privateKey, new TextEncoder().encode(signingPayload(packet))));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function syncAll() {const lang=currentLang();
    if (!device) return;
    const pending = (await listOutbox()).filter((item) => item.status === 'queued' || item.status === 'failed');
    if (!pending.length) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const packets = pending.map(({deviceId, clientId, capturedAt, aircraftId, type, payload, baseEntityId, baseRevision, signature}) => ({deviceId, clientId, capturedAt, aircraftId, type, payload, baseEntityId, baseRevision, signature}));
      const response = await apiFetch('/api/field/sync', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({packets})});
      const json: unknown = await response.json();
      if (!response.ok) throw Error(json.error);
      const byClient = new Map((json.results || []).map((result: unknown) => [result.clientId, result]));
      for (const item of pending) {
        const result: unknown = byClient.get(item.clientId);
        if (!result) continue;
        if (result.state === 'received' || result.state === 'duplicate') await deleteOutbox(item.clientId);
        else await putOutbox({...item, status: result.state === 'conflict' ? 'conflict' : 'failed', lastError: result.error || '', conflict: result.conflict || null, serverId: result.id || ''});
      }
      setOutbox(await listOutbox());
      await refresh();
      await onChanged?.();
      setMessage(json.counts.applied || json.counts.conflict ? t(lang,"pbaaff0c0","تمت المزامنة: {a} مستلمة، {b} متعارضة.",{a:json.counts.applied,b:json.counts.conflict}) : t(lang,"p2ed009f5","لا تغييرات في المزامنة."));
    } catch (e: unknown) { setError(e.message); } finally { setBusy(false); }
  }
  const aircraftName = (id: string) => aircraft.find((a) => a.id === id)?.name || '—';
  return <section className="panel modulepanel fieldpanel">
    <div className="sectionhead">
      <div><h2>{t(lang,"p9105fc85","الالتقاط الميداني دون اتصال")}</h2><p>{t(lang,"p554debf2","تقارير موقّعة بمفتاح الجهاز تُحفظ في طابور محلي دائم وتُزامن عند عودة الاتصال؛ لا يُستبدل أي سجل على الخادم تلقائيًا.")}</p></div>
      <div className="programactions">
        <span className={'badge ' + (online ? 'ok' : 'soon')}>{online ? <><Wifi size={13}/> {t(lang,"pebd4b515","متصل")}</> : <><WifiOff size={13}/> {t(lang,"pbd7682a2","دون اتصال")}</>}</span>
        <button type="button" className="secondary" disabled={busy || !device} onClick={() => syncAll()}><RefreshCw size={15}/>  {t(lang,"p083a898b","مزامنة ({a})",{a:outbox.filter((i) => i.status === 'queued' || i.status === 'failed').length})}</button>
        {device && can('record_execution') && <button type="button" className="primary" disabled={busy || !aircraft.length} onClick={() => setForm(newDamageDraft(aircraft[0]?.id || ''))}><Plus size={16}/> {t(lang,"pe84026f4","التقاط ضرر")}</button>}
      </div>
    </div>
    {message && <div className="notice" role="status">{message}</div>}
    {error && !form && <div className="error" role="alert">{error}</div>}
    <div className="fielddevice">
      {device ? <>
        <div><small>{t(lang,"p71460091","جهاز موثوق")}</small><strong>{device.label}</strong><small className="mono" dir="ltr">{device.fingerprint}</small></div>
        <div className="programactions"><span className="badge ok"><ShieldCheck size={13}/> {t(lang,"peff0131e","مفتاح ECDSA P-256 على هذا الجهاز")}</span><button type="button" className="secondary" disabled={busy} onClick={revoke}>{t(lang,"p510929f7","إلغاء اعتماد الجهاز")}</button></div>
      </> : <form onSubmit={register} className="fieldregister">
        <div><small>{t(lang,"p0cdfcae4","لا يوجد جهاز مسجّل على هذا المتصفح")}</small><strong>{t(lang,"pc54ba161","سجّل الجهاز لإنشاء مفتاح توقيع لا يغادر الجهاز")}</strong><span className="hint"><ShieldAlert size={13}/> {t(lang,"p7140acb2","تُرسل بصمة المفتاح العام فقط؛ المفتاح الخاص يبقى في تخزين المتصفح.")}</span></div>
        <label>{t(lang,"p13dad6f0","اسم الجهاز")}<input required minLength={2} maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t(lang,"p44cfd2fd","جهاز المهندس الميداني")}/></label>
        <button type="submit" className="primary" disabled={busy || !can('record_execution')}>{busy ? t(lang,"p9ae01b17","جارٍ التسجيل…") : t(lang,"pb0fb86ab","تسجيل هذا الجهاز")}</button>
      </form>}
    </div>
    {outbox.length > 0 && <div className="tablewrap"><table><thead><tr><th>{t(lang,"p88d2552d","تقرير في الطابور")}</th><th>{t(lang,"pf257ab80","الطائرة والمنطقة")}</th><th>{t(lang,"pd6370401","الحالة")}</th><th></th></tr></thead><tbody>
      {outbox.map((item) => <tr key={item.clientId}>
        <td><small className="mono">{item.capturedAt?.slice(0, 16).replace('T', ' ')} UTC</small><small>{item.type === 'damage' ? damageTypes[item.payload?.damageType] || item.payload?.damageType : item.type}</small></td>
        <td>{aircraftName(item.aircraftId)}<small className="mono">{item.payload?.zoneCode || '—'}</small></td>
        <td><span className={'badge ' + statusBadge(item.status)}>{outboxLabels(lang)[item.status] || item.status}</span>{item.lastError && <small className="error-text">{item.lastError}</small>}{item.conflict && <small>{t(lang,"p0c7937df","الخادم أحدث من نسختك؛ راجع بلاغ الضرر قبل إعادة الإرسال.")}</small>}</td>
        <td><button type="button" className="iconbutton" aria-label={t(lang,"p56a00da2","حذف من الطابور")} onClick={async () => { await deleteOutbox(item.clientId); setOutbox(await listOutbox()); }}><Trash2 size={15}/></button></td>
      </tr>)}
    </tbody></table></div>}
    <div className="sectionhead"><div><h2>{t(lang,"pef362079","صندوق التقارير الميدانية")}</h2><p>{inbox.length}  {t(lang,"pe8805202","تقرير مستلم من الأجهزة الموثوقة.")}</p></div></div>
    <div className="tablewrap"><table><thead><tr><th>{t(lang,"pa25392db","التقرير")}</th><th>{t(lang,"pbd1c8c01","الطائرة")}</th><th>{t(lang,"pb7b55d49","التوقيع والحالة")}</th><th></th></tr></thead><tbody>
      {inbox.map((report) => <tr key={report.id}>
        <td><strong>{fieldReportTypes[report.type] || report.type}</strong><small className="mono">{report.code}</small><small>{report.receivedAt?.slice(0, 16).replace('T', ' ')} UTC</small></td>
        <td>{aircraftName(report.aircraftId)}<small className="mono">{report.payload?.zoneCode || '—'}</small></td>
        <td><span className={'badge ' + statusBadge(report.state === 'conflict' ? 'conflict' : 'received')}>{fieldReportStates[report.state] || report.state}</span><small><ShieldCheck size={12}/> {report.signature?.algorithm} · {report.deviceLabel}</small>{report.conflict && <small>{t(lang,"p8715d0d6","النسخة على الخادم: {a}…",{a:report.conflict.etag?.slice(0, 8)})}</small>}</td>
        <td>{report.type === 'damage' && can('manage_technical') && report.state !== 'converted' && <button type="button" className="link" onClick={() => onConvert?.(report)}>{t(lang,"p747966fb","تسجيل بلاغ ضرر ↖")}</button>}</td>
      </tr>)}
    </tbody></table>
    {!inbox.length && <div className="empty">{t(lang,"pe665fb85","لا تقارير ميدانية بعد. سجّل جهازًا والتقط ضررًا؛ ستظهر هنا بعد المزامنة.")}</div>}
    </div>
    {form && <div className="overlay"><section className="modal programmodal" role="dialog" aria-modal="true" aria-label={t(lang,"pd69738f5","التقاط ضرر ميداني")}>
      <div className="sectionhead"><h2>{t(lang,"pfdc3d0d9","التقاط ضرر — توقيع الجهاز")}</h2><button type="button" className="iconbutton" disabled={busy} onClick={() => setForm(null)} aria-label={t(lang,"p5bf826c5","إغلاق")}><X/></button></div>
      <form onSubmit={capture}><fieldset className="formfieldset" disabled={busy}>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="formgrid">
          <label>{t(lang,"pbd1c8c01","الطائرة")}<select required value={form.aircraftId} onChange={(e) => setForm({...form, aircraftId: e.target.value})}><option value="">{t(lang,"pbfb9bd45","اختر…")}</option>{aircraft.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <DamageFormFields value={form} onChange={setForm}/>
        </div>
        <p className="hint"><Send size={13}/> {t(lang,"p1d717098","يُوقَّع التقرير الآن ويُحفظ محليًا حتى لو انقطع الاتصال. لا يُنشأ بلاغ ضرر معتمد إلا بمراجعة هندسية لاحقة.")}</p>
      </fieldset>
      <div className="modalfoot"><button type="submit" className="primary" disabled={busy || !device}>{busy ? t(lang,"p509f8c85","جارٍ التوقيع…") : t(lang,"p48fafb5e","توقيع وحفظ في الطابور")}</button><button type="button" className="secondary" disabled={busy} onClick={() => setForm(null)}>{t(lang,"pe776b020","إلغاء")}</button></div>
      </form>
    </section></div>}
  </section>;
}
