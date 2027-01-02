// MOTORE: le cornici con OnlyOffice, una per scheda, e i messaggi con loro. Il motore non si modifica: qui si parla con lui da fuori.

// I moduli di logica/ e la modifica chirurgica si caricano la prima volta che servono.
let moduli = null;
function logica() {
  return moduli ??= Promise.all(['logica/coda', 'logica/motore', 'logica/mappa', 'logica/operazioni', 'logica/risposta', 'logica/testo-motore', 'logica/testo-mappa', 'logica/testo-operazioni',
    'logica/testo-confronto', 'logica/testo-risposta', 'logica/slide-motore', 'logica/slide-mappa', 'logica/slide-operazioni', 'logica/slide-risposta', 'logica/slide-incolla', 'logica/pdf-motore', 'logica/pdf-operazioni', 'logica/pdf-risposta', 'logica/dettato', 'logica/claude', 'motore/chirurgo', 'motore/csv', 'motore/crea'].map(f => import('./' + f + '.mjs')))
    .then(tutti => Object.assign({}, ...tutti)).catch(e => { moduli = null; throw e; });
}

let quanti = 0;

// chiedi(s, 'document:save', { targetExt: 'XLSX' }) -> il contenuto della risposta, oppure un errore con le parole del motore
function chiedi(s, type, payload) {
  return new Promise((ok, no) => {
    const id = '{{ARCHIVIO}}-' + ++quanti;
    const scadenza = setTimeout(() => { s.attese.delete(id); no(new Error('il motore non risponde')); }, 180000);
    s.attese.set(id, { ok, no, scadenza });
    s.cornice.contentWindow.postMessage({ id, type, payload }, location.origin);
  });
}
// Il file com'è adesso, dal motore. Passa dalla coda: mai mentre un gruppo di modifiche è in corso.
async function salvaMotore(s, formato = PARTI[s.tipo].salva) {
  const { inCoda } = await logica();
  return inCoda(s.M, () => chiedi(s, 'document:save', { targetExt: formato.slice(1).toUpperCase() }));
}
addEventListener('message', e => {
  const s = e.origin === location.origin && schede.find(x => x.cornice && x.cornice.contentWindow === e.source);
  if (!s) return;
  const { id, type, payload } = e.data || {}, attesa = s.attese.get(id), F = s.F;
  if (attesa) {
    s.attese.delete(id);
    clearTimeout(attesa.scadenza);
    if (type === 'document:error') attesa.no(new Error(payload.message)); else attesa.ok(payload);
  }
  if (type === 'document:ready') s.segnala();
  if (type === 'document:dirty-changed' && F && !F.macro && !F.lettura) { F.sporco = payload.dirty; F.modificato = F.sporco || F.nonScritto || F.daParte; mostraStato(); }
  if (type === 'document:save-requested') {   // Ctrl+S o il Salva del motore: senza una risposta entro 3 secondi scaricherebbe lui
    s.cornice.contentWindow.postMessage({ type: 'document:save-status', payload: { status: 'pending' } }, location.origin);
    salvaScheda(s);
  }
});

function avviaMotore(s) {
  if (s.pronta) return s.pronta;
  // Preferenze di partenza del motore: barra compatta, pannelli laterali nascosti; con quello di sinistra sparirebbe l'elenco delle diapositive, che si nasconde solo su telefono. Da lì in poi valgono le scelte fatte nel motore.
  const sigla = { foglio: 'sse', testo: 'de', slide: 'pe', pdf: 'pdfe' }[s.tipo];
  try { for (const k of ['compact-toolbar', 'hidden-rightmenu', ...(s.tipo === 'slide' && !TELEFONO ? [] : ['hidden-leftmenu'])]) if (localStorage.getItem(sigla + '-' + k) === null) localStorage.setItem(sigla + '-' + k, '1'); } catch (e) { /* senza archivio resta l'aspetto del motore */ }
  const pronta = s.pronta = new Promise((ok, no) => {
    s.segnala = ok;
    setTimeout(() => no(new Error('il motore non parte: controlla la rete')), 60000);
  });
  pronta.catch(() => { if (s.pronta === pronta) spegniCornice(s); });
  s.cornice = el('iframe.cornice', { title: PARTI[s.tipo].descrizione, 'data-app': PARTI[s.tipo].app, src: 'cornice.html?embed=1&embedSave=1&locale=it', allow: 'clipboard-read; clipboard-write; fullscreen' });
  document.getElementById('divisorio').before(s.cornice);
  disponi();
  return pronta;
}
function spegniCornice(s) {
  for (const { no, scadenza } of s.attese.values()) { clearTimeout(scadenza); no(new Error('il motore è stato chiuso')); }
  s.attese.clear();
  if (s.cornice) s.cornice.remove();
  s.cornice = s.pronta = s.M = null;
}

