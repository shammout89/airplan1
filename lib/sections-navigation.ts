// Recommendation 1: Merge the 27 top-level tabs into ~8 sections with internal tabs.
// Each section is one sidebar entry; its internal tabs render as a tab strip inside the main content area.
// Existing tab values (aircraft, task, program, ...) are preserved — they just live INSIDE a section now.

export interface SectionSpec {
  id: string;
  title: string;
  icon: string; // lucide icon name key in page.tsx navigationIcons
  tabs: string[]; // ordered internal tab keys; empty for standalone sections (dashboard, settings)
  standalone?: boolean; // true = no internal tab strip (dashboard, settings handle their own sub-nav)
}

// The canonical section layout. Tab keys match lib/settings-navigation.ts dailyNavigation + settings.
const SECTION_SPECS: SectionSpec[] = [
  { id: 'dashboard', title: 'لوحة القيادة', icon: 'dashboard', tabs: [], standalone: true },
  // Fleet tab order follows the daily fleet management workflow:
  //   1. الطائرات (aircraft)              — primary fleet list; the entry point
  //   2. الرحلات (usage)                   — record flights that update aircraft counters
  //   3. التوجيهات الإلزامية (ad_directives) — AD/SB compliance per aircraft (regulatory requirement)
  //   4. شهادات الطائرة (aircraft_certificates) — CofA/CofR/Insurance with expiry tracking
  //   5. المكونات (components)             — track all life-limited components (general view)
  //   6. المحركات (powerunits)             — specialized tracking for engines/APU (subset of components)
  // Compliance (AD/SB) and certificates come before physical components because they are
  // regulatory prerequisites — an aircraft must be airworthy (AD-compliant, certificates valid)
  // before component-level maintenance is relevant.
  { id: 'fleet', title: 'الأسطول', icon: 'aircraft', tabs: ['aircraft', 'usage', 'ad_directives', 'aircraft_certificates', 'leasing', 'return_package', 'redelivery_cases', 'repairpools', 'components', 'powerunits'] },
  // Tab order follows the internationally recognized aviation maintenance planning lifecycle
  // (ICAO Doc 9760, FAA AC 120-17, EASA Part-CAMO, ATA MSG-3):
  //   1. برنامج الصيانة (program)   — the approved Maintenance Programme (AMP); the regulatory foundation
  //   2. المهام (task)              — specific task records derived from the programme for individual aircraft
  //   3. توقع الاستحقاقات (forecast) — when tasks become due based on utilisation
  //   4. حزم العمل (packages)        — grouping due tasks into work packages / checks (A-check, C-check …)
  //   5. موارد الصيانة (resources)   — personnel, tools, parts needed to execute the work packages
  { id: 'plan', title: 'خطة الصيانة', icon: 'program', tabs: ['program', 'task', 'forecast', 'fleetplan', 'packages', 'resources'] },
  // Execution & Quality tab order follows the international MRO workflow
  // (TRAX, Ramco, AMOS, Ultramain pattern):
  //   1. سجل التنفيذ (execution)   — what was accomplished (primary view)
  //   2. الأعطال (defects)          — discovered DURING execution (directly related)
  //   3. التصحيحات (corrections)   — fix errors in execution records (secondary action)
  //   4. اختبارات القبول (acceptance) — final quality gate (system-level)
  // The flow: perform → discover issues → correct records → accept quality.
  { id: 'execution', title: 'التنفيذ والجودة', icon: 'execution', tabs: ['execution', 'defects', 'etl', 'fieldwork', 'corrections', 'acceptance'] },
  { id: 'resources', title: 'الموارد والوثائق', icon: 'inventory', tabs: ['inventory', 'documents', 'technical'] },
  { id: 'reports', title: 'التقارير والمتابعة', icon: 'insights', tabs: ['insights', 'reliability', 'notifications'] },
  { id: 'integrations', title: 'التكاملات', icon: 'imports', tabs: ['services', 'imports', 'webhooks'] },
  { id: 'settings', title: 'الإعدادات', icon: 'settings', tabs: [], standalone: true },
];

// Map each tab key to its parent section id.
const TAB_TO_SECTION: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const s of SECTION_SPECS) for (const t of s.tabs) map[t] = s.id;
  // Settings sub-sections all live under 'settings'
  for (const t of ['company', 'policy', 'catalog', 'field', 'team', 'audit', 'recovery']) map[t] = 'settings';
  return map;
})();

export function sectionForTab(tab: string): string {
  // Direct tab → section lookup
  if (TAB_TO_SECTION[tab]) return TAB_TO_SECTION[tab];
  // Settings sub-sections (company, policy, catalog, field, team, audit, recovery)
  if (['company', 'policy', 'catalog', 'field', 'team', 'audit', 'recovery'].includes(tab)) return 'settings';
  // 'settings' tab itself
  if (tab === 'settings') return 'settings';
  // 'dashboard' fallback
  if (tab === 'dashboard') return 'dashboard';
  return 'dashboard';
}

export function sectionSpec(id: string): SectionSpec | undefined {
  return SECTION_SPECS.find(s => s.id === id);
}

// Build the visible section list given the user's permitted tab keys.
// A section appears if at least one of its tabs is permitted (or it's standalone like dashboard).
// Standalone 'settings' appears if permittedSettings() returns any sections.
export function sectionNavigation(permittedKeys: string[], hasSettings: boolean, hasServices: boolean): SectionSpec[] {
  const allowed = new Set(permittedKeys);
  const result: SectionSpec[] = [];
  for (const spec of SECTION_SPECS) {
    if (spec.id === 'dashboard') { result.push(spec); continue; }
    if (spec.id === 'settings') { if (hasSettings) result.push(spec); continue; }
    if (spec.id === 'integrations') {
      // services + imports are conditional; only show the section if at least one is available
      const visible = spec.tabs.filter(t => (t === 'services' ? hasServices : allowed.has(t)));
      if (visible.length) result.push({ ...spec, tabs: visible });
      continue;
    }
    const visible = spec.tabs.filter(t => allowed.has(t));
    if (visible.length) result.push({ ...spec, tabs: visible });
  }
  return result;
}

// Return the tabs that should be visible within a section for this user.
export function visibleSectionTabs(sectionId: string, permittedKeys: string[], hasServices: boolean): string[] {
  const spec = sectionSpec(sectionId);
  if (!spec || spec.standalone) return [];
  const allowed = new Set(permittedKeys);
  return spec.tabs.filter(t => {
    if (t === 'services') return hasServices;
    return allowed.has(t);
  });
}

// Pick the first visible tab in a section, or null if standalone/empty.
export function defaultTabForSection(sectionId: string, permittedKeys: string[], hasSettings: boolean, hasServices: boolean): string | null {
  if (sectionId === 'dashboard') return 'dashboard';
  if (sectionId === 'settings') return 'settings';
  const tabs = visibleSectionTabs(sectionId, permittedKeys, hasServices);
  return tabs[0] ?? null;
}
