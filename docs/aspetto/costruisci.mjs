// Da varianti.src.html a varianti.html, con i caratteri dell'app dentro la pagina. Misura anche i contrasti del colore di stilo.
// Uso: node docs/aspetto/costruisci.mjs
import fs from 'node:fs';
const qui = new URL('.', import.meta.url), font = (f) => fs.readFileSync(new URL(`../../app/font/${f}.woff2`, qui)).toString('base64');
const pagina = fs.readFileSync(new URL('varianti.src.html', qui), 'utf8');
const facce = [['Space Grotesk', 400, 'SpaceGrotesk-400'], ['Space Grotesk', 600, 'SpaceGrotesk-600'], ['Space Mono', 400, 'SpaceMono-400'], ['Poppins', 600, 'Poppins-600']];
fs.writeFileSync(new URL('varianti.html', qui), pagina.replace('/*CARATTERI*/', facce.map(([n, p, f]) => `@font-face { font-family: "${n}"; font-weight: ${p}; src: url(data:font/woff2;base64,${font(f)}) format("woff2"); }`).join('\n')));

const luce = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrasto = (a, b) => { const [x, y] = [luce(a), luce(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const css = (tema) => pagina.match(new RegExp(`^\\.${tema} \\{(.*)\\}`, 'm'))[1], ruolo = (t, r) => t.match(new RegExp(`--${r}: (#\\w{6})`))[1];
let male = 0;
for (const tema of ['chiaro', 'scuro']) for (const v of 'ABC') {
  const t = css(tema), stilo = pagina.match(new RegExp(`\\.${tema}\\.${v}, .*?--stilo: (#\\w{6})`))[1];
  const m = [...['fondo', 'carta', 'rialzo'].map((p) => contrasto(stilo, ruolo(t, p))), contrasto(stilo, ruolo(t, 'su-parte'))], minimo = Math.min(...m);
  if (minimo < 4.5) male++;
  console.log(minimo < 4.5 ? 'NO' : 'OK', `stilo ${v}, ${tema}: almeno ${minimo.toFixed(2).replace('.', ',')}`);
}
process.exitCode = male ? 1 : 0;
