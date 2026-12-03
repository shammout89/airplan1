import re, sys, glob, os

def body_spans(src):
    spans = []
    for m in re.finditer(r'\bfunction\b[^(]*\(', src):
        # match closing paren
        i = m.end() - 1
        depth = 0
        while i < len(src):
            if src[i] == '(':
                depth += 1
            elif src[i] == ')':
                depth -= 1
                if depth == 0:
                    break
            i += 1
        j = src.find('{', i)
        if j < 0:
            continue
        depth = 0
        k = j
        while k < len(src):
            if src[k] == '{':
                depth += 1
            elif src[k] == '}':
                depth -= 1
                if depth == 0:
                    break
            k += 1
        spans.append((j, k))
    return spans

def fix(path):
    src = open(path, encoding='utf-8').read()
    if 'useLanguage' not in src or 't(lang' not in src:
        return 0
    spans = body_spans(src)
    inserts = []
    for a, b in spans:
        body = src[a:b]
        if 't(lang' in body and not re.search(r'const\s*\{[^}]*\blang\b[^}]*\}\s*=|const\s+lang\b', body):
            inserts.append(a + 1)
    for pos in sorted(set(inserts), reverse=True):
        src = src[:pos] + 'const {lang}=useLanguage();' + src[pos:]
    # report module-scope usages
    def inside(p):
        return any(a < p < b for a, b in spans)
    loose = [m.start() for m in re.finditer(r't\(lang', src) if not inside(m.start())]
    if inserts:
        open(path, 'w', encoding='utf-8').write(src)
    print(f'{path}: inserted {len(inserts)}, loose {len(loose)}')
    return len(loose)

if __name__ == '__main__':
    total = 0
    for p in sys.argv[1:]:
        total += fix(p)
    print('LOOSE TOTAL', total)
