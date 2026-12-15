import { resolveAircraftReferences } from './aircraft-references';
import { normalizeAircraft, aircraftIdentityKey, requireAircraftReady } from './aircraft';
import { applyCustom } from './flexibility';
import { taskLimits } from './task-validation';
import { normalizeComponent } from './planning';
import { normalizeDirective } from './fleet-compliance';

/**
 * Validate-before-import pipeline.
 *
 * Every kind is validated with the same normalizer the screen uses, so an
 * imported row can never be looser than a row typed by hand. The report adds a
 * diff: which rows are new, which already exist, and — for aircraft — which
 * descriptive fields would change. Nothing is written here; the caller stores
 * the batch and commits it against a fingerprint.
 */

export const importKinds = ['aircraft', 'task', 'stock', 'component', 'directive'] as const;
export type ImportKind = (typeof importKinds)[number];

export type ImportChange = { field: string; from: unknown; to: unknown };

export type ImportRow = {
  row: number;
  id: string;
  code: string;
  op: 'create' | 'update' | 'skip';
  changes: ImportChange[];
  reason?: string;
  data: Record<string,unknown>;
};

export type ImportReport = {
  prepared: ImportRow[];
  errors: { row: number; error: string }[];
  total: number;
  valid: boolean;
  summary: { create: number; update: number; skip: number };
};

export type ImportExtra = { planning?: unknown[]; directives?: unknown[] };

/** Descriptive aircraft fields an import may refresh; identity, evidence and
 * counters are deliberately excluded — counters need a documented source. */
const aircraftEditable = [
  'manufacturer',
  'family',
  'model',
  'fleetNumber',
  'registrationCountry',
  'authority',
  'manufactureDate',
  'deliveryDate',
  'operatorEntryDate',
  'operator',
  'owner',
  'maintenanceBase',
  'fleetStatus',
  'notes',
];

function same(a: unknown, b: unknown) {
  return String(a ?? '').trim() === String(b ?? '').trim();
}

