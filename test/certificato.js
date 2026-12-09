// Composizione del certificato (js/certificato.js) con il modello dello Studio (file privato, fuori dal repository).
// Rifà il certificato GRENDI STAR del 04/03/2026 con i dati di quel certificato e lo confronta col testo atteso.
//   node test/certificato.js <modello_certificato.docx> [uscita.docx]
// Richiede jszip e @xmldom/xmldom (npm i --no-save jszip @xmldom/xmldom, fuori dalla cartella dell'app).
const fs = require('fs'), path = require('path');
const JSZip = require('jszip'), { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const C = require(path.join(__dirname, '../js/certificato.js'));
const mod = process.argv[2];
if (!mod) { console.log('certificato: indicare il modello (file privato); prova saltata'); process.exit(0); }
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('ERRORE', m); } };

const B = t => ({ t, b: true }), I = t => ({ t, i: true });
const dati = {
  campi: { NAVE: 'GRENDI STAR', RICHIESTE: 'alla vs. richiesta del 03/03/2026', PERVENUTA: 'pervenutami', DATA_IMBARCO: '05/03/2026', DATA_CERTIFICATO: '04 marzo 2026' },
  cond: { TRANSITO: true, CLASSE9: true },
  merci: [
    { celle: [[B('Cariche di lancio per cannone'), 'Kg 1106.0 pz 10', 'u.t.m. GM845XJ-XA046VW'], ['0242'], ['1.3C'], [B('CHARGE, PROPELLING, FOR CANNON')], ['F-B, S-X'], [I('Categoria 03'), I('SW1')], [''], ['']] },
    { celle: [[B('RIFIUTI UN2590'), B('CER 17.05.03*'), 'Kg 23640 pz 1', 'u.t.m. AE82360', 'Kg 24620 pz 1', 'u.t.m. AE82362', 'Kg 26700 pz 24', 'u.t.m. AE82467', 'Kg 22780 pz 24', 'u.t.m. XA998HT'], ['2590'], ['9'], [B('WASTE UN2590'), B('ASBESTOS, CHRYSOTILE')], ['F-A, S-F'], [I('Categoria A.'), I('SW2'), I('H4'), I('SG29')], ['III'], ['']] },
    { celle: [[B('RIFIUTI'), B('CER 19.03.04*'), 'Kg 29120 pz 1', 'u.t.m. BO38933'], ['3077'], ['9'], [B('WASTE UN3077'), B('ENVIRONMENTALLY HAZARDOUS SUBSTANCE, SOLID, N.O.S.')], ['F-A, S-F'], [I('Categoria A.'), I('SW23')], ['III'], ['']] },
    { celle: [[B('RIFIUTI'), B('CER 16.07.02*'), 'Kg 22620 pz 1', 'u.t.m. XA733YL'], ['3082'], ['9'], [B('WASTE UN3082'), B('ENVIRONMENTALLY HAZARDOUS SUBSTANCE, LIQUID, N.O.S.')], ['F-A, S-F'], [I('Categoria A.')], ['III'], ['']] },
    { celle: [[B('RIFIUTI'), B('CER 19.07.02*'), 'Kg 28080 pz 1', 'u.t.m. AC28718', 'Kg 26360 pz 1', 'u.t.m. XA519ZB'], ['3264'], ['8'], [B('WASTE UN3264'), B('CORROSIVE LIQUID, ACID, INORGANIC, N.O.S.')], ['F-A, S-B'], [I('Categoria B'), I('SW2'), I('SGG1'), I('SG36'), I('SG49')], ['III'], ['']] },
    { transito: true, celle: [[B('RIFIUTI'), B('CER 18.01.03*'), 'Kg 5680.56 pz 2167', 'u.t.m. AG03449'], ['3291'], ['6.2'], [B('WASTE UN3291'), B('CLINICAL WASTE, Unspecified, NOS or (BIO)MEDICAL WASTE, NOS or REGULATED MEDICAL WASTE, NOS')], ['F-A, S-T'], [I('SW28')], ['**', 'Vedi', 'P621'], ['']] }
  ],
  legenda: ['SW1 – Protetto da fonti di calore.', 'SW2 – Lontano da alloggiamenti.', 'SW23 – non applicabile', 'SW28 – Come approvato dall’autorità competente del paese d’origine.', '',
    'H4 – Se la pulizia delle stive deve essere fatta in mare, …', '', 'SG29 – Segregazione delle derrate alimentari come indicato al 7.3.4.2.2, 7.6.3.1.2 o 7.7.3.7.',
    'SG36 – Stivare “separato da" gruppo SGG18 - alcali.', 'SG49 – Stivare “separato da" gruppo SGG6 - cianuri.', '', 'SGG1 – Acidi'],
  segregazione: {
    col: [{ t: ['u.t.m. Classe 1'] }, { t: ['u.t.m. Classe 8', 'UN3264'] }, { t: ['u.t.m. Classe 6.2', 'UN3291'], transito: true }],
    righe: [
      { t: ['u.t.m.', 'Classe 1'], val: ['-----', '2', '4'] },
      { t: ['u.t.m. Classe 8', 'UN3264'], val: ['2', '-----', '3'] },
      { t: ['u.t.m. Classe 6.2', 'UN3291'], transito: true, val: ['4', '3', '-----'] }
    ]
  }
};

