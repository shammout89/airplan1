import {fleetStates, aircraftPlanningReady} from './aircraft';

export type AircraftStatusRow = {
  id: string;
  registration: string;
  fleetStatus: string;
  profileStatus: string;
  planningReady: boolean;
  nextAirworthinessReview: string | null;
  airworthinessStatus: 'none' | 'ok' | 'due_soon' | 'overdue';
  hours: number | null;
  cycles: number | null;
};

export function aircraftStatusReport(records: any[], now: string = new Date().toISOString().slice(0, 10)) {
  const aircraft = (records || []).filter((r: any) => r && r.kind === 'aircraft');
  const rows: AircraftStatusRow[] = aircraft.map((r: any) => {
    const d = (r && r.data) || {};
    let planningReady = false;
    try { planningReady = !!aircraftPlanningReady(d); } catch { planningReady = false; }
    const fleetStatus = String(d.fleetStatus || '');
    const next = d.nextAirworthinessReview ? String(d.nextAirworthinessReview) : null;
    let airworthinessStatus: AircraftStatusRow['airworthinessStatus'] = 'none';
    if (next) {
      const days = (Date.parse(next) - Date.parse(now)) / 86400000;
      if (days < 0) airworthinessStatus = 'overdue';
      else if (days <= 30) airworthinessStatus = 'due_soon';
      else airworthinessStatus = 'ok';
    }
    const hours = d.hours === null || d.hours === undefined || d.hours === '' ? null : Number(d.hours);
    const cycles = d.cycles === null || d.cycles === undefined || d.cycles === '' ? null : Number(d.cycles);
    return {
      id: String(r.id),
      registration: String(d.name || r.id),
      fleetStatus,
      profileStatus: String(d.profileStatus || 'draft'),
      planningReady,
      nextAirworthinessReview: next,
      airworthinessStatus,
      hours: Number.isFinite(hours as number) ? hours : null,
      cycles: Number.isFinite(cycles as number) ? cycles : null,
    };
  });

  const byFleetStatus: Record<string, number> = {};
  for (const key of Object.keys(fleetStates)) byFleetStatus[key] = 0;
  byFleetStatus[''] = 0;
  for (const row of rows) {
    if (!(row.fleetStatus in byFleetStatus)) byFleetStatus[row.fleetStatus] = 0;
    byFleetStatus[row.fleetStatus] += 1;
  }

  const summary = {
    total: rows.length,
    byFleetStatus,
    verified: rows.filter((r) => r.profileStatus === 'verified').length,
    draft: rows.filter((r) => r.profileStatus !== 'verified').length,
    planningReady: rows.filter((r) => r.planningReady).length,
    airworthinessOverdue: rows.filter((r) => r.airworthinessStatus === 'overdue').length,
    airworthinessDueSoon: rows.filter((r) => r.airworthinessStatus === 'due_soon').length,
  };

  return { asOf: now, summary, aircraft: rows };
}