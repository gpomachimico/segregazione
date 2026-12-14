// Dati del certificato (js/cert_dati.js) sul certificato approvato GRENDI STAR del 04/03/2026:
// stesso ordine delle righe, stessi codici in legenda, stessa tabella di segregazione (2, 4, 3), transito e classe 9.
//   node test/cert_dati.js [testi_it.json]   (con il file privato controlla anche i nomi italiani)
global.DATA = {}; const fs = require('fs'), path = require('path');
eval(fs.readFileSync(path.join(__dirname, '../js/imdg.js'), 'utf8'));
const R = require(path.join(__dirname, '../js/regole.js'));
const CD = require(path.join(__dirname, '../js/cert_dati.js'));
const T = require(path.join(__dirname, '../js/testi_it.js'));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('ERRORE', m); } };
const it = (u, sigla, massa, colli, x = {}) => ({ u, i: 0, opz: { sigla, unita: 'chiusa' }, ag: { massa, colli }, ...x });
const carico = [
  it('0242', 'GM845XJ-XA046VW', '1106.0', '10'),
  it('2590', 'AE82360', '23640', '1'), it('2590', 'AE82362', '24620', '1'), it('2590', 'AE82467', '26700', '24'), it('2590', 'XA998HT', '22780', '24'),
  it('3077', 'BO38933', '29120', '1'), it('3082', 'XA733YL', '22620', '1'),
  it('3264', 'AC28718', '28080', '1'), it('3264', 'XA519ZB', '26360', '1'),
  it('3291', 'AG03449', '5680.56', '2167', { transito: true })
];
const extra = { '2590/0': { rifiuto: true, cer: '17.05.03*' }, '3077/0': { rifiuto: true, cer: '19.03.04*' }, '3082/0': { rifiuto: true, cer: '16.07.02*' }, '3264/0': { rifiuto: true, cer: '19.07.02*' }, '3291/0/T': { rifiuto: true, cer: '18.01.03*' } };
if (process.argv[2]) ok(T.carica(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))).ok, 'testi italiani caricati');
const r = CD.prepara({ carico, raggr: true, intest: { nave: 'GRENDI STAR', richieste: ['03/03/2026'], eta: '05/03/2026', etd: '05/03/2026' }, extra, oggi: new Date(2026, 2, 4) }, R, T);
const d = r.dati;
ok(d.merci.map(m => m.celle[1][0]).join() === '0242,2590,3077,3082,3264,3291', 'ordine delle righe: ' + d.merci.map(m => m.celle[1][0]));
ok(d.merci[5].transito && !d.merci[4].transito, 'UN 3291 in transito, in fondo');
const c1 = d.merci[1].celle[0].map(x => x.t || x);
ok(c1[0] === 'RIFIUTI' && c1[1] === 'CER 17.05.03*' && c1.filter(x => /^u\.t\.m\./.test(x)).length === 4 && c1.includes('Kg 26700 pz 24'), 'prima colonna UN 2590: ' + c1.join(' | '));
ok(d.merci[1].celle[3].map(x => x.t).join(' / ') === 'WASTE UN2590 / ASBESTOS, CHRYSOTILE', 'PSN del rifiuto');
ok(d.merci[1].celle[5].map(x => x.t).join(' ') === 'Categoria A SW2 H4 SG29', 'stivaggio UN 2590: ' + d.merci[1].celle[5].map(x => x.t).join(' '));
ok(d.merci[4].celle[5].map(x => x.t).join(' ') === 'Categoria B SW2 SGG1 SG36 SG49', 'stivaggio UN 3264');
const leg = d.legenda.map(x => (x.t || x).split(' – ')[0]).filter(Boolean);
ok(leg.join() === 'SW1,SW2,SW23,SW28,H4,SG29,SG36,SG49,SGG1', 'codici in legenda: ' + leg.join());
ok(d.legenda.includes('SW23 – non applicabile'), 'SW23 non applicabile');
const S = d.segregazione;
ok(S.righe.map(x => x.t.join(' ')).join(' | ') === 'u.t.m. Classe 1 | u.t.m. Classe 8 UN3264 | u.t.m. Classe 6.2 UN3291', 'righe della tabella: ' + S.righe.map(x => x.t.join(' ')).join(' | '));
ok(JSON.stringify(S.righe.map(x => x.val)) === JSON.stringify([['-----', '2', '4'], ['2', '-----', '3'], ['4', '3', '-----']]), 'valori come nel certificato: ' + JSON.stringify(S.righe.map(x => x.val)));
ok(S.righe[2].transito && S.col[2].transito, 'transito in verde nella tabella');
ok(S.col.map(c => c.t.join(' ')).join(' | ') === 'u.t.m. Classe 1 | UN3264 | UN3291', 'intestazioni delle colonne: solo UN, tranne la classe 1: ' + S.col.map(c => c.t.join(' ')).join(' | '));
ok(d.cond.TRANSITO && d.cond.CLASSE9 && !d.cond.CAUTELATIVA, 'condizioni');
ok(d.campi.RICHIESTE === 'alla vs. richiesta del 03/03/2026' && d.campi.PERVENUTA === 'pervenutami' && d.campi.DATA_IMBARCO.t === '05/03/2026' && !d.campi.DATA_IMBARCO.giallo && d.campi.DATA_CERTIFICATO === '04 marzo 2026', 'campi: ' + JSON.stringify(d.campi));
ok(r.nomeFile === 'Attestazione_pericolosita_GRENDI_STAR_05-03-2026.docx', 'nome del file: ' + r.nomeFile);
if (process.argv[2]) ok(d.merci[0].celle[0][0].t === 'Cariche di lancio per cannone', 'nome italiano: ' + d.merci[0].celle[0][0].t);
// più richieste, ETA ≠ ETD, pile al litio con classe 1, unità mista, dato dell'agenzia diverso
const r2 = CD.prepara({ carico: [it('0242', 'A1', '10', '1'), it('3480', 'B2', '5', '1'), it('1263', 'XA316NN', '1', '1'), it('1760', 'XA316NN', '1', '1', { ag: { massa: '1', colli: '1', pg: 'III' } }), it('1789', 'C3', '1', '1')],
  raggr: true, intest: { nave: 'X', richieste: ['26/08/2026', '28/08/2026'], eta: '30/08/2026', etd: '31/08/2026' }, scelta: 'etd' }, R, null);
