import {env} from 'cloudflare:workers';
import {access,failure,requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {predictiveMaintenanceFlightWindow,predictiveMaintenance} from '../../../lib/predictive-maintenance';
export const dynamic='force-dynamic';
export async function GET(req:Request){
  try{
    const a=await access(),u=new URL(req.url),aircraftId=u.searchParams.get('aircraft')||'';
    if(aircraftId)await requireAircraftIdInScope(a,aircraftId);
    const months=u.searchParams.get('months')||undefined;
    const c=await domainContext(env.DB!,a.scope,{flightsSince:predictiveMaintenanceFlightWindow({months})});
    const result=predictiveMaintenance(c,{months,threshold:u.searchParams.get('threshold')||undefined,aircraftId});
    return Response.json(result,{headers:{'Cache-Control':'no-store'}});
  }catch(e){return failure(e)}
}