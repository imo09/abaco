// ASSISTENTE: la richiesta, le due vie (con chiave, o copia e incolla) e l'anteprima per i fogli; quella per gli altri file è in 66-proposte.js.
// Nulla si scrive nel file senza conferma. Il pannello è uno solo e segue la scheda in vista; ogni scheda ha il proprio storico, finché il file è aperto.

// ---------- chiave: solo su questo dispositivo, e in archivio solo se lo si chiede ----------
const CHIAVE_CLAUDE = '{{ARCHIVIO}}-chiave';
let chiaveOra = '';
function chiaveClaude() {
  if (chiaveOra) return chiaveOra;
  try { return localStorage.getItem(CHIAVE_CLAUDE) || ''; } catch (e) { return ''; }
}
function usaChiave(chiave, salva) {
  chiaveOra = chiave;
  try { if (salva) localStorage.setItem(CHIAVE_CLAUDE, chiave); else localStorage.removeItem(CHIAVE_CLAUDE); }
  catch (e) { if (salva) avviso('Vale solo finché l\'app è aperta: archivio negato', { durata: 6 }); }
  piedeAssistente();
}
const chiaveSalvata = () => { try { return !!localStorage.getItem(CHIAVE_CLAUDE); } catch (e) { return false; } };

// ---------- pannello ----------
let assistenteAperto = false, pannello = null, storico, richiesta, piede, selezione, senzaSelezione, suFile, rigaNelTesto, senzaChiave;
let posto = 'file';   // dov'è il cursore di chi scrive: 'file' oppure 'richiesta', la casella del pannello. Lo usa la dettatura.

