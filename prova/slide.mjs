// Le operazioni sulle presentazioni nel motore vero. Passa da logica/ come fa l'app: vista, mappa, controllo, passi, coda.
import fs from 'node:fs';
import { chiudi, esito, esterne, pagina, sito } from './sito.mjs';

const file = (n) => fs.readFileSync(`prova/file/${n}`).toString('base64'), guasti = [];
pagina.on('pageerror', (e) => guasti.push(e.message));
await pagina.goto(`${sito}/vuota`);
await pagina.waitForFunction(() => document.getElementById('stato').textContent === 'Motore pronto', null, { timeout: 60000 });
await pagina.evaluate(async () => {
  const L = window.L = Object.assign({}, ...await Promise.all(['coda', 'testo-motore', 'testo-operazioni', 'slide-motore', 'slide-mappa', 'slide-operazioni'].map((f) => import(`/logica/${f}.mjs`))));
  let quanti = 0;
  window.chiedi = (type, payload) => new Promise((ok, no) => {
    const id = `prova-${++quanti}`, scadenza = setTimeout(() => no(new Error('il motore non risponde')), 40000);
    addEventListener('message', function ascolta(e) {
      if (e.data?.id !== id) return;
      removeEventListener('message', ascolta); clearTimeout(scadenza);
      if (e.data.type === 'document:error') no(new Error(e.data.payload.message)); else ok(e.data.payload);
    });
    cornice.contentWindow.postMessage({ id, type, payload }, location.origin);
  });
  window.apri = async (nome, b64) => {
    const prima = window.M && L.modelloTesto(M);
    await chiedi('document:open-file', { file: new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], nome) });
    for (let i = 0; i < 300; i++) { const m = L.trovaSlide(cornice.contentWindow); if (m && L.modelloTesto(m) !== prima) { window.M = m; return; } await new Promise((ok) => setTimeout(ok, 50)); }
    throw new Error('presentazione mai pronta');
  };
  window.doc = () => L.presentazione(M, 'prova.pptx');
  // Com'è la presentazione: per ogni diapositiva il layout e i testi, con il loro posto e livello.
  window.com = () => { const d = doc(); return d.diapositive.map((s, i) => [s.layout, ...d.paragrafi.filter((p) => p.diapositiva === i + 1).map((p) => `${p.dove}${p.livello > 1 ? p.livello : ''}: ${p.testo}`)].join(' / ')); };
  window.scrivi = (passi) => L.gruppoInCoda(M, (fine) => L.applicaSlide(M, passi, fine));
  window.annulla = () => L.inCoda(M, () => M.Asc.editor.Undo());
  window.ripeti = () => L.inCoda(M, () => M.Asc.editor.Redo());
  // Il giro completo: proposta, applicata, annullata con un solo Annulla, ripetuta, annullata.
  window.giro = async (operazioni, richiesta = '') => {
    const d = doc(), prima = com().join('\n'), r = L.controllaSlide(d, operazioni, richiesta, L.mappaSlide(d, richiesta)), o = { scartate: r.scartate, avvisi: r.buone.flatMap((x) => x.avvisi), titoli: r.buone.map((x) => x.titolo) };
    await scrivi(L.elencoTesto(r.buone)); o.dopo = com(); o.vista = L.modelloTesto(M).CurPage + 1;
    await annulla(); o.unAnnulla = com().join('\n') === prima && !M.Asc.editor.asc_getCanUndo();
    await ripeti(); o.ripetuto = com().join('\n') === o.dopo.join('\n');
    await annulla(); o.tornato = com().join('\n') === prima;
    return o;
  };
  // I tratti di un paragrafo con il loro aspetto: "B500 euro" è grassetto.
  window.aspetto = (n) => { const p = L.modelloTesto(M).Slides.flatMap((s) => s.cSld.spTree).map((x) => x.getDocContent?.()).flatMap((c) => c?.Content ?? []).find((x) => x.GetId() === doc().paragrafi[n - 1].id), o = [];
    for (const { run, t } of L.caratteri(p)) { const q = run.Get_CompiledPr(false), k = `${q.Bold ? 'B' : ''}${q.Italic ? 'I' : ''}${q.Underline ? 'U' : ''}|`; if (o.at(-1)?.startsWith(k)) o[o.length - 1] += t; else o.push(k + t); } return o; };
});
const apri = (n) => pagina.evaluate(([a, b]) => apri(a, b), [n, file(n)]);
const giro = (...x) => pagina.evaluate((a) => giro(...a), x);
const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sano = (o) => o.unAnnulla && o.ripetuto && o.tornato && !o.scartate.length;
const racconta = (ok, testo, o) => { esito(ok, testo); if (!ok) console.log(JSON.stringify(o, null, 1)); };
const d2 = (ms) => (ms / 1000).toFixed(2).replace('.', ',');
// Ciò che si vede: elenco a sinistra e diapositiva. Cambia solo se il motore ridisegna.
const aSchermo = async () => { await pagina.waitForTimeout(500); return (await pagina.screenshot({ clip: { x: 60, y: 130, width: 1270, height: 700 }, caret: 'initial' })).toString('base64'); };

