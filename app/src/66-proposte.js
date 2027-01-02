// PROPOSTE SU DOCUMENTI, PRESENTAZIONI E PDF: l'elenco nel pannello e, con "Mostra nel testo", le stesse proposte nel documento come revisioni.
// Presentazioni e PDF non hanno revisioni: lì le proposte restano nel pannello finché non si applicano.
//
// Una risposta: { s, F, quadro, proposte, nota, indietro }. Una proposta è quella di controllaTesto, controllaSlide o controllaPdf (logica/*-operazioni.mjs) più:
//   chi     il suo codice, che la distingue dalle altre quando è nel testo
//   stato   'attesa'    solo nel pannello
//           'testo'     nel documento, come revisione da decidere
//           'si', 'no'  decisa
//           'rivedere'  il testo è cambiato dopo la proposta: non si applica
//   scelta  la spunta, quando non è nel testo
let quanteProposte = 0;
const daDecidere = p => p.stato === 'attesa' || p.stato === 'testo';
const nelTesto = s => P.nelTesto && s.tipo === 'testo';
const mostrabile = p => P.nelTesto && p.revisione && p.stato === 'attesa';

async function anteprimaTesto(nodo, operazioni, s, { doc, visti, domanda }) {
  const L = await logica(), { buone, scartate, creazioni = [] } = L[ASSISTE[s.tipo].controlla](doc, operazioni, domanda, visti);
  const r = { s, F: s.F, quadro: el('div.anteprima'), nota: '', indietro: null, proposte: buone.map(p => ({ ...p, chi: 'assistente-' + ++quanteProposte, stato: 'attesa', scelta: true })) };
  nodo.append(r.quadro, ...(scartate.length ? [el('div', {}, el('p.attento', { testo: scartate.length === 1 ? 'Una proposta scartata:' : scartate.length + ' proposte scartate:' }), el('ul.scartate', {}, scartate.map(testo => el('li', { testo }))))] : []));
  for (const c of creazioni) nodo.append(anteprimaTraduzione(s, c));
  s.risposte.push(r);
  if (nelTesto(s)) await mettiNelTesto(s); else disegnaProposte(r);
}

// ---------- scrivere e decidere ----------
function scrivibile(s) { if (s.F.lettura) throw new Error('il file è in sola lettura'); }

// Scrive nel file le proposte date; quelle il cui testo è cambiato tornano da rivedere. Restituisce quelle scritte.
async function scriviProposte(s, proposte, comeRevisioni) {
  scrivibile(s);
  return nelGruppo(s, (L, fine) => {
    const buone = [], superati = L[ASSISTE[s.tipo].superati];
    for (const p of proposte) {
      const passi = s.tipo === 'testo' ? L.riaggancia(s.M, p.passi) : p.passi;
      if (superati(s.M, passi).length) p.stato = 'rivedere'; else buone.push({ ...p, passi, originale: p });
    }
    if (!buone.length) fine();
    else if (s.tipo === 'slide') L.applicaSlide(s.M, L.elencoTesto(buone), fine);
    else if (s.tipo === 'pdf') {
      L.applicaPdf(s.M, buone.flatMap(p => p.passi), fine);
      for (const p of buone) if (L.superatiPdf(s.M, p.passi.map(x => ({ ...x, prima: x.valore }))).length) p.originale.stato = 'rivedere';   // un modulo può rifiutare un valore che non gli va bene
    }
    else L.applicaTesto(s.M, L.elencoTesto(buone), comeRevisioni, fine);
    return buone.map(p => p.originale).filter(p => p.stato !== 'rivedere');
  });
}
async function mettiNelTesto(s) {
  const nuove = s.risposte.flatMap(r => r.proposte).filter(mostrabile);
  if (nuove.length && !s.F.lettura) for (const p of await scriviProposte(s, nuove, true)) p.stato = 'testo';
  s.risposte.forEach(disegnaProposte);
}
const decidiNelTesto = (s, accetta, quali) => nelGruppo(s, (L, fine) => L.decidiRevisioni(s.M, accetta, fine, quali));

