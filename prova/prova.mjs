import fs from 'fs'; import { modifica } from './chirurgo.mjs';
const D='/home/claude/prove/ext/poi/test-data/spreadsheet/'; fs.mkdirSync('out',{recursive:true});
const F={SimpleMacro:'Sheet1','45431':'SheetA','57181':'General','61495-test':'TEST','62629_target':'Shipment data',ExcelWithAttachments:'Page 1',testNames:'Sheet1'};
for(const [n,f] of Object.entries(F)){ const b=new Uint8Array(fs.readFileSync(D+n+'.xlsm'));
 try{ const r=modifica(b,[{foglio:f,cella:'AA3',valore:1234.5},{foglio:f,cella:'AB3',valore:'Città & <prova> è ok'},{foglio:f,cella:'AC3',valore:'=AA3*2'},{foglio:f,cella:'AA500',valore:7},{foglio:f,cella:'AC500',valore:'=SUM(AA3,AA500)'}]); fs.writeFileSync('out/'+n+'.xlsm',r.bytes); console.log('OK',n,r.toccate.join(' '));}catch(e){console.log('NO',n,e.message)} }
// sul file ricco: valore con dipendenze, formula sostituita, casi da rifiutare
const x=new Uint8Array(fs.readFileSync('/home/claude/prove/file/prova-1-ricco.xlsx'));
let r=modifica(x,[{foglio:'Parametri',cella:'B3',valore:0.1},{foglio:'Movimenti',cella:'E2',valore:10},{foglio:'Riepilogo',cella:'H4',valore:'=SUM(B4:F4)'}]); fs.writeFileSync('out/ricco.xlsx',r.bytes); console.log('OK ricco',r.toccate.join(' '));
const t0=Date.now(); r=modifica(new Uint8Array(fs.readFileSync('/home/claude/prove/file/prova-2-pesante.xlsx')),[{foglio:'Dati',cella:'E60001',valore:1},{foglio:'Dati',cella:'F2',valore:100}]); fs.writeFileSync('out/pesante.xlsx',r.bytes); console.log('OK pesante ms',Date.now()-t0);
for(const o of [{foglio:'Parametri',cella:'B1',valore:1},{foglio:'Manca',cella:'A1',valore:1},{foglio:'Parametri',cella:'A1:B2',valore:1}]) try{modifica(x,[o]);console.log('NON RIFIUTATO',o)}catch(e){console.log('rifiutato bene:',e.message)}
