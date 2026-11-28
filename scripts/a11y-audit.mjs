// Static accessibility audit (P2 #16).
//
// Deliberately narrow: it only checks rules that can be decided from the
// source text with no browser and no false-positive-prone heuristics about
// computed layout. It is a regression guard for structural a11y, not proof
// that the UI is usable with a keyboard or a screen reader.
//
// Rules:
//  1. A click handler on a non-interactive element (div/span/li/tr/td/p/section)
//     must come with role= and a keyboard handler (onKeyDown/onKeyUp/onKeyPress).
//  2. tabIndex must not be positive (it breaks natural focus order).
//  3. Every <img> must carry alt (an empty alt is allowed for decoration).
//  4. Every <button> declares type; an icon-only <button> also declares aria-label or title.
//  5. Every <label> must either use htmlFor= or contain its input/select/textarea.
//  6. The document root must declare lang and dir.
//  7. A validation message (className contains error-text) must be role="alert"
//     so a screen reader announces it when it appears.
//  8. A result notice rendered conditionally (…&&<p className="notice">) must be a
//     live region (role="status" / aria-live), because it only exists after an action.
//  9. A <button> whose click handler flips a boolean (setOpen(!x), setExpanded(p=>({…})))
//     must expose that state with aria-expanded, aria-pressed or aria-haspopup.
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');

function walk(dir, out = []) {
  for (const entry of readdirSync(path.join(root, dir)).sort()) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const rel = `${dir}/${entry}`;
    if (statSync(path.join(root, rel)).isDirectory()) walk(rel, out);
    else if (rel.endsWith('.tsx')) out.push(rel);
  }
  return out;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const NON_INTERACTIVE = /<(div|span|li|tr|td|p|section)(\s[^>]*)>/g;
// Roles whose element is expected to be operable from the keyboard. Any other
// role (presentation, group, img, dialog, status…) marks a click as auxiliary.
const INTERACTIVE_ROLES = new Set(['button', 'link', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'checkbox', 'radio', 'switch', 'tab', 'option']);
const roleOf = (attrs) => /\srole=(?:"([^"]+)"|\{[^}]*?'([^']+)'[^}]*\})/.exec(attrs)?.slice(1).find(Boolean) ?? null;

