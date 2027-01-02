// Controllo delle operazioni proposte su una presentazione, e loro traduzione nei passi che logica/slide-motore.mjs sa scrivere.
// Le operazioni sul testo sono quelle dei documenti; qui si aggiungono quelle sulle diapositive intere.
import { confronta } from './testo-confronto.mjs';
import { TIPI_TESTO, buonTesto, controllaCon, unaRiga } from './testo-operazioni.mjs';

const { sostituisci, riscrivi, elimina, sostituisci_ovunque, formato } = TIPI_TESTO;

function diapositiva({ doc, visti }, x, che = 'diapositiva') {
  const n = Number(x), s = Number.isInteger(n) && doc.diapositive[n - 1];
  if (!s) throw new Error(x === undefined ? `manca la ${che}` : `la diapositiva ${x} non esiste`);
  if (visti.ambitoDiapositive && !visti.ambitoDiapositive.has(n)) throw new Error('è fuori dalla selezione');
  return [n, s];
}
// Dopo quale diapositiva: 0 vuol dire all'inizio. Il punto d'arrivo può stare anche fuori dalla selezione.
function dopoDi({ doc }, x) {
  if (Number(x) === 0 && x !== null && x !== '') return [0, { id: '' }];
  return diapositiva({ doc, visti: {} }, x, 'posizione "dopo"');
}
function riga(x) {
  const testo = unaRiga(buonTesto(typeof x === 'string' ? x : x?.testo, 'il testo di un paragrafo')), livello = x?.livello;
  if (livello !== undefined && !(Number.isInteger(livello) && livello >= 1 && livello <= 9)) throw new Error('il livello va da 1 a 9');
  return { testo, ...(livello && { livello }) };
}
// Tutta una diapositiva: nessun'altra proposta può toccarne i testi.
const intera = (doc, n) => [{ n: `diapositiva ${n}`, da: 0, a: Infinity }, ...doc.paragrafi.flatMap((p, i) => (p.diapositiva === n ? [{ n: i + 1, da: 0, a: Infinity }] : []))];
// Scrive lì senza occuparlo: va d'accordo con altri che fanno lo stesso, non con chi prende tutto.
const tocca = (n) => ({ n, da: 0, a: 0 });
const nomeDi = (s) => s.titolo || '(senza titolo)';

