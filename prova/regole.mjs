// Regole di fabbrica che si controllano sui sorgenti: contrasti (R6), testi, nome dello studio (R7), versione (R11), niente dalla rete.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const leggi = (f) => fs.readFileSync(f, 'utf8');
const elenco = (c) => fs.readdirSync(c, { recursive: true }).map((f) => path.join(c, f)).filter((f) => /\.(m?js|css|html|json|webmanifest|svg|sh|yml)$/.test(f));
const SORGENTI = [...elenco('app'), ...elenco('logica'), ...elenco('motore')];
const PAGINA = leggi('dist/index.html'), CONF = JSON.parse(leggi('app/versione.json'));

// ---------- contrasti ----------
const CSS = leggi('app/src/10-stile.css');
const blocco = (selettore, da = 0) => { const i = CSS.indexOf(`\n${selettore} {`, da); assert.ok(i >= 0, selettore); return { i, ruoli: Object.fromEntries([...CSS.slice(i, CSS.indexOf('}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-F]{6});/gi)].map((m) => [m[1], m[2]])) }; };
const APP = ['desk', 'abaco', 'stilo', 'palco', 'modulo'], TEMI = {}, MARCHI = {};
for (const a of APP) {
  const chiaro = blocco(a === 'desk' ? ':root, [data-app="desk"]' : `[data-app="${a}"]`);
  TEMI[`${a} chiaro`] = chiaro.ruoli;
  TEMI[`${a} scuro`] = blocco(a === 'desk' ? '[data-tema="scuro"], [data-tema="scuro"] [data-app="desk"]' : `[data-tema="scuro"][data-app="${a}"], [data-tema="scuro"] [data-app="${a}"]`).ruoli;
  MARCHI[a] = blocco(`[data-app="${a}"]`, a === 'desk' ? 0 : chiaro.i + 1).ruoli;
}
const BASE = TEMI['desk chiaro'], PIANI = ['fondo', 'carta', 'rialzo', 'tinta'];
const COPPIE = [
  ...['testo', 'testo-2', 'accento-testo', 'ok', 'no'].flatMap((r) => PIANI.map((p) => [r, p, 4.5])),
  ['su-accento', 'accento', 4.5], ['su-acceso', 'acceso', 4.5], ['testo', 'dopo', 4.5],
  ...PIANI.map((p) => ['contorno', p, 3]),
];
const luce = (esa) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(esa.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrasto = (a, b) => { const [c, s] = [luce(a), luce(b)].sort((x, y) => y - x); return (c + 0.05) / (s + 0.05); };
for (const [tema, r] of Object.entries(TEMI)) {
  test(`contrasti del tema ${tema}: ${COPPIE.length} coppie`, () => {
    assert.deepEqual(COPPIE.filter(([a, b, soglia]) => !(contrasto(r[a], r[b]) >= soglia)).map(([a, b]) => `${a} su ${b}: ${contrasto(r[a], r[b]).toFixed(2)}`), []);
  });
}
test('i marchi si leggono: lettera, seconda lettera e le tre dietro la d', () => {
  for (const a of APP) {
    const { tessera, lettera, vivo } = MARCHI[a];
    assert.ok(contrasto(lettera, tessera) >= 3, `${a}, lettera`);
    if (a !== 'desk') assert.ok(contrasto(TEMI[`${a} chiaro`].acceso, tessera) >= 3 && contrasto(vivo, MARCHI.desk.tessera) >= 3, `${a}, dietro`);
  }
  const icona = leggi('app/icone/icona.svg');
  for (const c of [MARCHI.desk.tessera, MARCHI.desk.lettera, MARCHI.abaco.vivo, MARCHI.stilo.vivo, MARCHI.palco.vivo]) assert.ok(icona.includes(c), c);
});
test('i colori stanno solo nei temi, con gli stessi ruoli', () => {
  for (const [tema, r] of Object.entries(TEMI)) assert.deepEqual(Object.keys(r), Object.keys(BASE), tema);
  for (const m of CSS.matchAll(/var\(--([\w-]+)/g)) assert.ok(m[1] in BASE || m[1] in MARCHI.desk || m[1] === 'alto', `ruolo non dichiarato: ${m[1]}`);
  const fuori = CSS.replace(/^(:root|\[data-)[^{}]*\{\s*--[^}]*\}/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(fuori.match(/#[0-9A-F]{3,8}\b/i), null);
  for (const m of fuori.matchAll(/opacity\s*:\s*([^;}]+)/g)) assert.match(m[1].trim(), /^[01]$/);
  for (const f of SORGENTI.filter((x) => /app\/src\/.*\.js$/.test(x))) assert.equal(leggi(f).match(/#[0-9A-F]{6}\b/i), null, f);
  assert.deepEqual(leggi('app/src/00-pagina.html').match(/#[0-9A-F]{6}\b/gi), [BASE.tinta]);
  const m = JSON.parse(leggi('dist/manifest.webmanifest'));
  assert.deepEqual([m.background_color, m.theme_color], [BASE.fondo, BASE.tinta]);
});

// ---------- testi ----------
const righe = (tutti, prova) => tutti.flatMap((f) => leggi(f).split('\n').map((r, i) => prova(r) && `${f}:${i + 1}`).filter(Boolean));
test('nessuna lineetta lunga, nessun punto mediano; nome dello studio minuscolo e in grassetto', () => {
  assert.deepEqual(righe(SORGENTI, (r) => /[\u2012-\u2015\u00b7]/.test(r)), []);
  assert.deepEqual(righe(SORGENTI, (r) => (r.match(/nautargo/gi) || []).some((x) => x !== 'nautargo')), []);
  assert.deepEqual(righe(SORGENTI, (r) => /nautargo/.test(r.replace(/<b>nautargo<\/b>|el\('b', \{ testo: 'nautargo' \}\)|nautargo\.com/g, ''))), []);
});
test('la versione viene solo da versione.json e arriva in pagina, manifest e service worker', () => {
  assert.deepEqual(righe(SORGENTI.filter((f) => f.startsWith('app/src')), (r) => /\b\d+\.\d+\.\d+\b/.test(r.replace(/\b\d{1,3}(\.\d{3})+\b/g, ''))), []);
  assert.equal(PAGINA.split(`versione ${CONF.versione}`).length > 2, true);
  assert.equal(JSON.parse(leggi('dist/manifest.webmanifest')).version, CONF.versione);
  for (const f of ['dist/index.html', 'dist/sw.js', 'dist/manifest.webmanifest']) assert.equal(leggi(f).match(/\{\{[A-Z_]+\}\}/), null, f);
});

// ---------- sicurezza e pubblicazione ----------
test('niente dalla rete, salvo gli indirizzi dichiarati', () => {
  const AMMESSI = /https:\/\/github\.com\/(imo09\/desk|ranuts\/document|ONLYOFFICE\/sdkjs)'|'https:\/\/(claude\.ai\/new|platform\.claude\.com\/settings\/keys|api\.anthropic\.com\/v1\/messages)'|http:\/\/www\.w3\.org\//g;
  assert.deepEqual(righe(SORGENTI.filter((f) => /^(app\/src|logica)/.test(f)), (r) => /https?:\/\//.test(r.replace(AMMESSI, '').replace("connect-src 'self' https://api.anthropic.com;", ''))), []);
  const csp = PAGINA.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /default-src 'none'/);
  assert.doesNotMatch(csp, /unsafe|\*/);
});
test('i file che il service worker mette in memoria ci sono tutti', () => {
  const file = leggi('dist/sw.js').match(/const FILE = \[([^\]]+)\]/)[1].split(',').map((x) => x.trim().slice(1, -1));
  for (const f of file) assert.ok(fs.existsSync(path.join('dist', f)), f);
  for (const f of fs.readdirSync('logica')) assert.ok(file.includes(`logica/${f}`), f);
});
test('ogni "i" ha la sua voce nella Guida', () => {
  const js = SORGENTI.filter((f) => /app\/src\/.*\.js$/.test(f)).map(leggi).join('\n');
  const aiuto = leggi('app/src/40-aiuto.js');
  for (const m of js.matchAll(/\binfo\('(\w+)'\)/g)) assert.match(aiuto, new RegExp(`^  ${m[1]}: \\{`, 'm'), m[1]);
});
