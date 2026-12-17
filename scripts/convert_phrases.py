import re, json, hashlib, glob, sys

# Step 1: Extract unique Arabic phrases from all Leasing files
all_texts = {}  # arabic_text -> key
files = glob.glob('app/components/Leasing*.tsx')
for fpath in files:
    with open(fpath, 'r', encoding='utf-8', errors='replace') as f:
        content = f.read()
    matches = re.findall(r'tr\(lang, "([^"]+)"\)', content)
    for m in matches:
        if m not in all_texts:
            key = 'p' + hashlib.sha1(m.encode('utf-8')).hexdigest()[:8]
            all_texts[m] = key

# Step 2: Define English translations for each Arabic phrase
english_translations = {
    "بلا سقوف": "No caps",
    "ظ†ظˆط¹ ط§ظ„ط¥ظٹط¬ط§ط±": "Lease type",
    "يلزم اعتماد العقد للحساب": "Contract approval required for calculation",
    "ط­ط°ظپ ط§ظ„ط¨ظ†ط¯": "Delete item",
    "حد الإرجاع — الدورات": "Redelivery limit — cycles",
    "زمن الطيران المسجل داخل النافذة": "Flight time recorded within window",
    "اتركه فارغًا قبل وصول الائتمان": "Leave empty before credit arrival",
    "طھظڈط³طھط®ط¯ظ… ظ„ظ„طھظˆظ‚ط¹ ط¹ظ†ط¯ظ…ط§ ظ„ط§ ظٹظˆط¬ط¯ ط³ط¬ظ„ ط±ط­ظ„ط§طھ ظƒط§ظپظچ.": "Used for forecast when no flight log exists.",
    "طھط¹ط¯ظٹظ„ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط±": "New lease contract",
    "ط§ط¦طھظ…ط§ظ† ظ…ظپطھظˆط­": "Refresh",
    "فترة التسوية": "Settlement period",
    "ط§ط³طھط¨ط¯ط§ظ„ ": "Replace",
    "إجراء": "Action",
    "ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظ„ظ„ط¨ظ†ط¯": "Opening balance for item",
    "الاحتياطي المستحق": "Reserve due",
    "ظƒظ„ ط§ظ„ط¹ظ‚ظˆط¯": "All contracts",
    "ط¥ط¶ط§ظپط© ط¨ظ†ط¯": "Add item",
    "ط§ظ„طھظˆظ‚ط¹ ط­طھظ‰ طھط§ط±ظٹط® ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ….": "Forecast until redelivery date.",
    "ط؛ظٹط± ظ…ط³ط¬ظ„": "Not recorded",
    "ط¥ط؛ظ„ط§ظ‚": "Cancel",
    "ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„ط³ط§ط±ظٹ ط¹ظ„ظ‰ ط§ظ„ط·ط§ط¦ط±ط© ظˆظ‚طھ ط§ظ„طھط³ظ„ظٹظ….": "Program running on the aircraft and delivery time.",
    "تسوية احتياطي الصيانة مع كشف المؤجر": "Settle maintenance reserve with lessor statement",
    "كيلوبايت": "KB",
    " — ظ…ط¹ط·ظ‘ظ„ط© ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ": " — disabled in settings",
    "بلا سقف": "No cap",
    "نافذة التراكم": "Accrual window",
    "ط¥ط²ط§ظ„ط© ط§ظ„ظ…ط±ظپظ‚": "Remove attachment",
    "ظ„ط§ طھظˆظ‚ط¹ ظ…طھط§ط­": "No forecast available",
    "ط§ظ„ط³ظ‚ظپ (0 = ط¨ظ„ط§ ط³ظ‚ظپ)": "Cap (0 = no cap)",
    "متبقٍ للإرجاع": "Remaining to redelivery",
    "ط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط©": "Save draft",
    "ظ†ط§ظپط°ط© ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…طھظˆظ‚ط¹": "Lease and utilization window",
    "رحلات مسجلة": "Recorded flights",
    "ط¥ط´ط¹ط§ط± ط¥ط±ط¬ط§ط¹ ظ…ظپطھظˆط­": "Open return notice",
    "ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…ط¤ط¬ط±ط©": "Lessor entity",
    "ظ…ط±ظپظ‚ط§طھ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط± — طھطµظ†ظٹظپط§طھ ظ…ظڈط¹ط±ظ‘ظپط©": "Lease contract attachments — identified categories",
    "ظ„ط§ طھظˆط¬ط¯ ط¬ظ‡ط§طھ ظ…ط¤ط¬ط±ط© ظ…ظپط¹ظ‘ظ„ط© ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھط› ظپط¹ظ‘ظ„ ط¬ظ‡ط© ظ…ظ† آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ… â†گ ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…ط¤ط¬ط±ط©آ» ظ‚ط¨ظ„ ط¥ظ†ط´ط§ط، ط¹ظ‚ط¯ ط¬ط¯ظٹط¯.": "No active lessor entities in settings; enable one from Settings → System setup → Lessor entities before creating a new contract.",
    "الاستحقاق": "Accrual",
    "ط­ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ… — ط³ط§ط¹ط§طھ ط§ظ„ط·ط§ط¦ط±ط©": "Redelivery limit — aircraft cycles",
    "ظ„ط§ ظƒط´ظˆظپ ظ…ط¹ظ„ظ‚ط©": "No pending statement",
    "المعدل": "Rate",
    "ظ„ط§ ط¹ظ‚ظˆط¯ ط³ط§ط±ظٹط©": "No active contracts",
    "الفترة": "Period",
    "ط§ظ±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظٹظ…ط«ظ„ طھط±ط§ظƒظ…ظ‹ط§ ط£ظڈط¯ط®ظ„ ظٹط¯ظˆظٹظ‹ط§.": "Opening balance represents a previous accrual entered manually.",
    "تفاصيل العقد ": "Contract details ",
    "متبقٍ حتى السقف ": "Remaining to cap ",
    "المبلغ المطالب به في الكشف": "Amount claimed in statement",
    "مستحق اليوم": "Due today",
    "طھط±ط§ظƒظ… ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظ…ظ† ط¯ظپطھط± ط§ظ„ط±ط­ظ„ط§طھطŒ طھظˆظ‚ط¹ ط´ط±ظˆط· ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ…طŒ ظˆطھط³ظˆظٹط© ظƒط´ظˆظپ ط§ظ„ظ…ط¤ط¬ط± ط¨ظپطھط±ط§طھ ظ…ط·ط§ط¨ظ‚ط© ظ„ظ…ط·ط§ظ„ط¨ط§طھظ‡.": "Reserve accrual from flight log, forecast redelivery conditions, and settle lessor statement by matching periods.",
    "طھط±ط§ظƒظ… ظ…طھظˆظ‚ط¹ ط­طھظ‰ ط§ظ„ط¥ط±ط¬ط§ط¹": "Expected accrual to redelivery",
    "طھط±ظƒظٹط² ط§ظ„ط¹ظ‚ظˆط¯": "Focus contracts",
    "طھط³ظˆظٹط© ظ…طھط£ط®ط±ط©": "Overdue settlement",
    "طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³ظˆط¯ط©": "Edit draft",
    "طھط¹ط¯ظٹظ„ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط±": "Edit lease contract",
    "طھظڈط§ط± ط§ظ„ظ‚ط§ط¦ظ…ط© ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ… â†گ ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…ط¤ط¬ط±ط©.": "Manage the list from Settings → System setup → Lessor entities.",
    "طھظ†ط¨ظٹظ‡ط§طھ ط´ط±ظˆط· ط§ظ„ط¥ط±ط¬ط§ط¹": "Redelivery condition alerts",
    "طھظ… ط­ظپط¸ ط§ظ„ط¥ط¬ط±ط§ط، ظˆطھط³ط¬ظٹظ„ظ‡ ظپظٹ ط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚.": "The action has been saved and recorded in the audit log.",
    "وكذلك عند اختيار اللغه العربية": "and similarly when selecting Arabic language",
    "â€”": "—",
    "0": "0",
    "00": "00",
    "طھطµط¯ظٹط± CSV": "Export CSV",
    "ط§ظ„ط¹ظ‚ط¯": "Contract",
    "ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ط¬ط¯ظٹط¯": "New lease contract",
    "ط¹ظ‚ظˆط¯ ظ…ط¹طھظ…ط¯ط©": "Approved contracts",
    "ط¶ظ…ظ† ظ†ط·ط§ظ‚ طµظ„ط§ط­ظٹط§طھظƒ": "Within your permissions",
    "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ط³طھط­ظ‚": "Total reserve due",
    "طھط±ط§ظƒظ… ظ…طھظˆظ‚ط¹ ط­طھظ‰ ط§ظ„ط¥ط±ط¬ط§ط¹": "Expected accrual to redelivery",
    "ظ„ط§ طھظˆظ‚ط¹ ظ…طھط§ط­": "No forecast available",
    "طھظ†ط¨ظٹظ‡ط§طھ ط´ط±ظˆط· ط§ظ„ط¥ط±ط¬ط§ط¹": "Redelivery condition alerts",
    "ظ„ط§ ط¹ظ‚ظˆط¯ ط³ط§ط±ظٹط©": "No active contracts",
    "طھط³ظˆظٹط© ظ…طھط£ط®ط±ط©": "Overdue settlement",
    "ط§ط¦طھظ…ط§ظ† ظ…ظپطھظˆط­": "Open credit",
    "ظ„ط§ ظƒط´ظˆظپ ظ…ط¹ظ„ظ‚ط©": "No pending statement",
    "ط§ط­طھظٹط§ط·ظٹ طµظٹط§ظ†ط© ط§ظ„ظ…ظƒظˆظ†ط§طھ (ظ…ط­ط±ظƒ / APU / tren ط§ظ„ظ‡ط¨ظˆط·)": "Lease contracts and maintenance reserve (engine / APU / landing gear)",
    "طھطھط¨ط¹ ط­ط¯ظˆط¯ ظˆطھط±ط§ظƒظ… ط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© ظƒظ„ ظ…ظƒظˆظ†طŒ ظ…ط­ط³ظˆط¨ ظ…ظ† ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ظƒظˆظ†.": "Clear visibility of your fleet and upcoming maintenance tasks.",
    "ط§ط­طھظٹط§ط·ظٹ ظ…ظƒظˆظ† ط¬ط¯ظٹط¯": "Lease contracts recorded. Start with a new contract for an aircraft with a verified record.",
    "ظ„ط§ طھظˆط¬ط¯ ط§ط­طھظٹط§ط·ظٹط§طھ ظ…ظƒظˆظ†ط§طھ ظ…ط³ط¬ظ„ط©.": "No lease contracts recorded. Start with a new contract for an aircraft with a verified record.",
    "طھط³ظˆظٹط© ط¥ط±ط¬ط§ط¹ ط·ط§ط¦ط±ط© (طھط¹ظˆظٹط¶/ط®طµظˆظ…ط§طھ/ط§ط¹طھظ…ط§ط¯ط§طھ)": "Aircraft redelivery settlement (compensation/deductions/credits)",
    "ط­ط§ط³ط¨ط© طھط³ظˆظٹط© ظ†ظ‡ط§ظٹط© ط§ظ„ط¥ظٹط¬ط§ط±: طھط¹ظˆظٹط¶ ظˆط®طµظˆظ…ط§طھ ظˆط§ط¹طھظ…ط§ط¯ط§طھ ظˆطµط§ظپظٹ ط§ظ„ظ…ط¨ظ„ط؛.": "Final lease settlement calculation: compensation, deductions, credits, and net amount.",
    "طھط³ظˆظٹط© ط¥ط±ط¬ط§ط¹ ط¬ط¯ظٹط¯ط©": "New redelivery settlement",
    "ط§ظ„ط±ظ…ط² ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„طµط§ظپظٹ ط§ظ„ط­ط§ظ„ط©": "Lease / aircraft / Net",
    "ط­ط§ط³ط¨ط© طھط³ظˆظٹط§طھ ط¥ط±ط¬ط§ط¹ ظ…ط³ط¬ظ„ط©.": "Aircraft redelivery settlement: compensation, deductions, credits.",
    "وكذلك عند اختيار اللغه العربية": "and similarly when selecting Arabic language",
    "الاحتياطي المستحق": "Total reserve due",
    "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ط³طھط­ظ‚": "Total reserve due",
    "طھط±ط§ظƒظ… ظ…طھظˆظ‚ط¹ ط­طھظ‰ ط§ظ„ط¥ط±ط¬ط§ط¹": "Expected accrual to redelivery",
    "طھظ†ط¨ظٹظ‡ط§طھ ط´ط±ظˆط· ط§ظ„ط¥ط±ط¬ط§ط¹": "Redelivery condition alerts",
    "ظ„ط§ طھظˆظ‚ط¹ ظ…طھط§ط­": "No forecast available",
    "ظ„ط§ ط¹ظ‚ظˆط¯ ط³ط§ط±ظٹط©": "No active contracts",
    "طھط³ظˆظٹط© ظ…طھط£ط®ط±ط©": "Overdue settlement",
    "ط§ط¦طھظ…ط§ظ† ظ…ظپطھظˆط­": "Open credit",
    "ظ„ط§ ظƒط´ظˆظپ ظ…ط¹ظ„ظ‚ط©": "No pending statement",
    "ط§ظ„ط¹ظ‚ط¯": "Contract",
    "ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ط¬ط¯ظٹط¯": "New lease contract",
    "ط¹ظ‚ظˆط¯ ظ…ط¹طھظ…ط¯ط©": "Approved contracts",
    "ط¶ظ…ظ† ظ†ط·ط§ظ‚ طµظ„ط§ط­ظٹط§طھظƒ": "Within your permissions",
}

