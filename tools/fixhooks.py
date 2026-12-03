import glob, re

USE = 'const {lang}=useLanguage();'
CUR = 'const lang=currentLang();'
TOPFN = re.compile(r'(?m)^(export\s+)?(default\s+)?(async\s+)?function\s+([A-Za-z_]\w*)')


def depths(src):
    """Yield (index, depth, in_code) for brace depth at each position start-of-scan."""
    out = []
    d = 0
    i = 0
    n = len(src)
    while i < n:
        c = src[i]
        if c == '/' and i + 1 < n and src[i + 1] == '/':
            j = src.find('\n', i)
            i = n if j < 0 else j
            continue
        if c == '/' and i + 1 < n and src[i + 1] == '*':
            j = src.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in '\'"`':
            q = c
            i += 1
            while i < n:
                if src[i] == '\\':
                    i += 2
                    continue
                if src[i] == q:
                    i += 1
                    break
                i += 1
            continue
        if c == '{':
            d += 1
        elif c == '}':
            d -= 1
        else:
            i += 1
            continue
        out.append((i, d))
        i += 1
    return out


def depth_at(ds, pos):
    d = 0
    for idx, val in ds:
        if idx >= pos:
            break
        d = val
    return d


total = []
for path in sorted(glob.glob('app/**/*.tsx', recursive=True)):
    src = open(path, encoding='utf-8').read()
    if USE not in src and CUR not in src:
        continue
    ds = depths(src)
    edits = []
    for m in re.finditer(re.escape(USE) + '|' + re.escape(CUR), src):
        pos = m.start()
        dep = depth_at(ds, pos)
        fns = [f for f in TOPFN.finditer(src, 0, pos)]
        name = fns[-1].group(4) if fns else ''
        is_component = dep == 1 and name[:1].isupper()
        want = USE if is_component else CUR
        got = m.group(0)
        if got != want:
            edits.append((pos, m.end(), want))
    if not edits:
        continue
    for pos, end, want in reversed(edits):
        src = src[:pos] + want + src[end:]
    # imports
    uses_cur = CUR in src
    m = re.search(r"import \{([^}]*)\} from '([^']*lib/i18n)'", src)
    if m:
        names = [x.strip() for x in m.group(1).split(',') if x.strip()]
        want_names = [x for x in names if x != 'currentLang']
        if uses_cur:
            want_names.append('currentLang')
        if want_names != names:
            src = src[:m.start()] + "import { %s } from '%s'" % (', '.join(want_names), m.group(2)) + src[m.end():]
    elif uses_cur:
        m2 = re.search(r"(?m)^import [^\n]*\n", src)
        if m2:
            src = src[:m2.end()] + "import { currentLang } from '../../lib/i18n';\n" + src[m2.end():]
        else:
            src = "import { currentLang } from '../../lib/i18n';\n" + src
    open(path, 'w', encoding='utf-8').write(src)
    total.append((path, len(edits)))

for p, n in total:
    print(n, p)
print('files', len(total))
