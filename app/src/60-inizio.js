// INIZIO: aprire un file, creare un foglio, riprendere un recente.

sezioniAperte.add('recenti');
const PRIMI_RECENTI = 5;
let tuttiRecenti = false;
let recenti = null;   // l'elenco letto dall'archivio; null finché non è arrivato

function vistaInizio() {
  if (!recenti) aggiornaRecenti();
  return [
    ...aperte().map(s => el('section.scheda.blocco.riga-aperto', {},
      el('p', {}, el('b', { testo: s.F.nome }), el('span.tenue', { testo: testoStato(s) })),
      el('a.btn' + (s === attiva ? '.principale' : ''), { href: '#foglio', id: 'torna-' + s.tipo, testo: 'Torna al ' + PARTI[s.tipo].uno, onclick: () => attivaScheda(s) }))),
    el('section.scheda.blocco.apri', {},
      el('div.riga', {}, el('button.btn' + (F ? '' : '.principale'), { type: 'button', id: 'apri', testo: 'Apri un file', onclick: scegliFile }),
        el('button.btn', { type: 'button', id: 'nuovo', testo: 'Foglio nuovo', onclick: () => fileNuovo('foglio') }),
        el('button.btn', { type: 'button', id: 'nuovo-documento', testo: 'Documento nuovo', onclick: () => fileNuovo('testo') }), info('apertura'))),
    recenti && sezione('recenti', 'Recenti', recenti.length ? conta(recenti.length, 'file', 'file') : 'nessuno',
      recenti.length > 0 && el('ul.elenco', {}, recenti.slice(0, tuttiRecenti ? recenti.length : PRIMI_RECENTI).map(v => el('li', {},
        el('button.recente', { type: 'button', onclick: () => apriRecente(v) }, marchio(tipoDi(v.nome)), el('span.recente-testo', {}, el('b', { testo: v.nome }), el('span.tenue', { testo: v.intervento + ' ' + momento(v.quando) }))),
        v.cambiato && el('button.btn.piatto', { type: 'button', 'aria-label': 'Scarica l\'originale di ' + v.nome, testo: 'Originale', onclick: () => scaricaOriginale(v) }),
        el('button.bi', { type: 'button', 'aria-label': 'Togli ' + v.nome + ' dai Recenti', onclick: () => togliRecente(v) }, icona('cestino'))))),
      el('div.riga', {}, !recenti.length && el('span.tenue', { testo: 'Qui compaiono i file che apri.' }),
        !tuttiRecenti && recenti.length > PRIMI_RECENTI && el('button.btn.piatto', { type: 'button', testo: 'Altri ' + (recenti.length - PRIMI_RECENTI), onclick: () => { tuttiRecenti = true; disegna(); } }),
        el('span.cresce'), info('recenti')))
  ];
}

async function aggiornaRecenti() {
  try { recenti = await elencoRecenti(); }
  catch (e) { recenti = []; striscia('Archivio negato: niente Recenti e niente copia dell\'originale.', [], info('recenti')); }
  if (percorso()[0] === '') disegna();
}

// ---------- aprire ----------

// scegliFile(): dove il browser lo permette si tiene l'aggancio al file, così Salva scrive su quello; altrove si legge soltanto
async function scegliFile() {
  if (window.showOpenFilePicker) {
    let handle;
    try { [handle] = await showOpenFilePicker({ types: [{ description: 'Fogli e documenti', accept: { 'application/octet-stream': FORMATI } }] }); }
    catch (e) { if (e.name !== 'AbortError') avviso('Il browser non apre il file: ' + e.message, { durata: 6 }); return; }
    apriHandle(handle).catch(illeggibile);
    return;
  }
  const scelta = el('input', { type: 'file', id: 'scelta-file', hidden: true, accept: FORMATI.join(','), onchange: () => { scelta.remove(); if (scelta.files[0]) apriFile(scelta.files[0]); } });
  document.body.append(scelta);
  scelta.click();
}
const leggiByte = async file => new Uint8Array(await file.arrayBuffer());
// Se il file non si legge (spostato, su un disco scollegato) lo si dice.
const illeggibile = e => avviso('Il file non si legge: ' + e.message, { durata: 6 });
async function apriFile(file) {
  let bytes;
  try { bytes = await leggiByte(file); } catch (e) { illeggibile(e); return; }
  apriByte({ nome: file.name, bytes });
}
async function apriHandle(handle, id) {
  const file = await handle.getFile();
  return apriByte({ nome: file.name, bytes: await leggiByte(file), handle, letto: file.lastModified, id });
}

