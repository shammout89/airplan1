'use client';
import {damageTypes, damageViews} from '../../lib/field-protocol';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';

export const utcInput = (iso: string | undefined) => (iso ? String(iso).slice(0, 16) : '');
export const fromUtcInput = (value: string) => (value ? (value.length === 16 ? value + ':00.000Z' : value) : '');

export function newDamageDraft(aircraftId = '') {
  return {
    aircraftId,
    zoneCode: '',
    zoneLabel: '',
    view: 'left',
    x: 0.5,
    y: 0.5,
    damageType: 'dent',
    dimensions: {length: '', width: '', depth: ''},
    srm: {reference: '', revision: '', allowable: ''},
    description: '',
    discoveredAt: utcInput(new Date().toISOString()),
    evidenceVersionIds: [],
    notes: '',
  };
}

export function draftFromFinding(row: Record<string,unknown>) {
  const d = row.data as Record<string,unknown>;
  return {
    ...structuredClone(d),
    id: String(row.id ?? ''),
    etag: String(row.etag ?? ''),
    dimensions: {length: String((d.dimensions as Record<string,unknown>)?.length ?? ''), width: String((d.dimensions as Record<string,unknown>)?.width ?? ''), depth: (d.dimensions as Record<string,unknown>)?.depth ? String((d.dimensions as Record<string,unknown>).depth) : ''},
    srm: {reference: String((d.srm as Record<string,unknown>)?.reference ?? ''), revision: String((d.srm as Record<string,unknown>)?.revision ?? ''), allowable: (d.srm as Record<string,unknown>)?.allowable === null || (d.srm as Record<string,unknown>)?.allowable === undefined ? '' : String((d.srm as Record<string,unknown>).allowable)},
    discoveredAt: utcInput(d.discoveredAt as string | undefined),
  };
}

// Draft → wire payload. Throws a readable error instead of sending an invalid date.
export function damagePayloadFromDraft(draft: {zoneCode?:string;zoneLabel?:string;view?:string;x?:unknown;y?:unknown;damageType?:string;dimensions?:{length?:unknown;width?:unknown;depth?:unknown};srm?:{reference?:string;revision?:string;allowable?:unknown};description?:string;discoveredAt?:string}) {const lang=currentLang();
  if (!draft.discoveredAt || !Number.isFinite(Date.parse(fromUtcInput(draft.discoveredAt)))) throw Error(t(lang,"p6c7aff56","تحقق من وقت اكتشاف الضرر (UTC)"));
  return {
    zoneCode: String(draft.zoneCode || '').toUpperCase(),
    zoneLabel: draft.zoneLabel || '',
    view: draft.view,
    x: Number(draft.x),
    y: Number(draft.y),
    damageType: draft.damageType,
    dimensions: {length: Number(draft.dimensions?.length), width: Number(draft.dimensions?.width), depth: draft.dimensions?.depth === '' ? '' : Number(draft.dimensions?.depth)},
    srm: {reference: draft.srm?.reference || '', revision: draft.srm?.revision || '', allowable: draft.srm?.allowable === '' ? '' : Number(draft.srm?.allowable)},
    description: draft.description || '',
    discoveredAt: fromUtcInput(draft.discoveredAt),
  };
}

