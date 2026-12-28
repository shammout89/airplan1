// Single source of truth for semantic UI colours used from TypeScript/TSX.
// Values are byte-identical to the ones previously inlined in components, so
// moving a call site to a token cannot change any rendered colour. The CSS
// side keeps its own values in app/globals.css and is counted by
// scripts/design-tokens.mjs; raw hex literals are no longer allowed in
// app/**/*.ts(x) or lib/**/*.ts outside this file.
export const COLORS = {
  /** Secondary text on light surfaces. */
  muted: '#64748b',
  /** Destructive or overdue state. */
  danger: '#b91c1c',
  /** Warning or near-due state. */
  warning: '#b45309',
  /** Compliant or healthy state. */
  success: '#15803d',
  /** High-contrast success marker used by checklist icons. */
  successIndicator: '#16a34a',
  /** Existing translucent separator from the neutral-3 CSS token. */
  borderNeutral3: '#0003',
  /** Inactive / not applicable state. */
  neutral: '#6b7280',
  /** Informational state (in progress). */
  info: '#1e73be',
  /** Body-copy colour on panels. */
  body: '#526b7d',
  /** De-emphasised hint text. */
  hint: '#8a98a4',
  /** Primary brand teal used for chart strokes. */
  brand: '#146a5a',
  /** Brand teal that meets contrast for inline notes. */
  brandText: '#227667',
  /** Text on the warning surface. */
  warningText: '#8a6a1f',
  /** Warning banner background. */
  warningSurface: '#fff6e6',
  /** Warning banner border. */
  warningBorder: '#ecd9b0',
  /** Live/connected indicator dot on status rows. */
  liveDot: '#22c55e',
  /** Success banner background. */
  successSurface: '#ecfdf5',
  /** Success banner border. */
  successBorder: '#a7f3d0',
  /** Text on the success surface. */
  successText: '#065f46',
  /** Hairline divider on panels and modal footers. */
  divider: '#edf1f4',
  /** Pale aircraft certificate group header background. */
  surfaceHeader: '#f1f5f9',
  /** Subtle panel surface. */
  surfaceSubtle: '#f8fafc',
  /** Light structural border. */
  borderSubtle: '#e5e7eb',
  /** Pure white surface. */
  white: '#ffffff',
  /** Strong red used by urgent compliance indicators. */
  dangerStrong: '#dc2626',
  /** Strong amber used by due-soon indicators. */
  warningStrong: '#d97706',
  /** Medium neutral border. */
  borderMedium: '#dddddd',
  /** Light neutral border. */
  borderLight: '#eeeeee',
  /** Colours of the standalone printable report document. */
  print: {
    ink: '#183029',
    rule: '#baccc4',
    head: '#edf4ef',
    border: '#cccccc',
    heading: '#1a365d',
    sealBg: '#f0f0f0',
    muted: '#666666',
  },
} as const;

export type ColorToken = (typeof COLORS)[keyof Omit<typeof COLORS, 'print'>];
export type PrintColorToken = (typeof COLORS.print)[keyof typeof COLORS.print];
