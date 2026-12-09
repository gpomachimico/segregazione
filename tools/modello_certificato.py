# Ricava il modello del certificato (modello_certificato.docx) da un certificato compilato dello Studio
# (Attestazione GRENDI STAR del 04/03/2026, .doc convertito in .docx con LibreOffice).
# Uso: python3 tools/modello_certificato.py <certificato.docx> <modello_certificato.docx>
# Il modello contiene carta intestata e firma: è un file privato, NON va nel repository (.gitignore).
#
# Segnaposto (sempre in un solo run; vedi js/certificato.js):
#   {{NOME}}            testo semplice
#   {{?COND}}           all'inizio di un paragrafo o di un run: tenuto solo se la condizione è vera, poi il segno si toglie
#   tabella merci       riga prototipo con una cella per colonna: {{C1}} … {{C8}}
#   legenda             tabella senza bordi a due colonne con i paragrafi prototipo {{LEGENDA1}} e {{LEGENDA2}}
#   tabella segregaz.   riga 0: angolo + {{COL}}; riga 1: {{RIGA}} + {{VAL}}
import sys, zipfile, shutil, copy, re
from lxml import etree

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
q = lambda t: '{%s}%s' % (W, t)
src, dst = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src)
doc = etree.fromstring(z.read('word/document.xml'))
body = doc.find(q('body'))
el = list(body)
testo = lambda e: ''.join(e.itertext())

def controlla(i, inizio):
    assert testo(el[i]).replace('\t', '').startswith(inizio), (i, testo(el[i])[:60])

def runs(p): return p.findall('.//' + q('r'))
def tnodo(r): return r.find(q('t'))
def set_t(r, s):
    t = tnodo(r); t.text = s; t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
def ppr(p):
    x = p.find(q('pPr'))
    if x is None: x = etree.SubElement(p, q('pPr')); p.remove(x); p.insert(0, x)
    return x
def flag(p, nome):  # keepNext, pageBreakBefore …
    x = ppr(p)
    if x.find(q(nome)) is None:
        f = etree.Element(q(nome))
        # ordine dello schema: keepNext, keepLines, pageBreakBefore vanno dopo pStyle
        st = x.find(q('pStyle'))
        x.insert(1 if st is not None else 0, f)

# --- Oggetto: nave
controlla(12, 'Oggetto:compatibilità merci pericolose M/N GRENDI STAR')
for t in el[12].iter(q('t')):
    if 'GRENDI STAR' in (t.text or ''): t.text = t.text.replace('GRENDI STAR', '{{NAVE}}')
assert '{{NAVE}}' in testo(el[12])
# --- riga "*Merce in transito"
controlla(13, '*Merce in transito')
set_t(runs(el[13])[0], '{{?TRANSITO}}*Merce in transito')
# --- paragrafo iniziale
controlla(15, 'Facendo seguito alla vs. richiesta')
R = runs(el[15]); assert len(R) == 5
set_t(R[0], 'Facendo seguito {{RICHIESTE}}, {{PERVENUTA}} via mail, sulla compatibilità al trasporto di merce pericolosa ')
set_t(R[1], '{{?TRANSITO}}in transito ')
# terzo run diviso in tre: la data d'imbarco in un run proprio (si può evidenziare in giallo)
a, b, c = R[2], copy.deepcopy(R[2]), copy.deepcopy(R[2])
set_t(a, 'e da imbarcare il giorno '); set_t(b, '{{DATA_IMBARCO}}'); set_t(c, ' sulla ')
a.addnext(b); b.addnext(c)
set_t(R[3], 'M/N “{{NAVE}}”')

