# Colonna 2 della DGL (v1.18, 01/12/2026): pedici e simboli di grado fuori posto nell'estrazione con coordinate
# ("LC lower than or 50 equal", "C –C homologues) 2 12", "23 ° C"). Correzioni verificate sul testo del Codice.
# Uso: python3 tools/colonna2.py js/imdg.js
import re, json, sys, collections
p = sys.argv[1]; L = open(p, encoding='utf-8').read().split('\n'); i = next(k for k, l in enumerate(L) if l.startswith('DATA.dgl = '))
DGL = json.loads(L[i][len('DATA.dgl = '):].rstrip(';')); n = collections.Counter()
for u, V in DGL.items():
    for r in V:
        s = r['2']
        if 'LC lower' in s: s = re.sub(r' 50(?= )', '', s, count=1).replace('LC lower', 'LC50 lower'); n['LC50'] += 1
        if '(including C –C homologues) 2 12' in s: s = s.replace('(including C –C homologues) 2 12', '(including C2–C12 homologues)'); n['C2–C12'] += 1
        t = s.replace(' LC 50', ' LC50').replace(' m L/m3', ' mL/m3')
        if t != s: n['LC50 finale, mL'] += 1; s = t
        t = re.sub(r'(\d) ?° ?C\b', r'\1°C', s)
        if t != s: n['gradi'] += 1; s = t
        r['2'] = s
L[i] = 'DATA.dgl = ' + json.dumps(DGL, ensure_ascii=False, separators=(',', ':')) + ';'
open(p, 'w', encoding='utf-8').write('\n'.join(L)); print(dict(n))
