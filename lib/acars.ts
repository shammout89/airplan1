import { generateSectorReference } from './airports';

/** D1-style binding narrowed to the statements this module runs. */
interface AcarsStatement {
  bind(...values: unknown[]): AcarsStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
}
export type AcarsDatabase = { prepare(sql: string): AcarsStatement };
export type AcarsActor = { scope: string; userId: string; email: string; permissions: string[] };
type AcarsPayload = Record<string, unknown>;
type AircraftRow = { id: string; data: string };
type IdRow = { id: string };
type StreamRow = { id: string; code: string; state: string; data: string; created: string };

export interface OOOITimestamps {
  out?: string; // Block Out / Pushback (UTC ISO)
  off?: string; // Takeoff / Airborne (UTC ISO)
  on?: string;  // Landing / Touchdown (UTC ISO)
  in?: string;   // Block In / Chocks On (UTC ISO)
}

export interface ParsedAcarsMessage {
  raw: string;
  format: 'arinc620' | 'json';
  messageId?: string;
  registration: string;
  flightNumber: string;
  from: string;
  to: string;
  oooi: OOOITimestamps;
  durationMinutes?: number;
  blockMinutes?: number;
  cycles: number;
  fuelOnBoardKg?: number;
  sourceTimestamp?: string;
  type: 'OOOI_FULL' | 'OOOI_PARTIAL' | 'TAKEOFF_REPORT' | 'LANDING_REPORT' | 'POSITION_REPORT';
}

export interface AcarsProcessResult {
  ok: boolean;
  messageId: string;
  status: 'posted' | 'stage_saved' | 'ignored_partial' | 'duplicate' | 'rejected';
  flightId?: string;
  parsed: ParsedAcarsMessage;
  details: string;
  error?: string;
}

/**
 * Parses raw ARINC 620 / ACARS text telegrams commonly sent by SITA and ARINC networks.
 * Example format:
 *   QU AMMCZXS
 *   .AMM1XBA 251200
 *   AGM
 *   AN JY-ABC
 *   -  /FLT RJ101/DEP AMM/ARR DXB
 *   -  /OUT 1205/OFF 1220/ON 1445/IN 1500
 *   -  /FOB 12400
 */
