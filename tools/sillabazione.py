# Correzione delle parole spezzate a fine riga nel PDF (v1.18, 01/12/2026): nell'estrazione con coordinate la parola
# divisa compare come "X- Y". Decisioni verificate sul testo del Codice (riga della DGL con il segno di sillabazione,
# altre occorrenze della stessa parola nel Codice e indice alfabetico). Uso: python3 tools/sillabazione.py js/imdg.js
import re, json, sys
p = sys.argv[1]; L = open(p, encoding='utf-8').read().split('\n')
i = next(k for k, l in enumerate(L) if l.startswith('DATA.dgl = '))
dgl = json.loads(L[i][len('DATA.dgl = '):].rstrip(';'))
TRATTINO = {  # trattino vero della parola composta: "X-Y"
    ('garlic', 'like'), ('under', 'coating'), ('o', 'CRESOLATE'), ('1,1,2,2', 'TETRAFLUOROETHANE'), ('NITROCELLULOSE', 'BASED'),
    ('NON', 'EXPLOSIVE'), ('chlorine', 'like'), ('2,5', 'DIENE'), ('alpha', 'MONOCHLOROHYDRIN'), ('TRINITRO', 'm'),
    ('WATER', 'REACTIVE'), ('NITROPROPANE', '1'), ('TEAR', 'PRODUCING'), ('NITRO', 'DERIVATIVES'), ('WATER', 'ACTIVATED'),
    ('1', 'ACETIC'), ('cellulose', 'based')}
SOSPESO = {'and', 'or'}  # "pear- or banana-", "3,4- and 2,6-": trattino sospeso, resta com'è
n = {'unite': 0, 'trattino': 0, 'sospeso': 0}
def fix(m):
    a, b = m.group(1), m.group(2)
    if b in SOSPESO: n['sospeso'] += 1; return m.group(0)
    if (a.lstrip('(['), b) in TRATTINO or (a, b) in TRATTINO: n['trattino'] += 1; return f'{a}-{b}'
    n['unite'] += 1; return a + b
for u, V in dgl.items():
    for r in V:
        for k in ('2', '17'):
            if k in r: r[k] = re.sub(r'([A-Za-z0-9,()\[\]\'’]+)- ([A-Za-z0-9(]+)', fix, r[k])
        if k in r and u == '3323': r['2'] = r['2'].replace('fissile - excepted', 'fissile-excepted')
L[i] = 'DATA.dgl = ' + json.dumps(dgl, ensure_ascii=False, separators=(',', ':')) + ';'
open(p, 'w', encoding='utf-8').write('\n'.join(L))
print(n)
