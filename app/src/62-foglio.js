// FOGLIO: il file aperto, il suo stato e il salvataggio.
//
// Due modi di salvare. Un .xlsx lo riscrive il motore. Un .xlsm mai: perderebbe le macro. Si riparte ogni volta dai byte del file aperto
// e la modifica chirurgica ci scrive sopra tutte le operazioni fatte finora; nel motore le stesse operazioni servono solo a vederle.

// F: il foglio aperto, oppure null.
//   nome, base (i byte all'apertura), handle e letto (aggancio al file e data dell'ultima lettura), macro, nuovo
//   passi e annullati: solo per i .xlsm, le operazioni applicate, un gruppo per ogni "Applica"
//   annullabile, ripetibile: per gli altri, lo dice il motore
//   modificato, sporco (lo dice il motore), nonScritto (il motore ha consegnato i byte ma non sono arrivati sul disco), salvato (ora), voce (dei Recenti)
let F = null;
let occupato = '';   // "Apro..." o "Salvo...": finché c'è non parte altro

const estensione = nome => (/\.[^.]+$/.exec(nome) || [''])[0].toLowerCase();

function testoStato() {
  if (occupato) return occupato;
  if (!F) return '';
  if (F.nonScritto) return 'Non salvato';
  if (F.modificato) return 'Da salvare';
  return F.salvato ? 'Salvato alle ' + ora(F.salvato) : F.nuovo ? 'Mai salvato' : 'Invariato';
}
function mostraStato() {
  const qui = percorso()[0] === 'foglio';
  document.getElementById('stato').textContent = qui ? testoStato() : '';
  document.getElementById('foglio').classList.toggle('apre', occupato === 'Apro...');   // finché apre, il motore non si vede
  document.getElementById('comandi').replaceChildren(...(qui && F ? comandi() : []));
}
function comandi() {
  const fermo = !!occupato;
  return [
    el('button.bi' + (F.macro ? '' : '.largo'), { type: 'button', id: 'annulla', 'aria-label': 'Annulla', disabled: fermo || !(F.macro ? F.passi.length : F.annullabile), onclick: annulla }, icona('annulla')),
    el('button.bi.largo', { type: 'button', id: 'ripeti', 'aria-label': 'Ripeti', disabled: fermo || !(F.macro ? F.annullati.length : F.ripetibile), onclick: ripeti }, icona('ripeti')),
    el('button.bi.con-nome', { type: 'button', id: 'apri-assistente', 'aria-label': 'Assistente', 'aria-expanded': String(!!pannello && !pannello.hidden), disabled: fermo, onclick: mostraAssistente }, icona('assistente'), el('span.largo', { testo: 'Assistente' })),
    el('button.btn' + (F.modificato ? '.principale' : ''), { type: 'button', id: 'salva', disabled: fermo, testo: 'Salva', onclick: salvaFoglio })
  ];
}

// ---------- aprire e chiudere ----------

// Che cosa c'è davvero nel file: si guarda l'inizio, non solo il nome.
function motivoRifiuto(nome, b) {
  const tipo = estensione(nome), zip = b[0] === 0x50 && b[1] === 0x4B, vecchio = b[0] === 0xD0 && b[1] === 0xCF;
  if (!FORMATI.includes(tipo)) return 'abaco apre solo file ' + FORMATI.join(', ') + '.';
  if (!b.length) return 'Il file è vuoto.';
  if (/^\.xls[xm]$/.test(tipo) && vecchio) return 'È protetto da password: toglila in Excel e riprova.';
  if (/^\.xls[xm]$/.test(tipo) && !zip) return 'Non è un file Excel, oppure è rovinato.';
  return '';
}

// lasciaFoglio() -> true se il foglio aperto si può chiudere
async function lasciaFoglio() {
  await confermaCella();
  if (!F || !F.modificato) return true;
  const scelta = await domanda('Modifiche da salvare', F.nome + ' ha modifiche non ancora salvate.', [['perdi', 'Non salvare'], ['salva', 'Salva']]);
  return scelta === 'perdi' || scelta === 'salva' && await salvaFoglio();
}

async function apriFoglio({ nome, bytes, handle = null, letto = 0, id, nuovo = false }) {
  if (occupato) return;
  let motivo = motivoRifiuto(nome, bytes);
  if (!motivo && estensione(nome).startsWith('.xls') && bytes[0] === 0x50 && !(await logica()).eExcel(bytes)) motivo = 'Il file è rovinato o incompleto.';
  if (motivo) { await domanda('Non riesco ad aprire ' + nome, motivo, []); return; }
  if (!await lasciaFoglio()) return;
  F = { nome, base: bytes, handle, letto, nuovo, macro: estensione(nome) === '.xlsm', passi: [], annullati: [], modificato: false, sporco: false, nonScritto: false, salvato: null, voce: null };
  occupato = 'Apro...';
  azzeraAssistente();
  togliStriscia();
  if (location.hash === '#foglio') rotta(); else location.hash = '#foglio';
  try { await caricaNelMotore(nome, bytes, F.macro); }
  catch (e) {
    F = null;
    occupato = '';
    recenti = null;
    location.hash = '#';
    await domanda('Non riesco ad aprire ' + nome, 'Il file non è stato toccato. Motivo: ' + e.message + '.', []);
    return;
  }
  if (!nuovo) try { F.voce = await ricordaApertura({ id, nome, base: bytes, handle }); } catch (e) { /* senza copia dell'originale non si scrive sul file di partenza: lo decide salvaFoglio */ }
  occupato = '';
  recenti = null;
  avvisoFisso();
  mostraStato();
  mostraSelezione();
}

