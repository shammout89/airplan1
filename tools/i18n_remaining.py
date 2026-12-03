"""Report Arabic literals/JSX text that i18n_tool.scan() still finds in each file."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path('tools')))
from i18n_tool import scan  # noqa: E402

totals: dict[str, int] = {}
detail: dict[str, list[str]] = {}
for root in (Path('app'), Path('lib'), Path('components')):
    for path in sorted(root.rglob('*')):
        if path.suffix not in {'.ts', '.tsx'} or not path.is_file():
            continue
        if 'i18n' in path.name:
            continue
        items = scan(path.read_text(encoding='utf-8', errors='replace'))
        if items:
            totals[str(path)] = len(items)
            detail[str(path)] = [txt for _, _, txt, _ in items]

print(f'files={len(totals)} literals={sum(totals.values())}')
for name, count in sorted(totals.items(), key=lambda kv: -kv[1]):
    print(f'{count:5d}  {name}')
if len(sys.argv) > 1:
    for name, items in detail.items():
        if sys.argv[1] in name:
            print(f'\n## {name}')
            for item in items:
                print(' -', item)
