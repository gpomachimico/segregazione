// Composizione del certificato (specifica "Importa liste e Genera certificato", § 5).
// Riempie word/document.xml del modello dello Studio (modello_certificato.docx, file privato: carta intestata e firma;
// prodotto da tools/modello_certificato.py) con dati GIÀ PREPARATI: questo modulo non calcola nulla, impagina soltanto.
// Il calcolo (righe merci, legenda, tabella di segregazione con coppia()) è altrove.
//
// dati = {
//   campi: { NAVE, RICHIESTE, PERVENUTA, DATA_IMBARCO, DATA_CERTIFICATO }   valore: testo oppure { t, giallo }
//   cond:  { TRANSITO, CLASSE9 }                                           paragrafi e run marcati {{?NOME}}
//   merci: [ { transito, celle: [ 8 × [ righe ] ] } ]                       riga: testo oppure { t, b, i, giallo }
//   legenda: [ testo | { t, giallo } ]                                     '' = riga vuota fra i gruppi
//   segregazione: { col: [ { t: [righe], transito } ],        intestazioni ruotate: al massimo 2 righe brevi (es. 'u.t.m. Classe 8', 'UN3264')
//                   righe: [ { t: [righe], transito, val: [ testo | { t, giallo } ] } ] }
// }
const CERTIFICATO = (() => {
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const VERDE = '00B050';
  // ordine degli elementi di w:rPr secondo lo schema OOXML (per inserire b, i, color, highlight al posto giusto)
  const ORDINE_RPR = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint',
    'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect',
    'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];

  function componi(xml, dati, dom) {
    const P = dom && dom.DOMParser || DOMParser, S = dom && dom.XMLSerializer || XMLSerializer;
    const doc = new P().parseFromString(xml, 'application/xml');
    const tutti = (n, nome) => Array.from(n.getElementsByTagNameNS(W, nome));
    const figli = (n, nome) => Array.from(n.childNodes).filter(c => c.nodeType === 1 && c.namespaceURI === W && c.localName === nome);
    const su = (n, nome) => { while (n && !(n.namespaceURI === W && n.localName === nome)) n = n.parentNode; return n; };
    const el = nome => doc.createElementNS(W, 'w:' + nome);
    const testo = n => tutti(n, 't').map(t => t.textContent).join('');
    const conT = (radice, s) => tutti(radice, 't').filter(t => t.textContent.includes(s));
    const errori = [];

    function rPr(r) {
      let x = figli(r, 'rPr')[0];
      if (!x) { x = el('rPr'); r.insertBefore(x, r.firstChild); }
      return x;
    }
    function prop(r, nome, val) { // val: undefined = presente senza valore; null = togli
      const x = rPr(r);
      figli(x, nome).forEach(e => x.removeChild(e));
      if (val === null) return;
      const e = el(nome); if (val !== undefined) e.setAttributeNS(W, 'w:val', val);
      const pos = ORDINE_RPR.indexOf(nome);
      const dopo = Array.from(x.childNodes).find(c => c.nodeType === 1 && ORDINE_RPR.indexOf(c.localName) > pos);
      x.insertBefore(e, dopo || null);
    }
    const norm = v => (v == null ? { t: '' } : typeof v === 'object' ? v : { t: String(v) });
    // imposta il testo del run (un solo w:t) e il formato richiesto
    function scrivi(r, v, colore) {
      v = norm(v);
      const ts = tutti(r, 't'); ts.slice(1).forEach(t => t.parentNode.removeChild(t));
      ts[0].textContent = v.t; ts[0].setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
      if (v.b !== undefined) { prop(r, 'b', v.b ? undefined : null); prop(r, 'bCs', v.b ? undefined : null); }
      if (v.i !== undefined) { prop(r, 'i', v.i ? undefined : null); prop(r, 'iCs', v.i ? undefined : null); }
      if (colore) prop(r, 'color', colore);
      if (v.giallo) prop(r, 'highlight', 'yellow');
      if (v.sz) { prop(r, 'sz', String(v.sz)); prop(r, 'szCs', String(v.sz)); }
    }
    // paragrafo prototipo con un run {{X}}: una copia per riga, poi il prototipo si toglie
    function righe(p, segno, lista, colore) {
      const L = lista && lista.length ? lista : [''];
      for (const v of L) {
        const c = p.cloneNode(true);
        scrivi(conT(c, segno)[0].parentNode, v, colore);
        p.parentNode.insertBefore(c, p);
      }
      p.parentNode.removeChild(p);
    }

    // 1. condizioni {{?NOME}}: sul primo run del paragrafo = paragrafo intero, altrimenti solo il run
    for (const t of tutti(doc, 't')) {
      const m = t.textContent.match(/^\{\{\?(\w+)\}\}/); if (!m) continue;
      const r = su(t, 'r'), p = su(r, 'p');
      const primo = tutti(p, 'r').find(x => testo(x) !== '') === r;
      if (dati.cond && dati.cond[m[1]]) t.textContent = t.textContent.slice(m[0].length);
      else (primo ? p : r).parentNode.removeChild(primo ? p : r);
    }
    // 2. campi di testo
    for (const t of tutti(doc, 't')) {
      t.textContent = t.textContent.replace(/\{\{([A-Z_]+)\}\}/g, (x, k) => {
        if (!dati.campi || !(k in dati.campi)) return x;
        const v = norm(dati.campi[k]);
        if (v.giallo) prop(su(t, 'r'), 'highlight', 'yellow');
        return v.t;
      });
    }
    // 3. tabella delle merci
    const c1 = conT(doc, '{{C1}}')[0];
    if (c1) {
      const proto = su(c1, 'tr');
      for (const m of dati.merci || []) {
        const tr = proto.cloneNode(true);
        for (let k = 1; k <= 8; k++) {
          const t = conT(tr, `{{C${k}}}`)[0];
          if (t) righe(su(t, 'p'), `{{C${k}}}`, (m.celle || [])[k - 1], m.transito ? VERDE : null);
        }
        proto.parentNode.insertBefore(tr, proto);
      }
      proto.parentNode.removeChild(proto);
    } else errori.push('modello senza la riga {{C1}} della tabella merci');
    // 4. legenda: in un paragrafo {{LEGENDA}} oppure su due colonne {{LEGENDA1}} / {{LEGENDA2}} (prima colonna con la metà arrotondata per eccesso)
    const lg = conT(doc, '{{LEGENDA}}')[0], l1 = conT(doc, '{{LEGENDA1}}')[0], l2 = conT(doc, '{{LEGENDA2}}')[0];
    const LG = (dati.legenda || []).filter(x => (x && x.t !== undefined ? x.t : x) !== '');
    if (l1 && l2) { const h = Math.ceil(LG.length / 2); righe(su(l1, 'p'), '{{LEGENDA1}}', LG.slice(0, h), null); righe(su(l2, 'p'), '{{LEGENDA2}}', LG.slice(h), null); }
    else if (lg) righe(su(lg, 'p'), '{{LEGENDA}}', dati.legenda || [], null);
    else errori.push('modello senza il paragrafo {{LEGENDA}}');
    // 5. tabella di segregazione
    const tc = conT(doc, '{{COL}}')[0], seg = dati.segregazione;
    if (tc && seg) {
      const tbl = su(tc, 'tbl'), [r0, r1] = figli(tbl, 'tr');
      const cCol = su(tc, 'tc'), cRiga = su(conT(r1, '{{RIGA}}')[0], 'tc'), cVal = su(conT(r1, '{{VAL}}')[0], 'tc');
      // valori centrati; intestazioni ruotate allineate in basso e centrate nella larghezza della colonna (richiesta di Luca, 09/12/2026)
      for (const c of [cCol, cVal]) {
        for (const p of figli(c, 'p')) {
          let pp = figli(p, 'pPr')[0]; if (!pp) { pp = el('pPr'); p.insertBefore(pp, p.firstChild); }
          figli(pp, 'ind').concat(figli(pp, 'jc'), c === cCol ? figli(pp, 'spacing') : []).forEach(x => pp.removeChild(x));
          const jc = el('jc'); jc.setAttributeNS(W, 'w:val', c === cCol ? 'left' : 'center'); // testo dal basso verso l'alto: “left” = in basso
          pp.insertBefore(jc, figli(pp, 'textDirection')[0] || figli(pp, 'textAlignment')[0] || figli(pp, 'rPr')[0] || null);
        }
        let tp = figli(c, 'tcPr')[0]; if (!tp) { tp = el('tcPr'); c.insertBefore(tp, c.firstChild); }
        figli(tp, 'vAlign').forEach(x => tp.removeChild(x));
        const va = el('vAlign'); va.setAttributeNS(W, 'w:val', 'center'); tp.insertBefore(va, figli(tp, 'hideMark')[0] || null);
      }
      const grid = figli(tbl, 'tblGrid')[0], g = figli(grid, 'gridCol');
      for (const x of g.slice(1)) grid.removeChild(x);
      seg.col.forEach(() => grid.appendChild(g[1].cloneNode(true)));
      // intestazione
      for (const c of seg.col) {
        const x = cCol.cloneNode(true);
        righe(su(conT(x, '{{COL}}')[0], 'p'), '{{COL}}', c.t.map(s => ({ t: s })), c.transito ? VERDE : null);
        r0.insertBefore(x, cCol);
      }
      r0.removeChild(cCol);
      // righe
      for (const rg of seg.righe) {
        const tr = r1.cloneNode(true);
        const [a, v] = figli(tr, 'tc');
        righe(su(conT(a, '{{RIGA}}')[0], 'p'), '{{RIGA}}', rg.t.map(s => ({ t: s })), rg.transito ? VERDE : null);
        for (const val of rg.val) {
          const x = v.cloneNode(true);
          righe(su(conT(x, '{{VAL}}')[0], 'p'), '{{VAL}}', [val], rg.transito ? VERDE : null);
          tr.insertBefore(x, v);
        }
        tr.removeChild(v);
        tbl.insertBefore(tr, r1);
      }
      tbl.removeChild(r1);
      // prima colonna larga quanto la riga più lunga delle etichette, così ogni etichetta sta su due righe (tabella compatta)
      const lung = Math.max(0, ...seg.righe.flatMap(r => r.t.map(s => s.length)));
      const w0 = Math.max(+g[0].getAttributeNS(W, 'w') || 1337, Math.ceil(lung * 100 + 160));
      // colonne dei valori larghe 1 cm (567 twip), più strette se non entrano nella larghezza utile della pagina (richiesta di Luca)
      const sp = tutti(doc, 'sectPr').pop(), pz = sp && figli(sp, 'pgSz')[0], pm = sp && figli(sp, 'pgMar')[0];
      const at = (e, ...n) => { for (const k of n) { const v = e && e.getAttributeNS(W, k); if (v) return +v; } return 0; };
      const utile = (at(pz, 'w') || 11906) - (at(pm, 'left', 'start') || 1134) - (at(pm, 'right', 'end') || 1134);
      const wv = Math.max(300, Math.min(567, Math.floor((utile - w0) / Math.max(1, seg.col.length))));
      g[0].setAttributeNS(W, 'w:w', String(w0));
      figli(grid, 'gridCol').slice(1).forEach(x => x.setAttributeNS(W, 'w:w', String(wv)));
      // “-----” (nessuna segregazione) accorciato se le colonne sono strette, per non andare a capo
      const nTr = Math.max(2, Math.min(5, Math.floor(wv / 110)));
      for (const t of tutti(tbl, 't')) if (/^-{3,}$/.test(t.textContent)) t.textContent = '-'.repeat(nTr);
      // altezza della riga delle intestazioni ruotate: quanto basta per la più lunga
      const lc = Math.max(0, ...seg.col.flatMap(c => c.t.map(x => x.length))), trh = figli(figli(r0, 'trPr')[0] || r0, 'trHeight')[0];
      if (trh) trh.setAttributeNS(W, 'w:val', String(Math.max(500, Math.ceil(lc * 92 + 220))));
      for (const tr of figli(tbl, 'tr')) figli(tr, 'tc').forEach((c, k) => { const w = figli(figli(c, 'tcPr')[0] || c, 'tcW')[0]; if (w) w.setAttributeNS(W, 'w:w', String(k ? wv : w0)); });
      const tp = figli(tbl, 'tblPr')[0], tw = tp && figli(tp, 'tblW')[0];
      if (tw) tw.setAttributeNS(W, 'w:w', String(w0 + wv * seg.col.length));
      if (seg.righe.length !== seg.col.length || seg.righe.some(r => r.val.length !== seg.col.length)) errori.push('tabella di segregazione non quadrata');
    } else if (seg) errori.push('modello senza la tabella {{COL}}');
    // segnaposto rimasti
    const resti = [...new Set((testo(doc.documentElement).match(/\{\{\??[A-Z_0-9]+\}\}/g) || []))];
    if (resti.length) errori.push('segnaposto non riempiti: ' + resti.join(' '));
    return { xml: new S().serializeToString(doc), errori };
  }
  return { componi, VERDE };
})();
if (typeof module !== 'undefined') module.exports = CERTIFICATO;