const d2 = r2.dati;
ok(d2.campi.RICHIESTE === 'alle vs. richieste del 26/08/2026 e del 28/08/2026' && d2.campi.PERVENUTA === 'pervenutemi', 'più richieste');
ok(d2.campi.DATA_IMBARCO.giallo && d2.campi.DATA_IMBARCO.t === '31/08/2026', 'ETA ≠ ETD in giallo');
const iL = d2.segregazione.righe.findIndex(x => /UN3480/.test(x.t.join(' ')));
ok(iL > 0 && d2.segregazione.righe[iL].val[0].t === '2*' && d2.segregazione.righe[iL].val[0].giallo && d2.cond.CAUTELATIVA, 'pile al litio: 2* rispetto alla classe 1');
ok(d2.segregazione.righe.some(x => /XA316NN/.test(x.t.join(' '))) && !d2.segregazione.righe.some(x => /UN1263/.test(x.t.join(' '))), 'unità mista in una riga');
ok(r2.riepilogo.segnalazioni.some(s => /gruppo di imballaggio/.test(s)), 'PG diverso segnalato');
ok(r2.riepilogo.daCompletare.some(s => /N\.A\.S\./.test(s)), 'N.A.S. da completare');
const n = d2.segregazione.righe.length; let sim = true;
for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = d2.segregazione.righe[a].val[b], y = d2.segregazione.righe[b].val[a]; if ((x.t || x) !== (y.t || y)) sim = false; }
ok(sim, 'tabella simmetrica');
ok(d2.segregazione.righe.every(x => x.t.length === 2), 'etichette delle righe su due righe');
// descrizioni brevi e sigle su una riga (certificato approvato del 10/02/2026)
const B = CD.breve;
ok(B('ESOLITE (ESOTOLO) secca o umidificata con meno del 15% (massa) d\'acqua') === 'Esolite (esotolo)', 'breve: ' + B('ESOLITE (ESOTOLO) secca o umidificata'));
ok(B('MOTORI PER RAZZI') === 'Motori per razzi' && B('CARTUCCE PER ARMI con carica di scoppio') === 'Cartucce per armi', 'breve: motori, cartucce');
ok(B("MATERIA PERICOLOSA PER L'AMBIENTE, LIQUIDA, N.A.S.") === "Materia pericolosa per l'ambiente, liquida, N.A.S.", 'breve con N.A.S.: ' + B("MATERIA PERICOLOSA PER L'AMBIENTE, LIQUIDA, N.A.S."));
ok((CD.siglaRiga('GM845XJ - XA502HZ').t || CD.siglaRiga('GM845XJ - XA502HZ')) === 'u.t.m.\u00a0GM845XJ-XA502HZ', 'sigla su una riga: ' + CD.siglaRiga('GM845XJ - XA502HZ'));
ok(CD.siglaRiga('AD24286 - SRTU210227/0').sz < 18, 'sigla lunga: carattere ridotto');
const r3 = CD.prepara({ carico: [it('0118', 'DST28925 - OV39GD', '12900.0', '516'), it('2014', 'AF72590', '0.01', '1', { ag: { massa: '0.01', colli: '1', vuoto: true, rifiuto: true } })], raggr: true, intest: { nave: 'GRENDI STAR', richieste: ['09/02/2026'], etd: '11/02/2026 18:00' } }, R, null);
const c0 = r3.dati.merci[0].celle[0].map(x => x.t || x), cv = r3.dati.merci[1].celle[0].map(x => x.t || x);
ok(c0.includes('Kg 12900 pz 516') && c0.includes('u.t.m.\u00a0DST28925-OV39GD'), 'massa senza .0 e sigla compatta: ' + c0.join(' | '));
ok(cv[0] === 'Vuoto non ripulito' && !cv.some(x => /^Kg/.test(x)) && r3.dati.merci[1].celle[3][0].t === '“Empty uncleaned packagings or units”', 'vuoto non ripulito senza quantità: ' + cv.join(' | '));
ok(r3.riepilogo.segnalazioni.some(s => /WASTE/.test(s)), 'WASTE della lista segnalato, rifiuto non spuntato');
ok(!r3.dati.legenda.includes(''), 'legenda senza righe vuote');
// stessa targa = stesso mezzo: una riga col numero di targa e il livello più severo; mezzi con sola classe 1 nella riga della classe 1
const r4 = CD.prepara({ carico: [it('0339', 'GH262AS - XA046VW', '1', '1'), it('0012', 'GH262AS - XA046VW', '1', '1'), it('1203', 'AB123CD', '1', '1'), it('1993', 'AB123CD', '1', '1'), it('1830', 'ZZ999ZZ', '1', '1')], raggr: true, intest: {} }, R, null);
const S4 = r4.dati.segregazione;
ok(S4.righe.map(x => x.t.join(' ')).join(' | ') === 'u.t.m. Classe 1 | u.t.m. AB123CD | u.t.m. Classe 8 UN1830', 'righe con il mezzo: ' + S4.righe.map(x => x.t.join(' ')).join(' | '));
ok(S4.col[1].t.join(' ') === 'AB123CD', 'intestazione del mezzo: solo la targa');
const lv = (a, b) => R.coppiaCarico(R.cgDati({ u: a, i: 0 }), R.cgDati({ u: b, i: 0 })).lev;
ok(+S4.righe[1].val[2] === Math.max(lv('1203', '1830'), lv('1993', '1830')) || (S4.righe[1].val[2] === '-----' && Math.max(lv('1203', '1830'), lv('1993', '1830')) === 0), 'mezzo: livello più severo fra le merci: ' + S4.righe[1].val[2]);
// rifiuto e CER per mezzo (v1.29): stesso UN su mezzi diversi con CER diversi = righe separate; stesso CER = una riga
const m3077 = [it('3077', 'AA111AA', '1000', '1'), it('3077', 'BB222BB', '2000', '1'), it('3077', 'CC333CC', '3000', '1'), it('3077', 'DD444DD', '4000', '1')];
const K = CD.chiaveUnita;
const r5 = CD.prepara({ carico: m3077, raggr: true, intest: {}, extra: { [K(m3077[0])]: { rifiuto: true, cer: '19.03.04*' }, [K(m3077[1])]: { rifiuto: true, cer: '16.03.03*' }, [K(m3077[2])]: { rifiuto: true, cer: '19.03.04*' } } }, R, null);
const rr = r5.dati.merci.map(m => m.celle[0].map(x => x.t || x).join(' | '));
ok(rr.length === 3, 'UN 3077: 3 righe (non rifiuto, CER 16.03.03*, CER 19.03.04*): ' + rr.join(' // '));
ok(!/RIFIUTI/.test(rr[0]) && /DD444DD/.test(rr[0]) && /CER 16\.03\.03\*/.test(rr[1]) && /BB222BB/.test(rr[1]) && /CER 19\.03\.04\*/.test(rr[2]) && /AA111AA/.test(rr[2]) && /CC333CC/.test(rr[2]), 'righe per CER: ' + rr.join(' // '));
ok(r5.chiavi.length === 1 && r5.chiavi[0].unita.length === 4 && r5.chiavi[0].unita[1].cer === '16.03.03*', 'interfaccia: una voce con 4 mezzi, CER per mezzo');
ok(r5.dati.segregazione.righe.length === 0, 'classe 9: nessuna riga nella tabella di segregazione');
// mezzo escluso dal certificato (v1.31): solo quel mezzo esce; se si escludono tutti i mezzi di un UN, l'UN esce da tabella merci, legenda e segregazione
const r6 = CD.prepara({ carico, raggr: true, intest: {}, extra, escluse: [CD.chiaveUnita(carico[1])] }, R, null);
const c26 = r6.dati.merci.find(m => m.celle[1][0] === '2590').celle[0].map(x => x.t || x).join(' ');
ok(!/AE82360/.test(c26) && /AE82362/.test(c26), 'UN 2590: escluso solo il mezzo AE82360');
const r7 = CD.prepara({ carico, raggr: true, intest: {}, extra, escluse: [CD.chiaveUnita(carico[7]), CD.chiaveUnita(carico[8])] }, R, null);
ok(!r7.dati.merci.some(m => m.celle[1][0] === '3264') && !r7.dati.segregazione.righe.some(x => /UN3264/.test(x.t.join(' '))) && !r7.dati.legenda.some(x => /^SG36/.test(x.t || x)), 'UN 3264 con tutti i mezzi esclusi: fuori da tabella merci, segregazione e legenda');
ok(r7.chiavi.find(c => c.u === '3264').unita.every(m => m.escluso) && r7.riepilogo.scelte.some(s => /escluse dal certificato: UN 3264 su AC28718/.test(s)), 'esclusione indicata per mezzo');
console.log(bad ? `${bad} errori` : 'cert_dati: nessun errore');
process.exit(bad ? 1 : 0);
