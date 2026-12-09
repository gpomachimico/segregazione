// Testi italiani per il certificato (js/testi_it.js). I testi sono in un file privato fuori dal repository (licenza ARS):
//   node test/testi_it.js                      → prova il modulo con un file di prova ricavato dall'inglese
//   node test/testi_it.js <testi_it.json>      → controlla anche il file privato (completezza rispetto a js/imdg.js)
global.DATA = {}; const fs = require('fs'), path = require('path');
eval(fs.readFileSync(path.join(__dirname, '../js/imdg.js'), 'utf8'));
const T = require(path.join(__dirname, '../js/testi_it.js'));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('ERRORE', m); } };
// file di prova: stessa struttura del file privato, testi inglesi
const C = DATA.imdgCod, prova = { versione: '42-24', fonte: 'prova', nomi: {}, SW: C.SW, H: C.H, SG: C.SG, SGG: C.SGG };
for (const [u, V] of Object.entries(DATA.dgl)) prova.nomi[u] = V.map(r => r['2']);
ok(!T.presente(), 'nessun testo prima del caricamento');
ok(T.nome('1789', 0).testo === null && T.codice('SG36').testo === null, 'senza file: testi assenti');
ok(T.codice('SW23').testo === 'non applicabile' && T.codice('SW23').da === 'studio', 'SW23 = non applicabile (convenzione del certificato)');
// file incompleti o sbagliati: rifiutati
ok(!T.carica({}).ok, 'file vuoto rifiutato');
const manca = JSON.parse(JSON.stringify(prova)); delete manca.nomi['1789']; delete manca.SG.SG36;
const r1 = T.carica(manca); ok(!r1.ok && r1.err.some(e => e.includes('UN 1789')) && r1.err.some(e => e.startsWith('SG36')), 'nome o codice mancante segnalato');
ok(!T.carica({ ...prova, versione: '43-26' }).ok, 'edizione diversa rifiutata');
// file completo
const r = T.carica(prova); ok(r.ok && r.voci === 2860, 'file completo caricato: ' + JSON.stringify(r.err.slice(0, 3)));
ok(T.nome('1789', 1).testo === DATA.dgl['1789'][1]['2'] && T.nome('1789', 1).da === 'codice', 'nome della seconda voce di UN 1789');
ok(T.codice('SGG1').testo === C.SGG.SGG1, 'testo di SGG1');
// modifiche
T.modifica('nome:1789/0', 'Acido Cloridrico'); ok(T.nome('1789', 0).testo === 'Acido Cloridrico' && T.nome('1789', 0).da === 'modifica', 'nome modificato');
ok(T.originale('nome:1789/0') === DATA.dgl['1789'][0]['2'], 'originale accanto alla modifica');
T.modifica('cod:SW23', 'testo mio'); ok(T.codice('SW23').da === 'modifica', 'la modifica prevale sulla convenzione');
T.modifica('cod:SW23', null); ok(T.codice('SW23').testo === 'non applicabile', 'modifica tolta: torna la convenzione');
let eccez = false; try { T.modifica('cod:XX1', 'x'); } catch (e) { eccez = true; } ok(eccez, 'chiave non valida rifiutata');
const esp = T.modifiche(); ok(Object.keys(esp).length === 1, 'modifiche esportabili');
T.cancella(); ok(!T.presente() && T.nome('1789', 0).testo === 'Acido Cloridrico', 'testi cancellati, modifiche conservate');
// file privato, se indicato
if (process.argv[2]) {
  const f = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), v = T.verifica(f);
  ok(!v.err.length, 'file privato: ' + v.err.slice(0, 5).join('; '));
  ok(!v.avv.length, 'file privato, avvisi: ' + v.avv.slice(0, 5).join('; '));
  const usati = { SW: new Set(), H: new Set(), SG: new Set(), SGG: new Set() };
  for (const V of Object.values(DATA.dgl)) for (const r of V) for (const c of ((r['16a'] || '') + ' ' + (r['16b'] || '')).match(/\b(SGG|SW|SG|H)\d+\b/g) || []) usati[c.match(/^(SGG|SW|SG|H)/)[1]].add(c);
  for (const t of ['SW', 'H', 'SG', 'SGG']) ok(Object.keys(f[t]).sort().join() === Object.keys(C[t]).sort().join(), `${t}: stessi codici del testo inglese`);
  console.log(`file privato: ${v.voci} voci, codici usati SW ${usati.SW.size}, H ${usati.H.size}, SG ${usati.SG.size}, SGG ${usati.SGG.size}`);
}
console.log(bad ? `${bad} errori` : 'testi_it: nessun errore');
process.exit(bad ? 1 : 0);
