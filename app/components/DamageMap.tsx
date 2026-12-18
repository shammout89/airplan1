'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect, useRef, useState, type KeyboardEvent} from 'react';
import {apiFetch} from '../client-fetch';
import {Plus, X, MapPin, Crosshair} from 'lucide-react';
import {damageAssessmentLabels, damageTypes, damageViews} from '../../lib/field-protocol';
import {planningStateLabels} from '../../lib/planning';
import {EvidenceList} from './OperationalForm';
import {useApprovalAccess,usePendingApproval} from './ApprovalAccess';
import DamageFormFields, {damagePayloadFromDraft, draftFromFinding, newDamageDraft, utcInput} from './DamageFormFields';

const assessmentBadge = (status: string) => (status === 'exceeded' ? 'overdue' : status === 'within' ? 'ok' : 'unknown');
const number = (value: unknown, digits = 2) => (value === null || value === undefined || value === '' ? '—' : Number(value).toLocaleString('en-US', {maximumFractionDigits: digits}));

function Airframe({view}: {view: string}) {
  return <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" className="damage-airframe">
    <defs>
      <pattern id="damage-grid" width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M5 0 L0 0 0 5" fill="none" stroke="currentColor" strokeWidth="0.2" opacity="0.35"/>
      </pattern>
    </defs>
    <rect x="0" y="0" width="100" height="60" fill="url(#damage-grid)"/>
    {view === 'internal'
      ? <g fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.85">
          <rect x="6" y="14" width="88" height="32" rx="8"/>
          {[14, 22, 30, 38, 46, 54, 62, 70, 78, 86].map((x) => <line key={x} x1={x} y1="14" x2={x} y2="46"/>)}
          <line x1="6" y1="30" x2="94" y2="30" strokeDasharray="2 1"/>
        </g>
      : <g fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="0.7">
          <path d="M6 30c0-5 4-8 12-9l44-3c14-1 24 2 30 7 3 2 3 8 0 10-6 5-16 8-30 7l-44-3c-8-1-12-4-12-9z"/>
          <path d={view === 'top' ? 'M40 24l-24-14 6-2 26 12zM40 36l-24 14 6 2 26-12z' : 'M38 26l-20-10 5 12z'}/>
          <path d="M78 25l12-8 4 1-10 10z"/>
          <circle cx="88" cy="30" r="3.2" fill="none"/>
          <rect x="14" y="27" width="8" height="6" rx="2" fill="none"/>
        </g>}
  </svg>;
}

