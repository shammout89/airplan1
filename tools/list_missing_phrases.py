"""Build tools/_tr/todo.tsv from every Arabic fallback that has no English entry."""
from __future__ import annotations

import json
import re
from pathlib import Path

PHRASES = Path('lib/i18n-phrases.ts')
START = 'export const phraseBySource: Record<string,string> = {'


def existing() -> set[str]:
    text = PHRASES.read_text(encoding='utf-8')
    body = text.split(START, 1)[1]
    keys = set()
    for raw in re.findall(r'^  ("(?:[^"\\]|\\.)*"):', body, re.M):
        keys.add(json.loads(raw))
    return keys


def main() -> None:
    have = existing()
    rows = [l.split('\t') for l in Path('tools/_tr/sources.tsv').read_text(encoding='utf-8').splitlines() if l.strip()]
    missing = [r for r in rows if r[0] not in have and any(k.startswith('p') for k in r[2].split(','))]
    Path('tools/_tr/todo.tsv').write_text(
        '\n'.join(f'{i}\t{r[0]}' for i, r in enumerate(missing, 1)) + '\n', encoding='utf-8')
    print(f'existing: {len(have)}  sources: {len(rows)}  missing: {len(missing)}')


if __name__ == '__main__':
    main()
