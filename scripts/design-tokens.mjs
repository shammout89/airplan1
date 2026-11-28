// Design-token gate (P2 #15).
//
// The palette lives in two places that cannot share a module: TypeScript/TSX
// components import lib/design-tokens.ts, while the stylesheet keeps literal
// colours in app/globals.css. This gate keeps the TypeScript side at zero raw
// hex literals and freezes the stylesheet's ad-hoc palette so it cannot grow
// silently: the value set is pinned by hash and the occurrence count may only
// go down.
//
// Run with `npm run check:tokens`; also executed by tests/design-tokens.test.mjs.
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const TOKEN_FILE = 'lib/design-tokens.ts';
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const IMPORTS_TOKEN = /from\s+['"][^'"]*design-tokens['"]/;

const normalize = (value) => {
  let hex = value.slice(1).toLowerCase();
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  return `#${hex}`;
};

const hashValues = (values) =>
  createHash('sha256').update([...values].sort().join('\n')).digest('hex');

function walk(dir, out = []) {
  for (const entry of readdirSync(path.join(root, dir)).sort()) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const rel = `${dir}/${entry}`;
    if (statSync(path.join(root, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

export function checkDesignTokens() {
  const problems = [];
  const baseline = JSON.parse(read('scripts/design-tokens-baseline.json'));

  const tokens = [...read(TOKEN_FILE).matchAll(/'#([0-9a-f]{6})'/g)].map((m) => m[1]);
  if (tokens.length < 14) problems.push(`${TOKEN_FILE} declares ${tokens.length} tokens, expected at least 14`);
  if (new Set(tokens).size !== tokens.length) problems.push(`${TOKEN_FILE} repeats a colour value across tokens`);

  const sources = [...walk('app'), ...walk('lib')].filter(
    (file) => /\.(ts|tsx)$/.test(file) && file !== TOKEN_FILE,
  );
  let hexOccurrences = 0;
  const filesWithHex = new Set();
  const filesUsingTokens = new Set();
  for (const file of sources) {
    const text = read(file);
    if (IMPORTS_TOKEN.test(text)) filesUsingTokens.add(file);
    for (const match of text.matchAll(HEX)) {
      hexOccurrences += 1;
      filesWithHex.add(file);
      const line = text.slice(0, match.index).split('\n').length;
      problems.push(`${file}:${line} uses the raw colour ${match[0]}; import {COLORS} from lib/design-tokens instead`);
    }
  }

  const css = read('app/globals.css');
  const rootBlock = (/^:root\{[\s\S]*?\}/.exec(css) ?? [''])[0];
  const definitions = new Map();
  for (const match of rootBlock.matchAll(/(--color-[a-z]+-\d+):\s*(#[0-9a-fA-F]{3,8})/g)) {
    if (definitions.has(match[1])) problems.push(`app/globals.css defines ${match[1]} twice`);
    definitions.set(match[1], normalize(match[2]));
  }
  if (definitions.size < 300) problems.push(`app/globals.css declares ${definitions.size} colour tokens, expected the whole 389-value palette`);
  const outsideRoot = css.replace(rootBlock, '');
  for (const match of outsideRoot.matchAll(HEX)) {
    const line = outsideRoot.slice(0, match.index).split('\n').length;
    problems.push(`app/globals.css:${line} still inlines ${match[0]} outside :root; use var(--color-…)`);
  }
  for (const match of css.matchAll(/var\((--color-[a-z]+-\d+)/g)) {
    if (!definitions.has(match[1])) problems.push(`app/globals.css references undefined token ${match[1]}`);
  }
  const cssMatches = css.match(HEX) ?? [];
  const cssValues = new Set(cssMatches.map(normalize));
  if (cssMatches.length > baseline.cssOccurrences) {
    problems.push(`app/globals.css has ${cssMatches.length} hex literals, above the frozen ${baseline.cssOccurrences}`);
  }
  if (cssValues.size !== baseline.cssDistinct) {
    problems.push(`app/globals.css uses ${cssValues.size} distinct colours, frozen baseline is ${baseline.cssDistinct}`);
  }
  const valuesHash = hashValues(cssValues);
  if (valuesHash !== baseline.cssValueSetSha256) {
    problems.push(`app/globals.css colour set changed (${valuesHash.slice(0, 12)} != ${baseline.cssValueSetSha256.slice(0, 12)}); if this is intended, update scripts/design-tokens-baseline.json in the same commit`);
  }

  return {
    problems,
    stats: {
      tokens: tokens.length,
      tsHexOccurrences: hexOccurrences,
      tsFilesWithHex: filesWithHex.size,
      tsFilesUsingTokens: filesUsingTokens.size,
      cssOccurrences: cssMatches.length,
      cssDistinct: cssValues.size,
      cssTokens: definitions.size,
      cssReferences: (css.match(/var\(--color-/g) ?? []).length,
      cssValueSetSha256: valuesHash,
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {problems, stats} = checkDesignTokens();
  if (problems.length) {
    console.error(`Design-token check failed:\n- ${problems.slice(0, 12).join('\n- ')}`);
    if (problems.length > 12) console.error(`- … ${problems.length - 12} more`);
    process.exit(1);
  }
  console.log(
    `design tokens OK: ${stats.tokens} semantic colours imported by ${stats.tsFilesUsingTokens} files, 0 raw hex literals in app/lib TypeScript; ` +
      `app/globals.css uses ${stats.cssTokens} tokens for ${stats.cssReferences} references with ${stats.cssOccurrences} literals left (definitions only)`,
  );
}
