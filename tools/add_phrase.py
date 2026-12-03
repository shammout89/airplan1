"""Adds <arabic>\\t<english> pairs from sys.argv[1] to phraseBySource (idempotent)."""
import json
import re
import sys
from pathlib import Path

PHRASES = Path('lib/i18n-phrases.ts')
START = 'export const phraseBySource: Record<string,string> = {'
KEY = re.compile(r'^  ("(?:[^"\\]|\\.)*"):', re.M)


def main() -> None:
    pairs = []
    for line in Path(sys.argv[1]).read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        arabic, sep, english = line.partition('\t')
        if not sep:
            raise SystemExit(f'line is not "<arabic>\\t<english>": {line[:40]}')
        pairs.append((arabic, english))

    text = PHRASES.read_text(encoding='utf-8')
    head, body = text.split(START, 1)
    if not body.rstrip().endswith('};'):
        raise SystemExit('phraseBySource no longer ends with "};"')
    existing = {json.loads(raw) for raw in KEY.findall(body)}
    additions = ''.join(
        f'  {json.dumps(arabic, ensure_ascii=False)}: {json.dumps(english, ensure_ascii=False)},\n'
        for arabic, english in pairs if arabic not in existing
    )
    cut = body.rstrip().rfind('};')
    updated = body[:cut] + additions + body[cut:]
    PHRASES.write_text(head + START + updated, encoding='utf-8')
    added = [arabic for arabic, _ in pairs if arabic not in existing]
    print(f'added {len(added)}, already present {len(pairs) - len(added)}')
    for item in added:
        print('  +', item[:60])


if __name__ == '__main__':
    main()