function ascoltaMotore(s) {
  const editor = s.M.Asc.editor;
  s.M.addEventListener('pointerdown', toccata, true);   // aggiungerle due volte non le raddoppia
  s.M.addEventListener('keydown', toccata, true);
  s.M.addEventListener('pointerup', spostato);
  s.M.addEventListener('keyup', spostato);
  if (editor.deskAscolta) return;
  editor.deskAscolta = true;
  const m = s.M;
  if (s.tipo !== 'pdf') logica().then(L => (s.tipo === 'foglio' ? L.ricordaCopia : L.incollaValori)(m));   // da abaco a stilo e palco, solo valori
  const foglio = s.tipo === 'foglio', nota = campo => si => { if (s.F) { s.F[campo] = si; mostraStato(); } };
  if (foglio) editor.asc_registerCallback('asc_onSelectionNameChanged', mostraSelezione);
  else editor.asc_registerCallback('asc_onSelectionEnd', mostraSelezione);
  editor.asc_registerCallback(foglio ? 'asc_onCanUndoChanged' : 'asc_onCanUndo', nota('annullabile'));
  editor.asc_registerCallback(foglio ? 'asc_onCanRedoChanged' : 'asc_onCanRedo', nota('ripetibile'));
}

// Il cursore o la selezione si sono mossi dentro un file: le scelte fatte a mano su che cosa vale la richiesta, e la voce, ripartono da lì.
function spostato(e) {
  const s = schede.find(x => x.M && x.M === e.view);
  if (!s) return;
  s.tutto = false;
  if (ascolto) ascolto.forzato = '';
  if (s.tipo !== 'foglio' && /^Key[ZY]$/.test(e.code || '') && (e.ctrlKey || e.metaKey)) conMotore(s, () => allineaProposte(s));
  mostraSelezione();
  disegnaAscolto();
}

// La finestra interna pronta per quel tipo di file, e il modello del file che contiene: cambia a ogni apertura
async function dentro(s) {
  const { trova, trovaTesto, trovaSlide, trovaPdf, modelloTesto } = await logica(), foglio = s.tipo === 'foglio';
  const m = { foglio: trova, testo: trovaTesto, slide: trovaSlide, pdf: trovaPdf }[s.tipo](s.cornice.contentWindow);
  return { m, modello: m && (foglio ? m.Asc.editor.wbModel : modelloTesto(m)) };
}

// caricaNelMotore(s, nome, bytes, true): apre il file e aspetta che ci sia davvero, perché "opened" arriva anche quando l'apertura fallisce
async function caricaNelMotore(s, nome, bytes, solaLettura) {
  await Promise.all([logica(), avviaMotore(s)]);
  if (estensione(nome) === '.csv') { bytes = (await logica()).daCsv(bytes, await fileVuoto('foglio')); nome += '.xlsx'; }
  const { modello: vecchio } = await dentro(s);
  s.M = null;
  await chiedi(s, 'document:open-file', { file: new File([bytes], nome), readonly: solaLettura });
  for (let i = 0; i < 300; i++) {
    const { m, modello } = await dentro(s);
    if (m && modello !== vecchio) { s.M = m; vestiMotore(s); ascoltaMotore(s); firmaMotore(s); if (s.tipo === 'pdf') (await logica()).preparaPdf(m); return; }
    if (s.tipo === 'pdf') await chiediPassword(s);
    await new Promise(ok => setTimeout(ok, 100));
  }
  throw new Error('il motore non riesce a leggerlo');
}

