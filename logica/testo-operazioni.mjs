// Controllo delle operazioni proposte su un documento, e loro traduzione nei passi che logica/testo-motore.mjs sa scrivere.
// Un passo: { tipo, id, prima, ... }. "prima" è il testo del paragrafo quando si è chiesto: se intanto è cambiato, il passo non si applica.
import { confronta, conTratti, numeri, numeriCambiati, semplice } from './testo-confronto.mjs';

const MAX_OPERAZIONI = 500, MAX_TESTO = 20000;
const FORMATI = ['grassetto', 'corsivo', 'sottolineato'];
const PROTETTI = ['nota', 'campo', 'campo modulo', 'immagine', 'formula'];
const PAROLA = /[\p{L}\p{M}\d_]/u;
const conta = (n, uno, molti) => `${n.toLocaleString('it-IT')} ${n === 1 ? uno : molti}`;

export function buonTesto(t, che, vuoto = false) {
  if (typeof t !== 'string' || (!vuoto && !t.trim())) throw new Error(`manca ${che}`);
  if (t.length > MAX_TESTO) throw new Error('testo troppo lungo');
  if (/[\0-\x08\x0b-\x1f\ufffe\uffff]/.test(t)) throw new Error('testo con caratteri non ammessi');
  return t;
}
export const unaRiga = (t) => { if (t.includes('\n')) throw new Error('più paragrafi in un testo solo: servono operazioni separate'); return t; };

function trovati(t, c) {
  const posti = [], testo = semplice(t), cerca = semplice(c);
  for (let i = testo.indexOf(cerca); i >= 0; i = testo.indexOf(cerca, i + cerca.length)) posti.push(i);
  return posti;
}
// La parte di testo indicata, trovata una volta sola; senza indicazione, tutto il paragrafo.
function parte(p, cerca) {
  if (cerca === undefined || cerca === null) { if (!p.testo.trim()) throw new Error('il paragrafo è vuoto'); return { da: 0, a: p.testo.length }; }
  buonTesto(cerca, 'il testo da cercare', /^\s+$/.test(cerca));
  const posti = trovati(p.testo, cerca);
  if (posti.length !== 1) throw new Error(posti.length ? `"${cerca}" si trova ${posti.length} volte: serve un testo più lungo` : `"${cerca}" non si trova`);
  return { da: posti[0], a: posti[0] + cerca.length };
}
function stileDi(doc, nome) {
  const n = String(nome ?? '').trim().toLowerCase(), s = doc.stili.find((x) => x.nome.toLowerCase() === n) ?? doc.stili.find((x) => x.originale.toLowerCase() === n);
  if (!s) throw new Error(`lo stile "${nome ?? ''}" non esiste nel documento`);
  return s;
}

// "1.200" dentro "1.200,00" non è un testo a sé, e nemmeno "art" dentro "parte".
function isolato(testo, da, a) {
  const prima = testo.slice(0, da), dopo = testo.slice(a), capo = testo[da], fine = testo[a - 1];
  return !(PAROLA.test(capo) && (/[\p{L}\p{M}\d_]$/u.test(prima) || (/\d/.test(capo) && /\d[.,:/]$/.test(prima)))) && !(PAROLA.test(fine) && (/^[\p{L}\p{M}\d_]/u.test(dopo) || (/\d/.test(fine) && /^[.,:/]\d/.test(dopo))));
}

const inTesto = (p, dopo) => {
  const tratti = confronta(p.testo, dopo);
  if (!tratti.length) throw new Error('il testo è già così');
  return { dopo: conTratti(p.testo, tratti), passi: [{ tipo: 'testo', id: p.id, prima: p.testo, tratti }] };
};

