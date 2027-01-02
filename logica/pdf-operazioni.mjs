// Controllo delle operazioni proposte su un PDF: i campi da compilare, e i file nuovi in cui tradurlo.
import { buonTesto, unaRiga } from './testo-operazioni.mjs';
import { nomiCambiati, numeri } from './testo-confronto.mjs';
import { numero } from '../motore/csv.mjs';

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
// "1.234,50" e 1234.5 sono lo stesso numero; "31 dicembre" e "31/12" la stessa data
const pezziNumeri = (testo) => numeri(testo).flatMap((n) => (/[/:-]/.test(n) ? n.split(/[/:-]/) : [n])).map((n) => (MESI.includes(n) ? String(MESI.indexOf(n) + 1) : String(numero(n.replace(/ ?%$/, ''), ';') ?? n.replace(/^0+(?=\d)/, ''))));

function compila(o, doc) {
  const c = doc.campi[Number(o.campo) - 1];
  if (!c) throw new Error(o.campo === undefined ? 'manca il campo' : 'il campo non esiste');
  if (c.fisso) throw new Error('è in sola lettura');
  let valore = o.valore ?? '';
  if (c.tipo === 'casella') {
    if (typeof valore !== 'boolean') throw new Error('è una casella: vale true o false');
  } else {
    valore = buonTesto(typeof valore === 'number' ? String(valore).replace('.', ',') : valore, 'il valore', true).trim();
    if (!c.righe) unaRiga(valore);
    if (valore && c.opzioni && !c.libero && !c.opzioni.includes(valore)) throw new Error(`"${valore}" non è fra le scelte: ${c.opzioni.join(', ')}`);
    if (c.massimo && valore.length > c.massimo) throw new Error(`ammette ${c.massimo} caratteri, non ${valore.length}`);
  }
  if (valore === c.valore) throw new Error('ha già questo valore');
  return [c, valore];
}

// ---------- i file nuovi ----------
const testoSolo = (t, che) => buonTesto(typeof t === 'number' ? String(t).replace('.', ',') : t ?? '', che, true).trim();
const almenoUno = (x, che) => { if (!Array.isArray(x) || !x.length) throw new Error(`mancano ${che}`); return x; };
const BLOCCHI = {
  titolo: (b) => ({ tipo: 'titolo', livello: Math.min(3, Math.max(1, Math.trunc(b.livello) || 1)), testo: buonTesto(b.testo, 'il testo di un titolo').trim() }),
  paragrafo: (b) => ({ tipo: 'paragrafo', testo: buonTesto(b.testo, 'il testo di un paragrafo').trim() }),
  elenco: (b) => ({ tipo: 'elenco', numerato: b.numerato === true, voci: almenoUno(b.voci, 'le voci di un elenco').map((v) => testoSolo(v?.testo ?? v, 'una voce')) }),
  tabella: (b) => {
    const righe = almenoUno(b.righe, 'le righe di una tabella').map((r) => [].concat(r ?? []).map((c) => testoSolo(c, 'una cella'))), colonne = Math.max(1, ...righe.map((r) => r.length));
    return { tipo: 'tabella', intestazione: b.intestazione !== false, righe: righe.map((r) => [...r, ...Array(colonne - r.length).fill('')]) };
  },
};
const CREA = {
  crea_documento(o) {
    const blocchi = almenoUno(o.blocchi, 'i contenuti').map((b) => { if (!Object.hasOwn(BLOCCHI, b?.tipo)) throw new Error(`contenuto "${b?.tipo ?? ''}" non previsto`); return BLOCCHI[b.tipo](b); });
    return { in: 'testo', blocchi, testo: blocchi.map((b) => b.testo ?? b.voci?.join('\n') ?? b.righe.map((r) => r.join('\n')).join('\n')).join('\n') };
  },
  crea_foglio(o) {
    const nomi = new Set(), fogli = almenoUno(o.fogli, 'i fogli').map((f, i) => {
      let nome = String(f?.nome ?? '').replace(/[[\]:*?/\\]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 28) || `Foglio${i + 1}`;
      for (let n = 2, base = nome; nomi.has(nome.toLowerCase()); n++) nome = `${base} ${n}`;
      nomi.add(nome.toLowerCase());
      return { nome, righe: almenoUno(f?.righe, 'le righe di un foglio').map((r) => [].concat(r ?? []).map((c) => (typeof c === 'number' && Number.isFinite(c) ? c : testoSolo(c, 'una cella')))) };
    });
    return { in: 'foglio', fogli, testo: fogli.map((f) => f.righe.map((r) => r.map((c) => testoSolo(c, 'una cella')).join('\n')).join('\n')).join('\n') };
  },
  crea_presentazione(o) {
    const riga = (r) => ({ testo: testoSolo(r?.testo ?? r, 'una riga').replace(/\s*\n\s*/g, ' '), livello: Math.min(9, Math.max(1, Math.trunc(r?.livello) || 1)) });
    const diapositive = almenoUno(o.diapositive, 'le diapositive').map((d) => ({ titolo: testoSolo(d?.titolo, 'un titolo').replace(/\s*\n\s*/g, ' '), righe: [].concat(d?.righe ?? []).map(riga).filter((r) => r.testo), note: testoSolo(d?.note, 'le note') }));
    return { in: 'slide', diapositive, testo: diapositive.map((d) => [d.titolo, ...d.righe.map((r) => r.testo), d.note].join('\n')).join('\n') };
  },
};

