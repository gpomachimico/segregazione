// Estrazione dei testi italiani per il certificato (3/3): abbina i nomi italiani alle voci di js/imdg.js (numero ONU, ordine,
// classe e gruppo di imballaggio controllati) e compone il file privato. Uso: node tools/testi_it_componi.js <dgl.json> <codici.json> <uscita.json>
// Il file prodotto contiene testo coperto da licenza (ARS Edizioni): NON va nel repository né nell'app pubblicata.
global.DATA={};eval(require('fs').readFileSync(require('path').join(__dirname,'../js/imdg.js'),'utf8'));
const it=require(require('path').resolve(process.argv[2])),cod=require(require('path').resolve(process.argv[3]));const d=DATA.dgl;
const en=[];for(const u of Object.keys(d).sort())d[u].forEach((v,i)=>en.push({u,i,v}));
const nomi={};const err=[];
it.forEach((e,k)=>{const x=en[k];const pg=t=>(t||'').replace(/–|--|-/g,'').trim();if(x.u!==e.un||e.c3.split(' ')[0]!==x.v['3'].split(' ')[0]||pg(e.c5)!==pg(x.v['5']))err.push(k);
 let s='';e.nome.forEach(l=>{s+= s===''?l:(/[^ ]-$/.test(s)?'':' ')+l});s=s.replace(/\s+/g,' ').trim();
 (nomi[e.un]=nomi[e.un]||[])[x.i]=s;});
if(err.length)throw 'voci non allineate: '+err;
const out={versione:'42-24',fonte:'IMDG Code 42-24, edizione italiana ARS Edizioni (licenza d\'uso Studio Poma Mameli): 3.2 col. (2), 7.1.5, 7.1.6, 7.2.5.2, 7.2.8',uso:'Solo per la redazione dei certificati. Non pubblicare.',nomi,SW:cod.SW,H:cod.H||{},SG:cod.SG,SGG:cod.SGG};
require('fs').writeFileSync(process.argv[4],JSON.stringify(out,null,0));
console.log('UN',Object.keys(nomi).length,'voci',Object.values(nomi).reduce((a,b)=>a+b.length,0));