# --- tabella merci: intestazione + una riga prototipo
controlla(17, 'Caratteristiche indicate')
tb = el[17]; righe = tb.findall(q('tr'))
proto = righe[1]
for r in righe[2:]: tb.remove(r)
for k, tc in enumerate(proto.findall(q('tc'))):
    ps = tc.findall(q('p'))
    # paragrafo prototipo: il primo con un run (formato del modello), testo {{Ck}}
    p0 = next((p for p in ps if runs(p)), ps[0])
    for p in ps:
        if p is not p0: tc.remove(p)
    rr = runs(p0)
    for r in rr[1:]: r.getparent().remove(r)
    if tnodo(rr[0]) is None: etree.SubElement(rr[0], q('t'))
    rp = rr[0].find(q('rPr'))
    if rp is not None:  # niente grassetto né lingua fissi: li decide il compositore riga per riga
        for tag in ('b', 'bCs', 'lang', 'szCs') + (() if k == 5 else ('i', 'iCs')):  # corsivo solo nella colonna Stivaggio
            x = rp.find(q(tag))
            if x is not None: rp.remove(x)
    set_t(rr[0], '{{C%d}}' % (k + 1))
# righe che non si dividono fra due pagine (anche l'intestazione, ripetuta su ogni pagina)
for tr in tb.findall(q('tr')):
    trpr = tr.find(q('trPr'))
    if trpr is None: trpr = etree.Element(q('trPr')); tr.insert(1 if tr.find(q('tblPrEx')) is not None else 0, trpr)
    if trpr.find(q('cantSplit')) is None: trpr.insert(0, etree.Element(q('cantSplit')))

# --- legenda: un paragrafo prototipo al posto dei paragrafi 19–35
controlla(21, 'SW1 - Protetto'); controlla(33, 'H4 – Se la pulizia')
leg = el[21]
set_t(runs(leg)[0], '{{LEGENDA}}')
rp = runs(leg)[0].find(q('rPr'))
for tag in ('sz', 'szCs'):
    x = rp.find(q(tag))
    if x is not None: rp.remove(x)
for tag in ('sz', 'szCs'):  # 9 pt come nel certificato del 10/02/2026
    x = etree.SubElement(rp, q(tag)); x.set(q('val'), '18')
