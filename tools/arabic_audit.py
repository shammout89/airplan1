"""Find Arabic text in app/ that is not inside a t(lang,key,'...') fallback.

Handles JSX text with embedded expressions, which the earlier scanner skipped.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

AR = re.compile(r'[\u0600-\u06FF]')
CALL = re.compile(r"t\(\s*lang\s*,\s*(?:\"[^\"]*\"|'[^']*')\s*,\s*")
STR = re.compile(r'"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\'|`(?:[^`\\]|\\.)*`', re.S)


def literal_spans(src: str):
    spans = []
    for m in STR.finditer(src):
        start = m.start()
        # Skip quotes that are inside JSX text such as an apostrophe in a word:
        # a literal must start right after = { ( , : ? ! & | + return etc.
        before = src[max(0, start - 40):start].rstrip()
        if before and not re.search(r'(=|\(|,|:|\[|\{|\?|&&|\|\||\+|!|=>|return|`|\$\{)$', before):
            continue
        spans.append((start, m.end(), m.group(0)))
    return spans


def comment_spans(src: str):
    """Spans of // and /* */ comments, skipping string literals."""
    literals = [(a, b) for a, b, _ in literal_spans(src)]
    spans = []
    i = 0
    n = len(src)
    while i < n:
        for a, b in literals:
            if a == i:
                i = b
                break
        else:
            if src.startswith('/*', i):
                j = src.find('*/', i + 2)
                j = n if j < 0 else j + 2
                spans.append((i, j))
                i = j
                continue
            if src.startswith('//', i):
                j = src.find('\n', i)
                j = n if j < 0 else j
                spans.append((i, j))
                i = j
                continue
            i += 1
    return spans


def main() -> None:
    total = 0
    report: dict[str, list[str]] = {}
    roots = [Path('app')] if not sys.argv[1:] else [Path(p) for p in sys.argv[1:]]
    for root in roots:
        for path in sorted(root.rglob('*.tsx')):
            src = path.read_text(encoding='utf-8', errors='replace')
            spans = literal_spans(src)
            comments = comment_spans(src)
            fallback_spans = []
            for m in CALL.finditer(src):
                lit = STR.match(src[m.end():]) if m else None
                if lit:
                    fallback_spans.append((m.end(), m.end() + lit.end()))
            hits = []
            for m in re.finditer(r'[\u0600-\u06FF][\u0600-\u06FF\s\u060C\u061B\u061F.,:!()0-9%{}$\-_/]*', src):
                pos = m.start()
                line_no = src.count('\n', 0, pos) + 1
                text = m.group(0).strip()
                if not text:
                    continue
                inside_fallback = any(a <= pos < b for a, b in fallback_spans)
                inside_other_literal = any(a <= pos < b for a, b, _ in spans)
                inside_comment = any(a <= pos < b for a, b in comments)
                if inside_fallback or inside_other_literal or inside_comment:
                    continue
                line_start = src.rfind('\n', 0, pos) + 1
                prefix = src[line_start:pos]
                if prefix.lstrip().startswith(('//', '*', '/*', '{/*')):
                    continue
                tail = src[m.end():m.end() + 3]
                if tail.lstrip().startswith(':'):
                    continue
                hits.append(f'{line_no}: {text[:90]}')
            if hits:
                report[str(path)] = hits
                total += len(hits)
    print(f'files={len(report)} hits={total}')
    for name, hits in sorted(report.items(), key=lambda kv: -len(kv[1])):
        print(f'\n## {name} ({len(hits)})')
        for item in hits[:40]:
            print('  ', item)


if __name__ == '__main__':
    main()
