// Prova del sito costruito in dist/: il motore apre i 5 file, espone le funzioni che usiamo e non chiama nessuno.
// Uso: npm run prova   (CHROMIUM=percorso per un browser diverso da Chrome)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const FILE = {
  'prova-1-ricco.xlsx': 'Parametri, Movimenti, Riepilogo',
  'prova-3-pivot.xlsx': 'Tabelle1, Tabelle2, Tabelle3',
  'macro-formule.xlsm': 'TEST',
  'macro-pulsante.xlsm': 'SheetA, SheetB, SheetC',
  'macro-semplice.xlsm': 'Sheet1, Sheet2, Sheet3',
};
const TIPI = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', wasm: 'application/wasm' };

// Server come GitHub Pages: nessuna intestazione speciale, quindi nessuna compressione dichiarata per i .br.
const server = http.createServer((q, r) => {
  let f = path.join('dist', path.normalize(decodeURIComponent(q.url.split('?')[0])));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(`${f}.html`)) f += '.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TIPI[path.extname(f).slice(1)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, ok));

// Un nome diverso da localhost e nessun segno di automazione: solo così le statistiche del motore partirebbero.
const sito = `http://abaco.test:${server.address().port}`;
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chrome' }),
  args: ['--host-resolver-rules=MAP abaco.test 127.0.0.1', `--unsafely-treat-insecure-origin-as-secure=${sito}`, '--disable-blink-features=AutomationControlled'],
});
const contesto = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const esterne = new Set();
await contesto.route((u) => /^https?:$/.test(u.protocol) && u.origin !== sito, (r) => { esterne.add(r.request().url()); return r.abort(); });
const pagina = await contesto.newPage();

let errori = 0;
const esito = (ok, testo) => { console.log(ok ? 'OK' : 'NO', testo); if (!ok) errori++; };
const stato = (inizio) => pagina.waitForFunction((t) => {
  const s = document.getElementById('stato').textContent;
  return (s.startsWith(t) || s.startsWith('Non riuscito')) && s;
}, inizio, { timeout: 90000 }).then((h) => h.jsonValue(), () => pagina.textContent('#stato'));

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

await browser.close();
server.close();
server.closeAllConnections();
process.exitCode = errori ? 1 : 0;