type DamageMapItem = {id:string;state?:string;etag?:string;data:{zoneCode?:string;zoneLabel?:string;aircraftId?:string;view?:string;damageType?:string;dimensions?:{length?:unknown;width?:unknown;depth?:unknown};srm?:{reference?:string;revision?:string;allowable?:unknown};assessment?:{status?:string;exceededBy?:unknown;governing?:unknown};sourceReportId?:string;discoveredAt?:string;description?:string;evidenceSnapshot?:unknown;x?:number;y?:number}};
export default function DamageMap({permissions, onChanged, prefill, onPrefillUsed}: {permissions: string[]; onChanged?: () => Promise<void>; prefill?: {id?:string;aircraftId?:string;payload?:Record<string,unknown>} | null; onPrefillUsed?: () => void}) {const {lang}=useLanguage();
  const can = (p: string) => permissions.includes(p);
  const canAct = useApprovalAccess(permissions);
  const pending = usePendingApproval();
  const [data, setData] = useState<{items: Record<string,unknown>[]; aircraft: Record<string,unknown>[]; evidence: Record<string,unknown>[]; total: number}>({items: [], aircraft: [], evidence: [], total: 0});
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState('left');
  const [form, setForm] = useState<Record<string,unknown> | null>(null);
  const [placing, setPlacing] = useState(false);
  const [keyboardCursor, setKeyboardCursor] = useState({x: 0.5, y: 0.5});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function load() {
    const response = await apiFetch('/api/control?kind=damage_finding');
    const json = await response.json() as {error?:string;items?:Record<string,unknown>[];aircraft?:Record<string,unknown>[];evidence?:Record<string,unknown>[];total?:number};
    if (!response.ok) throw Error(String(json.error));
    setData({items: json.items || [], aircraft: json.aircraft || [], evidence: json.evidence || [], total: json.total || 0});
  }
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    if (!prefill) return;
    const payload = (prefill.payload || {}) as Record<string,unknown>;
    setView((payload.view as string) || 'left');
    setForm({...newDamageDraft(prefill.aircraftId as string), ...payload, dimensions: {...newDamageDraft().dimensions, ...((payload.dimensions as Record<string,unknown>) || {})}, srm: {...newDamageDraft().srm, ...((payload.srm as Record<string,unknown>) || {})}, discoveredAt: utcInput(payload.discoveredAt as string), sourceReportId: prefill.id});
    setPlacing(false);
    onPrefillUsed?.();
  }, [prefill?.id]);
  async function request(body: Record<string,unknown>) {const lang=currentLang();
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await apiFetch('/api/control', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
      const json = await response.json() as Record<string,unknown>;
      if (!response.ok) throw Error(String(json.error));
      await load(); await onChanged?.();
      setMessage(t(lang,"p38e8fdde","تم حفظ بلاغ الضرر وتسجيله."));
      return json;
    } catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); return null; } finally { setBusy(false); }
  }
  const openerRef = useRef<HTMLElement | null>(null);
  function closeForm() { setForm(null); setPlacing(false); requestAnimationFrame(() => openerRef.current?.focus()); }
  function openNew() { openerRef.current = document.activeElement as HTMLElement | null; setError(''); setMessage(''); setKeyboardCursor({x: 0.5, y: 0.5}); setPlacing(true); setForm(null); }
  function placeAt(x: number, y: number) {
    setForm((previous: Record<string,unknown> | null) => ({...(previous || newDamageDraft(String((data.aircraft||[]).find((a:any)=>a?.data?.profileStatus==='verified')?.id || ''))), view, x, y}));
    setPlacing(false);
  }
  function place(event: {preventDefault:()=>void;currentTarget:{getBoundingClientRect:()=>{left:number;top:number;width:number;height:number}};clientX:number;clientY:number}) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, Math.round(((event.clientX - rect.left) / rect.width) * 10000) / 10000));
    const y = Math.min(1, Math.max(0, Math.round(((event.clientY - rect.top) / rect.height) * 10000) / 10000));
    placeAt(x, y);
  }
  // Keyboard placement: arrows move a cursor over the map (Shift = coarse) and
  // Enter/Space places the marker there, so the map is not pointer-only.
  function placeByKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (!placing) return;
    const step = event.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]};
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      setKeyboardCursor((previous: {x: number; y: number}) => ({
        x: Math.min(1, Math.max(0, Math.round((previous.x + move[0]) * 10000) / 10000)),
        y: Math.min(1, Math.max(0, Math.round((previous.y + move[1]) * 10000) / 10000)),
      }));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      placeAt(keyboardCursor.x, keyboardCursor.y);
    }
  }
  async function save(event: {preventDefault:()=>void}) {
    event.preventDefault();
    try {
      if (!form) return;
      const payload = damagePayloadFromDraft(form as never);
      const f = form as Record<string,unknown>;
      const json = await request({action: 'save', kind: 'damage_finding', id: f.id, etag: f.etag, data: {...f, ...payload, evidenceVersionIds: f.evidenceVersionIds || []}});
      if (json) { setForm(null); setSelected(String(json.id)); }
    } catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); }
  }
  const items: DamageMapItem[] = (data.items || []) as DamageMapItem[];
  const active = items.find((row) => row.id === selected) || null;
  const markers = items.filter((row) => row.data.view === view);
  const aircraftName = (id: string) => { const a = data.aircraft.find((x: Record<string,unknown>) => x.id === id) as Record<string,unknown> | undefined; const d = (a?.data as Record<string,unknown> | undefined); return String(d?.name ?? '—'); };
  return <section className="panel modulepanel damagepanel">
    <div className="sectionhead">
      <div><h2>{t(lang,"p4548422b","خريطة الأضرار والتقييم مقابل SRM")}</h2><p>{t(lang,"p9de97494","سجّل الضرر على مخطط الطائرة، وقارن أبعاده بالحد المسموح في مرجع SRM المعتمد قبل الاعتماد الهندسي.")}</p></div>
      <div className="programactions">
        <select aria-label={t(lang,"p8fcf1d5c","منظور الخريطة")} value={view} onChange={(e) => setView(e.target.value)}>{Object.entries(damageViews).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        {can('manage_technical') && <button type="button" className="primary" disabled={busy || !data.aircraft.length} onClick={openNew}><Plus size={16}/> {t(lang,"pd1e4543c","بلاغ ضرر")}</button>}
      </div>
    </div>
    {message && <div className="notice" role="status">{message}</div>}
    {error && !form && <div className="error" role="alert">{error}</div>}
    {!data.aircraft.length && <div className="empty">{t(lang,"p378a2f82","أضف طائرة متحققًا منها أولًا؛ لا يمكن تقييم ضرر بلا بطاقة طائرة.")}</div>}
    <div className={placing ? 'damage-canvas placing' : 'damage-canvas'} onClick={placing ? place : undefined} onKeyDown={placeByKeyboard} tabIndex={placing ? 0 : undefined} role={placing ? 'button' : 'img'} aria-label={placing ? t(lang,"pe57a90db","تحديد موضع الضرر: انقر على المخطط، أو حرّك المؤشر بأسهم لوحة المفاتيح ثم Enter") : t(lang,"p1228037a","مخطط الطائرة مع مواضع الأضرار")}>
      <Airframe view={view}/>
      {markers.map((row) => <button key={row.id} type="button" className={'damage-marker ' + (selected === row.id ? 'active' : '') + ' ' + assessmentBadge(String(row.data.assessment?.status ?? ''))} style={{left: (row.data as Record<string,unknown>).x as number * 100 + '%', top: (row.data as Record<string,unknown>).y as number * 100 + '%'}} title={String((row.data as Record<string,unknown>).zoneCode) + ' — ' + (damageTypes[String((row.data as Record<string,unknown>).damageType)] || String((row.data as Record<string,unknown>).damageType))} aria-label={t(lang,"pfee3836e","ضرر ") + String((row.data as Record<string,unknown>).zoneCode)} onClick={(e) => { e.stopPropagation(); setSelected(row.id); }}><MapPin size={16}/></button>)}
      {placing && <div className="damage-hint"><Crosshair size={16}/> {t(lang,"pcdece33e","انقر على المخطط لتحديد موضع الضرر")}</div>}
    </div>
    {items.length > 0 && <div className="tablewrap"><table><thead><tr><th>{t(lang,"p499c67ba","المنطقة / الطائرة")}</th><th>{t(lang,"p15c2a78e","النوع والأبعاد")}</th><th>{t(lang,"p3ecd8aef","SRM والتقييم")}</th><th>{t(lang,"pd6370401","الحالة")}</th></tr></thead><tbody>
      {items.map((row) => <tr key={row.id}>
        <td><strong className="mono">{String(row.data.zoneCode ?? '')}</strong><small>{aircraftName(String(row.data.aircraftId ?? ''))}</small><small>{damageViews[String(row.data.view ?? '')] || String(row.data.view ?? '')}</small></td>
        <td>{damageTypes[String(row.data.damageType ?? '')] || String(row.data.damageType ?? '')}<small>{number(row.data.dimensions?.length)} × {number(row.data.dimensions?.width)}{row.data.dimensions?.depth ? ' × ' + number(row.data.dimensions.depth) : ''} mm</small></td>
        <td><small dir="ltr">{String(row.data.srm?.reference ?? '')} {row.data.srm?.revision ? '/ ' + String(row.data.srm.revision) : ''}</small><span className={'badge ' + assessmentBadge(String(row.data.assessment?.status ?? ''))}>{damageAssessmentLabels[String(row.data.assessment?.status ?? '')] || row.data.assessment?.status}</span>{row.data.assessment?.exceededBy ? <small>{t(lang,"p222fd0d3","تجاوز {a} mm",{a:number(row.data.assessment.exceededBy)})}</small> : null}</td>
        <td><span className={'badge ' + (row.state === 'approved' ? 'ok' : row.state === 'draft' ? 'unknown' : 'soon')}>{t(lang,planningStateLabels[String(row.state ?? '')]) || row.state}</span>{row.data.sourceReportId && <small className="mono">{t(lang,"p16e7b939","من تقرير ميداني")}</small>}</td>
      </tr>)}
    </tbody></table></div>}
    {active && <section className="panel planningdetail">
      <div className="sectionhead"><div><h2>{String(active.data.zoneCode ?? '')} — {damageTypes[String(active.data.damageType ?? '')]}</h2><p>{aircraftName(String(active.data.aircraftId ?? ''))} · {damageViews[String(active.data.view ?? '')]} · {active.data.zoneLabel || t(lang,"p66fb8a11","بلا وصف منطقة")}</p></div><span className={'badge ' + assessmentBadge(String(active.data.assessment?.status ?? ''))}>{damageAssessmentLabels[String(active.data.assessment?.status ?? '')]}</span></div>
      <div className="programmeta">
        <div><small>{t(lang,"p4045650d","الأبعاد (mm)")}</small><strong>{number(active.data.dimensions?.length)} × {number(active.data.dimensions?.width)}{active.data.dimensions?.depth ? ' × ' + number(active.data.dimensions.depth) : ''}</strong><small>{t(lang,"p8b609f32","البُعد الحاكم {a} mm",{a:number(active.data.assessment?.governing)})}</small></div>
        <div><small>{t(lang,"pcb411f72","مرجع SRM")}</small><strong dir="ltr">{active.data.srm?.reference}</strong><small>{t(lang,"pcb121f19","إصدار {a} · حد {b}",{a:active.data.srm?.revision || '—',b:active.data.srm?.allowable === null ? t(lang,"p217215b7","غير مسجل") : number(active.data.srm?.allowable) + ' mm'})}</small></div>
        <div><small>{t(lang,"p78dc9166","الاكتشاف")}</small><strong>{active.data.discoveredAt?.slice(0, 16).replace('T', ' ')} UTC</strong><small>{active.data.description}</small></div>
        <div><small>{t(lang,"p1e5bdf64","التقييم")}</small><strong>{damageAssessmentLabels[String(active.data.assessment?.status ?? '')]}</strong><small>{active.data.assessment?.status === 'undetermined' ? t(lang,"p57234625","سجّل حد SRM أو أحل البلاغ للهندسة") : active.data.assessment?.exceededBy ? t(lang,"p40a57e63","يتجاوز الحد بـ ") + number(active.data.assessment.exceededBy) + ' mm' : t(lang,"p32151988","ضمن الحد المسموح")}</small></div>
      </div>
      <div className="programactions">
        {active.state === 'draft' && can('manage_technical') && <button type="button" className="secondary" disabled={busy} onClick={() => setForm(draftFromFinding(active))}>{t(lang,"p6cb5794a","تعديل المسودة")}</button>}
        {[['submit', 'draft', t(lang,"pedf29691","إرسال للمراجعة")], ['review', 'submitted', t(lang,"p3b31078d","تأكيد المراجعة")], ['approve', 'reviewed', t(lang,"p63c79e83","اعتماد هندسي")]].filter(([permission, state]) => canAct(permission, active.id) && (active.state === state || (permission === 'approve' && pending(active.id, 'approve')))).map(([permission, , label]) => <button key={permission} type="button" className="primary" disabled={busy} onClick={() => request({action: permission, id: active.id, etag: active.etag})}>{label}</button>)}
        {can('manage_technical') && ['submitted', 'reviewed'].includes(String(active.state ?? '')) && <button type="button" className="secondary" disabled={busy} onClick={() => request({action: 'return', id: active.id, etag: active.etag})}>{t(lang,"p3d050c54","إعادة للمسودة")}</button>}
      </div>
      <EvidenceList rows={(active.data.evidenceSnapshot as Record<string,unknown>[]) || []}/>
    </section>}
    {form && <div className="overlay"><section className="modal programmodal" role="dialog" aria-modal="true" aria-label={t(lang,"pd1e4543c","بلاغ ضرر")}>
      <div className="sectionhead"><h2>{form.id ? t(lang,"pc698560b","تعديل بلاغ الضرر") : t(lang,"p772c54e2","بلاغ ضرر جديد")}</h2><button type="button" className="iconbutton" disabled={busy} onClick={closeForm} aria-label={t(lang,"p5bf826c5","إغلاق")}><X/></button></div>
      <form onSubmit={save}><fieldset className="formfieldset" disabled={busy}>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="formgrid">
          <label>{t(lang,"pbd1c8c01","الطائرة")}<select required value={String(form?.aircraftId ?? '')} disabled={!!form?.id} onChange={(e) => setForm({... (form ?? {}), aircraftId: e.target.value})}><option value="">{t(lang,"pbfb9bd45","اختر…")}</option>{(data.aircraft||[]).filter((a:any)=>a?.data?.profileStatus==='verified').map((a: Record<string,unknown>) => <option key={String(a.id)} value={String(a.id)}>{String((a.data as Record<string,unknown>)?.name ?? '')}</option>)}</select></label>
          <DamageFormFields value={form} onChange={setForm}/>
          <label>{t(lang,"p799514be","مستندات البلاغ المنشورة — مطلوبة للاعتماد")}<select multiple value={(form?.evidenceVersionIds as string[]) || []} onChange={(e) => setForm({...form, evidenceVersionIds: Array.from(e.target.selectedOptions).map((o) => o.value)})}>{(data.evidence || []).map((v: Record<string,unknown>) => <option key={String(v.id)} value={String(v.id)}>{String(v.file_name)} / {String(v.revision)}</option>)}</select></label>
          <label className="cert-notes">{t(lang,"p48065634","ملاحظات")}<textarea rows={2} maxLength={2000} value={String(form?.notes || '')} onChange={(e) => setForm({...form, notes: e.target.value})}/></label>
        </div>
        {!!form?.sourceReportId && <p className="hint">{t(lang,"p327d7990","مرتبط بتقرير ميداني موقّع:")} <span className="mono">{String(form.sourceReportId)}</span></p>}
      </fieldset>
      <div className="modalfoot"><button type="submit" className="primary" disabled={busy || !can('manage_technical')}>{busy ? t(lang,"p97f917e1","جارٍ الحفظ…") : t(lang,"p76bbdf87","حفظ المسودة")}</button><button type="button" className="secondary" disabled={busy} onClick={closeForm}>{t(lang,"pe776b020","إلغاء")}</button></div>
      </form>
    </section></div>}
  </section>;
}