export function parseRawArincAcars(rawText: string, referenceDateIso = new Date().toISOString()): ParsedAcarsMessage {
  const text = rawText.trim();
  if (!text) throw new Error('برقية ACARS فارغة');

  // Extract Registration (AN JY-ABC or REG JY-ABC)
  const anMatch = text.match(/(?:AN|REG)\s+([A-Z0-9-]+)/i);
  if (!anMatch) throw new Error('تعذر العثور على رقم تسجيل الطائرة (AN) في برقية ACARS');
  const registration = anMatch[1].toUpperCase().trim();

  // Extract Flight number (/FLT RJ101 or FLT RJ101)
  const fltMatch = text.match(/(?:\/FLT\s*|\bFLT\s+)([A-Z0-9]+)/i);
  if (!fltMatch) throw new Error('تعذر العثور على رقم الرحلة (/FLT) في برقية ACARS');
  const flightNumber = fltMatch[1].toUpperCase().trim();

  // Extract Origin and Destination (/DEP AMM/ARR DXB or /ORG AMM/DES DXB or /FROM AMM/TO DXB)
  const depMatch = text.match(/(?:\/DEP|\/ORG|\/FROM)\s*([A-Z0-9]{3,4})/i);
  const arrMatch = text.match(/(?:\/ARR|\/DES|\/TO)\s*([A-Z0-9]{3,4})/i);
  if (!depMatch || !arrMatch) throw new Error('تعذر العثور على مطار الإقلاع والوصول (/DEP /ARR) في برقية ACARS');
  const from = depMatch[1].toUpperCase().trim();
  const to = arrMatch[1].toUpperCase().trim();

  // Extract base date from reference date (YYYY-MM-DD)
  const baseDate = referenceDateIso.slice(0, 10);

  // Helper to convert HHMM to full UTC ISO string
  const toUtcIso = (hhmm: string): string => {
    const clean = hhmm.replace(/[^0-9]/g, '').padStart(4, '0');
    const hh = clean.slice(0, 2);
    const mm = clean.slice(2, 4);
    return `${baseDate}T${hh}:${mm}:00.000Z`;
  };

  const oooi: OOOITimestamps = {};

  // Parse OOOI fields: /OUT 1205 /OFF 1220 /ON 1445 /IN 1500
  const outMatch = text.match(/\/OUT\s*([0-9]{4})/i);
  if (outMatch) oooi.out = toUtcIso(outMatch[1]);

  const offMatch = text.match(/\/OFF\s*([0-9]{4})/i);
  if (offMatch) oooi.off = toUtcIso(offMatch[1]);

  const onMatch = text.match(/\/ON\s*([0-9]{4})/i);
  if (onMatch) oooi.on = toUtcIso(onMatch[1]);

  const inMatch = text.match(/\/IN\s*([0-9]{4})/i);
  if (inMatch) oooi.in = toUtcIso(inMatch[1]);

  // Handle single event telegrams: /POS OFF/TIME 1220
  const posMatch = text.match(/\/POS\s*(OUT|OFF|ON|IN)/i);
  const timeMatch = text.match(/\/TIME\s*([0-9]{4})/i);
  if (posMatch && timeMatch) {
    const kind = posMatch[1].toLowerCase() as keyof OOOITimestamps;
    oooi[kind] = toUtcIso(timeMatch[1]);
  }

  // Extract Fuel on board if present
  let fuelOnBoardKg: number | undefined;
  const fobMatch = text.match(/\/FOB\s*([0-9]+)/i);
  if (fobMatch) fuelOnBoardKg = parseInt(fobMatch[1], 10);

  // Duration calculation
  let durationMinutes: number | undefined;
  if (oooi.off && oooi.on) {
    let diffMs = Date.parse(oooi.on) - Date.parse(oooi.off);
    if (diffMs < 0) {
      // Crossed midnight UTC: add 24 hours
      diffMs += 24 * 3600 * 1000;
    }
    durationMinutes = Math.round(diffMs / 60000);
  }

  let blockMinutes: number | undefined;
  if (oooi.out && oooi.in) {
    let diffMs = Date.parse(oooi.in) - Date.parse(oooi.out);
    if (diffMs < 0) diffMs += 24 * 3600 * 1000;
    blockMinutes = Math.round(diffMs / 60000);
  }

  let type: ParsedAcarsMessage['type'] = 'OOOI_PARTIAL';
  if (oooi.off && oooi.on) {
    type = (oooi.out && oooi.in) ? 'OOOI_FULL' : 'LANDING_REPORT';
  } else if (oooi.off) {
    type = 'TAKEOFF_REPORT';
  }

  return {
    raw: text,
    format: 'arinc620',
    registration,
    flightNumber,
    from,
    to,
    oooi,
    durationMinutes,
    blockMinutes,
    cycles: 1,
    fuelOnBoardKg,
    type,
  };
}

/**
 * Parses modern JSON ACARS / live telemetry payloads from FlightAware, ADS-B, or airline ops webhooks.
 */
