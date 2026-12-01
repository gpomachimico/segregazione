// Etichette di pericolo e marchio di inquinante marino per la tabella di stampa delle schede (v1.19, richiesta di Luca 01/12/2026).
// Immagini ritagliate dal PDF ufficiale MSC 108/20/Add.2 (IMDG Code, Amendment 42-24): modelli di 5.2.2.2.2
// (pagine 282–287 del Codice, 295–300 del PDF) e marchio di inquinante marino di 5.2.1.6.3 (pagina 276 del Codice), in img/etichette/.
// Classe 1: nei modelli "**" e "*" sono i posti per la divisione e il gruppo di compatibilità (5.2.2.2.1.4):
// si coprono col colore di fondo e si scrivono divisione e gruppo della voce; lasciati vuoti per il rischio sussidiario.
const ETI_DIR = 'img/etichette/';
const ETI_ARANCIO = '#e65917';   // fondo dei modelli 1, 1.4, 1.5, 1.6 nel PDF
const ETI_NOMI = { '2.1': 'Label 2.1', '2.2': 'Label 2.2', '2.3': 'Label 2.3', '3': 'Label 3', '4.1': 'Label 4.1', '4.2': 'Label 4.2', '4.3': 'Label 4.3', '5.1': 'Label 5.1', '5.2': 'Label 5.2', '6.1': 'Label 6.1', '6.2': 'Label 6.2', '7A': 'Label 7A (category I – WHITE)', '7B': 'Label 7B (category II – YELLOW)', '7C': 'Label 7C (category III – YELLOW)', '7E': 'Label 7E (fissile material)', '8': 'Label 8', '9': 'Label 9', '9A': 'Label 9A', 'MP': 'Marine pollutant mark' };
const etiImg = (f, alt) => `<img class="eti" src="${ETI_DIR}${f}.png" width="104" height="104" alt="${alt}">`;
// classe 1 con divisione e gruppo di compatibilità scritti al posto dei segnaposto (coordinate sull'immagine 400 × 400)
function eti1(div, gr, sussidiario) {
  const T = (t, y) => `<text x="200" y="${y}" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="41" fill="#111">${t}</text>`;
  const R = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${ETI_ARANCIO}"/>`;
  let f, b, nome;
  if (sussidiario || /^1\.[123]$/.test(div)) {
    f = '1'; b = R(162, 202, 76, 36) + R(181, 240, 39, 37) + (sussidiario ? '' : T(div, 234) + T(gr || '', 273));
    nome = sussidiario ? 'Label 1 (subsidiary hazard)' : `Label 1 – ${div}${gr || ''}`;
  } else { f = div; b = R(180, 202, 39, 36) + T(gr || '', 235); nome = `Label ${div}${gr || ''}`; }
  return `<svg class="eti" viewBox="0 0 400 400" width="104" height="104" role="img" aria-label="${nome}"><image href="${ETI_DIR}${f}.png" x="0" y="0" width="400" height="400"/>${b}</svg>`;
}
// un'etichetta: '1.1D', '1.4S', '1' (sussidiaria), '2.2', '7A', '9A', 'MP'...; variante con simbolo bianco dove il PDF la riporta
function etichettaHTML(cl, bianco = false) {
  const m = cl.match(/^1\.([1-6])([A-SN]?)$/);
  if (m) return eti1('1.' + m[1], m[2], false);
  if (cl === '1') return eti1('', '', true);
  if (!ETI_NOMI[cl]) return '';
  return etiImg(cl + (bianco ? 'b' : ''), ETI_NOMI[cl] + (bianco ? ' (white symbol)' : ''));
}
const ETI_BIANCO = ['2.1', '2.2', '3', '4.3', '5.2'];   // modelli riportati anche con simbolo bianco nel 5.2.2.2.2 (5.2.2.2.1.6)
// etichette della voce: classe principale e rischi sussidiari (colonne 3 e 4), con le varianti; marchio MP se "P"
function etichetteVoce(u, r) {
  const c3 = String(r['3'] || '').trim(), c4 = String(r['4'] || ''), L = [], note = [];
  const add = cl => { L.push(etichettaHTML(cl)); if (ETI_BIANCO.includes(cl)) L.push(etichettaHTML(cl, true)); };
  if (/^1\./.test(c3)) add(c3.replace(/\s+/g, ''));
  else if (c3 === '7') {
    ['7A', '7B', '7C'].forEach(add); note.push('Category of the label (I – WHITE, II – YELLOW, III – YELLOW) according to 5.1.5.3.4.');
    if (/\bFISSILE\b/.test(r['2']) && !/fissile-excepted/i.test(r['2'])) { add('7E'); note.push('Label 7E for fissile material (5.2.2.1.12.1).'); }
  } else if (c3 === '2') { ['2.1', '2.2', '2.3'].forEach(cl => L.push(etichettaHTML(cl))); note.push('Division according to the contents: see special provisions in column 6.'); }
  else if (c3 === '9' && /\b384\b/.test(String(r['6'] || ''))) add('9A');   // disposizione speciale 384: modello n. 9A
  else add(c3);
  for (const s of c4.match(/(?<![\w.])[1-9](?:\.[1-6])?(?![\w.])/g) || []) add(s === '7' ? '7A' : s);
  if (/\bP\b/.test(c4)) L.push(etichettaHTML('MP'));
  return L.filter(Boolean).join('') + note.map(t => `<div class="etinota">${t}</div>`).join('');
}
if (typeof module !== 'undefined') module.exports = { etichettaHTML, etichetteVoce };