// Accetta o rifiuta alcune proposte di una risposta
async function decidi(r, proposte, accetta) {
  const { s } = r, dentro = proposte.filter(p => p.stato === 'testo'), fuori = proposte.filter(p => p.stato === 'attesa');
  if (s.occupato || !s.M || s.F !== r.F) return;
  r.nota = '';
  r.indietro = null;
  try {
    if (dentro.length) { await decidiNelTesto(s, accetta, dentro.map(p => p.chi)); for (const p of dentro) p.stato = accetta ? 'si' : 'no'; }
    if (!accetta) for (const p of fuori) p.stato = 'no';
    else if (fuori.length) {
      const fatte = await scriviProposte(s, fuori, false);
      for (const p of fatte) p.stato = 'si';
      if (!dentro.length && fatte.length) r.indietro = { m: s.M, punto: s.M.AscCommon.History.Index, fatte };
    }
  } catch (e) { r.nota = 'Non applicato: ' + e.message + '.'; }
  disegnaProposte(r);
}
// Annulla nel pannello: solo se dopo non si è fatto altro. Le proposte tornano da decidere.
function annullaProposte(r) {
  const { s, indietro } = r;
  if (s.occupato) return;
  r.indietro = null;
  if (s.M !== indietro.m || s.M.AscCommon.History.Index !== indietro.punto) r.nota = 'Dopo hai fatto altro: per tornare indietro usa Annulla in alto.';
  else { annulla(s); for (const p of indietro.fatte) p.stato = 'attesa'; }
  disegnaProposte(r);
}
// Dopo Annulla e Ripeti, o decisioni prese nel motore: fa fede ciò che c'è davvero nel testo.
async function allineaProposte(s) {
  const L = await logica(), tutte = s.risposte.flatMap(r => r.proposte);
  if (!s.M || !tutte.some(p => p.stato !== 'attesa')) return;
  const nel = new Set((s.tipo === 'testo' ? L.revisioni(s.M) : []).filter(x => x.get_UserName() === 'Assistente').map(x => x.get_UserId()));
  for (const r of s.risposte) if (r.indietro && r.indietro.m === s.M && s.M.AscCommon.History.Index < r.indietro.punto) { for (const p of r.indietro.fatte) p.stato = 'attesa'; r.indietro = null; }
  for (const p of tutte) if (nel.has(p.chi)) p.stato = 'testo'; else if (p.stato === 'testo') p.stato = 'attesa';
  s.risposte.forEach(disegnaProposte);
}
async function mostraNelTesto(si) {
  P.nelTesto = si;
  salvaPreferenze();
  document.getElementById('nel-testo').setAttribute('aria-checked', String(si));
  for (const s of schede) if (s.tipo === 'testo' && s.M && s.F) {
    if (si) await mettiNelTesto(s); else await staccaProposte(s, false);
  }
}
// Le proposte in sospeso escono dal testo e restano nel pannello. Se il file si mette da parte (telefono) i suoi paragrafi cambieranno codice: si chiede di nuovo.
async function staccaProposte(s, perdute = true) {
  const tutte = s.risposte.flatMap(r => r.proposte), dentro = tutte.filter(p => p.stato === 'testo');
  if (dentro.length) await decidiNelTesto(s, false, dentro.map(p => p.chi));
  for (const p of dentro) p.stato = 'attesa';
  if (perdute) { for (const p of tutte.filter(daDecidere)) p.stato = 'rivedere'; s.dettati = []; }
  s.risposte.forEach(disegnaProposte);
}
// Prima di salvare: true se si può andare avanti. Una volta scelto di lasciarle, non si chiede più finché non ne arrivano altre.
async function decidiPrimaDiSalvare(s, perche) {
  if (s.tipo !== 'testo' || s.F.lettura) return true;
  const L = await logica(), quante = L.revisioni(s.M).filter(x => x.get_UserName() === 'Assistente').length;
  if (!quante || quante <= s.F.lasciate) return true;
  const scelta = await domanda('Proposte da decidere', 'Nel testo ci sono proposte dell\'assistente in sospeso. ' + perche, [['lascia', 'Lasciale'], ['no', 'Rifiuta tutte'], ['si', 'Accetta tutte']]);
  if (!scelta) return false;
  if (scelta === 'lascia') { s.F.lasciate = quante; return true; }
  await decidiNelTesto(s, scelta === 'si');
  for (const p of s.risposte.flatMap(r => r.proposte)) if (p.stato === 'testo') p.stato = scelta;
  s.risposte.forEach(disegnaProposte);
  return true;
}