function creaPannello() {
  storico = el('div.storico');   // lo sostituisce quello della scheda in vista
  selezione = el('span.selezione');
  senzaSelezione = el('button.bi', { type: 'button', 'aria-label': 'Togli la selezione', hidden: true, onclick: () => { attiva.tutto = true; mostraSelezione(); } }, icona('chiudi'));
  suFile = el('span.tenue.su-file');
  rigaNelTesto = el('div.riga.nel-testo');
  richiesta = el('textarea.casella', { id: 'richiesta', rows: '3', placeholder: 'Scrivi cosa ti serve', 'aria-label': 'Scrivi cosa ti serve',
    onfocus: () => { posto = 'richiesta'; if (ascolto) ascolto.forzato = ''; disegnaAscolto(); },
    onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); chiediAssistente(); } } });
  piede = el('div.azioni');
  senzaChiave = el('div.riga', {}, el('span.cresce', { testo: 'Con una chiave API risponde direttamente qui.' }),
    el('button.btn', { type: 'button', id: 'metti-chiave', testo: 'Inserisci la chiave', icona: 'chiave', onclick: vaiAllaChiave }));
  pannello = el('aside', { id: 'pannello', 'aria-label': 'Assistente', hidden: true },
    el('div.pannello-testa', {}, icona('assistente'), el('h2', { testo: 'Assistente IA' }), info('assistente'), suFile,
      el('button.bi', { type: 'button', 'aria-label': 'Chiudi l\'assistente', onclick: mostraAssistente }, icona('chiudi'))),
    rigaNelTesto, storico, el('div.pannello-piede', {}, el('div.ambito', {}, selezione, senzaSelezione), richiesta, piede));
  pannello.addEventListener('keydown', e => { if (e.key === 'Escape' && !infoAperta) mostraAssistente(); });
  document.getElementById('area').append(pannello);
}
// Le funzioni di logica/ che l'assistente usa per ogni tipo di file. Il foglio ha le sue, scritte dove servono.
const ASSISTE = {
  testo: { legge: 'documento', mappa: 'mappaTesto', scrive: 'testoPerDocumento', strumento: 'STRUMENTO_TESTO', controlla: 'controllaTesto', superati: 'superati', pronte: 'PRONTE', vai: 'vaiA', tutto: 'Tutto il documento', perso: 'Quel paragrafo non c\'è più' },
  slide: { legge: 'presentazione', mappa: 'mappaSlide', scrive: 'testoPerSlide', strumento: 'STRUMENTO_SLIDE', controlla: 'controllaSlide', superati: 'superatiSlide', pronte: 'PRONTE_SLIDE', vai: 'vaiASlide', tutto: 'Tutta la presentazione', perso: 'Quel punto non c\'è più' },
  pdf: { legge: 'moduloPdf', scrive: 'testoPerPdf', strumento: 'STRUMENTO_PDF', controlla: 'controllaPdf', superati: 'superatiPdf', pronte: 'PRONTE_PDF', vai: 'vaiACampo', tutto: 'Tutto il PDF', perso: 'Quel campo non c\'è più' }
};
// Un altro file comincia con lo storico vuoto: le proposte valgono solo per il file per cui sono nate.
const ESEMPI = {
  foglio: 'Per esempio: "Porta l\'IVA al 10%", "Segna come Pagato tutti gli In attesa", "Cosa calcola questa cella?". Vedi le modifiche prima di applicarle.',
  testo: 'Per esempio: "Porta i termini di consegna a 15 giorni", "Rendi più formale il paragrafo scelto". Vedi le modifiche prima di applicarle.',
  slide: 'Per esempio: "Aggiungi una diapositiva con i prossimi passi", "Accorcia questa diapositiva", "Scrivi le note". Vedi le modifiche prima di applicarle.',
  pdf: 'Per esempio: "Ragione sociale Ditta Esempio, consegna il 15 marzo", "Traduci questo PDF in Word". Vedi tutto prima di applicarlo.'
};
function azzeraAssistente(s) {
  if (s.inCorso) s.inCorso.abort();
  const inizio = el('div.inizio', {}, el('p.tenue', { testo: ESEMPI[s.tipo] }), s.tipo !== 'foglio' && pronte(s.tipo),
    el('div.campo-testa', {}, el('span.tenue', { testo: s.tipo === 'pdf' ? 'Il PDF va a Claude per intero.' : 'Una parte del file va a Claude.' }), info('dati')));
  s.storico = el('div.storico', { role: 'log', 'aria-label': 'Richieste e risposte', tabindex: '0' }, inizio);
  s.risposte = [];
  s.dettati = [];
  s.tutto = false;
  if (richiesta && s === attiva) richiesta.value = '';
}
const aprePannello = () => assistenteAperto && !!attiva && !!attiva.storico;
function disponiPannello() {
  if (!pannello) return;
  pannello.hidden = !aprePannello();
  if (pannello.hidden) return;
  suFile.textContent = attiva.F ? 'su ' + attiva.F.nome : '';
  if (storico === attiva.storico) return;
  storico.replaceWith(attiva.storico);
  storico = attiva.storico;
  storico.querySelector('.inizio').append(senzaChiave);
  rigaNelTesto.replaceChildren();
  rigaNelTesto.hidden = attiva.tipo !== 'testo';
  if (!rigaNelTesto.hidden) rigaNelTesto.append(el('span.etichetta', { testo: 'Mostra nel testo' }), info('nelTesto'), el('span.cresce'), interruttore('nel-testo', 'Mostra nel testo', P.nelTesto, () => mostraNelTesto(!P.nelTesto)));
  piedeAssistente();
}
// mostraAssistente(false): apre il pannello lasciando il cursore dov'è
function mostraAssistente(fuoco = true) {
  if (!pannello) creaPannello();
  assistenteAperto = !assistenteAperto;
  mostraStato();
  if (!assistenteAperto) { posto = 'file'; document.getElementById('apri-assistente').focus(); return; }
  mostraSelezione();
  if (fuoco) richiesta.focus();
}
const paragrafi = n => n ? conta(n, 'paragrafo', 'paragrafi') : '';
const sceltaDetta = scelta => !scelta ? '' : scelta.paragrafi ? paragrafi(scelta.paragrafi.length) : conta(scelta.diapositive.length, 'diapositiva', 'diapositive');
async function mostraSelezione() {
  const s = attiva;
  if (!pannello || pannello.hidden || !s || !s.M) return;
  const L = await logica();
  if (s !== attiva || !s.M || !s.F) return;
  if (s.tipo === 'foglio') {
    const l = L.libro(s.M, s.F.nome);
    selezione.textContent = 'Selezione: ' + l.attivo + ', ' + l.selezione;
    senzaSelezione.hidden = true;
    return;
  }
  const scelta = s.tutto || s.tipo === 'pdf' ? '' : s.tipo === 'slide' ? sceltaDetta(L.sceltaSlide(s.M)) : paragrafi(L.conSelezione(s.M));
  selezione.textContent = scelta ? 'Selezione: ' + scelta : ASSISTE[s.tipo].tutto;
  senzaSelezione.hidden = !scelta;
}
function piedeAssistente() {
  if (!pannello) return;
  senzaChiave.hidden = !!chiaveClaude();
  const microfonoQui = Voce && el('button.bi.microfono', { type: 'button', 'aria-label': 'Detta la richiesta', title: 'Microfono (F8)', 'aria-pressed': String(!!ascolto), onclick: () => { if (!ascolto) { posto = 'richiesta'; } microfono(); } }, icona('voce'));
  const bottone = (testo, segno, fai, tipo = '') => el('button.btn' + tipo, { type: 'button', testo, icona: segno, onclick: fai });
  piede.replaceChildren(...(inCorso ? [el('span.tenue.cresce', { testo: 'Claude sta leggendo...' }), bottone('Interrompi', 'ferma', () => attiva.inCorso.abort())]
    : [microfonoQui, bottone('Cosa parte', 'occhio', vediCosaParte), bottone(chiaveClaude() ? 'Chiedi' : 'Copia per Claude', chiaveClaude() ? 'invia' : 'copia', chiediAssistente, '.acceso')].filter(Boolean)));
}
function voce(s, ...contenuto) {
  const nodo = el('div.voce', {}, contenuto);
  s.storico.append(nodo);
  nodo.scrollIntoView({ block: 'nearest' });
  return nodo;
}

