import {melReadiness} from './mel';
import {adEffectivity, complianceForecast, adMatrixSummary, certificateStatus} from './fleet-compliance';
import {leaseBillingSummary} from './lease-billing';
import {componentReservePortfolio} from './component-reserve';
import {programToday} from './program';

// P0-4: single read source for dashboard KPIs. Every KPI is derived from the
// existing records/deferrals/AD/certificate/invoice data; when the source has no
// data the KPI reports available:false and null values (the UI shows «لا بيانات»).

const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

export function buildDashboard(c: any, {allowed, days = 30, at = new Date().toISOString()}: any = {}) {
  const planes = (c.records || []).filter((p: any) => p.kind === 'aircraft' && (!allowed || allowed.has(p.id)));
  const planeIds = new Set(planes.map((p: any) => p.id));
  const nameOf = (id: string) => planes.find((p: any) => p.id === id)?.data?.name || '';
  const items = c.items || [];
  const today = programToday();

  // Fleet readiness and deferred defects share melReadiness (same blocking statuses as flight warnings).
  const readiness = melReadiness(c, {allowed, at});
  const fleetReadiness = {
    available: planes.length > 0,
    total: planes.length,
    airworthy: readiness.summary.airworthy,
    deferred: readiness.summary.deferred,
    grounded: readiness.summary.grounded,
  };
  const defectItems = readiness.aircraft.flatMap((r: any) => r.items.map((x: any) => ({...x, aircraftId: r.aircraftId, registration: r.registration})));
  const deferredList = defectItems.filter((x: any) => ['within', 'soon'].includes(x.status));
  const overdueList = defectItems.filter((x: any) => x.status === 'overdue');
  const dueDates = deferredList.map((x: any) => x.dueAt).filter(Boolean).sort();
  const deferredDefects = {
    available: planes.length > 0,
    deferred: deferredList.length,
    overdue: overdueList.length,
    nearestDueAt: dueDates[0] || null,
  };

  // AD accuracy from active directives, effectivity and compliance forecast.
  const directives = items.filter((r: any) => r.kind === 'ad_directive' && r.state === 'active');
  const compliance = items.filter((r: any) => r.kind === 'ad_compliance');
  const matrix = directives.map((directive: any) => ({
    directive,
    aircraft: planes.filter((p: any) => adEffectivity(directive, p).applicable).map((p: any) => {
      const row = compliance.find((x: any) => x.data?.directiveId === directive.id && x.data?.aircraftId === p.id);
      return {compliance: row ? {status: row.data.status} : null, forecast: complianceForecast(directive, row?.data || null, today, p)};
    }),
  }));
  const ad = adMatrixSummary(matrix);
  const applicable = ad.total - ad.notApplicable;
  const adAccuracy = {
    available: applicable > 0,
    applicable,
    compliant: ad.compliant,
    overdue: ad.overdue,
    dueSoon: ad.dueSoon,
    pending: ad.pending,
    accuracyPct: applicable > 0 ? round((ad.compliant / applicable) * 100, 1) : null,
  };

  // Certificates near expiry (certificateStatus uses the current UTC day and its 30-day window).
  const certs = items.filter((r: any) => r.kind === 'aircraft_certificate' && planeIds.has(String(r.data?.aircraftId || '')));
  const certRows = certs.map((r: any) => ({
    id: r.id,
    aircraftId: r.data.aircraftId,
    registration: nameOf(r.data.aircraftId),
    type: r.data.certificateType || '',
    number: r.data.certificateNumber || '',
    expiryDate: r.data.expiryDate || '',
    status: certificateStatus(String(r.data?.expiryDate || '')).id,
  }));
  const expired = certRows.filter((r: any) => r.status === 'expired').sort((a: any, b: any) => a.expiryDate.localeCompare(b.expiryDate));
  const expiringSoon = certRows.filter((r: any) => r.status === 'expiring_soon').sort((a: any, b: any) => a.expiryDate.localeCompare(b.expiryDate));
  const certificates = {
    available: certRows.length > 0,
    total: certRows.length,
    expiringSoon: expiringSoon.length,
    expired: expired.length,
    items: [...expired, ...expiringSoon],
  };

  // Utilization over the requested window from logged flights.
  const windowDays = Math.min(365, Math.max(1, Math.trunc(Number(days) || 30)));
  const to = at;
  const from = new Date(Date.parse(at) - windowDays * 86400000).toISOString();
  const flights = (c.flights || []).filter((f: any) => planeIds.has(f.aircraft_id) && typeof f.data?.departure === 'string' && f.data.departure >= from && f.data.departure <= to);
  let totalHours = 0, totalCycles = 0;
  const perDay = new Map<string, {date: string; hours: number; cycles: number; flights: number}>();
  for (const f of flights) {
    const h = (Number(f.data.durationMinutes) || 0) / 60, cy = Number(f.data.cycles) || 0;
    totalHours += h;
    totalCycles += cy;
    const date = String(f.data.departure).slice(0, 10);
    const day = perDay.get(date) || {date, hours: 0, cycles: 0, flights: 0};
    day.hours = round(day.hours + h, 3);
    day.cycles = round(day.cycles + cy, 3);
    day.flights += 1;
    perDay.set(date, day);
  }
  const utilization = {
    available: flights.length > 0,
    windowDays,
    from,
    to,
    flights: flights.length,
    hours: flights.length ? round(totalHours, 2) : null,
    cycles: flights.length ? round(totalCycles, 2) : null,
    series: [...perDay.values()].sort((a: any, b: any) => a.date.localeCompare(b.date)),
  };

  // Estimated costs from approved lease invoices and approved component reserve accruals.
  const invoices = items.filter((r: any) => r.kind === 'lease_invoice' && planeIds.has(String(r.data?.aircraftId || '')));
  const billing = leaseBillingSummary(invoices, Date.parse(at));
  const reserves = items.filter((r: any) => r.kind === 'component_reserve' && planeIds.has(String(r.data?.aircraftId || '')));
  const reservePortfolio = componentReservePortfolio(reserves, c, Date.parse(at));
  const hasInvoices = billing.invoices.length > 0;
  const estimatedCosts = {
    available: hasInvoices || (reservePortfolio.items || []).length > 0,
    currency: invoices[0]?.data?.currency || 'USD',
    invoiced: hasInvoices ? billing.totals.invoiced : null,
    outstanding: hasInvoices ? billing.totals.outstanding : null,
    reserveAccrued: reservePortfolio.totals.accrued,
  };

  // Aggregated alerts for the accessible live region.
  const alerts: any[] = [];
  for (const r of readiness.aircraft) if (r.status === 'grounded') alerts.push({id: 'grounded:' + r.aircraftId, severity: 'critical', category: 'grounded', aircraftId: r.aircraftId, registration: r.registration, count: r.openDefects, href: '/?tab=defects'});
  for (const d of overdueList) alerts.push({id: 'overdue:' + d.defectId, severity: 'critical', category: 'overdueDefect', defectId: d.defectId, registration: d.registration, title: d.title, dueAt: d.dueAt, href: '/?tab=defects'});
  for (const cert of expired) alerts.push({id: 'cert-expired:' + cert.id, severity: 'critical', category: 'expiredCert', registration: cert.registration, type: cert.type, expiryDate: cert.expiryDate, href: '/?tab=aircraft_certificates'});
  for (const cert of expiringSoon) alerts.push({id: 'cert-soon:' + cert.id, severity: 'warning', category: 'expiringCert', registration: cert.registration, type: cert.type, expiryDate: cert.expiryDate, href: '/?tab=aircraft_certificates'});
  if (adAccuracy.overdue > 0) alerts.push({id: 'ad:overdue', severity: 'critical', category: 'adOverdue', count: adAccuracy.overdue, href: '/?tab=ad_directives'});
  if (adAccuracy.dueSoon > 0) alerts.push({id: 'ad:soon', severity: 'warning', category: 'adDueSoon', count: adAccuracy.dueSoon, href: '/?tab=ad_directives'});
  if (adAccuracy.pending > 0) alerts.push({id: 'ad:pending', severity: 'warning', category: 'adPending', count: adAccuracy.pending, href: '/?tab=ad_directives'});

  return {
    generatedAt: at,
    today,
    windowDays,
    kpis: {fleetReadiness, adAccuracy, certificates, deferredDefects, utilization, estimatedCosts},
    alerts,
  };
}
