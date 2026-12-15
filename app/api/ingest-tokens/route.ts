import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure} from '../../../lib/access';
import {requirePermission,AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {mintIngestToken,ingestTokenHash} from '../../../lib/ingest-auth';
import {readWriteBody} from '../../../lib/payload';
import {commitIntegration,integrationScope,refreshIntegration} from '../../../lib/integrations';
import {normalizeOooiEvents,normalizeOooiMessage,oooiMessageFromEvent} from '../../../lib/oooi';
import {aliasCode,loadAliases,mapOooiBody,normalizeAlias} from '../../../lib/oooi-aliases';
import {ACARS_ENVELOPE_FORMAT,normalizeAcarsBatch} from '../../../lib/acars-ingest';
import {aircraftPlanningBlock} from '../../../lib/aircraft';
import {loadPlanContext,operatingPlanFor,matchPlannedSector,plannedReconciliation,type PlannedMatch} from '../../../lib/oooi-planned';

export const dynamic = 'force-dynamic';

type Statement = {bind(...values: unknown[]): Statement; first(): Promise<unknown>; all(): Promise<{results: unknown[]}>};
type Db = {prepare(sql: string): Statement};

// Ingest tokens are machine credentials, so only an administrator may issue or revoke
// them. The plaintext token is returned once, at creation, and never again.
function requireAdmin(a: {role: string}) {
  requirePermission(a, 'configure');
  if (a.role !== 'admin') throw new AccessError('إدارة رموز الاستقبال تتطلب مدير النظام', 403);
}

const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type EventData = {
  receivedAt?: string;
  tokenId?: string;
  tokenLabel?: string;
  externalId?: string;
  error?: string;
  payload?: {registration?: string; flight?: {reference?: string; flightNumber?: string; from?: string; to?: string; departure?: string; durationMinutes?: number}};
  applied?: {id?: string};
};
type StatusRow = {id: string; state: string; data: string; updated: string};
type IngestEvent = {id: string; state: string; updated: string; data: EventData};
// A partial sector is a report that carried some of OUT/OFF/ON/IN; it is not a flight
// and never appears in the event journal, so the screen lists it separately.
type PartialData = {sectorKey?: string; registration?: string; flightNumber?: string; from?: string; to?: string; tokenLabel?: string; times?: Partial<Record<'out' | 'off' | 'on' | 'in', string>>};
type PartialRow = {code: string; data: string; updated: string};

// 0.63.0 — the settings screen reads the same immutable journal the connector writes,
// so an operator sees traffic, rejections and per-token volume without opening the
// Services screen. Nothing is aggregated into a new table: the journal stays the
// single source of truth and every number is derivable from it.
async function ingestStatus(db: Db, workspace: string) {
  const rows = (await db.prepare("SELECT id,state,data,updated FROM extension_items WHERE workspace_id=? AND kind='integration_event' AND json_extract(data,'$.source')='oooi' ORDER BY updated DESC,id LIMIT 200").bind(workspace).all()).results as StatusRow[];
  const events: IngestEvent[] = rows.map(row => {
    let data: EventData = {};
    try { data = JSON.parse(row.data) as EventData; } catch { data = {}; }
    return {id: row.id, state: row.state, updated: row.updated, data};
  });
  const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const windowed = events.filter(event => String(event.data.receivedAt || event.updated || '') >= cutoff);
  const count = (state: string) => windowed.filter(event => event.state === state).length;
  const reasons = new Map<string, number>();
  for (const event of windowed) {
    if (['applied', 'ready'].includes(event.state)) continue;
    const reason = String(event.data.error || '').trim();
    if (reason) reasons.set(reason, (reasons.get(reason) || 0) + 1);
  }
  const tokens: Record<string, number> = {};
  for (const event of windowed) {
    const id = String(event.data.tokenId || '');
    if (id) tokens[id] = (tokens[id] || 0) + 1;
  }
  const partialRows = (await db.prepare("SELECT code,data,updated FROM extension_items WHERE workspace_id=? AND kind='oooi_partial' AND state='open' ORDER BY updated DESC LIMIT 20").bind(workspace).all()).results as PartialRow[];
  const partials = partialRows.map(row => {
    let data: PartialData = {};
    try { data = JSON.parse(row.data) as PartialData; } catch { data = {}; }
    const times = data.times || {};
    return {
      sectorKey: data.sectorKey || '',
      registration: data.registration || '',
      flightNumber: data.flightNumber || '',
      from: data.from || '',
      to: data.to || '',
      out: times.out || '',
      off: times.off || '',
      on: times.on || '',
      in: times.in || '',
      missing: (['out', 'off', 'on', 'in'] as const).filter(phase => !times[phase]),
      tokenLabel: data.tokenLabel || '',
      updated: row.updated,
    };
  });
  // 0.69.0 — each applied sector is reconciled with the approved operating plan, so the
  // screen shows a planned reference and a signed deviation instead of only a state.
  const plans = await loadPlanContext(db, workspace);
  const matchOf = (event: IngestEvent): PlannedMatch | null => {
    const flight = event.data.payload?.flight;
    if (!flight) return null;
    return matchPlannedSector(operatingPlanFor(plans, event.data.payload?.registration), {
      registration: event.data.payload?.registration,
      reference: flight.reference,
      from: flight.from,
      to: flight.to,
      departure: flight.departure,
      durationMinutes: flight.durationMinutes,
    });
  };
  const windowedApplied = windowed.filter(event => event.state === 'applied');
  const reconciliation = plannedReconciliation(windowedApplied.map(event => ({planned: matchOf(event)})), plans.byAircraft.size);
  const unplannedSectors = windowedApplied.map(event => ({event, planned: matchOf(event)}))
    .filter(entry => entry.planned?.state === 'unplanned')
    .slice(0, 5)
    .map(entry => ({
      reference: String(entry.event.data.payload?.flight?.reference || entry.event.data.externalId || ''),
      registration: String(entry.event.data.payload?.registration || ''),
      from: String(entry.event.data.payload?.flight?.from || ''),
      to: String(entry.event.data.payload?.flight?.to || ''),
      out: String(entry.event.data.payload?.flight?.departure || ''),
      reason: entry.planned?.reason || '',
    }));
  const applied = count('applied');
  return {
    windowHours: 24,
    summary: {
      received: windowed.length,
      applied,
      pending: count('ready'),
      failed: count('failed'),
      conflict: count('conflict'),
      invalid: count('invalid'),
      successRate: windowed.length ? Math.round((applied / windowed.length) * 1000) / 10 : null,
    },
    reasons: [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([error, n]) => ({error, count: n})),
    tokens,
    partials,
    reconciliation: {...reconciliation, unplannedSectors},
    messages: events.slice(0, 20).map(event => ({
      eventId: event.id,
      state: event.state,
      updated: event.updated,
      receivedAt: event.data.receivedAt || '',
      externalId: event.data.externalId || '',
      reference: event.data.payload?.flight?.reference || '',
      registration: event.data.payload?.registration || '',
      flightNumber: event.data.payload?.flight?.flightNumber || '',
      from: event.data.payload?.flight?.from || '',
      to: event.data.payload?.flight?.to || '',
      out: event.data.payload?.flight?.departure || '',
      airborneMinutes: event.data.payload?.flight?.durationMinutes ?? null,
      flightId: event.data.applied?.id || null,
      tokenLabel: event.data.tokenLabel || '',
      error: event.data.error || '',
      planned: matchOf(event),
    })),
  };
}

export async function GET() {
  try {
    const a = await access();
    requireAdmin(a);
    const rows = await env.DB!.prepare('SELECT id,label,created_by,created,revoked_by,revoked_at,last_used_at,expires_at,require_signature FROM ingest_tokens WHERE workspace_id=? ORDER BY created DESC LIMIT 50').bind(a.scope).all();
    let status: Awaited<ReturnType<typeof ingestStatus>> | null = null;
    let statusError = '';
    try { status = await ingestStatus(env.DB!, a.scope); }
    catch (error) { statusError = error instanceof Error ? error.message : 'تعذر قراءة دفتر الاستقبال'; }
    return Response.json({tokens: rows.results, aliases: await loadAliases(env.DB!, a.scope), status, statusError});
  } catch (error) {
    return failure(error);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    requireAdmin(a);
    const body = await readWriteBody(req) as Record<string, unknown>;
    const now = new Date().toISOString();
    // Validation runs the endpoint's own normalizers and the aircraft readiness rule,
    // but writes nothing: no journal row and no flight. It is the cheapest way for a
    // connector owner to prove a payload before pointing a gateway at the endpoint.
    if (body.action === 'validate') {
      const raw = body.sample;
      if (raw == null) throw new AccessError('أرسل عينة الرسالة للتحقق منها', 400);
      let sample: unknown;
      try { sample = typeof raw === 'string' ? JSON.parse(raw) : raw; }
      catch { throw new AccessError('العينة ليست JSON صالحًا', 400); }
      const envelope = sample && typeof sample === 'object' ? sample as {format?: unknown} : null;
      if (envelope && envelope.format != null && envelope.format !== ACARS_ENVELOPE_FORMAT) throw new AccessError('صيغة مصدر الاستقبال غير مدعومة؛ استخدم acars.v1 أو عقد OOOI المباشر', 400);
      const acars = envelope?.format === ACARS_ENVELOPE_FORMAT;
      const aliases = acars ? [] : await loadAliases(env.DB!, integrationScope);
      const prepared = acars ? {body: sample, mapped: []} : mapOooiBody(sample, aliases);
      let entries: {registration: string; message: ReturnType<typeof normalizeOooiMessage> | null; event: ReturnType<typeof normalizeOooiEvents>[number] | null}[];
      try {
        entries = acars
          ? normalizeAcarsBatch(sample as Record<string, unknown>).map((message: ReturnType<typeof normalizeOooiMessage>) => ({registration: message.payload.registration, message, event: null}))
          : normalizeOooiEvents(prepared.body as Record<string, unknown>).map((event: ReturnType<typeof normalizeOooiEvents>[number]) => ({registration: event.registration, message: event.complete ? oooiMessageFromEvent(event) : null, event}));
      } catch (error) {
        return Response.json({ok: false, format: acars ? ACARS_ENVELOPE_FORMAT : 'oooi', error: error instanceof Error ? error.message : 'عينة غير صالحة'});
      }
      const lang = body.lang === 'en' ? 'en' : 'ar';
      // The validator answers the same reconciliation the live route reports, still
      // writing nothing: an operator can see the planned reference and deviation before
      // pointing a gateway at the endpoint.
      const plans = await loadPlanContext(env.DB!, integrationScope);
      const plannedOf = (message: ReturnType<typeof normalizeOooiMessage>): PlannedMatch | null => matchPlannedSector(operatingPlanFor(plans, message.payload.registration), {
        registration: message.payload.registration,
        reference: message.payload.flight.reference,
        from: message.payload.flight.from,
        to: message.payload.flight.to,
        departure: message.payload.flight.departure,
        durationMinutes: message.payload.flight.durationMinutes,
      });
      const fleet: {registration: string; found: boolean; ready: boolean; reason: string; aircraftId?: string; fleetStatus?: string; counterConfirmed?: boolean}[] = [];
      for (const {registration} of entries) {
        const planeRow = await env.DB!.prepare("SELECT id,data FROM records WHERE owner=? AND kind='aircraft' AND upper(json_extract(data,'$.name'))=?").bind(integrationScope, registration).first() as {id: string; data: string} | null;
        if (!planeRow) { fleet.push({registration, found: false, ready: false, reason: 'تسجيل الطائرة غير موجود أو غير فريد'}); continue; }
        const plane = JSON.parse(planeRow.data);
        const blocked = aircraftPlanningBlock(plane, lang);
        fleet.push({registration, found: true, ready: !blocked, reason: blocked || '', aircraftId: planeRow.id, fleetStatus: plane.fleetStatus || '', counterConfirmed: plane.counterConfirmed === true});
      }
      return Response.json({
        ok: true,
        format: acars ? ACARS_ENVELOPE_FORMAT : 'oooi',
        writes: 0,
        mapped: prepared.mapped,
        reconciliation: plannedReconciliation(entries.filter(entry => entry.message).map(entry => ({planned: plannedOf(entry.message!)})), plans.byAircraft.size),
        // A partial sample validates against the same contract and reports which phases
        // are still missing; nothing is written for it either.
        messages: entries.map(({message, event}) => message ? {
          externalId: message.externalId,
          reference: message.payload.flight.reference,
          flightNumber: message.payload.flight.flightNumber,
          registration: message.payload.registration,
          from: message.payload.flight.from,
          to: message.payload.flight.to,
          out: message.oooi.out,
          off: message.oooi.off,
          on: message.oooi.on,
          in: message.oooi.in,
          airborneMinutes: message.oooi.airborneMinutes,
          blockMinutes: message.oooi.blockMinutes,
          confirmOpening: message.payload.confirmOpening,
          state: 'complete',
          missing: [],
          planned: plannedOf(message),
        } : {
          externalId: event!.externalId || event!.sectorKey,
          reference: event!.reference || event!.sectorKey,
          sectorKey: event!.sectorKey,
          flightNumber: event!.flightNumber,
          registration: event!.registration,
          from: event!.from,
          to: event!.to,
          times: event!.times,
          state: 'partial',
          missing: event!.missing,
          planned: null,
        }),
        fleet,
      });
    }
    // Journal actions keep the connector credentials as the only way to deliver data,
    // while letting the administrator retry a rejected message from the settings screen
    // instead of switching to the Services screen.
    if (body.action === 'retry' || body.action === 'refresh') {
      const id = String(body.id || '');
      if (!EVENT_ID.test(id)) throw new AccessError('معرّف رسالة الاستقبال غير صالح', 400);
      const row = await env.DB!.prepare("SELECT id,state FROM extension_items WHERE id=? AND workspace_id=? AND kind='integration_event'").bind(id, a.scope).first() as {id: string; state: string} | null;
      if (!row) throw new AccessError('الرسالة غير موجودة في دفتر الاستقبال', 404);
      if (body.action === 'refresh') { await refreshIntegration(env.DB!, id); return Response.json({ok: true}); }
      const result = await commitIntegration(env.DB!, 'oooi', [id]);
      return Response.json({ok: true, ...result});
    }
    lease = await acquireWrite(a, req);
    // Source spellings (legacy tail numbers, handler station codes) are translated to
    // the airline's own registration and station before the message is validated.
    if (body.action === 'aliasCreate') {
      const alias = normalizeAlias(body.kind, body.from, body.to, body.note);
      if (alias.kind === 'registration') {
        const plane = await env.DB!.prepare("SELECT id FROM records WHERE owner=? AND kind='aircraft' AND upper(json_extract(data,'$.name'))=?").bind(integrationScope, alias.to).first();
        if (!plane) throw new AccessError('التسجيل الهدف غير موجود في الأسطول؛ أضف الطائرة أو صحّح التسجيل', 400);
      }
      const code = await aliasCode(alias.kind, alias.from);
      const existing = await env.DB!.prepare("SELECT id,state FROM extension_items WHERE workspace_id=? AND kind='oooi_alias' AND code=?").bind(a.scope, code).first() as {id: string; state: string} | null;
      if (existing && existing.state === 'active') throw new AccessError('الخريطة موجودة مسبقًا؛ احذفها ثم أضفها من جديد', 409);
      const data = JSON.stringify({kind: alias.kind, from: alias.from, to: alias.to, note: alias.note, createdBy: a.email, created: now});
      const id = existing ? existing.id : crypto.randomUUID();
      const audit = env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — خريطة استقبال OOOI: ' + alias.from + ' → ' + alias.to, now);
      await env.DB!.batch(existing
        ? [env.DB!.prepare("UPDATE extension_items SET state='active',data=?,etag=?,modified_by=?,updated=? WHERE id=? AND workspace_id=?").bind(data, crypto.randomUUID(), a.email, now, id, a.scope), audit]
        : [env.DB!.prepare("INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id, a.scope, 'oooi_alias', code, 'active', data, crypto.randomUUID(), a.email, now, now), audit]);
      return Response.json({ok: true, id});
    }
    if (body.action === 'aliasRemove') {
      const id = String(body.id || '');
      if (!EVENT_ID.test(id)) throw new AccessError('معرّف الخريطة غير صالح', 400);
      const row = await env.DB!.prepare("SELECT data FROM extension_items WHERE id=? AND workspace_id=? AND kind='oooi_alias' AND state='active'").bind(id, a.scope).first() as {data: string} | null;
      if (!row) throw new AccessError('الخريطة غير موجودة أو محذوفة مسبقًا', 404);
      const data = JSON.parse(row.data) as {from?: string; to?: string};
      await env.DB!.batch([
        env.DB!.prepare("UPDATE extension_items SET state='removed',etag=?,updated=? WHERE id=? AND workspace_id=? AND state='active'").bind(crypto.randomUUID(), now, id, a.scope),
        env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — حذف خريطة استقبال OOOI: ' + (data.from || '') + ' → ' + (data.to || ''), now),
      ]);
      return Response.json({ok: true});
    }
    if (body.action === 'create') {
      const label = String(body.label || '').trim();
      if (label.length < 2 || label.length > 80 || /[\u0000-\u001f]/.test(label)) throw new AccessError('اسم الرمز من 2 إلى 80 حرفًا دون رموز تحكم', 400);
      const active = await env.DB!.prepare('SELECT COUNT(*) AS n FROM ingest_tokens WHERE workspace_id=? AND revoked_at IS NULL').bind(a.scope).first() as {n: number} | null;
      if (Number(active?.n) >= 10) throw new AccessError('الحد الأقصى 10 رموز استقبال فعّالة؛ ألغِ رمزًا غير مستخدم أولًا', 409);
      // 0.66.0 — every new token carries an expiry (90 days by default). Zero is the
      // explicit, audited exception for a connector that cannot rotate credentials yet.
      const days = body.expiresInDays == null ? 90 : Number(body.expiresInDays);
      if (!Number.isInteger(days) || days < 0 || days > 3650) throw new AccessError('صلاحية الرمز بالأيام من 0 (بلا انتهاء) إلى 3650', 400);
      const expiresAt = days === 0 ? null : new Date(Date.now() + days * 86400000).toISOString();
      const token = mintIngestToken();
      const hash = await ingestTokenHash(token);
      const id = crypto.randomUUID();
      await env.DB!.batch([
        // 0.68.0 — a new token always requires a signature; the flag can only be turned on
        // for older tokens, never off, so signing cannot be downgraded by a later edit.
        env.DB!.prepare('INSERT INTO ingest_tokens(id,workspace_id,label,token_hash,created_by,created,expires_at,require_signature) VALUES(?,?,?,?,?,?,?,1)').bind(id, a.scope, label, hash, a.email, now, expiresAt),
        env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — إصدار رمز استقبال OOOI: ' + label + (expiresAt ? ' (ينتهي ' + expiresAt.slice(0, 10) + ')' : ' (بلا انتهاء)') + ' (توقيع إلزامي)', now),
      ]);
      return Response.json({ok: true, id, label, token, created: now, expiresAt, requiresSignature: true});
    }
    // Migration path for a connector issued before signing was mandatory: enable it on
    // one token, update that gateway, and leave the others working unsigned meanwhile.
    if (body.action === 'requireSignature') {
      const id = String(body.id || '');
      const row = await env.DB!.prepare('SELECT label,require_signature FROM ingest_tokens WHERE id=? AND workspace_id=? AND revoked_at IS NULL').bind(id, a.scope).first() as {label: string; require_signature: number} | null;
      if (!row) throw new AccessError('الرمز غير موجود أو ملغى', 404);
      if (Number(row.require_signature) === 1) return Response.json({ok: true, already: true});
      await env.DB!.batch([
        env.DB!.prepare('UPDATE ingest_tokens SET require_signature=1 WHERE id=? AND workspace_id=? AND revoked_at IS NULL').bind(id, a.scope),
        env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — فرض توقيع الطلبات على رمز استقبال OOOI: ' + row.label, now),
      ]);
      return Response.json({ok: true});
    }
    if (body.action === 'revoke') {
      const id = String(body.id || '');
      const row = await env.DB!.prepare('SELECT label FROM ingest_tokens WHERE id=? AND workspace_id=? AND revoked_at IS NULL').bind(id, a.scope).first() as {label: string} | null;
      if (!row) throw new AccessError('الرمز غير موجود أو ملغى مسبقًا', 404);
      await env.DB!.batch([
        env.DB!.prepare('UPDATE ingest_tokens SET revoked_at=?,revoked_by=? WHERE id=? AND workspace_id=? AND revoked_at IS NULL').bind(now, a.email, id, a.scope),
        env.DB!.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), a.scope, a.email + ' — إلغاء رمز استقبال OOOI: ' + row.label, now),
      ]);
      return Response.json({ok: true});
    }
    throw new AccessError('إجراء غير صالح', 400);
  } catch (error) {
    return failure(error);
  } finally {
    await releaseWrite(lease);
  }
}
