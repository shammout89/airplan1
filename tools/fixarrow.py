import re, sys

def convert(path):
    s = open(path, encoding='utf-8').read()
    changed = []
    for m in re.finditer(r'const (\w+)\s*=\s*\(([^()]*)\)\s*=>', s):
        name, params = m.group(1), m.group(2)
        nxt = s.find('\nconst ', m.end())
        if nxt < 0:
            nxt = len(s)
        body = s[m.start():nxt]
        if 't(lang' not in body:
            continue
        if re.search(r'\blang\s*[:,)]', params):
            continue
        newparams = 'lang:any' + (',' if params.strip() else '') + params
        delta = len(newparams) - len(params)
        s = s[:m.start(2)] + newparams + s[m.end(2):]
        rest = s[nxt + delta:]
        rest = re.sub(r'(?<![\w$.])' + name + r'\(', name + '(lang,', rest)
        s = s[:nxt + delta] + rest
        changed.append(name)
        break
    if changed:
        open(path, 'w', encoding='utf-8').write(s)
    print(path, changed)

for p in sys.argv[1:]:
    convert(p)
