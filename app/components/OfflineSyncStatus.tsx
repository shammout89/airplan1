'use client';
import { useEffect, useState } from 'react';
import { getQueue, retryAll, drainQueue, removeEntry, registerQueueListener, onQueueMessage } from '../../lib/offline-flight-queue';
import { RefreshCw, AlertTriangle, CheckCircle2, X, CloudOff } from 'lucide-react';

type Entry = { id: string; status: string; lastError?: string; attempts: number; body?: any };

export default function OfflineSyncStatus() {
  const [queue, setQueue] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setQueue(await getQueue());
  }

  useEffect(() => {
    refresh();
    const unlisten = registerQueueListener();
    const unsub = onQueueMessage((msg: any) => {
      if (msg && (msg.type === 'QUEUE_CHANGED' || msg.type === 'FLIGHT_POSTED' || msg.type === 'FLIGHT_CONFLICT' || msg.type === 'FLIGHT_FAILED')) {
        refresh();
      }
    });
    const onOnline = () => { drainQueue().then(refresh); };
    window.addEventListener('online', onOnline);
    const t = setInterval(refresh, 10000);
    return () => { unlisten(); unsub(); window.removeEventListener('online', onOnline); clearInterval(t); };
  }, []);

  if (queue.length === 0) return null;

  const pending = queue.filter(e => e.status === 'pending').length;
  const conflicts = queue.filter(e => e.status === 'conflict').length;
  const failed = queue.filter(e => e.status === 'failed').length;

  return (
    <div className="notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <CloudOff size={16} />
      <span>
        طابور المزامنة: {pending} قيد الانتظار
        {conflicts ? ` · ${conflicts} تعارض` : ''}
        {failed ? ` · ${failed} فشل` : ''}
      </span>
      <button type="button" className="secondary" disabled={busy} onClick={async () => { setBusy(true); await retryAll(); await refresh(); setBusy(false); }} style={{ fontSize: 12, padding: '4px 8px' }}>
        <RefreshCw size={12} className={busy ? 'animate-spin' : ''} /> إعادة المحاولة
      </button>
      <button type="button" className="secondary" disabled={busy} onClick={async () => { setBusy(true); await drainQueue(); await refresh(); setBusy(false); }} style={{ fontSize: 12, padding: '4px 8px' }}>
        مزامنة الآن
      </button>
      {queue.filter(e => e.status === 'conflict' || e.status === 'failed').map(e => (
        <span key={e.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
          <AlertTriangle size={12} /> {e.lastError || e.status}
          <button type="button" className="iconbutton" onClick={() => { removeEntry(e.id); refresh(); }} aria-label="remove"><X size={12} /></button>
        </span>
      ))}
    </div>
  );
}
