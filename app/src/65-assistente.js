// ASSISTENTE: la richiesta, le due vie (con chiave, o copia e incolla) e l'anteprima. Nulla si scrive nel foglio senza "Applica".
// Il pannello vive accanto alla cornice del motore e non si ridisegna: storico e testo restano finché il foglio è aperto.

// ---------- chiave: solo su questo dispositivo, e in archivio solo se lo si chiede ----------
const CHIAVE_CLAUDE = '{{NOME}}-chiave';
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
let assistenteAperto = false, pannello = null, storico, richiesta, piede, selezione, senzaChiave, inCorso = null;   // inCorso: l'AbortController della domanda in viaggio

function creaPannello() {
  storico = el('div.storico', { role: 'log', 'aria-label': 'Richieste e risposte', tabindex: '0' });
  selezione = el('span.selezione');
  richiesta = el('textarea.casella', { id: 'richiesta', rows: '3', placeholder: 'Scrivi cosa ti serve', 'aria-label': 'Scrivi cosa ti serve',
    onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); chiediAssistente(); } } });
  piede = el('div.azioni');
  senzaChiave = el('div.riga', {}, el('span.cresce', { testo: 'Con una chiave API risponde direttamente qui.' }),
    el('button.btn', { type: 'button', id: 'metti-chiave', testo: 'Inserisci la chiave', onclick: vaiAllaChiave }));
  pannello = el('aside', { id: 'pannello', 'aria-label': 'Assistente', hidden: true },
    el('div.pannello-testa', {}, el('h2', { testo: 'Assistente IA' }), info('assistente'), el('span.cresce'),
      el('button.bi', { type: 'button', 'aria-label': 'Chiudi l\'assistente', onclick: mostraAssistente }, icona('chiudi'))),
    storico, el('div.pannello-piede', {}, selezione, richiesta, piede));
  pannello.addEventListener('keydown', e => { if (e.key === 'Escape' && !infoAperta) mostraAssistente(); });
  pannello.addEventListener('pointerdown', () => attivaScheda(schedaAssistente()));
  pannello.addEventListener('focusin', () => attivaScheda(schedaAssistente()));
  document.getElementById('foglio').append(pannello);
  azzeraAssistente();
}
// Un foglio nuovo comincia con lo storico vuoto: le proposte valgono solo per il file per cui sono nate.
function azzeraAssistente() {
  if (!pannello) return;
  if (inCorso) inCorso.abort();
  storico.replaceChildren(el('p.tenue', { testo: 'Per esempio: "Porta l\'IVA al 10%", "Segna come Pagato tutti gli In attesa", "Cosa calcola questa cella?". Vedi le modifiche prima di applicarle.' }),
    el('div.campo-testa', {}, el('span.tenue', { testo: 'Una parte del file va a Claude.' }), info('dati')), senzaChiave);
  richiesta.value = '';
  piedeAssistente();
}
// L'assistente per ora lavora solo sui fogli: affiancato a un documento, il pannello resta quello del foglio.
function schedaAssistente() { return attiva && attiva.tipo === 'foglio' ? attiva : aperte().find(s => s.tipo === 'foglio'); }
function disponiPannello(viste) {
  if (!pannello) return;
  pannello.hidden = !assistenteAperto || !viste.some(s => s && s.tipo === 'foglio');
  document.getElementById('foglio').classList.toggle('con-assistente', !pannello.hidden);
}
function mostraAssistente() {
  if (!pannello) creaPannello();
  attivaScheda(schedaAssistente());
  assistenteAperto = !assistenteAperto;
  mostraStato();
  if (!assistenteAperto) { document.getElementById('apri-assistente').focus(); return; }
  mostraSelezione();
  richiesta.focus();
}
async function mostraSelezione() {
  const s = schedaAssistente();
  if (!pannello || pannello.hidden || !s || !s.M) return;
  const l = (await logica()).libro(s.M, s.F.nome);
  selezione.textContent = 'Selezione: ' + l.attivo + ', ' + l.selezione;
}
function piedeAssistente() {
  if (!pannello) return;
  senzaChiave.hidden = !!chiaveClaude();
  const bottone = (testo, fai, principale) => el('button.btn' + (principale ? '.principale' : ''), { type: 'button', testo, onclick: fai });
  piede.replaceChildren(...(inCorso ? [el('span.tenue.cresce', { testo: 'Claude sta leggendo...' }), bottone('Interrompi', () => inCorso.abort())]
    : [bottone('Vedi cosa parte', vediCosaParte), bottone(chiaveClaude() ? 'Chiedi' : 'Copia per Claude', chiediAssistente, true)]));
}
function voce(...contenuto) {
  const nodo = el('div.voce', {}, contenuto);
  storico.append(nodo);
  nodo.scrollIntoView({ block: 'nearest' });
  return nodo;
}

