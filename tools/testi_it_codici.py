# Estrazione dei testi italiani per il certificato (2/3): codici SW (7.1.5), H (7.1.6), SGG (7.2.5.2), SG (7.2.8)
# dal testo dell'edizione italiana (pdftotext -layout). Uso: python3 tools/testi_it_codici.py <testo.txt> <uscita.json>
# Il risultato contiene testo coperto da licenza: NON va nel repository.
import re, json, sys
L = open(sys.argv[1], encoding='utf-8').read().split('\n')
def sez(a, b):
    i = next(k for k, l in enumerate(L) if re.match(r'\s*' + re.escape(a) + r'\s', l))
    j = next(k for k in range(i + 1, len(L)) if re.match(r'\s*' + re.escape(b) + r'(\s|$)', L[k]))
    return [l for l in L[i:j] if not re.search(r"Licenza d'uso|A5ED9AB339E5|E' vietato|^\s*(PARTE 7|Capitolo 7\.|CAPITOLO 7)", l)]
def parse(righe, pref, skipnum=False):
    out = {}; cur = None; prev = ''
    for l in righe:
        m = re.match(r'\s*(' + pref + r'\d+)\s+' + (r'\d+\s+' if skipnum else '') + r'(\S.*)$', l)
        if m:
            cur = m.group(1); out[cur] = m.group(2).strip(); prev = m.group(2).rstrip(); continue
        s = l.strip()
        if cur and s and not re.fullmatch(r'(Codic.*|Descrizione|stivaggio|segregazione|Gruppo di|Codici del gruppo di.*|segregazione\s+segregazione)', s) and len(l) - len(l.lstrip()) > 30:
            sep = '' if out[cur].endswith('-') and not out[cur].endswith(' -') else ('\n' if re.match(r'Per (gli|i) ', s) and re.search(r'(\.|Categoria [A-E])$', out[cur]) else ' ')
            out[cur] += sep + s; prev = l.rstrip()
        elif not s: cur = cur if cur else None
    return out
sw = parse(sez('7.1.5', '7.1.6'), 'SW')
hh = parse(sez('7.1.6', '7.2.1')[:40], 'H')
sgg = parse(sez('7.2.5.2', '7.2.5.3'), 'SGG', True)
sg = parse(sez('7.2.8', 'Allegato'), 'SG')
json.dump({'SW': sw, 'H': hh, 'SG': sg, 'SGG': sgg}, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
print(len(hh), len(sw), len(sg), len(sgg))
