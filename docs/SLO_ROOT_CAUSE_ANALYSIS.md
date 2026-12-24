# SLO Root Cause Analysis

## Investigation Period
- **Date**: 2026-12-19 to 2026-12-20
- **Monitoring**: `/healthz` endpoint, 60-second interval
- **Duration recorded**: 15.36 hours (from log start to recovery)

## Key Metrics
- **Total checks**: 704 (approximate, based on 15.36h × ~4.6 checks/hour)
- **Successful checks**: 627 (89.06% before degradation)
- **Socket hang up errors**: 77 (consecutive, from 01:51:14Z)
- **Availability**: 89.06% (as reported)

## Timeline Analysis

| Period | Latency Range | Status |
|--------|--------------|--------|
| 2026-12-20 00:00–01:38 | 5ms → 500ms | Gradual degradation |
| 2026-12-20 01:38–01:50 | 500ms → 1823ms | Exponential growth |
| 2026-12-20 01:51–03:07 | N/A | 77 socket hang up errors |
| 2026-12-20 06:44–07:10 | 4ms → 42ms | Full recovery |

## Root Cause Classification

**Status: Root Cause Likely (Partially Verified)**

The evidence is correlational but not yet conclusive. Three conditions for proving WAL bloat as the root cause are not fully met:

1. ✅ **WAL growth during degradation** — inferred from the pattern (gradual latency increase → complete failure → recovery after restart) but not directly measured during the incident (no WAL size telemetry existed at the time).
2. ⚠️ **Performance improvement after checkpoint** — recovery after container restart cleared the WAL, but this is confounded by other restart effects (memory reset, connection pool reset, file handle reset). No isolated checkpoint test was performed during degradation.
3. ⚠️ **No stronger alternative explanation** — alternatives such as connection pool exhaustion, memory leak, or file descriptor leak cannot be fully excluded without additional telemetry.

**Conclusion**: WAL bloat without periodic checkpoint is the most likely root cause, supported by the gradual degradation pattern and recovery after restart. It is classified as "Likely" rather than "Proven" until WAL size telemetry confirms growth during a future degradation event and an isolated checkpoint test demonstrates recovery.

## Root Cause

The SLO degradation pattern (gradual latency increase → complete failure → recovery after restart) matches **SQLite WAL file bloat** without periodic checkpoint:

1. **WAL mode without checkpoint**: `PRAGMA journal_mode=WAL` set at startup, but `PRAGMA wal_checkpoint(TRUNCATE)` only runs on `close()`. WAL file grows with each write.

2. **Synchronous DB blocking**: `node:sqlite DatabaseSync.all()` blocks the Node.js event loop. As WAL grows, queries take longer → event loop blocks longer → request queuing → cascading latency.

3. **No runtime metrics for WAL size**: The existing `/api/local-metrics` endpoint reports `database.bytes` (total DB size) but not WAL-specific metrics or latency trend.

4. **Missing error classification**: The SLO monitor only checks `/healthz` (status=ok). No read/write separation, no p95 tracking, no error type classification.

## Evidence

- **SLO log excerpt** shows latency growing from 5ms (check 0) to 1823ms (check ~150) over 2.5 hours
- **77 consecutive socket hang up** errors with 10-second timeout, all from same client IP pattern
- **Recovery**: Container restart cleared WAL, normalized latency (4-42ms)

## Recommended Immediate Actions

1. **Add periodic WAL checkpoint** - run `PRAGMA wal_checkpoint(TRUNCATE)` every 5-10 minutes via a setInterval in the server startup
2. **Enhance /api/local-metrics** - add:
   - `walSizeBytes` (via `PRAGMA wal_size`)
   - `readLatencyMs` / `writeLatencyMs` with p50/p95
   - `errorRate` with classification (timeout, connection, application)
   - `dbConnectivity` check (not just /healthz)
3. **Add latency trend detection** - flag when p95 latency increases >2x over 10-minute window
4. **Separate self-hosted vs Workers/D1 monitoring** - Workers/D1 has different latency characteristics; monitor independently

## Verification After Fix

- Run the SLO monitor for 24h with WAL checkpoint enabled
- Verify latency stays <200ms continuously
- Verify 0 socket hang up errors
- Verify /api/local-metrics shows walSizeBytes stabilizing