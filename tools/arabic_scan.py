"""Report Arabic UI text that is not passed through t()/phraseEn.

Heuristic: a line containing Arabic characters and no `t(` call is reported.
Comments are skipped. Output is grouped by file with counts, then the lines.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

AR = re.compile(r'[\u0600-\u06FF]')
ROOTS = [Path('app'), Path('lib'), Path('components')]


def is_comment(line: str) -> bool:
    s = line.strip()
    return s.startswith('//') or s.startswith('/*') or s.startswith('*')


def main() -> int:
    only = sys.argv[1] if len(sys.argv) > 1 else None
    total = 0
    report: dict[str, list[tuple[int, str]]] = {}
    for root in ROOTS:
        for path in sorted(root.rglob('*')):
            if path.suffix not in {'.ts', '.tsx'} or not path.is_file():
                continue
            if 'i18n' in path.name or path.name == 'arabic_scan.py':
                continue
            text = path.read_text(encoding='utf-8', errors='replace')
            hits: list[tuple[int, str]] = []
            for i, line in enumerate(text.splitlines(), 1):
                if not AR.search(line) or is_comment(line):
                    continue
                if 't(' in line or 'phraseEn' in line:
                    continue
                hits.append((i, line.strip()[:160]))
            if hits:
                report[str(path)] = hits
                total += len(hits)
    print(f'files={len(report)} lines={total}')
    for name, hits in sorted(report.items(), key=lambda kv: -len(kv[1])):
        if only and only not in name:
            continue
        print(f'\n## {name} ({len(hits)})')
        for line_no, line in hits:
            print(f'{line_no}: {line}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
