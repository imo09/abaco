// Indirizzi di cella e formule che scorrono. Nessuna dipendenza: funziona nel browser e in Node.

const RIGHE = 1048576, COLONNE = 16384;

export const numeroColonna = (s) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
export function nomeColonna(n) { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; }
export const indirizzo = (r, c) => nomeColonna(c) + r;

// "B3" -> { r: 3, c: 2 }, oppure null se non è una cella.
export function cella(testo) {
  const m = /^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(testo);
  const p = m && { r: +m[2], c: numeroColonna(m[1]) };
  return p && p.r <= RIGHE && p.c <= COLONNE ? p : null;
}

// "B3:D9" oppure "B3" -> { r1, c1, r2, c2 }, oppure null.
export function area(testo) {
  const [a, b = a, altro] = testo.replace(/\$/g, '').split(':').map(cella);
  return a && b && altro === undefined ? { r1: Math.min(a.r, b.r), c1: Math.min(a.c, b.c), r2: Math.max(a.r, b.r), c2: Math.max(a.c, b.c) } : null;
}
export const quante = (a) => (a.r2 - a.r1 + 1) * (a.c2 - a.c1 + 1);
export const dentro = (a, p) => p.r >= a.r1 && p.r <= a.r2 && p.c >= a.c1 && p.c <= a.c2;

// Pezzi di una formula: testi, fogli fra apici e riferimenti alle tabelle si saltano; poi colonne intere, righe intere, celle.
const PRIMA = '(?<![\\p{L}\\d_.$\\\\])', DOPO = '(?![\\p{L}\\d_.(!])';
const NOME = "(?:'(?:[^']|'')*'|[\\p{L}_][\\p{L}\\d_.]*)!", UNA = '(\\$?)([A-Z]{1,3})(\\$?)([1-9]\\d*)';
const PEZZI = new RegExp([
  `${PRIMA}(?<foglio>${NOME})?(?:(\\$?)([A-Z]{1,3}):(\\$?)([A-Z]{1,3})|(\\$?)(\\d+):(\\$?)(\\d+)|${UNA}(?::${UNA})?)${DOPO}`,
  '"(?:[^"]|"")*"', "'(?:[^']|'')*'", '\\[(?:[^\\[\\]]|\\[[^\\]]*\\])*\\]',
].join('|'), 'gu');

// La stessa formula copiata "righe" più in basso e "colonne" più a destra. Le parti con $ restano ferme.
// Un riferimento che esce dal foglio diventa per intero #REF!, come nel motore.
export function sposta(formula, righe, colonne) {
  const col = (d, s) => { const n = numeroColonna(s) + (d ? 0 : colonne); return n >= 1 && n <= COLONNE ? d + nomeColonna(n) : null; };
  const rig = (d, s) => { const n = +s + (d ? 0 : righe); return n >= 1 && n <= RIGHE ? d + n : null; };
  const vera = (c, r) => numeroColonna(c) <= COLONNE && +r <= RIGHE;
  return formula.replace(PEZZI, (t, foglio, d1, c1, d2, c2, e1, r1, e2, r2, f1, a, f2, b, g1, c, g2, d) => {
    let p;
    if (c1) p = [col(d1, c1), ':', col(d2, c2)];
    else if (r1) p = [rig(e1, r1), ':', rig(e2, r2)];
    else if (a && vera(a, b) && (!c || vera(c, d))) p = [col(f1, a), rig(f2, b), ...(c ? [':', col(g1, c), rig(g2, d)] : [])];
    else return t;
    return p.includes(null) ? '#REF!' : (foglio ?? '') + p.join('');
  });
}