// ---------- disegno ----------
function disegnaProposte(r) {
  const { proposte } = r, aperte_ = proposte.filter(daDecidere), nel = aperte_.some(p => p.stato === 'testo') || nelTesto(r.s);
  const scelte = () => aperte_.filter(p => p.scelta), bottone = (testo, segno, fai, tipo = '') => el('button.btn' + tipo, { type: 'button', testo, icona: segno, onclick: fai });
  const applicaBtn = bottone('', 'spunta', () => { const si = scelte(), no = aperte_.filter(p => !p.scelta); for (const p of no) p.stato = 'no'; decidi(r, si, true).then(() => r.indietro && r.indietro.fatte.push(...no)); }, '.principale');
  const aggiorna = () => { applicaBtn.disabled = !scelte().length; applicaBtn.replaceChildren(icona('spunta'), 'Applica ' + conta(scelte().length, 'proposta', 'proposte')); };
  const ESITI = { si: 'Accettata', no: 'Rifiutata', rivedere: r.s.tipo === 'pdf' ? 'Da rivedere: il campo è cambiato dopo la proposta, oppure non accetta questo valore.' : 'Da rivedere: il ' + (r.s.tipo === 'slide' ? 'contenuto' : 'testo') + ' è cambiato dopo la proposta. Chiedi di nuovo.' };
  const indietro = r.indietro && bottone('Annulla', 'annulla', () => annullaProposte(r), '.annulla-qui');
  r.quadro.replaceChildren(...[
    ...proposte.map(p => el('div.proposta' + (daDecidere(p) ? '' : '.decisa'), {},
      el('div.riga', {}, nel || !daDecidere(p) ? el('b.cresce', { testo: titoloProposta(p) })
        : el('label.spunta.cresce', {}, el('input', { type: 'checkbox', checked: p.scelta, onchange: e => { p.scelta = e.target.checked; aggiorna(); } }), el('span', { testo: titoloProposta(p) })),
        p.tipo !== 'sostituisci_ovunque' && p.passi[0].id && el('button.btn.piatto', { type: 'button', 'aria-label': 'Vai: ' + titoloProposta(p), testo: 'Vai', onclick: () => vai(r.s, p.passi[0].id) })),
      fraseProposta(p),
      daDecidere(p) && p.avvisi.map(testo => el('p.attento', { testo: 'Attenzione: ' + testo })),
      ESITI[p.stato] && el('p.tenue', { testo: ESITI[p.stato] }),
      nel && daDecidere(p) && el('div.azioni', {}, bottone('Rifiuta', 'chiudi', () => decidi(r, [p], false)), bottone('Accetta', 'spunta', () => decidi(r, [p], true))))),
    r.nota && el('p.errore', { role: 'alert', testo: r.nota }),
    indietro,
    aperte_.length > 0 && !nel && el('div.azioni', {}, bottone('Rifiuta', 'chiudi', () => decidi(r, aperte_, false)), applicaBtn),
    aperte_.length > 1 && nel && el('div.azioni', {}, bottone('Rifiuta tutte', 'chiudi', () => decidi(r, aperte_, false)), bottone('Accetta tutte', 'spunta', () => decidi(r, aperte_, true), '.principale'))].filter(Boolean));
  aggiorna();
  fuocoPerso(indietro || richiesta);
}
const ASPETTI = ['grassetto', 'corsivo', 'sottolineato'];
function titoloProposta(p) {
  if (p.titolo) return p.titolo;   // in presentazioni e PDF lo dà già il controllo
  const qui = p.quante > 1 && p.tipo === 'stile' ? conta(p.quante, 'paragrafo', 'paragrafi') : 'Paragrafo ' + p.n;
  return { inserisci: 'Dopo il paragrafo ' + p.n, elimina: qui + ', da togliere', sostituisci_ovunque: 'In tutto il documento, ' + conta(p.quante, 'volta', 'volte'), commenta: qui + ', commento', stile: qui + ', stile',
    formato: qui + ', ' + ASPETTI.filter(a => p.formato && a in p.formato).map(a => (p.formato[a] ? a : 'non ' + a)).join(', ') }[p.tipo] || qui;
}
function fraseProposta(p) {
  const citazione = testo => '"' + (testo.length > 160 ? testo.slice(0, 160) + '...' : testo) + '"';
  if (p.tipo === 'inserisci') return p.passi[0].paragrafi.map(x => el('p.frase', {}, el('ins', { testo: x.testo }), x.nomeStile && el('span.tenue', { testo: ' (' + x.nomeStile + ')' })));
  if (p.tipo === 'elimina') return el('p.frase', {}, el('del', { testo: citazione(p.prima).slice(1, -1) }));
  if (p.tipo === 'sostituisci_ovunque') return el('p.frase', {}, el('del', { testo: p.prima }), ' ', el('ins', { testo: p.dopo }));
  if (p.tipo === 'stile' || p.tipo === 'compila') return el('p.frase', {}, el('del', { testo: p.prima }), ' ', el('ins', { testo: p.dopo }));
  if (p.tipo === 'commenta') return el('p.frase', {}, citazione(p.prima), el('br'), el('ins.nota', { testo: p.nota }));
  if (p.tipo === 'formato') return el('p.frase', { testo: citazione(p.prima) });
  if (p.tipo === 'nuova_diapositiva') return [p.nuova.titolo && el('p.frase', {}, el('b', {}, el('ins', { testo: p.nuova.titolo }))),
    ...p.nuova.riquadri.flat().map(x => el('p.frase' + (x.livello > 1 ? '.rientro' : ''), {}, el('ins', { testo: x.testo }))),
    p.nuova.note && el('p.frase', {}, el('span.tenue', { testo: 'Note: ' }), el('ins', { testo: p.nuova.note })), el('p.tenue', { testo: 'Layout: ' + p.nuova.layout })];
  if (p.tipo === 'elimina_diapositiva') return el('p.frase', {}, el('del', { testo: p.prima }));
  if (/_diapositiva$/.test(p.tipo)) return el('p.frase', { testo: citazione(p.prima) });
  return p.tipo === 'note' ? fraseCambiata(p.prima, p.tratti) : fraseCambiata(p.passi[0].prima, p.passi[0].tratti);
}
// Il paragrafo con il tolto barrato e il nuovo evidenziato. Le parti lunghe che non cambiano si accorciano nel mezzo.
function fraseCambiata(prima, tratti) {
  const pezzi = [];
  const uguale = (t, inizio, fine) => (t.length < 130 ? t : (inizio ? '' : t.slice(0, 50)) + '...' + (fine ? '' : t.slice(-50)));
  let qui = 0;
  tratti.forEach((t, i) => {
    pezzi.push(uguale(prima.slice(qui, t.da), i === 0, false));
    if (t.a > t.da) pezzi.push(el('del', { testo: prima.slice(t.da, t.a) }));
    if (t.a > t.da && t.nuovo) pezzi.push(' ');
    if (t.nuovo) pezzi.push(el('ins', { testo: t.nuovo }));
    qui = t.a;
  });
  return el('p.frase', {}, pezzi, uguale(prima.slice(qui), false, true));
}

