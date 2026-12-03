// Wraps Arabic JSX text (including interpolated values) in t(lang,...) using the
// TypeScript AST so only real JSX text nodes are touched.
//
//   node tools/wrap-jsx-arabic.mjs --dry app/components/X.tsx
//   node tools/wrap-jsx-arabic.mjs app/components/*.tsx
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import ts from 'typescript';

const AR = /[\u0600-\u06FF]/;
const dry = process.argv.includes('--dry');
const files = process.argv.slice(2).filter((a) => a !== '--dry');

function keyOf(text) {
  return 'p' + createHash('sha1').update(text, 'utf8').digest('hex').slice(0, 8);
}

function processFile(file) {
  const src = readFileSync(file, 'utf8');
  if (!/\blang\b/.test(src)) {
    console.log(`skip (no lang in scope): ${file}`);
    return 0;
  }
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  const skipped = [];

  const hasJsx = (node) => {
    let found = false;
    const visit = (n) => {
      if (found) return;
      if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) {
        found = true;
        return;
      }
      ts.forEachChild(n, visit);
    };
    if (node.expression) visit(node.expression);
    return found;
  };
  const isTrivia = (node) =>
    ts.isJsxText(node) ||
    (ts.isJsxExpression(node) && node.expression !== undefined && !hasJsx(node));

  function groupChildren(children) {
    let i = 0;
    while (i < children.length) {
      const first = children[i];
      if (!ts.isJsxText(first) || !AR.test(first.text)) {
        i += 1;
        continue;
      }
      const group = [first];
      let j = i + 1;
      while (j < children.length && isTrivia(children[j])) {
        const next = children[j];
        if (ts.isJsxText(next)) group.push(next);
        else if (ts.isJsxExpression(next)) {
          const text = next.getText(sf);
          if (text.startsWith('{/*')) break;
          if (hasJsx(next)) break;
          group.push(next);
        }
        j += 1;
      }
      handle(group);
      i = j;
    }
  }

  function handle(group) {
    const raw = group.map((n) => (ts.isJsxText(n) ? n.text : `{${n.expression.getText(sf)}}`)).join('');
    if (!AR.test(raw)) return;
    if (/&[a-zA-Z#][a-zA-Z0-9]*;/.test(raw)) {
      skipped.push(raw.trim().slice(0, 60));
      return;
    }
    const lead = raw.slice(0, raw.length - raw.trimStart().length);
    const trailSrc = raw.slice(raw.trimEnd().length);
    const trail = trailSrc ? raw.slice(raw.length - trailSrc.length) : '';
    let fallback = '';
    const vars = [];
    let index = 0;
    for (const node of group) {
      if (ts.isJsxText(node)) {
        fallback += node.text;
      } else {
        const name = String.fromCharCode(97 + index);
        fallback += `{${name}}`;
        vars.push(`${name}:${node.expression.getText(sf)}`);
        index += 1;
      }
    }
    fallback = fallback.trim();
    if (!AR.test(fallback)) return;
    const key = keyOf(fallback);
    const call =
      vars.length === 0
        ? `t(lang,${JSON.stringify(key)},${JSON.stringify(fallback)})`
        : `t(lang,${JSON.stringify(key)},${JSON.stringify(fallback)},{${vars.join(',')}})`;
    const replacement = `${lead === '' ? '' : lead}{${call}}${trail}`;
    const start = group[0].getStart(sf);
    const end = group[group.length - 1].end;
    edits.push({ start, end, replacement, fallback, original: raw.trim().slice(0, 70) });
  }

  function walk(node) {
    if (ts.isJsxElement(node)) groupChildren(node.children);
    else if (ts.isJsxFragment(node)) groupChildren(node.children);
    ts.forEachChild(node, walk);
  }
  walk(sf);

  let out = src;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.replacement + out.slice(edit.end);
  }
  if (dry) {
    console.log(`${file}: ${edits.length} replacements, ${skipped.length} skipped`);
    for (const edit of edits.slice(0, 6)) {
      console.log('  -', edit.original);
      console.log('  +', edit.replacement.slice(0, 140));
    }
    for (const item of skipped.slice(0, 6)) console.log('  ! skipped:', item);
  } else {
    writeFileSync(file, out, 'utf8');
    console.log(`${file}: ${edits.length} replacements, ${skipped.length} skipped`);
  }
  return edits.length;
}

let total = 0;
for (const file of files) total += processFile(file);
console.log('total replacements:', total);
