// Controllo delle operazioni proposte e loro traduzione in un solo elenco di celle: { foglio, cella, valore }.
// Lo stesso elenco va al motore (logica/motore.mjs) e alla modifica chirurgica (motore/chirurgo.mjs).
import { area, cella, dentro, indirizzo, quante, sposta } from './riferimenti.mjs';

const MAX_SINGOLE = 200, MAX_BLOCCO = 100000, ESEMPI = 10;
const eFormula = (v) => typeof v === 'string' && v.startsWith('=');
const norma = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v ?? '');
const contenuto = (v) => (v ? v.formula ?? v.valore : null);

// Il valore da scrivere, con le formule nella forma del file. Se non va bene, errore con il motivo.
function valoreBuono(foglio, v) {
  if (v === undefined) throw new Error('manca il valore');
  if (v === null || v === '') return null;
  if (typeof v === 'number' ? !Number.isFinite(v) : !['string', 'boolean'].includes(typeof v)) throw new Error('valore non valido');
  if (typeof v === 'string' && v.length > 32767) throw new Error('testo troppo lungo per una cella');
  if (typeof v === 'string' && /[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/.test(v)) throw new Error('testo con caratteri non ammessi');
  return eFormula(v) ? foglio.formula(v) : v;
}

function intervallo(testo) {
  const a = area(String(testo ?? '').toUpperCase());
  if (!a) throw new Error('intervallo non valido');
  if (quante(a) > MAX_BLOCCO) throw new Error(`intervallo oltre ${MAX_BLOCCO.toLocaleString('it-IT')} celle`);
  return a;
}

// Ogni tipo di operazione restituisce le celle da scrivere.
const TIPI = {
  cella(o, foglio) {
    const k = String(o.cella ?? '').toUpperCase();
    if (!cella(k)) throw new Error('indirizzo non valido');
    return [[k, valoreBuono(foglio, o.valore)]];
  },
  riempi(o, foglio) {
    const a = intervallo(o.intervallo), v = valoreBuono(foglio, o.valore), celle = [];
    for (let r = a.r1; r <= a.r2; r++) for (let c = a.c1; c <= a.c2; c++) celle.push([indirizzo(r, c), eFormula(v) ? sposta(v, r - a.r1, c - a.c1) : v]);
    return celle;
  },
  sostituisci_dove(o, foglio) {
    const a = intervallo(o.intervallo), v = valoreBuono(foglio, o.valore), celle = [];
    const col = String(o.colonna ?? '').toUpperCase(), y = norma(o.uguale);
    if (!cella(`${col}1`)) throw new Error('colonna del criterio non valida');
    if (o.uguale === undefined || typeof y === 'object') throw new Error('manca il valore da cercare');
    const criterio = foglio.celle(`${col}${a.r1}:${col}${a.r2}`);
    for (let r = a.r1; r <= a.r2; r++) {
      const x = criterio.get(col + r);
      if (norma(x?.valore) !== y && !(typeof y === 'string' && y && norma(x?.testo) === y)) continue;
      for (let c = a.c1; c <= a.c2; c++) celle.push([indirizzo(r, c), eFormula(v) ? sposta(v, r - a.r1, c - a.c1) : v]);
    }
    if (!celle.length) throw new Error(`nessuna riga con ${col} uguale a "${o.uguale}"`);
    return celle;
  },
};

// Restituisce le modifiche da mostrare in anteprima e, a parole, quelle scartate.
// Ogni modifica: { tipo, foglio, dove, quante, avvisi, prima (di ogni cella), esempi: [{ cella, prima, dopo }], celle: [{ foglio, cella, valore }] }
export function controlla(libro, operazioni) {
  const buone = [], scartate = [];
  let singole = 0;
  for (const o of operazioni) {
    const nome = o?.foglio ?? libro.attivo, tipo = o?.tipo ?? 'cella', dove = String((tipo === 'cella' ? o?.cella : o?.intervallo) ?? '').toUpperCase();
    try {
      if (!o || typeof o !== 'object') throw new Error('operazione non valida');
      const foglio = libro.fogli.find((f) => f.nome === nome);
      if (!foglio) throw new Error('foglio inesistente');
      if (!Object.hasOwn(TIPI, tipo)) throw new Error(`operazione "${tipo}" non prevista`);
      if (tipo === 'cella' && ++singole > MAX_SINGOLE) throw new Error(`oltre ${MAX_SINGOLE} celle singole`);
      const celle = TIPI[tipo](o, foglio);
      const blocco = foglio.blocco(celle.map(([k]) => k));
      if (blocco) throw new Error(blocco);
      const a = area(dove), lette = foglio.celle(dove);
      const prima = celle.map(([k]) => contenuto(lette.get(k)));
      const perse = prima.filter((p, i) => eFormula(p) && !eFormula(celle[i][1])).length;
      const piene = tipo === 'riempi' ? prima.filter((p) => p !== null).length : 0;
      const gira = celle.some(([k, v]) => eFormula(v) && citaSeStessa(v, k));
      const avvisi = [];
      if (perse) avvisi.push(perse === 1 ? 'formula sostituita da un valore fisso' : `${perse} formule sostituite da un valore fisso`);
      if (piene) avvisi.push(piene === 1 ? '1 cella non era vuota' : `${piene} celle non erano vuote`);
      if (gira) throw new Error('la formula fa riferimento alla sua stessa cella');
      buone.push({
        tipo, foglio: nome, dove: tipo === 'cella' ? dove : `${indirizzo(a.r1, a.c1)}:${indirizzo(a.r2, a.c2)}`, quante: celle.length, avvisi,
        prima, esempi: celle.slice(0, ESEMPI).map(([k, dopo], i) => ({ cella: k, prima: prima[i], dopo })),
        celle: celle.map(([k, valore]) => ({ foglio: nome, cella: k, valore })),
      });
    } catch (e) { scartate.push(`${nome}!${dove}: ${e.message}`); }
  }
  return { buone, scartate };
}

function citaSeStessa(formula, k) {
  const p = cella(k), pulita = formula.replace(/"(?:[^"]|"")*"/g, '""');
  return [...pulita.matchAll(/(?<![\w.$!:])\$?[A-Z]{1,3}\$?[1-9]\d*(?::\$?[A-Z]{1,3}\$?[1-9]\d*)?(?![\w.(!:])/g)].some(([t]) => { const a = area(t); return a && dentro(a, p); });
}

// Elenco unico delle celle da scrivere. Se due modifiche toccano la stessa cella vale l'ultima.
export function elenco(modifiche) {
  const m = new Map();
  for (const x of modifiche) for (const c of x.celle) { const k = `${c.foglio}!${c.cella}`; m.delete(k); m.set(k, c); }
  return [...m.values()];
}