// Ogni tipo restituisce { dopo, passi, zone: [{ n, da, a }], avvisi }. Le zone dicono che cosa si tocca: due proposte non possono toccare lo stesso testo.
export const TIPI_TESTO = {
  sostituisci(o, { trova }) {
    const [n, p] = trova(o.paragrafo), { da, a } = parte(p, o.cerca ?? ''), con = buonTesto(o.con ?? '', 'il testo nuovo', true);
    if (con.includes('\n') && !p.testo.includes('\n')) unaRiga(con);
    const r = inTesto(p, p.testo.slice(0, da) + con + p.testo.slice(a)), t = r.passi[0].tratti;
    return { ...r, zone: [{ n, da: Math.min(da, t[0].da), a: Math.max(a, t.at(-1).a) }] };
  },
  riscrivi(o, { trova }) {
    const [n, p] = trova(o.paragrafo), nuovo = buonTesto(o.testo, 'il testo nuovo');
    if (!p.testo.includes('\n')) unaRiga(nuovo);
    return { ...inTesto(p, nuovo), zone: [{ n, da: 0, a: Infinity }] };
  },
  inserisci(o, { trova, doc }) {
    const [n, p] = trova(o.dopo);
    if (!Array.isArray(o.paragrafi) || !o.paragrafi.length) throw new Error('mancano i paragrafi da inserire');
    const predefinito = /^(Titolo|Sottotitolo)/.test(p.stile) ? doc.stileBase : p.stile;
    const paragrafi = o.paragrafi.map((x) => { const s = stileDi(doc, x?.stile ?? predefinito); return { testo: unaRiga(buonTesto(x?.testo, 'il testo di un paragrafo')), stile: s.id, nomeStile: s.nome }; });
    return { n, dopo: paragrafi.map((x) => x.testo).join('\n'), zone: [], passi: [{ tipo: 'inserisci', id: p.id, prima: p.testo, paragrafi }] };
  },
  elimina(o, { trova }) {
    const [n, p] = trova(o.paragrafo);
    return { dopo: '', zone: [{ n, da: 0, a: Infinity }], passi: [{ tipo: 'elimina', id: p.id, prima: p.testo }] };
  },
  sostituisci_ovunque(o, { doc, ambito }) {
    const cerca = buonTesto(o.cerca, 'il testo da cercare'), con = unaRiga(buonTesto(o.con ?? '', 'il testo nuovo', true)), passi = [], zone = [];
    let quante = 0, dentro = 0, maiuscole = 0;
    doc.paragrafi.forEach((p, i) => {
      if (ambito && !ambito.has(i + 1)) return;
      const posti = trovati(p.testo, cerca), buoni = posti.filter((x) => isolato(p.testo, x, x + cerca.length));
      dentro += posti.length - buoni.length;
      maiuscole += trovati(p.testo.toLowerCase(), cerca.toLowerCase()).length - posti.length;
      if (!buoni.length || cerca === con) return;
      quante += buoni.length;
      const tratti = confronta(cerca, con);
      passi.push({ tipo: 'testo', id: p.id, prima: p.testo, tratti: buoni.flatMap((x) => tratti.map((t) => ({ da: x + t.da, a: x + t.a, nuovo: t.nuovo }))) });
      for (const x of buoni) zone.push({ n: i + 1, da: x, a: x + cerca.length });
    });
    if (!passi.length) throw new Error(cerca === con ? 'il testo è già così' : `"${cerca}" non si trova${dentro ? ' come parola a sé' : ''}`);
    return {
      prima: cerca, dopo: con, quante, zone, passi,
      avvisi: [dentro && `${conta(dentro, 'volta', 'volte')} dentro una parola o un numero più lungo: non si tocca`, maiuscole && `${conta(maiuscole, 'volta', 'volte')} con maiuscole diverse: non si tocca`].filter(Boolean),
    };
  },
  formato(o, { trova }) {
    const [n, p] = trova(o.paragrafo), z = parte(p, o.testo), formato = Object.fromEntries(FORMATI.filter((f) => typeof o[f] === 'boolean').map((f) => [f, o[f]]));
    if (!Object.keys(formato).length) throw new Error('manca il formato: grassetto, corsivo o sottolineato');
    return { prima: p.testo.slice(z.da, z.a), formato, zone: [{ n, ...z }], passi: [{ tipo: 'formato', id: p.id, prima: p.testo, ...z, formato }] };
  },
  commenta(o, { trova }) {
    const [n, p] = trova(o.paragrafo), z = parte(p, o.testo), nota = buonTesto(o.commento, 'il commento');
    return { prima: p.testo.slice(z.da, z.a), nota, zone: [{ n, ...z }], passi: [{ tipo: 'commenta', id: p.id, prima: p.testo, ...z, nota }] };
  },
  stile(o, { trova, doc }) {
    const quali = [].concat(o.paragrafi ?? o.paragrafo ?? []), s = stileDi(doc, o.stile), cambiano = quali.map(trova).filter(([, p]) => p.stile !== s.nome);
    if (!quali.length) throw new Error('mancano i paragrafi');
    if (!cambiano.length) throw new Error(`lo stile è già ${s.nome}`);
    return {
      n: cambiano[0][0], prima: [...new Set(cambiano.map(([, p]) => p.stile))].join(', '), dopo: s.nome, quante: cambiano.length,
      zone: cambiano.map(([n]) => ({ n, stile: true })), passi: cambiano.map(([, p]) => ({ tipo: 'stile', id: p.id, prima: p.testo, stile: s.id })),
    };
  },
};

const elenca = (x) => [...new Set(x)].join(', ');
function avvisiNumeri(tipo, prima, dopo, richiesta, doc) {
  if (['inserisci', 'nuova_diapositiva'].includes(tipo) || (tipo === 'note' && !prima)) {
    const noti = new Set([richiesta, ...doc.paragrafi.map((p) => p.testo)].flatMap(numeri)), nuovi = numeri(dopo).filter((n) => !noti.has(n));
    return nuovi.length ? [`numeri che né il file né la richiesta contengono: ${elenca(nuovi)}`] : [];
  }
  const { tolti, messi } = numeriCambiati(prima, dopo, richiesta);
  if (tolti.length && messi.length) return [`cambiano numeri che non hai nominato: ${elenca(tolti)} diventa ${elenca(messi)}`];
  return tolti.length ? [`spariscono numeri che non hai nominato: ${elenca(tolti)}`] : messi.length ? [`compaiono numeri che non hai nominato: ${elenca(messi)}`] : [];
}

