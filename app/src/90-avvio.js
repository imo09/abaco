// AVVIO: percorsi fra le schermate, disegno, partenza dell'app.

// ---------- percorsi ----------
// L'indirizzo dopo il # dice quale schermata mostrare: niente = Inizio, #foglio, #impostazioni, #guida, #guida/tema.
// Così il tasto Indietro del telefono torna alla schermata precedente senza uscire dall'app (errore E2).
const VISTE = {
  '': { titolo: () => '{{NOME}}', vista: () => vistaInizio() },
  foglio: { titolo: () => F.nome, vista: () => [] },   // fogli, documenti e presentazioni stanno nelle loro cornici, fuori da #vista
  impostazioni: { titolo: () => 'Impostazioni', vista: () => vistaImpostazioni() },
  guida: { titolo: () => 'Guida', vista: chiave => vistaGuida(chiave) }
};
const percorso = () => { const [nome, chiave] = location.hash.slice(1).split('/'); return VISTE[nome] && (nome !== 'foglio' || F) ? [nome, chiave] : ['', undefined]; };

// disegna(): ricostruisce la schermata dai dati. Si chiama dopo ogni modifica.
// Ciò che si stava scrivendo nei campi non si perde: resta anche passando da un'altra schermata, finché il modulo non lo usa.
// Il fuoco torna sul controllo che lo aveva.
const bozze = {};   // testo dei campi, per id
try { Object.assign(bozze, JSON.parse(sessionStorage.getItem('{{ARCHIVIO}}-bozze'))); sessionStorage.removeItem('{{ARCHIVIO}}-bozze'); } catch (e) {}
function raccogliBozze() { for (const casella of document.querySelectorAll('#vista input[id], #vista textarea[id]')) bozze[casella.id] = casella.value; }
// ricarica(): quando la pagina deve ricaricarsi da sola (versione nuova), ciò che si stava scrivendo torna al suo posto
function ricarica() {
  raccogliBozze();
  try { sessionStorage.setItem('{{ARCHIVIO}}-bozze', JSON.stringify(bozze)); } catch (e) {}
  location.reload();
}
function disegna() {
  const [nome, chiave] = percorso(), titolo = VISTE[nome].titolo(), { vista } = VISTE[nome];
  const pagina = document.getElementById('vista'), fuoco = document.activeElement && document.activeElement.id;
  chiudiInfo();
  raccogliBozze();
  document.body.dataset.vista = nome || 'inizio';
  const t = document.getElementById('titolo');
  t.textContent = titolo;
  t.classList.toggle('nome-app', nome !== 'foglio');
  document.title = nome === '' ? titolo : titolo + ' - {{NOME}}';
  document.getElementById('indietro').hidden = nome === '';
  document.getElementById('ingranaggio').hidden = nome === 'impostazioni' || nome === 'guida';   // dove non porterebbe altrove non c'è
  pagina.replaceChildren(...vista(chiave).filter(Boolean));
  for (const casella of pagina.querySelectorAll('input[id], textarea[id]')) if (bozze[casella.id]) casella.value = bozze[casella.id];
  mostraStato();
  if (fuoco && document.getElementById(fuoco)) document.getElementById(fuoco).focus();
}

// cambio di schermata: disegna e porta in cima, oppure sulla voce della Guida richiesta
function rotta() {
  disegna();
  const [nome, chiave] = percorso();
  const voce = nome === 'guida' && chiave && document.getElementById('guida-' + chiave);
  if (voce) voce.scrollIntoView(); else scrollTo(0, 0);
}

// Ogni passo dentro l'app porta il suo numero: "Indietro" in barra torna di un passo solo se quel passo esiste,
// altrimenti porta alla schermata principale. Mai fuori dall'app.
let passo = 0;
function segnaPasso() {
  if (!history.state) history.replaceState({ passo: passo + 1 }, '');
  passo = history.state.passo;
}
function indietro(evento) {
  evento.preventDefault();
  if (passo > 0) { history.back(); return; }
  history.replaceState({ passo: 0 }, '', '#');
  rotta();
}

// ---------- partenza ----------
function parti() {
  applicaPreferenze();
  passo = history.state.passo;
  addEventListener('hashchange', () => { segnaPasso(); rotta(); });
  document.getElementById('indietro').addEventListener('click', indietro);
  // il foglio comincia dove finisce la testata, che cambia altezza con la striscia
  new ResizeObserver(([t]) => document.documentElement.style.setProperty('--alto', t.borderBoxSize[0].blockSize + 'px')).observe(document.querySelector('.testata'));
  preparaDivisorio();
  const daAprire = /^#apri\/(.+)$/.exec(location.hash);   // finestra nata da "Sposta in un'altra finestra"
  if (daAprire) history.replaceState({ passo: 0 }, '', '#');
  rotta();
  if (daAprire) continuaQui(daAprire[1]);
  cercaVoceLocale();
  chiediProtezione();
}

function avvia() {
  document.getElementById('ingranaggio').append(icona('ingranaggio'));
  document.getElementById('indietro').append(icona('indietro'));
  if (!history.state) history.replaceState({ passo: 0 }, '');   // il primo passo dentro l'app
  if (history.state.finestra) history.back();                   // pagina ricaricata con una finestra aperta: il suo passo in più si restituisce
  servizio();
  parti();
}
avvia();
