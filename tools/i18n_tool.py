import re, sys, os, json, hashlib

AR = re.compile(r'[\u0600-\u06FF]')
LIT = re.compile(r"([\"'])((?:[^\"'\\\n]|\\.)*?)\1|`((?:[^`\\]|\\.)*?)`", re.S)
ALREADY = re.compile(r'''[A-Za-z_$][\w$]*\(\s*lang\s*,\s*(?:"[^"]*"|'[^']*')\s*,\s*$''')
JSXTEXT = re.compile(r'>([^<>{}]*[\u0600-\u06FF][^<>{}]*)<')
DUMP = os.environ.get('OUT', 'tools/_dump.txt')

def key_of(ar):
    return 'p' + hashlib.sha1(ar.encode('utf-8')).hexdigest()[:8]

def scan(src):
    out = []
    for m in LIT.finditer(src):
        txt = m.group(2) if m.group(1) else m.group(3)
        if not txt or not AR.search(txt):
            continue
        if 't(lang,' in txt or 't(lang)' in txt:
            continue
        if not m.group(1):
            if '`' in txt:
                continue
            plain = txt
            for _ in range(6):
                plain = re.sub(r'\$\{[^{}]*\}', '', plain)
            if not AR.search(plain):
                continue
        if ALREADY.search(src[:m.start()]):
            continue
        out.append((m.start(), m.end(), txt, 'quote'))
    for m in JSXTEXT.finditer(src):
        raw = m.group(1)
        lead = len(raw) - len(raw.lstrip())
        trail = len(raw.rstrip())
        txt = raw.strip()
        if not txt or not AR.search(txt):
            continue
        if 't(lang,' in txt or 't(lang)' in txt or '\n' in txt or ';' in txt or 'const ' in txt:
            continue
        if "'" in txt or '"' in txt or '?' in txt:
            continue
        out.append((m.start(1) + lead, m.start(1) + trail, txt, 'text'))
    out.sort()
    clean = []
    last = -1
    for s, e, txt, k in out:
        if s < last:
            continue
        clean.append((s, e, txt, k))
        last = e
    return clean

def dump(paths):
    lines = []
    for p in paths:
        src = open(p, encoding='utf-8').read()
        items = scan(src)
        seen = []
        for s, e, txt, k in items:
            if txt not in seen:
                seen.append(txt)
        lines.append(f'### {p} ({len(items)} occ, {len(seen)} unique)')
        for i, txt in enumerate(seen, 1):
            lines.append(f'{i}\t{txt}')
    open(DUMP, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print(f'wrote {DUMP} ({len(lines)} lines)')

def jsx_tag_ctx(src, start):
    lt = src.rfind('<', 0, start)
    gt = src.rfind('>', 0, start)
    return lt > gt

def needs_braces(src, start, end, kind):
    if kind == 'text':
        return True
    pre = src[:start].rstrip()
    # JSX attribute: name="..." inside a tag, unlike `const x = "..."` or a default param
    if not (pre.endswith('=') and re.match(r'[\w\-:]', pre[-2:-1] or '')):
        return False
    m = re.search(r'([\w\-:]+)$', pre[:-1])
    before = pre[:m.start()].rstrip() if m else pre[:-1].rstrip()
    if before.endswith((',', '(', ';', ':', '=>', '+', '&&', '||', '?')):
        return False
    lt = src.rfind('<', 0, start)
    gt = max([i for i in range(start - 1, -1, -1) if src[i] == '>' and src[i - 1:i] != '='] or [-1])
    if lt < gt:
        return False
    if src[lt + 1:start].count(';'):
        return False
    return True

def build_expr(ar_text, key, english, in_brace):
    if '${' in ar_text:
        parts = []
        vars_ = []
        idx = 0
        pos = 0
        for m in re.finditer(r'\$\{', ar_text):
            pass
        # parse balanced braces for each ${
        i = 0
        n = len(ar_text)
        buf = ''
        while i < n:
            if ar_text[i] == '$' and i + 1 < n and ar_text[i + 1] == '{':
                j = i + 2
                depth = 1
                while j < n and depth:
                    if ar_text[j] == '{':
                        depth += 1
                    elif ar_text[j] == '}':
                        depth -= 1
                    j += 1
                expr = ar_text[i + 2:j - 1]
                name = chr(97 + idx)
                buf += '{' + name + '}'
                vars_.append(f'{name}:String({expr})')
                idx += 1
                i = j
            else:
                buf += ar_text[i]
                i += 1
        fallback = buf
        call = f't(lang,{json.dumps(key)},{json.dumps(fallback, ensure_ascii=False)},{{{",".join(vars_)}}})'
    else:
        call = f't(lang,{json.dumps(key)},{json.dumps(ar_text, ensure_ascii=False)})'
    return '{' + call + '}' if in_brace else call

def apply(path, pairs, phrase_file='lib/i18n-phrases.ts'):
    src = open(path, encoding='utf-8').read()
    items = scan(src)
    uniq = []
    for s, e, txt, k in items:
        if txt not in uniq:
            uniq.append(txt)
    missing = [t for t in uniq if t not in pairs]
    if missing:
        print('MISSING translations for', len(missing), 'strings in', path)
        for m in missing[:10]:
            print(' -', m)
        return 1
    # existing phrases
    existing = {}
    if os.path.exists(phrase_file):
        s2 = open(phrase_file, encoding='utf-8').read()
        for m in re.finditer(r"'(p[0-9a-f]{8})':\s*(\"(?:[^\"\\]|\\.)*\")", s2):
            existing[m.group(1)] = json.loads(m.group(2))
    staged = []
    replaced = 0
    for start, end, txt, kind in sorted(items, key=lambda x: -x[0]):
        key = key_of(txt)
        en = existing.get(key) or pairs[txt]
        staged.append((key, en))
        expr = build_expr(txt, key, en, needs_braces(src, start, end, kind))
        pad = ' ' if start > 0 and (src[start - 1].isalnum() or src[start - 1] in '_$') else ''
        src = src[:start] + pad + expr + src[end:]
        replaced += 1
    open(path, 'w', encoding='utf-8').write(src)
    # merge phrases
    for k, v in staged:
        existing[k] = v
    body = '\n'.join(f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},' for k, v in sorted(existing.items()))
    open(phrase_file, 'w', encoding='utf-8').write(
        "// Generated by tools/i18n_tool.py - English phrases for components.\n"
        "export const phraseEn: Record<string,string> = {\n" + body + "\n};\n")
    print(f'{path}: replaced {replaced}, phrases {len(existing)}')
    return 0

def parse_pairs(txt):
    pairs = {}
    for line in txt.split('\n'):
        if not line.strip():
            continue
        i, _, en = line.partition('\t')
        pairs[int(i.strip())] = en
    return pairs

if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'dump':
        dump(sys.argv[2:])
    elif mode == 'apply':
        path = sys.argv[2]
        pairs_by_idx = parse_pairs(open(sys.argv[3], encoding='utf-8').read())
        src = open(path, encoding='utf-8').read()
        uniq = []
        for s, e, txt, k in scan(src):
            if txt not in uniq:
                uniq.append(txt)
        pairs = {}
        for i, txt in enumerate(uniq, 1):
            if i in pairs_by_idx:
                pairs[txt] = pairs_by_idx[i]
        sys.exit(apply(path, pairs))
