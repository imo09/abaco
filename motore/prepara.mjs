// Completa dist/ per una pubblicazione su un server semplice, come GitHub Pages. Il codice del motore non cambia.
import fs from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';

// GitHub Pages non dichiara la compressione: il convertitore va servito già decompresso, con lo stesso nome.
const convertitore = 'dist/sdkjs/common/wasm/x2t/x2t.wasm.br';
const byte = brotliDecompressSync(fs.readFileSync(convertitore));
if (byte.toString('latin1', 0, 4) !== '\0asm') throw new Error('Il convertitore decompresso non è un file wasm');
fs.writeFileSync(convertitore, byte);

// editor.html invia statistiche di visita a Google per conto degli autori del motore.
// desk usa una cornice propria: la stessa pagina senza quel blocco.
const cornice = fs.readFileSync('dist/editor.html', 'utf8')
  .replace(/<script>(?:(?!<\/script>)[\s\S])*gtag\((?:(?!<\/script>)[\s\S])*<\/script>/, '')
  .replaceAll(/ https:\/\/[^\s;"]*(googletagmanager|google-analytics|cloudflareinsights)\.com/g, '');
if (/gtag|googletagmanager|google-analytics|cloudflareinsights/.test(cornice)) throw new Error('Statistiche ancora presenti nella cornice');
fs.writeFileSync('dist/cornice.html', cornice);

// Le pagine di presentazione del progetto originale, con le stesse statistiche, non si pubblicano.
for (const f of fs.readdirSync('dist', { recursive: true })) {
  if (f.endsWith('.html') && f !== 'editor.html' && fs.readFileSync(`dist/${f}`, 'utf8').includes('gtag(')) fs.rmSync(`dist/${f}`);
}

// La pagina dei PDF registra questo service worker, vuoto, al posto di quello di desk: addio avvio senza rete, e un falso "Nuova versione pronta".
// Senza il file la registrazione non riesce, e il motore lo prevede.
fs.rmSync('dist/document_editor_service_worker.js', { force: true });

fs.cpSync('prova/file', 'dist/prova/file', { recursive: true });
fs.writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /\n');

await import('../app/build.mjs');
