// Lettura delle liste dell'agenzia (specifica "Importa liste e Genera certificato", § 3 e 4).
// Moduli dell'Annesso 4 del DD 303/2014 prodotti dal portale (JasperReports): "listaColli", "ListaColliTrasbordo", "CLASS_1_LIST".
// Lettura per posizione: le colonne si ricavano dalle intestazioni della tabella di ogni pagina, le righe dal numero ONU.
// Provato sulle liste GRENDI STAR del 09/02/2026 (DG_LIST e CLASS_1_LIST). L'app non corregge mai in silenzio: ogni
// differenza dalla DGL è una segnalazione (§ 4) e il dato dell'agenzia resta quello riportato.
const LISTE = (() => {
  // testo delle pagine con pdf.js: elementi { s, x, y, w } con l'origine in alto a sinistra
  async function testoPdf(pdfjsLib, dati) {
    const doc = await pdfjsLib.getDocument({ data: dati, verbosity: 0 }).promise, P = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pg = await doc.getPage(n), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
      P.push(tc.items.filter(i => i.str && i.str.trim()).map(i => { const m = pdfjsLib.Util.transform(vp.transform, i.transform); return { s: i.str.trim(), x: m[4], y: m[5], w: i.width }; }));
    }
    return P;
  }
  const DATA_RE = /(\d{2}\/\d{2}\/\d{4})(?:\s+(\d{2}:\d{2}))?/;
  const stessaRiga = (a, b) => Math.abs(a.y - b.y) < 3;
  const aDestra = (P, et) => P.filter(i => stessaRiga(i, et) && i.x > et.x + 1).sort((a, b) => a.x - b.x);
  const trova = (P, re) => P.find(i => re.test(i.s));
  // colonne: dal margine sinistro delle parole d'intestazione di ogni colonna (italiano e inglese), meno un margine
  const COLONNE = [
    ['un', /^(Numero|UN|Number)$/, 'porto'], ['psn', null], ['classe', /^(Classe o|divisione|Class or|Division)$/], ['sub', /^(Rischio\/i|sussidiario\/i|Subsidiary|risk)$/],
    ['pg', /^(Gruppo di|Imballaggio|Packing|Group \(4\))$/], ['imb', /^(Tipo di imballaggio|\(eventualmente integrato dal|codice identificazione\)|Type of packaging|supplemented|designating)/],
    ['colli', /^(Numero|colli|Number of|Packages)$/], ['massa', /^(Massa lorda o|netta o volume|Gross or Net|Mass or Volume|\(6\))$/],
    ['sigla', /^(Codice alfanumerico del|contenitore o targa o sigla|unità di trasporto del carico|e\/o chiatta|Alphanumerical code|container or label|of CTU or barge)/], ['booking', /^Booking Number$/]];
  function colonne(P) {
    const testa = P.filter(i => /^(Numero|UN|Number|Nome di spedizione|Proper Shipping)/.test(i.s)).sort((a, b) => a.y - b.y)[0];
    if (!testa) return null;
    const y0 = testa.y - 5, y1 = y0 + 75, H = P.filter(i => i.y >= y0 && i.y <= y1);
    const sx = re => { const L = H.filter(i => re.test(i.s)); return L.length ? Math.min(...L.map(i => i.x)) : null; };
    const un = H.filter(i => /^(Numero|UN|Number)$/.test(i.s) && i.x < 250);
    const colli = H.filter(i => /^(Numero|colli|Number of|Packages)$/.test(i.s) && i.x > 500);
    const b = { un: Math.min(...un.map(i => i.x)) - 4, psn: Math.max(...un.map(i => i.x + i.w)) + 4 };
    for (const [k, re] of COLONNE.slice(2)) { const x = k === 'colli' ? Math.min(...colli.map(i => i.x)) : sx(re); if (x != null) b[k] = x - 10; }
    if (b.booking != null) { const bk = H.filter(i => /^Booking Number$/.test(i.s)); b.booking = Math.max(...bk.map(i => i.x)) - 10; }
    // fine dell'intestazione: l'ultima riga di etichette (es. "of CTU or barge", "designating types")
    const ult = H.filter(i => /^(of CTU or barge|designating types|\(6\)|\(2\)|Number|Division|Group \(4\)|Packages|Mass or Volume|container or label)/.test(i.s));
    return { b, fine: Math.max(...ult.map(i => i.y)) + 3 };
  }
  const colDi = (b, x) => { let c = 'porto', m = -1; for (const [k, v] of Object.entries(b)) if (v != null && x >= v && v > m) { m = v; c = k; } return c; };
  const unisci = L => L.sort((a, b) => a.y - b.y || a.x - b.x).reduce((s, i, k, A) => s + (k && !stessaRiga(A[k - 1], i) ? ' ' : k ? ' ' : '') + i.s, '').replace(/\s+/g, ' ').trim();

  function analizza(pagine, nomeFile = '') {
    const L = { file: nomeFile, righe: [], avvisi: [] };
    pagine.forEach((P, np) => {
      const tit = trova(P, /LISTA DELLE MERCI PERICOLOSE|LIST OF DANGEROUS GOODS/i);
      const titoli = P.filter(i => /LISTA DELLE MERCI PERICOLOSE|LIST OF DANGEROUS GOODS/i.test(i.s)).map(i => i.s).join(' ');
      if (titoli && !L.titolo) L.titolo = titoli;
      const nv = trova(P, /^NAVE$/); if (nv && !L.nave) { const v = aDestra(P, nv)[0]; if (v && !/ETA/.test(v.s)) L.nave = v.s; }
      const et = trova(P, /^ETA\/ETD$/); if (et && !L.eta) { const v = aDestra(P, et).filter(i => DATA_RE.test(i.s)); if (v[0]) L.eta = v[0].s; if (v[1]) L.etd = v[1].s; }
      const dt = P.find(i => i.s === 'Data'); if (dt && !L.richiesta) { const v = aDestra(P, dt).find(i => DATA_RE.test(i.s)); if (v) L.richiesta = v.s; }
      const id = trova(P, /ID Richiesta:/); if (id && !L.id) L.id = id.s.replace(/.*ID Richiesta:\s*/, '');
      const orm = trova(P, /^Ormeggio$/); if (orm && !L.ormeggio) { const v = aDestra(P, orm)[0]; if (v) L.ormeggio = v.s; }
      const C = colonne(P); if (!C) return;
      const fineTab = Math.min(...P.filter(i => /^\*dato inserito|^Data$|^NOTE:$/.test(i.s)).map(i => i.y), 1e9);
      const corpo = P.filter(i => i.y > C.fine && i.y < fineTab - 2);
      const anc = corpo.filter(i => colDi(C.b, i.x) === 'un' && /^\d{4}\*?$/.test(i.s)).sort((a, b) => a.y - b.y);
      if (!anc.length && corpo.length) L.avvisi.push(`pagina ${np + 1}: nessuna riga riconosciuta nella tabella`);
      anc.forEach((a, k) => {
        const y0 = a.y - 4, y1 = k + 1 < anc.length ? anc[k + 1].y - 4 : fineTab;
        const blk = corpo.filter(i => i.y >= y0 && i.y < y1), per = {};
        for (const i of blk) (per[colDi(C.b, i.x)] = per[colDi(C.b, i.x)] || []).push(i);
        const v = c => unisci(per[c] || []);
        L.righe.push({ pagina: np + 1, porto: v('porto'), un: v('un'), psnTxt: v('psn'), classe: v('classe'), sub: v('sub'), pg: v('pg'), imb: v('imb'), colli: v('colli'), massaTxt: v('massa'), sigla: v('sigla'), booking: v('booking') });
      });
    });
    const t = (L.titolo || '').toUpperCase();
    L.tipo = /TRANSIT/.test(t) ? 'transito' : 'imbarco';
    L.trasbordo = /trasbordo/i.test(nomeFile);
    // righe: segni dell'agenzia
    let prec = null;
    for (const r of L.righe) {
      r.asterisco = /\*/.test([r.un, r.psnTxt, r.classe, r.sub, r.pg, r.colli, r.massaTxt, r.sigla].join(' '));
      r.un = r.un.replace(/\D/g, '');
      const p = r.psnTxt.toUpperCase();
      r.vuoto = /EMPTY\s+UNCLEANED|VUOTO\s+NON\s+(RIPULITO|BONIFICATO)/.test(p);
      r.rifiuto = /\(\s*WASTE\s*\)|\bWASTE\b|RIFIUT/.test(p);
      r.mp = /MARINE\s+POLLUTANT|INQUINANTE\s+MARINO/.test(p);
      r.lq = /\bLQ\b|LTD\.?\s*-?\s*QTY|LIMITED QUANTIT|QUANTIT[AÀ] LIMITAT/.test(p + ' ' + r.imb.toUpperCase());
      r.eq = /EXCEPTED QUANTIT|QUANTIT[AÀ] ESENT/.test(p + ' ' + r.imb.toUpperCase());
      r.psn = r.psnTxt.replace(/\(+\s*(EMPTY UNCLEANED|WASTE|MARINE POLLUTANT|INQUINANTE MARINO|LQ|LTD\.? ?QTY|LIMITED QUANTITY|EXCEPTED QUANTITY)\s*\)+/gi, ' ')
        .replace(/\b(EMPTY UNCLEANED|MARINE POLLUTANT)\b/gi, ' ').replace(/[\s,(]+$/, '').replace(/\s+/g, ' ').trim();
      const m = r.massaTxt.match(/([\d.,]+)\s*(Netto|Lordo|Netta|Lorda|Net|Gross)?\s*(Kg|L|Lt|Litri|l)?/i);
      r.massa = m ? m[1] : ''; r.tipoMassa = m && m[2] ? (/^(Netto|Netta|Net)$/i.test(m[2]) ? 'netto' : 'lordo') : '';
      r.volume = m && m[3] && /^(L|Lt|Litri|l)$/.test(m[3]);
      r.sigla = r.sigla.replace(/\*/g, '').trim();
      if (/^IDEM$/i.test(r.sigla)) { r.idem = true; r.sigla = prec || ''; }
      if (r.sigla) prec = r.sigla;
      r.porto = r.porto.replace(/\s+/g, ' ');
    }
    return L;
  }

  // ---- controlli sui dati (§ 4): segnalazioni per riga e per l'insieme delle liste
  const pulito = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  const nulla = s => !s || /^[-–]+$/.test(String(s).trim());
  const subDgl = r => ((r['4'] || '').match(/\b\d(\.\d)?\b/g) || []).sort().join('/');
  const nomeOk = (ag, dgl) => { const a = pulito(ag), d = pulito(dgl); return a === d || d.startsWith(a) || a.startsWith(d); };
  function scegliVoce(r) { // § 4.6: più voci DGL per lo stesso UN
    const V = DATA.dgl[r.un] || [];
    if (V.length < 2) return { i: 0, ambigua: false };
    let C = V.map((v, i) => i);
    const pg = nulla(r.pg) ? '' : r.pg.trim();
    const perPg = C.filter(i => (nulla(V[i]['5']) ? '' : V[i]['5']) === pg); if (perPg.length) C = perPg;
    const perNome = C.filter(i => nomeOk(r.psn, V[i]['2'])); if (perNome.length) C = perNome;
    const perCl = C.filter(i => pulito(V[i]['3']) === pulito(r.classe)); if (perCl.length) C = perCl;
    return { i: C[0], ambigua: C.length > 1, candidate: C };
  }
  function controllaRiga(r, i) {
    const S = [], V = DATA.dgl[r.un];
    if (!V) return [`numero ONU ${r.un || '?'} non presente nella DGL`];
    const d = V[i];
    if (!nomeOk(r.psn, d['2'])) S.push(`nome di spedizione diverso dalla DGL (“${d['2']}”)`);
    if (pulito(r.classe) !== pulito(d['3'])) S.push(`classe o divisione ${r.classe || '–'} diversa dalla DGL (${d['3']})`);
    if ((nulla(r.sub) ? '' : (r.sub.match(/\b\d(\.\d)?\b/g) || [r.sub]).sort().join('/')) !== subDgl(d) && !/See/.test(d['4'])) S.push(`rischi sussidiari “${r.sub || '–'}” diversi dalla DGL (${subDgl(d) || 'nessuno'})`);
    const pg = nulla(r.pg) ? '' : r.pg.trim(), pgD = nulla(d['5']) ? '' : d['5'];
    if (pg !== pgD) S.push(pgD ? `gruppo di imballaggio ${pg || 'non indicato'} diverso dalla DGL (${pgD})` : `gruppo di imballaggio ${pg} indicato, ma la DGL non lo prevede`);
    if ((/\bP\b/.test(d['4'] || '') || ['3077', '3082'].includes(r.un)) && !r.mp) S.push('inquinante marino non dichiarato (“MARINE POLLUTANT”)');
    if (r.vuoto && parseFloat(String(r.massa).replace(',', '.')) > 10) S.push(`vuoto non ripulito con ${r.massa} kg: quantità non simbolica, verificare`);
    if (!r.sigla) S.push('sigla dell\'unità di trasporto mancante');
    if (r.asterisco) S.push('dato inserito successivamente alla richiesta di approvazione (*)');
    return S;
  }
  function controlla(liste) {
    const G = [];
    const navi = [...new Set(liste.map(l => pulito(l.nave)).filter(Boolean))];
    if (navi.length > 1) G.push({ blocca: true, txt: `liste di navi diverse: ${[...new Set(liste.map(l => l.nave))].join(', ')}` });
    for (const l of liste) {
      const g = s => String(s || '').slice(0, 10).split('/').reverse().join('') + String(s || '').slice(11);
      if (l.eta && l.etd && g(l.eta) > g(l.etd)) G.push({ txt: `${l.file}: ETA (${l.eta}) successiva all'ETD (${l.etd})` });
      if (!l.righe.length) G.push({ txt: `${l.file}: nessuna merce letta` });
      if (l.tipo === 'imbarco' && (l.trasbordo || l.righe.some(r => r.porto && !/CAGLIARI|ITCAG/i.test(r.porto))))
        G.push({ domanda: true, file: l.file, txt: `${l.file}: ${l.trasbordo ? 'nome del file con “Trasbordo”' : 'porto di destinazione diverso da Cagliari'} ma intestazione “DA IMBARCARE”: trattarla come merce in transito?` });
      for (const a of l.avvisi) G.push({ txt: `${l.file}: ${a}` });
    }
    const date = [...new Set(liste.map(l => (l.richiesta || '').slice(0, 10)).filter(Boolean))];
    if (date.length > 1) G.push({ txt: `richieste con date diverse: ${date.join(', ')} (riportate tutte nel certificato)` });
    // righe: voce DGL, controlli, duplicati
    const visti = new Map();
    for (const l of liste) for (const r of l.righe) {
      const v = scegliVoce(r); r.i = v.i; r.ambigua = v.ambigua; r.candidate = v.candidate;
      r.segn = controllaRiga(r, r.i);
      if (v.ambigua) r.segn.push(`più voci della DGL compatibili (${v.candidate.map(i => 'voce ' + (i + 1)).join(', ')}): scegliere la voce`);
      const k = [r.un, pulito(r.sigla), r.massa, r.colli].join('|');
      if (visti.has(k)) r.segn.push('riga duplicata (stesso UN, sigla e quantità)'); else visti.set(k, r);
    }
    return G;
  }
  // ---- dalle liste al carico dell'app (§ 3.4)
  function nelCarico(liste, transitoPer = {}) {
    const C = [];
    for (const l of liste) {
      const tr = l.tipo === 'transito' || !!transitoPer[l.file];
      for (const r of l.righe) if (DATA.dgl[r.un]) C.push({ u: r.un, i: r.i || 0, opz: { sigla: r.sigla, unita: 'chiusa' }, transito: tr, lq: r.lq || undefined, eq: r.eq || undefined,
        ag: { massa: r.volume ? '' : r.massa, volume: r.volume ? r.massa : '', colli: r.colli, psn: r.psn, classe: r.classe, pg: nulla(r.pg) ? '' : r.pg, sub: nulla(r.sub) ? '' : r.sub, vuoto: r.vuoto, rifiuto: r.rifiuto, mp: r.mp, porto: r.porto, lista: l.id || l.file, segn: r.segn || [] } });
    }
    return C;
  }
  function intestazione(liste) {
    const prima = liste.find(l => l.nave) || {};
    return { nave: prima.nave || '', eta: prima.eta || '', etd: prima.etd || '', richieste: [...new Set(liste.map(l => (l.richiesta || '').slice(0, 10)).filter(Boolean))], id: [...new Set(liste.map(l => l.id).filter(Boolean))] };
  }
  return { testoPdf, analizza, controlla, controllaRiga, scegliVoce, nelCarico, intestazione };
})();
if (typeof module !== 'undefined') module.exports = LISTE;
