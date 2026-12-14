# Prova nel browser di "Importa liste" e "Genera certificato" (v1.21).
#   python3 test/browser_cert.py <lista1.pdf> [lista2.pdf …] --testi <testi_it.json> --modello <modello_certificato.docx>
# con un server locale sulla cartella dell'app, porta 8766. Liste, testi e modello sono file privati, fuori dal repository.
import sys, re, zipfile, io
from playwright.sync_api import sync_playwright
a = sys.argv[1:]; testi = a[a.index('--testi') + 1]; modello = a[a.index('--modello') + 1]
pdf = [x for x in a if x.endswith('.pdf')]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); ctx = b.new_context(viewport={'width': 1100, 'height': 900}, accept_downloads=True); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    # finestra di salvataggio simulata (v1.26): registra il file scritto
    pg.add_init_script("window.__salvato=null; window.showSaveFilePicker=async o=>{window.__nome=o.suggestedName; return {name:o.suggestedName, createWritable: async()=>({write: async b=>{window.__salvato=new Uint8Array(await b.arrayBuffer());}, close: async()=>{}})};};")
    pg.goto('http://localhost:8766/index.html'); pg.wait_for_timeout(800); pg.evaluate("localStorage.clear(); window.print=()=>{}")
    pg.reload(); pg.wait_for_timeout(800)
    print('certificato disattivato col carico vuoto', pg.click('#mCert') or pg.is_disabled('#ceGenera'))
    pg.click('#mImporta'); pg.set_input_files('#imPdf', pdf); pg.wait_for_timeout(3000)
    righe = pg.locator('#imAnteprima table.im tr').count() - pg.locator('#imAnteprima table.im').count()
    print('righe lette', righe, '| avvisi', pg.locator('#imAvvisi .warn').count(), '| righe gialle', pg.locator('#imAnteprima tr.gl').count())
    pg.on('dialog', lambda d: d.accept())
    pg.click('#imTrasferisci'); pg.wait_for_timeout(800)
    print('carico', pg.evaluate('carico.length'), 'raggruppa', pg.evaluate('raggr'), 'nave', pg.evaluate('nave.tipo'), 'vista cert', pg.is_visible('#vistaCert'))
    print('nave/ETA/ETD/richiesta', pg.input_value('#ceNave'), '|', pg.input_value('#ceEta'), '|', pg.input_value('#ceEtd'), '|', pg.input_value('#ceRich'))
    pg.set_input_files('#ceTesti', testi); pg.wait_for_timeout(600); print(pg.inner_text('#ceMsg'))
    pg.set_input_files('#ceModello', modello); pg.wait_for_timeout(600); print(pg.inner_text('#ceMsg'))
    print('righe del certificato', pg.locator('#ceRighe .ceR').count())
    # rifiuto con CER e nome modificato
    rif = pg.locator('#ceRighe input[data-rif]').last; rif.check(); rif.dispatch_event('change'); pg.wait_for_timeout(300)  # rifiuto indicato da Luca (v1.25: non più preselezionato)
    cer = pg.locator('#ceRighe input[data-cer]')
    if cer.count(): cer.first.fill('16.05.04*'); cer.first.dispatch_event('change'); pg.wait_for_timeout(300)
    nm = pg.locator('#ceRighe input[data-nome]').first; nm.fill('Esplosivo di prova'); nm.dispatch_event('change'); pg.wait_for_timeout(300)
    print('riepilogo', pg.inner_text('#ceRiep')[:600].replace('\n', ' | '))
    pg.click('#ceGenera'); pg.wait_for_timeout(1500)
    print('salvato', pg.evaluate('window.__nome'), '|', pg.inner_text('#ceMsg'))
    x = zipfile.ZipFile(io.BytesIO(bytes(pg.evaluate('Array.from(window.__salvato)')))).read('word/document.xml').decode()
    t = re.sub(r'<[^>]+>', '', x)
    print('segnaposto rimasti', re.findall(r'\{\{[^}]+\}\}', t), '| nome modificato', 'Esplosivo di prova' in t, '| CER', '16.05.04*' in t)
    nm.fill(''); nm.dispatch_event('change'); pg.wait_for_timeout(200)
    # due mezzi con lo stesso UN e CER diversi (v1.29): righe separate nel certificato
    pg.evaluate("carico.push(Object.assign(JSON.parse(JSON.stringify(carico.find(x=>x.u==='3082'))),{opz:{sigla:'ZZ999ZZ',unita:'chiusa'}})); mostraCarico()"); pg.click('#mCert'); pg.wait_for_timeout(400)
    rf = pg.locator('#ceRighe input[data-rif]'); print('caselle rifiuto (una per mezzo)', rf.count())
    rf.last.check(); rf.last.dispatch_event('change'); pg.wait_for_timeout(300)
    c2 = pg.locator('#ceRighe input[data-cer]').last; c2.fill('13.02.05*'); c2.dispatch_event('change'); pg.wait_for_timeout(300)
    print('righe 3082 nel certificato', pg.evaluate("CERT_DATI.prepara({carico,raggr,intest:{},extra:JSON.parse(localStorage.getItem('certExtra')||'{}')},{cgDati,coppiaCarico,ems,siglaNorm},TESTI_IT).dati.merci.filter(m=>m.celle[1][0]==='3082').map(m=>m.celle[0].map(x=>x.t||x).join(' ')).join(' // ')"))
    # esclusione di una merce (v1.30)
    sel = pg.locator('#ceRighe input[data-sel="0006/0"]'); sel.uncheck(); sel.dispatch_event('change'); pg.wait_for_timeout(300)
    print('UN 0006 escluso:', pg.locator('#ceRighe .esclusa').count(), '| nel certificato:', pg.evaluate("CERT_DATI.prepara({carico,raggr,intest:{},escluse:JSON.parse(localStorage.getItem('certEscluse')||'[]')},{cgDati,coppiaCarico,ems,siglaNorm},TESTI_IT).dati.merci.some(m=>m.celle[1][0]==='0006')"))
    sel = pg.locator('#ceRighe input[data-sel="0006/0"]'); sel.check(); sel.dispatch_event('change'); pg.wait_for_timeout(300); print('UN 0006 riattivato:', pg.locator('#ceRighe .esclusa').count() == 0)
    pg.click('#mSchede'); pg.wait_for_timeout(300); print('schede in ordine di UN', pg.evaluate("schedeCarico().map(v=>v.u).join(',')"))
    pg.click('#mSegr'); pg.wait_for_timeout(300); print('verifica: righe matrice', pg.locator('table.cgm tr').count() - 1)
    pg.screenshot(path='/tmp/segr.png', full_page=True)
    pg.click('#mCert'); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/cert.png', full_page=True)
    # Svuota: nuovo certificato (v1.24)
    pg.click('#mImporta'); pg.click('#imSvuota'); pg.wait_for_timeout(500)
    print('svuota: carico', pg.evaluate('carico.length'), '| anteprima nascosta', not pg.is_visible('#imAnteprimaBox'), '| dati richiesta', pg.evaluate("localStorage.getItem('certIntest')"), '|', pg.inner_text('#imMsg'))
    pg.click('#mCert'); pg.wait_for_timeout(300); print('dopo svuota: genera disattivato', pg.is_disabled('#ceGenera'), '| file privati', pg.inner_text('#ceFile'))
    print('errori JS', errs)
    b.close()
