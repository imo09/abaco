// FILE APERTO: foglio, documento, presentazione o PDF, il suo stato e il salvataggio.
//
// Due modi di salvare. Un .xlsx, un .docx, un .pptx o un .pdf lo riscrive il motore. Un .xlsm mai: perderebbe le macro. Si riparte ogni volta dai byte del file aperto
// e la modifica chirurgica ci scrive sopra tutte le operazioni fatte finora; nel motore le stesse operazioni servono solo a vederle.

// F: il file aperto in una scheda, oppure null.
//   nome, base (i byte all'apertura), handle e letto (aggancio al file e data dell'ultima lettura), macro, nuovo
//   ultimo: i byte da cui riaprirlo se la cornice si spegne (22-schede.js); daParte: contengono modifiche non ancora salvate
//   lettura: si guarda soltanto (.docm, o file già aperto in un'altra finestra); libera: lascia il file alle altre finestre (30-archivio.js)
//   lasciate: si è già scelto di salvare con le proposte dell'assistente ancora nel testo
//   passi e annullati: solo per i .xlsm, le operazioni applicate, un gruppo per ogni "Applica"
//   annullabile, ripetibile: per gli altri, lo dice il motore
//   modificato, sporco (lo dice il motore), nonScritto (il motore ha consegnato i byte ma non sono arrivati sul disco), salvato (ora), voce (dei Recenti)
//   confronto: è il risultato di un confronto fra due versioni (64-confronto.js); true se c'è qualche differenza
//   protetto: un PDF con password
//   problema: rimette la striscia di un salvataggio non riuscito, quando la scheda torna in vista

// Il nome con cui si salva: .xls e .csv diventano .xlsx; .doc, .rtf e .txt diventano .docx; .ppt diventa .pptx
function nomeSalvato({ nome }) {
  const salva = PARTI[tipoDi(nome)].salva;
  return [salva, '.xlsm', '.docm'].includes(estensione(nome)) ? nome : nome.replace(/\.[^.]+$/, '') + salva;
}

function testoStato(s = attiva) {
  if (!s) return '';
  const { F, occupato } = s;
  if (occupato) return occupato;
  if (!F) return '';
  if (F.lettura) return 'Sola lettura';
  if (F.nonScritto) return 'Non salvato';
  if (F.modificato) return 'Da salvare';
  return F.salvato ? 'Salvato alle ' + ora(F.salvato) : F.nuovo ? 'Mai salvato' : 'Invariato';
}
function mostraStato() {
  const qui = percorso()[0] === 'foglio';
  document.getElementById('stato').textContent = qui ? testoStato() : '';
  document.getElementById('foglio').classList.toggle('apre', occupato === 'Apro...');   // finché apre, il motore non si vede
  document.getElementById('comandi').replaceChildren(...(qui && F ? comandi() : []));
  vestiPagina();
  mostraSchede();
  disponi();
}
function comandi() {
  const fermo = !!occupato || !M, guarda = F.lettura;
  return [
    !guarda && el('button.bi' + (F.macro ? '' : '.largo'), { type: 'button', id: 'annulla', title: 'Annulla', 'aria-label': 'Annulla', disabled: fermo || !(F.macro ? F.passi.length : F.annullabile), onclick: () => annulla() }, icona('annulla')),
    !guarda && el('button.bi.largo', { type: 'button', id: 'ripeti', title: 'Ripeti', 'aria-label': 'Ripeti', disabled: fermo || !(F.macro ? F.annullati.length : F.ripetibile), onclick: () => ripeti() }, icona('ripeti')),
    siAffianca() && el('button.bi', { type: 'button', id: 'affianca', title: 'Affianca', 'aria-label': 'Affianca', 'aria-pressed': String(affiancate), icona: 'affianca', onclick: () => { affiancate = !affiancate; mostraStato(); } }),
    attiva.tipo === 'pdf' && el('button.bi', { type: 'button', id: 'firma', title: 'Firma', 'aria-label': 'Firma', disabled: fermo, icona: 'firma', onclick: () => scegliFirma(attiva) }),
    Voce && el('button.bi.microfono' + (scriveTesto(attiva) ? '' : '.largo'), { type: 'button', id: 'voce', 'aria-label': 'Microfono', title: 'Microfono (F8)', 'aria-pressed': String(!!ascolto), disabled: fermo, onclick: microfono }, icona('voce')),
    el('button.bi.con-nome.acceso', { type: 'button', id: 'apri-assistente', title: 'Assistente', 'aria-label': 'Assistente', 'aria-expanded': String(assistenteAperto), disabled: fermo, onclick: mostraAssistente }, icona('assistente'), el('span.nome', { testo: 'Assistente' })),
    !guarda && el('button.btn' + (F.modificato ? '.principale' : ''), { type: 'button', id: 'salva', title: 'Salva (Ctrl+S)', 'aria-label': 'Salva', disabled: fermo, icona: 'salva', onclick: () => salvaScheda() }, el('span.nome', { testo: 'Salva' })),
    el('button.bi.largo', { type: 'button', id: 'chiudi-file', title: 'Chiudi ' + PARTI[attiva.tipo].il, 'aria-label': 'Chiudi ' + PARTI[attiva.tipo].il, disabled: fermo, icona: 'chiudiFoglio', onclick: () => chiudiFile(attiva) }),
    el('button.bi', { type: 'button', id: 'altro', title: 'Altro', 'aria-label': 'Altro', 'aria-haspopup': 'dialog', disabled: fermo, onclick: altro }, icona('altro'))
  ].filter(Boolean);
}

