import re, sys

def wrap(path):
    s = open(path, encoding='utf-8').read()
    n = 0
    while True:
        m = re.search(r'([\w-]+)=(t\(lang,)', s)
        if not m:
            break
        j = m.start(2)
        d = 0
        k = j
        while k < len(s):
            if s[k] == '(':
                d += 1
            elif s[k] == ')':
                d -= 1
                if d == 0:
                    break
            k += 1
        s = s[:j] + '{' + s[j:k + 1] + '}' + s[k + 1:]
        n += 1
    if n:
        open(path, 'w', encoding='utf-8').write(s)
    print(path, n)

for p in sys.argv[1:]:
    wrap(p)
