"""Check that every t(lang,'key'...) key used in app/lib has an English value."""
from __future__ import annotations

import re
from pathlib import Path

KEY_CALL = re.compile(r"t\(\s*lang\s*,\s*(['\"])([^'\"]+)\1")
PHRASE = re.compile(r"['\"](p[0-9a-f]{8})['\"]\s*:")
DICT_KEY = re.compile(r"^\s*'([^']+)':", re.M)

phrases = set(PHRASE.findall(Path('lib/i18n-phrases.ts').read_text(encoding='utf-8')))

text = Path('lib/i18n.ts').read_text(encoding='utf-8')
en_part = text.split("  en: {", 1)[1]
en_keys = set(DICT_KEY.findall(en_part))

used: dict[str, set[str]] = {}
for root in (Path('app'), Path('lib'), Path('components')):
    for path in root.rglob('*'):
        if path.suffix not in {'.ts', '.tsx'} or not path.is_file():
            continue
        if 'i18n' in path.name:
            continue
        src = path.read_text(encoding='utf-8', errors='replace')
        for _, key in KEY_CALL.findall(src):
            used.setdefault(key, set()).add(str(path))

missing_phrase = {k: v for k, v in used.items() if k.startswith('p') and k not in phrases}
missing_dict = {k: v for k, v in used.items() if not k.startswith('p') and k not in en_keys}

print(f'used keys: {len(used)}  phraseEn: {len(phrases)}  en dict: {len(en_keys)}')
print(f'p-keys missing from phraseEn: {len(missing_phrase)}')
for k, files in sorted(missing_phrase.items()):
    print('  ', k, sorted(files)[:2])
print(f'named keys missing from en dict: {len(missing_dict)}')
for k, files in sorted(missing_dict.items()):
    print('  ', k, sorted(files)[:2])
