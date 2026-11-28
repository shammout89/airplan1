import { env } from 'cloudflare:workers';
import { access, failure, requirePermission } from '../../../lib/access';
import { parseAcarsMessage, ingestAcarsMessage, getAcarsStream, generateSimulatedTelegram } from '../../../lib/acars';
import { acquireWrite, releaseWrite } from '../../../lib/write-gate';
import { readWriteBody } from '../../../lib/payload';

export const dynamic = 'force-dynamic';

interface AcarsRequestBody {
  action?: string;
  departureIso?: string;
  registration?: string;
  flightNumber?: string;
  from?: string;
  to?: string;
  durationMinutes?: number | string;
  fuelOnBoardKg?: number;
  autoIngest?: boolean;
  autoPost?: boolean;
  defectAutoException?: boolean;
  text?: string;
  telegram?: string;
  message?: string;
  [key: string]: unknown;
}

export async function GET(req?: Request) {
  try {
    const a = await access();
    const db = env.DB!;
    const url = new URL(req?.url || 'https://local/api/acars');
    const limit = Math.max(1, Math.min(100, Math.floor(Number(url.searchParams.get('limit')) || 50)));

    const stream = await getAcarsStream(db, a.scope, limit);

    // Calculate live telemetry statistics
    const stats = {
      totalMessages: stream.length,
      postedCount: stream.filter((s) => s.state === 'applied' || s.data?.status === 'posted').length,
      rejectedCount: stream.filter((s) => s.state === 'rejected' || s.data?.status === 'rejected').length,
      activeFeed: true,
      automationMode: '100%_AUTOMATIC_LIVE_OOOI',
    };

    return Response.json({
      ok: true,
      stats,
      stream,
      webhookEndpoint: '/api/acars',
      supportedFormats: ['ARINC 620 Text', 'FlightAware JSON Telemetry', 'ADS-B Live OOOI'],
    });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    const a = await access();
    requirePermission(a, 'log_usage');
    const db = env.DB!;
    lease = await acquireWrite(a, req);

    const contentType = req.headers.get('content-type') || '';
    let body: AcarsRequestBody;

    if (contentType.includes('text/plain')) {
      const rawText = await req.text();
      body = { text: rawText };
    } else {
      try {
        body = (await readWriteBody(req)) as AcarsRequestBody;
      } catch (error) {
        // A malformed JSON body keeps its previous tolerant behaviour; an
        // oversized payload must still surface its 413.
        if ((error as { status?: number })?.status) throw error;
        body = {};
      }
    }

    // Action: Generate simulated telegram
    if (body.action === 'simulate') {
      // Compute effective departure ISO — always use a past departure if not specified
      const effectiveDepartureIso: string | undefined = body.departureIso
        ? new Date(body.departureIso).toISOString()
        : undefined;

      const telegram = generateSimulatedTelegram({
        registration: body.registration || 'JY-AYC',
        flightNumber: body.flightNumber || 'RJ101',
        from: body.from || 'AMM',
        to: body.to || 'DXB',
        durationMinutes: Number(body.durationMinutes) || 145,
        departureIso: effectiveDepartureIso,
        fuelOnBoardKg: body.fuelOnBoardKg,
      });

      if (body.autoIngest !== false) {
        // Parse with the actual departure date as the reference so HHMM is
        // resolved to the same calendar date the departure occurred on —
        // critical when replaying historical telegrams.
        const refDate = effectiveDepartureIso || new Date().toISOString();
        const parsed = parseAcarsMessage(telegram, refDate);
        const result = await ingestAcarsMessage(db, a, parsed, {
          autoPost: true,
          defectAutoException: true,
        });
        return Response.json({
          ok: result.ok,
          telegram,
          result,
        });
      }

      return Response.json({ ok: true, telegram });
    }

    // Process real ACARS message (either text or JSON payload)
    const messageInput: string | Record<string, unknown> = body.text || body.telegram || body.message || (body as Record<string, unknown>);
    const parsed = parseAcarsMessage(messageInput);

    const result = await ingestAcarsMessage(db, a, parsed, {
      autoPost: body.autoPost !== false,
      defectAutoException: body.defectAutoException !== false,
    });

    return Response.json(result, { status: result.ok ? 200 : 400 });
  } catch (e) {
    return failure(e);
  } finally {
    if (lease) await releaseWrite(lease);
  }
}
