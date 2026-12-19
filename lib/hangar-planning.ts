// P1-5 — hangar / check planning: downtime bookings per aircraft.
export type HangarBooking = {
  aircraftId: string;
  title: string;
  checkType: string;
  start: string;
  end: string;
  notes: string;
};

const iso = (v: unknown) => {
  if (typeof v !== 'string' || !Number.isFinite(Date.parse(v))) return '';
  return new Date(v).toISOString();
};

export function normalizeHangarBooking(raw: unknown, old?: unknown): { data: HangarBooking; checks: string[] } {
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string, unknown> : {};
  const o = (old && typeof old === 'object' && !Array.isArray(old)) ? old as Record<string, unknown> : {};
  const od = (o.data && typeof o.data === 'object' && !Array.isArray(o.data)) ? o.data as Record<string, unknown> : {};
  const aircraftId = String(r.aircraftId ?? od.aircraftId ?? '').trim();
  if (!aircraftId) throw new Error('الطائرة مطلوبة');
  const title = String(r.title ?? od.title ?? '').trim();
  if (!title || title.length > 200) throw new Error('عنوان الحجز مطلوب (≤200)');
  const checkType = String(r.checkType ?? od.checkType ?? 'check').trim() || 'check';
  if (checkType.length > 60) throw new Error('نوع الفحص غير صالح');
  const start = iso(r.start ?? od.start);
  const end = iso(r.end ?? od.end);
  if (!start || !end) throw new Error('تاريخ البداية والنهاية مطلوبان (ISO)');
  if (Date.parse(end) <= Date.parse(start)) throw new Error('نهاية الحجز يجب أن تكون بعد البداية');
  const notes = String(r.notes ?? od.notes ?? '').trim();
  if (notes.length > 2000) throw new Error('الملاحظات طويلة');
  return { data: { aircraftId, title, checkType, start, end, notes }, checks: [] };
}

export function hangarOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return Date.parse(aStart) < Date.parse(bEnd) && Date.parse(bStart) < Date.parse(aEnd);
}

export function hangarTatHours(start: string, end: string): number {
  return Math.round(((Date.parse(end) - Date.parse(start)) / 3600000) * 100) / 100;
}

export function findHangarConflict(bookings: { id: string; data: HangarBooking }[], candidate: HangarBooking, excludeId?: string): { id: string } | null {
  for (const b of bookings) {
    if (excludeId && b.id === excludeId) continue;
    if (b.data.aircraftId !== candidate.aircraftId) continue;
    if (hangarOverlap(candidate.start, candidate.end, b.data.start, b.data.end)) return { id: b.id };
  }
  return null;
}
