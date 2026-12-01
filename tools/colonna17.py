# Colonna 17 della DGL (v1.18, 01/12/2026): nell'estrazione con coordinate segni meno e simboli di grado finivano fuori
# posto ("Flashpoint: 18 C to 0 C c.c. - ° °" invece di "-18°C to 0°C"). Per ogni voce si prende il testo della colonna 17
# dall'estrazione testuale del Codice, solo se lettere e cifre coincidono esattamente con quelle già estratte (cambiano solo
# spazi, segni meno e gradi). Uso: python3 tools/colonna17.py testo.txt js/imdg.js
import re, json, sys, collections
T = open(sys.argv[1], encoding='utf-8').read().split('\n'); p = sys.argv[2]
L = open(p, encoding='utf-8').read().split('\n'); i = next(k for k, l in enumerate(L) if l.startswith('DATA.dgl = '))
DGL = json.loads(L[i][len('DATA.dgl = '):].rstrip(';'))
src = open('tools/verifica_dgl.py').read(); exec(src[src.index("a = next("):src.index("COL = ")])   # righe della DGL nel testo
sil = open('tools/sillabazione.py').read(); TRATTINO = eval(sil[sil.index('TRATTINO = {') + 11:sil.index('}', sil.index('TRATTINO = {')) + 1])
strip = lambda s: re.sub(r'[\s°\-−–\x02]', '', s)
def coda(s, k):
    j = len(s)
    while j > 0 and len(strip(s[j - 1:])) <= len(k): j -= 1
    while j < len(s) and strip(s[j:]) != k: j += 1
    t = s[j:].strip()
    return t if re.match(r'^-\s?\d', t) else re.sub(r'^[–\-\s]+(?=\S)', '', t)
def sill(m):
    a, b = m.group(1), m.group(2)
    return f'{a}- {b}' if b in ('and', 'or') else f'{a}-{b}' if (a, b) in TRATTINO else a + b
n = collections.Counter()
for u, V in DGL.items():
    for r, s in zip(V, righe.get(u, [])):
        c = r.get('17') or ''
        if c in ('', '–'): continue
        t = coda(s, strip(c))
        if strip(t) != strip(c): n['non ricostruibile'] += 1; continue
        t = re.sub(r'([A-Za-z0-9,()\[\]\'’]+)\x02([A-Za-z0-9(]+)', sill, t)
        t = re.sub(r'[ \t]+', ' ', re.sub(r'\s*\n\s*', ' ', t)).strip()
        if t == c: n['uguale'] += 1; continue
        n['segni' if re.sub(r'\s+', '', t) != re.sub(r'\s+', '', c) else 'spazi'] += 1; r['17'] = t
L[i] = 'DATA.dgl = ' + json.dumps(DGL, ensure_ascii=False, separators=(',', ':')) + ';'
open(p, 'w', encoding='utf-8').write('\n'.join(L)); print(dict(n))