for i in list(range(19, 21)) + list(range(22, 35)): body.remove(el[i])
# legenda su due colonne (come nel certificato del 10/02/2026): tabella senza bordi 1 × 2
sp = body.find(q('sectPr')); pg = sp.find(q('pgSz')); pm = sp.find(q('pgMar'))
lato = lambda e, *n: next((int(e.get(q(k))) for k in n if e.get(q(k)) is not None), 1134)
larg = int(pg.get(q('w'))) - lato(pm, 'left', 'start') - lato(pm, 'right', 'end')
tbl = etree.Element(q('tbl')); tp = etree.SubElement(tbl, q('tblPr'))
etree.SubElement(tp, q('tblW')).attrib.update({q('w'): str(larg), q('type'): 'dxa'})
bd = etree.SubElement(tp, q('tblBorders'))
for k in ('top', 'start', 'bottom', 'end', 'insideH', 'insideV'): etree.SubElement(bd, q(k)).set(q('val'), 'nil')
etree.SubElement(tp, q('tblLayout')).set(q('type'), 'fixed')
cm = etree.SubElement(tp, q('tblCellMar'))
for k in ('start', 'end'): etree.SubElement(cm, q(k)).attrib.update({q('w'): '57', q('type'): 'dxa'})
gr = etree.SubElement(tbl, q('tblGrid'))
for _ in range(2): etree.SubElement(gr, q('gridCol')).set(q('w'), str(larg // 2))
tr = etree.SubElement(tbl, q('tr'))
for k in (1, 2):
    tc = etree.SubElement(tr, q('tc')); tcp = etree.SubElement(tc, q('tcPr')); etree.SubElement(tcp, q('tcW')).attrib.update({q('w'): str(larg // 2), q('type'): 'dxa'})
    pp = copy.deepcopy(leg); set_t(runs(pp)[0], '{{LEGENDA%d}}' % k); tc.append(pp)
leg.addprevious(tbl); body.remove(leg)

# --- blocco segregazione su una pagina nuova, tenuto insieme alla tabella
controlla(37, 'A CURA DEL COMANDO DI BORDO')
# niente salto di pagina forzato (certificato del 10/02/2026): il blocco resta unito e passa alla pagina dopo solo se non entra
for i in range(37, 42): flag(el[i], 'keepNext')

# --- tabella di segregazione: 2 righe × 2 colonne prototipo
controlla(42, 'u.t.m. Classe 1')
ts = el[42]; tr = ts.findall(q('tr'))
for r in tr[2:]: ts.remove(r)
grid = ts.find(q('tblGrid')); gc = grid.findall(q('gridCol'))
for g in gc[2:]: grid.remove(g)
LARGH = max(int(g.get(q('w'))) for g in gc[1:])  # colonne dei valori: la più larga del modello
gc[1].set(q('w'), str(LARGH))
for r in tr[:2]:
    tcs = r.findall(q('tc'))
    for c in tcs[2:]: r.remove(c)
    trpr = r.find(q('trPr'))
    if trpr is not None and trpr.find(q('cantSplit')) is None: trpr.insert(0, etree.Element(q('cantSplit')))
def cella(tc, s):
    ps = tc.findall(q('p'))
    for p in ps[1:]: tc.remove(p)
    rr = runs(ps[0])
    for r in rr[1:]: r.getparent().remove(r)
    rp = rr[0].find(q('rPr'))
    if rp is not None:
        x = rp.find(q('spacing'))
        if x is not None: rp.remove(x)
    set_t(rr[0], s)
c0 = tr[0].findall(q('tc')); c1 = tr[1].findall(q('tc'))
for c in (c0[1], c1[1]):
    w = c.find(q('tcPr')).find(q('tcW'))
    if w is not None: w.set(q('w'), str(LARGH))
cella(c0[1], '{{COL}}')
pp = c0[1].find(q('p')).find(q('pPr')); ind = pp.find(q('ind'))  # rientro destro del modello: accorciava le intestazioni ruotate
if ind is not None: pp.remove(ind)
cella(c1[0], '{{RIGA}}'); cella(c1[1], '{{VAL}}')
for c in (c0[0], c0[1], c1[0], c1[1]):  # tabella tenuta insieme al testo che la precede
    for p_ in c.findall(q('p')): flag(p_, 'keepNext')
# nota per il valore suggerito in via cautelativa (pile al litio rispetto alla classe 1), dopo la legenda dei livelli
controlla(46, '“Separato longitudinalmente')
nc = copy.deepcopy(el[48]); rr = runs(nc)
for r in rr[1:]: r.getparent().remove(r)
rp = rr[0].find(q('rPr'))
for tag in ('b', 'bCs'):
    x = rp.find(q(tag)) if rp is not None else None
    if x is not None: rp.remove(x)
set_t(rr[0], '{{?CAUTELATIVA}}2* = “Separato da” suggerito in via cautelativa (pile al litio rispetto alla classe 1).')
el[46].addnext(nc)
# frase della classe 9: solo se nel carico c'è merce di classe 9
controlla(48, 'Nessuna particolare restrizione')
set_t(runs(el[48])[0], '{{?CLASSE9}}Nessuna particolare restrizione con le merci di classe 9.')

# --- data del certificato e firma sulla stessa pagina
rd = [r for r in runs(el[64]) if tnodo(r) is not None and 'Cagliari' in (tnodo(r).text or '')]
assert len(rd) == 1, testo(el[64])
set_t(rd[0], 'Cagliari, {{DATA_CERTIFICATO}}')
for i in (64, 65): flag(el[i], 'keepNext')  # data e firma sulla stessa pagina
# righe vuote doppie prima di “Allegati” e della data: ne resta una (certificato più compatto)
for i in (58, 62):
    assert testo(el[i]).strip() == '' and not el[i].findall('.//' + q('drawing')), i
    body.remove(el[i])

xml = etree.tostring(doc, xml_declaration=True, encoding='UTF-8', standalone=True)
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as out:
    for it in z.infolist():
        out.writestr(it, xml if it.filename == 'word/document.xml' else z.read(it.filename))
segn = sorted(set(re.findall(rb'\{\{[^}]+\}\}', xml)))
print('modello scritto:', dst); print('segnaposto:', b' '.join(segn).decode())
