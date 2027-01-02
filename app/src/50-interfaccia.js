// INTERFACCIA: i pezzi comuni a tutte le schermate. Ogni funzione restituisce un elemento pronto da mettere nella pagina.

// ---------- elementi ----------

// el('button.btn.principale', { type: 'button', testo: 'Salva', onclick: salva }, figli...)
// Dopo il nome del tag, i punti separano le classi. "testo" è il testo dentro; "icona" il nome di un'icona da metterci davanti; ciò che inizia per "on" è un evento.
function el(tag, attributi = {}, ...figli) {
  const [nome, ...classi] = tag.split('.');
  const nodo = document.createElement(nome);
  if (classi.length) nodo.className = classi.join(' ');
  for (const [chiave, valore] of Object.entries(attributi)) {
    if (valore === false || valore === null || valore === undefined) continue;
    if (chiave.startsWith('on')) nodo.addEventListener(chiave.slice(2), valore);
    else if (chiave === 'testo') nodo.textContent = valore;
    else if (chiave !== 'icona') nodo.setAttribute(chiave, valore === true ? '' : valore);
  }
  if (attributi.icona) nodo.prepend(icona(attributi.icona));
  nodo.append(...figli.flat().filter(f => f !== false && f !== null && f !== undefined));
  return nodo;
}