const VUOTI = { foglio: ['nuovo.xlsx', 'Foglio nuovo.xlsx'], testo: ['nuovo.docx', 'Documento nuovo.docx'] };
async function fileVuoto(tipo) {
  const r = await fetch(VUOTI[tipo][0]);
  if (!r.ok) throw new Error('manca il file vuoto');
  return new Uint8Array(await r.arrayBuffer());
}
async function fileNuovo(tipo) {
  try { apriByte({ nome: VUOTI[tipo][1], bytes: await fileVuoto(tipo), nuovo: true }); }
  catch (e) { avviso('Non riesco a creare il ' + PARTI[tipo].uno + ': controlla la rete', { durata: 6 }); }
}

// trascinamento: vale su tutta la schermata Inizio
addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = percorso()[0] === '' ? 'copy' : 'none'; });
addEventListener('drop', async e => {
  e.preventDefault();
  if (percorso()[0] !== '') return;
  const file = e.dataTransfer.files[0], voce = [...e.dataTransfer.items].find(i => i.kind === 'file');
  if (!file) return;
  if (e.dataTransfer.files.length > 1) avviso('Apro il primo: un file alla volta', { durata: 6 });
  const handle = voce && voce.getAsFileSystemHandle ? await voce.getAsFileSystemHandle().catch(() => null) : null;
  if (handle && handle.kind === 'file') apriHandle(handle).catch(illeggibile); else apriFile(file);
});

// ---------- recenti ----------

async function apriRecente(v) {
  const gia = aperte().find(s => s.F.voce && s.F.voce.id === v.id);
  if (gia) { attivaScheda(gia); location.hash = '#foglio'; return; }   // è già aperto
  if (v.handle) {
    try {
      if (await v.handle.requestPermission({ mode: 'read' }) !== 'granted') throw new Error();
      await apriHandle(v.handle, v.id);
      return;
    } catch (e) {
      if (await domanda('Il file non si raggiunge', 'Forse è stato spostato, rinominato, oppure il permesso è stato negato. Posso aprire la copia tenuta da {{NOME}}, com\'era all\'ultimo passaggio di qui.', [['copia', 'Apri la copia']]) !== 'copia') return;
    }
  }
  const copia = await copiaDi(v.id);
  apriByte({ nome: v.nome, bytes: copia.ultimo, id: v.id });
}

// continuaQui(id): un file arrivato da un'altra finestra. Il permesso di leggerlo il browser lo concede solo dopo un tocco.
async function continuaQui(id) {
  const v = (await elencoRecenti()).find(x => x.id === id);
  if (!v) return;
  const pronto = !v.handle || await v.handle.queryPermission({ mode: 'read' }) === 'granted';
  if (pronto || await domanda('Continua qui', v.nome, [['apri', 'Apri il file']])) apriRecente(v);
}

async function scaricaOriginale(v) {
  const punto = v.nomeOriginale.lastIndexOf('.');
  scarica(v.nomeOriginale.slice(0, punto) + ' - originale' + v.nomeOriginale.slice(punto), (await copiaDi(v.id)).originale);
}

async function togliRecente(v) {
  const copia = await copiaDi(v.id);
  await eliminaRecente(v.id);
  await aggiornaRecenti();
  avviso('Tolto dai Recenti: ' + v.nome, { azione: { testo: 'Annulla', fai: async () => { await scriviRecente(v, copia); aggiornaRecenti(); } } });
}
