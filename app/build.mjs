// Costruisce l'app dentro dist/, accanto al motore. Uso: node app/build.mjs   (la richiama anche motore/prepara.mjs)
//
// 1. unisce src/*.css e src/*.js, in ordine di numero, dentro src/00-pagina.html; i caratteri entrano in base64
// 2. sostituisce i segnaposto: nome, versione e descrizione vengono solo da versione.json. "archivio" è il nome con cui il browser tiene
//    chiave, preferenze e Recenti: non cambia mai, altrimenti chi usa già l'app li perderebbe
// 3. copia accanto servizio, icone, file vuoti e i moduli di logica/ e motore/
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const RADICE = path.join(import.meta.dirname, '..'), DIST = path.join(RADICE, 'dist');
const leggi = (f) => fs.readFileSync(path.join(RADICE, f), 'utf8');
const scrivi = (f, testo) => fs.writeFileSync(path.join(DIST, f), testo);
const sha = (testo, forma) => createHash('sha256').update(testo).digest(forma);

const { nome, archivio, versione, descrizione } = JSON.parse(leggi('app/versione.json'));
if (!/^\d+\.\d+\.\d+$/.test(versione)) throw new Error('versione.json: la versione ha tre numeri, per esempio 1.2.0');
const metti = (testo) => testo.replaceAll('{{NOME}}', nome).replaceAll('{{ARCHIVIO}}', archivio).replaceAll('{{VERSIONE}}', versione).replaceAll('{{DESCRIZIONE}}', descrizione);

const file = fs.readdirSync(path.join(RADICE, 'app/src')).sort();
const css = file.filter((f) => f.endsWith('.css')).map((f) => leggi(`app/src/${f}`)).join('\n')
  .replace(/url\((font\/[\w-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(RADICE, 'app', f)).toString('base64')})`);
const js = file.filter((f) => f.endsWith('.js')).map((f) => `// ---- ${f} ----\n${leggi(`app/src/${f}`)}`).join('\n');
if (/<\/?(script|style)/i.test(js + css)) throw new Error('Nel codice c\'è scritto un tag script o style: spezza la stringa in due');

let html = metti(leggi('app/src/00-pagina.html').replace('<!--STILE-->', () => `<style>\n${css}</style>`).replace('<!--CODICE-->', () => `<script>\n${js}</script>`));
// Regola di sicurezza (CSP): la pagina esegue solo ciò che la build ha messo qui, riconosciuto dall'impronta, e i moduli dello stesso sito.
const impronte = (tag) => [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => `'sha256-${sha(m[1], 'base64')}'`).join(' ');
html = html.replace('{{CSP_SCRIPT}}', impronte('script')).replace('{{CSP_STILE}}', impronte('style'));
scrivi('index.html', html);

fs.cpSync(path.join(RADICE, 'logica'), path.join(DIST, 'logica'), { recursive: true });
fs.mkdirSync(path.join(DIST, 'motore'), { recursive: true });
fs.copyFileSync(path.join(RADICE, 'node_modules/fflate/esm/browser.js'), path.join(DIST, 'motore/fflate.mjs'));
for (const f of ['chirurgo', 'csv', 'crea']) scrivi(`motore/${f}.mjs`, leggi(`motore/${f}.mjs`).replace("'fflate'", "'./fflate.mjs'"));
fs.cpSync(path.join(RADICE, 'app/icone'), path.join(DIST, 'icone'), { recursive: true });
for (const f of ['nuovo.xlsx', 'nuovo.docx', 'nuovo.pptx']) fs.copyFileSync(path.join(RADICE, 'app', f), path.join(DIST, f));

// Il servizio cambia a ogni pubblicazione che cambia l'app; la memoria del motore solo quando cambia il motore.
const moduli = ['logica', 'motore'].flatMap((c) => fs.readdirSync(path.join(DIST, c)).map((f) => `${c}/${f}`)).sort();
const impronta = sha(html + moduli.map((f) => fs.readFileSync(path.join(DIST, f))).join(''), 'hex').slice(0, 8);
const motore = sha(leggi('motore/costruisci.sh') + leggi('dist/cornice.html'), 'hex').slice(0, 8);
for (const f of fs.readdirSync(path.join(RADICE, 'app/src/servizio'))) {
  scrivi(f, metti(leggi(`app/src/servizio/${f}`)).replaceAll('{{IMPRONTA}}', impronta).replaceAll('{{MOTORE}}', motore).replace("'{{MODULI}}'", moduli.map((f_) => `'${f_}'`).join(', ')));
}
console.log(`${nome} ${versione} - index.html ${Math.round(Buffer.byteLength(html) / 1024)} KB, impronta ${impronta}, motore ${motore}`);
