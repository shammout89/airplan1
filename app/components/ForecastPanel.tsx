import { useMemo } from 'react';
import { fleetForecast } from '../../lib/forecast';
import type { Prediction, TaskRow, AircraftRow, FlightRow } from '../../lib/forecast';

type Props = {
  lang: 'ar' | 'en';
  aircraft: AircraftRow[];
  tasks: TaskRow[];
  flights: FlightRow[];
};

export default function ForecastPanel({ lang, aircraft, tasks, flights }: Props) {
  const isAr = lang !== 'en';
  const preds = useMemo(() => fleetForecast(tasks || [], aircraft || [], flights || [], Date.now(), 90, 8), [tasks, aircraft, flights]);

  if (!preds.length) return null;

  const label = (ar: string, en: string) => (isAr ? ar : en);
  const round = (n: number, digits = 0) => {
    const factor = 10 ** digits;
    return Math.round(n * factor) / factor;
  };
  const unitFor = (dim: Prediction['limitingDimension']) =>
    dim === 'hours' ? 'FH' : dim === 'cycles' ? 'FC' : label('رحلة', 'flight');
  const intervalText = (p: Prediction) => {
    const flights = p.estimatedFlightsInterval;
    if (flights && (flights.low !== null || flights.high !== null)) {
      const low = flights.low === null ? '—' : String(round(flights.low));
      const high = flights.high === null ? '∞' : String(round(flights.high));
      return `${label('رحلات', 'flights')} ${low}–${high}`;
    }
    const dates = p.estimatedDueDateInterval;
    if (dates) return `${dates.earliest} — ${dates.latest ?? '∞'}`;
    return '—';
  };
  const explanationText = (p: Prediction) => {
    const e = p.explanation;
    if (!e) return '—';
    const parts = [
      `n=${e.sampleSize}/${e.windowDays}d`,
      `${label('مدى', 'span')} ${e.spanDays}d`,
    ];
    if (e.ratePerDay !== null) parts.push(`${e.ratePerDay} ${unitFor(e.dimension)}/d`);
    if (e.relativeError !== null) parts.push(`±${round(e.relativeError * 100)}%`);
    if (e.assumptions.includes('short-span')) parts.push(label('سجل قصير', 'short span'));
    return parts.join(' · ');
  };

  return (
    <section className="panel modulepanel" style={{ marginTop: 16 }}>
      <h3>{label('الاستحقاق المتوقع (تنبؤ)', 'Projected due (forecast)')}</h3>
      <p className="hint" style={{ fontSize: 12, opacity: 0.8 }}>
        {label(
          'تقدير من متوسط استخدام الطائرة (FH/FC لكل رحلة) خلال 90 يومًا. المدى 95% يعكس تباين العينات فقط ولا يمثل تنبؤًا موسميًا؛ ثقة منخفضة عند العينات القليلة.',
          'Estimate from average aircraft utilization (FH/FC per flight) over 90 days. The 95% range reflects sampling variation only, not seasonal demand; low confidence on small samples.',
        )}
      </p>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>{label('المهمة', 'Task')}</th>
              <th>{label('الطائرة', 'Aircraft')}</th>
              <th>{label('الحد (FH)', 'Due FH')}</th>
              <th>{label('متبقي FH', 'Remaining FH')}</th>
              <th>{label('رحلات متوقعة', 'Est. flights')}</th>
              <th>{label('مدى 95%', '95% range')}</th>
              <th>{label('الثقة', 'Confidence')}</th>
              <th>{label('التفسير', 'Explanation')}</th>
            </tr>
          </thead>
          <tbody>
            {preds.map((p: Prediction) => (
              <tr key={p.taskId}>
                <td>{p.taskName}</td>
                <td>{String((aircraft.find((a: AircraftRow) => a.id === p.aircraftId)?.data as unknown as Record<string,unknown>)?.name || p.aircraftId)}</td>
                <td className="mono">{p.nextDue.hours ?? '—'}</td>
                <td className="mono">{p.remainingFH !== null ? p.remainingFH.toFixed(1) : '—'}</td>
                <td className="mono">
                  {p.estimatedFlights ?? '—'}
                  {p.estimatedDueDate && <small className="mono">{p.estimatedDueDate}</small>}
                </td>
                <td className="mono">{intervalText(p)}</td>
                <td>
                  <span className={'badge ' + (p.confidence === 'high' ? 'ok' : p.confidence === 'none' ? 'unknown' : 'soon')}>
                    {p.confidence}
                  </span>
                  {p.overdue && <span className="error-text" role="alert" style={{ marginInlineStart: 6 }}>⚠</span>}
                </td>
                <td><small className="mono">{explanationText(p)}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