const TIPI_SLIDE = {
  sostituisci, riscrivi, elimina, sostituisci_ovunque, formato,
  inserisci(o, { trova }) {
    const [n, p] = trova(o.dopo);
    if (!Array.isArray(o.paragrafi) || !o.paragrafi.length) throw new Error('mancano i paragrafi da inserire');
    const paragrafi = o.paragrafi.map(riga);
    return { n, dopo: paragrafi.map((x) => x.testo).join('\n'), zone: [tocca(`diapositiva ${p.diapositiva}`), ...(p.dove === 'note' ? [tocca(`note ${p.diapositiva}`)] : [])], passi: [{ tipo: 'inserisci', id: p.id, prima: p.testo, paragrafi }] };
  },
  note(o, c) {
    const [n, s] = diapositiva(c, o.diapositiva), testo = buonTesto(o.testo ?? '', 'il testo delle note', true).trim(), tratti = confronta(s.note, testo);
    if (s.senzaNote) throw new Error('la pagina delle note non ha più il suo riquadro di testo');
    if (s.note && c.visti.diapositive && !c.visti.diapositive.has(n)) throw new Error('non era fra le diapositive inviate');
    if (!tratti.length) throw new Error('le note sono già così');
    return { n, prima: s.note, dopo: testo, tratti, zone: [tocca(`diapositiva ${n}`), { n: `note ${n}`, da: 0, a: Infinity }, ...c.doc.paragrafi.flatMap((p, i) => (p.diapositiva === n && p.dove === 'note' ? [{ n: i + 1, da: 0, a: Infinity }] : []))], passi: [{ tipo: 'note', id: s.id, prima: s.note, testo }] };
  },
  nuova_diapositiva(o, c) {
    const [n, s] = dopoDi(c, o.dopo), L = c.doc.layout, nome = String(o.layout ?? '').trim().toLowerCase();
    const l = nome ? L.find((x) => x.nome.toLowerCase() === nome) : L.find((x) => x.titolo && x.contenuto && x.riquadri === 1) ?? L[0];
    if (!l) throw new Error(nome ? `il layout "${o.layout}" non esiste nella presentazione` : 'la presentazione non ha layout');
    const titolo = o.titolo ? unaRiga(buonTesto(o.titolo, 'il titolo')) : '', note = o.note ? buonTesto(o.note, 'il testo delle note').trim() : '';
    const riquadri = [].concat(o.riquadri ?? []).map((x) => [].concat(x ?? []).map(riga));
    if (titolo && !l.titolo) throw new Error(`il layout "${l.nome}" non ha un titolo`);
    if (riquadri.length > l.riquadri) throw new Error(`il layout "${l.nome}" ha ${l.riquadri} riquadri di testo, non ${riquadri.length}`);
    return { n, prima: '', dopo: [titolo, ...riquadri.flat().map((x) => x.testo), note].join('\n'), nuova: { titolo, riquadri, note, layout: l.nome }, zone: [], passi: [{ tipo: 'nuova', id: s.id, layout: l.indice, titolo, riquadri, note }] };
  },
  duplica_diapositiva(o, c) {
    const [n, s] = diapositiva(c, o.diapositiva);
    return { n, prima: nomeDi(s), zone: [], passi: [{ tipo: 'duplica', id: s.id }] };
  },
  elimina_diapositiva(o, c) {
    const [n, s] = diapositiva(c, o.diapositiva);
    return { n, prima: nomeDi(s), zone: intera(c.doc, n), passi: [{ tipo: 'togli', id: s.id, prima: s.intera }], avvisi: c.visti.diapositive && !c.visti.diapositive.has(n) ? ['il suo contenuto non era fra quello inviato'] : [] };
  },
  sposta_diapositiva(o, c) {
    const [n, s] = diapositiva(c, o.diapositiva), [k, arrivo] = dopoDi(c, o.dopo);
    const altri = c.operazioni.filter((x) => x !== o && x?.tipo === 'sposta_diapositiva').map((x) => [Number(x.diapositiva), Number(x.dopo)]), dove = new Map(altri);
    for (let q = k, giri = 0; q && giri <= altri.length; q = dove.get(q), giri++) if (q === n) throw new Error(k === n ? 'è già in quel posto' : 'gli spostamenti si rincorrono');
    if (k === n - 1 && !altri.some((x) => x.includes(k))) throw new Error('è già in quel posto');
    return { n, prima: nomeDi(s), verso: k, zone: [{ n: `posto ${n}`, da: 0, a: Infinity }], passi: [{ tipo: 'sposta', id: s.id, dopo: arrivo.id }] };
  },
};

const TITOLI = {
  nuova_diapositiva: (p) => (p.n ? `Nuova diapositiva dopo la ${p.n}` : 'Nuova diapositiva all\'inizio'),
  duplica_diapositiva: (p) => `Diapositiva ${p.n}, da duplicare`,
  elimina_diapositiva: (p) => `Diapositiva ${p.n}, da togliere`,
  sposta_diapositiva: (p) => `Diapositiva ${p.n}, ${p.verso ? `dopo la ${p.verso}` : 'all\'inizio'}`,
  note: (p) => `Diapositiva ${p.n}, note`,
};
// Come controllaTesto, e ogni proposta ha anche il suo titolo: nelle presentazioni si parla di diapositive, non di paragrafi numerati.
export function controllaSlide(doc, operazioni, richiesta, visti) {
  const r = controllaCon(TIPI_SLIDE, doc, operazioni, richiesta, visti);
  const sulTesto = ({ tipo, n, formato: f, quante }) => {
    if (tipo === 'sostituisci_ovunque') return `In tutta la presentazione, ${quante.toLocaleString('it-IT')} ${quante === 1 ? 'volta' : 'volte'}`;
    const p = doc.paragrafi[n - 1], dove = `Diapositiva ${p.diapositiva}, ${p.dove}`;
    return dove + ({ inserisci: ', righe nuove', elimina: ', riga da togliere' }[tipo] ?? '') + (f ? `, ${Object.entries(f).map(([k, v]) => (v ? k : `non ${k}`)).join(', ')}` : '');
  };
  return { ...r, buone: r.buone.map((p) => ({ ...p, revisione: false, titolo: (TITOLI[p.tipo] ?? sulTesto)(p) })) };
}
