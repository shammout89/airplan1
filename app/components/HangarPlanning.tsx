'use client';
import {useEffect, useState} from 'react';
import {Plus, RefreshCw} from 'lucide-react';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {apiFetch} from '../client-fetch';

type Booking = {id: string; code: string; state: string; data: {aircraftId: string; title: string; checkType: string; start: string; end: string; notes: string}; tatHours?: number};
type Aircraft = {id: string; data: {name: string}};

export default function HangarPlanning() {
  const {lang} = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [aircraft, setAircraft] = useState<Aircraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({aircraftId: '', title: '', checkType: 'check', start: '', end: '', notes: ''});

  async function load() {
    setBusy(true);
    setError('');
    try {
      const r = await apiFetch('/api/hangar-planning');
      const j = await r.json() as {bookings?: Booking[]; aircraft?: Aircraft[]; error?: string};
      if (!r.ok) throw Error(j.error || t(lang, 'hp.loadError', 'تعذر تحميل حجوزات التوقف.'));
      setBookings(j.bookings || []);
      setAircraft(j.aircraft || []);
      if (!form.aircraftId && j.aircraft?.length) setForm((f) => ({...f, aircraftId: j.aircraft![0].id}));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const r = await apiFetch('/api/hangar-planning', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'save', data: form})});
      const j = await r.json() as {ok?: boolean; error?: string};
      if (!r.ok) throw Error(j.error || t(lang, 'hp.createError', 'تعذر إنشاء الحجز.'));
      setMessage(t(lang, 'hp.created', 'تم إنشاء الحجز.'));
      setForm((f) => ({...f, title: '', start: '', end: '', notes: ''}));
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const r = await apiFetch('/api/hangar-planning', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'cancel', id})});
      const j = await r.json() as {ok?: boolean; error?: string};
      if (!r.ok) throw Error(j.error || t(lang, 'hp.cancelError', 'تعذر إلغاء الحجز.'));
      setMessage(t(lang, 'hp.cancelled', 'تم إلغاء الحجز.'));
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const sorted = [...bookings].filter((b) => b.state !== 'cancelled').sort((a, b) => Date.parse(a.data.start) - Date.parse(b.data.start));

  return (
    <div className="panel">
      <div className="sectionhead">
        <h2>{t(lang, 'hp.title', 'حجز التوقف (Hangar)')}</h2>
        <button type="button" className="secondary" onClick={load} disabled={busy}><RefreshCw size={15}/> {t(lang, 'hp.refresh', 'تحديث')}</button>
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      {message && <p className="notice" role="status">{message}</p>}
      <form onSubmit={create} className="formgrid" style={{marginBottom: 16}}>
        <label>{t(lang, 'hp.aircraft', 'الطائرة')}<select value={form.aircraftId} onChange={(e) => setForm({...form, aircraftId: e.target.value})} required>{aircraft.map((a) => <option key={a.id} value={a.id}>{a.data.name}</option>)}</select></label>
        <label>{t(lang, 'hp.titleField', 'عنوان الحجز')}<input value={form.title} onChange={(e) => setForm({...form, title: e.target.value})} required/></label>
        <label>{t(lang, 'hp.checkType', 'نوع الفحص')}<input value={form.checkType} onChange={(e) => setForm({...form, checkType: e.target.value})}/></label>
        <label>{t(lang, 'hp.start', 'البداية (UTC)')}<input type="datetime-local" value={form.start} onChange={(e) => setForm({...form, start: e.target.value})} required/></label>
        <label>{t(lang, 'hp.end', 'النهاية (UTC)')}<input type="datetime-local" value={form.end} onChange={(e) => setForm({...form, end: e.target.value})} required/></label>
        <label>{t(lang, 'hp.notes', 'ملاحظات')}<input value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})}/></label>
        <div style={{gridColumn: '1 / -1'}}><button type="submit" className="primary" disabled={busy}><Plus size={15}/> {t(lang, 'hp.create', 'إنشاء حجز')}</button></div>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>{t(lang, 'hp.aircraft', 'الطائرة')}</th><th>{t(lang, 'hp.titleField', 'العنوان')}</th><th>{t(lang, 'hp.checkType', 'النوع')}</th><th>{t(lang, 'hp.start', 'البداية')}</th><th>{t(lang, 'hp.end', 'النهاية')}</th><th>TAT (h)</th><th></th></tr></thead>
          <tbody>
            {sorted.length === 0 && <tr><td colSpan={7}>{t(lang, 'hp.empty', 'لا توجد حجوزات.')}</td></tr>}
            {sorted.map((b) => (
              <tr key={b.id}>
                <td>{aircraft.find((a) => a.id === b.data.aircraftId)?.data.name || b.data.aircraftId}</td>
                <td>{b.data.title}</td>
                <td>{b.data.checkType}</td>
                <td className="mono">{b.data.start}</td>
                <td className="mono">{b.data.end}</td>
                <td>{b.tatHours}</td>
                <td><button type="button" className="secondary" onClick={() => cancel(b.id)} disabled={busy}>{t(lang, 'hp.cancel', 'إلغاء')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
