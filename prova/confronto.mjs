// Confronto fra i due modi di salvare: le stesse operazioni nel motore e nella modifica chirurgica devono dare lo stesso file.
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { modifica } from '../motore/chirurgo.mjs';
import { condivise } from './condivise.mjs';
import { chiudi, esito, nuovaPagina, pagina as prima, sito, stato } from './sito.mjs';

const macro = (f) => [
  { foglio: f, cella: 'AA3', valore: 1234.5 }, { foglio: f, cella: 'AB3', valore: 'Città & <prova> è ok' }, { foglio: f, cella: 'AC3', valore: '=AA3*2' },
  { foglio: f, cella: 'AA500', valore: 7 }, { foglio: f, cella: 'AC500', valore: '=SUM(AA3,AA500)' }, { tipo: 'riempi', foglio: f, intervallo: 'AD3:AE40', valore: '=$AA$3+ROW(AA3)' },
];
const risposte = JSON.parse(fs.readFileSync('prova/pagina/risposte.json', 'utf8')).slice(0, 2).flatMap(({ t }) => JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).operazioni);
const E = "L'elenco & altro";

// file, operazioni, quante devono essere scartate
const CASI = [
  ['prova-1-ricco.xlsx', [
    ...risposte,
    { tipo: 'sostituisci_dove', foglio: 'Movimenti', intervallo: 'D2:D3001', colonna: 'D', uguale: 'In attesa', valore: 'Pagato' },
    { tipo: 'riempi', foglio: 'Movimenti', intervallo: 'L2:L3001', valore: '=ROUND(J2/SUM($J$2:$J$3001),6)' },
    ...['007', '10%', '1/2/2026', "'apice", ' spazi ', 'a\nb', true, false, -0.1, '=IFERROR(XLOOKUP("Sconto fedeltà",A3:A5,B3:B5),0)', '=MAXIFS(B3:B5,B3:B5,"<1")', '="a;b"&"<&>"'].map((valore, i) => ({ foglio: 'Parametri', cella: `E${i + 1}`, valore })),
    { foglio: 'Parametri', cella: 'B4', valore: null },
    { foglio: 'Parametri', cella: 'B1', valore: 1 }, { foglio: 'Parametri', cella: 'F1', valore: '=SOMMA(B3:B5)' }, { foglio: 'Parametri', cella: 'F1', valore: '=SUM(B3' },
    { foglio: 'Parametri', cella: 'F1', valore: '=Manca!A1' }, { foglio: 'Parametri', cella: 'F1', valore: '=UNIQUE(A3:A5)' }, { foglio: 'Parametri', cella: 'F1', valore: '=' },
  ], 6],
  ['prova-3-pivot.xlsx', [{ foglio: 'Tabelle1', cella: 'H20', valore: 5 }, { foglio: 'Tabelle1', cella: 'H21', valore: '=H20^2' }], 0],
  ['macro-formule.xlsm', macro('TEST'), 0], ['macro-pulsante.xlsm', macro('SheetA'), 0], ['macro-semplice.xlsm', macro('Sheet1'), 0],
  ['formule condivise', [{ foglio: E, cella: 'A3', valore: 30 }, { foglio: E, cella: 'B2', valore: 1 }, { tipo: 'riempi', foglio: E, intervallo: 'C2:C4', valore: '=B2+1' }, ...['B11', 'B1', 'F9'].map((cella) => ({ foglio: E, cella, valore: 1 })), { foglio: 'Protetto', cella: 'A1', valore: 2 }], 4],
];

