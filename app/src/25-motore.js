// MOTORE: la cornice con OnlyOffice e i messaggi con lei. Il motore non si modifica: qui si parla con lui da fuori.

let M = null;   // la finestra interna del motore con il foglio caricato

// I moduli di logica/ e la modifica chirurgica si caricano la prima volta che servono.
let moduli = null;
function logica() {
  return moduli ??= Promise.all(['logica/motore', 'logica/mappa', 'logica/operazioni', 'logica/risposta', 'logica/claude', 'motore/chirurgo', 'motore/csv'].map(f => import('./' + f + '.mjs')))
    .then(tutti => Object.assign({}, ...tutti)).catch(e => { moduli = null; throw e; });
}

const attese = new Map();   // messaggi inviati di cui si aspetta la risposta
let cornice = null, cornicePronta = null, segnalePronta, quanti = 0;

// chiedi('document:save', { targetExt: 'XLSX' }) -> il contenuto della risposta, oppure un errore con le parole del motore
function chiedi(type, payload) {
  return new Promise((ok, no) => {
    const id = 'abaco-' + ++quanti;
    const scadenza = setTimeout(() => { attese.delete(id); no(new Error('il motore non risponde')); }, 180000);
    attese.set(id, { ok, no, scadenza });
    cornice.contentWindow.postMessage({ id, type, payload }, location.origin);
  });
}
addEventListener('message', e => {
  if (!cornice || e.source !== cornice.contentWindow || e.origin !== location.origin) return;
  const { id, type, payload } = e.data || {}, attesa = attese.get(id);
  if (attesa) {
    attese.delete(id);
    clearTimeout(attesa.scadenza);
    if (type === 'document:error') attesa.no(new Error(payload.message)); else attesa.ok(payload);
  }
  if (type === 'document:ready') segnalePronta();
  if (type === 'document:dirty-changed' && F && !F.macro) { F.modificato = payload.dirty || F.nonScritto; mostraStato(); }
  if (type === 'document:save-requested') {   // Ctrl+S o il Salva del motore: senza una risposta entro 3 secondi scaricherebbe lui
    cornice.contentWindow.postMessage({ type: 'document:save-status', payload: { status: 'pending' } }, location.origin);
    salvaFoglio();
  }
});

function avviaMotore() {
  if (cornicePronta) return cornicePronta;
  // Preferenze di partenza del motore: barra compatta, pannelli laterali nascosti dove lo schermo è stretto. Da lì in poi valgono le scelte fatte nel motore.
  const partenza = { 'sse-compact-toolbar': '1', ...(innerWidth < 600 && { 'sse-hidden-leftmenu': '1', 'sse-hidden-rightmenu': '1' }) };
  try { for (const [k, v] of Object.entries(partenza)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); } catch (e) { /* senza archivio resta l'aspetto del motore */ }
  cornicePronta = new Promise((ok, no) => {
    segnalePronta = ok;
    setTimeout(() => no(new Error('il motore non parte: controlla la rete')), 60000);
  });
  cornicePronta.catch(() => { cornicePronta = null; cornice.remove(); });
  cornice = el('iframe', { id: 'cornice', title: 'Foglio di calcolo', src: 'cornice.html?embed=1&embedSave=1&locale=it', allow: 'clipboard-read; clipboard-write' });
  document.getElementById('foglio').prepend(cornice);
  return cornicePronta;
}

// caricaNelMotore(nome, bytes, true): apre il file e aspetta che ci sia davvero, perché "opened" arriva anche quando l'apertura fallisce
async function caricaNelMotore(nome, bytes, solaLettura) {
  const [{ trova }] = await Promise.all([logica(), avviaMotore()]);
  if (estensione(nome) === '.csv') { bytes = (await logica()).daCsv(bytes, await foglioVuoto()); nome += '.xlsx'; }
  const vecchio = trova(cornice.contentWindow)?.Asc.editor.wbModel;
  M = null;
  await chiedi('document:open-file', { file: new File([bytes], nome), readonly: solaLettura });
  for (let i = 0; i < 300; i++) {
    const m = trova(cornice.contentWindow);
    if (m && m.Asc.editor.wbModel !== vecchio) { M = m; vestiMotore(); m.Asc.editor.asc_registerCallback('asc_onSelectionNameChanged', mostraSelezione); return; }
    await new Promise(ok => setTimeout(ok, 100));
  }
  throw new Error('il motore non riesce a leggerlo');
}

// Il motore prende tema e colori dell'app. La sua testata sparisce: nome, Salva, Annulla e Ripeti stanno nella nostra barra.
function vestiMotore() {
  const tema = document.documentElement.dataset.tema;
  try { localStorage.setItem('ran-theme', tema === 'scuro' ? 'dark' : 'light'); } catch (e) {}
  if (!M) return;
  const ruolo = nome => getComputedStyle(document.documentElement).getPropertyValue('--' + nome).trim();
  let stile = M.document.getElementById('abaco-stile');
  if (!stile) { stile = M.document.createElement('style'); stile.id = 'abaco-stile'; M.document.head.append(stile); }
  stile.textContent = `#app-title, #toolbar .extra.right${F && F.macro ? ', [data-layout-name="toolbar-file"]' : ''} { display: none !important; }
    :root, body { --toolbar-header-spreadsheet: ${ruolo('carta')} !important; --text-toolbar-header: ${ruolo('testo')} !important; --icon-toolbar-header: ${ruolo('testo')} !important;
      --highlight-header-tab-underline-spreadsheet: ${ruolo('accento-testo')} !important; --highlight-toolbar-tab-underline-spreadsheet: ${ruolo('accento-testo')} !important; }`;
  M.Common.UI.Themes.setTheme(tema === 'scuro' ? 'theme-dark' : 'theme-classic-light');
  M.dispatchEvent(new M.Event('resize'));
  // Un file con macro non si salva mai con il motore: oltre al menu File si chiude la scorciatoia "Salva con nome".
  if (F && F.macro && !M.abacoChiusa) {
    M.abacoChiusa = true;
    M.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyS') { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }
}
