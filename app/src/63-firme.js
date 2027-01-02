// FIRME E IMMAGINI in un PDF. Le firme restano su questo dispositivo, in PNG con il fondo trasparente, e si sceglie fra quelle salvate.
// Nella pagina sono immagini: si trascinano, si ridimensionano e si girano con le maniglie del motore.

const CHIAVE_FIRME = '{{ARCHIVIO}}-firme', INCHIOSTRO = 'rgb(14, 29, 42)';
let firme = null;   // [{ dati, w, h }]: dati è il PNG come indirizzo data:
function firmeSalvate() {
  if (!firme) try { firme = JSON.parse(localStorage.getItem(CHIAVE_FIRME)) || []; } catch (e) { firme = []; }
  return firme;
}
function salvaFirme(elenco) {
  firme = elenco;
  try { localStorage.setItem(CHIAVE_FIRME, JSON.stringify(elenco)); return true; }
  catch (e) { avviso('La firma vale solo finché l\'app è aperta: archivio pieno o negato', { durata: 6 }); return false; }
}

// ---------- leggere un'immagine ----------
// tela(file, 1600) -> l'immagine su una tela, con il lato lungo entro quella misura
async function telaDi(file, massimo) {
  const b = await createImageBitmap(file), k = Math.min(1, massimo / Math.max(b.width, b.height));
  const c = el('canvas', { width: Math.max(1, Math.round(b.width * k)), height: Math.max(1, Math.round(b.height * k)) });
  c.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, c.width, c.height);
  return c;
}
// Toglie i bordi vuoti. Un fondo pieno e chiaro, come quello di una firma fotografata, diventa trasparente. null se non resta nulla.
function ritaglia(c) {
  const w = c.width, h = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, w, h), p = im.data, luce = i => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
  const fondo = Math.min(...[0, w - 1, (h - 1) * w, h * w - 1].map(i => luce(4 * i)));   // il più scuro dei quattro angoli
  let pieno = fondo > 150;
  for (let i = 3; pieno && i < p.length; i += 4) pieno = p[i] >= 250;
  if (pieno) { for (let i = 0; i < p.length; i += 4) p[i + 3] = 255 * Math.max(0, Math.min(1, (fondo - 12 - luce(i)) / (fondo * 0.35))); x.putImageData(im, 0, 0); }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (p[4 * (j * w + i) + 3] > 16) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  if (x1 < x0) return null;
  const o = el('canvas', { width: x1 - x0 + 1, height: y1 - y0 + 1 });
  o.getContext('2d').drawImage(c, -x0, -y0);
  return { dati: o.toDataURL('image/png'), w: o.width, h: o.height };
}
function scegliImmagini(id, accept, multiple, poi) {
  const scelta = el('input', { type: 'file', id, hidden: true, accept, multiple, onchange: () => { scelta.remove(); if (scelta.files.length) poi([...scelta.files]); } });
  document.body.append(scelta);
  scelta.click();
}

// ---------- metterla nella pagina ----------
// mettiNellaPagina(s, { dati, w, h }, 0.4): larga al massimo quella parte della pagina, e al massimo tanti millimetri
async function mettiNellaPagina(s, { dati, w, h }, parte, massimo, che) {
  const F = s.F;
  if (!s.M || s.occupato || F.lettura) return;
  try {
    const L = await logica(), img = await L.caricaImmagine(s.M, dati), larga = Math.min(massimo, L.larghezzaPagina(s.M) * parte);
    if (s.F !== F) return;
    await conMotore(s, () => L.mettiImmagine(s.M, img, larga, larga * h / w));
    avviso(che + ': trascinala dove serve');
  } catch (e) { avviso('Non inserita: ' + e.message, { durata: 6 }); }
}
function scegliImmagine(s) {
  scegliImmagini('scelta-immagine', 'image/png,image/jpeg,image/webp,image/gif', false, async ([file]) => {
    let c;
    try { c = await telaDi(file, 1600); } catch (e) { avviso('L\'immagine non si apre: prova con un file PNG o JPEG', { durata: 6 }); return; }
    mettiNellaPagina(s, { dati: file.type === 'image/jpeg' ? c.toDataURL('image/jpeg', 0.85) : c.toDataURL('image/png'), w: c.width, h: c.height }, 0.4, Infinity, 'Immagine inserita');
  });
}
const mettiFirma = (s, firma) => mettiNellaPagina(s, firma, 0.35, 56, 'Firma inserita');