const apri = async (pagina, bytes, nome) => {
  await pagina.evaluate(async ({ b64, nome: n }) => {
    const { trova } = await import('/logica/motore.mjs');
    const prima = trova(cornice.contentWindow)?.Asc.editor.wbModel;
    const file = new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], n);
    cornice.contentWindow.postMessage({ id: n, type: 'document:open-file', payload: { file, readonly: n.endsWith('.xlsm') } }, location.origin);
    for (let i = 0; i < 300; i++) {
      const m = trova(cornice.contentWindow);
      if (m && m.Asc.editor.wbModel !== prima) { window.M = m; return; }
      await new Promise((ok) => setTimeout(ok, 100));
    }
    throw new Error(`${n} non si apre`);
  }, { b64: Buffer.from(bytes).toString('base64'), nome });
};
// Tutte le celle, dopo un ricalcolo completo: nei file ci sono risultati salvati da altri programmi.
const tutto = (pagina) => pagina.evaluate(async () => {
  const { libro } = await import('/logica/motore.mjs');
  M.AscCommon.History.TurnOff(); // il ricalcolo della prova non deve contare come un passo da annullare
  M.Asc.editor.wbModel.calculate(M.Asc.c_oAscCalculateType.All);
  M.AscCommon.History.TurnOn();
  return libro(M, 'x').fogli.flatMap((f) => [...f.celle(f.area)].map(([k, v]) => [`${f.nome}!${k}`, v.formula ?? null, v.valore]));
});
const simili = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)));
function differenze(a, b) {
  const B = new Map(b.map(([k, ...v]) => [k, v])), d = [];
  for (const [k, f, v] of a) { const y = B.get(k); B.delete(k); if (!y || y[0] !== f || !simili(v, y[1])) d.push(`${k}: ${JSON.stringify([f, v])} / ${JSON.stringify(y)}`); }
  return [...d, ...[...B].map(([k, y]) => `${k}: manca / ${JSON.stringify(y)}`)];
}
const mostra = (d) => (d.length ? `, ${d.length} differenze: ${d.slice(0, 5).join('; ')}` : '');

