import { useMemo } from 'react';
import { fleetForecast } from '../../lib/forecast';
import type { Prediction } from '../../lib/forecast';

type Props = {
  lang: 'ar' | 'en';
  aircraft: any[];
  tasks: any[];
  flights: any[];
};

export default function ForecastPanel({ lang, aircraft, tasks, flights }: Props) {
  const isAr = lang !== 'en';
  const preds = useMemo(() => fleetForecast(tasks || [], aircraft || [], flights || [], Date.now(), 90, 8), [tasks, aircraft, flights]);

  if (!preds.length) return null;

  const label = (ar: string, en: string) => (isAr ? ar : en);

  return (
    <section className="panel modulepanel" style={{ marginTop: 16 }}>
      <h3>{label('الاستحقاق المتوقع (تنبؤ)', 'Projected due (forecast)')}</h3>
      <p className="hint" style={{ fontSize: 12, opacity: 0.8 }}>
        {label('تقدير بناءً على متوسط استخدام الطائرة (FH/FC per رحلة). ثقة منخفضة при عينات قليلة.', 'Estimate from average aircraft utilization (FH/FC per flight). Low confidence on small samples.')}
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
              <th>{label('الثقة', 'Confidence')}</th>
            </tr>
          </thead>
          <tbody>
            {preds.map((p: Prediction) => (
              <tr key={p.taskId}>
                <td>{p.taskName}</td>
                <td>{aircraft.find((a: any) => a.id === p.aircraftId)?.data?.name || p.aircraftId}</td>
                <td className="mono">{p.nextDue.hours ?? '—'}</td>
                <td className="mono">{p.remainingFH !== null ? p.remainingFH.toFixed(1) : '—'}</td>
                <td className="mono">{p.estimatedFlights ?? '—'}</td>
                <td>
                  <span className={'badge ' + (p.confidence === 'high' ? 'ok' : p.confidence === 'none' ? 'unknown' : 'soon')}>
                    {p.confidence}
                  </span>
                  {p.overdue && <span className="error-text" style={{ marginInlineStart: 6 }}>⚠</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
