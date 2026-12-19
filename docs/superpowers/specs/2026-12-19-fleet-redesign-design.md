# Fleet Screen Redesign — Option A

## Intent
Improve the Fleet screen so an operator sees fleet health at a glance, browses aircraft as cards, and reaches advanced planning tools without clutter.

## Scope (Option A)
- Add a KPI summary row above the aircraft grid: registered aircraft, planning-ready, overdue airworthiness review, due soon.
- Keep the aircraft card grid (AircraftGrid) with search + status filter.
- Move AircraftConfiguration and HangarPlanning into collapsible (accordion) panels below the grid, collapsed by default.
- Keep the existing internal tab strip and tab order (aircraft, usage, ad_directives, certificates, leasing, return_package, repairpools, components, powerunits).

## Non-goals
- No change to data model, APIs, permissions, or i18n keys (reuse existing t() keys).
- No master-detail layout (deferred; Option B).
- No new dependencies.

## Approach
- Modify `app/components/AircraftGrid.tsx`: add KPI row computed from `aircraft` prop.
- Modify `app/page.tsx`: wrap the two advanced panels in a `<details>`/accordion.
- No CSS changes beyond existing classes; use inline styles if needed.

## Risks
- KPI "due soon" may need flight/utilisation data not in AircraftGrid props; compute from aircraft airworthiness review date only.
- Accordion default collapsed must not hide required workflow; keep a visible heading.

## Approval
Pending user approval.