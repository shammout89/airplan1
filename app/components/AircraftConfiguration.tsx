'use client';
import {useEffect, useState} from 'react';
import {Download, RefreshCw, Layers} from 'lucide-react';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {apiFetch} from '../client-fetch';

type ConfigNode = {
  componentId: string; name: string; partNumber: string; serialNumber: string; category: string; condition: string;
  ata: string; position: string; installationStatus: string; installDate: string; removalDate: string;
  lastAircraftId?: string; lastAircraft?: string;
  life?: {hours: number; cycles: number; leftHours: number | null; leftCycles: number | null; leftDays: number | null; status: string} | null;
  lifeError?: string; limitHours?: number | null; limitCycles?: number | null; expiryDate?: string;
  btbStatus: string; children?: ConfigNode[];
};
type ConfigAircraft = {
  aircraftId: string; registration: string; name: string; manufacturer: string; model: string; msn: string;
  hours: number | null; cycles: number | null; tree: ConfigNode[]; componentCount: number; llpCount: number;
};
type ConfigResult = {
  generatedAt: string; aircraft: ConfigAircraft[]; uninstalled: ConfigNode[];
  summary: {aircraft: number; installed: number; uninstalled: number; llp: number; btbGap: number};
};
type FlatRow = ConfigNode & {level: number; path: string};

const num = (value: unknown) => value === null || value === undefined || value === '' ? '—' : Number(value).toLocaleString('en-US', {maximumFractionDigits: 1});

