// Parte comune delle prove nel browser: server, Chrome, esiti.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const TIPI = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', wasm: 'application/wasm' };

// Server come GitHub Pages: nessuna intestazione speciale, quindi nessuna compressione dichiarata per i .br.
// /vuota è una pagina con la sola cornice del motore, per le prove che non passano dall'app.
const VUOTA = '<!doctype html><style>iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style><p id="stato"></p><script>addEventListener("message", (e) => { if (e.data?.type === "document:ready") stato.textContent = "Motore pronto"; })</script><iframe id="cornice" src="/cornice.html?embed=1&locale=it"></iframe>';
// Risposte diverse dai file di dist/, per indirizzo: serve a simulare una versione nuova.
export const cambiati = {};
const server = http.createServer((q, r) => {
  const via = path.normalize(decodeURIComponent(q.url.split('?')[0]));
  if (via === '/vuota') { r.writeHead(200, { 'Content-Type': TIPI.html }); return r.end(VUOTA); }
  if (cambiati[via]) { r.writeHead(200, { 'Content-Type': TIPI[path.extname(via).slice(1)] || TIPI.html }); return r.end(cambiati[via]); }
  let f = path.join('dist', via);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(`${f}.html`)) f += '.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TIPI[path.extname(f).slice(1)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, ok));

// Un nome diverso da localhost e nessun segno di automazione: solo così le statistiche del motore partirebbero.
export const sito = `http://abaco.test:${server.address().port}`;
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chrome' }),
  args: ['--host-resolver-rules=MAP abaco.test 127.0.0.1', `--unsafely-treat-insecure-origin-as-secure=${sito}`, '--disable-blink-features=AutomationControlled'],
});
export const contesto = await browser.newContext({ viewport: { width: 1400, height: 900 } });
export const esterne = new Set();
await contesto.route((u) => /^https?:$/.test(u.protocol) && u.origin !== sito, (r) => { esterne.add(r.request().url()); return r.abort(); });
export const nuovaPagina = () => contesto.newPage();
export const pagina = await nuovaPagina();

export let errori = 0;
export const esito = (ok, testo) => { console.log(ok ? 'OK' : 'NO', testo); if (!ok) errori++; };
export const stato = (inizio, scheda = pagina) => scheda.waitForFunction((t) => {
  const s = document.getElementById('stato').textContent;
  return (s.startsWith(t) || s.startsWith('Non riuscito')) && s;
}, inizio, { timeout: 90000 }).then((h) => h.jsonValue(), () => scheda.textContent('#stato'));

export async function chiudi() {
  await browser.close();
  server.close();
  server.closeAllConnections();
  process.exitCode = errori ? 1 : 0;
}