// Icone a tratto (B18), su una griglia di 24: un solo tracciato per icona. L'ingranaggio è un ingranaggio vero, a otto denti (R3).
const ICONE = {
  ingranaggio: 'M10.3 4.9L10.6 2.4L13.4 2.4L13.7 4.9A7.3 7.3 0 0 1 15.8 5.8L17.8 4.2L19.8 6.2L18.2 8.2A7.3 7.3 0 0 1 19.1 10.3L21.6 10.6L21.6 13.4L19.1 13.7A7.3 7.3 0 0 1 18.2 15.8L19.8 17.8L17.8 19.8L15.8 18.2A7.3 7.3 0 0 1 13.7 19.1L13.4 21.6L10.6 21.6L10.3 19.1A7.3 7.3 0 0 1 8.2 18.2L6.2 19.8L4.2 17.8L5.8 15.8A7.3 7.3 0 0 1 4.9 13.7L2.4 13.4L2.4 10.6L4.9 10.3A7.3 7.3 0 0 1 5.8 8.2L4.2 6.2L6.2 4.2L8.2 5.8A7.3 7.3 0 0 1 10.3 4.9ZM12 9.1a2.9 2.9 0 1 0 0 5.8a2.9 2.9 0 0 0 0-5.8Z',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM12 11v5.2M12 7.7v.1',
  indietro: 'M14.5 5.5L8 12l6.5 6.5',
  freccia: 'M6.5 9.5L12 15l5.5-5.5',
  annulla: 'M8.5 5.5L4.5 9.5l4 4M4.5 9.5H14a5 5 0 0 1 0 10h-3.5',
  ripeti: 'M15.5 5.5l4 4l-4 4M19.5 9.5H10a5 5 0 0 0 0 10h3.5',
  assistente: 'M5 5h14v10.5h-7.5L7.5 19v-3.5H5ZM9 9h6M9 12h3.5',
  chiudi: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  altro: 'M12 4.6a.9 .9 0 1 0 0 1.8a.9 .9 0 0 0 0-1.8ZM12 11.1a.9 .9 0 1 0 0 1.8a.9 .9 0 0 0 0-1.8ZM12 17.6a.9 .9 0 1 0 0 1.8a.9 .9 0 0 0 0-1.8Z',
  voce: 'M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6',
  cestino: 'M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7',
  salva: 'M5 4h11l3 3v13H5ZM8 4v5h7V4M8 20v-6h8v6',
  chiudiFoglio: 'M13 3.5H6v17h12V8.5ZM13 3.5v5h5M9.8 12.3l4.4 4.4M14.2 12.3l-4.4 4.4',
  apri: 'M3.5 18.5v-13h6l2 2.5h7.5v3M3.5 18.5l3-7.5h14.5l-3 7.5Z',
  nuovo: 'M13 3.5H6v17h12V8.5ZM13 3.5v5h5M12 11.5v6M9 14.5h6',
  documento: 'M13 3.5H6v17h12V8.5ZM13 3.5v5h5M9 12.5h6M9 16h4',
  affianca: 'M4 5h16v14H4ZM12 5v14',
  confronta: 'M4 4h10v10H4ZM10 14v6h10V10h-6',
  scarica: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14',
  copia: 'M8.5 8.5h11v11h-11ZM15.5 8.5v-4h-11v11h4',
  invia: 'M4.5 12L20 4.5L15 20l-3.5-6.5ZM11.5 13.5L20 4.5',
  occhio: 'M3 12c2.5-4.5 5.5-6.5 9-6.5s6.5 2 9 6.5c-2.5 4.5-5.5 6.5-9 6.5S5.5 16.5 3 12ZM12 9.3a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 0 0 0-5.4Z',
  spunta: 'M5 12.5l4.5 4.5L19 7.5',
  recenti: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16ZM12 7.8V12l3 2',
  aspetto: 'M12 4a8 8 0 1 0 0 16c1.6 0 1.6-1.4 1-2.3c-.7-1.2 0-2.7 1.6-2.7H17a3 3 0 0 0 3-3c0-4.4-3.6-8-8-8ZM8 11v.1M11 7.8v.1M15.3 8.8v.1',
  sole: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8ZM12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.6 5.6l1.2 1.2M17.2 17.2l1.2 1.2M18.4 5.6l-1.2 1.2M6.8 17.2l-1.2 1.2',
  luna: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z',
  auto: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16ZM12 4v16M15 5v14M17.5 7v10',
  tempo: 'M7 4h10M7 20h10M8 4c0 5 8 6 8 16M16 4c0 5-8 6-8 16',
  tocco: 'M10 13V6.2a1.6 1.6 0 0 1 3.2 0V11l4.3 1a2 2 0 0 1 1.5 2.3L18 20h-7l-4-5.2a1.5 1.5 0 0 1 2.2-2Z',
  spento: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16ZM6.5 6.5l11 11',
  avvio: 'M8 5v14l11-7Z',
  chiave: 'M8.5 11a4 4 0 1 0 0 8a4 4 0 0 0 0-8ZM11.4 12.1L19.5 4M16 7.5l2.5 2.5',
  guida: 'M12 6.5C10 5 7 4.8 4 5v13c3-.2 6 0 8 1.5c2-1.5 5-1.7 8-1.5V5c-3-.2-6 0-8 1.5ZM12 6.5v13',
  codice: 'M8.5 7L3.5 12l5 5M15.5 7l5 5l-5 5',
  finestra: 'M13 5H5v14h14v-8M14.5 4H20v5.5M20 4l-8.5 8.5',
  firma: 'M4 16.5c3-1 5-11 7-11c2.2 0-3 11 0 11c1.8 0 2-4 3.5-4c1.3 0-.3 3.5 1.5 3.5c1.4 0 2-1.5 4-1.5M4 20h16',
  immagine: 'M4 5h16v14H4ZM4 16l4.5-5l4 4.5l2.5-2.5l5 4.5M15 8.8v.1',
  trasforma: 'M4 8.5h13M13.5 5L17 8.5L13.5 12M20 15.5H7M10.5 12L7 15.5l3.5 3.5',
  ferma: 'M7 7h10v10H7Z'
};
// Queste hanno due toni: dentro il tratto passa il colore dell'assistente.
const DUE_TONI = new Set(['assistente', 'voce', 'salva', 'chiudiFoglio', 'apri', 'nuovo', 'documento', 'copia', 'invia', 'occhio', 'recenti', 'aspetto', 'sole', 'luna', 'tocco', 'avvio', 'chiave', 'guida', 'ferma']);
function disegno(svg) {
  const stampo = document.createElement('template');
  stampo.innerHTML = svg;
  return stampo.content.firstChild;
}
const icona = nome => disegno(`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${DUE_TONI.has(nome) ? `<path class="pieno" d="${ICONE[nome]}"/>` : ''}<path d="${ICONE[nome]}"/></svg>`);