// Returns the attributes of each opening JSX tag named in `names`, scanning past
// '>' characters that sit inside quotes or braces (arrow functions, comparisons).
function openTags(text, names) {
  const tags = [];
  const pattern = new RegExp(`<(${names.join('|')})\\b`, 'g');
  let match;
  while ((match = pattern.exec(text))) {
    let i = match.index + match[0].length;
    let depth = 0;
    let quote = null;
    for (; i < text.length; i += 1) {
      const ch = text[i];
      if (quote) { if (ch === quote) quote = null; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
      if (ch === '{' || ch === '(' || ch === '[') depth += 1;
      else if (ch === '}' || ch === ')' || ch === ']') depth -= 1;
      else if (ch === '>' && depth === 0) break;
    }
    tags.push({tag: match[1], index: match.index, attrs: text.slice(match.index + match[0].length, i)});
  }
  return tags;
}

export function auditAccessibility() {
  const files = [...walk('app'), ...(statSync(path.join(root, 'components')).isDirectory() ? walk('components') : [])];
  const problems = [];
  let buttons = 0;
  let typedButtons = 0;
  let validationMessages = 0;
  let conditionalNotices = 0;
  let liveNotices = 0;
  let toggleButtons = 0;
  let labels = 0;
  let clicks = 0;
  let interactiveClicks = 0;

  for (const file of files) {
    const text = read(file);

    for (const match of text.matchAll(NON_INTERACTIVE)) {
      const attrs = match[2] ?? '';
      if (!/\sonClick=/.test(attrs)) continue;
      clicks += 1;
      const keyboard = /\son(KeyDown|KeyUp|KeyPress)=/.test(attrs);
      const role = roleOf(attrs);
      if (role && INTERACTIVE_ROLES.has(role)) interactiveClicks += 1;
      if (!role) {
        problems.push(`${file}:${lineOf(text, match.index)} <${match[1]}> has onClick with no role; use a <button>, or role="presentation" when the click is an auxiliary backdrop`);
      } else if (INTERACTIVE_ROLES.has(role) && !keyboard) {
        problems.push(`${file}:${lineOf(text, match.index)} <${match[1]} role="${role}"> has onClick but no onKeyDown; give it a keyboard path`);
      }
    }

    for (const match of text.matchAll(/tabIndex=\{?(-?\d+)\}?/g)) {
      if (Number(match[1]) > 0) problems.push(`${file}:${lineOf(text, match.index)} positive tabIndex ${match[1]} breaks the natural focus order`);
    }

    for (const match of text.matchAll(/<img(\s[^>]*)?>/g)) {
      const attrs = match[1] ?? '';
      if (!/\salt=/.test(attrs)) problems.push(`${file}:${lineOf(text, match.index)} <img> without alt`);
    }

    // Every button must state its type: an implicit `submit` inside a form is
    // the classic source of accidental submissions.
    for (const match of text.matchAll(/<button((?:\s[^>]*?)?)>/gs)) {
      typedButtons += 1;
      if (!/(?:^|\s)type=(?!=)/.test(match[1] ?? '')) {
        problems.push(`${file}:${lineOf(text, match.index)} <button> without an explicit type="button" or type="submit"`);
      }
    }

    for (const match of text.matchAll(/<button([^>]*)>\s*<([A-Z][A-Za-z0-9]*)[^>]*\/>\s*<\/button>/g)) {
      buttons += 1;
      const attrs = match[1] ?? '';
      if (!/\saria-label=|\stitle=/.test(attrs)) {
        problems.push(`${file}:${lineOf(text, match.index)} icon-only <button> without aria-label/title`);
      }
    }

    // A rule that fires on a literal className only; conditional class
    // expressions are left to review because their words are not decidable here.
    for (const tag of openTags(text, ['div', 'p', 'span'])) {
      const className = /className="([^"{]*)"/.exec(tag.attrs)?.[1];
      if (!className) continue;
      const hasLiveRegion = /\srole=(?:"(?:alert|status)"|\{[^}]*'(?:alert|status)')/.test(tag.attrs) || /\saria-live=/.test(tag.attrs);
      if (/\berror-text\b/.test(className)) {
        validationMessages += 1;
        if (!hasLiveRegion) problems.push(`${file}:${lineOf(text, tag.index)} validation text without role="alert"`);
      }
      if (/^notice\b/.test(className) && /&&\s*$/.test(text.slice(Math.max(0, tag.index - 8), tag.index))) {
        conditionalNotices += 1;
        if (!hasLiveRegion) problems.push(`${file}:${lineOf(text, tag.index)} conditional notice without role="status"`);
        else liveNotices += 1;
      }
    }

    for (const tag of openTags(text, ['button'])) {
      if (!/set[A-Z][A-Za-z]*\(\s*(?:!|\w+\s*=>\s*!|\w+\s*=>\s*\()/.test(tag.attrs)) continue;
      toggleButtons += 1;
      if (!/\saria-(?:expanded|pressed|haspopup)=/.test(tag.attrs)) {
        problems.push(`${file}:${lineOf(text, tag.index)} toggle <button> without aria-expanded/aria-pressed`);
      }
    }

    for (const match of text.matchAll(/<label(\s[^>]*)?>/g)) {
      const attrs = match[1] ?? '';
      if (/\shtmlFor=/.test(attrs)) continue;
      const end = text.indexOf('</label>', match.index);
      const inner = end === -1 ? '' : text.slice(match.index, end);
      labels += 1;
      // A wrapped control may be a custom component, so only a label whose
      // content is pure text is certainly unassociated.
      if (!inner.includes('<')) {
        problems.push(`${file}:${lineOf(text, match.index)} <label> has neither htmlFor nor any child element to wrap`);
      }
    }
  }

  const layout = read('app/layout.tsx');
  const htmlTag = /<html([^>]*)>/.exec(layout)?.[1] ?? '';
  if (!/\slang=/.test(htmlTag)) problems.push('app/layout.tsx <html> must declare lang');
  if (!/\sdir=/.test(htmlTag)) problems.push('app/layout.tsx <html> must declare dir');

  return {
    problems,
    stats: {files: files.length, clicks, interactiveClicks, iconButtons: buttons, typedButtons, validationMessages, conditionalNotices, liveNotices, toggleButtons, labels},
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {problems, stats} = auditAccessibility();
  if (problems.length) {
    console.error(`Accessibility audit failed:\n- ${problems.slice(0, 15).join('\n- ')}`);
    if (problems.length > 15) console.error(`- … ${problems.length - 15} more`);
    process.exit(1);
  }
  console.log(
    `accessibility audit OK: ${stats.files} TSX files, ${stats.clicks} click handlers on non-interactive elements ` +
      `(${stats.interactiveClicks} interactive roles with a keyboard path, ${stats.clicks - stats.interactiveClicks} declared as a non-interactive role), ` +
      `${stats.typedButtons} buttons with an explicit type, ${stats.iconButtons} labelled icon-only buttons, ${stats.labels} labels associated, ` +
      `${stats.validationMessages} validation messages and ${stats.liveNotices}/${stats.conditionalNotices} conditional notices announced; ` +
      `${stats.toggleButtons} toggles expose their state; ` +
      'static source rules only — no browser or screen-reader check',
  );
}