# Step 3: Filter to only the keys we have
phrase_en_entries = {}
for arabic, key in all_texts.items():
    if arabic in english_translations:
        phrase_en_entries[key] = english_translations[arabic]

# Step 4: Read current file
with open('lib/i18n-phrases.ts', 'r', encoding='utf-8', errors='replace') as f:
    content = f.read()

# Step 5: Update phraseEn block
phrase_en_match = re.search(r'export const phraseEn: Record<string,string> = \{(.*?)\n\}', content, re.DOTALL)
if phrase_en_match:
    existing_phrase_en = phrase_en_match.group(1)
    existing_keys = set(re.findall(r'"([^"]+)"', existing_phrase_en))
    
    # Build new entries list
    new_entries = list(phrase_en_entries.items())
    
    # Combine existing and new
    all_entries = {}
    for k in existing_keys:
        # Find the value for this key
        m = re.search(r'"' + re.escape(k) + r'":\s*"([^"]*)"', existing_phrase_en)
        if m:
            all_entries[k] = m.group(1)
    
    for k, v in new_entries:
        all_entries[k] = v
    
    # Write new phraseEn block
    body_lines = [f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},' for k, v in sorted(all_entries.items())]
    new_phrase_en = 'export const phraseEn: Record<string,string> = {\n' + '\n'.join(body_lines) + '\n};'
    content = content.replace(phrase_en_match.group(0), new_phrase_en)

# Step 6: Replace tr(lang, "Arabic text") with t(lang, "KEY", "Arabic text") in all Leasing files
for fpath in files:
    with open(fpath, 'r', encoding='utf-8', errors='replace') as f:
        src = f.read()
    
    changed = [0]
    def replace_tr(match):
        arabic = match.group(1)
        if arabic in all_texts:
            key = all_texts[arabic]
            changed[0] += 1
            return f't(lang, "{key}", "{arabic}")'
        return match.group(0)
    
    new_src = re.sub(r'tr\(lang, "([^"]+)"\)', replace_tr, src)
    
    if changed[0] > 0:
        with open(fpath, 'w', encoding='utf-8', errors='replace') as f:
            f.write(new_src)
        print(f'{fpath}: replaced {changed[0]} tr() calls with t(lang, "KEY", "Arabic")')

# Step 7: Write updated file
with open('lib/i18n-phrases.ts', 'w', encoding='utf-8', errors='replace') as f:
    f.write(content)

print(f'\nGenerated {len(phrase_en_entries)} phraseEn entries')
print('Updated Leasing component files to use t(lang, "KEY", "Arabic")')
PYEOF