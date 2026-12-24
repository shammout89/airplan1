# Code Cleanup Phase A — Inventory

## Scope
Initial inventory of code quality issues for gradual, measured cleanup. No behavior changes. No refactoring started yet.

## Lint Baseline
- Errors: 3124
- Warnings: 190
- Files with issues: 164 / 672
- Baseline: 3247 errors / 193 warnings

## Large Files (>500 lines, excluding generated/vendor)
| File | Lines | Notes |
|------|-------|-------|
| app/components/AirworthinessDirectives.tsx | 2049 | Largest component; AD compliance UI |
| lib/fleet-compliance.ts | 847 | Compliance calculation engine |
| lib/acars.ts | 507 | ACARS message parsing/processing |
| app/components/Leasing.tsx | 562 | Leasing UI |
| app/components/TaskTable.tsx | 410 | Task table component |
| selfhost/server.mjs | 418 | Self-hosted gateway |
| lib/lease.ts | 384 | Lease logic |
| lib/forecast.ts | 367 | Forecasting |
| app/api/ingest-tokens/route.ts | 355 | Ingest token API |

## High `any` Usage (top 10)
| File | Count | Notes |
|------|-------|-------|
| app/api/operations/route.ts | 71 | API route with loose typing |
| app/components/AircraftCertificates.tsx | 68 | Component with loose typing |
| lib/program-transition.ts | 67 | Transition logic |
| lib/fleet-compliance.ts | 65 | Compliance engine |
| app/components/Leasing.tsx | 61 | Leasing UI |
| lib/reliability.ts | 61 | Reliability calculations |
| app/components/Configuration.tsx | 55 | Settings UI |
| lib/defects.ts | 49 | Defect management |
| lib/technical.ts | 49 | Technical management |
| lib/approval-policy.ts | 48 | Approval policy engine |

## TypeScript Status
- `tsc --noEmit`: 0 errors (passing)

## Build Status
- `bun run build:docker`: passing
- `bun run build`: passing (framework)

## Recommended Phase B Targets (small, safe batches)
1. **lib/reliability.ts** (61 `any`) — pure calculation functions, easy to type strictly
2. **lib/defects.ts** (49 `any`) — defect data model, clear types
3. **lib/technical.ts** (49 `any`) — technical records, clear types
4. **lib/lease.ts** (384 lines) — lease calculations, well-scoped

## Files NOT to touch (protected)
- lib/i18n.ts, lib/i18n-phrases.ts (generated/translation files)
- selfhost/vendor/* (third-party)
- tests/* (test files, not cleanup targets)
- db/* (schema/migrations)

## Notes
- No refactoring has been started yet.
- All existing tests pass.
- Lint baseline has NOT been raised.
- Next step: Phase B batch 1 targeting lib/reliability.ts type tightening.