await apri('presentazione-ricca.pptx');
const mancanti = await pagina.evaluate(() => {
  const d = L.modelloTesto(M), s = d.Slides[1], x = s.cSld.spTree[1], c = x.getDocContent(), p = c.Content[0]; let run; p.CheckRunContent((r) => { run ??= r; });
  return [
    [d, 'presentazione', ['GetAllLayouts', 'GetSelectedSlides', 'GetSelectedText', 'GetSelectedParagraphs', 'addNextSlideAction', 'insertSlide', 'moveSlides', 'removeSlide', 'Recalculate', 'Document_UpdateSelectionState']],
    [s, 'diapositiva', ['GetId', 'isVisible', 'createDuplicate', 'setNotes']], [s.notes, 'note', ['getBodyShape']], [M.AscCommonSlide, 'AscCommonSlide', ['CreateNotes']],
    [x, 'forma', ['getObjectType', 'isPlaceholder', 'getPlaceholderType', 'getDocContent']], [c, 'contenuto', ['AddToContent', 'RemoveFromContent']],
    [p, 'paragrafo', ['GetId', 'GetIndex', 'Copy', 'CheckRunContent', 'AddToContent', 'Set_PresentationLevel', 'MoveCursorToStartPos', 'Document_SetThisElementCurrent']],
    [run, 'tratto', ['AddText', 'RemoveFromContent', 'Split2', 'GetParent', 'GetPosInParent', 'SetBold', 'SetItalic', 'SetUnderline']], [M.Asc.editor, 'editor', ['Undo', 'Redo', 'asc_getCanUndo', 'isLongAction']], [M.Asc.editor.WordControl, 'vista', ['GoToPage']],
  ].flatMap(([o, n, funzioni]) => funzioni.filter((f) => typeof o[f] !== 'function').map((f) => `${n}.${f}`));
});
esito(!mancanti.length, `funzioni interne presenti${mancanti.length ? `, mancano: ${mancanti.join(', ')}` : ''}`);

// ---------- vista e mappa ----------
const PRIMA = await pagina.evaluate(() => com()), mappa = await pagina.evaluate(() => L.mappaSlide(doc()).testo);
if (process.env.MAPPA) console.log(mappa);
const ha = (...t) => t.every((x) => mappa.includes(x));
racconta(ha('"Title and Content" (titolo, 1 riquadro di testo)', 'DIAPOSITIVA 2 (layout "Title and Content")', '|titolo] Tempi', '|testo|livello 2] verifica dei documenti', '|note] Ricordare i 30 giorni', '|tabella 1, riga 2, colonna 3] 1.200,00', 'contiene grafico, immagine)', '|forma] Obiettivo: 30 giorni', '|forma] Testo in un gruppo', 'DIAPOSITIVA 5 (layout "Title and Content"; nascosta)') && ha('riga 4, colonna 3] 4.650,50'), 'la mappa dice layout, titoli, livelli, note, tabelle con celle unite, forme, gruppi, diapositive nascoste', mappa);
const n = await pagina.evaluate(() => { const P = doc().paragrafi, di = (t) => P.findIndex((p) => p.testo.startsWith(t)) + 1; return { piano: di('Piano'), consegna: di('Consegna'), verifica: di('verifica'), penale: di('Penale'), importo: di('1.200'), chi: di('Chi firma') }; });