// ---------- le firme salvate ----------
function scegliFirma(s) {
  if (!firmeSalvate().length) { disegnaFirma(s); return; }
  const griglia = el('div.firme'), poi = fai => () => { chiusa(f, fai); f.close(); };
  const mostra = () => griglia.replaceChildren(...firmeSalvate().map((x, i) => el('div.voce-firma', {},
    el('button.usa-firma', { type: 'button', 'aria-label': 'Inserisci la firma ' + (i + 1), onclick: poi(() => mettiFirma(s, x)) }, el('img', { src: x.dati, alt: '' })),
    el('div.azioni-firma', {},
      el('button.bi', { type: 'button', title: 'Scarica in PNG', 'aria-label': 'Scarica la firma ' + (i + 1) + ' in PNG', icona: 'scarica', onclick: () => scarica('firma-' + (i + 1) + '.png', Uint8Array.from(atob(x.dati.split(',')[1]), c => c.charCodeAt(0)), 'image/png') }),
      el('button.bi', { type: 'button', title: 'Elimina', 'aria-label': 'Elimina la firma ' + (i + 1), icona: 'cestino', onclick: async () => {
        if (await domanda('Eliminare la firma?', 'Sparisce da questo dispositivo. Nei PDF già firmati resta.', [['si', 'Elimina']]) !== 'si') return;
        salvaFirme(firmeSalvate().filter(y => y !== x));
        if (firmeSalvate().length) mostra(); else f.close();
      } })))));
  const f = finestra('Firme', el('div.campo-testa', {}, el('h2', { testo: 'Firme' }), info('firme')), el('p.tenue', { testo: 'Tocca una firma per inserirla.' }), griglia,
    el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Importa PNG', icona: 'immagine', onclick: poi(() => importaFirme(s)) }),
      el('button.btn.principale', { type: 'button', testo: 'Disegnane una', icona: 'firma', onclick: poi(() => disegnaFirma(s)) })));
  f.classList.add('larga');
  mostra();
}
function importaFirme(s) {
  scegliImmagini('scelta-firma', 'image/png,image/jpeg,image/webp', true, async file => {
    const nuove = (await Promise.all(file.map(x => telaDi(x, 1200).then(ritaglia).catch(() => null)))).filter(Boolean);
    if (nuove.length) salvaFirme([...firmeSalvate(), ...nuove]);
    if (nuove.length < file.length) avviso(file.length === 1 ? 'In questa immagine non trovo una firma' : 'In ' + (file.length - nuove.length) + ' immagini non trovo una firma', { durata: 6 });
    if (nuove.length) scegliFirma(s);
  });
}
// Il riquadro dove si firma, con la penna, il dito o il mouse. Il tratto segue la pressione della penna.
function disegnaFirma(s) {
  const tela = el('canvas.tela-firma', { 'aria-label': 'Riquadro per la firma', role: 'img' }), tratti = [], k = 3;
  let tratto = null;
  const ridisegna = () => {
    const r = tela.getBoundingClientRect(), x = tela.getContext('2d');
    tela.width = r.width * k;   // cambiare misura cancella
    tela.height = r.height * k;
    Object.assign(x, { strokeStyle: INCHIOSTRO, fillStyle: INCHIOSTRO, lineCap: 'round', lineJoin: 'round' });
    x.scale(k, k);
    for (const t of tratti) t.forEach(([a, b, forza], i) => {
      const [pa, pb] = t[i - 1] || [a, b], [qa, qb] = t[i - 2] || [pa, pb];
      x.beginPath();
      x.lineWidth = 1 + 3 * forza;
      x.moveTo((qa + pa) / 2, (qb + pb) / 2);
      x.quadraticCurveTo(pa, pb, (pa + a) / 2, (pb + b) / 2);   // le curve passano per i punti di mezzo: niente spigoli
      x.stroke();
    });
  };
  const punto = e => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'pen' ? e.pressure : 0.5]; };
  tela.addEventListener('pointerdown', e => { e.preventDefault(); tela.setPointerCapture(e.pointerId); tratti.push(tratto = [punto(e)]); ridisegna(); });
  tela.addEventListener('pointermove', e => { if (!tratto) return; const tutti = e.getCoalescedEvents ? e.getCoalescedEvents() : []; tratto.push(...(tutti.length ? tutti : [e]).map(punto)); ridisegna(); });
  for (const x of ['pointerup', 'pointercancel']) tela.addEventListener(x, () => { tratto = null; });
  const f = finestra('Disegna la firma', el('div.campo-testa', {}, el('h2', { testo: 'Disegna la firma' }), info('firme')), el('p.tenue', { testo: 'Con la penna, il dito o il mouse. Resta salvata su questo dispositivo.' }),
    el('div.riquadro-firma', {}, tela),
    el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Importa PNG', icona: 'immagine', onclick: () => { chiusa(f, () => importaFirme(s)); f.close(); } }),
      el('button.btn', { type: 'button', testo: 'Cancella', onclick: () => { tratti.length = 0; ridisegna(); } }),
      el('button.btn.principale', { type: 'button', testo: 'Inserisci', icona: 'spunta', onclick: () => {
        const firma = tratti.length && ritaglia(tela);
        if (!firma) { avviso('Il riquadro è vuoto'); return; }
        salvaFirme([...firmeSalvate(), firma]);
        chiusa(f, () => mettiFirma(s, firma));
        f.close();
      } })));
  f.classList.add('larga');
}
