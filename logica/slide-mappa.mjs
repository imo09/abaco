// La presentazione come testo per l'assistente: una diapositiva per blocco, un paragrafo per riga, "[12|titolo] Tempi di consegna".
// "doc" è la vista descritta in logica/slide-motore.mjs. Il numero di un paragrafo è il suo posto fra quelli di tutta la presentazione.
import { nominato, visibile } from './testo-mappa.mjs';

const conta = (n) => `${n} ${n === 1 ? 'riquadro' : 'riquadri'} di testo`;
const descrivi = (l) => `"${l.nome}" (${[l.titolo && 'titolo', l.riquadri && conta(l.riquadri)].filter(Boolean).join(', ') || 'senza testi'})`;
const testa = (s, n) => `DIAPOSITIVA ${n} (${[`layout "${s.layout}"`, s.nascosta && 'nascosta', s.contiene.length && `contiene ${s.contiene.join(', ')}`].filter(Boolean).join('; ')})`;
const riga = (p, n) => `[${[n, p.dove, p.livello > 1 && `livello ${p.livello}`, p.vuoto && 'vuoto', p.contiene.length && `contiene ${p.contiene.join(', ')}`].filter(Boolean).join('|')}] ${visibile(p.testo)}`;

// Le diapositive nominate per numero ("diapositiva 3", "slide 2-4", "diapositive 2 e 5") o per titolo.
function nominate(doc, richiesta) {
  const quali = new Set(doc.diapositive.flatMap((s, i) => (s.titolo && nominato(s.titolo, richiesta) ? [i + 1] : [])));
  for (const [, elenco] of richiesta.matchAll(/(?:diapositiv[ae]|slides?)\s+(\d+(?:\s*(?:,|-|e|ed|a|alla)\s*\d+)*)/gi)) {
    for (const [, da, a] of elenco.matchAll(/(\d+)(?:\s*(?:-|alla?)\s*(\d+))?/g)) for (let n = +da; n <= Math.min(+(a ?? da), doc.diapositive.length); n++) quali.add(n);
  }
  return [...quali].filter((n) => doc.diapositive[n - 1]);
}

// mappaSlide(doc, richiesta) -> { testo, numeri, ambito, diapositive, ambitoDiapositive, fuori }
// numeri e diapositive: ciò che parte per intero. ambito e ambitoDiapositive: ciò che è scelto, oppure null. fuori: a parole, che cosa non parte.
export function mappaSlide(doc, richiesta = '', limite = 60000) {
  const S = doc.diapositive, scelta = doc.selezione, posti = new Map(doc.paragrafi.map((p, i) => [p.id, i + 1]));
  const ambitoDiapositive = scelta && new Set(scelta.diapositive);
  const ambito = scelta && new Set(scelta.paragrafi ? scelta.paragrafi.map((id) => posti.get(id)).filter(Boolean) : doc.paragrafi.flatMap((p, i) => (ambitoDiapositive.has(p.diapositiva) ? [i + 1] : [])));
  const righe = S.map((s, i) => [testa(s, i + 1)]);
  doc.paragrafi.forEach((p, i) => { if (p.vuoto || p.testo.trim() || p.contiene.length) righe[p.diapositiva - 1].push(riga(p, i + 1)); });
  const blocchi = righe.map((r) => r.join('\n')), tutte = S.map((_, i) => i + 1);
  const capo = [`PRESENTAZIONE ${doc.file}, ${S.length} diapositive`, `LAYOUT: ${doc.layout.map(descrivi).join(', ')}`, `IN VISTA: diapositiva ${doc.vista}`];
  if (scelta) capo.push(`SELEZIONE: ${scelta.paragrafi ? `paragrafi ${[...ambito].join(', ')}${ambito.size === 1 ? `, testo scelto "${visibile(scelta.testo.trim())}"` : ''}` : `diapositive ${scelta.diapositive.join(', ')}`}. La richiesta vale solo per questo.`);
  let dentro = tutte, fuori = '';
  if (blocchi.join('\n').length > limite) {
    const indice = S.map((s, i) => `${i + 1}. ${visibile(s.titolo) || '(senza titolo)'}`), nomi = nominate(doc, richiesta);
    const voluti = [...new Set([...(scelta?.diapositive ?? []), ...nomi, doc.vista])].filter((n) => S[n - 1]), prima = scelta || nomi.length ? voluti : [...new Set([...voluti, ...tutte])];
    let spazio = limite - indice.join('\n').length;
    dentro = [];
    for (const n of prima) { spazio -= blocchi[n - 1].length + 1; if (spazio < 0) break; dentro.push(n); }
    dentro.sort((a, b) => a - b);
    fuori = `Presentazione lunga: partono l'elenco dei titoli e ${dentro.length.toLocaleString('it-IT')} diapositive su ${S.length.toLocaleString('it-IT')}. Il resto non parte: nomina le diapositive che ti interessano, per numero o per titolo.`;
    capo.push(`NOTA: presentazione parziale, ${dentro.length} diapositive su ${S.length}. Sotto, prima l'elenco dei titoli.`, 'TITOLI', ...indice);
  }
  const diapositive = new Set(dentro);
  return { testo: [...capo, ...dentro.map((n) => blocchi[n - 1])].join('\n'), numeri: new Set(doc.paragrafi.flatMap((p, i) => (diapositive.has(p.diapositiva) ? [i + 1] : []))), ambito, diapositive, ambitoDiapositive, fuori };
}