// ---------- domanda ----------
// { testo } è ciò che parte; con un PDF parte anche lui, "pdf". Per documenti e presentazioni anche la vista di quel momento: le proposte parlano dei suoi paragrafi, con i numeri di allora.
const MASSIMO_ALLEGATO = 22e6;   // una richiesta arriva a 32 MB, e un allegato cresce di un terzo
async function daInviare(s, domanda) {
  const L = await logica();
  if (s.tipo === 'foglio') return { testo: L.testoPerClaude(L.mappa(L.libro(s.M, s.F.nome), domanda), domanda) };
  const A = ASSISTE[s.tipo], doc = L[A.legge](s.M, s.F.nome);
  if (s.tipo === 'pdf') {
    const pdf = !s.F.protetto && s.F.ultimo.length <= MASSIMO_ALLEGATO && s.F.ultimo, visti = L.mappaPdf(doc, !!pdf);
    if (!pdf) visti.fuori = (s.F.protetto ? 'Il PDF è protetto da password' : 'Il PDF supera i 22 MB') + ': parte solo il suo testo. ' + visti.fuori;
    return { testo: L[A.scrive](visti.testo, domanda), pdf, doc, visti, domanda };
  }
  if (s.tutto) doc.selezione = null;
  const visti = L[A.mappa](doc, domanda);
  return { testo: L[A.scrive](visti.testo, domanda), doc, visti, domanda };
}
async function copia(testo) {
  try { await navigator.clipboard.writeText(testo); return true; } catch (e) { return false; }
}
async function vediCosaParte() {
  const s = attiva;
  if (!s || !s.M || s.occupato) return;
  const { testo, visti, pdf } = await daInviare(s, richiesta.value.trim() || '(qui la tua richiesta)');
  const f = finestra('Cosa parte', el('h2', { testo: 'Cosa parte' }),
    el('p.tenue', { testo: (pdf ? 'Il PDF intero, com\'era all\'ultimo salvataggio (' + migliaia(Math.ceil(pdf.length / 1024)) + ' KB), e questo testo: istruzioni, campi e richiesta. ' : 'Tutto e solo questo testo: istruzioni, mappa del file e richiesta. ') + conta(testo.length, 'carattere', 'caratteri') + '.' }), visti && visti.fuori && el('p', { testo: visti.fuori }),
    el('pre.cosa-parte', { tabindex: '0', testo }),
    el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Copia', icona: 'copia', onclick: async () => avviso(await copia(testo) ? 'Copiato' : 'Il browser non lascia copiare: seleziona il testo a mano') }),
      el('button.btn.principale', { type: 'button', testo: 'Chiudi', onclick: () => f.close() })));
  f.classList.add('larga');
}
async function chiediAssistente() {
  const domanda = richiesta.value.trim(), chiave = chiaveClaude(), s = attiva;
  if (!domanda) avviso('Scrivi prima cosa ti serve');
  if (!domanda || !s || !s.M || s.occupato || s.inCorso) { richiesta.focus(); return; }
  const foglio = s.F, invio = await daInviare(s, domanda), { testo } = invio, fuori = invio.visti && invio.visti.fuori;
  if (!chiave) {
    if (!await copia(testo)) { vediCosaParte(); return; }
    voce(s, el('p.domanda', { testo: domanda }), fuori && el('p.tenue', { testo: fuori }));
    richiesta.value = '';
    incolla(s, invio);
    return;
  }
  voce(s, el('p.domanda', { testo: domanda }), fuori && el('p.tenue', { testo: fuori }));
  richiesta.value = '';
  const questa = s.inCorso = new AbortController();
  piedeAssistente();
  try {
    const L = await logica(), risposta = await L.chiediClaude({ chiave, testo, pdf: invio.pdf, segnale: questa.signal, strumento: s.tipo === 'foglio' ? undefined : L[ASSISTE[s.tipo].strumento] });
    if (s.F === foglio) await mostraRisposta(risposta, s, invio);
  } catch (e) {
    if (s.F === foglio) {
      voce(s, el('p.errore', { testo: e.name === 'AbortError' ? 'Interrotta.' : 'Non riuscito: ' + e.message + '.' }));
      if (!richiesta.value) richiesta.value = domanda;   // per riprovare senza riscrivere
    }
  } finally { if (s.inCorso === questa) s.inCorso = null; piedeAssistente(); }
}
// Senza chiave: il testo è negli appunti, qui si aspetta la risposta copiata da Claude.
function incolla(s, invio) {
  const casella = el('textarea.casella', { rows: '3', 'aria-label': 'Risposta di Claude', placeholder: 'Incolla qui la risposta' }), errore = el('p.errore', { role: 'alert' });
  const leggi = async () => {
    let risposta;
    try { risposta = (await logica()).leggiRisposta(casella.value); }
    catch (e) { errore.textContent = casella.value.trim() ? 'Non trovo le modifiche nella risposta. Copiala tutta e riprova.' : 'Incolla prima la risposta.'; casella.focus(); return; }
    nodo.remove();
    await mostraRisposta(risposta, s, invio);
  };
  const nodo = voce(s, el('p', {}, 'Testo copiato. Incollalo in una ', el('a', { href: 'https://claude.ai/new', target: '_blank', rel: 'noopener', testo: 'chat di Claude' }), invio.pdf ? ', allega lì il PDF' : '', ', poi riporta qui la sua risposta.'),
    casella, errore, el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Lascia stare', onclick: () => nodo.remove() }),
      el('button.btn.principale', { type: 'button', testo: 'Leggi la risposta', icona: 'spunta', onclick: leggi })));
}