// ---------- testo ----------
const vista = await aSchermo();
let o = await giro([{ tipo: 'sostituisci', paragrafo: n.consegna, cerca: '30 giorni', con: '15 giorni' }, { tipo: 'riscrivi', paragrafo: n.piano, testo: 'Piano delle consegne' }, { tipo: 'sostituisci', paragrafo: n.importo, cerca: '1.200,00', con: '1.320,00' }], 'porta a 15 giorni');
racconta(sano(o) && o.dopo[1].includes('Consegna entro 15 giorni dall\'ordine') && o.dopo[0].includes('titolo: Piano delle consegne') && o.dopo[2].includes('colonna 3: 1.320,00') && o.avvisi.join().includes('1.200,00 diventa 1.320,00') && o.titoli[0] === 'Diapositiva 2, testo', 'sostituisci e riscrivi: in un riquadro, un titolo e una tabella; un solo Annulla', o);
o = await giro([{ tipo: 'sostituisci_ovunque', cerca: '30 giorni', con: '15 giorni' }], '15 giorni');
racconta(sano(o) && o.titoli[0] === 'In tutta la presentazione, 3 volte' && o.dopo[1].includes('note: Ricordare i 15 giorni') && o.dopo[3].includes('Obiettivo: 15 giorni'), 'sostituisci_ovunque: anche note e forme', o);
o = await giro([{ tipo: 'inserisci', dopo: n.verifica, paragrafi: [{ testo: 'pesatura' }, { testo: 'Ritiro', livello: 1 }] }, { tipo: 'inserisci', dopo: n.verifica, paragrafi: [{ testo: 'terza', livello: 3 }] }, { tipo: 'elimina', paragrafo: n.verifica + 1 }, { tipo: 'elimina', paragrafo: n.chi }]);
racconta(sano(o) && o.dopo[1].includes('testo2: verifica dei documenti / testo2: pesatura / testo: Ritiro / testo3: terza / testo: Collaudo') && /titolo: Domande \/ testo: $/.test(o.dopo[4]), 'inserisci con il livello, elimina; l\'ultima riga di un riquadro lo lascia vuoto', o);
const penale = await pagina.evaluate(async (k) => {
  const r = { prima: aspetto(k) }, passi = (...op) => L.elencoTesto(L.controllaSlide(doc(), op, '').buone);
  await scrivi(passi({ tipo: 'sostituisci', paragrafo: k, cerca: 'di 500 euro', con: 'di 800 euro' })); r.testo = aspetto(k); await annulla();
  await scrivi(passi({ tipo: 'formato', paragrafo: k, testo: 'euro per', grassetto: true, corsivo: true, sottolineato: true })); r.formato = aspetto(k); await annulla(); r.annullato = aspetto(k); return r;
}, n.penale);
racconta(uguali(penale.testo, ['|Penale di ', 'B|800 euro', '| per ogni ritardo']) && uguali(penale.formato, ['|Penale di ', 'B|500 ', 'BIU|euro per', '| ogni ritardo']) && uguali(penale.annullato, penale.prima), 'il testo nuovo prende l\'aspetto di quello che sostituisce; grassetto, corsivo e sottolineato', penale);

