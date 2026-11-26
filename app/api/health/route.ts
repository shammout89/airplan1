import {env} from 'cloudflare:workers';
import {access,failure,requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {healthTrends} from '../../../lib/health-trends';
export const dynamic='force-dynamic';
export async function GET(req:Request){
  try{
    const a=await access(),u=new URL(req.url),aircraftId=u.searchParams.get('aircraft')||'';
    if(aircraftId)await requireAircraftIdInScope(a,aircraftId);
    const c=await domainContext(env.DB!,a.scope);
    const result=healthTrends(c,{months:u.searchParams.get('months')||undefined,threshold:u.searchParams.get('threshold')||undefined,aircraftId});
    return Response.json(result,{headers:{'Cache-Control':'no-store'}});
  }catch(e){return failure(e)}
}
