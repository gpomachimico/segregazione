// Dati del certificato (specifica "Importa liste e Genera certificato", § 5): dal carico dell'app ai dati per js/certificato.js.
// Nessuna nuova regola di segregazione: i livelli vengono da coppiaCarico() di js/regole.js, come nella verifica.
//
// prepara(ingresso, R, T)
//   ingresso = { carico: [ voci del carico, con ag = dati dell'agenzia e transito ], raggr,
//                intest: { nave, richieste: ['gg/mm/aaaa', …], eta, etd }, scelta: 'etd' | 'eta', oggi: Date,
//                extra: { '<chiave unità>': { rifiuto, cer } } }   rifiuto e CER per mezzo (v1.29); accettata anche la vecchia chiave per voce
//   R = funzioni di js/regole.js (cgDati, coppiaCarico, ems, siglaNorm, TERMINE_IT)
//   T = TESTI_IT (js/testi_it.js), oppure null
// ritorna { dati (per CERTIFICATO.componi), riepilogo: { segnalazioni, coppie, scelte, daCompletare }, nomeFile }
const CERT_DATI = (() => {
  const LITIO = ['3090', '3091', '3480', '3481'];
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const vuoto = x => !x || /^[–-]$/.test(String(x).trim());
  const pulito = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  const dataIt = d => `${String(d.getDate()).padStart(2, '0')} ${MESI[d.getMonth()]} ${d.getFullYear()}`;
  const giorno = s => String(s || '').trim().slice(0, 10);
  const numUn = c => +String(c).replace(/\D/g, '');
  const ordCod = c => [{ SW: 0, H: 1, SG: 2, SGG: 3 }[c.match(/^[A-Z]+/)[0]], numUn(c)];
  const chiaveRiga = it => `${it.u}/${it.i || 0}${it.transito ? '/T' : ''}${it.ag && it.ag.vuoto ? '/V' : ''}`;
  // rifiuto e CER si indicano per ogni mezzo (stesso UN su mezzi diversi può avere CER diversi: richiesta di Luca, 14/12/2026)
  const chiaveUnita = it => chiaveRiga(it) + '@' + String((it.opz && it.opz.sigla) || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // descrizione breve (come nei certificati dello Studio, es. “Esolite”, “Motori per razzi”): la parte iniziale in maiuscolo del
  // nome italiano della DGL, con la sola iniziale maiuscola; restano maiuscole le sigle puntate (N.A.S.). Sostituibile voce per voce.
  function breve(nome) {
    const W = String(nome || '').split(/\s+/), K = [];
    for (const w of W) { if (/[a-zà-ù]/.test(w)) break; K.push(w); }
    let s = (K.length ? K : W).join(' ').replace(/[\s,;(]+$/, '');
    if ((s.match(/\(/g) || []).length > (s.match(/\)/g) || []).length) s = s.replace(/\s*\([^)]*$/, '');
    s = s.split(' ').map(w => /^([A-Z]\.){2,}$/.test(w) ? w : w.toLowerCase()).join(' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // sigla dell'unità su una riga: senza spazi attorno a trattini e barre (es. “GM845XJ-XA502HZ”); carattere ridotto se lunga
  const siglaRiga = sg => { const t = 'u.t.m.\u00a0' + String(sg).trim().replace(/\s*([-\/])\s*/g, '$1').replace(/\s+/g, '\u00a0'); return t.length > 21 ? { t, sz: Math.max(13, Math.floor(18 * 21 / t.length)) } : t; };
  const CERT_DATI_SIGLA = sg => String(sg || '').trim().replace(/\s*([-\/])\s*/g, '$1').replace(/\s+/g, ' ');
  const numero = v => String(v || '').trim().replace(/^(\d+)[.,]0+$/, '$1'); // 593.0 → 593
  const classeEt = d => d.cl + (d.sub.length ? ` (${d.sub.join('/')})` : '');

  // colonna Stivaggio: categoria, codici SW e H (16a), poi SG e SGG (16b), nell'ordine della DGL
  function stivaggio(r) {
    const a = String(r['16a'] || ''), cat = (a.match(/Category\s+(\w+)/) || [])[1];
    const L = []; if (cat) L.push('Categoria ' + cat);
    for (const c of (a.match(/\b(SW|H)\d+\b/g) || [])) L.push(c);
    for (const c of (String(r['16b'] || '').match(/\bSGG?\d+\b/g) || [])) L.push(c);
    return L;
  }

  function prepara(ing, R, T) {
    const S = [], coppieR = [], scelte = [], daCompletare = [];
    const giallo = (t, motivo) => { if (motivo) S.push(motivo); return { t, giallo: !!motivo }; };
    // mezzi esclusi dal certificato con la casella di ogni mezzo (richiesta di Luca, 14/12/2026, v1.31): fuori da tabella merci, legenda e segregazione
    const esc_ = new Set(ing.escluse || []);
    const tutte = (ing.carico || []).filter(it => !it.mhb && DATA.dgl[it.u]);
    const voci = tutte.filter(it => !esc_.has(chiaveUnita(it)));
    const escluse = [...new Set(tutte.filter(it => esc_.has(chiaveUnita(it))).map(it => `UN ${it.u} su ${(it.opz && it.opz.sigla) || '?'}${it.transito ? ' (in transito)' : ''}`))];
    if (escluse.length) scelte.push(`escluse dal certificato: ${escluse.join(', ')}`);
    const D = voci.map(it => R.cgDati(it));
    const intest = ing.intest || {}, extra = ing.extra || {};

    // ---- tabella merci: una riga per voce (UN + voce DGL) e per rifiuto/CER, da imbarcare poi in transito, per numero ONU crescente;
    // mezzi con lo stesso UN ma CER diversi (o rifiuto e non rifiuto) vanno in righe separate
    const exU = it => extra[chiaveUnita(it)] || extra[chiaveRiga(it)] || {};
    const righe = new Map();
    voci.forEach((it, k) => { const e = exU(it), c = chiaveRiga(it) + (e.rifiuto ? '/R:' + (e.cer || '') : '');
      if (!righe.has(c)) righe.set(c, { it, d: D[k], ex: e, unita: [] }); righe.get(c).unita.push({ it, d: D[k] }); });
    const ordinate = [...righe.entries()].sort(([, a], [, b]) => (!!a.it.transito - !!b.it.transito) || a.it.u.localeCompare(b.it.u) || (a.it.i || 0) - (b.it.i || 0)
      || (!!a.it.ag?.vuoto - !!b.it.ag?.vuoto) || (!!a.ex.rifiuto - !!b.ex.rifiuto) || String(a.ex.cer || '').localeCompare(String(b.ex.cer || '')));
    const merci = [], codici = new Set();
    for (const [chiave, g] of ordinate) {
      const { it, d } = g, r = d.r, ag = it.ag || {}, ex = g.ex, vuotoNR = !!ag.vuoto;
      const nm = T ? T.nome(it.u, it.i || 0) : { testo: null };
      const desc = nm.testo ? (nm.da === 'modifica' ? nm.testo : breve(nm.testo)) : r['2'];
      if (!nm.testo) S.push(`UN ${it.u}: nome italiano non disponibile (testi italiani non caricati): usato il nome inglese`);
      const c1 = [];
      if (ex.rifiuto) { c1.push({ t: 'RIFIUTI', b: true }); if (ex.cer) c1.push({ t: 'CER ' + ex.cer, b: true }); else daCompletare.push(`UN ${it.u} (${g.unita.map(x => (x.it.opz && x.it.opz.sigla) || '?').join(', ')}): codice CER del rifiuto`); }
      if (vuotoNR) c1.push({ t: 'Vuoto non ripulito', b: true }, { t: 'ex ' + desc, b: true }); else c1.push({ t: desc, b: true });
      for (const x of g.unita) if (!ex.rifiuto && x.it.ag && x.it.ag.rifiuto) S.push(`UN ${it.u} (${(x.it.opz && x.it.opz.sigla) || '?'}): la lista dell'agenzia indica “WASTE”: verificare se è un rifiuto (casella “rifiuto” e codice CER)`);
      for (const { it: x } of g.unita) {
        const a = x.ag || {}, q = [];
        if (a.massa) q.push(`Kg ${numero(a.massa)}`); if (a.volume) q.push(`L ${numero(a.volume)}`); if (a.colli) q.push(`pz ${numero(a.colli)}`);
        if (q.length && !a.vuoto) c1.push(q.join(' ')); // vuoti non ripuliti: quantità non riportata, come nei certificati dello Studio
        const sg = x.opz && x.opz.sigla;
        if (sg) c1.push(siglaRiga(sg)); else if (x.ag) c1.push(giallo('u.t.m. ?', `UN ${x.u}: sigla dell'unità di trasporto mancante`));
        for (const m of a.segn || []) S.push(`UN ${x.u}${sg ? ' (' + sg + ')' : ''}: ${m}`);
      }
      // colonne dalla DGL; dove l'agenzia indica un dato diverso si riporta il dato dell'agenzia in giallo (§ 4)
      const diff = (ag_, dgl, nome) => ag_ != null && ag_ !== '' && pulito(ag_) !== pulito(dgl) ? giallo(String(ag_), `UN ${it.u}: ${nome} indicato dall'agenzia (${ag_}) diverso dalla DGL (${vuoto(dgl) ? 'nessuno' : dgl})`) : (vuoto(dgl) ? '' : String(dgl));
      const psn = r['2'], subD = (r['4'] || '').replace(/\bP\b/g, '').replace(/See\s+\S+/g, '').replace(/^\s*–\s*$/, '').trim();
      const c4 = [];
      if (ex.rifiuto) c4.push({ t: 'WASTE UN' + it.u, b: true });
      if (vuotoNR) c4.push({ t: '“Empty uncleaned packagings or units”', b: true });
      const pa = diff(ag.psn, psn, 'nome di spedizione'); c4.push(typeof pa === 'string' ? { t: pa, b: true } : Object.assign(pa, { b: true }));
      const st = stivaggio(r); st.filter(c => /^(SW|H|SGG|SG)\d+$/.test(c)).forEach(c => codici.add(c));
      merci.push({ transito: !!it.transito, celle: [c1, [it.u], [diff(ag.classe, r['3'], 'classe')], c4, [R.ems(d)], st.map(t => ({ t, i: true })),
        [diff(ag.pg, r['5'], 'gruppo di imballaggio')], [diff(ag.sub, subD || '–', 'rischio sussidiario')]] });
    }

    // ---- legenda: tutti e soli i codici della colonna Stivaggio, SW, H, SG, SGG
    const legenda = [];
    let prec = null;
    for (const c of [...codici].sort((a, b) => { const x = ordCod(a), y = ordCod(b); return x[0] - y[0] || x[1] - y[1]; })) {
      const tipo = c.match(/^[A-Z]+/)[0];
      prec = tipo;
      const v = T ? T.codice(c) : { testo: null };
      if (v.testo) legenda.push(`${c} – ${v.testo}`);
      else { const en = (DATA.imdgCod[tipo] || {})[c] || '?'; legenda.push(giallo(`${c} – ${en}`, `${c}: testo italiano non disponibile, usato il testo inglese`)); }
    }

    // controllo (§ 5.4): ogni codice della colonna Stivaggio ha la sua voce in legenda e non ci sono voci in più
    const inTab = new Set(merci.flatMap(m => m.celle[5].map(x => x.t)).filter(c => /^(SW|H|SGG|SG)\d+$/.test(c)));
    const inLeg = new Set(legenda.map(x => (x.t || x).split(' – ')[0]).filter(Boolean));
    for (const c of inTab) if (!inLeg.has(c)) S.push(`${c}: codice della tabella senza voce in legenda`);
    for (const c of inLeg) if (!inTab.has(c)) S.push(`${c}: voce di legenda senza codice nella tabella`);

    // ---- tabella di segregazione (etichette su due righe brevi, tabella compatta: richiesta di Luca, 09/12/2026)
    const PM = {}, lev = (a, b) => { const k = Math.min(a, b) + '-' + Math.max(a, b); return PM[k] || (PM[k] = R.coppiaCarico(D[a], D[b])); };
    const unitaMiste = new Map();
    if (ing.raggr) {
      const per = new Map();
      voci.forEach((it, k) => { const s = R.siglaNorm(it.opz && it.opz.sigla); if (s && ['chiusa', 'aperta'].includes(D[k].unita)) { if (!per.has(s)) per.set(s, []); per.get(s).push(k); } });
      // stessa targa = stesso mezzo (come in Segregazione): una riga per il mezzo se porta più merci (UN diversi);
      // i mezzi con sola classe 1 restano nella riga “u.t.m. Classe 1” (richiesta di Luca, 09/12/2026)
      for (const [s, I] of per) if (new Set(I.map(k => voci[k].u)).size > 1 && !I.every(k => D[k].cl1)) unitaMiste.set(s, I);
    }
    const inMista = new Set([...unitaMiste.values()].flat());
    const G = [], cl9 = [];
    const cl1 = voci.map((it, k) => k).filter(k => D[k].cl1 && !inMista.has(k));
    if (cl1.length) G.push({ I: cl1, ord: [0, 0, 0], riga: ['u.t.m.', 'Classe 1'], col: ['u.t.m. Classe 1'], cl1: true });
    const perUn = new Map();
    voci.forEach((it, k) => {
      if (inMista.has(k) || D[k].cl1) return;
      if (D[k].cl === '9' && !LITIO.includes(it.u)) { cl9.push(k); return; }
      const c = (it.transito ? 'T' : '') + it.u; if (!perUn.has(c)) perUn.set(c, []); perUn.get(c).push(k);
    });
    for (const [c, I] of perUn) { const d = D[I[0]], t = !!voci[I[0]].transito;
      G.push({ I, transito: t, ord: [t ? 2 : 1, numUn(d.u), 0], riga: [`u.t.m. Classe ${classeEt(d)}`, `UN${d.u}`], col: [`UN${d.u}`], litio: LITIO.includes(d.u) }); }
    for (const [s, I] of unitaMiste) { const t = I.some(k => voci[k].transito), uns = [...new Set(I.map(k => 'UN ' + voci[k].u))], sg = CERT_DATI_SIGLA(voci[I[0]].opz.sigla);
      G.push({ I, transito: t, ord: [t ? 2 : 1, Math.min(...I.map(k => numUn(voci[k].u))), 1], riga: ['u.t.m.', sg], col: [sg] });
      scelte.push(`mezzo ${sg} con più merci (${uns.join(', ')}): una sola riga nella tabella di segregazione, con il livello più severo fra le coppie di merci`); }
    G.sort((a, b) => a.ord[0] - b.ord[0] || a.ord[1] - b.ord[1] || a.ord[2] - b.ord[2]);
    // classe 1: le voci stanno insieme solo se compatibili (7.2.7.1.4, 7.2.7.1.5)
    for (let x = 0; x < cl1.length; x++) for (let y = x + 1; y < cl1.length; y++) { const p = lev(cl1[x], cl1[y]);
      if (p.lev) S.push(`classe 1: UN ${voci[cl1[x]].u} (${D[cl1[x]].cl}) e UN ${voci[cl1[y]].u} (${D[cl1[y]].cl}) non compatibili (${p.motivi.map(m => m.txt).join('; ')}): non possono stare nella stessa riga “u.t.m. Classe 1”`); }
    let cautela = false;
    const val = (A, B) => {
      let m = 0, der = null, cond = null, motivi = [];
      for (const a of A.I) for (const b of B.I) { const p = lev(a, b); if (p.lev > m) m = p.lev;
        if ((p.levDer ?? p.lev) < p.lev) der = der || p; if ((p.levCond ?? p.lev) > p.lev) cond = cond || p; motivi.push(p); }
      return { m, der, cond };
    };
    const tab = G.map(() => G.map(() => null));
    for (let a = 0; a < G.length; a++) for (let b = 0; b < G.length; b++) {
      if (a === b) { tab[a][b] = '-----'; continue; }
      const { m, der, cond } = val(G[a], G[b]);
      let v = m ? String(m) : '-----', gl = false;
      if ((G[a].litio && G[b].cl1) || (G[b].litio && G[a].cl1)) { if (m < 2) { v = '2*'; gl = true; cautela = true; } }
      tab[a][b] = gl ? { t: v, giallo: true } : v;
      if (a < b) {
        const nome = `${G[a].riga.slice(1).join(' ')} / ${G[b].riga.slice(1).join(' ')}`;
        if (der) coppieR.push(`${nome}: livello ${m} indicato per intero; deroga possibile fino a ${der.levDer || 'nessuna segregazione'} (${(der.motivi.find(x => x.der) || {}).der === true ? '7.2.6.1' : (der.motivi.find(x => x.der) || {}).der || '7.2.6'}): da valutare, non applicata`);
        if (cond) coppieR.push(`${nome}: livello ${cond.levCond} se ricorrono le condizioni: ${cond.motivi.filter(x => x.cond).map(x => x.cond).join('; ')}`);
      }
    }
    if (cautela) scelte.push('pile al litio rispetto alla classe 1: “separato da” (2) suggerito in via cautelativa, oltre il calcolo del Codice');
    // simmetria
    for (let a = 0; a < G.length; a++) for (let b = 0; b < a; b++) { const x = tab[a][b], y = tab[b][a]; if ((x.t || x) !== (y.t || y)) S.push(`tabella di segregazione non simmetrica fra ${G[a].riga.join(' ')} e ${G[b].riga.join(' ')}`); }

    // ---- intestazione
    const ric = [...new Set((intest.richieste || []).map(giorno).filter(Boolean))];
    if (!ric.length) daCompletare.push('data della richiesta dell\'agenzia');
    const elenco = L => L.length < 2 ? L.join('') : L.slice(0, -1).map(x => 'del ' + x).join(', ').replace(/^del /, '') + ' e del ' + L[L.length - 1];
    const RICH = ric.length > 1 ? `alle vs. richieste del ${elenco(ric)}` : `alla vs. richiesta del ${ric[0] || '…'}`;
    const scelta = ing.scelta === 'eta' ? 'eta' : 'etd', dIm = giorno(intest[scelta] || intest.etd || intest.eta);
    const diverse = intest.eta && intest.etd && giorno(intest.eta) !== giorno(intest.etd);
    if (diverse) scelte.push(`data d'imbarco: ${scelta.toUpperCase()} (${dIm}); ETA ${giorno(intest.eta)} ed ETD ${giorno(intest.etd)} in giorni diversi`);
    if (!dIm) daCompletare.push('data d\'imbarco (ETA/ETD)');
    if (!intest.nave) daCompletare.push('nome della nave');
    const tr = voci.filter(it => it.transito);
    if (tr.length) scelte.push(`merce in transito: ${[...new Set(tr.map(it => 'UN ' + it.u))].join(', ')}`);
    for (const k of voci.keys()) if (D[k].nos) daCompletare.push(`UN ${voci[k].u} (N.A.S.): natura della merce ed eventuale gruppo di segregazione dalla scheda di sicurezza o dal multimodale (7.2.5.3, 5.4.1.5.11)`);
    const oggi = ing.oggi || new Date();
    const dati = {
      campi: { NAVE: intest.nave || '…', RICHIESTE: RICH, PERVENUTA: ric.length > 1 ? 'pervenutemi' : 'pervenutami', DATA_IMBARCO: { t: dIm || '…', giallo: !!diverse }, DATA_CERTIFICATO: dataIt(oggi) },
      cond: { TRANSITO: tr.length > 0, CLASSE9: cl9.length > 0, CAUTELATIVA: cautela },
      merci, legenda,
      segregazione: { col: G.map(g => ({ t: g.col, transito: g.transito })), righe: G.map((g, a) => ({ t: g.riga, transito: g.transito, val: tab[a] })) }
    };
    const dImF = (dIm || '').replace(/\//g, '-') || 'senza-data';
    const nomeFile = `Attestazione_pericolosita_${String(intest.nave || 'NAVE').trim().replace(/[^\w]+/g, '_')}_${dImF}.docx`;
    return { dati, riepilogo: { segnalazioni: [...new Set(S)], coppie: [...new Set(coppieR)], scelte: [...new Set(scelte)], daCompletare: [...new Set(daCompletare)] }, nomeFile, gruppi: G.length, chiavi: vociUI(tutte, exU, esc_) };
  }
  // per l'interfaccia: una scheda per voce, con i mezzi (rifiuto e CER per ciascuno)
  function vociUI(voci, exU, esc_ = new Set()) {
    const M = new Map();
    for (const it of voci) { const c = chiaveRiga(it);
      if (!M.has(c)) M.set(c, { chiave: c, u: it.u, i: it.i || 0, transito: !!it.transito, vuoto: !!(it.ag && it.ag.vuoto), unita: [] });
      const e = exU(it), a = it.ag || {}, k = chiaveUnita(it), U = M.get(c).unita;
      if (!U.some(x => x.chiave === k)) U.push({ chiave: k, sigla: (it.opz && it.opz.sigla) || '', massa: numero(a.massa || a.volume), colli: numero(a.colli), rifiuto: !!e.rifiuto, cer: e.cer || '', waste: !!a.rifiuto, escluso: esc_.has(k) }); }
    return [...M.values()].sort((a, b) => (a.transito - b.transito) || a.u.localeCompare(b.u) || a.i - b.i || (a.vuoto - b.vuoto));
  }
  return { prepara, stivaggio, chiaveRiga, chiaveUnita, LITIO, dataIt, breve, siglaRiga };
})();
if (typeof module !== 'undefined') module.exports = CERT_DATI;