// Le azioni che non stanno in barra. Su schermo stretto anche Annulla, Ripeti, Impostazioni e Chiudi.
async function altro() {
  const s = attiva, F = s.F, stretto = innerWidth < 600;
  const scelta = await menu('Altro', [
    stretto && !F.lettura && ['annulla', 'annulla', 'Annulla', !(F.macro ? F.passi.length : F.annullabile)],
    stretto && !F.lettura && ['ripeti', 'ripeti', 'Ripeti', !(F.macro ? F.annullati.length : F.ripetibile)],
    s.tipo === 'pdf' && ['firma', 'firma', 'Inserisci una firma'],
    s.tipo === 'pdf' && ['immagine', 'immagine', 'Inserisci un\'immagine'],
    s.tipo === 'pdf' && ['traduci', 'trasforma', 'Traduci in Word, Excel o PowerPoint'],
    (s.tipo === 'testo' || s.tipo === 'slide') && ['pdf', 'documento', 'Esporta in PDF'],
    s.tipo === 'testo' && ['confronta', 'confronta', 'Confronta con un\'altra versione'],
    !TELEFONO && ['finestra', 'finestra', 'Sposta in un\'altra finestra'],
    stretto && ['impostazioni', 'ingranaggio', 'Impostazioni'],
    stretto && ['chiudi', 'chiudiFoglio', 'Chiudi ' + PARTI[s.tipo].il]]);
  if (!scelta || !s.F || s.occupato) return;
  if (scelta === 'annulla') annulla(s);
  if (scelta === 'ripeti') ripeti(s);
  if (scelta === 'firma') scegliFirma(s);
  if (scelta === 'immagine') scegliImmagine(s);
  if (scelta === 'traduci') traduciPdf();
  if (scelta === 'pdf') esportaPdf(s);
  if (scelta === 'confronta') confrontaVersioni(s);
  if (scelta === 'finestra') spostaFuori(s);
  if (scelta === 'impostazioni') location.hash = '#impostazioni';
  if (scelta === 'chiudi') chiudiFile(s);
}
async function chiudiFile(s) { if (await lasciaScheda(s)) chiudiScheda(s); }
async function esportaPdf(s) {
  if (!await decidiPrimaDiSalvare(s, 'Nel PDF si vedrebbero.')) return;
  s.occupato = 'Esporto...';
  if (s.F.modificato) s.F.daParte = true;   // per il motore anche un PDF è un salvataggio: per noi il file resta da salvare
  mostraStato();
  try { scarica(s.F.nome.replace(/\.[^.]+$/, '') + '.pdf', await leggiByte((await salvaMotore(s, '.pdf')).file), 'application/pdf'); avviso('PDF scaricato'); }
  catch (e) { avviso('PDF non riuscito: ' + e.message, { durata: 6 }); }
  s.occupato = '';
  mostraStato();
}
// Il file passa a una finestra nuova, che lo riapre dai Recenti; qui la sua scheda si chiude.
async function spostaFuori(s) {
  if (!await lasciaScheda(s)) return;
  const { voce, libera } = s.F;
  if (!voce) { avviso('Prima salva ' + PARTI[s.tipo].il, { durata: 6 }); return; }
  if (libera) libera();
  if (window.open('#apri/' + voce.id)) { s.F.libera = null; chiudiScheda(s); return; }
  s.F.libera = await occupa(voce.id);
  avviso('Il browser ha bloccato la finestra nuova: consentila e riprova', { durata: 6 });
}
// Un'altra finestra chiede dov'è un file: chi lo tiene lo porta in primo piano, se il browser lo lascia fare, e lo dice.
const canale = window.BroadcastChannel ? new BroadcastChannel('{{ARCHIVIO}}') : null;
if (canale) canale.onmessage = e => {
  const s = aperte().find(x => x.F.voce && x.F.voce.id === e.data.mostra && !x.F.lettura);
  if (!s) return;
  attivaScheda(s);
  location.hash = '#foglio';
  window.focus();
  avviso('È qui: ' + s.F.nome, { durata: 10 });
};

