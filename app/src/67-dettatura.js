// DETTATURA: il riconoscimento della voce è quello del browser, e gira in questa pagina, non nella cornice del motore.
// Che cosa diventa la voce lo decide il cursore: in un testo del documento o di una diapositiva è testo; con una selezione, nella casella del pannello o in un foglio è un'istruzione.
// La striscia in basso mostra sempre quale dei due vale, e lo si può cambiare con un tocco.

const Voce = window.SpeechRecognition || window.webkitSpeechRecognition;   // dove manca, il microfono non compare
const SILENZIO = 60000, PAUSA = 2000;   // dopo un minuto senza voce si spegne; due secondi dopo un'istruzione la si manda
// Con il microfono acceso: { L, voce, parole, forzato, guasto, invio, silenzio, finendo, domande }
let ascolto = null;

function modoVoce() {
  const s = attiva;
  if (!scriveVoce(s)) return 'istruzione';
  return ascolto && ascolto.forzato || (posto === 'richiesta' || !s.tutto && ascolto.L[s.tipo === 'slide' ? 'sceltaSlide' : 'conSelezione'](s.M) ? 'istruzione' : 'testo');
}
// Se la voce può diventare testo: serve un cursore. Nei documenti c'è sempre, in una presentazione solo dopo aver toccato un testo, in un foglio mai.
const scriveTesto = s => s.tipo === 'testo' || s.tipo === 'slide';   // in un foglio e in un PDF la voce è sempre un'istruzione
const scriveVoce = s => !!s && !!s.F && !!s.M && !s.F.lettura && (s.tipo === 'testo' || s.tipo === 'slide' && ascolto.L.cursoreSlide(s.M));

// ---------- accendere e spegnere ----------
async function microfono() {
  if (ascolto) { fermaVoce(); return; }
  const s = attiva;
  if (!Voce || !s || !s.M || s.occupato || percorso()[0] !== 'foglio') return;
  let capito = false;
  try { capito = localStorage.getItem('{{ARCHIVIO}}-voce') === '1'; } catch (e) { /* senza archivio lo si dice ogni volta */ }
  if (!capito && !P.voceLocale) {
    if (await domanda('La tua voce', 'Per trascriverla, il browser può mandare l\'audio al suo fornitore, per esempio Google o Apple. {{NOME}} riceve solo il testo e non conserva l\'audio.', [['ok', 'Accendi il microfono']]) !== 'ok') return;
    try { localStorage.setItem('{{ARCHIVIO}}-voce', '1'); } catch (e) { /* idem */ }
  }
  const a = { L: await logica(), voce: null, parole: '', forzato: '', guasto: '', invio: 0, silenzio: 0, finendo: false, domande: 0 };
  if (ascolto) return;
  ascolto = a;
  sentita(a);
  avviaVoce(a);
  mostraVoce();
}
const GUASTI = { 'not-allowed': 'Microfono negato: si concede dalle impostazioni del browser', 'service-not-allowed': 'Microfono negato: si concede dalle impostazioni del browser', 'audio-capture': 'Nessun microfono trovato',
  network: 'La trascrizione non risponde: controlla la rete', 'language-not-supported': 'Il browser non trascrive l\'italiano' };
function avviaVoce(a) {
  const v = a.voce = new Voce();
  v.lang = 'it-IT';
  v.interimResults = true;
  v.continuous = !TELEFONO;   // su telefono l'ascolto continuo ripete le frasi: si riaccende a ogni pausa
  if (P.voceLocale) v.processLocally = true;
  v.onresult = e => {
    sentita(a);
    clearTimeout(a.invio);
    let provvisorie = '';
    for (const r of [...e.results].slice(e.resultIndex)) { if (r.isFinal) fraseDetta(a, r[0].transcript.trim()); else provvisorie += r[0].transcript; }
    a.parole = provvisorie.trim();
    disegnaAscolto();
  };
  v.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') a.guasto = GUASTI[e.error] || 'La dettatura si è interrotta'; };
  // Il browser si ferma da solo dopo una pausa: finché il microfono è acceso si riparte.
  v.onend = () => { if (ascolto !== a) return; if (a.finendo || a.guasto) spegniVoce(a); else setTimeout(() => { if (ascolto === a && !a.finendo) avviaVoce(a); }, 200); };
  try { v.start(); } catch (e) { a.guasto = 'Il microfono non parte'; spegniVoce(a); }
}
function sentita(a) { clearTimeout(a.silenzio); a.silenzio = setTimeout(() => fermaVoce(), SILENZIO); }
// Si aspetta l'ultima frase, che arriva un attimo dopo; se il browser non risponde si chiude lo stesso.
function fermaVoce() {
  const a = ascolto;
  if (!a || a.finendo) return;
  a.finendo = true;
  try { a.voce.stop(); } catch (e) { /* già ferma */ }
  setTimeout(() => spegniVoce(a), 1500);
}
function spegniVoce(a) {
  if (ascolto !== a) return;
  ascolto = null;
  clearTimeout(a.silenzio);
  a.voce.onend = a.voce.onresult = null;
  try { a.voce.abort(); } catch (e) { /* già ferma */ }
  if (a.guasto) avviso(a.guasto, { durata: 6 });
  mostraVoce();
}
function tastoVoce(e) {
  if (e.key === 'F8' && Voce && !e.repeat && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); microfono(); }
  if (e.key === 'Escape' && ascolto) { e.preventDefault(); e.stopImmediatePropagation(); fermaVoce(); }
}
addEventListener('keydown', tastoVoce, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) fermaVoce(); });
addEventListener('hashchange', () => { if (percorso()[0] !== 'foglio') fermaVoce(); });

