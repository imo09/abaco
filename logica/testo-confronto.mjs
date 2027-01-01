// Confronto fra due versioni di un paragrafo, a parole intere: un numero come "1.200,00" è un pezzo solo e non si spezza mai.
const PEZZI = /\d+(?:[.,:/]\d+)*|[\p{L}\p{M}\d_]+|\s+|[^]/gu;
// Spazio fisso e apostrofo tipografico valgono come quelli comuni: chi propone scrive quasi sempre i secondi. Stessa lunghezza, quindi stesse posizioni.
export const semplice = (t) => t.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2018\u2019]/g, "'");
const MASSIMO = 4e6;   // oltre, il confronto costerebbe troppo: si cambia tutto il tratto centrale

// confronta(prima, dopo) -> [{ da, a, nuovo }]: i tratti di "prima" da sostituire, in ordine. Uniti quando li separa solo uno spazio.
export function confronta(prima, dopo) {
  const P = prima.match(PEZZI) ?? [], D = dopo.match(PEZZI) ?? [], uguale = (a, b) => a === b || semplice(a) === semplice(b);
  let testa = 0, coda = 0;
  while (testa < P.length && testa < D.length && uguale(P[testa], D[testa])) testa++;
  while (coda < P.length - testa && coda < D.length - testa && uguale(P[P.length - 1 - coda], D[D.length - 1 - coda])) coda++;
  const p = P.slice(testa, P.length - coda), d = D.slice(testa, D.length - coda), n = d.length + 1, ps = p.map(semplice), ds = d.map(semplice);
  const uguali = new Set();   // coppie "i,j" dei pezzi che restano
  if (p.length && d.length && p.length * d.length <= MASSIMO) {
    const t = new Uint16Array((p.length + 1) * n);   // la più lunga sequenza comune, dal fondo
    for (let i = p.length - 1; i >= 0; i--) for (let j = d.length - 1; j >= 0; j--) t[i * n + j] = ps[i] === ds[j] ? t[(i + 1) * n + j + 1] + 1 : Math.max(t[(i + 1) * n + j], t[i * n + j + 1]);
    for (let i = 0, j = 0; i < p.length && j < d.length;) if (ps[i] === ds[j]) uguali.add(`${i++},${j++}`); else if (t[(i + 1) * n + j] >= t[i * n + j + 1]) i++; else j++;
  }
  const tratti = [];
  let da = P.slice(0, testa).join('').length, ultimo = null, spazio = '';
  for (let i = 0, j = 0; i < p.length || j < d.length;) {
    if (uguali.has(`${i},${j}`)) {
      if (ultimo && /^\s+$/.test(p[i])) spazio += p[i]; else { ultimo = null; spazio = ''; }
      da += p[i].length; i++; j++;
      continue;
    }
    if (ultimo) { ultimo.a += spazio.length; ultimo.nuovo += spazio; } else tratti.push(ultimo = { da, a: da, nuovo: '' });
    spazio = '';
    // prima ciò che si toglie, poi ciò che si mette, fino al prossimo pezzo che resta
    const togli = i < p.length && ![...Array(d.length - j + 1).keys()].some((k) => uguali.has(`${i},${j + k}`));
    if (togli) { ultimo.a += p[i].length; da += p[i++].length; } else ultimo.nuovo += d[j++];
  }
  return tratti;
}

export const conTratti = (prima, tratti) => [...tratti].reverse().reduce((t, { da, a, nuovo }) => t.slice(0, da) + nuovo + t.slice(a), prima);

// Numeri, importi, date e numeri scritti in lettere: ciò che non deve cambiare senza che si noti. Manca "sei", che è anche un verbo.
const MESI = 'gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre';
const LETTERE = 'due|tre|quattro|cinque|sette|otto|nove|dieci|undici|dodici|tredici|quattordici|quindici|sedici|diciassette|diciotto|diciannove|(?:vent|trent|quarant|cinquant|sessant|settant|ottant|novant)[ai]?(?:uno?|due|tr[eé]|quattro|cinque|sei|sette|otto|nove)?|(?:due|tre|quattro|cinque|sei|sette|otto|nove)?cento\\p{L}*|mille|\\p{L}+mila|milion[ei]|miliard[oi]';
const NUMERI = new RegExp(`\\d+(?:[.,:/-]\\d+)*(?: ?%)?|(?<!\\p{L})(?:${MESI}|${LETTERE})(?!\\p{L})`, 'giu');
export const numeri = (testo) => (testo.match(NUMERI) ?? []).map((n) => n.toLowerCase());

// Quali numeri cambiano senza che la richiesta li nomini: { tolti, messi }.
export function numeriCambiati(prima, dopo, richiesta) {
  const resta = numeri(dopo), nominati = new Set(numeri(richiesta)), tolti = [];
  for (const n of numeri(prima)) { const i = resta.indexOf(n); if (i < 0) tolti.push(n); else resta.splice(i, 1); }
  const messi = resta.filter((n) => !nominati.has(n));
  // Un numero tolto perché al suo posto c'è quello richiesto non è una sorpresa.
  return { tolti: messi.length || tolti.length > resta.length ? tolti.filter((n) => !nominati.has(n)) : [], messi };
}

// Nomi propri cambiati: le parole con la maiuscola che non aprono una frase, e che dall'altra parte non ci sono in nessuna forma.
const nomi = (t) => [...t.matchAll(/(?<![\p{L}\d])\p{Lu}[\p{L}\p{M}]*/gu)].filter((x) => !/(?:^|[.?!\n“"«])\s*$/u.test(t.slice(0, x.index))).map((x) => x[0].toLowerCase());
const parole = (t) => new Set((t.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []));
export const nomiCambiati = (prima, dopo) => [...nomi(prima).filter((n) => !parole(dopo).has(n)), ...nomi(dopo).filter((n) => !parole(prima).has(n))];
