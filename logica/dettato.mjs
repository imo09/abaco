// Primo passaggio della dettatura: dal parlato al testo, senza rete. Riconosce solo i comandi certi; nel dubbio le parole restano testo.
const ARTICOLI = 'un|una|il|lo|la|i|gli|le|del|della|dei|delle|al|alla|dal|dalla|nel|nella|sul|sulla|di|con|ogni';
const NON_PRIMA = (piu = '') => `(?<!(?:^|[\\s'’])(?:${ARTICOLI}${piu})\\s)(?<!['’])`;
const I = '(?<![\\p{L}\\d])', F = '(?![\\p{L}\\d])', ACAPO = '\u0001';
const regola = (testo) => new RegExp(testo, 'giu');

// "a capo" prima di "del progetto" non va a capo; "un nuovo paragrafo" e "la virgola" sono parole qualsiasi.
const COMANDI = [
  [regola(`${I}(?:e )?a capo${F}(?!\\s+(?:di|del|dello|della|dei|degli|delle)${F}|\\s+(?:dell|d)['’])`), ACAPO],
  [regola(`${NON_PRIMA()}${I}nuovo paragrafo${F}`), ACAPO],
  [regola(`${NON_PRIMA()}${I}virgola${F}`), ','],
  [regola(`${NON_PRIMA()}${I}(?:apri|aperte) (?:le )?virgolette${F}`), '“'],
  [regola(`${NON_PRIMA()}${I}(?:chiudi|chiuse) (?:le )?virgolette${F}`), '”'],
  [regola(`${NON_PRIMA()}${I}punto e virgola${F}`), ';'],
  [regola(`${NON_PRIMA()}${I}punto interrogativo${F}`), '?'],
  [regola(`${NON_PRIMA()}${I}punto esclamativo${F}`), '!'],
  // "punto" è un segno solo se chiude la frase, o se dopo si va a capo o si chiudono le virgolette
  [regola(`${NON_PRIMA('|questo|quel|quello|certo|qualche|buon|mezzo|stesso|unico|nessun|altro|primo|secondo|ultimo|nuovo')}${I}punto(?=\\s*(?:$|${ACAPO}|”))`), '.'],
];
// Dopo questi il punto è di un'abbreviazione, non di fine frase.
const ABBREVIATO = /(?:^|[^\p{L}])(?:art|artt|avv|dott|dr|ecc|es|geom|ing|lett|n|p|pag|pagg|prof|rag|rif|sig|spett|tel)\.$/iu;
const maiuscola = (t) => t.replace(/^(["“«(]*)(\p{Ll})/u, (x, segni, l) => segni + l.toUpperCase());

// dettato(frase, prima) -> che cosa fare, in ordine: { tipo: 'testo', testo }, { tipo: 'paragrafo' }, { tipo: 'cancella' }, { tipo: 'ferma' }
// "prima" è ciò che precede il cursore nel paragrafo: decide la maiuscola e lo spazio.
export function dettato(frase, prima = '') {
  const t = frase.replace(/\s+/g, ' ').trim(), nuda = t.toLowerCase().replace(/[.!]$/, '');
  // Solo come frase intera: "la pompa si ferma" e "cancella l'ultima frase del contratto" restano testo.
  if (nuda === 'ferma') return [{ tipo: 'ferma' }];
  if (/^cancella l['’] ?ultima frase$/.test(nuda)) return [{ tipo: 'cancella' }];
  const pulita = COMANDI.reduce((x, [cerca, segno]) => x.replace(cerca, segno), t);
  const azioni = [];
  pulita.split(ACAPO).forEach((pezzo, i) => {
    if (i) { azioni.push({ tipo: 'paragrafo' }); prima = ''; }
    let x = pezzo.replace(/\s+([,.;:?!”])/g, '$1').replace(/([,;])(?=[,.;:?!])/g, '').replace(/“\s+/g, '“').replace(/([,;?!”])(?=[\p{L}“])/gu, '$1 ').trim();
    if (!x) return;
    x = x.replace(/([.?!]”?\s+)(["“«(]*\p{Ll})/gu, (tutto, fine, lettera, dove) => (ABBREVIATO.test(x.slice(0, dove + 1)) ? tutto : fine + maiuscola(lettera)));
    const cima = prima.trimEnd();
    if (!cima || (/[.?!]["”»)]?$/.test(cima) && !ABBREVIATO.test(cima))) x = maiuscola(x);
    if (cima && cima === prima && !/^[,.;:?!”»)]/.test(x) && !/[“«("'’]$/.test(cima)) x = ` ${x}`;
    azioni.push({ tipo: 'testo', testo: x });
    prima += x;
  });
  return azioni;
}