export function parseJsonAcars(payload: unknown): ParsedAcarsMessage {
  if (!payload || typeof payload !== 'object') throw new Error('محتوى JSON غير صالح لرسالة ACARS');
  const p = payload as AcarsPayload;

  const reg = String(p.registration || p.aircraftId || p.tailNumber || p.tail || '').trim().toUpperCase();
  if (!reg) throw new Error('حقل رقم تسجيل الطائرة (registration / tailNumber) مطلوب في رسالة ACARS');

  const flightNumber = String(p.flightNumber || p.flight || p.callsign || '').trim().toUpperCase();
  if (!flightNumber) throw new Error('حقل رقم الرحلة (flightNumber) مطلوب');

  const from = String(p.from || p.origin || p.dep || '').trim().toUpperCase();
  const to = String(p.to || p.destination || p.arr || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(from) || !/^[A-Z0-9]{3,4}$/.test(to)) {
    throw new Error('رموز المطارات (from / to) يجب أن تتكون من 3 أو 4 رموز');
  }

  const normalizeUtc = (val: unknown): string | undefined => {
    if (!val) return undefined;
    if (typeof val === 'string') {
      const parsed = Date.parse(val);
      if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      // unix epoch seconds or milliseconds
      const ms = val < 1e11 ? val * 1000 : val;
      return new Date(ms).toISOString();
    }
    return undefined;
  };

  const oooi: OOOITimestamps = {
    out: normalizeUtc(p.outTime || p.out || p.blockOut),
    off: normalizeUtc(p.offTime || p.off || p.takeoff || p.departure),
    on: normalizeUtc(p.onTime || p.on || p.landing || p.touchdown),
    in: normalizeUtc(p.inTime || p.in || p.blockIn),
  };

  let durationMinutes = Number(p.durationMinutes || p.flightMinutes || 0);
  if (!durationMinutes && oooi.off && oooi.on) {
    const diff = Math.round((Date.parse(oooi.on) - Date.parse(oooi.off)) / 60000);
    if (diff > 0) durationMinutes = diff;
  }

  let blockMinutes = Number(p.blockMinutes || 0);
  if (!blockMinutes && oooi.out && oooi.in) {
    const diff = Math.round((Date.parse(oooi.in) - Date.parse(oooi.out)) / 60000);
    if (diff > 0) blockMinutes = diff;
  }

  const cycles = Number(p.cycles) || 1;
  const messageId = p.messageId ? String(p.messageId) : undefined;
  const fuelOnBoardKg = typeof p.fuelOnBoardKg === 'number' ? p.fuelOnBoardKg : undefined;

  let type: ParsedAcarsMessage['type'] = 'OOOI_PARTIAL';
  if (oooi.off && oooi.on) {
    type = (oooi.out && oooi.in) ? 'OOOI_FULL' : 'LANDING_REPORT';
  } else if (oooi.off) {
    type = 'TAKEOFF_REPORT';
  }

  return {
    raw: JSON.stringify(payload),
    format: 'json',
    messageId,
    registration: reg,
    flightNumber,
    from,
    to,
    oooi,
    durationMinutes: durationMinutes || undefined,
    blockMinutes: blockMinutes || undefined,
    cycles,
    fuelOnBoardKg,
    type,
  };
}

/**
 * Universal parser detecting whether input is raw ARINC text or structured JSON.
 */
export function parseAcarsMessage(input: string | Record<string, unknown>, referenceDate?: string): ParsedAcarsMessage {
  if (typeof input === 'object' && input !== null) {
    return parseJsonAcars(input);
  }
  const str = String(input).trim();
  if (str.startsWith('{') && str.endsWith('}')) {
    try {
      const parsed = JSON.parse(str);
      return parseJsonAcars(parsed);
    } catch {
      // Fall through to text parser if JSON parse fails
    }
  }
  return parseRawArincAcars(str, referenceDate);
}

/**
 * Executes 100% automated processing and ledger posting for ACARS messages.
 */
