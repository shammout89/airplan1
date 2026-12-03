import re, sys
from fixlang import body_spans

for path in sys.argv[1:]:
    src = open(path, encoding='utf-8').read()
    if 't(lang' not in src:
        continue
    spans = body_spans(src)
    def inside(p):
        return any(a < p < b for a, b in spans)
    out = []
    for m in re.finditer(r't\(lang', src):
        p = m.start()
        if inside(p):
            continue
        stmt = src.rfind('\nconst ', 0, p)
        out.append((stmt + 1, src[stmt + 1:stmt + 160].replace('\n', ' ')))
    for pos, ctx in out[:6]:
        print(f'--- {path} @{pos}')
        print('   ', ctx)
    if out:
        print(f'== {path}: {len(out)} loose')
