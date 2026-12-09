// Testi italiani per il certificato (specifica "Importa liste e Genera certificato", § 6).
// Nomi italiani delle voci DGL (colonna 2) e testi dei codici SW (7.1.5), H (7.1.6), SG (7.2.8) e SGG (7.2.5.2)
// dall'edizione italiana del Codice IMDG 42-24 (ARS Edizioni, licenza d'uso dello Studio).
// La licenza vieta l'uso in rete e la riproduzione: i testi NON sono nel repository né nell'app pubblicata.
// L'utente carica una volta il file privato (testi_it_IMDG_42-24.json, prodotto con tools/testi_it_*.py e .js);
// il file resta solo sul dispositivo (localStorage) e serve solo alla redazione del certificato.
// Fa fede il testo inglese di js/imdg.js. Ogni testo si può sostituire (modifiche salvate sul dispositivo, esportabili).
const TESTI_IT = (() => {
  const K_TESTI = 'testiIt', K_MOD = 'testiItMod';
  const mem = {};
  const st = {
    get: k => { try { return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : (mem[k] ?? null); } catch (e) { return mem[k] ?? null; } },
    set: (k, v) => { try { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); else mem[k] = v; return true; } catch (e) { return false; } },
    del: k => { try { if (typeof localStorage !== 'undefined') localStorage.removeItem(k); else delete mem[k]; } catch (e) { } }
  };
  // Convenzioni del certificato dello Studio (non testo del Codice): applicate se l'utente non le modifica
  const PREDEFINITI = { 'cod:SW23': 'non applicabile' };
  let T = null, M = null;
  const leggi = () => {
    if (T === null) { try { T = JSON.parse(st.get(K_TESTI) || 'null'); } catch (e) { T = null; } }
    if (M === null) { try { M = JSON.parse(st.get(K_MOD) || '{}'); } catch (e) { M = {}; } }
  };
  const tipo = c => (c.match(/^(SGG|SW|SG|H)\d+$/) || [])[1];
  const codiciDgl = r => ((r['16a'] || '') + ' ' + (r['16b'] || '')).match(/\b(SGG|SW|SG|H)\d+\b/g) || [];

  // Controlla il file: struttura, una voce italiana per ogni voce della DGL, un testo per ogni codice usato
  function verifica(o) {
    const err = [], avv = [];
    if (!o || typeof o !== 'object' || !o.nomi || !o.SW || !o.SG || !o.SGG || !o.H) return { err: ['file non riconosciuto: mancano nomi, SW, H, SG o SGG'], avv };
    if (o.versione && o.versione !== '42-24') err.push(`edizione ${o.versione}: l'app usa l'Emendamento 42-24`);
    const dgl = (typeof DATA !== 'undefined' && DATA.dgl) || {};
    let voci = 0;
    for (const [u, V] of Object.entries(dgl)) V.forEach((r, i) => {
      voci++;
      const n = (o.nomi[u] || [])[i];
      if (typeof n !== 'string' || !n.trim()) err.push(`UN ${u} voce ${i + 1}: nome italiano mancante`);
      for (const c of codiciDgl(r)) if (!(o[tipo(c)] || {})[c]) err.push(`${c} (UN ${u}): testo italiano mancante`);
    });
    for (const u of Object.keys(o.nomi)) if (!dgl[u] || o.nomi[u].length !== dgl[u].length) avv.push(`UN ${u}: ${o.nomi[u].length} voci nel file, ${(dgl[u] || []).length} nella DGL dell'app`);
    return { err: [...new Set(err)], avv, voci };
  }
  return {
    verifica,
    // carica il file privato; lo salva solo se non ci sono errori
    carica(o) {
      const r = verifica(o);
      if (r.err.length) return { ok: false, ...r };
      T = { versione: o.versione || '42-24', fonte: o.fonte || '', nomi: o.nomi, SW: o.SW, H: o.H, SG: o.SG, SGG: o.SGG };
      const ok = st.set(K_TESTI, JSON.stringify(T));
      return { ok, ...r, err: ok ? [] : ['spazio del browser insufficiente per salvare i testi'] };
    },
    presente() { leggi(); return !!T; },
    fonte() { leggi(); return T ? T.fonte : ''; },
    cancella() { st.del(K_TESTI); T = null; },
    // nome italiano della voce DGL (u = numero ONU, i = indice della voce): { testo, da: 'modifica' | 'codice' | null }
    nome(u, i = 0) {
      leggi();
      const m = M['nome:' + u + '/' + i]; if (m != null) return { testo: m, da: 'modifica' };
      const t = T && (T.nomi[u] || [])[i]; return t ? { testo: t, da: 'codice' } : { testo: null, da: null };
    },
    // testo italiano di un codice SW, H, SG o SGG: { testo, da: 'modifica' | 'studio' | 'codice' | null }
    codice(c) {
      leggi();
      const k = 'cod:' + c;
      if (M[k] != null) return { testo: M[k], da: 'modifica' };
      if (PREDEFINITI[k] != null) return { testo: PREDEFINITI[k], da: 'studio' };
      const t = T && (T[tipo(c)] || {})[c]; return t ? { testo: t, da: 'codice' } : { testo: null, da: null };
    },
    // testo del Codice, senza modifiche né convenzioni (per mostrarlo accanto alla modifica)
    originale(chiave) {
      leggi(); if (!T) return null;
      if (chiave.startsWith('nome:')) { const [u, i] = chiave.slice(5).split('/'); return (T.nomi[u] || [])[+i] || null; }
      const c = chiave.slice(4); return (T[tipo(c)] || {})[c] || null;
    },
    // chiavi: 'nome:<UN>/<indice>' oppure 'cod:<codice>'; testo null = torna al testo del Codice
    modifica(chiave, testo) {
      leggi();
      if (!/^(nome:\d{4}\/\d+|cod:(SGG|SW|SG|H)\d+)$/.test(chiave)) throw new Error('chiave non valida: ' + chiave);
      if (testo == null || testo === '') delete M[chiave]; else M[chiave] = String(testo);
      return st.set(K_MOD, JSON.stringify(M));
    },
    modifiche() { leggi(); return { ...M }; },
    importaModifiche(o) { leggi(); for (const [k, v] of Object.entries(o || {})) this.modifica(k, v); return Object.keys(o || {}).length; },
    PREDEFINITI
  };
})();
if (typeof module !== 'undefined') module.exports = TESTI_IT;
