// Il documento come testo per l'assistente: un paragrafo per riga, "[12|Titolo 1] Sezione 1: fornitura".
// "doc" è la vista descritta in logica/testo-motore.mjs. Il numero è il posto nell'elenco dei paragrafi, a partire da 1.
export const visibile = (t) => t.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll('\t', '\\t');

function riga(p, n) {
  const note = [p.dove, p.numero && `numero ${p.numero}`, p.contiene.length && `contiene ${p.contiene.join(', ')}`].filter(Boolean);
  return `[${[n, p.stile, ...note].join('|')}] ${visibile(p.testo)}`;
}

const livello = (p) => (p.dove ? 0 : p.stile === 'Titolo' ? 1 : +(/^Titolo (\d)$/.exec(p.stile)?.[1] ?? 0));
const norma = (t) => t.toLowerCase().replace(/\s+/g, ' ').trim();

// Il titolo è nominato nella richiesta: per intero, oppure con l'etichetta e il numero ("Sezione 3", "articolo 12").
export function nominato(titolo, richiesta) {
  const t = norma(titolo), r = norma(richiesta), dentro = (x) => x && new RegExp(`(?<![\\p{L}\\d])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d]|[.,]\\d)`, 'u').test(r);
  return dentro(t) || dentro(/^\p{L}+\.? \d+(?:\.\d+)*/u.exec(t)?.[0]) || dentro(/^\p{L}+\.? \d+(?:\.\d+)*[^\p{L}\d]+(\p{L}.*)$/u.exec(t)?.[1]);
}

// mappaTesto(doc, richiesta) -> { testo, numeri, ambito, fuori }
// numeri: i paragrafi inviati, i soli che una proposta può toccare. ambito: quelli della selezione, oppure null. fuori: a parole, che cosa non parte.
export function mappaTesto(doc, richiesta = '', limite = 60000) {
  const P = doc.paragrafi, pieni = P.flatMap((p, i) => (p.testo.trim() ? [i] : [])), righe = new Map(pieni.map((i) => [i, riga(P[i], i + 1)]));
  const lungo = (indici) => indici.reduce((n, i) => n + righe.get(i).length + 1, 0);
  const posti = new Map(P.map((p, i) => [p.id, i])), scelti = doc.selezione?.map((id) => posti.get(id)).filter((i) => i !== undefined) ?? null;
  const testa = [`DOCUMENTO ${doc.file}`, `STILI: ${doc.stili.map((s) => s.nome).join(', ')}`];
  if (scelti) testa.push(`SELEZIONE: paragrafi ${scelti.map((i) => i + 1).join(', ')}${scelti.length === 1 ? `, testo scelto "${visibile(doc.testoSelezionato.trim())}"` : ''}. La richiesta vale solo per questi.`);
  let dentro = pieni, fuori = '', indice = [];
  if (lungo(pieni) > limite) {
    const titoli = pieni.filter((i) => livello(P[i]));
    const sezione = (i) => { const fine = titoli.find((j) => j > i && livello(P[j]) <= livello(P[i])) ?? P.length; return pieni.filter((j) => j >= i && j < fine && !/^(intestazione|piè|nota)/.test(P[j].dove ?? '')); };
    const voluti = [...new Set([...(scelti ?? []).filter((i) => righe.has(i)), ...titoli.filter((i) => nominato(P[i].testo, richiesta)).flatMap(sezione)])];
    const spazio = limite - lungo(titoli);
    let usati = 0, intero = true;
    dentro = [];
    for (const i of voluti.length ? voluti : pieni) { usati += righe.get(i).length + 1; if (usati > spazio) { intero = false; break; } dentro.push(i); }
    dentro.sort((a, b) => a - b);
    indice = titoli;
    const cosa = scelti ? 'la selezione e le sezioni nominate' : voluti.length ? 'le sezioni nominate' : 'l\'inizio';
    fuori = `Documento lungo: partono l'indice dei titoli e ${cosa}${intero ? '' : ', fino al limite'}, cioè ${dentro.length.toLocaleString('it-IT')} paragrafi su ${pieni.length.toLocaleString('it-IT')}. Il resto non parte: nomina una sezione o seleziona il testo che ti interessa.`;
    testa.push(`NOTA: documento parziale, ${dentro.length} paragrafi su ${pieni.length}. Sotto, prima l'indice dei titoli e poi i paragrafi.`, 'INDICE', ...indice.map((i) => righe.get(i)));
  }
  return { testo: [...testa, 'PARAGRAFI', ...dentro.map((i) => righe.get(i))].join('\n'), numeri: new Set([...dentro, ...indice].map((i) => i + 1)), ambito: scelti && new Set(scelti.map((i) => i + 1)), fuori };
}
