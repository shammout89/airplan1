// Rewrites t(lang, key, fallback, {a:String(expr)}) to {a:expr} so t()'s own
// formatter can skip null/undefined/booleans exactly like JSX did.
//
//   node tools/unwrap-string-vars.mjs --dry app/components/X.tsx
//   node tools/unwrap-string-vars.mjs app/components/*.tsx
import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

const dry = process.argv.includes('--dry');
const files = process.argv.slice(2).filter((a) => a !== '--dry');

function processFile(file) {
  const src = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 't' &&
      node.arguments.length === 4 &&
      ts.isObjectLiteralExpression(node.arguments[3])
    ) {
      for (const prop of node.arguments[3].properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        const init = prop.initializer;
        if (
          ts.isCallExpression(init) &&
          ts.isIdentifier(init.expression) &&
          init.expression.text === 'String' &&
          init.arguments.length === 1
        ) {
          edits.push({
            start: init.getStart(sf),
            end: init.end,
            replacement: init.arguments[0].getText(sf),
            sample: prop.getText(sf).slice(0, 80),
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  // Drop edits nested inside another edit: the outer replacement already
  // carries the original text, and shrinking an inner range would shift the
  // outer end offset.
  const outer = edits.filter(
    (edit) => !edits.some((other) => other !== edit && other.start <= edit.start && other.end >= edit.end),
  );
  let out = src;
  for (const edit of outer.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.replacement + out.slice(edit.end);
  }
  if (dry) {
    console.log(`${file}: ${edits.length} vars`);
    for (const edit of edits.slice(0, 4)) console.log('  -', edit.sample, '=>', edit.replacement.slice(0, 80));
  } else {
    writeFileSync(file, out, 'utf8');
    console.log(`${file}: ${edits.length} vars`);
  }
  return edits.length;
}

let total = 0;
for (const file of files) total += processFile(file);
console.log('total vars unwrapped:', total);