// ---------- aprire e chiudere ----------

// Che cosa c'è davvero nel file: si guarda l'inizio, non solo il nome.
function motivoRifiuto(nome, b) {
  const tipo = estensione(nome), parte = PARTI[tipoDi(nome)], zip = b[0] === 0x50 && b[1] === 0x4B, vecchio = b[0] === 0xD0 && b[1] === 0xCF;
  if (!parte) return 'abaco apre solo file ' + PARTI.foglio.formati.join(', ') + '; stilo solo ' + PARTI.testo.formati.join(', ') + '; palco solo ' + PARTI.slide.formati.join(', ') + '; modulo solo .pdf.';
  if (!b.length && tipo !== '.txt') return 'Il file è vuoto.';
  if (tipo === '.pdf') return new TextDecoder('latin1').decode(b.subarray(0, 1024)).includes('%PDF-') ? '' : 'Non è un PDF, oppure è rovinato.';
  if (!/^\.(xls[xm]|doc[xm]|pptx)$/.test(tipo)) return '';
  if (vecchio) return 'È protetto da password: toglila in ' + parte.programma + ' e riprova.';
  return zip ? '' : 'Non è un file ' + parte.programma + ', oppure è rovinato.';
}

// lasciaScheda(s) -> true se il file aperto in quella scheda si può chiudere
async function lasciaScheda(s) {
  await confermaCella(s);
  if (!s.F || !s.F.modificato) return true;
  const scelta = await domanda('Modifiche da salvare', s.F.nome + ' ha modifiche non ancora salvate.', [['perdi', 'Non salvare'], ['salva', 'Salva']]);
  return scelta === 'perdi' || scelta === 'salva' && await salvaScheda(s);
}

