import re, sys
from fixlang import body_spans

DECL = re.compile(r'const\s*\{[^}]*\blang\b[^}]*\}\s*=\s*useLanguage\(\);|const\s+lang\b[^;]*;')

def fix_body(body):
    found = [m.span() for m in DECL.finditer(body)]
    if len(found) <= 1:
        return None
    exact = [m.span() for m in re.finditer(r'const \{lang\}=useLanguage\(\);', body)]
    target = None
    for a, b in exact:
        if target is None or a < target[0]:
            target = (a, b)
    if target is None:
        target = found[-1]
    return target

def run(path):
    src = open(path, encoding='utf-8').read()
    removed = 0
    for _ in range(200):
        hit = None
        for a, b in body_spans(src):
            body = src[a:b]
            t = fix_body(body)
            if t:
                hit = (a + t[0], a + t[1])
                break
        if not hit:
            break
        src = src[:hit[0]] + src[hit[1]:]
        removed += 1
    if removed:
        open(path, 'w', encoding='utf-8').write(src)
    print(f'{path}: removed {removed}')

for p in sys.argv[1:]:
    run(p)