type DamageDraft = {zoneCode?:string;zoneLabel?:string;view?:string;x?:unknown;y?:unknown;damageType?:string;dimensions?:{length?:unknown;width?:unknown;depth?:unknown};srm?:{reference?:string;revision?:string;allowable?:unknown};description?:string;discoveredAt?:string;[k:string]:unknown};
export default function DamageFormFields({value, onChange}: {value: DamageDraft; onChange: (next: DamageDraft) => void}) {const {lang}=useLanguage();
  const set = (patch: Partial<DamageDraft>) => onChange({...value, ...patch});
  const setDim = (key: string, next: string) => onChange({...value, dimensions: {...(value.dimensions ?? {}), [key]: next}});
  const setSrm = (key: string, next: string) => onChange({...value, srm: {...(value.srm ?? {}), [key]: next}});
  return <>
    <label>{t(lang,'dfm.zoneCode','رمز المنطقة / ATA')}<input required maxLength={40} dir="ltr" value={String(value.zoneCode || '')} onChange={(e) => set({zoneCode: e.target.value.toUpperCase()})} placeholder="53-10"/></label>
    <label>{t(lang,'dfm.zoneLabel','وصف المنطقة')}<input maxLength={120} value={String(value.zoneLabel || '')} onChange={(e) => set({zoneLabel: e.target.value})} placeholder={t(lang,'dfm.zoneLabelPh','قاع جسم الطائرة')}/></label>
    <label>{t(lang,'dfm.view','منظور الخريطة')}<select value={String(value.view ?? '')} onChange={(e) => set({view: e.target.value})}>{Object.entries(damageViews).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    <label>{t(lang,'dfm.damageType','نوع الضرر')}<select value={String(value.damageType ?? '')} onChange={(e) => set({damageType: e.target.value})}>{Object.entries(damageTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    <label>{t(lang,'dfm.posX','موضع الأفق على المخطط X')}<input type="number" min={0} max={1} step="0.001" value={String(value.x ?? '')} onChange={(e) => set({x: e.target.value})}/><small className="hint">{t(lang,'dfm.posXHint','0 = أقصى اليسار، 1 = أقصى اليمين.')}</small></label>
    <label>{t(lang,'dfm.posY','موضع الرأسي على المخطط Y')}<input type="number" min={0} max={1} step="0.001" value={String(value.y ?? '')} onChange={(e) => set({y: e.target.value})}/><small className="hint">{t(lang,'dfm.posYHint','0 = أعلى المخطط، 1 = أسفله.')}</small></label>
    <label>{t(lang,'dfm.length','طول الضرر (mm)')}<input type="number" required min="0.001" step="any" value={String(value.dimensions?.length ?? '')} onChange={(e) => setDim('length', e.target.value)}/></label>
    <label>{t(lang,'dfm.width','عرض الضرر (mm)')}<input type="number" required min="0.001" step="any" value={String(value.dimensions?.width ?? '')} onChange={(e) => setDim('width', e.target.value)}/></label>
    <label>{t(lang,'dfm.depth','عمق الضرر (mm)')}<input type="number" min={0} step="any" value={String(value.dimensions?.depth ?? '')} onChange={(e) => setDim('depth', e.target.value)}/><small className="hint">{t(lang,'dfm.depthHint','اتركه فارغًا إن لم يُقس.')}</small></label>
    <label>{t(lang,'dfm.srmRef','مرجع SRM')}<input required maxLength={120} dir="ltr" value={String(value.srm?.reference || '')} onChange={(e) => setSrm('reference', e.target.value)} placeholder="SRM 53-10-01"/></label>
    <label>{t(lang,'dfm.srmRev','إصدار SRM')}<input maxLength={40} dir="ltr" value={String(value.srm?.revision || '')} onChange={(e) => setSrm('revision', e.target.value)} placeholder="R12"/></label>
    <label>{t(lang,'dfm.srmAllow','حد SRM المسموح (mm)')}<input type="number" min="0.001" step="any" value={String(value.srm?.allowable ?? '')} onChange={(e) => setSrm('allowable', e.target.value)}/><small className="hint">{t(lang,'dfm.srmAllowHint','بدونه يبقى التقييم «غير محدد» ولا يُعد مقبولًا تلقائيًا.')}</small></label>
    <label>{t(lang,'dfm.discoveredAt','وقت الاكتشاف (UTC)')}<input type="datetime-local" required value={String(value.discoveredAt || '')} onChange={(e) => set({discoveredAt: e.target.value})}/><small className="hint">{t(lang,'dfm.utcHint','يُسجَّل بتوقيت UTC.')}</small></label>
    <label className="cert-notes">{t(lang,'dfm.description','وصف الضرر')}<textarea required rows={3} maxLength={2000} value={String(value.description || '')} onChange={(e) => set({description: e.target.value})} placeholder={t(lang,'dfm.descPh','الموقع، الظروف، الإجراء الفوري…')}/></label>
  </>;
}
