import json, re, sys

# Read translations
with open('scripts/translations.json', 'r', encoding='utf-8') as f:
    translations = json.load(f)

# Read current phraseBySource
with open('lib/i18n-phrases.ts', 'r', encoding='utf-8', errors='replace') as f:
    content = f.read()

m = re.search(r'export const phraseBySource: Record<string,string> = \{(.*?)\n\}', content, re.DOTALL)
if not m:
    print("phraseBySource not found!")
    sys.exit(1)

current_block = m.group(1)

# Find existing keys
existing_keys = set(re.findall(r'"([^"]+)":', current_block))

# Add new entries
new_entries = []
added = 0
for key, val in translations.items():
    if key not in existing_keys:
        new_entries.append(f'  {json.dumps(key, ensure_ascii=False)}: {json.dumps(val, ensure_ascii=False)},')
        added += 1

# Insert before the closing brace
last_brace = current_block.rfind('}')
if last_brace >= 0:
    new_block = current_block[:last_brace] + '\n' + '\n'.join(new_entries) + '\n' + current_block[last_brace:]
else:
    new_block = current_block + '\n' + '\n'.join(new_entries) + '\n'

# Replace in content
new_content = content.replace(current_block, new_block)

with open('lib/i18n-phrases.ts', 'w', encoding='utf-8', errors='replace') as f:
    f.write(new_content)

print(f'Added {added} new phrases to phraseBySource')
print(f'Total entries: {len(existing_keys) + added}')
PYEOF