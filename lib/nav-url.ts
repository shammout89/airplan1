// Recommendation 2: sync the active section/tab/settings-section to the browser URL.
// This gives users shareable links, working back/forward buttons, and bookmarks —
// without requiring a full App Router split (which is Recommendation 5.1).
//
// URL scheme (query params, consistent with the existing ?settings=policy pattern):
//   ?section=fleet&tab=aircraft              → Fleet section, Aircraft tab
//   ?section=settings&settings=policy        → Settings, Policy sub-section
//   ?section=dashboard                       → Dashboard (standalone)
//   (no params)                              → Dashboard (default)
//
// Backward compatibility: a bare ?settings=policy (without section=settings) is still
// accepted on mount and treated as settings/policy.

export interface NavState {
  section: string;
  tab: string;
  settingsSection: string | null;
  settingsTopic?: string | null;
}

const VALID_SECTIONS = ['dashboard', 'fleet', 'plan', 'execution', 'resources', 'reports', 'integrations', 'settings'];
const VALID_SETTINGS_SECTIONS = ['company', 'policy', 'catalog', 'ingest', 'field', 'team', 'audit', 'recovery'];
// 0.60.1 — «المطارات» و«الجهات المصدرة للتوجيهات» لم تعودا قسمين مستقلين؛ الروابط القديمة
// (?settings=airports / ?settings=directive_authorities) تُوجَّه إلى تبويبهما داخل «تهيئة النظام».
// وينطبق ذلك على «مصادر منشورات AD» (?settings=ad_feed_providers).
const LEGACY_SETTINGS_TOPICS: Record<string, string> = { airports: 'airports', directive_authorities: 'directive_authorities', ad_feed_providers: 'ad_feed_providers' };

/** Build the query-string for a given nav state. Returns '' for the default (dashboard, no params). */
export function buildNavUrl(state: NavState): string {
  const params = new URLSearchParams();
  if (state.section && state.section !== 'dashboard') {
    params.set('section', state.section);
  }
  if (state.tab && state.tab !== 'dashboard' && state.tab !== state.section) {
    // Don't emit tab= when it's the same as the section's only tab or equals the section id
    if (state.section === 'settings') {
      // For settings, the tab is always 'settings'; the sub-section goes in ?settings=
      if (state.settingsSection) params.set('settings', state.settingsSection);
    } else {
      params.set('tab', state.tab);
    }
  } else if (state.section === 'settings' && state.settingsSection) {
    params.set('settings', state.settingsSection);
  }
  if (state.section === 'settings' && state.settingsSection === 'field' && state.settingsTopic) {
    params.set('topic', state.settingsTopic);
  }
  const qs = params.toString();
  return qs ? '?' + qs : '';
}

/** Parse the current browser URL into a NavState. Used on mount and on popstate. */
export function parseNavUrl(urlStr: string = typeof window !== 'undefined' ? window.location.href : ''): NavState {
  const u = new URL(urlStr, typeof window !== 'undefined' ? window.location.origin : 'https://app.local');
  const params = u.searchParams;
  const section = params.get('section') || '';
  const tab = params.get('tab') || '';
  const settings = params.get('settings') || '';
  const topic = params.get('topic') || '';

  // Validate section
  const validSection = VALID_SECTIONS.includes(section) ? section : '';
  // Validate settings sub-section (with legacy redirect for the two moved tabs)
  const legacyTopic = LEGACY_SETTINGS_TOPICS[settings] || '';
  const validSettings = VALID_SETTINGS_SECTIONS.includes(settings) ? settings : legacyTopic ? 'field' : '';
  const validTopic = legacyTopic || (validSettings === 'field' ? topic : '');

  // Bare ?settings=policy without section=settings (backward compat)
  if (!validSection && validSettings) {
    return { section: 'settings', tab: 'settings', settingsSection: validSettings, settingsTopic: validTopic || null };
  }

  if (validSection === 'settings') {
    return { section: 'settings', tab: 'settings', settingsSection: validSettings || null, settingsTopic: validTopic || null };
  }

  if (validSection && validSection !== 'dashboard') {
    // If tab is provided and valid-looking, use it; otherwise leave tab empty (caller picks default)
    return { section: validSection, tab: tab || '', settingsSection: null, settingsTopic: null };
  }

  // Default: dashboard
  return { section: 'dashboard', tab: 'dashboard', settingsSection: null, settingsTopic: null };
}

/** Push a new URL without triggering a page reload. */
export function pushNavUrl(state: NavState): void {
  if (typeof window === 'undefined') return;
  const url = buildNavUrl(state);
  const fullUrl = window.location.pathname + url;
  // Avoid pushing duplicate states (same URL)
  if (window.location.pathname + window.location.search === fullUrl) return;
  window.history.pushState({ section: state.section, tab: state.tab, settingsSection: state.settingsSection, settingsTopic: state.settingsTopic ?? null }, '', fullUrl);
}

/** Replace the current URL (used for the initial mount correction without adding a history entry). */
export function replaceNavUrl(state: NavState): void {
  if (typeof window === 'undefined') return;
  const url = buildNavUrl(state);
  window.history.replaceState({ section: state.section, tab: state.tab, settingsSection: state.settingsSection, settingsTopic: state.settingsTopic ?? null }, '', window.location.pathname + url);
}