// ---------- richieste pronte, rimandi ai paragrafi ----------
function pronte(tipo) {
  const riga = el('div.pronte');
  logica().then(L => riga.append(...L[ASSISTE[tipo].pronte].map(([nome, testo]) => el('button.btn', { type: 'button', testo: nome, onclick: () => { richiesta.value = testo; richiesta.focus(); } })))).catch(() => { /* senza moduli non c'è nemmeno il motore */ });
  return riga;
}
// "[12]" nel messaggio diventa un pulsante che porta al paragrafo 12 di quando si è chiesto, "[D3]" alla diapositiva 3
function conRimandi(s, testo, doc) {
  return testo.split(/(\[D?\d+\])/).map(t => {
    const [, d, n] = /^\[(D?)(\d+)\]$/.exec(t) || [], p = n && ((d ? doc.diapositive : doc.paragrafi) || [])[n - 1];
    return p ? el('button.btn.piatto.vai', { type: 'button', testo: t, 'aria-label': (d ? 'Vai alla diapositiva ' : 'Vai al paragrafo ') + n, onclick: () => vai(s, p.id) }) : t;
  });
}
async function vai(s, id) {
  if (!s.M || s.occupato) return;
  const L = await logica();
  if (!await L.inCoda(s.M, () => L[ASSISTE[s.tipo].vai](s.M, id))) avviso(ASSISTE[s.tipo].perso);
}