// apriByte({ nome, bytes }) -> true se il file si è aperto
async function apriByte({ nome, bytes, handle = null, letto = 0, id, nuovo = false }) {
  if (schede.some(s => s.occupato === 'Apro...')) return;
  let motivo = motivoRifiuto(nome, bytes);
  // eExcel guarda solo che lo zip sia intero e abbia l'indice di un file Office: vale anche per .docx e .pptx
  if (!motivo && /^\.(xls|doc[xm]|pptx)/.test(estensione(nome)) && bytes[0] === 0x50 && !(await logica()).eExcel(bytes)) motivo = 'Il file è rovinato o incompleto.';
  if (motivo) { await domanda('Non riesco ad aprire ' + nome, motivo, []); return; }
  const nota = nuovo ? null : await cercaRecente({ id, nome, base: bytes, handle }).catch(() => null);
  const mia = nota && aperte().find(x => x.F.libera && x.F.voce && x.F.voce.id === nota.voce.id);   // riaprire un file che si tiene già lo rilegge
  let libera = mia ? mia.F.libera : null, lettura = estensione(nome) === '.docm';
  if (nota && !mia && !lettura && !(libera = await occupa(nota.voce.id))) {
    const scelta = await domanda('È già aperto in un\'altra finestra', nome + ' è in uso in un\'altra finestra. Modificarlo in due posti farebbe perdere una delle due versioni.', [['lettura', 'Apri in sola lettura'], ['mostra', 'Mostra dov\'è']]);
    if (scelta === 'mostra' && canale) canale.postMessage({ mostra: nota.voce.id });
    if (scelta !== 'lettura') return;
    lettura = true;
  }
  const s = schedaPer(tipoDi(nome));
  if (s.occupato || !await lasciaScheda(s)) { if (libera && !mia) libera(); return; }
  if (s.F && s.F.libera && s.F.libera !== libera) s.F.libera();
  const prima = attiva, F = s.F = { nome, base: bytes, ultimo: bytes, handle, letto, nuovo, lettura, libera, macro: estensione(nome) === '.xlsm', passi: [], annullati: [], modificato: false, sporco: false, nonScritto: false, daParte: false, salvato: null, voce: null, problema: null };
  s.occupato = 'Apro...';
  attiva = s;
  s.vista = Date.now();
  azzeraAssistente(s);
  togliStriscia();
  if (location.hash === '#foglio') rotta(); else location.hash = '#foglio';
  if (prima !== s) cambiaCornice(prima, s);
  try { await caricaNelMotore(s, nome, bytes, F.macro || lettura); }
  catch (e) {
    if (F.libera) F.libera();
    s.F = null;
    s.occupato = '';
    if (attiva === s) attiva = aperte()[0] || null;
    cambiaCornice(s, attiva);
    recenti = null;
    location.hash = '#';
    await domanda('Non riesco ad aprire ' + nome, 'Il file non è stato toccato. Motivo: ' + e.message + '.', []);
    return;
  }
  if (!nuovo) try {
    F.voce = lettura && nota ? nota.voce : await ricordaApertura({ id, nome, base: bytes, handle });
    if (!lettura) F.libera ??= await occupa(F.voce.id);
  } catch (e) { /* senza copia dell'originale non si scrive sul file di partenza: lo decide salvaScheda */ }
  s.occupato = '';
  recenti = null;
  if (s === attiva) avvisoFisso(s);
  mostraStato();
  mostraSelezione();
  return true;
}

// L'avviso che resta finché il file è in vista
function avvisoFisso({ F, tipo }) {
  if (F.problema) F.problema();
  else if (F.lettura) nota(estensione(F.nome) === '.docm' ? 'Documento con macro: si legge soltanto. Per modificarlo usa Word.' : 'Sola lettura: è aperto in un\'altra finestra.', info('lettura'));
  else if (F.confronto !== undefined) nota(F.confronto ? 'Confronto fra due versioni: barrato ciò che c\'era prima, sottolineato il nuovo. Si accetta o si rifiuta da Collaborazione.' : 'Nessuna differenza fra le due versioni.', info('confronto'));
  else if (F.macro) nota('File con macro: si legge, e si modifica solo con l\'assistente. Le macro si eseguono in Excel.', info('macro'));
  else if (nomeSalvato(F) !== F.nome) nota('Si salva come ' + PARTI[tipo].salva + ': il file di partenza resta com\'è.', info({ foglio: 'formati', testo: 'formatiTesto', slide: 'formatiSlide' }[tipo]));
  else togliStriscia();
}

addEventListener('beforeunload', e => { if (aperte().some(s => s.F.modificato)) e.preventDefault(); });

// ---------- modificare ----------

// Tutto ciò che scrive passa dalla coda: un gruppo di modifiche parte solo quando il motore ha chiuso il precedente.
const scriviNelMotore = async (s, celle) => { const { inCoda, applica } = await logica(); return inCoda(s.M, () => new Promise(ok => applica(s.M, celle, ok))); };
// La stessa cosa per documenti e presentazioni: nelGruppo(s, (L, fine) => L.applicaTesto(s.M, passi, true, fine)) -> ciò che restituisce la funzione
const nelGruppo = async (s, fai) => { const L = await logica(); return L.gruppoInCoda(s.M, fine => fai(L, fine)); };
const conMotore = async (s, fai) => (await logica()).inCoda(s.M, () => fai(s.M.Asc.editor));