(async () => {
  const z = await JSZip.loadAsync(fs.readFileSync(mod));
  const xml = await z.file('word/document.xml').async('string');
  const r = C.componi(xml, dati, { DOMParser, XMLSerializer });
  ok(!r.errori.length, r.errori.join('; '));
  const t = r.xml.replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, '');
  for (const s of ['compatibilità merci pericolose M/N GRENDI STAR', '*Merce in transito', 'Facendo seguito alla vs. richiesta del 03/03/2026, pervenutami via mail',
    'merce pericolosa in transito e da imbarcare il giorno 05/03/2026 sulla M/N “GRENDI STAR”', 'Cariche di lancio per cannone', 'CER 18.01.03*', 'SG49 – Stivare',
    'Nessuna particolare restrizione con le merci di classe 9.', 'Cagliari, 04 marzo 2026']) ok(t.includes(s), 'manca: ' + s);
  ok(!/\{\{/.test(t), 'segnaposto rimasti');
  ok((r.xml.match(/<w:tr[ >]/g) || []).length === 1 + 6 + 4 + 1, 'righe delle tabelle (merci, segregazione, legenda): ' + (r.xml.match(/<w:tr[ >]/g) || []).length);
  ok((r.xml.match(/w:val="00B050"/g) || []).length > 10, 'transito in verde');
  // senza transito né classe 9: tolti la riga "*Merce in transito", "in transito " e la frase della classe 9; data in giallo
  const r2 = C.componi(xml, { ...dati, cond: {}, campi: { ...dati.campi, DATA_IMBARCO: { t: '05/03/2026', giallo: true } } }, { DOMParser, XMLSerializer });
  const t2 = r2.xml.replace(/<[^>]+>/g, '');
  ok(!t2.includes('*Merce in transito') && !t2.includes('in transito ') && !t2.includes('classe 9.'), 'condizioni false');
  ok(/<w:highlight w:val="yellow"\/>(?:(?!<\/w:r>).)*05\/03\/2026/s.test(r2.xml) || /yellow[\s\S]{0,400}05\/03\/2026/.test(r2.xml), 'data in giallo');
  if (process.argv[3]) { z.file('word/document.xml', r.xml); fs.writeFileSync(process.argv[3], await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })); console.log('scritto', process.argv[3]); }
  console.log(bad ? `${bad} errori` : 'certificato: nessun errore');
  process.exit(bad ? 1 : 0);
})();