// ---------- domanda ----------
async function testoDaInviare(s, domanda) {
  const { libro, mappa, testoPerClaude } = await logica();
  return testoPerClaude(mappa(libro(s.M, s.F.nome), domanda), domanda);
}
async function copia(testo) {
  try { await navigator.clipboard.writeText(testo); return true; } catch (e) { return false; }
}
async function vediCosaParte() {
  const s = schedaAssistente();
  if (!s || !s.M || s.occupato) return;
  const testo = await testoDaInviare(s, richiesta.value.trim() || '(qui la tua richiesta)');
  const f = finestra('Cosa parte', el('h2', { testo: 'Cosa parte' }),
    el('p.tenue', { testo: 'Tutto e solo questo testo: istruzioni, mappa del file e richiesta. ' + conta(testo.length, 'carattere', 'caratteri') + '.' }),
    el('pre.cosa-parte', { tabindex: '0', testo }),
    el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Copia', onclick: async () => avviso(await copia(testo) ? 'Copiato' : 'Il browser non lascia copiare: seleziona il testo a mano') }),
      el('button.btn.principale', { type: 'button', testo: 'Chiudi', onclick: () => f.close() })));
  f.classList.add('larga');
}
async function chiediAssistente() {
  const domanda = richiesta.value.trim(), chiave = chiaveClaude(), s = schedaAssistente();
  if (!domanda) avviso('Scrivi prima cosa ti serve');
  if (!domanda || !s || !s.M || s.occupato || inCorso) { richiesta.focus(); return; }
  const foglio = s.F, testo = await testoDaInviare(s, domanda);
  if (!chiave) {
    if (!await copia(testo)) { vediCosaParte(); return; }
    voce(el('p.domanda', { testo: domanda }));
    richiesta.value = '';
    incolla();
    return;
  }
  voce(el('p.domanda', { testo: domanda }));
  richiesta.value = '';
  const questa = inCorso = new AbortController();
  piedeAssistente();
  try {
    const risposta = await (await logica()).chiediClaude({ chiave, testo, segnale: questa.signal });
    if (s.F === foglio) await mostraRisposta(risposta, s);
  } catch (e) {
    if (s.F === foglio) {
      voce(el('p.errore', { testo: e.name === 'AbortError' ? 'Interrotta.' : 'Non riuscito: ' + e.message + '.' }));
      if (!richiesta.value) richiesta.value = domanda;   // per riprovare senza riscrivere
    }
  } finally { if (inCorso === questa) inCorso = null; piedeAssistente(); }
}
// Senza chiave: il testo è negli appunti, qui si aspetta la risposta copiata da Claude.
function incolla() {
  const casella = el('textarea.casella', { rows: '3', 'aria-label': 'Risposta di Claude', placeholder: 'Incolla qui la risposta' }), errore = el('p.errore', { role: 'alert' });
  const leggi = async () => {
    let risposta;
    try { risposta = (await logica()).leggiRisposta(casella.value); }
    catch (e) { errore.textContent = casella.value.trim() ? 'Non trovo le modifiche nella risposta. Copiala tutta e riprova.' : 'Incolla prima la risposta.'; casella.focus(); return; }
    nodo.remove();
    await mostraRisposta(risposta);
  };
  const nodo = voce(el('p', {}, 'Testo copiato. Incollalo in una ', el('a', { href: 'https://claude.ai/new', target: '_blank', rel: 'noopener', testo: 'chat di Claude' }), ', poi riporta qui la sua risposta.'),
    casella, errore, el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Lascia stare', onclick: () => nodo.remove() }),
      el('button.btn.principale', { type: 'button', testo: 'Leggi la risposta', onclick: leggi })));
}

// ---------- anteprima ----------
async function mostraRisposta({ messaggio, operazioni }, s = schedaAssistente()) {
  const nodo = voce(messaggio && el('p', { testo: messaggio }));
  if (operazioni.length) await anteprima(nodo, operazioni, s);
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
      const indietro = el('button.btn.annulla-qui', { type: 'button', testo: 'Annulla', onclick: () => {
        if (s.occupato) return;
        if (s.M !== m || m.AscCommon.History.Index !== punto) { chiudi('Applicato. Dopo hai fatto altro: per tornare indietro usa Annulla in alto.'); return; }
        annulla(s);
        chiudi('Annullato.');
      } });
      quadro.replaceChildren(el('p.tenue', { testo: 'Applicato: ' + conta(celle.length, 'cella cambiata', 'celle cambiate') + ' in ' + fogli + '.' }), indietro);
      fuocoPerso(indietro);
    } });
    const aggiorna = () => { const n = quanteCelle(); applicaBtn.disabled = !n; applicaBtn.textContent = 'Applica ' + conta(n, 'cella', 'celle'); };
    const errore = el('p.errore', { role: 'alert' });
    quadro.replaceChildren(...[nota && el('p.attento', { testo: nota }),
      buone.length > 0 && el('table', {}, el('thead', {}, el('tr', {}, ['Cella', 'Prima', 'Dopo'].map(testo => el('th', { scope: 'col', testo })))),
        buone.map(b => gruppo(l, b, acceso => { acceso ? scelte.add(b) : scelte.delete(b); aggiorna(); }))),
      scartate.length > 0 && el('div', {}, el('p.attento', { testo: scartate.length === 1 ? 'Una proposta scartata:' : scartate.length + ' proposte scartate:' }), el('ul.scartate', {}, scartate.map(testo => el('li', { testo })))),
      buone.length > 0 && errore,
      buone.length > 0 && el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Rifiuta', onclick: () => chiudi('Rifiutato: il foglio non è cambiato.') }), applicaBtn)].filter(Boolean));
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
