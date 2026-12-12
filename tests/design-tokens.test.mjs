// Static design-token and palette checks (P2 #15).
// No browser is involved: this proves the source rules, not the rendered look.
import {checkDesignTokens} from '../scripts/design-tokens.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const {problems, stats} = checkDesignTokens();
assert.deepEqual(problems, [], `design-token problems:\n${problems.join('\n')}`);
assert.ok(stats.tokens >= 14, `only ${stats.tokens} tokens`);
assert.equal(stats.tsHexOccurrences, 0, 'raw hex literals remain in app/lib TypeScript');
assert.ok(stats.tsFilesUsingTokens >= 8, `only ${stats.tsFilesUsingTokens} files import COLORS`);
assert.ok(stats.cssOccurrences <= 1000 && stats.cssDistinct > 0, 'stylesheet palette is not readable');
// Duplicate values are allowed after a contrast fix: two tokens may share one
// colour. Every distinct colour must still be defined as a token, and the baseline
// hash pins the exact value set.
assert.ok(stats.cssTokens >= stats.cssDistinct, `every distinct stylesheet colour must be a token (${stats.cssTokens} tokens for ${stats.cssDistinct} values)`);
assert.ok(stats.cssReferences >= 700, `only ${stats.cssReferences} token references`);
assert.equal(stats.cssOccurrences, stats.cssTokens, 'hex literals may exist only as token definitions');
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
assert.equal((css.match(/var\(--color-/g) ?? []).length, stats.cssReferences);
assert.ok(!/#[0-9a-fA-F]{6}\b/.test(css.replace(/^:root\{[\s\S]*?\}/, '')), 'raw hex outside the :root token block');

const tokens = readFileSync(new URL('../lib/design-tokens.ts', import.meta.url), 'utf8');
for (const name of ['muted', 'danger', 'warning', 'success', 'neutral', 'info', 'body', 'hint', 'brand', 'divider']) {
  assert.ok(new RegExp(`\\b${name}:\\s*'#[0-9a-f]{6}'`).test(tokens), `token ${name} is missing`);
}
assert.match(tokens, /print:\s*{[\s\S]*ink: '#183029'/, 'print ink token is missing');

console.log(
  `${12} design-token checks passed: ${stats.tokens} semantic colours, 0 raw hex in app/lib TypeScript, ` +
    `${stats.tsFilesUsingTokens} importing files, stylesheet palette in ${stats.cssTokens} tokens serving ${stats.cssReferences} references ` +
    '(static source rules; no rendered-colour or browser check).',
);
