// SCHEDE: un file aperto per scheda. Ogni scheda tiene tutto il proprio stato, così alzare MASSIMO basta ad aprirne di più.

const MASSIMO = { foglio: 1, testo: 1, slide: 1, pdf: 1 };
// uno, il, al, nuovo: come si chiama il file nelle frasi, con il suo articolo. Un PDF non si crea da zero: "nuovo" non c'è
const PARTI = {
  foglio: { app: 'abaco', uno: 'un foglio', il: 'il foglio', al: 'al foglio', nuovo: 'Nuovo', formati: ['.xlsx', '.xlsm', '.xls', '.csv'], salva: '.xlsx', programma: 'Excel', descrizione: 'Foglio di calcolo', apre: 'Fogli di calcolo' },
  testo: { app: 'stilo', uno: 'un documento', il: 'il documento', al: 'al documento', nuovo: 'Nuovo', formati: ['.docx', '.docm', '.doc', '.rtf', '.txt'], salva: '.docx', programma: 'Word', descrizione: 'Documento', apre: 'Documenti di testo' },
  slide: { app: 'palco', uno: 'una presentazione', il: 'la presentazione', al: 'alla presentazione', nuovo: 'Nuova', formati: ['.pptx', '.ppt'], salva: '.pptx', programma: 'PowerPoint', descrizione: 'Presentazione', apre: 'Presentazioni' },
  pdf: { app: 'modulo', uno: 'un PDF', il: 'il PDF', al: 'al PDF', formati: ['.pdf'], salva: '.pdf', programma: 'PDF', descrizione: 'PDF', apre: 'Moduli e PDF' }
};
const estensione = nome => (/\.[^.]+$/.exec(nome) || [''])[0].toLowerCase();
const tipoDi = nome => Object.keys(PARTI).find(t => PARTI[t].formati.includes(estensione(nome)));

// Una scheda:
//   tipo                'foglio', 'testo', 'slide' o 'pdf'
//   cornice, pronta     la cornice del motore e la promessa di quando risponde; resta viva da un file all'altro
//   attese              i messaggi inviati di cui si aspetta la risposta
//   M                   la finestra interna del motore con il file caricato
//   F                   il file aperto (62-foglio.js), oppure null
//   occupato            "Apro..." o "Salvo...": finché c'è, su questa scheda non parte altro
//   storico, risposte   l'assistente (65-assistente.js, 66-proposte.js): ciò che si è chiesto, e le proposte ancora da decidere
//   inCorso, tutto      la domanda in viaggio; true se l'etichetta della selezione è stata tolta
//   dettati             le frasi dettate (67-dettatura.js)
const schede = [];
let attiva = null;       // la scheda in vista; affiancate, quella toccata per ultima
let affiancate = false;
const aperte = () => schede.filter(s => s.F);

// F, M, occupato e inCorso sono scorciatoie per la scheda in vista. Ciò che aspetta qualcosa (un salvataggio, una risposta) tiene invece la propria
// scheda in una variabile: nel frattempo quella in vista può cambiare.
for (const [nome, vuoto] of [['F', null], ['M', null], ['occupato', ''], ['inCorso', null]]) {
  Object.defineProperty(window, nome, { get: () => attiva ? attiva[nome] : vuoto, set: v => { if (attiva) attiva[nome] = v; } });
}

// schedaPer('testo') -> una scheda libera, una nuova se c'è posto, altrimenti quella di quel tipo usata meno di recente
function schedaPer(tipo) {
  const sue = schede.filter(s => s.tipo === tipo), libera = sue.find(s => !s.F);
  if (libera || sue.length >= MASSIMO[tipo]) return libera || sue.reduce((a, b) => (b.vista < a.vista ? b : a));
  const s = { tipo, cornice: null, pronta: null, attese: new Map(), M: null, F: null, occupato: '', vista: 0, storico: null, risposte: [], inCorso: null, tutto: false, dettati: [] };
  schede.push(s);
  return s;
}

function attivaScheda(s) {
  if (!s || s === attiva) return;
  const prima = attiva;
  attiva = s;
  s.vista = Date.now();
  if (percorso()[0] === 'foglio') { disegna(); avvisoFisso(s); }
  cambiaCornice(prima, s);
  mostraSelezione();
}
// chiudiScheda(s): il file esce, la sua cornice si spegne e libera la memoria. Chi chiama ha già chiesto delle modifiche da salvare.
function chiudiScheda(s) {
  const altra = aperte().find(x => x !== s);
  if (s.F.libera) s.F.libera();
  if (s.inCorso) s.inCorso.abort();
  spegniCornice(s);
  s.F = null;
  recenti = null;
  togliStriscia();
  if (attiva !== s) { mostraStato(); return; }
  attiva = null;
  if (altra) attivaScheda(altra); else location.hash = '#';
}
// Chi tocca un file o ci scrive lo mette in primo piano: conta quando sono affiancati.
function toccata(e) { posto = 'file'; attivaScheda(schede.find(s => s.M && s.M === e.view)); }