// ---------- anteprima ----------
async function mostraRisposta({ messaggio, operazioni }, s = attiva, invio) {
  const nodo = voce(s, messaggio && el('p', {}, s.tipo !== 'foglio' ? conRimandi(s, messaggio, invio.doc) : messaggio));
  if (operazioni.length) await (s.tipo !== 'foglio' ? anteprimaTesto(nodo, operazioni, s, invio) : anteprima(nodo, operazioni, s));
  nodo.scrollIntoView({ block: 'nearest' });
  nodo.tabIndex = -1;
  fuocoPerso(nodo);
}
// Il pulsante toccato è sparito e il fuoco è rimasto senza posto: da tastiera si riparte da qui.
function fuocoPerso(nodo) { if (document.activeElement === document.body) nodo.focus({ preventScroll: true }); }

// Il controllo guarda il foglio com'è adesso. Prima di scrivere si rifà: se nel frattempo il foglio è cambiato, l'anteprima si aggiorna e si decide di nuovo.
async function anteprima(nodo, operazioni, s) {
  const { controlla, libro, elenco } = await logica();
  const guarda = () => { const l = libro(s.M, s.F.nome); return { l, ...controlla(l, operazioni) }; };
  const quadro = el('div.anteprima');
  nodo.append(quadro);
  const chiudi = testo => { quadro.replaceChildren(el('p.tenue', { testo })); fuocoPerso(richiesta); };
  const mostra = ({ l, buone, scartate }, nota) => {
    const scelte = new Set(buone);
    const quanteCelle = () => elenco([...scelte]).length;
    const applicaBtn = el('button.btn.principale', { type: 'button', onclick: async () => {
      if (s.occupato || !s.M) return;
      const ora = guarda();
      if (JSON.stringify(ora.buone) !== JSON.stringify(buone)) { mostra(ora, 'Il foglio è cambiato dopo la proposta: ricontrolla.'); return; }
      const celle = elenco([...scelte]);
      try { await applicaOperazioni(celle, s); }
      catch (e) { errore.textContent = 'Non applicato: ' + e.message + '.'; return; }
      const m = s.M, punto = m.AscCommon.History.Index;   // questo Annulla riporta indietro solo questo passo: se dopo si è fatto altro, resta quello in barra
      const fogli = [...new Set(celle.map(c => c.foglio))].join(', ');
      const indietro = el('button.btn.annulla-qui', { type: 'button', testo: 'Annulla', icona: 'annulla', onclick: () => {
        if (s.occupato) return;
        if (s.M !== m || m.AscCommon.History.Index !== punto) { chiudi('Applicato. Dopo hai fatto altro: per tornare indietro usa Annulla in alto.'); return; }
        annulla(s);
        chiudi('Annullato.');
      } });
      quadro.replaceChildren(el('p.tenue', { testo: 'Applicato: ' + conta(celle.length, 'cella cambiata', 'celle cambiate') + ' in ' + fogli + '.' }), indietro);
      fuocoPerso(indietro);
    } });
    const aggiorna = () => { const n = quanteCelle(); applicaBtn.disabled = !n; applicaBtn.replaceChildren(icona('spunta'), 'Applica ' + conta(n, 'cella', 'celle')); };
    const errore = el('p.errore', { role: 'alert' });
    quadro.replaceChildren(...[nota && el('p.attento', { testo: nota }),
      buone.length > 0 && el('table', {}, el('thead', {}, el('tr', {}, ['Cella', 'Prima', 'Dopo'].map(testo => el('th', { scope: 'col', testo })))),
        buone.map(b => gruppo(l, b, acceso => { acceso ? scelte.add(b) : scelte.delete(b); aggiorna(); }))),
      scartate.length > 0 && el('div', {}, el('p.attento', { testo: scartate.length === 1 ? 'Una proposta scartata:' : scartate.length + ' proposte scartate:' }), el('ul.scartate', {}, scartate.map(testo => el('li', { testo })))),
      buone.length > 0 && errore,
      buone.length > 0 && el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Rifiuta', icona: 'chiudi', onclick: () => chiudi('Rifiutato: il foglio non è cambiato.') }), applicaBtn)].filter(Boolean));
    aggiorna();
  };
  mostra(guarda());
}
// Una modifica: la sua spunta, i valori prima e dopo, e gli avvisi su una riga propria. Se tocca molte celle, quante sono e le prime dieci.
function gruppo(l, b, alCambio) {
  const mostra = (k, v) => l.fogli.find(f => f.nome === b.foglio).mostra(k, v);
  const spunta = testo => el('label.spunta', {}, el('input', { type: 'checkbox', checked: true, onchange: e => alCambio(e.target.checked) }), el('span', { testo }));
  const spezza = testo => String(testo).split(/(?<=[:,(])/).flatMap((t, i) => (i ? [el('wbr'), t] : [t]));   // le formule vanno a capo fra un riferimento e l'altro
  const valori = e => [el('td', {}, spezza(mostra(e.cella, e.prima))), el('td', {}, spezza(mostra(e.cella, e.dopo)))];
  const dove = b.foglio + ', ' + b.dove;
  const righe = b.tipo === 'cella' ? [el('tr', {}, el('td', {}, spunta(dove)), valori(b.esempi[0]))]
    : [el('tr', {}, el('td', { colspan: '3' }, spunta(dove + ': ' + conta(b.quante, 'cella', 'celle')))),
      ...b.esempi.map(e => el('tr', {}, el('td.esempio', { testo: e.cella }), valori(e))),
      b.quante > b.esempi.length && el('tr', {}, el('td.esempio', { colspan: '3', testo: b.quante === b.esempi.length + 1 ? 'e un\'altra' : 'e altre ' + migliaia(b.quante - b.esempi.length) }))];
  return el('tbody', {}, righe, b.avvisi.map(testo => el('tr', {}, el('td', { colspan: '3' }, el('p.attento', { testo: 'Attenzione: ' + testo })))));
}
