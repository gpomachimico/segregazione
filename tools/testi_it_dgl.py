# Estrazione dei testi italiani per il certificato (1/3): DGL dell'edizione italiana IMDG 42-24, pagine sinistre,
# colonne (1), (2), (3), (4), (5) per posizione delle parole. Uso: python3 tools/testi_it_dgl.py <PDF italiano> <uscita.json>
# Il risultato contiene testo coperto da licenza: NON va nel repository.
import fitz, re, json, sys
d = fitz.open(sys.argv[1])
right = [i for i, p in enumerate(d) if 'Proper Shipping Name' in p.get_text()]
out = []
for r in right:
    p = d[r - 1]
    W = [w for w in p.get_text("words") if 118 < w[1] < 790]
    anch = sorted([w for w in W if w[0] < 60 and re.fullmatch(r'\d{4}', w[4])], key=lambda w: w[1])
    for k, a in enumerate(anch):
        y0 = a[1] - 2; y1 = anch[k + 1][1] - 2 if k + 1 < len(anch) else 790
        blk = [w for w in W if y0 <= w[1] < y1]
        def col(x0, x1):
            ws = sorted([w for w in blk if x0 <= w[0] < x1], key=lambda w: (round(w[3]), w[0]))
            lines = []
            for w in ws:
                if lines and abs(lines[-1][0] - w[3]) < 3: lines[-1][1].append(w[4])
                else: lines.append([w[3], [w[4]]])
            return [' '.join(l[1]) for l in lines]
        out.append({'un': a[4], 'nome': col(58, 205), 'c3': ' '.join(col(205, 232)), 'c4': ' '.join(col(232, 258)), 'c5': ' '.join(col(258, 285)), 'pag': r})
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, indent=0)
print(len(out))