export async function ingestAcarsMessage(
  db: AcarsDatabase,
  actor: AcarsActor,
  parsed: ParsedAcarsMessage,
  options: { autoPost?: boolean; now?: string; defectAutoException?: boolean; postFlightFn?: (db: AcarsDatabase, actor: AcarsActor, body: Record<string, unknown>, now: string) => Promise<{ id: string }> } = {}
): Promise<AcarsProcessResult> {
  const now = options.now || new Date().toISOString();
  const autoPost = options.autoPost !== false; // Default true (100% automated)
  const messageId = parsed.messageId || `ACARS-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  // Find target aircraft by registration / name
  const row = await db.prepare(
    "SELECT id, data FROM records WHERE owner=? AND kind='aircraft' AND upper(json_extract(data, '$.name')) = ?"
  ).bind(actor.scope, parsed.registration).first<AircraftRow>();

  if (!row) {
    return {
      ok: false,
      messageId,
      status: 'rejected',
      parsed,
      details: `لم يتم العثور على طائرة مسجلة برقم التسجيل: ${parsed.registration}`,
      error: `Aircraft not found: ${parsed.registration}`,
    };
  }

  const plane = JSON.parse(row.data) as { _revision?: unknown; counterSnapshot?: { asOf?: string }; usageOpening?: { asOf?: string } };
  const aircraftId = row.id;

  // Check if we have complete flight time (OFF and ON)
  if (!parsed.oooi.off || !parsed.oooi.on || !parsed.durationMinutes) {
    return {
      ok: true,
      messageId,
      status: 'stage_saved',
      parsed,
      details: `تم استلام تقرير ACARS جزئي (${parsed.type}) للطائرة ${parsed.registration}. بانتظار اكتمال الهبوط ON لاحتساب الساعات والترحيل.`,
    };
  }

  // Ensure flight departure date is formatted to standard minute precision
  const departureIso = parsed.oooi.off.slice(0, 16) + ':00.000Z';
  const sectorRef = generateSectorReference(parsed.flightNumber, departureIso, parsed.from, parsed.to);

  // Check duplicate
  const duplicate = await db.prepare(
    'SELECT id FROM flights WHERE workspace_id=? AND aircraft_id=? AND (reference=? OR departure=?)'
  ).bind(actor.scope, aircraftId, sectorRef, departureIso).first<IdRow>();

  if (duplicate) {
    return {
      ok: true,
      messageId,
      status: 'duplicate',
      flightId: duplicate.id,
      parsed,
      details: `الرحلة ${parsed.flightNumber} (${sectorRef}) مُرحّلة بالفعل للطائرة ${parsed.registration}. تم تجاهل التكرار تلقائيًا.`,
    };
  }

  if (!autoPost) {
    return {
      ok: true,
      messageId,
      status: 'stage_saved',
      parsed,
      details: `تم فحص وتجهيز رسالة ACARS للرحلة ${parsed.flightNumber}؛ في وضع الانتظار للمراجعة اليدوية حسب الإعدادات.`,
    };
  }

  // Prepare body for postActualFlight
  const flightBody = {
    aircraftId,
    aircraftRevision: plane._revision,
    openingAsOf: plane.counterSnapshot?.asOf || plane.usageOpening?.asOf || departureIso,
    confirmOpening: true,
    acknowledgeDefectWarnings: options.defectAutoException !== false,
    defectExceptionReason: 'ترحيل آلي عبر ACARS وحركات الطيران الحية — استثناء موثق تلقائياً',
    integrationProof: {
      source: 'ACARS_TELEMETRY',
      messageId,
      oooi: parsed.oooi,
      blockMinutes: parsed.blockMinutes,
      fuelOnBoardKg: parsed.fuelOnBoardKg,
      receivedAt: now,
    },
    data: {
      reference: sectorRef,
      flightNumber: parsed.flightNumber,
      from: parsed.from,
      to: parsed.to,
      departure: departureIso,
      durationMinutes: parsed.durationMinutes,
      cycles: parsed.cycles || 1,
      notes: `تم الترحيل آليًا بنسبة 100% عبر ACARS (Block: ${parsed.blockMinutes || parsed.durationMinutes}m, Flight: ${parsed.durationMinutes}m)`,
    },
  };

  try {
    const postActualFlight = options.postFlightFn || (await import('./flight-post')).postActualFlight;
    const postResult = await postActualFlight(db as unknown as D1Database, actor as unknown as import('./access').AccessContext, flightBody, now);

    // Save ACARS stream record in extension_items for auditing and live tracking
    try {
      const streamId = crypto.randomUUID();
      const streamData = {
        messageId,
        format: parsed.format,
        raw: parsed.raw,
        registration: parsed.registration,
        flightNumber: parsed.flightNumber,
        from: parsed.from,
        to: parsed.to,
        oooi: parsed.oooi,
        durationMinutes: parsed.durationMinutes,
        blockMinutes: parsed.blockMinutes,
        fuelOnBoardKg: parsed.fuelOnBoardKg,
        cycles: parsed.cycles,
        status: 'posted',
        flightId: postResult.id,
        sectorRef,
        aircraftId,
        processedAt: now,
        details: `تم الترحيل آلياً بنسبة 100% — رقم الرحلة ${parsed.flightNumber}`,
      };
      await db.prepare(
        "INSERT INTO extension_items (id, workspace_id, kind, code, state, data, etag, modified_by, created, updated) VALUES (?, ?, 'acars_stream', ?, 'applied', ?, ?, ?, ?, ?)"
      ).bind(
        streamId,
        actor.scope,
        messageId,
        JSON.stringify(streamData),
        crypto.randomUUID(),
        actor.userId,
        now,
        now
      ).run();
    } catch {
      // Stream record is secondary to flight ledger update
    }

    return {
      ok: true,
      messageId,
      status: 'posted',
      flightId: postResult.id,
      parsed,
      details: `تم ترحيل الرحلة ${parsed.flightNumber} (${sectorRef}) آليًا بنجاح وتحديث عدادات الطائرة ${parsed.registration} (+${(parsed.durationMinutes / 60).toFixed(2)} FH, +${parsed.cycles} FC).`,
    };
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    // Record rejected stream entry for tracking
    try {
      const streamId = crypto.randomUUID();
      const streamData = {
        messageId,
        format: parsed.format,
        raw: parsed.raw,
        registration: parsed.registration,
        flightNumber: parsed.flightNumber,
        from: parsed.from,
        to: parsed.to,
        oooi: parsed.oooi,
        durationMinutes: parsed.durationMinutes,
        status: 'rejected',
        error: err.message,
        processedAt: now,
        details: `تعذر الترحيل الآلي: ${err.message}`,
      };
      await db.prepare(
        "INSERT INTO extension_items (id, workspace_id, kind, code, state, data, etag, modified_by, created, updated) VALUES (?, ?, 'acars_stream', ?, 'rejected', ?, ?, ?, ?, ?)"
      ).bind(
        streamId,
        actor.scope,
        messageId,
        JSON.stringify(streamData),
        crypto.randomUUID(),
        actor.userId,
        now,
        now
      ).run();
    } catch {}

    return {
      ok: false,
      messageId,
      status: 'rejected',
      parsed,
      details: `فشل الترحيل الآلي: ${err.message}`,
      error: err.message,
    };
  }
}

/**
 * Fetches recent ACARS messages from extension_items
 */
export async function getAcarsStream(db: AcarsDatabase, workspaceId: string, limit = 50) {
  const rows = await db.prepare(
    "SELECT * FROM extension_items WHERE workspace_id=? AND kind='acars_stream' ORDER BY created DESC LIMIT ?"
  ).bind(workspaceId, limit).all<StreamRow>();

  return (rows.results || []).map((r) => ({
    id: r.id,
    code: r.code,
    state: r.state,
    data: JSON.parse(r.data),
    created: r.created,
  }));
}

/**
 * Generates simulated ACARS OOOI telegram for testing live flight movements
 */
export function generateSimulatedTelegram(params: {
  registration: string;
  flightNumber: string;
  from: string;
  to: string;
  durationMinutes: number;
  departureIso?: string;
  fuelOnBoardKg?: number;
}): string {
  const dep = params.departureIso ? new Date(params.departureIso) : new Date(Date.now() - params.durationMinutes * 60000 - 15 * 60000);
  const outTime = new Date(dep.getTime() - 15 * 60000); // 15 mins before takeoff
  const offTime = dep;
  const onTime = new Date(dep.getTime() + params.durationMinutes * 60000);
  const inTime = new Date(onTime.getTime() + 10 * 60000); // 10 mins taxi in

  const pad = (n: number) => String(n).padStart(2, '0');
  const fmt = (d: Date) => `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`;

  return [
    `QU AMMCZXS`,
    `.AMM1XBA ${pad(dep.getUTCDate())}${fmt(dep)}`,
    `AGM`,
    `AN ${params.registration.toUpperCase()}`,
    `-  /FLT ${params.flightNumber.toUpperCase()}/DEP ${params.from.toUpperCase()}/ARR ${params.to.toUpperCase()}`,
    `-  /OUT ${fmt(outTime)}/OFF ${fmt(offTime)}/ON ${fmt(onTime)}/IN ${fmt(inTime)}`,
    `-  /FOB ${params.fuelOnBoardKg || 12500}`,
  ].join('\n');
}