// ---------- una frase conclusa ----------
function fraseDetta(a, frase) {
  const s = attiva;
  if (!frase || !s || !s.M) return;
  const comando = a.L.dettato(frase)[0];
  if (comando && comando.tipo === 'ferma') { fermaVoce(); return; }
  if (modoVoce() === 'istruzione') dettaIstruzione(a, frase);
  else if (comando && comando.tipo === 'cancella') cancellaFrase(s);
  else scriviFrase(s, frase).catch(e => avviso('La frase non è entrata: ' + e.message, { durata: 6 }));
}
function dettaIstruzione(a, frase) {
  if (!assistenteAperto) mostraAssistente(false);
  const gia = richiesta.value.trim();
  richiesta.value = gia ? gia + ' ' + frase : frase[0].toUpperCase() + frase.slice(1);
  if (chiaveClaude()) a.invio = setTimeout(() => chiediAssistente(), PAUSA);
}

// Una frase nel documento: { m, pezzi, detto, tolta }. "pezzi" è dov'è adesso, "detto" com'era prima della correzione.
async function scriviFrase(s, frase) {
  const pezzi = await nelGruppo(s, (L, fine) => L[s.tipo === 'slide' ? 'scriviDettatoSlide' : 'scriviDettato'](s.M, prima => L.dettato(frase, prima), fine));
  const d = { m: s.M, pezzi, detto: pezzi.map(x => x.testo), tolta: false };
  s.dettati.push(d);
  // Le correzioni vanno una dopo l'altra, nell'ordine delle frasi: ognuna vede già corretto ciò che la precede.
  if (pezzi.length && P.dettatura !== 'fedele' && chiaveClaude()) s.correzioni = (s.correzioni || Promise.resolve()).then(() => correggi(s, d)).catch(e => avviso('Correzione non riuscita: ' + e.message, { durata: 6 }));
}
const viva = (s, d) => s.M === d.m && s.dettati.includes(d) && !d.tolta;
async function cancellaFrase(s) {
  const d = s.dettati.findLast(x => viva(s, x) && x.pezzi.length);
  if (!d || !await cambiaFrase(s, d, d.pezzi.map(() => ''))) { avviso('L\'ultima frase è cambiata: non la tocco'); return; }
  d.tolta = true;
}
// cambiaFrase(s, d, nuovi, chi) -> false se la frase è stata toccata a mano
async function cambiaFrase(s, d, nuovi, chi = '') {
  const r = await nelGruppo(s, (L, fine) => L[s.tipo === 'slide' ? 'correggiDettatiSlide' : 'correggiDettati'](s.M, d.pezzi, nuovi, L.confronta, chi, fine));
  if (r) d.pezzi = r;
  return !!r;
}

