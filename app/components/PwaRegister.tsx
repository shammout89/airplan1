'use client';
import { useEffect } from 'react';

export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    let refreshing = false;
    const reloadOnce = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    const onControllerChange = () => reloadOnce();
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    const onMessage = (event: MessageEvent) => {
      const data = event.data || {};
      if (data.type !== 'VERSION') return;
      const next = String(data.version || '');
      if (!next) return;
      const prev = window.localStorage.getItem('aeroplan-sw-version');
      window.localStorage.setItem('aeroplan-sw-version', next);
      if (prev && prev !== next) reloadOnce();
    };
    navigator.serviceWorker.addEventListener('message', onMessage);

    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        const activate = (worker: ServiceWorker | null) => {
          if (worker && navigator.serviceWorker.controller) {
            worker.postMessage({ type: 'SKIP_WAITING' });
          }
        };
        activate(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed') activate(worker);
          });
        });
        const check = () =>
          reg
            .update()
            .then(() => {
              activate(reg.waiting);
              if (reg.active) reg.active.postMessage({ type: 'GET_VERSION' });
            })
            .catch(() => {});
        const onFocus = () => check();
        const onVisibility = () => {
          if (document.visibilityState === 'visible') check();
        };
        window.addEventListener('focus', onFocus);
        document.addEventListener('visibilitychange', onVisibility);
        if (reg.active) reg.active.postMessage({ type: 'GET_VERSION' });
        check();
        return () => {
          window.removeEventListener('focus', onFocus);
          document.removeEventListener('visibilitychange', onVisibility);
        };
      })
      .catch(() => {});

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      navigator.serviceWorker.removeEventListener('message', onMessage);
    };
  }, []);
  return null;
}