// Ciò che nel PDF è un numero ma nel file nuovo diventa altro, o giustamente sparisce: numeri di elenco e di pagina.
const senzaContorno = (t) => t.replace(/^\s*(?:pag(?:ina|\.)?\s*)?\d+(?:\s*(?:di|\/)\s*\d+)?\s*$/gimu, '').replace(/^\s*\d+[.)]\s+/gm, '').replace(/(\p{L})-\n(?=\p{Ll})/gu, '$1');
const elencoBreve = (x) => { const u = [...new Set(x)]; return u.slice(0, 8).join(', ') + (u.length > 8 ? ` e altri ${u.length - 8}` : ''); };
// Il confronto con il testo che l'app legge da sé nel PDF: numeri e nomi che mancano, e quelli che nel PDF non ci sono.
function avvisiTraduzione(doc, dopo) {
  const vuote = doc.pagine.flatMap((t, i) => (t ? [] : [i + 1]));
  if (vuote.length === doc.pagine.length) return ['il PDF è un\'immagine, senza testo da confrontare: ricontrolla a mano numeri e nomi'];
  const tutto = [...doc.pagine, ...doc.campi.map((c) => (typeof c.valore === 'string' ? c.valore : ''))].join('\n'), prima = senzaContorno(tutto), ci = new Set(pezziNumeri(tutto));
  const resta = pezziNumeri(dopo), mancano = pezziNumeri(prima).filter((n) => { const i = resta.indexOf(n); if (i >= 0) resta.splice(i, 1); return i < 0; });
  const inPiu = resta.filter((n) => !ci.has(n)), nomi = nomiCambiati(dopo, prima), suoi = new Set(nomiCambiati(dopo, '')), scritto = (n) => (/^-?\d+\.\d+$/.test(n) ? n.replace('.', ',') : n);
  const nuovi = nomi.filter((n) => suoi.has(n)), persi = nomi.filter((n) => !suoi.has(n));
  return [
    inPiu.length && `numeri che nel PDF non ci sono: ${elencoBreve(inPiu.map(scritto))}`,
    nuovi.length && `nomi che nel PDF non ci sono: ${elencoBreve(nuovi)}`,
    mancano.length && `numeri del PDF che qui mancano: ${elencoBreve(mancano.map(scritto))}`,
    persi.length && `nomi del PDF che qui mancano: ${elencoBreve(persi)}`,
    vuote.length && `senza testo da confrontare, perché sono immagini: ${vuote.length === 1 ? 'la pagina' : 'le pagine'} ${elencoBreve(vuote)}`,
  ].filter(Boolean);
}

// controllaPdf(doc, operazioni, richiesta) -> { buone, scartate, creazioni }
// buone: i campi, nella forma di controllaTesto     creazioni: { in: 'testo' | 'foglio' | 'slide', blocchi | fogli | diapositive, avvisi }
export function controllaPdf(doc, operazioni, richiesta = '') {
  const buone = [], scartate = [], creazioni = [], presi = new Set(), noti = new Set(pezziNumeri([richiesta, ...doc.pagine].join('\n')));
  operazioni.forEach((o, i) => {
    const campo = doc.campi[Number(o?.campo) - 1];
    try {
      if (!o || typeof o !== 'object') throw new Error('operazione non valida');
      if (Object.hasOwn(CREA, o.tipo)) { const { testo, ...c } = CREA[o.tipo](o); creazioni.push({ ...c, avvisi: avvisiTraduzione(doc, testo) }); return; }
      if (o.tipo !== 'compila') throw new Error(`operazione "${o.tipo ?? ''}" non prevista`);
      const [c, valore] = compila(o, doc);
      if (presi.has(c.id)) throw new Error('è già in un\'altra proposta');
      presi.add(c.id);
      const nuovi = typeof valore === 'string' ? pezziNumeri(valore).filter((n) => !noti.has(n)) : [], detto = (v) => (v === true ? 'Sì' : v === false ? 'No' : v);
      buone.push({
        tipo: 'compila', n: Number(o.campo), quante: 1, revisione: false, titolo: `${c.nome}${c.aiuto && c.aiuto !== c.nome ? ` (${c.aiuto})` : ''}, pagina ${c.pagina}`, prima: detto(c.valore), dopo: detto(valore),
        avvisi: nuovi.length ? [`numeri che non sono nella richiesta né nel PDF: ${elencoBreve(nuovi)}`] : [], passi: [{ id: c.id, prima: c.valore, valore }],
      });
    } catch (e) { scartate.push(`${campo ? `campo ${o.campo} (${campo.nome})` : o?.campo !== undefined ? `campo ${o.campo}` : `proposta ${i + 1}`}: ${e.message}`); }
  });
  return { buone, scartate, creazioni };
}