// ---------- diapositive ----------
o = await giro([{ tipo: 'nuova_diapositiva', dopo: 2, titolo: 'Prossimi passi', riquadri: [['Firma', { testo: 'del verbale', livello: 2 }, 'Collaudo']], note: 'Prima riga\nSeconda riga' }, { tipo: 'nuova_diapositiva', dopo: 2, layout: 'two content', titolo: 'Confronto', riquadri: [['Oggi'], ['Domani']] }, { tipo: 'nuova_diapositiva', dopo: 0, layout: 'Title Slide', titolo: 'Copertina', riquadri: [['Sottotitolo nuovo']] }, { tipo: 'nuova_diapositiva', dopo: 5, layout: 'Blank' }]);
racconta(sano(o) && o.dopo.length === 9 && o.dopo[0] === 'Title Slide / titolo: Copertina / sottotitolo: Sottotitolo nuovo' && o.dopo[3] === 'Title and Content / titolo: Prossimi passi / testo: Firma / testo2: del verbale / testo: Collaudo / note: Prima riga / note: Seconda riga' && o.dopo[4] === 'Two Content / titolo: Confronto / testo: Oggi / testo: Domani' && o.dopo[8] === 'Blank' && o.vista === 1, 'nuova_diapositiva: nell\'ordine chiesto, con layout, livelli e note, anche all\'inizio e in fondo', o);
o = await giro([{ tipo: 'duplica_diapositiva', diapositiva: 4 }, { tipo: 'sposta_diapositiva', diapositiva: 3, dopo: 0 }, { tipo: 'elimina_diapositiva', diapositiva: 1 }]);
racconta(sano(o) && uguali(o.dopo.map((x) => x.match(/titolo: (\w+)/)[1]), ['Importi', 'Tempi', 'Andamento', 'Andamento', 'Domande']), 'duplica, sposta ed elimina insieme, sui numeri di partenza', o);
for (const [da, dopo, atteso] of [[1, 3, 'Tempi Importi Piano Andamento Domande'], [5, 1, 'Piano Domande Tempi Importi Andamento'], [2, 5, 'Piano Importi Andamento Domande Tempi']]) {
  o = await giro([{ tipo: 'sposta_diapositiva', diapositiva: da, dopo }]);
  racconta(sano(o) && o.dopo.map((x) => x.match(/titolo: (\w+)/)[1]).join(' ') === atteso, `sposta la ${da} dopo la ${dopo}`, o);
}
await pagina.evaluate(() => M.Asc.editor.WordControl.GoToPage(4));
o = await giro([{ tipo: 'elimina_diapositiva', diapositiva: 5 }, { tipo: 'elimina_diapositiva', diapositiva: 4 }]);
racconta(sano(o) && o.dopo.length === 3 && o.vista === 3, 'togliendo le ultime, quella in vista compresa, si vede l\'ultima rimasta', o);
await pagina.evaluate(() => M.Asc.editor.WordControl.GoToPage(0));
o = await giro([{ tipo: 'note', diapositiva: 1, testo: 'Salutare.\nPresentarsi.' }, { tipo: 'note', diapositiva: 2, testo: 'Dire i tempi.' }]);
racconta(sano(o) && o.dopo[0].endsWith('note: Salutare. / note: Presentarsi.') && o.dopo[1].endsWith('ritardo / note: Dire i tempi.'), 'note: dove non c\'erano, e al posto di quelle che c\'erano', o);

// ---------- schermo, cursore, selezione ----------
const cambia = (op) => pagina.evaluate((x) => scrivi(L.elencoTesto(L.controllaSlide(doc(), x, '').buone)), op);
esito(await aSchermo() === vista, 'dopo tutti gli Annulla lo schermo è quello di partenza');
await cambia([{ tipo: 'riscrivi', paragrafo: n.piano, testo: 'Titolo cambiato' }]);
const cambiato = await aSchermo();
await pagina.evaluate(() => annulla());
esito(cambiato !== vista && await aSchermo() === vista, 'la diapositiva si ridisegna dopo la scrittura, e dopo Annulla');
const scelta = await pagina.evaluate(async ({ penale: k }) => {
  const r = {}, d = L.modelloTesto(M), P = doc().paragrafi;
  r.nulla = L.sceltaSlide(M);
  r.vai = L.vaiASlide(M, P[k - 1].id) && [d.CurPage, d.GetSelectedParagraphs()[0]?.GetId() === P[k - 1].id, L.sceltaSlide(M)];
  d.SelectAll(); r.testo = L.sceltaSlide(M)?.paragrafi.length; r.ambito = L.controllaSlide(doc(), [{ tipo: 'elimina', paragrafo: 1 }, { tipo: 'note', diapositiva: 1, testo: 'x' }, { tipo: 'elimina', paragrafo: k }], '', L.mappaSlide(doc())).scartate;
  M.Asc.editor.WordControl.Thumbnails.SelectSlides([1, 3]); r.diapositive = L.sceltaSlide(M)?.diapositive; M.Asc.editor.WordControl.GoToPage(0); M.Asc.editor.WordControl.Thumbnails.SelectSlides([0]);
  r.manca = L.vaiASlide(M, 'x'); r.slide = L.vaiASlide(M, doc().diapositive[2].id) && d.CurPage; M.Asc.editor.WordControl.GoToPage(0); return r;
}, n);
racconta(!scelta.nulla && uguali(scelta.vai, [1, true, null]) && scelta.testo === 5 && scelta.ambito.length === 2 && scelta.ambito.every((x) => x.endsWith('è fuori dalla selezione')) && uguali(scelta.diapositive, [2, 4]) && !scelta.manca && scelta.slide === 2, 'vai al punto, testo scelto, diapositive scelte; fuori dalla selezione non si tocca nulla', scelta);