// marchio('abaco') -> il marchio di desk, abaco, stilo, palco o modulo. I tracciati sono in fondo a 00-pagina.html.
const marchio = app => disegno(`<svg class="marchio" data-app="${app}" aria-hidden="true"><use href="#m-${app}"/></svg>`);

// ---------- avviso in basso, unico per tutta l'app (scheda S32) ----------
// avviso('Copia esportata')                                                  una notizia: dura 3 secondi
// avviso('Eliminata: Pane', { azione: { testo: 'Annulla', fai: rimetti } })   con un'azione: dura 6 secondi
// Sempre su una riga: il testo troppo lungo viene troncato. Al massimo due insieme: quando ne arriva un altro esce la notizia
// più vecchia. Un avviso con un'azione non viene mai spinto fuori: resta per tutto il suo tempo, perché chi lo vede conta
// di poterlo usare (P9). Solo per questo, quando più di uno ha un'azione ancora valida, possono essere più di due (errore E7).
function avviso(testo, { azione, durata = azione ? 6 : 3 } = {}) {
  const area = document.getElementById('avvisi');
  const notizie = area.querySelectorAll('.avviso:not(.con-azione)');
  if (area.children.length >= 2 && notizie.length) notizie[0].remove();
  let prima = null;   // dove stava il fuoco prima di passare sull'azione con il tasto Tab
  const togli = () => { if (prima && prima.isConnected && nodo.contains(document.activeElement)) prima.focus(); nodo.remove(); };
  const nodo = el('div.avviso' + (azione ? '.con-azione' : ''), {}, el('span', { testo }),
    azione && el('button.btn.piatto', { type: 'button', testo: azione.testo, onclick: () => { togli(); azione.fai(); },
      onkeydown: e => { if (e.key === 'Tab' && prima && prima.isConnected) { e.preventDefault(); prima.focus(); } } }));   // un altro Tab riporta dove si era
  area.append(nodo);
  setTimeout(togli, durata * 1000);
  // Da tastiera l'avviso è l'ultimo elemento della pagina e scadrebbe prima di arrivarci: il primo Tab porta sulla sua azione.
  if (azione) addEventListener('keydown', function salto(e) {
    if (e.key !== 'Tab') return;
    removeEventListener('keydown', salto, true);
    if (e.shiftKey || !nodo.isConnected) return;
    prima = document.activeElement;
    e.preventDefault();
    nodo.lastChild.focus();
  }, true);
  return nodo;
}

// ---------- striscia fissa sotto la barra: per ciò che non deve sparire da solo (Regola R10) ----------
// striscia('Non riesco a salvare.', [{ testo: 'Esporta', fai: esporta }], info('salvataggio'))
// Una frase corta, il resto lo spiega la "i". Una alla volta: la nuova sostituisce la vecchia.
function striscia(testo, azioni = [], aiuto) {
  document.getElementById('striscia').classList.remove('nota');
  document.getElementById('striscia').replaceChildren(el('p', { testo }),
    el('div.azioni', {}, azioni.map(a => el('button.btn', { type: 'button', testo: a.testo, onclick: a.fai })), aiuto));
}
// nota(testo, aiuto): la stessa striscia, per un avviso che non è un problema
function nota(testo, aiuto) { striscia(testo, [], aiuto); document.getElementById('striscia').classList.add('nota'); }
function togliStriscia() { document.getElementById('striscia').replaceChildren(); }

