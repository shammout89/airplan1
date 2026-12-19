import http from 'node:http';
import { appendFileSync } from 'node:fs';

const url = process.env.SLO_URL || 'http://127.0.0.1:8095/healthz';
const intervalMs = Number(process.env.SLO_INTERVAL_MS || 60000);
const logPath = process.env.SLO_LOG || '/tmp/slo-monitor.log';

function check() {
  const t0 = Date.now();
  const req = http.get(url, (res) => {
    res.resume();
    res.on('end', () => {
      const ms = Date.now() - t0;
      appendFileSync(logPath, `${new Date().toISOString()} status=${res.statusCode} latency_ms=${ms}\n`);
    });
  });
  req.on('error', (e) => {
    appendFileSync(logPath, `${new Date().toISOString()} status=error latency_ms=${Date.now() - t0} error=${e.message}\n`);
  });
  req.setTimeout(10000, () => { req.destroy(); });
}

setInterval(check, intervalMs);
check();
console.log(`SLO monitor started: ${url} every ${intervalMs}ms -> ${logPath}`);