// ---------- su telefono una sola cornice viva per volta ----------
// Il file che esce di vista si mette da parte in memoria e la sua cornice si toglie; quando torna si riapre da lì.
// Le modifiche restano, l'elenco degli Annulla del motore no. Se non si riesce a metterlo da parte, la cornice resta viva.
const TELEFONO = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
let cambio = Promise.resolve();
function cambiaCornice(prima, dopo) { if (TELEFONO) cambio = cambio.then(() => mettiDaParte(prima)).then(() => riprendi(dopo)); }

async function mettiDaParte(s) {
  if (!s || s === attiva || !s.M || s.occupato) return;
  try {
    if (s.F && !s.F.macro && !s.F.lettura) {
      await confermaCella(s);
      await staccaProposte(s);
      if (s.F.modificato) { s.F.ultimo = await leggiByte((await salvaMotore(s)).file); s.F.daParte = s.F.modificato = true; }
    }
  } catch (e) { return; }
  if (s === attiva) return;
  spegniCornice(s);
  if (s.F) Object.assign(s.F, { annullati: [], annullabile: false, ripetibile: false });
}
async function riprendi(s) {
  if (s !== attiva || !s.F || s.M || s.occupato) return;
  s.occupato = 'Apro...';
  mostraStato();
  try {
    await caricaNelMotore(s, s.F.ultimo === s.F.base ? s.F.nome : nomeSalvato(s.F), s.F.ultimo, s.F.macro || s.F.lettura);
    for (const celle of s.F.passi) await scriviNelMotore(s, celle);
  } catch (e) { striscia('Il file non si riapre: ' + e.message + '. Le modifiche sono ancora in memoria.', [{ testo: 'Riprova', fai: () => { togliStriscia(); riprendi(s); } }], info('salvataggio')); }
  s.occupato = '';
  mostraStato();
}

// ---------- disposizione: una in vista, oppure due affiancate ----------
const LARGO = 1200;   // sotto questa larghezza due file insieme non si leggono
let divisorio = 50;   // percentuale della prima scheda
try { divisorio = Number(localStorage.getItem('{{ARCHIVIO}}-divisorio')) || 50; } catch (e) { /* senza archivio si parte da metà */ }
const siAffianca = () => aperte().length > 1 && innerWidth >= LARGO;

function disponi() {
  const due = affiancate && siAffianca(), ultime = [...aperte()].sort((a, b) => b.vista - a.vista).slice(0, 2);   // con tre file, i due toccati per ultimi
  const viste = due ? aperte().filter(s => ultime.includes(s)) : [attiva];
  for (const s of schede) if (s.cornice) {
    const posto = viste.indexOf(s);
    s.cornice.classList.toggle('dietro', posto < 0);
    s.cornice.classList.toggle('apre', s.occupato === 'Apro...');   // finché apre, il motore non si vede
    s.cornice.classList.toggle('scelta', due && s === attiva);
    s.cornice.style.left = due && posto === 1 ? divisorio + '%' : '0';
    s.cornice.style.width = due && posto >= 0 ? (posto ? 100 - divisorio : divisorio) + '%' : '100%';
  }
  const d = document.getElementById('divisorio');
  d.hidden = !due;
  d.style.left = divisorio + '%';
  d.setAttribute('aria-valuenow', Math.round(divisorio));
  disponiPannello();
}
function spostaDivisorio(percento) {
  divisorio = Math.max(25, Math.min(75, percento));
  try { localStorage.setItem('{{ARCHIVIO}}-divisorio', divisorio); } catch (e) { /* vale finché l'app è aperta */ }
  disponi();
}
function preparaDivisorio() {
  const d = document.getElementById('divisorio'), tavolo = d.parentElement;
  const segui = e => { const r = tavolo.getBoundingClientRect(); spostaDivisorio((e.clientX - r.left) / r.width * 100); };
  const lascia = () => { d.removeEventListener('pointermove', segui); tavolo.classList.remove('trascina'); };
  d.addEventListener('pointerdown', e => { d.setPointerCapture(e.pointerId); tavolo.classList.add('trascina'); d.addEventListener('pointermove', segui); });
  d.addEventListener('pointerup', lascia);
  d.addEventListener('pointercancel', lascia);
  d.addEventListener('keydown', e => { const passi = { ArrowLeft: -2, ArrowRight: 2 }[e.key]; if (passi) { e.preventDefault(); spostaDivisorio(divisorio + passi); } });
}
addEventListener('resize', () => mostraStato());

// La riga delle schede compare solo con più di un file aperto: con uno solo basta la barra.
function mostraSchede() {
  const tante = percorso()[0] === 'foglio' && aperte().length > 1;
  document.getElementById('schede').replaceChildren(...(tante ? aperte().map(s =>
    el('button.linguetta', { type: 'button', 'aria-current': s === attiva ? 'true' : false, onclick: () => attivaScheda(s) },
      marchio(PARTI[s.tipo].app), el('b', { testo: PARTI[s.tipo].app }), el('span', { testo: s.F.nome }), s.F.modificato && el('span.da-salvare', { role: 'img', 'aria-label': 'da salvare' }))) : []));
}
