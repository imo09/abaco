// Prova del sito costruito in dist/: il motore apre i 5 file, espone le funzioni che usiamo e non chiama nessuno.
// Uso: npm run prova   (CHROMIUM=percorso per un browser diverso da Chrome)
import path from 'node:path';
import { chiudi, errori, esito, esterne, pagina, sito, stato } from './sito.mjs';

const FILE = {
  'prova-1-ricco.xlsx': 'Parametri, Movimenti, Riepilogo',
  'prova-3-pivot.xlsx': 'Tabelle1, Tabelle2, Tabelle3',
  'macro-formule.xlsm': 'TEST',
  'macro-pulsante.xlsm': 'SheetA, SheetB, SheetC',
  'macro-semplice.xlsm': 'Sheet1, Sheet2, Sheet3',
};

await pagina.goto(sito);
esito((await stato('Motore pronto')).startsWith('Motore pronto'), 'motore avviato');

for (const [nome, fogli] of Object.entries(FILE)) {
  const t = Date.now();
  await pagina.click(`button:text-is("${nome}")`);
  const s = await stato('Aperto');
  esito(s === `Aperto: ${nome}. Fogli: ${fogli}`, `${s} (${Date.now() - t} ms)`);
  if (process.env.FOTO) { await pagina.waitForTimeout(1500); await pagina.screenshot({ path: path.join(process.env.FOTO, `${nome}.png`) }); }
  if (errori) break; // ogni apertura fallita costa un minuto: basta la prima
}

// Funzioni interne del motore usate da abaco: non sono garantite fra una versione e l'altra.
const mancanti = await pagina.evaluate(() => {
  const m = motore();
  if (!m) return ['motore'];
  const api = m.AscBuilder.Cell.Api, foglio = api.GetActiveSheet(), cella = foglio.GetRange('A1');
  const attese = [
    [api, 'api', ['GetActiveSheet', 'GetSheet', 'GetSheets', 'GetSelection']],
    [foglio, 'foglio', ['GetRange', 'GetUsedRange', 'GetName']],
    [cella, 'cella', ['GetValue', 'GetText', 'GetFormula', 'SetValue', 'GetAddress']],
    [m.Asc.editor, 'editor', ['_beforeEvalCommand', '_afterEvalCommand', 'onEndBuilderScript']],
    [m.AscCommon.History, 'storia', ['startGroupPoints', 'endGroupPoints', 'Is_LastPointEmpty']],
  ];
  return attese.flatMap(([o, n, funzioni]) => funzioni.filter((f) => typeof o[f] !== 'function').map((f) => `${n}.${f}`));
});
esito(!mancanti.length, `funzioni interne presenti${mancanti.length ? `, mancano: ${mancanti.join(', ')}` : ''}`);
esito(!esterne.size, `nessuna chiamata verso l'esterno${esterne.size ? `, trovate: ${[...esterne].join(' ')}` : ''}`);

await chiudi();
