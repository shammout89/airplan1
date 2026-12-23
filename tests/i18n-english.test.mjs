// Verifies that every t(lang, key, 'Arabic fallback') call site resolves to a
// non-Arabic string in English mode, and that Arabic mode still returns Arabic.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const AR = /[\u0600-\u06FF]/;
const CALL = /t\(\s*lang\s*,\s*(["'])([^"']*)\1\s*,\s*/g;
const STR = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') || name === 'node_modules') continue;
    const path = join(dir, name);
    const info = statSync(path);
    if (info.isDirectory()) yield* walk(path);
    else if (/\.(ts|tsx)$/.test(name)) yield path;
  }
}

function unquote(literal) {
  if (literal.startsWith('"')) return JSON.parse(literal);
  return literal.slice(1, -1).replaceAll("\\'", "'").replaceAll('\\\\', '\\');
}

const bundle = await build({
  entryPoints: ['lib/i18n.ts'],
  bundle: true,
  format: 'esm',
  write: false,
  platform: 'node',
  logLevel: 'silent',
});
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64');
const { t, sectionLabel, settingsTitle, settingsDescription, tr, loadEnglishPhrases } = await import(moduleUrl);
await loadEnglishPhrases();

const marks = (text) => [...text.matchAll(/\{([a-z])\}/g)].map((m) => m[1]).sort().join('');
const failures = [];
const placeholderFailures = [];
let checked = 0;
const seen = new Set();
for (const dir of ['app', 'lib', 'components']) {
  for (const file of walk(dir)) {
    if (file.includes('i18n')) continue;
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(CALL)) {
      const rest = source.slice(match.index + match[0].length);
      const literal = STR.exec(rest);
      if (!literal) continue;
      const fallback = unquote(literal[0]);
      if (!AR.test(fallback)) continue;
      const key = unquote(match[1] + match[2] + match[1]);
      const id = key + '\u0000' + fallback;
      if (seen.has(id)) continue;
      seen.add(id);
      checked += 1;
      const english = t('en', key, fallback);
      if (AR.test(english)) failures.push(`${file}: ${key} -> ${fallback}`);
      if (english !== fallback && marks(english) !== marks(fallback)) {
        placeholderFailures.push(`${file}: ${fallback} -> ${english}`);
      }
      const arabic = t('ar', key, fallback);
      assert.ok(AR.test(arabic), `${key} must show Arabic text in Arabic mode`);
      if (key.startsWith('p')) assert.equal(arabic, fallback, `${key} must keep its Arabic fallback`);
    }
  }
}

for (const id of ['dashboard', 'fleet', 'plan', 'execution', 'resources', 'reports', 'integrations', 'settings']) {
  const english = sectionLabel('en', id);
  assert.ok(!AR.test(english) && english !== id, `section ${id} must be English, got ${english}`);
  assert.ok(AR.test(sectionLabel('ar', id)), `section ${id} must be Arabic in Arabic mode`);
}
for (const id of ['company', 'policy', 'catalog', 'ingest', 'field', 'team', 'audit', 'recovery']) {
  const title = settingsTitle('en', id);
  const description = settingsDescription('en', id);
  assert.ok(!AR.test(title) && title !== id, `settings ${id} title must be English, got ${title}`);
  assert.ok(description && !AR.test(description), `settings ${id} description must be English`);
  assert.ok(AR.test(settingsTitle('ar', id)), `settings ${id} title must be Arabic in Arabic mode`);
}

assert.equal(tr('en', 'حفظ البيانات'), 'Save data');
assert.equal(tr('ar', 'حفظ البيانات'), 'حفظ البيانات');
assert.equal(tr('en', 'not a translated sentence'), 'not a translated sentence');

assert.deepEqual(failures, [], `untranslated call sites:\n${failures.slice(0, 20).join('\n')}`);
assert.deepEqual(
  placeholderFailures,
  [],
  `translations that lost or added a placeholder:\n${placeholderFailures.slice(0, 20).join('\n')}`,
);
console.log(`i18n english: ${checked} wrapped strings resolve, navigation and settings resolve, ${failures.length} failures`);
