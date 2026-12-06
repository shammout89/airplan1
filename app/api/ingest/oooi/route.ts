import {env} from 'cloudflare:workers';
import {AccessError} from '../../../../lib/permissions';
import {authenticateIngest,verifyIngestSignature} from '../../../../lib/ingest-auth';
import {normalizeOooiBatch} from '../../../../lib/oooi';
import {ACARS_ENVELOPE_FORMAT,normalizeAcarsBatch} from '../../../../lib/acars-ingest';
import {stageIntegration,commitIntegration,integrationScope} from '../../../../lib/integrations';
import {canonical,sha256} from '../../../../lib/backup-format';


export const dynamic = 'force-dynamic';

// Push counterpart of the pull connector: an ACARS / Flight Ops gateway posts OOOI
// messages here, either in the canonical contract or in the documented ACARS envelope
// (format=acars.v1) that is adapted by lib/acars-ingest. The message is journaled through the same immutable integration_event
// rows the pull adapter uses, so idempotency, conflict detection and the operator
// review screen are identical. A flight that the aircraft's own rules reject (defect
// or MEL restrictions, counter gaps, maintenance status) is journaled as failed with
// the server's reason; it is never acknowledged automatically.
const SOURCE = 'oooi';

async function eventFor(db: any, workspace: string, externalId: string, hash: string) {
  const code = await sha256(SOURCE + '|operations|' + externalId + '|' + hash);
  return await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='integration_event' AND code=?").bind(workspace, code).first();
}

export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  try {
    const token = await authenticateIngest(env.DB, req);
    if (token.scope !== integrationScope) throw new AccessError('رمز الاستقبال لا يخص مساحة عمل الموصلات', 403);
    const control: any = await env.DB!.prepare('SELECT mode FROM recovery_control WHERE workspace_id=?').bind(integrationScope).first();
    if (control && control.mode !== 'open') throw new AccessError('الكتابة متوقفة مؤقتًا للصيانة والاستعادة', 503);
    if (Number(req.headers.get('content-length') || 0) > 1048576) throw new AccessError('حجم دفعة OOOI أكبر من الحد', 413);
    const raw = await req.text().catch(() => { throw new AccessError('جسم الطلب ليس JSON صالحًا', 400); });
    if (new TextEncoder().encode(raw).length > 1048576) throw new AccessError('حجم دفعة OOOI أكبر من الحد', 413);
    let body: any;
    try { body = JSON.parse(raw); } catch { throw new AccessError('جسم الطلب ليس JSON صالحًا', 400); }
    // Two documented sources share one journal: the canonical OOOI contract, and the
    // external ACARS envelope (raw ARINC 620/SITA telegrams or provider JSON) adapted
    // by lib/acars-ingest before the same validation.
    if (body && typeof body === 'object' && body.format != null && body.format !== ACARS_ENVELOPE_FORMAT) throw new AccessError('صيغة مصدر الاستقبال غير مدعومة؛ استخدم acars.v1 أو عقد OOOI المباشر', 400);
    // External ACARS sources must sign the exact bytes; the canonical OOOI contract keeps
    // its existing bearer-only contract for flight-ops gateways already in production.
    if (body && body.format === ACARS_ENVELOPE_FORMAT) {
      await verifyIngestSignature({ token: token.token, body: raw, timestamp: req.headers.get('x-aeroplan-timestamp'), signature: req.headers.get('x-aeroplan-signature') });
    }
    const messages = body && body.format === ACARS_ENVELOPE_FORMAT ? normalizeAcarsBatch(body) : normalizeOooiBatch(body);
    const received: any[] = [];
    for (const message of messages) {
      const hash = await sha256(canonical(message.payload));
      const prior = await eventFor(env.DB, integrationScope, message.externalId, hash);
      received.push({message, hash, prior});
    }
    // The token that delivered the message travels with the journal row, so the settings
    // screen can attribute traffic and rejections to a connector instead of guessing.
    await stageIntegration(env.DB, SOURCE, 'operations', messages.map((m: any) => ({externalId: m.externalId, payload: m.payload})), {tokenId: token.id, tokenLabel: token.label, requestId});
    // A message that already failed is retried on a repeated POST; a message that was
    // applied stays immutable and is reported as a duplicate.
    const retryable: string[] = [];
    for (const entry of received) {
      const event = entry.prior || await eventFor(env.DB, integrationScope, entry.message.externalId, entry.hash);
      if (event && ['ready', 'failed'].includes(event.state)) retryable.push(event.id);
    }
    if (retryable.length) await commitIntegration(env.DB, SOURCE, retryable);
    const results: any[] = [];
    for (const entry of received) {
      const event = await eventFor(env.DB, integrationScope, entry.message.externalId, entry.hash);
      if (!event) {
        results.push({externalId: entry.message.externalId, reference: entry.message.payload.flight.reference, state: 'invalid', flightId: null, eventId: null, error: 'لم تُسجل الرسالة في دفتر الاستقبال'});
        continue;
      }
      const data = JSON.parse(event.data);
      const state = entry.prior && entry.prior.state === 'applied' ? 'duplicate' : event.state;
      results.push({
        externalId: entry.message.externalId,
        reference: entry.message.payload.flight.reference,
        airborneMinutes: entry.message.oooi.airborneMinutes,
        state,
        journalState: event.state,
        flightId: data.applied?.id || null,
        eventId: event.id,
        error: event.state === 'applied' || state === 'duplicate' ? '' : String(data.error || ''),
      });
    }
    const count = (state: string) => results.filter(r => r.state === state).length;
    return Response.json({
      requestId,
      received: results.length,
      applied: count('applied'),
      duplicate: count('duplicate'),
      conflict: count('conflict'),
      invalid: count('invalid'),
      failed: count('failed'),
      pending: count('ready'),
      messages: results,
    });
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : 'تعذر استقبال رسائل OOOI'}, {status: error instanceof AccessError ? error.status : 400});
  }
}

export async function GET() {
  return Response.json({error: 'استقبال OOOI يقبل POST فقط'}, {status: 405});
}
