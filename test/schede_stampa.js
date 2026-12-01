// Tabella di stampa delle schede (v1.18): per ogni voce della DGL, ogni cella riporta il valore della colonna giusta.
// Uso: node test/schede_stampa.js
const fs = require('fs'), path = require('path'); global.DATA = {};
eval(fs.readFileSync(path.join(__dirname, '../js/imdg.js'), 'utf8'));
const { etichetteVoce } = require(path.join(__dirname, '../js/etichette.js')); global.etichetteVoce = etichetteVoce;
global.esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const src = fs.readFileSync(path.join(__dirname, '../js/scheda.js'), 'utf8');
eval(src.slice(src.indexOf("const IMDG_REF"), src.indexOf('// ---------- sezione "Schede merci"')).replace('const IMDG_REF', 'global.IMDG_REF'));
const txt = h => h.replace(/<svg[\s\S]*?<\/svg>/g, '[ETI]').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const vv = (r, k) => { const x = String(r[k] || '').replace(/\s+/g, ' ').trim(); return !x || x === '–' ? '' : x; };
let bad = 0, n = 0, eti = 0; const err = m => { if (bad++ < 40) console.log('ERRORE', m); };
for (const u in DATA.dgl) DATA.dgl[u].forEach((r, i) => {
  n++; const h = schedaTabellaHTML(u, i), C = [...h.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => txt(m[1]));
  if (C.length !== 31) return err(`UN ${u}/${i + 1}: ${C.length} celle`);
  const d = k => vv(r, k) || '-';
  const exp = {
    0: `Substance: ${r['2']}`, 1: `(1) UN No: ${u}`, 2: `(2) PSN: ${r['2']}`, 3: `(3) Class: ${d('3')}`, 4: `(4) Subsidiary Risks: ${d('4')}`, 5: `(5) Packing Group: ${d('5')}`,
    6: `(6) Special Provisions: ${d('6')}`, 7: `(7a) Limited Quantities: ${d('7a')}`, 8: `(7b) Excepted Quantities: ${d('7b')}`, 10: `(15) Emergency Schedule: ${d('15')}`,
    11: '', 12: 'Instructions', 13: 'Provisions', 14: 'Packing', 15: `(8) ${d('8')}`, 16: `(9) ${d('9')}`, 17: 'IBCs', 18: `(10) ${vv(r, '10')}`.trim(), 19: `(11) ${d('11')}`,
    20: 'Tanks', 21: `(13) ${d('13')}`, 22: `(14) ${d('14')}`, 23: '(16a) Stowage and Handling', 24: '(16b) Segregation', 27: '(17) Properties and Observations', 28: d('17') };
  for (const k in exp) if (C[k] !== exp[k]) err(`UN ${u}/${i + 1} cella ${k}: "${C[k]}" invece di "${exp[k]}"`);
  // 16a e 16b: stesse parole della DGL, separate da virgole come nel modello
  const p16 = s => s.replace(/,/g, ' ').split(/\s+/).filter(Boolean).join(' ');
  if (p16(C[25]) !== p16(d('16a'))) err(`UN ${u}/${i + 1} 16a: "${C[25]}" / "${d('16a')}"`);
  if (p16(C[26]) !== p16(d('16b'))) err(`UN ${u}/${i + 1} 16b: "${C[26]}" / "${d('16b')}"`);
  if (!/^Flashpoint:/.test(C[9])) err(`UN ${u}/${i + 1} flashpoint: "${C[9]}"`);
  const fp = C[9].replace(/^Flashpoint: ?/, '').replace(/ \(other values: see column 17\)$/, '');
  if (fp && !vv(r, '17').includes(fp)) err(`UN ${u}/${i + 1} flashpoint "${fp}" non presente nella colonna 17`);
  if (!/IMDG Code, Amendment 42-24 \(Resolution MSC\.556\(108\)\) – Dangerous Goods List/.test(txt(h))) err(`UN ${u}/${i + 1}: riferimento all'emendamento mancante`);
  const et = h.split('class="etich"')[1] || '';
  if (!/<(svg|img)/.test(et)) err(`UN ${u}/${i + 1}: nessuna etichetta`); else eti++;
  for (const m of et.matchAll(/(?:src|href)="(img\/etichette\/[^"]+)"/g)) if (!fs.existsSync(path.join(__dirname, '..', m[1]))) err(`UN ${u}/${i + 1}: immagine mancante ${m[1]}`);
  // classe 1: divisione e gruppo di compatibilità scritti sull'etichetta
  const c1 = String(r['3']).match(/^(1\.[1-6])([A-SN])$/);
  if (c1 && !(et.includes(`>${c1[2]}</text>`) && (/^1\.[456]$/.test(c1[1]) || et.includes(`>${c1[1]}</text>`)))) err(`UN ${u}/${i + 1}: divisione o gruppo mancanti sull'etichetta`);
});
console.log(`schede di stampa: ${n} voci, ${eti} con etichette; errori: ${bad}`); process.exit(bad ? 1 : 0);