// Restituisce le proposte da mostrare e, a parole, quelle scartate.
// Ogni proposta: { tipo, n (paragrafo), prima, dopo, quante, avvisi, revisione (false: non lascia traccia nel testo), passi }
// "visti" è ciò che restituisce mappaTesto: una proposta può toccare solo i paragrafi inviati e, se c'è, la selezione.
export const controllaTesto = (doc, operazioni, richiesta, visti) => controllaCon(TIPI_TESTO, doc, operazioni, richiesta, visti);
// Lo stesso controllo con un altro elenco di tipi: lo usano le presentazioni (logica/slide-operazioni.mjs).
export function controllaCon(TIPI, doc, operazioni, richiesta = '', visti = {}) {
  const buone = [], scartate = [], occupate = [];
  const trova = (x) => {
    const n = Number(x), p = Number.isInteger(n) && doc.paragrafi[n - 1];
    if (!p) throw new Error(`il paragrafo ${x ?? ''} non esiste`.replace('  ', ' '));
    if (visti.ambito && !visti.ambito.has(n)) throw new Error('è fuori dalla selezione');
    if (visti.numeri && !visti.numeri.has(n)) throw new Error('non era fra i paragrafi inviati');
    return [n, p];
  };
  operazioni.forEach((o, i) => {
    const dove = o?.paragrafo ?? o?.dopo ?? [].concat(o?.paragrafi ?? [])[0];
    const nome = /diapositiva|^note$/.test(o?.tipo) ? `diapositiva ${o.diapositiva ?? 'nuova'}` : typeof dove === 'number' || typeof dove === 'string' ? `paragrafo ${dove}` : o?.tipo === 'sostituisci_ovunque' ? 'in tutto il documento' : `proposta ${i + 1}`;
    try {
      if (!o || typeof o !== 'object') throw new Error('operazione non valida');
      if (!Object.hasOwn(TIPI, o.tipo)) throw new Error(`operazione "${o.tipo ?? ''}" non prevista`);
      if (i >= MAX_OPERAZIONI) throw new Error(`oltre ${MAX_OPERAZIONI} operazioni`);
      const r = TIPI[o.tipo](o, { doc, trova, ambito: visti.ambito, visti, operazioni });
      if (r.zone.some((z) => occupate.some((y) => y.n === z.n && !y.stile === !z.stile && (z.stile || (z.da < y.a && y.da < z.a) || z.a === Infinity || y.a === Infinity)))) throw new Error('tocca lo stesso testo di un\'altra proposta');
      occupate.push(...r.zone);
      const n = r.n ?? r.zone[0].n, cambia = !['formato', 'commenta', 'stile', 'duplica_diapositiva', 'elimina_diapositiva', 'sposta_diapositiva'].includes(o.tipo), avvisi = [...(r.avvisi ?? [])];
      const prima = r.prima ?? (o.tipo === 'inserisci' ? '' : doc.paragrafi[n - 1].testo);
      if (cambia) avvisi.push(...avvisiNumeri(o.tipo, prima, r.dopo, richiesta, doc));
      if (cambia && o.tipo !== 'inserisci') {
        const toccati = new Set(r.zone.map((z) => z.n).filter((k) => doc.paragrafi[k - 1])), c = PROTETTI.filter((x) => [...toccati].some((k) => doc.paragrafi[k - 1].contiene.includes(x)));
        if (c.length) avvisi.push(`${toccati.size === 1 ? 'il paragrafo contiene' : 'alcuni paragrafi contengono'}: ${c.join(', ')}`);
      }
      const { zone, ...resto } = r;
      buone.push({ tipo: o.tipo, quante: 1, ...resto, n, prima, avvisi, revisione: !['commenta', 'stile'].includes(o.tipo) });
    } catch (e) { scartate.push(`${nome}: ${e.message}`); }
  });
  return { buone, scartate };
}

// Un elenco solo di passi per logica/testo-motore.mjs: più proposte sullo stesso paragrafo diventano un passo di testo solo.
// Se una proposta ha un nome suo, "chi", i suoi passi e i suoi tratti lo portano con sé.
export function elencoTesto(proposte) {
  const passi = [], testi = new Map();
  for (const x of proposte.flatMap((p) => (p.chi ? p.passi.map((y) => ({ ...y, chi: p.chi, ...(y.tratti && { tratti: y.tratti.map((t) => ({ ...t, chi: p.chi })) }) })) : p.passi))) {
    if (x.tipo !== 'testo') { passi.push(x); continue; }
    if (!testi.has(x.id)) { const t = { ...x, tratti: [] }; testi.set(x.id, t); passi.push(t); }
    testi.get(x.id).tratti.push(...x.tratti);
  }
  return passi;
}
