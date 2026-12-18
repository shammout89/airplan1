import {env} from 'cloudflare:workers';
import {AccessError} from '../../../../lib/permissions';
import {authenticateIngest,verifyIngestSignature} from '../../../../lib/ingest-auth';
import {normalizeOooiEvents,oooiMessageFromEvent,type OooiEvent} from '../../../../lib/oooi';
import {parseOooiCsv} from '../../../../lib/oooi-file';
import {ACARS_ENVELOPE_FORMAT,normalizeAcarsBatch} from '../../../../lib/acars-ingest';
import {stageIntegration,commitIntegration,integrationScope} from '../../../../lib/integrations';
import {loadAliases,mapOooiBody} from '../../../../lib/oooi-aliases';
import {loadPlanContext,operatingPlanFor,matchPlannedSector,plannedReconciliation,type PlannedMatch} from '../../../../lib/oooi-planned';
import {canonical,sha256} from '../../../../lib/backup-format';

export const dynamic = 'force-dynamic';

// Push counterpart of the pull connector: an ACARS / Flight Ops gateway posts OOOI
// messages here, either in the canonical contract or in the documented ACARS envelope
// (format=acars.v1) that is adapted by lib/acars-ingest. The message is journaled through the same immutable integration_event
// rows the pull adapter uses, so idempotency, conflict detection and the operator
// review screen are identical. A flight that the aircraft's own rules reject (defect
// or MEL restrictions, counter gaps, maintenance status) is journaled as failed with
// the server's reason; it is never acknowledged automatically.
//
// 0.64.0 — the canonical contract also accepts partial reports (OUT, OFF, ON, IN sent
// separately). They accumulate in a workspace extension row per sector key and the
// flight is staged once, when the fourth time arrives, so postActualFlight still sees
// one complete sector and counters never move on half a report.
const SOURCE = 'oooi';
const PHASES = ['out', 'off', 'on', 'in'] as const;

type Statement = {bind(...values: unknown[]): Statement; first(): Promise<unknown>; all(): Promise<{results: unknown[]}>; run(): Promise<unknown>};
type Db = {prepare(sql: string): Statement};
type Message = ReturnType<typeof oooiMessageFromEvent>;
type PartialRow = {id: string; state: string; data: string; etag: string};
type MergeResult = {code: string; state: 'recorded' | 'conflict' | 'duplicate' | 'complete'; event?: OooiEvent; message?: Message; error?: string};
type Result = {
  externalId: string; reference: string; sectorKey?: string; state: string;
  missing?: readonly string[]; times?: Partial<Record<(typeof PHASES)[number], string>>;
  airborneMinutes?: number | null; journalState?: string | null;
  flightId: string | null; eventId: string | null; error: string;
  // 0.69.0 — the approved operating plan reference and signed OUT/IN deviation.
  planned?: PlannedMatch | null;
};

async function eventFor(db: Db, workspace: string, externalId: string, hash: string) {
  const code = await sha256(SOURCE + '|operations|' + externalId + '|' + hash);
  return await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='integration_event' AND code=?").bind(workspace, code).first() as {id: string; state: string; data: string} | null;
}

function partialCode(sectorKey: string) {
  return sha256('oooi_partial|' + sectorKey);
}

async function partialRow(db: Db, code: string) {
  return await db.prepare("SELECT id,state,data,etag FROM extension_items WHERE workspace_id=? AND kind='oooi_partial' AND code=? LIMIT 1").bind(integrationScope, code).first() as PartialRow | null;
}

function eventFromData(data: Record<string, unknown>): OooiEvent {
  const times = (data.times || {}) as Partial<Record<(typeof PHASES)[number], string>>;
  const missing = PHASES.filter(phase => !times[phase]);
  return {
    sectorKey: String(data.sectorKey || ''),
    externalId: String(data.externalId || ''),
    registration: String(data.registration || ''),
    flightNumber: String(data.flightNumber || ''),
    from: String(data.from || ''),
    to: String(data.to || ''),
    times: {...times},
    complete: missing.length === 0,
    missing: [...missing],
    reference: String(data.reference || ''),
    cycles: Number(data.cycles || 1),
    notes: String(data.notes || ''),
    confirmOpening: data.confirmOpening === true,
    openingAsOf: String(data.openingAsOf || ''),
    tah: data.tah == null ? null : Number(data.tah),
    tac: data.tac == null ? null : Number(data.tac),
  };
}

