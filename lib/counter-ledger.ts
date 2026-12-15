// 0.57.0 — ledger versioning: counters as-of a point in time.
// Approved corrections that touch usage are stored as immutable deltas keyed by their
// effective date, so balances can be reconstructed for any past instant without
// rewriting earlier flights.
export interface CounterVersion{effectiveAsOf:string;deltaHours:number;deltaCycles:number}
const round6=(n:number)=>Math.round(n*1e6)/1e6;
export function counterAt(opening:{hours:number;cycles:number}|null,flights:Record<string,unknown>[],overrides:Map<string,Record<string,unknown>>,versions:CounterVersion[],at:string){
  const t=Date.parse(at);
  if(!Number.isFinite(t))throw Error('تاريخ إعادة بناء العدادات غير صالح');
  let hours=Number(opening?.hours||0),cycles=Number(opening?.cycles||0);
  for(const f of flights){
    const data=overrides.get(String(f.id))||(f.data as Record<string,unknown>)||{};
    const dep=Date.parse(String(f.departure||data.departure||''));
    if(!Number.isFinite(dep)||dep>t)continue;
    hours+=Number(data.durationMinutes||0)/60;
    cycles+=Number(data.cycles||0);
  }
  for(const v of versions){
    const eff=Date.parse(v.effectiveAsOf);
    if(!Number.isFinite(eff)||eff>t)continue;
    hours+=Number(v.deltaHours||0);
    cycles+=Number(v.deltaCycles||0);
  }
  return {hours:round6(hours),cycles:round6(cycles)};
}

// Component counters (TSN/CSN) have no per-flight accrual, so the as-of balance is the
// latest approved snapshot at or before the date, otherwise today's value rolled back by
// the deltas of corrections that took effect after it.
export function componentAt(current:{hours:number;cycles:number},versions:Record<string,unknown>[],at:string){
  const t=Date.parse(at);
  if(!Number.isFinite(t))throw Error('تاريخ إعادة بناء العدادات غير صالح');
  const ordered=versions.filter(v=>Number.isFinite(Date.parse(String(v.effective_as_of||v.effectiveAsOf)))).sort((a,b)=>String(a.effective_as_of||a.effectiveAsOf).localeCompare(String(b.effective_as_of||b.effectiveAsOf)));
  let latest:Record<string,unknown>|null=null;
  for(const v of ordered){const eff=Date.parse(String(v.effective_as_of||v.effectiveAsOf));if(eff<=t)latest=v;}
  if(latest&&latest.hours_after!=null)return {hours:round6(Number(latest.hours_after)),cycles:round6(Number(latest.cycles_after||0))};
  let hours=Number(current.hours||0),cycles=Number(current.cycles||0);
  for(const v of ordered){const eff=Date.parse(String(v.effective_as_of||v.effectiveAsOf));if(eff>t){hours-=Number(v.delta_hours||v.deltaHours||0);cycles-=Number(v.delta_cycles||v.deltaCycles||0);}}
  return {hours:round6(hours),cycles:round6(cycles)};
}
