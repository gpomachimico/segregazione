// Viste "Importa liste" e "Genera certificato" (specifica "Importa liste e Genera certificato", v1.21).
// Tutto resta sul dispositivo: i PDF dell'agenzia si leggono nel browser; il certificato si salva nella cartella delle liste
// (Chrome o Edge sul computer: File System Access API) oppure si scarica. Testi italiani e modello: file privati salvati qui.
(() => {
  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'js/lib/pdf.worker.min.js';
  // ---- archivio locale (IndexedDB): modello del certificato e cartella delle liste
  const DB = () => new Promise((ok, ko) => { const r = indexedDB.open('segregazione', 1); r.onupgradeneeded = () => r.result.createObjectStore('file'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const dbGet = async k => { const d = await DB(); return new Promise(ok => { const q = d.transaction('file').objectStore('file').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); };
  const dbSet = async (k, v) => { const d = await DB(); return new Promise(ok => { const t = d.transaction('file', 'readwrite'); t.objectStore('file').put(v, k); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); };
  const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
  const R = { cgDati, coppiaCarico, ems, siglaNorm };
  let cartella = null, liste = [], transitoPer = {};

  // =================== Importa liste ===================
  const puoCartella = 'showDirectoryPicker' in window;
  if (!puoCartella) { $('imCartella').classList.add('hide'); $('imCartellaInfo').textContent = 'Questo browser non apre le cartelle: selezionare i PDF qui sotto; il certificato sarà scaricato e andrà spostato a mano nella cartella delle liste.'; }
  async function permesso(h, scrivere) {
    const o = { mode: scrivere ? 'readwrite' : 'read' };
    if (await h.queryPermission(o) === 'granted') return true;
    return (await h.requestPermission(o)) === 'granted';
  }
  async function mostraCartella() {
    if (!cartella) return;
    $('imCartellaInfo').textContent = `Cartella: ${cartella.name}. Al salvataggio del certificato sarà proposta questa cartella.`;
    const F = [];
    try { for await (const [n, h] of cartella.entries()) if (h.kind === 'file' && /\.pdf$/i.test(n)) F.push(n); } catch (e) { $('imFile').innerHTML = '<p class="small">Consentire l\'accesso alla cartella: premere di nuovo “Scegli la cartella delle liste”.</p>'; return; }
    F.sort();
    $('imFile').innerHTML = F.length ? `<div class="small">PDF nella cartella (spuntare le liste di questo certificato):</div>${F.map(n => `<label class="ck"><input type="checkbox" data-f="${esc(n)}" ${/attestazione/i.test(n) ? '' : 'checked'}> ${esc(n)}</label>`).join('')}<button id="imLeggi" type="button">Leggi le liste spuntate</button>` : '<p class="small">Nessun PDF nella cartella.</p>';
  }
  $('imCartella').onclick = async () => {
    try { cartella = await window.showDirectoryPicker({ id: 'liste', mode: 'readwrite' }); try { await dbSet('cartella', cartella); } catch (e) { } await mostraCartella(); }
    catch (e) { if (e.name !== 'AbortError') $('imMsg').textContent = 'Cartella non aperta: ' + e.message; }
  };
  $('imFile').addEventListener('click', async e => {
    if (e.target.id !== 'imLeggi') return;
    const nomi = [...$('imFile').querySelectorAll('input[data-f]:checked')].map(i => i.dataset.f);
    if (!nomi.length) { $('imMsg').textContent = 'Nessuna lista spuntata.'; return; }
    if (!(await permesso(cartella, false))) return;
    leggi(await Promise.all(nomi.map(async n => { const f = await (await cartella.getFileHandle(n)).getFile(); return { nome: n, dati: new Uint8Array(await f.arrayBuffer()) }; })));
  });
  $('imPdf').onchange = async () => { cartella = null; await dbSet('cartella', null); $('imCartellaInfo').textContent = ''; leggi(await Promise.all([...$('imPdf').files].map(async f => ({ nome: f.name, dati: new Uint8Array(await f.arrayBuffer()) })))); };

  async function leggi(F) {
    $('imMsg').textContent = 'Lettura in corso…'; liste = []; transitoPer = {};
    for (const f of F) {
      try {
        const P = await LISTE.testoPdf(pdfjsLib, f.dati);
        if (!P.some(p => p.length)) { liste.push({ file: f.nome, righe: [], avvisi: ['PDF senza testo (scansione?): non letto'] }); continue; }
        liste.push(LISTE.analizza(P, f.nome));
      } catch (e) { liste.push({ file: f.nome, righe: [], avvisi: ['PDF non leggibile: ' + e.message] }); }
    }
    $('imMsg').textContent = ''; anteprima();
  }
  let G = [];
  function anteprima() {
    G = LISTE.controlla(liste);
    $('imAnteprimaBox').classList.remove('hide');
    $('imAvvisi').innerHTML = G.map((g, k) => `<div class="warn">${esc(g.txt)}${g.domanda ? `<label class="ck"><input type="checkbox" data-tr="${esc(g.file)}"${transitoPer[g.file] ? ' checked' : ''}> tratta la lista come merce in transito</label>` : ''}</div>`).join('');
    let h = '';
    liste.forEach((l, nl) => {
      const tr = l.tipo === 'transito' || transitoPer[l.file];
      h += `<h3 class="${tr ? 'tr' : ''}">${esc(l.file)} – ${tr ? 'in transito' : 'da imbarcare'}</h3><p class="small">${esc(l.nave || 'nave ?')} · ETA ${esc(l.eta || '?')} · ETD ${esc(l.etd || '?')} · richiesta ${esc(l.richiesta || '?')}${l.id ? ' · ' + esc(l.id) : ''}</p>`;
      h += `<table class="im"><tr><th>UN</th><th>Nome di spedizione / voce DGL</th><th>Cl.</th><th>Sus.</th><th>GI</th><th>Colli</th><th>Massa</th><th>Sigla unità</th></tr>`;
      l.righe.forEach((r, k) => {
        const V = DATA.dgl[r.un] || [], s = r.segn || [], sel = V.length > 1 ? `<br><select data-l="${nl}" data-r="${k}" data-c="i">${V.map((v, j) => `<option value="${j}"${j === r.i ? ' selected' : ''}>voce ${j + 1}${v['5'] && v['5'] !== '–' ? ' GI ' + esc(v['5']) : ''}: ${esc(v['2'].slice(0, 50))}</option>`).join('')}</select>` : '';
        h += `<tr class="${tr ? 'tr' : ''}${s.length ? ' gl' : ''}"><td>${esc(r.un)}</td><td>${esc(r.psn)}${r.vuoto ? ' <b>(vuoto non ripulito)</b>' : ''}${r.rifiuto ? ' <b>(rifiuto)</b>' : ''}${r.mp ? ' <i>(MP)</i>' : ''}${sel}${s.length ? `<ul class="segn">${s.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</td><td>${esc(r.classe)}</td><td>${esc(r.sub)}</td><td>${esc(r.pg)}</td>`
          + `<td><input data-l="${nl}" data-r="${k}" data-c="colli" value="${esc(r.colli)}" size="4"></td><td><input data-l="${nl}" data-r="${k}" data-c="massa" value="${esc(r.massa)}" size="7"> ${r.volume ? 'L' : 'kg'} ${esc(r.tipoMassa)}</td><td><input data-l="${nl}" data-r="${k}" data-c="sigla" value="${esc(r.sigla)}" size="12">${r.idem ? '<br><span class="small">IDEM</span>' : ''}</td></tr>`;
      });
      h += '</table>';
      if ((l.avvisi || []).length) h += l.avvisi.map(a => `<p class="warn">${esc(a)}</p>`).join('');
    });
    $('imAnteprima').innerHTML = h;
    $('imTrasferisci').disabled = G.some(g => g.blocca) || !liste.some(l => l.righe.length);
  }
  $('imAvvisi').addEventListener('change', e => { const f = e.target.dataset.tr; if (f != null) { transitoPer[f] = e.target.checked; anteprima(); } });
  $('imAnteprima').addEventListener('change', e => {
    const t = e.target, l = liste[+t.dataset.l]; if (!l) return; const r = l.righe[+t.dataset.r];
    if (t.dataset.c === 'i') r.i = +t.value; else r[t.dataset.c] = t.value.trim();
    // i controlli si rifanno sui dati corretti; la scelta della voce resta quella fatta
    const scelte = liste.map(x => x.righe.map(y => y.i));
    LISTE.controlla(liste); liste.forEach((x, a) => x.righe.forEach((y, b) => { if (y.i !== scelte[a][b]) { y.i = scelte[a][b]; y.ambigua = false; y.segn = LISTE.controllaRiga(y, y.i); } }));
    anteprima();
  });
  $('imTrasferisci').onclick = () => {
    if (carico.length && !confirm('Il carico attuale sarà sostituito dalle merci delle liste. Continuare?')) return;
    carico = LISTE.nelCarico(liste, transitoPer);
    raggr = true; $('cgRagg').checked = true; try { localStorage.setItem('raggruppa', '1'); } catch (e) { }
    nave.tipo = 'roro'; $('nvTipo').value = 'roro'; $('nvTipo').dispatchEvent(new Event('change'));
    const I = LISTE.intestazione(liste);
    ls('certIntest', { nave: I.nave, eta: I.eta, etd: I.etd, richieste: I.richieste, id: I.id, liste: liste.map(l => l.file) });
    ls('certEscluse', []); ls('certExtra', {}); // rifiuti e CER li indica Luca dopo la verifica (anche se la lista riporta “WASTE”)
    mostraCarico(); vista('cert');
  };

  // svuota tutto per passare a un altro certificato (richiesta di Luca, 09/12/2026)
  $('imSvuota').onclick = async () => {
    if (!confirm('Svuotare liste, carico e dati della richiesta per preparare un nuovo certificato?')) return;
    liste = []; transitoPer = {}; G = []; cartella = null;
    try { await dbSet('cartella', null); } catch (e) { }
    ['certIntest', 'certExtra', 'certEscluse'].forEach(k => { try { localStorage.removeItem(k); } catch (e) { } });
    $('imPdf').value = ''; $('imFile').innerHTML = ''; $('imAvvisi').innerHTML = ''; $('imAnteprima').innerHTML = '';
    $('imAnteprimaBox').classList.add('hide'); $('imCartellaInfo').textContent = puoCartella ? '' : $('imCartellaInfo').textContent;
    $('ceOggi').value = ''; $('ceMsg').textContent = '';
    carico = []; mostraCarico();
    $('imMsg').textContent = 'Svuotato: scegliere la cartella o i PDF del nuovo certificato.';
  };

  // =================== Genera certificato ===================
  const intest = () => ls('certIntest') || {};
  function campiIntest() {
    const I = intest();
    $('ceNave').value = I.nave || ''; $('ceRich').value = (I.richieste || []).join(', '); $('ceEta').value = I.eta || ''; $('ceEtd').value = I.etd || '';
    $('ceScelta').value = I.scelta || 'etd';
    if (!$('ceOggi').value) $('ceOggi').value = new Date().toISOString().slice(0, 10);
  }
  ['ceNave', 'ceRich', 'ceEta', 'ceEtd', 'ceScelta'].forEach(id => $(id).addEventListener('change', () => {
    const I = intest(); Object.assign(I, { nave: $('ceNave').value.trim(), richieste: $('ceRich').value.split(/[,;]+/).map(s => s.trim()).filter(Boolean), eta: $('ceEta').value.trim(), etd: $('ceEtd').value.trim(), scelta: $('ceScelta').value });
    ls('certIntest', I); aggiornaCert();
  }));
  $('ceOggi').addEventListener('change', () => aggiornaCert());
  async function statoFile() {
    const m = await dbGet('modello');
    $('ceFile').innerHTML = `<p class="small">Testi italiani: ${TESTI_IT.presente() ? 'caricati' : '<b>non caricati</b> (nel certificato i nomi e la legenda restano in inglese)'} · Modello: ${m ? 'caricato' : '<b>non caricato</b>'}${cartella ? ` · Cartella: ${esc(cartella.name)}` : ''}</p>`;
    return !!m;
  }
  $('ceTesti').onchange = async () => {
    const f = $('ceTesti').files[0]; if (!f) return;
    try { const r = TESTI_IT.carica(JSON.parse(await f.text())); $('ceMsg').textContent = r.ok ? `Testi italiani caricati (${r.voci} voci).` : 'File non valido: ' + r.err.slice(0, 3).join('; '); }
    catch (e) { $('ceMsg').textContent = 'File non leggibile: ' + e.message; }
    statoFile(); aggiornaCert();
  };
  $('ceModello').onchange = async () => {
    const f = $('ceModello').files[0]; if (!f) return;
    try { const z = await JSZip.loadAsync(await f.arrayBuffer()), x = await z.file('word/document.xml').async('string');
      if (!/\{\{C1\}\}/.test(x.replace(/<[^>]+>/g, ''))) { $('ceMsg').textContent = 'Il file non è il modello con i segnaposto ({{C1}} mancante).'; return; }
      const ok = await dbSet('modello', await f.arrayBuffer()) && await dbGet('modello'); $('ceMsg').textContent = ok ? 'Modello caricato: resta salvato su questo dispositivo.' : 'Il browser non ha salvato il modello (navigazione privata?): riprovare in una finestra normale.'; }
    catch (e) { $('ceMsg').textContent = 'Modello non leggibile: ' + e.message; }
    statoFile();
  };
  let ultimo = null;
  function prepara() {
    const I = intest(), o = $('ceOggi').value ? new Date($('ceOggi').value + 'T12:00') : new Date();
    return CERT_DATI.prepara({ carico, raggr, intest: I, scelta: I.scelta, oggi: o, extra: ls('certExtra') || {}, escluse: ls('certEscluse') || [] }, R, TESTI_IT);
  }
  const lista = (t, L, cls) => L.length ? `<h3>${t}</h3><ul class="segnalate">${L.map(x => `<li class="${cls || ''}">${esc(x)}</li>`).join('')}</ul>` : '';
  function aggiornaCert() {
    $('ceGenera').disabled = !carico.length;
    if (!carico.length) { $('ceRighe').innerHTML = '<p class="small">Carico vuoto: importare le liste o inserire le merci nella vista Segregazione.</p>'; $('ceRiep').innerHTML = ''; return; }
    ultimo = prepara();
    const ex = ls('certExtra') || {};
    $('ceRighe').innerHTML = ultimo.chiavi.map(c => {
      const n = TESTI_IT.nome(c.u, c.i), orig = TESTI_IT.originale(`nome:${c.u}/${c.i}`), vis = n.da === 'modifica' ? n.testo : CERT_DATI.breve(n.testo || '');
      // rifiuto e CER per ogni mezzo (v1.29): stesso UN su mezzi diversi può avere CER diversi
      const un = c.unita.map(m => `<div class="ceU"><span class="small">u.t.m. ${esc(m.sigla || '?')}${m.massa ? ` · Kg ${esc(m.massa)}` : ''}${m.colli ? ` · pz ${esc(m.colli)}` : ''}${m.waste ? ' · <i>WASTE nella lista</i>' : ''}</span>
        <label class="ck"><input type="checkbox" data-rif="${esc(m.chiave)}"${m.rifiuto ? ' checked' : ''}> rifiuto</label>${m.rifiuto ? `<input type="text" data-cer="${esc(m.chiave)}" value="${esc(m.cer)}" placeholder="codice CER, es. 17.05.03*" style="width:13em">` : ''}</div>`).join('');
      if (c.esclusa) return `<div class="ceR esclusa"><label class="ck"><input type="checkbox" data-sel="${esc(c.chiave)}"> <b>UN ${esc(c.u)}</b>${DATA.dgl[c.u].length > 1 ? ` (voce ${c.i + 1})` : ''}${c.transito ? ' – in transito' : ''}${c.vuoto ? ' – vuoto non ripulito' : ''} – esclusa dal certificato</label></div>`;
      return `<div class="ceR${c.transito ? ' tr' : ''}"><label class="ck"><input type="checkbox" data-sel="${esc(c.chiave)}" checked title="nel certificato"> <b>UN ${esc(c.u)}</b></label>${DATA.dgl[c.u].length > 1 ? ` (voce ${c.i + 1})` : ''}${c.transito ? ' – in transito' : ''}${c.vuoto ? ' – vuoto non ripulito' : ''}
        <input type="text" data-nome="${c.u}/${c.i}" value="${esc(vis)}" placeholder="${esc(DATA.dgl[c.u][c.i]['2'])}">${orig ? `<div class="small">Codice: ${esc(orig)}</div>` : ''}${un}</div>`;
    }).join('');
    const r = ultimo.riepilogo;
    $('ceRiep').innerHTML = `<p class="small">File: ${esc(ultimo.nomeFile)}</p>` + lista('Segnalazioni (in giallo nel certificato)', r.segnalazioni, 'gl') + lista('Coppie con condizioni o deroghe', r.coppie) + lista('Scelte', r.scelte) + lista('Da completare a mano', r.daCompletare) + (Object.values(r).every(x => !x.length) ? '<p class="small">Nessuna segnalazione.</p>' : '');
  }
  $('ceRighe').addEventListener('change', e => {
    const t = e.target, ex = ls('certExtra') || {};
    if (t.dataset.nome) { const [u, i] = t.dataset.nome.split('/'); const orig = TESTI_IT.originale(`nome:${u}/${i}`); TESTI_IT.modifica(`nome:${u}/${i}`, t.value.trim() && t.value.trim() !== orig && t.value.trim() !== CERT_DATI.breve(orig || '') ? t.value.trim() : null); }
    if (t.dataset.sel) { const E = new Set(ls('certEscluse') || []); if (t.checked) E.delete(t.dataset.sel); else E.add(t.dataset.sel); ls('certEscluse', [...E]); }
    if (t.dataset.rif) { ex[t.dataset.rif] = Object.assign(ex[t.dataset.rif] || {}, { rifiuto: t.checked }); ls('certExtra', ex); }
    if (t.dataset.cer) { ex[t.dataset.cer] = Object.assign(ex[t.dataset.cer] || {}, { cer: t.value.trim() }); ls('certExtra', ex); }
    aggiornaCert();
  });
  $('ceStampa').onclick = () => { if (!ultimo) return; const I = intest(); stampaReport(`<h1>Riepilogo del certificato – ${esc(I.nave || '')}</h1><p class="nota">${esc(ultimo.nomeFile)}${(I.liste || []).length ? ' · liste: ' + I.liste.map(esc).join(', ') : ''}</p>${$('ceRiep').innerHTML}`); };
  // salvataggio: ogni volta si sceglie cartella e nome del file (richiesta di Luca, 09/12/2026); proposta la cartella delle liste
  const puoSalva = 'showSaveFilePicker' in window;
  $('ceGenera').onclick = async () => {
    const msg = t => { $('ceMsg').textContent = t; };
    try {
      aggiornaCert();
      if (!ultimo) { msg('Carico vuoto: nessun certificato da generare.'); return; }
      const nome = ultimo.nomeFile;
      // la finestra di salvataggio va aperta subito, finché vale il clic; il file si scrive dopo averlo preparato
      let dest = null;
      if (puoSalva) {
        try {
          const o = { suggestedName: nome, types: [{ description: 'Documento Word', accept: { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] } }] };
          try { dest = await window.showSaveFilePicker(Object.assign({ id: 'certificato', startIn: cartella || 'documents' }, o)); }
          catch (e) { if (e.name === 'AbortError') throw e; dest = await window.showSaveFilePicker(o); }
        } catch (e) { if (e.name === 'AbortError') { msg('Salvataggio annullato.'); return; } dest = null; }
      }
      msg('Generazione del certificato…');
      const m = await dbGet('modello');
      if (!m) { msg('Manca il modello del certificato: scegliere il file “Modello certificato.docx” (campo “Modello del certificato” in “File privati”), poi premere di nuovo “Genera certificato”.'); $('ceModello').scrollIntoView({ block: 'center' }); $('ceModello').focus(); return; }
      const z = await JSZip.loadAsync(m), r = CERTIFICATO.componi(await z.file('word/document.xml').async('string'), ultimo.dati);
      if (r.errori.length) { msg('Errore nel modello: ' + r.errori.join('; ')); return; }
      z.file('word/document.xml', r.xml);
      const blob = await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
      if (dest) {
        try { const w = await dest.createWritable(); await w.write(blob); await w.close(); msg(`Certificato salvato: ${dest.name}.`); return; }
        catch (e) { msg(`Non è stato possibile salvare il file (${e.message}): il certificato viene scaricato.`); }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      msg(`Certificato scaricato: ${nome}. ${puoSalva ? '' : 'Questo browser non permette di scegliere la cartella: spostarlo nella cartella delle liste dell\'agenzia.'}`);
    } catch (e) { msg('Errore nella generazione del certificato: ' + (e && e.message || e)); console.error(e); }
  };
  window.vistaAperta = v => { if (v === 'cert') { campiIntest(); statoFile(); aggiornaCert(); } };
  $('mImporta').onclick = () => vista('importa'); $('mCert').onclick = () => vista('cert');
  (async () => { try { cartella = await dbGet('cartella'); if (cartella) $('imCartellaInfo').textContent = `Ultima cartella: ${cartella.name} (premere “Scegli la cartella delle liste” per riaprirla).`; } catch (e) { } })();
})();