// ---------- "i": la piccola icona tonda che spiega a richiesta (Regola R4) ----------
// info('tema') -> il pulsante. Apre un riquadro con titolo, testo breve e il rimando alla Guida.
// Il riquadro si chiude toccando fuori, con Esc, o toccando di nuovo la "i". Ce n'è al massimo uno aperto.
let infoAperta = null;   // { pulsante, riquadro }
function chiudiInfo() {
  if (!infoAperta) return;
  const { pulsante, riquadro } = infoAperta;
  infoAperta = null;
  if (riquadro.contains(document.activeElement)) pulsante.focus();   // da tastiera il fuoco torna sulla "i" di partenza
  riquadro.remove();
  pulsante.setAttribute('aria-expanded', 'false');
}
// Posizione del riquadro: sopra il blocco che la "i" spiega (etichetta e controllo), o sotto se sopra non c'è posto.
// Così non copre mai ciò che sta spiegando. Resta nei margini della colonna e segue la pagina che scorre;
// quando la sua "i" esce dalla vista si chiude.
function mettiInfo() {
  if (!infoAperta) return;
  const { pulsante, riquadro } = infoAperta;
  const p = pulsante.getBoundingClientRect(), r = riquadro.getBoundingClientRect();
  const blocco = (pulsante.closest('.campo, .riga') || pulsante).getBoundingClientRect();
  const vista = document.getElementById('vista').getBoundingClientRect(), colonna = vista.width ? vista : { left: 0, right: innerWidth };   // sul Foglio la colonna non c'è
  const testata = document.querySelector('.testata').getBoundingClientRect().bottom;
  const centro = p.top + p.height / 2;
  if (!pulsante.closest('.testata') && (centro < testata || centro > innerHeight)) { chiudiInfo(); return; }
  const sopra = blocco.top - r.height - 6 >= testata;
  riquadro.style.top = (sopra ? blocco.top - r.height - 6 : blocco.bottom + 6) + 'px';
  riquadro.style.left = Math.max(colonna.left + 16, Math.min(p.left + p.width / 2 - r.width / 2, colonna.right - 16 - r.width)) + 'px';
}
function info(chiave) {
  const voce = AIUTO[chiave];
  if (!voce) throw new Error('Manca la voce di aiuto "' + chiave + '" in 40-aiuto.js');
  const pulsante = el('button.i', { type: 'button', 'data-i': chiave, 'aria-label': 'Informazioni: ' + voce.titolo, 'aria-expanded': 'false', onclick: () => {
    if (infoAperta) { chiudiInfo(); return; }   // era la sua: toccarla di nuovo la chiude
    const riquadro = el('div.riquadro', { role: 'dialog', 'aria-label': voce.titolo },
      el('h3', { testo: voce.titolo }), el('p', { testo: voce.breve }),
      el('a.rimando', { href: '#guida/' + chiave, testo: 'Approfondisci' }));
    pulsante.after(riquadro);
    pulsante.setAttribute('aria-expanded', 'true');
    infoAperta = { pulsante, riquadro };
    mettiInfo();
  } }, icona('info'));
  return pulsante;
}
// Un tocco fuori dal riquadro lo chiude soltanto: non arriva a ciò che sta sotto (niente azioni fatte per sbaglio).
addEventListener('click', evento => {
  if (!infoAperta || infoAperta.riquadro.contains(evento.target) || infoAperta.pulsante.contains(evento.target)) return;
  evento.preventDefault();
  evento.stopPropagation();
  chiudiInfo();
}, true);
addEventListener('keydown', evento => { if (evento.key === 'Escape') chiudiInfo(); });
addEventListener('scroll', mettiInfo, { passive: true });
addEventListener('resize', mettiInfo);

// ---------- controlli ----------

// campo('Tema', info('tema'), controllo, 'sole'): l'etichetta con la sua icona, accanto la "i", sotto il controllo
function campo(etichetta, aiuto, controllo, segno) {
  return el('div.campo', {}, el('div.campo-testa', {}, el('span.etichetta', { testo: etichetta, icona: segno }), aiuto), controllo);
}

// segmenti('tema', 'Tema', [['auto', 'Automatico', 'auto'], ['chiaro', 'Chiaro', 'sole']], 'auto', valore => ...): scelte brevi su una riga (R8); il terzo valore è l'icona
function segmenti(nome, etichetta, opzioni, attuale, alCambio) {
  return el('div.segmenti', { role: 'group', 'aria-label': etichetta }, opzioni.map(([valore, testo, segno]) =>
    el('button', { type: 'button', id: nome + '-' + valore, 'aria-pressed': String(valore === attuale), testo, icona: segno, onclick: () => alCambio(valore) })));
}

// interruttore('aiuti', 'Icone di aiuto', true, acceso => ...)
function interruttore(nome, etichetta, acceso, alCambio) {
  return el('button.interruttore', { type: 'button', id: nome, role: 'switch', 'aria-label': etichetta, 'aria-checked': String(acceso), onclick: () => alCambio(!acceso) });
}

