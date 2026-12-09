# Ricava il modello del certificato (modello_certificato.docx) da un certificato compilato dello Studio
# (Attestazione GRENDI STAR del 04/03/2026, .doc convertito in .docx con LibreOffice).
# Uso: python3 tools/modello_certificato.py <certificato.docx> <modello_certificato.docx>
# Il modello contiene carta intestata e firma: è un file privato, NON va nel repository (.gitignore).
#
# Segnaposto (sempre in un solo run; vedi js/certificato.js):
#   {{NOME}}            testo semplice
#   {{?COND}}           all'inizio di un paragrafo o di un run: tenuto solo se la condizione è vera, poi il segno si toglie
#   tabella merci       riga prototipo con una cella per colonna: {{C1}} … {{C8}}
#   legenda             paragrafo prototipo {{LEGENDA}}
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
for i in list(range(19, 21)) + list(range(22, 35)): body.remove(el[i])

# --- blocco segregazione su una pagina nuova, tenuto insieme alla tabella
controlla(37, 'A CURA DEL COMANDO DI BORDO')
flag(el[37], 'pageBreakBefore')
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
for i in (60, 61, 62, 63, 64, 65): flag(el[i], 'keepNext')

xml = etree.tostring(doc, xml_declaration=True, encoding='UTF-8', standalone=True)
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as out:
    for it in z.infolist():
        out.writestr(it, xml if it.filename == 'word/document.xml' else z.read(it.filename))
segn = sorted(set(re.findall(rb'\{\{[^}]+\}\}', xml)))
print('modello scritto:', dst); print('segnaposto:', b' '.join(segn).decode())
