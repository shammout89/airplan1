import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure} from '../../../../lib/access';
import {requirePermission} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {registerFieldDevice,revokeFieldDevice,listFieldDevices} from '../../../../lib/field-sync';
import {readWriteBody} from '../../../../lib/payload';

export const dynamic = 'force-dynamic';

// A field device is trusted by the fingerprint of its ECDSA P-256 key. Members register
// their own devices; revoking someone else's device requires member administration.
export async function GET() {
  try {
    const a = await access();
    requirePermission(a, 'read');
    return Response.json({devices: await listFieldDevices(env.DB!, a)});
  } catch (error) {
    return failure(error);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    const body: unknown = await readWriteBody(req);
    if (body?.action === 'register') requirePermission(a, 'record_execution');
    else if (body?.action === 'revoke') requirePermission(a, 'read');
    else return Response.json({error: 'إجراء غير صالح'}, {status: 400});
    lease = await acquireWrite(a, req);
    const db = env.DB!;
    if (body.action === 'register') return Response.json({ok: true, ...(await registerFieldDevice(db, a, body))});
    return Response.json(await revokeFieldDevice(db, a, body));
  } catch (error) {
    return failure(error);
  } finally {
    await releaseWrite(lease);
  }
}
