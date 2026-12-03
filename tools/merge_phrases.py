"""Merge indexed translation chunks into lib/i18n-phrases.ts (additive).

tools/_tr/todo.tsv holds "<index>\t<arabic fallback>".
tools/_tr/en_*.tsv hold "<index>\t<english>".
Existing phraseBySource entries are kept; conflicting ones are rejected.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

TR = Path('tools/_tr')
PHRASES = Path('lib/i18n-phrases.ts')
START = 'export const phraseBySource: Record<string,string> = {'


def existing() -> dict[str, str]:
    text = PHRASES.read_text(encoding='utf-8')
    body = text.split(START, 1)[1]
    table: dict[str, str] = {}
    for raw, value in re.findall(r'^  ("(?:[^"\\]|\\.)*"): ("(?:[^"\\]|\\.)*"),', body, re.M):
        table[json.loads(raw)] = json.loads(value)
    return table


def main() -> None:
    todo: dict[int, str] = {}
    for line in (TR / 'todo.tsv').read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        index, _, source = line.partition('\t')
        todo[int(index)] = source

    english: dict[int, str] = {}
    for path in sorted(TR.glob('en_*.tsv')):
        for number, line in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
            if not line.strip():
                continue
            index, sep, text = line.partition('\t')
            if not sep or not text.strip():
                raise SystemExit(f'{path}:{number} is not "<index>\\t<english>"')
            key = int(index)
            if key in english and english[key] != text:
                raise SystemExit(f'{path}:{number} contradicts an earlier translation for {key}')
            english[key] = text
    unknown = [k for k in english if k not in todo]
    if unknown:
        raise SystemExit(f'translations for unknown indexes: {unknown[:10]}')
    missing = [k for k in todo if k not in english]

    table = existing()
    conflicts = []
    for index, text in english.items():
        source = todo[index]
        if source in table and table[source] != text:
            conflicts.append(source)
            continue
        table[source] = text
    if conflicts:
        raise SystemExit(f'conflicting translations: {conflicts[:5]}')

    text = PHRASES.read_text(encoding='utf-8')
    head = text.split(START, 1)[0]
    body = ''.join(
        f'  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)},\n'
        for k, v in sorted(table.items())
    )
    PHRASES.write_text(head + START + '\n' + body + '};\n', encoding='utf-8')
    print(f'todo: {len(todo)}  translated now: {len(english)}  table: {len(table)}  missing: {len(missing)}')
    if missing:
        print('first missing indexes:', missing[:20])


if __name__ == '__main__':
    main()