// ---------- cambiata dopo la proposta ----------
const superati = await pagina.evaluate(async (k) => {
  const di = (...op) => L.controllaSlide(doc(), op, '').buone.flatMap((p) => p.passi), passi = di({ tipo: 'sostituisci', paragrafo: k, cerca: '30', con: '15' }, { tipo: 'duplica_diapositiva', diapositiva: 2 }, { tipo: 'nuova_diapositiva', dopo: 2, titolo: 'X' }), togli = di({ tipo: 'elimina_diapositiva', diapositiva: 2 });
  await scrivi(di({ tipo: 'riscrivi', paragrafo: k, testo: 'Altro' }));
  const r = [L.superatiSlide(M, passi).map((x) => x.tipo), L.superatiSlide(M, togli).length];
  let errore = ''; try { L.applicaSlide(M, passi); } catch (e) { errore = e.message; }
  await annulla(); await scrivi(togli); r.push(L.superatiSlide(M, passi).length, errore); await annulla(); return r;
}, n.consegna);
racconta(uguali(superati, [['testo'], 1, 3, 'il contenuto è cambiato dopo la proposta']), 'ciò che è cambiato o sparito dopo la proposta non si applica', superati);

// ---------- casi difficili: campi, formule, collegamenti, spostamenti insieme, schema aperto, errori a metà ----------
await apri('presentazione-difficile.pptx');
// Il paragrafo così com'è nel motore: i pezzi che non sono testo semplice fra parentesi.
await pagina.evaluate(() => { window.pezzi = (dia, k) => L.modelloTesto(M).Slides[dia].cSld.spTree[1].getDocContent().Content[k].Content.map((x) => (x.GetFieldType ? '(campo)' : x.Run || !x.Content || x.constructor === L.modelloTesto(M).Slides[dia].cSld.spTree[1].getDocContent().Content[k].Content.at(-1).constructor ? x.Content.map((y) => (y.Type === 1 ? String.fromCodePoint(y.Value) : y.Type === 2 ? ' ' : '')).join('') : '(altro)')).join(''); });
const mappaD = await pagina.evaluate(() => L.mappaSlide(doc()).testo);
racconta(mappaD.includes('[2|testo|contiene campo] Pagina  di dieci') && mappaD.includes('[7|titolo|contiene campo] ') && mappaD.includes('contiene formula] Area'), 'campi e formule si dicono all\'assistente, e un titolo con il solo campo non è vuoto', mappaD);
const copiate = await pagina.evaluate(async () => { const d = doc(), r = L.controllaSlide(d, [2, 3, 4].map((dopo) => ({ tipo: 'inserisci', dopo, paragrafi: [{ testo: 'NUOVA' }] })).concat({ tipo: 'elimina', paragrafo: 8 }), ''); await scrivi(L.elencoTesto(r.buone)); const o = [pezzi(0, 1), pezzi(0, 3), pezzi(0, 5), pezzi(1, 0), r.buone.at(-1).avvisi.join()]; await annulla(); return [...o, pezzi(0, 0), pezzi(1, 0)]; });
racconta(uguali(copiate, ['NUOVA', 'NUOVA', 'NUOVA', '', 'il paragrafo contiene: campo', 'Pagina (campo) di dieci', '(campo)']), 'una riga nuova non copia campi, formule e collegamenti della vicina; un campo tolto sparisce davvero', copiate);
const grassa = await pagina.evaluate(async () => { await scrivi(L.elencoTesto(L.controllaSlide(doc(), [{ tipo: 'formato', paragrafo: 5, grassetto: true }, { tipo: 'inserisci', dopo: 5, paragrafi: [{ testo: 'normale' }] }], '').buone)); const r = [aspetto(5), aspetto(6)].flat(); await annulla(); return r; });
racconta(uguali(grassa, ['B|Consegna, poi collaudo', '|normale']), 'la riga nuova non vede il grassetto messo insieme a lei', grassa);
o = await giro([{ tipo: 'sostituisci', paragrafo: 5, cerca: 'Consegna', con: 'Consegna rapida' }, { tipo: 'sostituisci', paragrafo: 5, cerca: ', poi', con: ' e poi' }]);
racconta(sano(o) && o.dopo[0].includes('testo: Consegna rapida e poi collaudo'), 'due sostituzioni attaccate restano in ordine', o);
const mosse = async (atteso, testo, ...x) => { const q = await giro(x.map(([diapositiva, dopo]) => ({ tipo: 'sposta_diapositiva', diapositiva, dopo }))); racconta(sano(q) && q.dopo.map((y) => y.match(/titolo: (\w*)/)[1] || 'Due').join(' ') === atteso, testo, q); };
await mosse('Uno Quattro Cinque Due Tre Sei', 'spostate dopo la stessa, restano nell\'ordine chiesto', [4, 1], [5, 1]);
await mosse('Uno Quattro Cinque Due Tre Sei', 'una dopo l\'altra che si sposta: la segue', [4, 1], [5, 4]);
await mosse('Sei Cinque Quattro Tre Due Uno', 'si può rovesciare tutto l\'ordine', [6, 0], [5, 6], [4, 5], [3, 4], [2, 3], [1, 2]);
const terza = await pagina.evaluate(() => doc().paragrafi.findIndex((p) => p.testo.startsWith('Consegna in')) + 1);
o = await giro([{ tipo: 'duplica_diapositiva', diapositiva: 3 }, { tipo: 'sostituisci', paragrafo: terza, cerca: '30', con: '15' }, { tipo: 'inserisci', dopo: terza, paragrafi: [{ testo: 'normale' }] }]);
racconta(sano(o) && o.dopo[2].includes('15 giorni / testo: normale') && o.dopo[3].endsWith('30 giorni'), 'la copia è quella di prima delle altre modifiche', o);
const rotto = await pagina.evaluate(async () => {
  const d = doc(), prima = com().join('\n'), r = [L.controllaSlide(d, [{ tipo: 'note', diapositiva: 3, testo: 'x' }], '').scartate.join()];
  const passi = [...L.controllaSlide(d, [{ tipo: 'riscrivi', paragrafo: 1, testo: 'CAMBIATO' }], '').buone[0].passi, { tipo: 'note', id: d.diapositive[2].id, prima: '', testo: 'x' }];
  try { await scrivi(passi); r.push('nessun errore'); } catch { r.push('errore'); }
  r.push(com().join('\n') === prima); await scrivi(passi.slice(0, 1)); r.push(com()[0].includes('CAMBIATO')); await annulla(); return r;
});
racconta(rotto[0].includes('non ha più il suo riquadro') && uguali(rotto.slice(1), ['errore', true, true]), 'se un passo fallisce non resta scritto nulla, e dopo si lavora ancora', rotto);
const vuotata = await pagina.evaluate(async () => {
  const fai = (...op) => scrivi(L.elencoTesto(L.controllaSlide(doc(), op, '').buone));
  await fai(...[1, 2, 3, 4, 5, 6].map((diapositiva) => ({ tipo: 'elimina_diapositiva', diapositiva }))); const r = [com().length];
  await fai({ tipo: 'nuova_diapositiva', dopo: 0, titolo: 'Sola' }); r.push(com().length); await annulla(); r.push(com().length); await annulla(); r.push(com().length, com()[2].includes('Tre')); return r;
});
racconta(uguali(vuotata, [0, 1, 0, 6, true]), 'anche senza diapositive se ne aggiunge una, e Annulla torna indietro', vuotata);
const schema = await pagina.evaluate(async () => {
  const d = L.modelloTesto(M), r = []; M.Asc.editor.WordControl.GoToPage(3); const passi = L.controllaSlide(doc(), [{ tipo: 'sposta_diapositiva', diapositiva: 5, dopo: 1 }, { tipo: 'elimina_diapositiva', diapositiva: 3 }], '').buone.flatMap((p) => p.passi);
  M.Asc.editor.asc_changePresentationViewMode(M.Asc.c_oAscPresentationViewMode.masterSlide); r.push(d.IsMasterMode(), L.sceltaSlide(M)); await scrivi(passi); r.push(d.IsMasterMode(), com().map((x) => x.match(/titolo: (\w*)/)[1]).join()); await annulla(); r.push(com().length);
  M.Asc.editor.asc_changePresentationViewMode(M.Asc.c_oAscPresentationViewMode.masterSlide); r.push(doc().vista, d.IsMasterMode()); return r;
});
racconta(uguali(schema.slice(0, 5), [true, null, false, 'Uno,Cinque,,Quattro,Sei', 6]) && schema[6] === false, 'con lo schema diapositiva aperto si torna prima alla vista normale', schema);
await apri('presentazione-ricca.pptx');