// sezione('voci', 'guida', 'Voci', '8 voci', contenuto...): sezione chiudibile con icona, titolo e riassunto nella testata (R8, S20).
// Le sezioni aperte si ricordano finché l'app è aperta, così ridisegnare la schermata non le richiude.
const sezioniAperte = new Set(['aspetto', 'assistente', 'aiuto']);   // quelle aperte in partenza; una schermata aggiunge le sue con sezioniAperte.add('nome')
function sezione(nome, segno, titolo, riassunto, ...contenuto) {
  return el('details.sezione.scheda', { id: nome, open: sezioniAperte.has(nome), ontoggle: e => { e.target.open ? sezioniAperte.add(nome) : sezioniAperte.delete(nome); } },
    el('summary', {}, el('span.segno', { icona: segno }), el('span.sezione-titolo', { testo: titolo }), el('span.sezione-riassunto', { testo: riassunto }), icona('freccia')),
    el('div.sezione-corpo', {}, contenuto));
}

// finestra('Importa', contenuto...) -> la finestra di scelta, già aperta. Si chiude con finestra.close() dai suoi pulsanti,
// con Esc, toccando il velo intorno, o con il tasto Indietro, che chiude lei e lascia la schermata dov'era (B8, errore E2):
// finché è aperta tiene un passo in più nella cronologia, e lo restituisce quando si chiude in un altro modo.
function finestra(etichetta, ...contenuto) {
  const f = el('dialog.finestra', { 'aria-label': etichetta,
    onclick: e => { if (e.target === f) f.close(); },
    onclose: () => { f.remove(); if (history.state && history.state.finestra) history.back(); } }, el('div', {}, contenuto));
  document.body.append(f);
  f.showModal();
  history.pushState({ ...history.state, finestra: true }, '');
  return f;
}
addEventListener('popstate', () => { const f = document.querySelector('dialog[open]'); if (f) f.close(); });

// domanda('Titolo', 'Testo', [['salva', 'Salva']]) -> il valore del pulsante toccato, oppure '' se si annulla. L'ultimo è il principale.
// Risponde solo quando il passo in più nella cronologia è stato restituito, così chi chiama può cambiare schermata.
function domanda(titolo, testo, scelte) {
  return new Promise(ok => {
    let scelta = '';
    const f = finestra(titolo, el('h2', { testo: titolo }), el('p', { testo }), el('div.azioni', {},
      el('button.btn' + (scelte.length ? '' : '.principale'), { type: 'button', testo: scelte.length ? 'Annulla' : 'Ho capito', onclick: () => f.close() }),
      scelte.map(([valore, etichetta], i) => el('button.btn' + (i === scelte.length - 1 ? '.principale' : ''), { type: 'button', testo: etichetta, onclick: () => { scelta = valore; f.close(); } }))));
    chiusa(f, () => ok(scelta));
  });
}
function chiusa(f, poi) { f.addEventListener('close', () => { const fine = () => (history.state && history.state.finestra ? setTimeout(fine, 10) : poi()); fine(); }); }

// menu('Altro', [['pdf', 'documento', 'Esporta in PDF'], ['annulla', 'annulla', 'Annulla', true]]) -> la voce toccata, '' se si chiude. Il secondo valore è l'icona, il quarto la spegne. Sta sotto la barra, a destra.
function menu(titolo, voci) {
  return new Promise(ok => {
    let scelta = '';
    const f = finestra(titolo, ...voci.filter(Boolean).map(([valore, segno, testo, spenta]) => el('button.btn.piatto', { type: 'button', id: 'menu-' + valore, disabled: !!spenta, testo, icona: segno, onclick: () => { scelta = valore; f.close(); } })));
    f.classList.add('menu');
    chiusa(f, () => ok(scelta));
  });
}

// scarica('foglio.xlsx', byte): fa scaricare un file creato sul momento
function scarica(nomeFile, contenuto, tipo = 'application/octet-stream') {
  const indirizzo = URL.createObjectURL(new Blob([contenuto], { type: tipo }));
  const legame = el('a', { href: indirizzo, download: nomeFile });
  document.body.append(legame);
  legame.click();
  legame.remove();
  setTimeout(() => URL.revokeObjectURL(indirizzo), 10000);
}