async function caso(pagina, [nome, operazioni, attese]) {
  const originale = new Uint8Array(nome.includes('.') ? fs.readFileSync(`prova/file/${nome}`) : condivise()), est = nome.endsWith('.xlsm') ? 'xlsm' : 'xlsx';
  await apri(pagina, originale, `a.${est}`);
  const inizio = await tutto(pagina);
  if (nome === 'prova-1-ricco.xlsx') {
    const x = await pagina.evaluate(async () => {
      const [{ libro }, { mappa }] = await Promise.all([import('/logica/motore.mjs'), import('/logica/mappa.mjs')]);
      const t = performance.now(), m = mappa(libro(M, 'x'), ''), f = m.fogli.find((y) => y.nome === 'Movimenti').celle;
      return { ms: Math.round(performance.now() - t), peso: JSON.stringify(m).length, formula: f.H2?.formula, data: Object.values(f).some((c) => c.data), sotto: f.H3?.come_sopra };
    });
    esito(x.peso < 20000 && x.formula === '=G2*(1-Sconto)' && x.data && x.sotto, `${nome}: mappa di ${x.peso} caratteri in ${x.ms} ms, con formule e date`);
  }
  const r = await pagina.evaluate(async (ops) => {
    const [{ libro, applica }, { controlla, elenco }] = await Promise.all([import('/logica/motore.mjs'), import('/logica/operazioni.mjs')]);
    const { buone, scartate } = controlla(libro(M, 'x'), ops), celle = elenco(buone), t = performance.now();
    applica(M, celle);
    return { celle, scartate, ms: Math.round(performance.now() - t) };
  }, operazioni);
  esito(r.scartate.length === attese, `${nome}: ${r.celle.length} celle scritte nel motore in ${r.ms} ms, scartate ${r.scartate.length}${r.scartate.length === attese ? '' : `: ${r.scartate.join('; ')}`}`);
  if (process.env.USCITA) { await pagina.waitForTimeout(500); await pagina.screenshot({ path: `${process.env.USCITA}/${nome}.png` }); }
  const motore = await tutto(pagina);
  esito(differenze(inizio, motore).length > 0, `${nome}: il motore ha applicato le modifiche`);

  const t = Date.now(), { bytes, toccate } = modifica(originale, r.celle), ms = Date.now() - t;
  const A = unzipSync(originale), B = unzipSync(bytes);
  const diverse = Object.keys({ ...A, ...B }).filter((k) => !A[k] || !B[k] || Buffer.compare(A[k], B[k]));
  const inattese = diverse.filter((k) => !toccate.includes(k) && k !== 'xl/calcChain.xml');
  esito(!inattese.length && !diverse.some((k) => /vba|pivot|chart|drawing|table/i.test(k)), `${nome}: modifica chirurgica in ${ms} ms, cambiano solo ${diverse.join(', ')}`);
  const rotte = await pagina.evaluate((x) => x.filter(([, t_]) => new DOMParser().parseFromString(t_, 'text/xml').querySelector('parsererror')).map(([k]) => k), diverse.filter((k) => B[k]).map((k) => [k, Buffer.from(B[k]).toString()]));
  esito(!rotte.length, `${nome}: XML corretto${rotte.length ? `, tranne ${rotte.join(', ')}` : ''}`);

  // In sola lettura il motore ignora il comando Annulla (asc_Undo): qui si chiama la funzione che ci sta sotto.
  const annullato = await pagina.evaluate((x) => (x ? M.Asc.editor.wb.undo() : M.Asc.editor.asc_Undo()), est === 'xlsm').then(() => tutto(pagina));
  const d1 = differenze(inizio, annullato);
  esito(!d1.length, `${nome}: un solo Annulla riporta tutto com'era${mostra(d1)}`);
  await apri(pagina, bytes, `b.${est}`);
  const d2 = differenze(motore, await tutto(pagina));
  esito(!d2.length, `${nome}: motore e modifica chirurgica danno lo stesso risultato${mostra(d2)}`);
  if (nome === 'formule condivise') {
    const testo = (k) => Buffer.from(B[k]).toString();
    esito(!B['xl/calcChain.xml'] && !/calcChain/.test(testo('[Content_Types].xml') + testo('xl/_rels/workbook.xml.rels')), `${nome}: tolto l'indice delle formule`);
    // Le formule che scorrono: il nostro calcolo deve dare quello del motore.
    const d3 = await pagina.evaluate(async (foglio) => {
      const { sposta } = await import('/logica/riferimenti.mjs'), E_ = M.AscCommonExcel, ws = M.Asc.editor.wbModel.getWorksheetByName(foglio), diversi = [];
      const scorri = (f, r, c) => { const p = new E_.parserFormula(f, new E_.CCellWithFormula(ws, 0, 0), ws); p.parse(); if (r || c) p.changeOffset(new M.AscCommon.CellBase(r, c)); return p.assemble(true); };
      for (const f of ['A1+$B$2+C$3+$D4', 'SUM(A5:B9)+SUM($A$1:C3)', 'SUM(C:C)+SUM(7:7)+SUM($A:D)', "Protetto!B4*2+'L''elenco & altro'!C7", 'IF(A9="A1 ""x""",LOG10(E5),_xlfn.MAXIFS(D5:D9,E5:E9,">1"))', 'A1+Z26'])
        for (const [r, c] of [[1, 0], [0, 1], [5, 30], [-1, 0], [0, -1], [1048570, 0]]) {
          const a = scorri(f, r, c), b = scorri(sposta(f, r, c), 0, 0);
          if (a !== b) diversi.push(`${f} di ${r},${c}: ${a} / ${b}`);
        }
      return diversi;
    }, E);
    esito(!d3.length, `formule che scorrono come nel motore${mostra(d3)}`);
  }
  if (process.env.USCITA) fs.writeFileSync(`${process.env.USCITA}/${nome.replaceAll(' ', '-')}${nome.includes('.') ? '' : '.xlsx'}`, bytes);
}
// Tre schede insieme, per finire prima.
await Promise.all([prima, await nuovaPagina(), await nuovaPagina()].map(async (pagina) => {
  await pagina.goto(sito + '/vuota');
  await stato('Motore pronto', pagina);
  while (CASI.length) await caso(pagina, CASI.shift());
}));
await chiudi();
