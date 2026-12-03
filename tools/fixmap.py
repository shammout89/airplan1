import re, sys

OPEN = {'{': '}', '[': ']'}

def convert(path):
    s = open(path, encoding='utf-8').read()
    changed = []
    for m in re.finditer(r'const (\w+)\s*(?::\s*[^=;{}]+)?=\s*([\[{])', s):
        name = m.group(1)
        o = m.group(2)
        c = OPEN[o]
        i = m.end() - 1
        d = 0
        while i < len(s):
            if s[i] == o:
                d += 1
            elif s[i] == c:
                d -= 1
                if d == 0:
                    break
            i += 1
        body = s[m.end() - 1:i + 1]
        if 't(lang' not in body:
            continue
        if re.search(r'\b' + name + r'\s*=\s*\(lang', s):
            continue
        decl = f'const {name}=(lang:any):any=>({body})'
        rest = s[i + 1:]
        rest = re.sub(r'\b' + name + r'\[', name + '(lang)[', rest)
        for meth in ('map', 'find', 'filter', 'some', 'every', 'forEach', 'flatMap', 'reduce'):
            rest = rest.replace(f'{name}.{meth}(', f'{name}(lang).{meth}(')
        rest = rest.replace(f'Object.entries({name})', f'Object.entries({name}(lang))')
        rest = rest.replace(f'Object.keys({name})', f'Object.keys({name}(lang))')
        rest = rest.replace(f'Object.values({name})', f'Object.values({name}(lang))')
        s = s[:m.start()] + decl + rest
        changed.append(name)
        break
    if changed:
        open(path, 'w', encoding='utf-8').write(s)
    print(path, changed)

for p in sys.argv[1:]:
    convert(p)
