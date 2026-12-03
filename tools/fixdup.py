import re, sys
from fixlang import body_spans

for path in sys.argv[1:]:
    src = open(path, encoding='utf-8').read()
    spans = body_spans(src)
    removed = 0
    for a, b in sorted(spans, reverse=True):
        body = src[a:b]
        occ = body.count('const {lang}=useLanguage();')
        if occ > 1 and body.startswith('const {lang}=useLanguage();'):
            src = src[:a + 1] + body[len('const {lang}=useLanguage();'):] + src[b:]
            removed += 1
        elif occ == 1 and body.startswith('const {lang}=useLanguage();'):
            # declared elsewhere too (e.g. const {lang,setLang})
            if re.search(r'const\s*\{[^}]*\blang\b[^}]*\}\s*=', body[len('const {lang}=useLanguage();'):]):
                src = src[:a + 1] + body[len('const {lang}=useLanguage();'):] + src[b:]
                removed += 1
    if removed:
        open(path, 'w', encoding='utf-8').write(src)
    print(f'{path}: removed {removed}')