// Il secondo passaggio, con l'assistente: punteggiatura, parole capite male, ripensamenti. Numeri e nomi non cambiano mai senza chiedere.
let quantiDettati = 0;
async function correggi(s, d) {
  if (!viva(s, d)) return;
  const L = await logica(), frase = d.detto.map(t => t.trim()).join('\n');
  const nuova = await L.correggiFrase({ chiave: chiaveClaude(), frase, contesto: L[s.tipo === 'slide' ? 'primaDiSlide' : 'primaDi'](s.M, d.pezzi[0]), livello: P.dettatura });
  if (!nuova || nuova === frase || !viva(s, d)) return;
  const nuovi = nuova.split('\n').map((t, i) => /^\s*/.exec(d.detto[i])[0] + t.trim() + /\s*$/.exec(d.detto[i])[0]);
  const { tolti, messi } = L.numeriCambiati(frase, nuova, ''), strani = [...new Set([...tolti, ...messi, ...L.nomiCambiati(frase, nuova)])];
  const nodo = el('div.voce'), chi = nelTesto(s) ? 'dettato-' + ++quantiDettati : '';
  const mostra = (testo, ...azioni) => { nodo.replaceChildren(...[el('p.tenue', { testo }), d.detto.map((t, i) => fraseCambiata(t.trim(), L.confronta(t.trim(), nuovi[i].trim()))), el('div.azioni', {}, azioni)].flat()); if (s === attiva) nodo.scrollIntoView({ block: 'nearest' }); };
  const bottone = (testo, segno, fai) => el('button.btn', { type: 'button', testo, icona: segno, onclick: fai });
  const entra = async () => {
    if (!viva(s, d) || !await cambiaFrase(s, d, nuovi, chi)) { mostra('Dettato: la frase è cambiata nel frattempo, la correzione non si applica.'); return; }
    if (!chi) { mostra('Dettato, corretto:', bottone('Com\'era detto', 'annulla', async () => mostra(viva(s, d) && await cambiaFrase(s, d, d.detto) ? 'Dettato: riportato com\'era.' : 'Dettato: la frase è cambiata, non posso riportarla.'))); return; }
    const decidiFrase = async si => { await decidiNelTesto(s, si, [chi]); if (!si) d.pezzi = d.pezzi.map((x, i) => ({ ...x, testo: d.detto[i] })); mostra(si ? 'Dettato: correzione accettata.' : 'Dettato: riportato com\'era.'); };
    mostra('Dettato, corretto nel testo:', bottone('Com\'era detto', 'annulla', () => decidiFrase(false)), bottone('Accetta', 'spunta', () => decidiFrase(true)));
  };
  s.storico.append(nodo);
  if (!strani.length) { await entra(); return; }
  const fatto = fai => () => { if (ascolto) { ascolto.domande = Math.max(0, ascolto.domande - 1); disegnaAscolto(); } return fai(); };
  mostra('Dettato: la correzione cambierebbe numeri o nomi (' + strani.join(', ') + '). La applico?', bottone('Lascia com\'è', 'chiudi', fatto(() => mostra('Dettato: lasciato com\'era.'))), bottone('Applica', 'spunta', fatto(entra)));
  if (ascolto) { ascolto.domande++; disegnaAscolto(); }
}

// ---------- striscia di ascolto ----------
function mostraVoce() { mostraStato(); piedeAssistente(); disegnaAscolto(); }
function disegnaAscolto() {
  const riga = document.getElementById('ascolto'), a = ascolto;
  riga.hidden = !a;
  if (!a || !attiva || !attiva.F) return;
  const modo = modoVoce(), libero = scriveVoce(attiva), fuoco = riga.contains(document.activeElement) && document.activeElement.id;
  riga.replaceChildren(...[el('span.onda', { 'aria-hidden': 'true' }, icona('voce')),
    segmenti('modo', 'Che cosa diventa la voce', [['testo', 'Testo'], ['istruzione', 'Istruzione']].filter(([v]) => libero || v === 'istruzione'), modo, v => { a.forzato = v; disegnaAscolto(); }),
    el('p.parole' + (a.parole ? '' : '.tenue'), { testo: a.parole || (a.finendo ? 'Chiudo...' : modo === 'testo' ? 'Parla: il testo entra dov\'è il cursore.' : attiva.tipo === 'slide' && !libero ? 'Parla: dimmi che cosa fare. Per scrivere tocca un testo.' : 'Parla: dimmi che cosa fare.') }),
    a.domande > 0 && !assistenteAperto && el('button.btn', { type: 'button', testo: a.domande + ' da decidere', onclick: () => mostraAssistente(false) }),
    el('button.btn', { type: 'button', id: 'ferma-voce', testo: 'Ferma', icona: 'ferma', onclick: fermaVoce })].filter(Boolean));
  if (fuoco && document.getElementById(fuoco)) document.getElementById(fuoco).focus();
}

// ---------- solo sul dispositivo ----------
// Alcuni browser sanno trascrivere senza mandare l'audio fuori, con un pacchetto lingua da scaricare. L'opzione compare solo dove c'è l'italiano.
const LINGUA = { langs: ['it-IT'], processLocally: true };
let voceSulPosto = null;   // 'available', 'downloadable', 'downloading', 'unavailable'; null finché non si è chiesto
async function cercaVoceLocale() {
  voceSulPosto = 'unavailable';
  try { if (Voce && Voce.available) voceSulPosto = await Voce.available(LINGUA); } catch (e) { /* il browser non la prevede */ }
  if (voceSulPosto !== 'unavailable' && percorso()[0] === 'impostazioni') disegna();
}
async function usaVoceLocale(si) {
  if (si && voceSulPosto !== 'available') {
    avviso('Scarico il pacchetto italiano...', { durata: 6 });
    if (!await Voce.install(LINGUA).catch(() => false)) { avviso('Il pacchetto italiano non si scarica', { durata: 6 }); return; }
    voceSulPosto = 'available';
  }
  imposta('voceLocale', si);
}