// L'avviso che resta finché il file è aperto
function avvisoFisso() {
  if (F.macro) nota('File con macro: si legge, e si modifica solo con l\'assistente. Le macro si eseguono in Excel.', info('macro'));
  else if (/\.(xls|csv)$/.test(estensione(F.nome))) nota('Si salva come .xlsx: il file di partenza resta com\'è.', info('formati'));
  else togliStriscia();
}

addEventListener('beforeunload', e => { if (F && F.modificato) e.preventDefault(); });

// ---------- modificare ----------

// applicaOperazioni([{ foglio, cella, valore }]): un solo passo, che un solo Annulla riporta indietro
async function applicaOperazioni(celle) {
  await confermaCella();
  const { applica, modifica } = await logica();
  if (F.macro) {
    modifica(F.base, [...F.passi.flat(), ...celle]);   // prova a vuoto sull'originale: se non si può scrivere si sa adesso, prima di mostrarlo
    applica(M, celle);
    F.passi.push(celle);
    F.annullati = [];
    F.modificato = true;
  } else applica(M, celle);
  mostraStato();
}
function annulla() {
  if (occupato) return;
  if (!F.macro) { M.Asc.editor.asc_Undo(); return; }
  M.Asc.editor.wb.undo();   // in sola lettura il motore ignora asc_Undo
  F.annullati.push(F.passi.pop());
  F.modificato = true;
  mostraStato();
}
function ripeti() {
  if (occupato) return;
  if (!F.macro) { M.Asc.editor.asc_Redo(); return; }
  M.Asc.editor.wb.redo();
  F.passi.push(F.annullati.pop());
  F.modificato = true;
  mostraStato();
}

// ---------- salvare ----------

// salvaFoglio() -> true se i byte sono arrivati sul disco (o fra gli scaricati). L'esito si dice sempre (R10).
async function salvaFoglio() {
  if (!F || occupato) return false;
  await confermaCella();
  const nome = /\.xls[xm]$/.test(F.nome.toLowerCase()) ? F.nome : F.nome.replace(/\.[^.]+$/, '') + '.xlsx';
  let handle = nome === F.nome ? F.handle : null;
  try {
    // Le domande vengono prima: i permessi del browser valgono solo subito dopo il tocco.
    if (handle && !F.voce) { avviso('Manca la copia dell\'originale: salvo in un altro file', { durata: 6 }); handle = null; }
    if (handle && await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') handle = null;
    if (handle && (await handle.getFile().catch(() => ({ lastModified: F.letto }))).lastModified !== F.letto) {
      const scelta = await domanda('Il file è cambiato', F.nome + ' è stato modificato da un altro programma dopo l\'apertura. Se sovrascrivi, quelle modifiche si perdono.', [['sopra', 'Sovrascrivi'], ['altro', 'Salva un altro file']]);
      if (!scelta) return false;
      if (scelta === 'altro') handle = null;
    }
    if (!handle && window.showSaveFilePicker) {
      try { handle = await showSaveFilePicker({ suggestedName: nome, types: [{ description: 'Excel', accept: { 'application/octet-stream': [estensione(nome)] } }] }); }
      catch (e) { if (e.name === 'AbortError') return false; handle = null; }   // il browser non lo concede: si scarica
    }
    occupato = 'Salvo...';
    mostraStato();
    let bytes;
    if (F.macro) bytes = (await logica()).modifica(F.base, F.passi.flat()).bytes;
    else {
      const r = await chiedi('document:save', { targetExt: 'XLSX' });
      bytes = await leggiByte(r.file);
      F.sporco = r.dirty;                      // modifiche fatte mentre il motore preparava il file; quelle dopo le annuncia lui
      F.modificato = F.nonScritto = true;      // per il motore è già salvato, per noi solo quando arriva sul disco
    }
    // Tolto dai Recenti con il foglio aperto: la copia dell'originale si rimette, prima di sovrascriverlo.
    if (handle && !await copiaDi(F.voce.id)) await scriviRecente(F.voce, { originale: F.base, ultimo: F.base });
    if (handle) F.letto = await scriviSuFile(handle, bytes); else scarica(nome, bytes);
    Object.assign(F, { nome: handle ? handle.name : nome, handle, nuovo: false, salvato: Date.now(), nonScritto: false, modificato: F.sporco });
    try { F.voce = await ricordaSalvataggio(F.voce, F.nome, handle, bytes, 'Salvato'); recenti = null; }
    catch (e) { avviso('Salvato, ma senza spazio per le copie', { azione: { testo: 'Originale', fai: () => scarica(F.nome, F.base) }, durata: 10 }); }
    occupato = '';
    if (percorso()[0] === 'foglio') { document.getElementById('titolo').textContent = F.nome; avvisoFisso(); }
    avviso(handle ? 'Salvato: ' + F.nome : 'Scaricato: ' + nome);
    return true;
  } catch (e) {
    occupato = '';
    F.modificato = true;
    F.nonScritto = true;
    const chiuso = e.name === 'NoModificationAllowedError' || e.name === 'InvalidStateError';
    striscia('Non salvato: ' + (chiuso ? 'il file è in uso da un altro programma, chiudilo e riprova.' : e.message + '.'),
      [{ testo: 'Riprova', fai: () => salvaFoglio() }, { testo: 'Salva un altro file', fai: () => { F.handle = null; salvaFoglio(); } }], info('salvataggio'));
    return false;
  } finally { mostraStato(); }
}

async function scriviSuFile(handle, bytes) {
  const w = await handle.createWritable();
  await w.write(bytes);
  await w.close();
  const f = await handle.getFile();
  if (f.size !== bytes.length) throw new Error('il file scritto non è completo');
  return f.lastModified;
}