export default function AircraftConfiguration() {
  const {lang} = useLanguage();
  const [data, setData] = useState<ConfigResult | null>(null);
  const [aircraftId, setAircraftId] = useState('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch('/api/aircraft-configuration');
      const json = await response.json() as ConfigResult & {error?: string};
      if (!response.ok) throw Error(json.error || t(lang, 'config.loadError', 'تعذر تحميل تكوين الطائرات.'));
      setData(json);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { load(); }, []);

  const btbLabel = (id: string) => id === 'confirmed'
    ? t(lang, 'config.btbConfirmed', 'سجل متصل منذ الولادة')
    : id === 'gap' ? t(lang, 'config.btbGap', 'بحاجة توثيق') : t(lang, 'config.btbUnknown', 'غير موثق');

  async function exportFile(format: 'csv' | 'json') {
    setError(''); setMessage('');
    try {
      const query = new URLSearchParams({format});
      if (aircraftId !== 'all') query.set('aircraftId', aircraftId);
      const response = await apiFetch('/api/aircraft-configuration?' + query);
      if (!response.ok) {
        const json = await response.json() as {error?: string};
        throw Error(json.error || t(lang, 'config.exportError', 'تعذر تصدير التكوين.'));
      }
      const blob = await response.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'aircraft-configuration-' + new Date().toISOString().slice(0, 10) + '.' + format;
      link.click();
      URL.revokeObjectURL(link.href);
      setMessage(format === 'csv' ? t(lang, 'config.exportedCsv', 'تم تصدير التكوين بصيغة CSV.') : t(lang, 'config.exportedJson', 'تم تصدير التكوين بصيغة JSON.'));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const shownAircraft = data ? (aircraftId === 'all' ? data.aircraft : data.aircraft.filter((plane) => plane.aircraftId === aircraftId)) : [];
  const shownUninstalled = data ? (aircraftId === 'all' ? data.uninstalled : data.uninstalled.filter((row) => row.lastAircraftId === aircraftId)) : [];

  return <section className="panel modulepanel" aria-label={t(lang, 'config.title', 'تكوين الطائرات وشجرة التركيب')}>
    <div className="sectionhead">
      <div>
        <h2><Layers size={18}/> {t(lang, 'config.title', 'تكوين الطائرات وشجرة التركيب')}</h2>
        <p>{t(lang, 'config.desc', 'شجرة تركيب كل طائرة بموضع ATA وتواريخ التركيب والإزالة وحدود LLP وتوثيق Back-to-Birth؛ التغييرات تمر بمسار حركة المكوّن المعتمد.')}</p>
      </div>
      <div className="programactions">
        <label className="inlinefield">{t(lang, 'config.aircraft', 'الطائرة')}
          <select value={aircraftId} onChange={(e) => setAircraftId(e.target.value)} aria-label={t(lang, 'config.aircraft', 'الطائرة')}>
            <option value="all">{t(lang, 'config.allAircraft', 'كل الطائرات')}</option>
            {(data?.aircraft || []).map((plane) => <option key={plane.aircraftId} value={plane.aircraftId}>{plane.registration}</option>)}
          </select>
        </label>
        <button type="button" className="secondary" disabled={busy} onClick={() => load()}><RefreshCw size={15}/> {t(lang, 'config.refresh', 'تحديث')}</button>
        <button type="button" className="secondary" onClick={() => exportFile('csv')}><Download size={15}/> {t(lang, 'config.exportCsv', 'تصدير CSV')}</button>
        <button type="button" className="secondary" onClick={() => exportFile('json')}><Download size={15}/> {t(lang, 'config.exportJson', 'تصدير JSON')}</button>
      </div>
    </div>
    <div role="status" aria-live="polite">{message && <span className="notice" role="status" aria-live="polite">{message}</span>}{busy && <span className="hint">{t(lang, 'config.loading', 'جارٍ تحميل التكوين…')}</span>}</div>
    {error && <div className="error" role="alert">{error}</div>}
    {data && <>
      <div className="programmetrics">
        <div>{t(lang, 'config.summaryAircraft', 'طائرات')}<b>{num(data.summary.aircraft)}</b></div>
        <div>{t(lang, 'config.summaryInstalled', 'مكوّنات مركّبة')}<b>{num(data.summary.installed)}</b></div>
        <div>{t(lang, 'config.summaryLlp', 'قطع LLP')}<b>{num(data.summary.llp)}</b></div>
        <div>{t(lang, 'config.summaryBtb', 'فجوات BTB')}<b>{num(data.summary.btbGap)}</b></div>
        <div>{t(lang, 'config.summaryUninstalled', 'غير مركّبة')}<b>{num(data.summary.uninstalled)}</b></div>
      </div>
      {!data.aircraft.length && <div className="empty">{t(lang, 'p4e075990', 'لا طائرات ضمن النطاق.')}</div>}
      {shownAircraft.map((plane) => <div key={plane.aircraftId} className="config-aircraft">
        <div className="sectionhead">
          <div>
            <h3 className="mono">{plane.registration} — {plane.name}</h3>
            <small>{plane.manufacturer} {plane.model} · MSN {plane.msn || '—'} · {num(plane.hours)} FH / {num(plane.cycles)} FC</small>
          </div>
          <span className="badge">{plane.componentCount} {t(lang, 'config.installed', 'مركّب')}</span>
        </div>
        {plane.componentCount === 0
          ? <div className="empty">{t(lang, 'config.noComponents', 'لا مكوّنات مركّبة لهذه الطائرة.')}</div>
          : <div className="tablewrap"><table>
            <thead><tr>
              <th>{t(lang, 'config.component', 'المكوّن')}</th>
              <th>{t(lang, 'config.position', 'الموضع / ATA')}</th>
              <th>{t(lang, 'config.installDate', 'تاريخ التركيب')}</th>
              <th>{t(lang, 'config.lifeTitle', 'العمر TSN / CSN')}</th>
              <th>{t(lang, 'config.limits', 'الحدود')}</th>
              <th>{t(lang, 'config.btbTitle', 'التتبع BTB')}</th>
            </tr></thead>
            <tbody>{rowsFor(plane.tree).map((row) => <tr key={row.componentId} style={{fontWeight: row.level === 0 ? 600 : 400}}>
              <td>{'— '.repeat(row.level)}{row.level > 0 ? '↳ ' : ''}<strong>{row.name}</strong><small className="mono">PN {row.partNumber} / SN {row.serialNumber}</small><small>{row.category}{row.ata ? ' · ATA ' + row.ata : ''} · {row.condition}</small></td>
              <td className="mono">{row.position || '—'}</td>
              <td className="mono">{row.installDate || '—'}</td>
              <td>{row.life ? <><small>{num(row.life.hours)} FH · {num(row.life.cycles)} FC</small><small>{row.life.leftHours !== null ? num(row.life.leftHours) + ' FH' : '—'} / {row.life.leftCycles !== null ? num(row.life.leftCycles) + ' FC' : '—'}</small></> : <span className="badge unknown">{row.lifeError || '—'}</span>}</td>
              <td className="mono">{row.limitHours != null ? row.limitHours + ' FH' : '—'} / {row.limitCycles != null ? row.limitCycles + ' FC' : '—'}{row.expiryDate && <small className="mono">{row.expiryDate}</small>}</td>
              <td><span className={'badge ' + (row.btbStatus === 'confirmed' ? 'ok' : row.btbStatus === 'gap' ? 'soon' : 'unknown')}>{btbLabel(row.btbStatus)}</span></td>
            </tr>)}</tbody>
          </table></div>}
      </div>)}
      {shownUninstalled.length > 0 && <div className="config-aircraft">
        <div className="sectionhead"><h3>{t(lang, 'config.uninstalledTitle', 'مكوّنات غير مركّبة / مفكوكة')}</h3></div>
        <div className="tablewrap"><table>
          <thead><tr>
            <th>{t(lang, 'config.component', 'المكوّن')}</th>
            <th>{t(lang, 'config.lastAircraft', 'آخر طائرة')}</th>
            <th>{t(lang, 'config.removalDate', 'تاريخ الإزالة')}</th>
            <th>{t(lang, 'config.lifeTitle', 'العمر TSN / CSN')}</th>
            <th>{t(lang, 'config.btbTitle', 'التتبع BTB')}</th>
          </tr></thead>
          <tbody>{shownUninstalled.map((row) => <tr key={row.componentId}>
            <td><strong>{row.name}</strong><small className="mono">PN {row.partNumber} / SN {row.serialNumber}</small><small>{row.category} · {row.condition}</small></td>
            <td>{row.lastAircraft || '—'}</td>
            <td className="mono">{row.removalDate || '—'}</td>
            <td>{row.life ? <small>{num(row.life.hours)} FH · {num(row.life.cycles)} FC</small> : '—'}</td>
            <td><span className={'badge ' + (row.btbStatus === 'confirmed' ? 'ok' : row.btbStatus === 'gap' ? 'soon' : 'unknown')}>{btbLabel(row.btbStatus)}</span></td>
          </tr>)}</tbody>
        </table></div>
      </div>}
    </>}
  </section>;
}

function rowsFor(tree: ConfigNode[]): FlatRow[] {
  const flat = (nodes: ConfigNode[], parent: string, level: number): FlatRow[] => nodes.flatMap((node) => {
    const path = parent ? parent + ' > ' + node.name : node.name;
    return [{...node, level, path}, ...flat(node.children || [], path, level + 1)];
  });
  return flat(tree, '', 0);
}
