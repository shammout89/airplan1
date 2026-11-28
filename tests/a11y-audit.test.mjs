// Static accessibility checks (P2 #16).
// No browser and no screen reader are involved: this proves structural rules in
// the source, not that the UI is operable or announced correctly at runtime.
import {auditAccessibility} from '../scripts/a11y-audit.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const {problems, stats} = auditAccessibility();
assert.deepEqual(problems, [], `accessibility problems:\n${problems.join('\n')}`);
assert.ok(stats.files >= 100, `only ${stats.files} TSX files scanned`);
assert.equal(stats.clicks - stats.interactiveClicks >= 6, true, 'modal backdrops should be declared role="presentation"');
assert.ok(stats.labels >= 300, `only ${stats.labels} labels found`);
assert.ok(stats.iconButtons >= 8, `only ${stats.iconButtons} icon-only buttons found`);
assert.ok(stats.typedButtons >= 400, `only ${stats.typedButtons} buttons with an explicit type`);
assert.ok(stats.typedButtons > stats.iconButtons, 'every button must declare type, not only the icon-only ones');
assert.ok(stats.validationMessages >= 7, `only ${stats.validationMessages} validation messages found`);
assert.equal(stats.liveNotices, stats.conditionalNotices, 'every conditional notice must be a live region');
assert.ok(stats.conditionalNotices >= 40, `only ${stats.conditionalNotices} conditional notices found`);

// The eslint plugin must stay enabled: the audit above is our own narrower rule
// set, and jsx-a11y covers the rules it does not model.
const eslintConfig = readFileSync(new URL('../eslint.config.mjs', import.meta.url), 'utf8');
assert.match(eslintConfig, /jsxA11y\.flatConfigs\.recommended\.rules/, 'jsx-a11y recommended rules must be applied to app/');
assert.equal((eslintConfig.match(/"jsx-a11y\/[a-z-]+": "off"/g) ?? []).length, 2, 'only the two documented jsx-a11y overrides may be off');

const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
assert.match(layout, /<html[^>]*\slang=/, 'document root must declare lang');
assert.match(layout, /<html[^>]*\sdir=/, 'document root must declare dir');

const damage = readFileSync(new URL('../app/components/DamageMap.tsx', import.meta.url), 'utf8');
assert.match(damage, /onKeyDown=\{placeByKeyboard\}/, 'damage map must keep its keyboard placement handler');
assert.match(damage, /'ArrowLeft'|ArrowLeft:/, 'damage map must keep arrow-key movement');

console.log(
  `${13} accessibility checks passed: ${stats.files} TSX files, ${stats.clicks} click handlers on non-interactive elements ` +
    `(${stats.interactiveClicks} with a keyboard path, ${stats.clicks - stats.interactiveClicks} declared non-interactive), ` +
    `${stats.typedButtons} buttons typed, ${stats.iconButtons} labelled icon-only buttons, ${stats.labels} associated labels, ` +
    `${stats.validationMessages} alert messages, ${stats.liveNotices}/${stats.conditionalNotices} notices announced, lang/dir declared ` +
    '(static source rules; no browser, keyboard or screen-reader test).',
);
