# Verifica indipendente di tutte le colonne della DGL (capitolo 3.2) usate nella tabella di stampa delle schede (v1.18):
# confronta, voce per voce, le parole di js/imdg.js (estrazione con coordinate) con quelle della riga nel testo del PDF
# del Codice (estrazione testuale diversa, senza coordinate). Uso: python3 tools/verifica_dgl.py testo.txt js/imdg.js
import re, json, sys, subprocess, collections
T = open(sys.argv[1], encoding='utf-8').read().split('\n')
DGL = json.loads(subprocess.run(['node', '-e', "global.DATA={};eval(require('fs').readFileSync(process.argv[1],'utf8'));console.log(JSON.stringify(DATA.dgl))", sys.argv[2]], capture_output=True, text=True).stdout)
a = next(i for i, l in enumerate(T) if l.startswith('0004 AMMONIUM PICRATE dry or'))
b = max(i for i, l in enumerate(T) if re.match(r'^3559\b', l))
righe, cur = collections.defaultdict(list), None
for l in T[a:b + 40]:
    if re.search(r'MSC 108/20/Add\.2|Annex 8, page|IMDG Code \(Amendment 42-24\)|^Part 3 – |^Chapter 3\.2 – ', l): continue
    m = re.match(r'^[△■▲]?\s*(\d{4})\b(.*)$', l)
    if cur is None and m:
        e = re.match(r'^(.*?)\s*\b(\d{4})\s*[△■▲]?\s*$', m.group(2))
        if e and e.group(2) == m.group(1): righe[m.group(1)].append(e.group(1)); continue
        cur = [m.group(1), [m.group(2)]]; continue
    if cur is not None:
        e = re.match(r'^(.*?)\s*\b(\d{4})\s*[△■▲]?\s*$', l)
        if e and e.group(2) == cur[0]: cur[1].append(e.group(1)); righe[cur[0]].append(' '.join(cur[1])); cur = None
        else: cur[1].append(l)
COL = ['2', '3', '4', '5', '6', '7a', '7b', '8', '9', '10', '11', '12', '13', '14', '15', '16a', '16b', '17']
sil = open('tools/sillabazione.py').read(); TRATTINO = eval(sil[sil.index('TRATTINO = {') + 11:sil.index('}', sil.index('TRATTINO = {')) + 1])
def sill(m):  # segno di sillabazione del testo: stesse decisioni di tools/sillabazione.py
    a, b = m.group(1), m.group(2)
    return f'{a}- {b}' if b in ('and', 'or') else f'{a}-{b}' if (a, b) in TRATTINO or (a.lstrip('(['), b) in TRATTINO else a + b
def norm(s):
    s = re.sub(r'([A-Za-z0-9,()\[\]\'’]+)\x02([A-Za-z0-9(]+)', sill, s)
    s = s.replace('−', '-').replace('–', '-').replace('—', '-').replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    return re.sub(r'\s+', ' ', s).strip()
def tok(s): return [t for t in re.sub(r'([(),;:])', r' \1 ', norm(s)).split() if t != '-']
ok, diff, nonc, ordine = 0, [], [], []
for u, V in DGL.items():
    R = righe.get(u, [])
    if len(R) != len(V): nonc.append(f'UN {u}: {len(V)} voci in imdg.js, {len(R)} righe nel testo'); continue
    for i, (r, s) in enumerate(zip(V, R)):
        att = ' '.join(str(r.get(c) or ('–' if c == '12' else '')) for c in COL)   # colonna 12 (riservata): "–" nel Codice, assente nei dati
        A, B = collections.Counter(tok(att)), collections.Counter(tok(s))
        # confronto rigoroso: stessi caratteri nello stesso ordine, spazi esclusi (segni meno, gradi e pedici compresi)
        sa, sb = re.sub(r'\s+', '', norm(att)), re.sub(r'\s+', '', norm(s).replace('m L/m3', 'mL/m3'))
        if sa == sb: ok += 1; continue
        k = next(j for j, (x, y) in enumerate(zip(sa + '¤', sb + '¤')) if x != y)
        diff.append((u, i + 1, sa[max(0, k - 25):k + 25], sb[max(0, k - 25):k + 25]))
print(f'voci confrontate: {ok + len(diff)}; uguali (caratteri e ordine): {ok}; diverse: {len(diff)}; non confrontabili: {len(nonc)}; stesse parole ma ordine diverso: {len(ordine)}')
for x in ordine[:30]: print('  ORDINE', x)
for x in nonc: print('  NC', x)
for u, i, a, b in diff: print(f'  UN {u} voce {i}:\n     app:    {a}\n     Codice: {b}')
