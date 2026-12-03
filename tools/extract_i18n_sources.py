"""Extract every t(lang,'key','Arabic fallback') call site.

Writes tools/_tr/sources.tsv with one row per unique Arabic fallback:
    <fallback>\t<count>\t<keys>\t<files>
Also reports call sites whose third argument is not a literal.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

AR = re.compile(r'[\u0600-\u06FF]')
CALL = re.compile(r"t\(\s*lang\s*,\s*(?P<key>\"[^\"]*\"|'[^']*')\s*,\s*")
STR = re.compile(r'"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\'', re.S)


def unq(lit: str) -> str:
    if lit[0] == '"':
        return json.loads(lit)
    body = lit[1:-1]
    return body.replace("\\'", "'").replace('\\\\', '\\')


def main() -> None:
    rows: dict[str, dict[str, object]] = {}
    no_literal: list[str] = []
    for root in (Path('app'), Path('lib'), Path('components')):
        for path in sorted(root.rglob('*')):
            if path.suffix not in {'.ts', '.tsx'} or not path.is_file():
                continue
            if 'i18n' in path.name:
                continue
            src = path.read_text(encoding='utf-8', errors='replace')
            for m in CALL.finditer(src):
                rest = src[m.end():]
                lit = STR.match(rest)
                if not lit:
                    no_literal.append(f'{path}: {src[m.start():m.start()+90]!r}')
                    continue
                text = unq(lit.group(0))
                if not AR.search(text):
                    continue
                key = unq(m.group('key'))
                row = rows.setdefault(text, {'keys': set(), 'files': set(), 'count': 0})
                row['keys'].add(key)  # type: ignore[union-attr]
                row['files'].add(str(path))  # type: ignore[union-attr]
                row['count'] += 1  # type: ignore[operator]
    out = Path('tools/_tr')
    out.mkdir(exist_ok=True)
    lines = []
    for text in sorted(rows):
        r = rows[text]
        lines.append('\t'.join([text.replace('\t', ' ').replace('\n', ' '),
                                str(r['count']),
                                ','.join(sorted(r['keys'])),  # type: ignore[arg-type]
                                ','.join(sorted(r['files']))]))  # type: ignore[arg-type]
    (out / 'sources.tsv').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'unique fallbacks: {len(rows)}  call sites: {sum(r["count"] for r in rows.values())}')  # type: ignore[arg-type]
    print(f'non-literal third arguments: {len(no_literal)}')
    for item in no_literal[:15]:
        print('  ', item)
    multi = [t for t, r in rows.items() if len(r['keys']) > 1]
    print(f'fallbacks used with more than one key: {len(multi)}')
    for item in multi[:10]:
        print('  ', item[:60], rows[item]['keys'])


if __name__ == '__main__':
    main()
