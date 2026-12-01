// Etichette di pericolo e marchio di inquinante marino per la tabella di stampa delle schede (v1.18).
// Disegni semplificati dei modelli del capitolo 5.2 (5.2.1.6.3, 5.2.2.2.2), ricavati dalle colonne 3 e 4 della DGL.
// Varianti con simbolo, testo e numero bianchi: fondo interamente verde, rosso o blu (2.1, 2.2, 3, 4.3) e simbolo della 5.2 (5.2.2.2.1.6).
const ETI_COL = { rosso: '#e0211b', verde: '#3fae3f', blu: '#1f5fbf', giallo: '#ffd21f', arancio: '#f39223', bianco: '#ffffff', nero: '#111111' };
const SU = '50,3 97,50 3,50', GIU = '3,50 97,50 50,97';
const etiSimb = {
  fiamma: c => `<path fill="${c}" d="M50 11c-6 8-10 12-8 20-4-3-5-6-4-10-5 6-6 12-4 18 2 6 9 8 16 8s14-2 16-8c2-7-2-13-5-16 0 5-2 7-4 8 2-8-2-14-7-20z"/><rect x="36" y="49" width="28" height="2.4" fill="${c}"/>`,
  bombola: c => `<g transform="rotate(-18 50 31)" fill="${c}"><rect x="29" y="26.5" width="38" height="9" rx="4.5"/><rect x="66" y="28.8" width="6" height="4.4" rx="1"/></g>`,
  teschio: c => `<g fill="${c}" stroke="${c}"><circle cx="50" cy="22" r="8.5" stroke="none"/><rect x="44.5" y="26" width="11" height="7" rx="2" stroke="none"/><path d="M37 33 L63 46 M63 33 L37 46" stroke-width="3.4" stroke-linecap="round"/><circle cx="36" cy="32.5" r="2.2" stroke="none"/><circle cx="64" cy="32.5" r="2.2" stroke="none"/><circle cx="36" cy="46.5" r="2.2" stroke="none"/><circle cx="64" cy="46.5" r="2.2" stroke="none"/></g><circle cx="46.5" cy="22" r="2.4" fill="#fff"/><circle cx="53.5" cy="22" r="2.4" fill="#fff"/>`,
  fiammaCerchio: c => `<path fill="${c}" d="M50 10c-4 6-7 9-6 14-3-2-3-4-3-7-4 4-4 9-3 12h24c1-3 1-8-3-12 0 3 0 5-3 7 1-5-2-8-6-14z"/><circle cx="50" cy="38" r="7" fill="none" stroke="${c}" stroke-width="3.2"/><rect x="37" y="48" width="26" height="2.6" fill="${c}"/>`,
  bomba: c => `<g fill="${c}"><circle cx="50" cy="31" r="7"/><path d="M50 13l2 8h-4zM66 20l-5 7-3-3zM34 20l8 4-3 3zM70 33l-8 1v-3zM30 33l8-2v3zM62 45l-6-6 3-2zM38 45l3-8 3 2zM44 14l3 6-3 1zM58 15l-1 7-3-1z"/></g>`,
  trifoglio: c => { const P = (r, g) => [50 + r * Math.cos(g * Math.PI / 180), 30 + r * Math.sin(g * Math.PI / 180)].map(v => v.toFixed(2)).join(' ');
    return `<g fill="${c}"><circle cx="50" cy="30" r="2.6"/>${[-90, 30, 150].map(g => `<path d="M${P(4.6, g - 30)} L${P(14, g - 30)} A14 14 0 0 1 ${P(14, g + 30)} L${P(4.6, g + 30)} A4.6 4.6 0 0 0 ${P(4.6, g - 30)}Z"/>`).join('')}</g>`; },
  biologico: c => `<g fill="none" stroke="${c}" stroke-width="2.6"><circle cx="50" cy="21" r="6"/><circle cx="43" cy="33" r="6"/><circle cx="57" cy="33" r="6"/><circle cx="50" cy="29" r="2.5" fill="${c}"/></g>`,
  corrosivo: c => `<g fill="${c}"><g transform="rotate(30 43 19)"><rect x="40.5" y="12" width="5" height="13" rx="1"/></g><g transform="rotate(-30 57 19)"><rect x="54.5" y="12" width="5" height="13" rx="1"/></g><circle cx="38.5" cy="29.5" r="1.3"/><circle cx="38.5" cy="34" r="1.3"/><circle cx="61.5" cy="29.5" r="1.3"/><circle cx="61.5" cy="34" r="1.3"/><path d="M28 39h19v5h-6l-2-2.5-2 2.5h-9z"/><path d="M53 39.5c4-1.2 10-1.4 16 0.3v4.6c-5 1-11 1-16-0.3z"/><rect x="52" y="38.5" width="5" height="7" rx="1"/></g>`,
  pesceAlbero: c => `<g fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"><path d="M40 34V16M40 22l-7-6M40 26l8-7M40 30l-6-3"/><path d="M30 38h40"/></g><g fill="${c}"><path d="M42 52c6-7 18-7 24 0-6 7-18 7-24 0z"/><path d="M42 52l-7-6v12z"/></g><path d="M50 60 L58 66 M54 58 L62 64" stroke="#fff" stroke-width="1.2"/><circle cx="61" cy="51" r="1.2" fill="#fff"/>`
};
const etiStrisce = (n, col, x0, x1, poly, id) => `<clipPath id="${id}"><polygon points="${poly}"/></clipPath><g clip-path="url(#${id})" fill="${col}">${Array.from({ length: n }, (_, k) => { const w = (x1 - x0) / (2 * n - 1); return `<rect x="${x0 + 2 * k * w}" y="0" width="${w}" height="100"/>`; }).join('')}</g>`;
let etiN = 0;
// un'etichetta: classe ('2.2', '1.1D', '7-II', '9A', 'MP'...) e variante del simbolo (nero o bianco)
function etichettaSVG(cl, bianco = false) {
  const id = 'e' + (++etiN), ink = bianco ? '#fff' : ETI_COL.nero;
  const diam = (fill, extra = '') => `<polygon points="50,2 98,50 50,98 2,50" fill="${fill}" stroke="#555" stroke-width="0.8" stroke-dasharray="2 1.5"/>${extra}`;
  const bordo = c => `<polygon points="50,7 93,50 50,93 7,50" fill="none" stroke="${c}" stroke-width="1"/>`;
  const num = (t, c = ink, y = 87, s = 11) => `<text x="50" y="${y}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="${s}" font-weight="bold" fill="${c}">${t}</text>`;
  let b = '', m = cl.match(/^1\.([1-6])([A-SN]?)$/);
  if (cl === 'MP') b = diam('#fff') + bordo('#111') + etiSimb.pesceAlbero('#111');
  else if (m) {
    const d = '1.' + m[1], g = m[2] || '';
    if (+m[1] >= 4) b = diam(ETI_COL.arancio) + bordo('#111') + num(d, '#111', 46, 24) + num(g, '#111', 68, 13) + num('1');
    else b = diam(ETI_COL.arancio) + bordo('#111') + etiSimb.bomba('#111') + num(d, '#111', 60, 12) + num(g, '#111', 72, 12) + num('1', '#111', 87);
  } else if (cl === '1') b = diam(ETI_COL.arancio) + bordo('#111') + etiSimb.bomba('#111') + num('1', '#111');
  else if (cl === '2.1') b = diam(ETI_COL.rosso) + bordo(ink) + etiSimb.fiamma(ink) + num('2');
  else if (cl === '2.2') b = diam(ETI_COL.verde) + bordo(ink) + etiSimb.bombola(ink) + num('2');
  else if (cl === '2.3') b = diam('#fff') + bordo('#111') + etiSimb.teschio('#111') + num('2', '#111');
  else if (cl === '3') b = diam(ETI_COL.rosso) + bordo(ink) + etiSimb.fiamma(ink) + num('3');
  else if (cl === '4.1') b = diam('#fff') + etiStrisce(7, ETI_COL.rosso, 12, 88, '50,2 98,50 50,98 2,50', id) + bordo('#111') + etiSimb.fiamma('#111') + num('4', '#111');
  else if (cl === '4.2') b = diam('#fff', `<polygon points="${GIU}" fill="${ETI_COL.rosso}"/>`) + bordo('#111') + etiSimb.fiamma('#111') + num('4', '#111');
  else if (cl === '4.3') b = diam(ETI_COL.blu) + bordo(ink) + etiSimb.fiamma(ink) + num('4');
  else if (cl === '5.1') b = diam(ETI_COL.giallo) + bordo('#111') + etiSimb.fiammaCerchio('#111') + num('5.1', '#111');
  else if (cl === '5.2') b = diam(ETI_COL.giallo, `<polygon points="${SU}" fill="${ETI_COL.rosso}"/>`) + bordo('#111') + etiSimb.fiamma(ink) + num('5.2', '#111');
  else if (cl === '6.1') b = diam('#fff') + bordo('#111') + etiSimb.teschio('#111') + num('6', '#111');
  else if (cl === '6.2') b = diam('#fff') + bordo('#111') + etiSimb.biologico('#111') + num('INFECTIOUS SUBSTANCE', '#111', 62, 4.6) + num('6', '#111');
  else if (/^7/.test(cl)) {
    const cat = cl.split('-')[1] || 'I', barre = { I: 1, II: 2, III: 3 }[cat];
    b = diam('#fff', cat === 'I' ? '' : `<polygon points="${SU}" fill="${ETI_COL.giallo}"/>`) + bordo('#111') + etiSimb.trifoglio('#111')
      + num('RADIOACTIVE ' + cat, '#111', 61, 6.5) + Array.from({ length: barre }, (_, k) => `<rect x="${50 - (barre * 6 - 2) / 2 + k * 6}" y="65" width="4" height="9" fill="${ETI_COL.rosso}"/>`).join('') + num('7', '#111');
  } else if (cl === '8') b = diam('#fff', `<polygon points="${GIU}" fill="#111"/>`) + bordo('#111') + etiSimb.corrosivo('#111') + `<polygon points="50,93 93,50 7,50" fill="none" stroke="#fff" stroke-width="1"/>` + num('8', '#fff');
  else if (cl === '9' || cl === '9A') b = diam('#fff') + etiStrisce(7, '#111', 26, 74, SU, id) + bordo('#111')
    + (cl === '9A' ? '<g fill="#111"><rect x="38" y="58" width="9" height="15" rx="1"/><rect x="41" y="56" width="3" height="2"/><rect x="52" y="58" width="9" height="15" rx="1"/><rect x="55" y="56" width="3" height="2"/></g>' : '') + num('9', '#111');
  else return '';
  return `<svg class="eti" viewBox="0 0 100 100" width="104" height="104" role="img" aria-label="${cl === 'MP' ? 'Marine pollutant mark' : 'Label ' + cl}">${b}</svg>`;
}
const ETI_BIANCO = ['2.1', '2.2', '3', '4.3', '5.2'];
// etichette della voce: classe principale e rischi sussidiari (colonne 3 e 4), con le varianti nero/bianco; marchio MP se "P"
function etichetteVoce(u, r) {
  const c3 = String(r['3'] || '').trim(), c4 = String(r['4'] || ''), L = [];
  const add = cl => { L.push(etichettaSVG(cl)); if (ETI_BIANCO.includes(cl)) L.push(etichettaSVG(cl, true)); };
  if (/^1\./.test(c3)) add(c3.replace(/\s+/g, ''));
  else if (c3 === '7') ['7-I', '7-II', '7-III'].forEach(add);
  else if (c3 === '2') ['2.1', '2.2', '2.3'].forEach(cl => L.push(etichettaSVG(cl))); // aerosol e cartucce di gas: divisione secondo il contenuto (SP 63, SP 191)
  else if (c3 === '9' && /\b384\b/.test(String(r['6'] || ''))) add('9A'); // disposizione speciale 384: modello n. 9A
  else add(c3);
  for (const s of c4.match(/(?<![\w.])[1-9](?:\.[1-6])?(?![\w.])/g) || []) add(s);
  if (/\bP\b/.test(c4)) L.push(etichettaSVG('MP'));
  return L.filter(Boolean).join('') + (c3 === '2' ? '<div class="etinota">Division according to the contents: see special provisions in column 6.</div>' : '') + (c3 === '7' ? '<div class="etinota">Category of the label according to 5.1.5.3.4.</div>' : '');
}
if (typeof module !== 'undefined') module.exports = { etichettaSVG, etichetteVoce };
