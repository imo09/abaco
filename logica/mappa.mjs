// Mappa compatta del file per l'assistente: poche righe per foglio, formule ripetute dette una volta sola.
// "libro" è la vista del file descritta in logica/motore.mjs.
import { area, cella, indirizzo } from './riferimenti.mjs';

const MAX_COLONNE = 26, FOGLIO_PICCOLO = 20;
const serie = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

// Formula scritta rispetto alla sua cella, senza costanti: due formule copiate l'una dall'altra danno lo stesso schema.
function schema(formula, p) {
  const costanti = [];
  const testo = formula.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'!|(?<![\w.$])(\$?)([A-Z]{1,3})(\$?)([1-9]\d*)(?![\w.(!])|(?<![\w.$:])\d+(?:\.\d+)?(?![\w.:])/g, (t, dc, c, dr, r) => {
    if (c) { const q = cella(c + r); return q ? `R${dr ? q.r : `[${q.r - p.r}]`}C${dc ? q.c : `[${q.c - p.c}]`}` : t; }
    if (t.startsWith("'")) return t;
    costanti.push(t.startsWith('"') ? t.slice(1, -1).replaceAll('""', '"') : +t);
    return '?';
  });
  return { testo, costanti, tutto: testo + JSON.stringify(costanti) };
}

function mappaFoglio(foglio, ridotto) {
  const a = area(foglio.area) ?? { r1: 1, c1: 1, r2: 1, c2: 1 };
  const c2 = Math.min(a.c2, a.c1 + MAX_COLONNE - 1), piccolo = a.r2 - a.r1 < FOGLIO_PICCOLO;
  const righe = ridotto ? [a.r1] : piccolo ? serie(a.r1, a.r2) : [...serie(a.r1, a.r1 + 5), a.r2 - 1, a.r2];
  const celle = {}, sopra = {};
  for (const r of righe) {
    let sinistra = null;
    const lette = foglio.celle(`${indirizzo(r, a.c1)}:${indirizzo(r, c2)}`);
    for (let c = a.c1; c <= c2; c++) {
      const k = indirizzo(r, c), v = lette.get(k);
      if (!v) { sinistra = null; continue; }
      if (!v.formula) {
        sinistra = null;
        // Data: il numero interno da solo non dice nulla.
        celle[k] = typeof v.valore === 'number' && /^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}/.test(v.testo) ? { data: v.testo, numero: v.valore } : v.valore;
        continue;
      }
      const s = schema(v.formula, { r, c });
      const [come, base] = sopra[c]?.testo === s.testo ? ['come_sopra', sopra[c]] : sinistra?.testo === s.testo ? ['come_a_sinistra', sinistra] : [];
      celle[k] = { ...(come ? { [come]: true, ...(base.tutto !== s.tutto && { costanti: s.costanti }) } : { formula: v.formula }), risultato: v.valore };
      sopra[c] = sinistra = s;
    }
  }
  return {
    nome: foglio.nome, area_usata: foglio.area,
    righe_mostrate: ridotto ? 'solo la prima, il foglio non sembra servire alla richiesta' : piccolo ? 'tutte' : 'prime 6 e ultime 2',
    ...(c2 < a.c2 && { colonne_mostrate: `prime ${MAX_COLONNE}` }), celle,
  };
}

// Se la mappa supera "limite" caratteri, restano per intero solo i fogli pertinenti: quello attivo,
// quelli nominati nella richiesta e quelli da cui le loro formule prendono i dati.
export function mappa(libro, richiesta = '', limite = 20000) {
  const testata = { file: libro.file, nomi_definiti: libro.nomi, foglio_attivo: libro.attivo, selezione: libro.selezione };
  let fogli = libro.fogli.map((f) => mappaFoglio(f));
  if (JSON.stringify(fogli).length > limite) {
    const cita = (testo, nome) => testo.toLowerCase().includes(nome.toLowerCase());
    const servono = new Set(fogli.filter((f) => f.nome === libro.attivo || cita(richiesta, f.nome)).map((f) => f.nome));
    const testi = fogli.filter((f) => servono.has(f.nome)).map((f) => Object.values(f.celle).map((v) => v?.formula ?? '').join(' ')).join(' ');
    for (const f of fogli) if (cita(testi, `${f.nome}!`) || cita(testi, `${f.nome.replaceAll("'", "''")}'!`)) servono.add(f.nome);
    fogli = fogli.map((f, i) => (servono.has(f.nome) ? f : mappaFoglio(libro.fogli[i], true)));
  }
  return { ...testata, fogli };
}