// ---------- salvataggio ----------
await cambia([{ tipo: 'riscrivi', paragrafo: n.piano, testo: 'Titolo salvato' }, { tipo: 'nuova_diapositiva', dopo: 2, titolo: 'Diapositiva salvata', riquadri: [['riga salvata']], note: 'nota salvata' }, { tipo: 'sposta_diapositiva', diapositiva: 5, dopo: 1 }]);
const atteso = await pagina.evaluate(() => com());
const salvata = await pagina.evaluate(async () => { const r = await L.inCoda(M, () => chiedi('document:save', { targetExt: 'PPTX' })); const b = new Uint8Array(await r.file.arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); });
if (process.env.USCITA) fs.writeFileSync(`${process.env.USCITA}/slide.pptx`, Buffer.from(salvata, 'base64'));
await pagina.evaluate((b) => apri('salvata.pptx', b), salvata);
const riletta = await pagina.evaluate(() => com());
racconta(uguali(riletta, atteso), 'salvata e riaperta, la presentazione è la stessa', { atteso, riletta });

// ---------- lunga ----------
await apri('presentazione-lunga.pptx');
const lunga = await pagina.evaluate(async () => {
  let t = performance.now(); const d = doc(), r = { lettura: performance.now() - t, intera: L.mappaSlide(d).fuori, mappa: L.mappaSlide(d, 'accorcia la diapositiva 150 e le diapositive 20-22', 20000) };
  r.partite = [...r.mappa.diapositive]; r.fuori = r.mappa.fuori; delete r.mappa;
  const c = L.controllaSlide(d, [{ tipo: 'sostituisci_ovunque', cerca: '30 giorni', con: '15 giorni' }], ''); t = performance.now(); await scrivi(L.elencoTesto(c.buone)); r.scrittura = performance.now() - t; r.quante = c.buone[0].quante;
  await annulla(); return r;
});
racconta(lunga.intera.includes('179 diapositive su 200') && uguali(lunga.partite, [1, 20, 21, 22, 150]) && lunga.fuori.includes('5 diapositive su 200') && lunga.quante === 200, `200 diapositive: lettura ${d2(lunga.lettura)} secondi, 200 sostituzioni ${d2(lunga.scrittura)}; se non ci stanno partono quelle nominate`, lunga);

esito(!guasti.length, `nessun errore nella pagina${guasti.length ? `: ${guasti.join(' | ')}` : ''}`);
esito(!esterne.size, `nessuna chiamata verso l'esterno${esterne.size ? `: ${[...esterne].join(' ')}` : ''}`);
await chiudi();
