import {env} from 'cloudflare:workers';
import {access,failure,requireAircraftIdInScope} from '../../../lib/access';
import {domainContext} from '../../../lib/domain';
import {observedWindowStart,simulateFleet} from '../../../lib/fleet-simulation';
export const dynamic='force-dynamic';
export async function GET(req:Request){
  try{
    const a=await access(),u=new URL(req.url),aircraftId=u.searchParams.get('aircraft')||'';
    if(aircraftId)await requireAircraftIdInScope(a,aircraftId);
    const c=await domainContext(env.DB!,a.scope,{flightsSince:observedWindowStart()});
    const lang=u.searchParams.get('lang')==='en'?'en':'ar';
    const result=simulateFleet(c,{
      years:u.searchParams.get('years')||undefined,
      hoursPerMonth:u.searchParams.get('hoursPerMonth')||undefined,
      cyclesPerMonth:u.searchParams.get('cyclesPerMonth')||undefined,
      capacityManHours:u.searchParams.get('capacityManHours')||undefined,
      aircraftId
    },undefined,lang);
    return Response.json(result,{headers:{'Cache-Control':'no-store'}});
  }catch(e){return failure(e)}
}
