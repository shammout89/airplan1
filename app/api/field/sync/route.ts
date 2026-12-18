import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,scopedAircraftSet} from '../../../../lib/access';
import {requirePermission} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {syncFieldPackets,fieldReports,listFieldDevices} from '../../../../lib/field-sync';
import {readWriteBody} from '../../../../lib/payload';

export const dynamic = 'force-dynamic';

// Offline tablet intake: signed packets captured without connectivity are replayed here.
export async function GET(req: Request) {
  try {
    const a = await access();
    requirePermission(a, 'read');
    const limit = new URL(req.url).searchParams.get('limit');
    const aircraft = (await env.DB!.prepare("SELECT id,json_extract(data,'$.name') AS name FROM records WHERE owner=? AND kind='aircraft' AND json_extract(data,'$.profileStatus')='verified' ORDER BY id").bind(a.scope).all()).results;
    return Response.json({reports: await fieldReports(env.DB!, a, Number(limit) || 100), devices: await listFieldDevices(env.DB!, a), aircraft});
  } catch (error) {
    return failure(error);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    requirePermission(a, 'record_execution');
    const body= await readWriteBody(req);
    lease = await acquireWrite(a, req);
    const allowed = await scopedAircraftSet(a);
    return Response.json(await syncFieldPackets(env.DB!, a, body?.packets, allowed));
  } catch (error) {
    return failure(error);
  } finally {
    await releaseWrite(lease);
  }
}
