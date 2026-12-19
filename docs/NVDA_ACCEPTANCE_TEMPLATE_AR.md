# NVDA Acceptance — Defects Log and Sign-off

## Scope
- Application: AeroPlan (selfhost) on http://127.0.0.1:8095
- Tool: NVDA (version: ______) + speech viewer enabled
- Browser: ______
- Windows: ______
- Tester: ______
- Date: ______

## Automated baseline (already passed)
- a11y audit: 162 TSX files, 59/59 conditional notices announced, 10 validation messages, 7 toggles expose state, 15 labelled icon-only buttons.
- Result: PASS (static source rules only; no screen-reader check).

## Key screens (6)
1. Dashboard
2. Aircraft (grid + detail)
3. Tasks (list + workflow)
4. Return package
5. Lessor portal
6. Settings (team + policy)

## Defects log

| ID | Screen | Step | Expected | Actual (NVDA speech) | Severity (Blocker/Major/Minor) | Status (Open/Fixed/Verified) | Notes |
|----|--------|------|----------|----------------------|-------------------------------|----------------------------|-------|
| D-001 | | | | | | | |
| D-002 | | | | | | | |
| D-003 | | | | | | | |

## Per-screen checklist

### 1. Dashboard
- [ ] Page title announced on load
- [ ] Landmark regions announced (main, nav)
- [ ] Stat cards readable
- [ ] Action buttons have accessible names
- [ ] Live regions announce status changes
- [ ] No focus traps

### 2. Aircraft (grid + detail)
- [ ] Grid cards reachable by Tab
- [ ] Aircraft name + status announced
- [ ] Filter controls labelled
- [ ] Modal/dialog focus management
- [ ] Error/validation messages announced

### 3. Tasks (list + workflow)
- [ ] Task rows readable
- [ ] Submit/review/approve buttons labelled
- [ ] Status changes announced
- [ ] Form fields have labels
- [ ] Validation errors announced

### 4. Return package
- [ ] Readiness badge announced
- [ ] Blockers list readable
- [ ] Download button labelled
- [ ] Empty states announced

### 5. Lessor portal
- [ ] Token-gated page loads without login
- [ ] Package data readable
- [ ] CSV download button labelled
- [ ] Error messages announced

### 6. Settings (team + policy)
- [ ] Team member table readable
- [ ] Create/invite forms labelled
- [ ] Policy editor controls labelled
- [ ] Save/cancel buttons labelled
- [ ] Confirmation dialogs announced

## Sign-off
- Tester name: ______
- Signature: ______
- Date: ______
- NVDA version: ______
- Windows version: ______
- Browser: ______
- Result: PASS / FAIL (with defect IDs)
- Defects open: ______
- Notes: ______

## Rules
- Do not record a pass if any Blocker is open.
- Attach speech viewer log file path: ______
- Attach screenshot evidence path: ______
EOF
echo done