// Un PDF protetto aspetta la sua password. Chi lo salva lo ritrova protetto come prima.
async function chiediPassword(s) {
  const L = await logica(), m = L.trovaPdf(s.cornice.contentWindow, true);
  if (!m) return;
  for (let testo = 'Serve la password per aprirlo.'; ; testo = 'La password non è quella giusta. Riprova.') {
    const password = await new Promise(ok => {
      let data = null;
      const casella = el('input.casella', { type: 'password', id: 'password-pdf', 'aria-label': 'Password', autocomplete: 'off' });
      const f = finestra('PDF protetto', el('form', { onsubmit: e => { e.preventDefault(); data = casella.value; f.close(); } }, el('h2', { testo: 'PDF protetto' }), el('p', { testo }), casella,
        el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Annulla', onclick: () => f.close() }), el('button.btn.principale', { type: 'submit', testo: 'Apri' }))));
      chiusa(f, () => ok(data));
    });
    if (password === null) throw new Error('serve la password');
    if (L.apriProtetto(m, password)) { s.F.protetto = true; return; }
  }
}

// Il nome di chi scrive, accanto alle sue revisioni e ai suoi commenti: senza, il motore scriverebbe "Guest".
async function firmaMotore(s) { const { firmaTesto } = await logica(); if (s.M && s.tipo !== 'foglio') firmaTesto(s.M, P.firma || 'Autore'); }

// Il motore prende il tema e, da data-app sulla cornice, i colori della sua app. La sua testata sparisce: nome, Salva, Annulla e Ripeti stanno nella nostra barra.
function vestiMotori() {
  try { localStorage.setItem('ran-theme', document.documentElement.dataset.tema === 'scuro' ? 'dark' : 'light'); } catch (e) {}
  for (const s of schede) if (s.M) vestiMotore(s);
}
function vestiMotore({ M, F, tipo, cornice }) {
  const ruolo = nome => getComputedStyle(cornice).getPropertyValue('--' + nome).trim(), parte = { foglio: 'spreadsheet', testo: 'document', slide: 'presentation', pdf: 'pdf' }[tipo];
  let stile = M.document.getElementById('desk-stile');
  if (!stile) { stile = M.document.createElement('style'); stile.id = 'desk-stile'; M.document.head.append(stile); }
  stile.textContent = `#app-title, #toolbar .extra.right${F && F.macro ? ', [data-layout-name="toolbar-file"]' : ''} { display: none !important; }
    /* modificare il testo di un PDF lo salva rovinato */
    #slot-btn-tb-edit-mode { display: none !important; }
    :root, body { --toolbar-header-${parte}: ${ruolo('carta')} !important; --text-toolbar-header: ${ruolo('testo')} !important; --icon-toolbar-header: ${ruolo('testo')} !important;
      --highlight-header-tab-underline-${parte}: ${ruolo('accento-testo')} !important; --highlight-toolbar-tab-underline-${parte}: ${ruolo('accento-testo')} !important; }`;
  M.Common.UI.Themes.setTheme(document.documentElement.dataset.tema === 'scuro' ? 'theme-dark' : 'theme-classic-light');
  M.dispatchEvent(new M.Event('resize'));
  M.addEventListener('keydown', tastoSalva, true);   // aggiungerla due volte non la raddoppia
  M.addEventListener('keydown', tastoVoce, true);
}
// Ctrl+S, nel motore e nel resto della pagina. Al motore non arriva: mentre si scrive in una cella non lo ascolta,
// e un file con macro non si salva mai con lui, neppure con "Salva con nome" (Ctrl+Maiusc+S).
function tastoSalva(e) {
  const s = schede.find(x => x.M && x.M === e.view) || attiva;
  if (!(e.ctrlKey || e.metaKey) || e.code !== 'KeyS' || !s || !s.F || percorso()[0] !== 'foglio' || e.shiftKey && !s.F.macro) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.shiftKey && !document.querySelector('dialog[open]')) salvaScheda(s);
}
addEventListener('keydown', tastoSalva, true);

// Una cella ancora in scrittura si conferma, come premendo Invio: altrimenti il suo contenuto resterebbe fuori dal salvataggio.
async function confermaCella(s) {
  if (!s.M || !s.F || s.F.macro || s.F.lettura || s.tipo !== 'foglio') return;
  s.M.Asc.editor.asc_closeCellEditor();
  await new Promise(ok => setTimeout(ok, 50));   // "modificato" arriva come messaggio
}