// applicaOperazioni([{ foglio, cella, valore }]): un solo passo, che un solo Annulla riporta indietro
async function applicaOperazioni(celle, s = attiva) {
  const F = s.F;
  if (F.lettura) throw new Error('il file è in sola lettura');
  await confermaCella(s);
  if (F.macro) {
    (await logica()).modifica(F.base, [...F.passi.flat(), ...celle]);   // prova a vuoto sull'originale: se non si può scrivere si sa adesso, prima di mostrarlo
    await scriviNelMotore(s, celle);
    F.passi.push(celle);
    F.annullati = [];
    F.modificato = true;
  } else await scriviNelMotore(s, celle);
  mostraStato();
}
function annulla(s = attiva) {
  const F = s.F;
  if (s.occupato) return;
  conMotore(s, e => {
    if (s.tipo !== 'foglio') { e.Undo(); allineaProposte(s); return; }
    if (!F.macro) { e.asc_Undo(); return; }
    if (!F.passi.length) return;   // due tocchi ravvicinati
    e.wb.undo();   // in sola lettura il motore ignora asc_Undo
    F.annullati.push(F.passi.pop());
    F.modificato = true;
    mostraStato();
  });
}
function ripeti(s = attiva) {
  const F = s.F;
  if (s.occupato) return;
  conMotore(s, e => {
    if (s.tipo !== 'foglio') { e.Redo(); allineaProposte(s); return; }
    if (!F.macro) { e.asc_Redo(); return; }
    if (!F.annullati.length) return;
    e.wb.redo();
    F.passi.push(F.annullati.pop());
    F.modificato = true;
    mostraStato();
  });
}

// ---------- salvare ----------

// salvaScheda(s) -> true se i byte sono arrivati sul disco (o fra gli scaricati). L'esito si dice sempre (R10).
async function salvaScheda(s = attiva) {
  const F = s && s.F;
  if (!F || F.lettura || s.occupato || !s.M) return false;
  await confermaCella(s);
  if (!await decidiPrimaDiSalvare(s, 'Se le lasci, in Word si vedono come revisioni.')) return false;
  const nome = nomeSalvato(F), programma = PARTI[s.tipo].programma;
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
      try { handle = await showSaveFilePicker({ suggestedName: nome, types: [{ description: programma, accept: { 'application/octet-stream': [estensione(nome)] } }] }); }
      catch (e) { if (e.name === 'AbortError') return false; handle = null; }   // il browser non lo concede: si scarica
    }
    s.occupato = 'Salvo...';
    mostraStato();
    let bytes;
    if (F.macro) bytes = (await logica()).modifica(F.base, F.passi.flat()).bytes;
    else {
      const r = await salvaMotore(s);
      bytes = await leggiByte(r.file);
      F.sporco = r.dirty;                      // modifiche fatte mentre il motore preparava il file; quelle dopo le annuncia lui
      F.modificato = F.nonScritto = true;      // per il motore è già salvato, per noi solo quando arriva sul disco
    }
    // Tolto dai Recenti con il foglio aperto: la copia dell'originale si rimette, prima di sovrascriverlo.
    if (handle && !await copiaDi(F.voce.id)) await scriviRecente(F.voce, { originale: F.base, ultimo: F.base });
    if (handle) F.letto = await scriviSuFile(handle, bytes); else scarica(nome, bytes);
    Object.assign(F, { nome: handle ? handle.name : nome, handle, nuovo: false, salvato: Date.now(), nonScritto: false, daParte: false, modificato: F.sporco, problema: null });
    if (!F.macro) F.ultimo = bytes;
    try { F.voce = await ricordaSalvataggio(F.voce, F.nome, handle, bytes, 'Salvato'); recenti = null; F.libera ??= await occupa(F.voce.id); }
    catch (e) { avviso('Salvato, ma senza spazio per le copie', { azione: { testo: 'Originale', fai: () => scarica(F.nome, F.base) }, durata: 10 }); }
    s.occupato = '';
    if (percorso()[0] === 'foglio' && s === attiva) { document.getElementById('titolo').textContent = F.nome; avvisoFisso(s); }
    avviso(handle ? 'Salvato: ' + F.nome : 'Scaricato: ' + nome);
    return true;
  } catch (e) {
    s.occupato = '';
    F.modificato = true;
    F.nonScritto = true;
    const chiuso = e.name === 'NoModificationAllowedError' || e.name === 'InvalidStateError';
    F.problema = () => striscia('Non salvato: ' + (chiuso ? 'il file è in uso da un altro programma, chiudilo e riprova.' : e.message + '.'),
      [{ testo: 'Riprova', fai: () => salvaScheda(s) }, { testo: 'Salva un altro file', fai: () => { F.handle = null; salvaScheda(s); } }], info('salvataggio'));
    if (s === attiva) F.problema(); else avviso('Non salvato: ' + F.nome, { durata: 6 });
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
