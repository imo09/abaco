// TRADURRE UN PDF in un documento, un foglio o una presentazione. Claude riconosce i contenuti, l'app ricostruisce un file pulito con i propri stili.
// Il file nuovo nasce solo dopo averlo visto qui; il PDF non cambia.

// Dal menu: si sceglie in che cosa, e la richiesta è pronta nell'assistente, da completare o mandare.
async function traduciPdf() {
  const L = await logica(), pronte_ = L.PRONTE_PDF.filter(([nome]) => /^Traduci/.test(nome));
  const scelta = await menu('Traduci', pronte_.map(([nome], i) => [String(i), ['documento', 'affianca', 'finestra'][i], nome]));
  if (!scelta) return;
  if (!assistenteAperto) mostraAssistente();
  richiesta.value = pronte_[scelta][1];
  richiesta.focus();
}

// Ciò che si vedrà nel file nuovo, in breve forma
function contenutoTradotto({ in: dove, blocchi, fogli, diapositive }) {
  const tabella = (righe, intestazione) => el('div.scorre', {}, el('table', {}, el('tbody', {}, righe.map((r, i) => el('tr', {}, r.map(c => el(i === 0 && intestazione ? 'th' : 'td', { testo: typeof c === 'number' ? c.toLocaleString('it-IT', { minimumFractionDigits: Number.isInteger(c) ? 0 : 2, maximumFractionDigits: 10, useGrouping: 'always' }) : c })))))));
  if (dove === 'testo') return blocchi.map(b => b.tipo === 'tabella' ? tabella(b.righe, b.intestazione) : b.tipo === 'elenco' ? el(b.numerato ? 'ol' : 'ul', {}, b.voci.map(testo => el('li', { testo }))) : el(b.tipo === 'titolo' ? 'h' + (b.livello + 2) : 'p', { testo: b.testo }));
  if (dove === 'foglio') return fogli.flatMap(f => [el('h3', { testo: f.nome }), tabella(f.righe, true)]);
  return diapositive.flatMap((d, i) => [el('h3', { testo: (i + 1) + '. ' + d.titolo }), d.righe.length > 0 && el('ul', {}, d.righe.map(r => el('li' + (r.livello > 1 ? '.rientro' : ''), { testo: r.testo }))), d.note && el('p.tenue', { testo: 'Note: ' + d.note })]);
}
function anteprimaTraduzione(s, c) {
  const { app, uno, programma } = PARTI[c.in], F = s.F, quadro = el('div.anteprima'), errore = el('p.errore', { role: 'alert' });
  const quanto = c.in === 'testo' ? conta(c.blocchi.length, 'blocco', 'blocchi') : c.in === 'foglio' ? conta(c.fogli.length, 'foglio', 'fogli') : conta(c.diapositive.length, 'diapositiva', 'diapositive');
  const crea = el('button.btn.principale', { type: 'button', testo: 'Crea in ' + app, icona: 'spunta', onclick: async () => {
    errore.textContent = '';
    crea.disabled = true;
    try { await creaTradotto(c, F.nome.replace(/\.[^.]+$/, '') + PARTI[c.in].salva); } catch (e) { errore.textContent = 'Non creato: ' + e.message + '.'; }
    crea.disabled = false;
  } });
  quadro.append(el('b', { testo: uno[0].toUpperCase() + uno.slice(1) + ' ' + programma + ', ' + quanto }), el('div.tradotto', { tabindex: '0', role: 'group', 'aria-label': 'Contenuto del file nuovo' }, contenutoTradotto(c)),
    ...(c.avvisi.length ? c.avvisi.map(testo => el('p.attento', { testo: 'Attenzione: ' + testo })) : [el('p.tenue', { testo: 'Numeri e nomi sono gli stessi del PDF.' })]),
    errore, el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Lascia stare', icona: 'chiudi', onclick: () => { quadro.replaceChildren(el('p.tenue', { testo: 'Non creato.' })); fuocoPerso(richiesta); } }), crea));
  return quadro;
}
async function creaTradotto(c, nome) {
  const L = await logica(), vuoto = await fileVuoto(c.in);
  const bytes = c.in === 'testo' ? L.creaDocx(vuoto, c.blocchi) : c.in === 'foglio' ? L.creaXlsx(vuoto, c.fogli) : vuoto;
  if (!await apriByte({ nome, bytes, nuovo: true })) return;
  const s = attiva;
  if (c.in === 'slide') {   // le diapositive le scrive il motore, con i layout della presentazione vuota; la prima, vuota, si toglie
    const doc = L.presentazione(s.M, nome), una = doc.diapositive.length;
    const { buone, scartate } = L.controllaSlide(doc, [...c.diapositive.map((d, i) => ({ tipo: 'nuova_diapositiva', dopo: una, layout: d.righe.length ? 'Titolo e contenuto' : i ? 'Solo titolo' : 'Titolo', titolo: d.titolo, riquadri: d.righe.length ? [d.righe] : [], note: d.note })), ...doc.diapositive.map((_, i) => ({ tipo: 'elimina_diapositiva', diapositiva: i + 1 }))], '', {});
    if (scartate.length) throw new Error(scartate[0]);
    await nelGruppo(s, (L_, fine) => L_.applicaSlide(s.M, L_.elencoTesto(buone), fine));
    await conMotore(s, () => L.vaiASlide(s.M, L.presentazione(s.M, nome).diapositive[0].id));
  }
  Object.assign(s.F, { daParte: true, modificato: true });
  mostraStato();
}