// One report joins the sector it belongs to. Identical phases are idempotent, a phase
// replayed with a different time is a conflict the operator must resolve at the
// source, and the sector key is what keeps OUT/OFF/ON/IN together across requests.
async function mergePartial(db: Db, event: OooiEvent, meta: Record<string, unknown>, now: string): Promise<MergeResult> {
  const code = await partialCode(event.sectorKey);
  const row = await partialRow(db, code);
  if (!row) {
    const data = {
      ...meta,
      ...event,
      createdAt: now,
      updatedAt: now,
      arrivals: [{at: now, tokenId: meta.tokenId || '', times: {...event.times}}],
    };
    await db.prepare('INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), integrationScope, 'oooi_partial', code, 'open', JSON.stringify(data), crypto.randomUUID(), 'system:' + SOURCE, now, now).run();
    return {code, state: 'recorded', event: eventFromData(data)};
  }
  const data = JSON.parse(row.data) as Record<string, unknown>;
  if (row.state !== 'open') {
    const stored = eventFromData(data);
    const same = PHASES.every(phase => !event.times[phase] || stored.times[phase] === event.times[phase]);
    return same ? {code, state: 'duplicate'} : {code, state: 'conflict', error: 'القطاع مُرحّل بأوقات مختلفة؛ صحح الرسالة في النظام المصدر'};
  }
  if (data.registration !== event.registration || data.flightNumber !== event.flightNumber || data.from !== event.from || data.to !== event.to) {
    return {code, state: 'conflict', error: 'بيانات القطاع (التسجيل أو الرحلة أو المحطات) تختلف عن الرسالة السابقة'};
  }
  const stored = eventFromData(data);
  const times: Partial<Record<(typeof PHASES)[number], string>> = {...stored.times};
  for (const phase of PHASES) {
    const value = event.times[phase];
    if (!value) continue;
    if (times[phase] && times[phase] !== value) return {code, state: 'conflict', error: 'وقت ' + phase.toUpperCase() + ' مسجل بقيمة مختلفة لهذا القطاع'};
    times[phase] = value;
  }
  for (const key of ['externalId', 'reference'] as const) {
    if (event[key] && stored[key] && event[key] !== stored[key]) return {code, state: 'conflict', error: 'هوية القطاع تختلف عن الرسالة السابقة'};
  }
  for (const key of ['tah', 'tac'] as const) {
    if (event[key] != null && stored[key] != null && event[key] !== stored[key]) return {code, state: 'conflict', error: 'قيمة ' + key.toUpperCase() + ' تختلف عن الرسالة السابقة'};
  }
  if (event.confirmOpening && stored.confirmOpening && event.openingAsOf !== stored.openingAsOf) {
    return {code, state: 'conflict', error: 'تاريخ الرصيد الافتتاحي يختلف عن الرسالة السابقة'};
  }
  const merged = eventFromData({
    ...data,
    times,
    externalId: stored.externalId || event.externalId,
    reference: stored.reference || event.reference,
    notes: stored.notes || event.notes,
    confirmOpening: data.confirmOpening === true || event.confirmOpening,
    openingAsOf: stored.openingAsOf || event.openingAsOf,
    tah: stored.tah ?? event.tah,
    tac: stored.tac ?? event.tac,
  });
  let message: Message | null = null;
  if (merged.complete) {
    try { message = oooiMessageFromEvent(merged); }
    catch (error) { return {code, state: 'conflict', error: error instanceof Error ? error.message : 'أوقات القطاع غير صالحة'}; }
  }
  const next = {
    ...data,
    ...merged,
    updatedAt: now,
    arrivals: [...(Array.isArray(data.arrivals) ? data.arrivals as unknown[] : []), {at: now, tokenId: meta.tokenId || '', times: {...event.times}}].slice(-8),
  };
  // Compare-and-set: a concurrent report for the same sector loses the race and is
  // asked to retry instead of silently overwriting the phase the other report wrote.
  const updated = await db.prepare('UPDATE extension_items SET data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=?')
    .bind(JSON.stringify(next), crypto.randomUUID(), now, row.id, integrationScope, row.etag).run() as {meta?: {changes?: number}};
  if (!updated || !updated.meta || !updated.meta.changes) return {code, state: 'conflict', error: 'تغيّر القطاع أثناء التحديث؛ أعد إرسال الرسالة'};
  return message ? {code, state: 'complete', event: merged, message} : {code, state: 'recorded', event: merged};
}

async function closePartial(db: Db, code: string, flightId: string, now: string) {
  const row = await partialRow(db, code);
  if (!row || row.state !== 'open') return;
  const data = JSON.parse(row.data) as Record<string, unknown>;
  await db.prepare("UPDATE extension_items SET state='closed',data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND state='open'")
    .bind(JSON.stringify({...data, missing: [], flightId, postedAt: now}), crypto.randomUUID(), now, row.id, integrationScope).run();
}

export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  try {
    const token = await authenticateIngest(env.DB!, req);
    if (token.scope !== integrationScope) throw new AccessError('رمز الاستقبال لا يخص مساحة عمل الموصلات', 403);
    const control= await env.DB!.prepare('SELECT mode FROM recovery_control WHERE workspace_id=?').bind(integrationScope).first();
    if (control && control.mode !== 'open') throw new AccessError('الكتابة متوقفة مؤقتًا للصيانة والاستعادة', 503);
    if (Number(req.headers.get('content-length') || 0) > 1048576) throw new AccessError('حجم دفعة OOOI أكبر من الحد', 413);
    const raw = await req.text().catch(() => { throw new AccessError('جسم الطلب ليس JSON صالحًا', 400); });
    if (new TextEncoder().encode(raw).length > 1048576) throw new AccessError('حجم دفعة OOOI أكبر من الحد', 413);
    // A token that requires signing must prove it holds the secret and that the bytes
    // were not altered in transit or replayed later. The check runs on the exact body
    // before it is parsed, and before anything is journaled.
    let signed = false;
    if (token.requireSignature) {
      await verifyIngestSignature({ token: token.token, body: raw, timestamp: req.headers.get('x-aeroplan-timestamp'), signature: req.headers.get('x-aeroplan-signature') });
      signed = true;
    }
    const contentType = String(req.headers.get('content-type') || '').toLowerCase();
    let body: Record<string,unknown>;
    if (contentType.includes('text/csv') || contentType.includes('application/csv')) {
      // P0-1 — a periodic CSV export from the flight-ops system enters through the same
      // token, signature, journal and counter rules; the CSV body is the signed document.
      try { body = {messages: parseOooiCsv(raw)}; } catch (error) { throw new AccessError(error instanceof Error ? error.message : 'ملف CSV غير صالح', 400); }
    } else {
      try { body = JSON.parse(raw) as Record<string,unknown>; } catch { throw new AccessError('جسم الطلب ليس JSON صالحًا', 400); }
    }
    // Two documented sources share one journal: the canonical OOOI contract, and the
    // external ACARS envelope (raw ARINC 620/SITA telegrams or provider JSON) adapted
    // by lib/acars-ingest before the same validation.
    if (body && typeof body === 'object' && body.format != null && body.format !== ACARS_ENVELOPE_FORMAT) throw new AccessError('صيغة مصدر الاستقبال غير مدعومة؛ استخدم acars.v1 أو عقد OOOI المباشر', 400);
    // External ACARS sources must sign the exact bytes; the canonical OOOI contract keeps
    // its existing bearer-only contract for flight-ops gateways already in production.
    if (body && body.format === ACARS_ENVELOPE_FORMAT && !signed) {
      await verifyIngestSignature({ token: token.token, body: raw, timestamp: req.headers.get('x-aeroplan-timestamp'), signature: req.headers.get('x-aeroplan-signature') });
    }
    const db = env.DB as unknown as Db;
    const now = new Date().toISOString();
    const meta = {tokenId: token.id, tokenLabel: token.label, requestId};
    // Source spellings are translated before validation, so the aircraft lookup, the
    // sector key and the stored flight all use the canonical registration and station.
    const acars = body && body.format === ACARS_ENVELOPE_FORMAT;
    const aliases = acars ? [] : await loadAliases(db, integrationScope);
    const prepared = acars ? {body, mapped: []} : mapOooiBody(body, aliases);
    const work: {event: OooiEvent | null; message: Message | null}[] = [];
    if (acars) {
      for (const message of normalizeAcarsBatch(body)) work.push({event: null, message});
    } else {
      for (const event of normalizeOooiEvents(prepared.body)) work.push({event, message: event.complete ? oooiMessageFromEvent(event) : null});
    }
    const results: (Result | null)[] = work.map(() => null);
    const staged: {index: number; message: Message; code: string | null}[] = [];
    for (let index = 0; index < work.length; index++) {
      const item = work[index];
      // A complete report still reconciles with a partial sector of the same key, so a
      // late OUT report and a full message cannot post two flights.
      const open = item.event ? await partialRow(db, await partialCode(item.event.sectorKey)) : null;
      if (item.message && !open) { staged.push({index, message: item.message, code: null}); continue; }
      const merged = await mergePartial(db, item.event!, meta, now);
      if (merged.state === 'complete' && merged.message) { staged.push({index, message: merged.message, code: merged.code}); continue; }
      const event = item.event!;
      results[index] = {
        externalId: event.externalId || event.sectorKey,
        reference: event.reference || event.sectorKey,
        sectorKey: event.sectorKey,
        state: merged.state,
        missing: merged.event?.missing || event.missing,
        times: merged.event?.times || event.times,
        airborneMinutes: null,
        journalState: null,
        flightId: null,
        eventId: null,
        error: merged.error || '',
      };
    }
    const received: {index:number;message:Message;code:string|null;hash:string;prior:unknown}[] = [];
    for (const entry of staged) {
      const hash = await sha256(canonical(entry.message.payload));
      const prior = await eventFor(db, integrationScope, entry.message.externalId, hash);
      received.push({...entry, hash, prior});
    }
    // The token that delivered the message travels with the journal row, so the settings
    // screen can attribute traffic and rejections to a connector instead of guessing.
    if (staged.length) await stageIntegration(env.DB, SOURCE, 'operations', staged.map(entry => ({externalId: entry.message.externalId, payload: entry.message.payload})), meta);
    // A message that already failed is retried on a repeated POST; a message that was
    // applied stays immutable and is reported as a duplicate.
    const retryable: string[] = [];
    for (const entry of received) {
      const event = (entry.prior || await eventFor(db, integrationScope, entry.message.externalId, entry.hash)) as Record<string,unknown> | null;
      if (event && ['ready', 'failed'].includes(String(event.state))) retryable.push(String(event.id));
    }
    if (retryable.length) await commitIntegration(env.DB, SOURCE, retryable);
    // Reconciliation is computed from the plan that exists now; the flight, its counters
    // and the journal row are never rewritten to make the plan agree with the report.
    const plans = await loadPlanContext(db, integrationScope);
    const plannedOf = (message: Message): PlannedMatch | null => matchPlannedSector(operatingPlanFor(plans, message.payload.registration), {
      registration: message.payload.registration,
      reference: message.payload.flight.reference,
      from: message.payload.flight.from,
      to: message.payload.flight.to,
      departure: message.payload.flight.departure,
      durationMinutes: message.payload.flight.durationMinutes,
    });
    for (const entry of received) {
      const event = await eventFor(db, integrationScope, entry.message.externalId, entry.hash) as Record<string,unknown> | null;
      if (!event) {
        results[entry.index] = {externalId: entry.message.externalId, reference: entry.message.payload.flight.reference, state: 'invalid', flightId: null, eventId: null, error: 'لم تُسجل الرسالة في دفتر الاستقبال'};
        continue;
      }
      const data = JSON.parse(String(event.data)) as {applied?: {id?: string}; error?: string};
      const state = entry.prior && (entry.prior as Record<string,unknown>).state === 'applied' ? 'duplicate' : String(event.state);
      results[entry.index] = {
        externalId: entry.message.externalId,
        reference: entry.message.payload.flight.reference,
        airborneMinutes: entry.message.oooi.airborneMinutes,
        state,
        journalState: String(event.state),
        flightId: data.applied?.id || null,
        eventId: String(event.id),
        error: event.state === 'applied' || state === 'duplicate' ? '' : String(data.error || ''),
        planned: plannedOf(entry.message),
      };
      if (entry.code && ['applied', 'duplicate'].includes(state)) await closePartial(db, entry.code, data.applied?.id || '', now);
    }
    for (let index = 0; index < results.length; index++) {
      if (!results[index]) results[index] = {externalId: '', reference: '', state: 'invalid', flightId: null, eventId: null, error: 'لم تُعالج الرسالة'};
    }
    const count = (state: string) => results.filter(r => r && r.state === state).length;
    const settled = results.filter((r): r is Result => !!r && ['applied', 'duplicate'].includes(String(r.state)));
    return Response.json({
      requestId,
      received: results.length,
      applied: count('applied'),
      duplicate: count('duplicate'),
      conflict: count('conflict'),
      invalid: count('invalid'),
      failed: count('failed'),
      pending: count('ready'),
      recorded: count('recorded'),
      mapped: prepared.mapped,
      reconciliation: plannedReconciliation(settled.map(r => ({planned: r.planned})), plans.byAircraft.size),
      messages: results,
    });
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : 'تعذر استقبال رسائل OOOI'}, {status: error instanceof AccessError ? error.status : 400});
  }
}

export async function GET() {
  return Response.json({error: 'استقبال OOOI يقبل POST فقط'}, {status: 405});
}