export function prepareImport(
  kind: string,
  rows: Record<string,unknown>[],
  existing: { kind: string; id: string; code?: string; data: Record<string,unknown> }[],
  stock: { code: string }[],
  catalogRows?: Record<string,unknown>[],
  extra: ImportExtra = {},
): ImportReport {
  if (!importKinds.includes(kind as ImportKind) || !Array.isArray(rows) || !rows.length || rows.length > 100) {
    throw Error('الاستيراد يدعم 1–100 صف للطائرات أو المكوّنات أو التوجيهات أو المهام أو دليل المواد');
  }
  const fields = existing.filter((r) => r.kind === 'field').map((r) => r.data);
  const planes = existing.filter((r) => r.kind === 'aircraft');
  const planning = (extra.planning || []) as Record<string,unknown>[];
  const directives = (extra.directives || []) as Record<string,unknown>[];
  const seen = new Set<string>();
  const prepared: ImportRow[] = [];
  const errors: { row: number; error: string }[] = [];

  const number = (value: unknown, label: string, integer = false) => {
    if (
      value === undefined ||
      value === null ||
      String(value).trim() === '' ||
      !Number.isFinite(Number(value)) ||
      Number(value) < 0 ||
      Number(value) > 1e10 ||
      (integer && !Number.isInteger(Number(value)))
    ) {
      throw Error('قيمة غير صالحة: ' + label);
    }
    return Number(value);
  };

  rows.forEach((raw, index) => {
    const line = index + 2;
    try {
      if (!raw || JSON.stringify(raw).length > 20000) throw Error('صف غير صالح');
      let data: Record<string,unknown>;
      let code = '';
      let targetId = '';
      let op: ImportRow['op'] = 'create';
      const changes: ImportChange[] = [];
      let reason: string | undefined;

      if (kind === 'aircraft') {
        if (raw.counterEvidenceVersionId) {
          throw Error('دليل العدادات يحتاج توثيقًا في شاشة الطائرة؛ لا يُستورد مع الملف');
        }
        const resolved = catalogRows ? resolveAircraftReferences(raw, null, catalogRows, false) : { data: raw, catalog: null };
        data = normalizeAircraft(
          { ...resolved.data, counterEvidenceVersionId: '', counterConfirmed: false, custom: raw.custom || {} },
          null,
          { catalog: resolved.catalog },
        );
        code = String(data.name);
        const match = planes.find(
          (p) =>
            String(p.data.name).trim().toUpperCase() === code.toUpperCase() ||
            (data.identityKey && aircraftIdentityKey(p.data) === data.identityKey),
        );
        if (match) {
          if (data.identityKey && aircraftIdentityKey(match.data) !== data.identityKey) {
            throw Error('رقم الطائرة مسجل لطائرة مختلفة الهوية (MSN/التسجيل)');
          }
          for (const field of aircraftEditable) {
            if (!(field in resolved.data) && !(field in raw)) continue;
            const next = (data as Record<string,unknown>)[field];
            const prev = match.data[field];
            if (!same(prev, next)) changes.push({ field, from: prev ?? '', to: next ?? '' });
          }
          if (changes.length) {
            op = 'update';
            targetId = match.id;
          } else {
            op = 'skip';
            reason = 'لا تغييرات وصفية على الطائرة';
          }
        } else if (data.identityKey && prepared.some((p) => p.data.identityKey === data.identityKey)) {
          throw Error('هوية الطائرة (MSN/التسجيل) مكررة داخل الملف');
        }
      } else if (kind === 'task') {
        const plane = planes.find((p) => String(p.data.name).toUpperCase() === String(raw.aircraft || '').trim().toUpperCase());
        if (!plane) throw Error('الطائرة غير موجودة في الأسطول');
        requireAircraftReady(plane.data);
        if (!String(raw.name || '').trim() || !String(raw.reference || '').trim()) throw Error('اسم المهمة والمرجع مطلوبان');
        code = plane.data.name + ':' + String(raw.reference).trim();
        if (existing.some((r) => r.kind === 'task' && r.data.aircraftId === plane.id && r.data.reference === String(raw.reference).trim())) {
          throw Error('مرجع المهمة موجود مسبقًا لهذه الطائرة');
        }
        const date = String(raw.date || '').trim();
        if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date)) {
          throw Error('التاريخ يجب أن يكون YYYY-MM-DD');
        }
        data = {
          name: String(raw.name).trim(),
          reference: String(raw.reference).trim(),
          aircraftId: plane.id,
          date,
          hours: raw.hours === '' || raw.hours === undefined ? '' : number(raw.hours, 'FH'),
          cycles: raw.cycles === '' || raw.cycles === undefined ? '' : number(raw.cycles, 'FC', true),
          status: 'open',
          reviewState: 'draft',
          custom: raw.custom || {},
        };
        if (!date && data.hours === '' && data.cycles === '') throw Error('يلزم تاريخ أو ساعات أو دورات للمهمة');
      } else if (kind === 'stock') {
        code = String(raw.code || '').trim();
        if (
          !/^[A-Za-z0-9_.\/-]{1,60}$/.test(code) ||
          !String(raw.name || '').trim() ||
          !String(raw.partNumber || '').trim() ||
          !String(raw.warehouse || '').trim()
        ) {
          throw Error('رمز المادة واسمها وPN والمستودع مطلوبة');
        }
        if (stock.some((s) => s.code === code)) throw Error('رمز المادة مسجل');
        data = {
          name: String(raw.name).trim(),
          partNumber: String(raw.partNumber).trim(),
          warehouse: String(raw.warehouse).trim(),
          unit: String(raw.unit || 'EA'),
          onHand: 0,
          reserved: 0,
        };
      } else if (kind === 'component') {
        if (raw.totalHours === undefined) raw = { ...raw, totalHours: 0 };
        if (raw.totalCycles === undefined) raw = { ...raw, totalCycles: 0 };
        data = normalizeComponent(raw);
        code = data.partNumber + '|' + data.serialNumber;
        if (planning.some((p) => p.code === code)) {
          op = 'skip';
          reason = 'المكوّن مسجل بهذه الهوية (PN/SN)';
        }
      } else {
        if (raw.applicableModels && typeof raw.applicableModels === 'string') {
          raw = { ...raw, applicableModels: String(raw.applicableModels).split(/[,;]/).map((m) => m.trim()).filter(Boolean) };
        }
        if (raw.directiveType === undefined) raw = { ...raw, directiveType: 'ad' };
        if (raw.state === undefined) raw = { ...raw, state: 'active' };
        data = normalizeDirective(raw, null);
        code = String(data.directiveNumber || '');
        if (!code) throw Error('رقم التوجيه مطلوب');
        data.code = code;
        if (directives.some((d) => d.code === code)) {
          op = 'skip';
          reason = 'رقم التوجيه مسجل مسبقًا (استخدم إصدارًا جديدًا لمتابعة دورة الحياة)';
        }
      }

      const key = kind + '|' + code.toUpperCase();
      if (op === 'create' && seen.has(key)) throw Error('صف مكرر في الملف');
      seen.add(key);
      if (kind === 'task') Object.assign(data, taskLimits(data));
      if (kind === 'aircraft' || kind === 'task') data = applyCustom(fields, kind, data, undefined, true, kind === 'aircraft').data;

      prepared.push({ row: line, id: targetId || crypto.randomUUID(), code, op, changes, reason, data });
    } catch (e: unknown) {
      errors.push({ row: line, error: (e as Error).message });
    }
  });

  const summary = { create: 0, update: 0, skip: 0 };
  for (const row of prepared) {
    if (row.op === 'update') summary.update++;
    else if (row.op === 'skip') summary.skip++;
    else summary.create++;
  }
  return { prepared, errors, total: rows.length, valid: errors.length === 0, summary };
}
