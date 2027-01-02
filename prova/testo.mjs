// Le operazioni sui documenti nel motore vero: ogni riga del punto 25 delle istruzioni di stilo, come revisione e senza.
// Passa da logica/ come farà l'app: vista, mappa, controllo, passi, coda.
import fs from 'node:fs';
import { chiudi, esito, esterne, pagina, sito } from './sito.mjs';

const file = (n) => fs.readFileSync(`prova/file/${n}`).toString('base64');
await pagina.goto(`${sito}/vuota`);
await pagina.waitForFunction(() => document.getElementById('stato').textContent === 'Motore pronto', null, { timeout: 60000 });
await pagina.evaluate(async () => {
  const L = window.L = Object.assign({}, ...await Promise.all(['coda', 'testo-motore', 'testo-mappa', 'testo-operazioni', 'testo-confronto', 'dettato'].map((f) => import(`/logica/${f}.mjs`))));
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
    for (let i = 0; i < 300; i++) { const m = L.trovaTesto(cornice.contentWindow); if (m && L.modelloTesto(m) !== prima) { window.M = m; return; } await new Promise((ok) => setTimeout(ok, 50)); }
    throw new Error('documento mai pronto');
  };
  window.doc = () => L.documento(M, 'prova.docx');
  window.testi = () => doc().paragrafi.map((p) => p.testo);
  window.pieni = () => testi().filter(Boolean);   // un blocco in fondo al documento fa aggiungere al motore un paragrafo vuoto
  window.scrivi = (passi, rev) => L.inCoda(M, () => new Promise((ok) => { L.applicaTesto(M, passi, rev, ok); }));
  window.decidi = (accetta, quali) => L.gruppoInCoda(M, (fine) => L.decidiRevisioni(M, accetta, fine, quali));
  window.annulla = () => L.inCoda(M, () => M.Asc.editor.Undo());
  window.altrui = () => L.revisioni(M).filter((r) => r.get_UserName() !== 'Assistente').length;
  window.mie = () => L.revisioni(M).filter((r) => r.get_UserName() === 'Assistente').length;
  // I tratti di un paragrafo con il loro aspetto: "B30" è grassetto. Solo ciò che si legge.
  window.aspetto = (i) => {
    const o = [];
    L.modelloTesto(M).GetAllParagraphs()[i].CheckRunContent((r) => {
      const t = r.GetReviewType() === 1 ? '' : r.Content.map((x) => (x.Type === 1 ? String.fromCodePoint(x.Value) : x.Type === 2 ? ' ' : x.Type === 4 ? '' : `<${x.Type}>`)).join(''), q = r.Get_CompiledPr(false), k = `${q.Bold ? 'B' : ''}${q.Italic ? 'I' : ''}${q.Underline ? 'U' : ''}|`;
      if (t && o.at(-1)?.startsWith(k)) o[o.length - 1] += t; else if (t) o.push(k + t);
    });
    return o;
  };
  // Il giro completo di un'operazione: proposta come revisione, rifiutata, annullata, accettata; poi la stessa senza revisioni.
  window.giro = async (operazioni, richiesta, guarda) => {
    const d = doc(), prima = pieni().join('\n'), r = L.controllaTesto(d, operazioni, richiesta, L.mappaTesto(d, richiesta)), passi = L.elencoTesto(r.buone), o = { scartate: r.scartate, avvisi: r.buone.flatMap((x) => x.avvisi), revisione: r.buone.map((x) => x.revisione) };
    const vede = () => { const t = testi(); return guarda ? new Function('testi', `return ${guarda}`)(t) : t.join('\n'); }, altri = altrui();
    await scrivi(passi, true); o.proposto = vede(); o.mie = mie();
    await decidi(false); o.rifiutato = pieni().join('\n') === prima && altrui() === altri && mie() === 0;
    if (!r.buone.every((x) => x.revisione)) o.rifiutato = 'non applicabile';
    await annulla(); await annulla();   // uno per la decisione, uno per la proposta
    o.annullato = pieni().join('\n') === prima && altrui() === altri && mie() === 0;
    await scrivi(passi, true); await decidi(true); o.accettato = vede(); o.restano = mie(); o.altrui = altrui() === altri;
    await annulla(); await annulla();
    await scrivi(passi, false); o.diretto = vede(); o.senza = mie();
    await annulla(); o.unAnnulla = pieni().join('\n') === prima;
    return o;
  };
});
const apri = (n) => pagina.evaluate(([a, b]) => apri(a, b), [n, file(n)]);
const giro = (...x) => pagina.evaluate((a) => giro(...a), x);
const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const buono = (o, atteso) => uguali(o.proposto, atteso) && uguali(o.accettato, atteso) && uguali(o.diretto, atteso) && o.rifiutato !== false && o.annullato && o.unAnnulla && o.altrui && !o.restano && !o.senza;
const d2 = (ms) => (ms / 1000).toFixed(2).replace('.', ',');
const racconta = (ok, testo, o) => { esito(ok, testo); if (!ok) console.log(JSON.stringify(o, null, 1)); };

const mancanti = await (async () => { await apri('documento-ricco.docx'); return pagina.evaluate(() => {
  const d = L.modelloTesto(M), p = d.GetAllParagraphs()[5], A = M.AscBuilder.Word.Api, q = A.private_CreateApiParagraph(p); let run; p.CheckRunContent((r) => { run ??= r; });
  return [
    [d, 'documento', ['GetAllParagraphs', 'Get_Styles', 'IsTrackRevisions', 'SetGlobalTrackRevisions', 'IsSelectionUse', 'IsSelectionEmpty', 'GetSelectedParagraphs', 'GetSelectedText', 'GetTrackRevisionsManager', 'AcceptRevisionChange', 'RejectRevisionChange']],
    [d.Get_Styles(), 'stili', ['Get_Default_Paragraph']], [d.GetTrackRevisionsManager(), 'revisioni', ['CompleteTrackChanges', 'Get_AllChanges']],
    [p, 'paragrafo', ['GetId', 'CheckRunContent', 'GetParagraphStyle', 'SetParagraphStyleById', 'GetNumberingText', 'SetPr', 'AddToContent']], [p.Parent, 'contenitore', ['IsHdrFtr', 'IsFootnote', 'IsTableCellContent', 'Is_DrawingShape']],
    [run, 'tratto', ['GetReviewType', 'SetReviewType', 'Split2', 'GetParent', 'GetPosInParent', 'AddText', 'SetPr']], [A, 'comandi', ['private_CreateApiParagraph', 'private_CreateApiRun', 'CreateRun', 'CreateParagraph']],
    [q, 'paragrafo dei comandi', ['GetRange', 'InsertParagraph', 'AddText', 'Delete']], [A.private_CreateApiRun(run).GetRange(0, 1), 'intervallo', ['ExpandTo', 'Delete', 'SetBold', 'SetItalic', 'SetUnderline', 'AddComment']],
    [M.Asc.editor, 'editor', ['isLongAction', 'Undo', 'Redo', 'asc_getCanUndo', '_beforeEvalCommand', '_afterEvalCommand']], [M.AscCommon.History, 'storia', ['startGroupPoints', 'endGroupPoints', 'Is_LastPointEmpty']],
  ].flatMap(([o, n, funzioni]) => funzioni.filter((f) => typeof o[f] !== 'function').map((f) => `${n}.${f}`));
}); })();
esito(!mancanti.length, `funzioni interne presenti${mancanti.length ? `, mancano: ${mancanti.join(', ')}` : ''}`);

// ---------- vista e mappa ----------
const mappa = await pagina.evaluate(() => L.mappaTesto(doc()).testo.split('\n'));
if (process.env.MAPPA) console.log(mappa.join('\n'));
const ha = (t) => mappa.some((r) => r.includes(t));
esito(ha('|Titolo 1] Sezione 1: fornitura') && ha('|Numero elenco|numero 1.] verifica dei documenti') && /\[\d+\|[^\]]*tabella 1, riga 2, colonna 3\] 1\.200,00/.test(mappa.join('\n')) && ha('|intestazione'), 'la mappa dice stile, numero di elenco, posto nella tabella, intestazione');

// ---------- le otto operazioni ----------
const n = await pagina.evaluate(() => { const t = testi(); return { giorni: t.findIndex((x) => x.startsWith('Il fornitore')) + 1, elenco: t.indexOf('controllo delle quantità') + 1, importo: t.indexOf('1.200,00') + 1, titolo: t.indexOf('Dettagli 1') + 1, tutti: t.filter(Boolean).length, ovunque: t.filter((x) => x.includes('30 giorni')).length }; });
const G = n.giorni - 1;
let o = await giro([{ tipo: 'sostituisci', paragrafo: n.giorni, cerca: '30 giorni', con: '15 giorni' }], 'porta la consegna a 15 giorni', `testi[${G}]`);
racconta(buono(o, "Il fornitore consegna il materiale entro 15 giorni dalla data dell'ordine, salvo diverso accordo scritto fra le parti. Il ritardo comporta una penale.") && o.mie === 2 && !o.avvisi.length, 'sostituisci: cambia solo il numero, si rifiuta, si annulla, si accetta', o);
esito(uguali(await pagina.evaluate(async (i) => { const P = doc().paragrafi[i]; await scrivi(L.elencoTesto(L.controllaTesto(doc(), [{ tipo: 'sostituisci', paragrafo: i + 1, cerca: '30 giorni dalla', con: '15 giorni lavorativi dalla' }]).buone), true); await decidi(true); const a = aspetto(i); while (M.Asc.editor.asc_getCanUndo()) await annulla(); return [a.slice(0, 3), P.testo === doc().paragrafi[i].testo]; }, G), [["|Il fornitore consegna il materiale entro ", 'B|15 giorni lavorativi', "| dalla data dell'ordine, salvo diverso accordo scritto fra le parti. "], true]), 'il testo nuovo prende il grassetto di quello che sostituisce, e il resto non cambia aspetto');
o = await giro([{ tipo: 'riscrivi', paragrafo: n.giorni, testo: "Il fornitore consegna la merce entro 30 giorni dall'ordine, salvo accordo scritto. Il ritardo comporta una penale del 5%." }], 'accorcia', `testi[${G}]`);
racconta(buono(o, "Il fornitore consegna la merce entro 30 giorni dall'ordine, salvo accordo scritto. Il ritardo comporta una penale del 5%.") && o.avvisi.join().includes('5%'), 'riscrivi: solo le parole cambiate, e avvisa del numero comparso', o);
o = await giro([{ tipo: 'inserisci', dopo: n.elenco, paragrafi: [{ testo: 'pesatura' }, { testo: 'Capitolo nuovo', stile: 'Titolo 2' }] }, { tipo: 'inserisci', dopo: n.elenco, paragrafi: [{ testo: 'terzo' }] }], '', `testi.slice(${n.elenco - 1}, ${n.elenco + 4}).concat(testi.filter(Boolean).length)`);
racconta(buono(o, ['controllo delle quantità', 'pesatura', 'Capitolo nuovo', 'terzo', 'firma del verbale', n.tutti + 3]), 'inserisci: paragrafi in ordine, con lo stile chiesto', o);
const dopoIns = await pagina.evaluate(async (k) => { await scrivi(L.elencoTesto(L.controllaTesto(doc(), [{ tipo: 'inserisci', dopo: k, paragrafi: [{ testo: 'pesatura' }, { testo: 'Capitolo', stile: 'titolo 2' }] }]).buone), false); const p = doc().paragrafi.slice(k - 1, k + 3).map((x) => [x.stile, x.numero]); await annulla(); return p; }, n.elenco);
racconta(uguali(dopoIns, [['Numero elenco', '2.'], ['Numero elenco', '3.'], ['Titolo 2', null], ['Numero elenco', '4.']]), 'il paragrafo inserito in un elenco ne fa parte', dopoIns);
o = await giro([{ tipo: 'elimina', paragrafo: n.elenco }], '', `testi.filter(Boolean).length`);
racconta(o.accettato === n.tutti - 1 && o.diretto === n.tutti - 1 && o.rifiutato && o.annullato && o.unAnnulla && o.altrui, 'elimina: un paragrafo', o);
o = await giro([{ tipo: 'sostituisci_ovunque', cerca: '30 giorni', con: '15 giorni' }], '15 giorni', `testi.filter((t) => t.includes('15 giorni')).length`);
racconta(buono(o, n.ovunque) && n.ovunque > 1, `sostituisci_ovunque: ${n.ovunque} punti`, o);
o = await giro([{ tipo: 'sostituisci', paragrafo: n.importo, cerca: '200', con: '320' }], 'correggi', `testi[${n.importo - 1}]`);
racconta(buono(o, '1.320,00') && o.avvisi.join().includes('1.200,00 diventa 1.320,00'), 'in una tabella: l\'importo cambia intero, con l\'avviso', o);
const formato = await pagina.evaluate(async (k) => {
  const r = { prima: aspetto(k) }, passi = L.elencoTesto(L.controllaTesto(doc(), [{ tipo: 'formato', paragrafo: k + 1, testo: 'entro 30 giorni dalla', grassetto: true, corsivo: true, sottolineato: true }]).buone);
  await scrivi(passi, true); r.mie = mie(); r.proposto = aspetto(k); await decidi(false); r.rifiutato = uguali_(aspetto(k), r.prima);
  while (M.Asc.editor.asc_getCanUndo()) await annulla();
  await scrivi(passi, true); await decidi(true); r.accettato = aspetto(k); while (M.Asc.editor.asc_getCanUndo()) await annulla(); r.annullato = uguali_(aspetto(k), r.prima); return r;
  function uguali_(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
}, G);
racconta(formato.mie > 0 && formato.proposto[1] === 'BIU|entro 30 giorni dalla' && uguali(formato.accettato, formato.proposto) && formato.rifiutato && formato.annullato, 'formato: grassetto, corsivo e sottolineato lasciano la revisione', formato);
const attaccate = await pagina.evaluate(async () => { const t = testi(), k = t.findIndex((x) => x.includes('ordine, salvo')) + 1; return { atteso: t[k - 1].replace('ordine, salvo', 'ordine scritto e poi salvo'), o: await giro([{ tipo: 'sostituisci', paragrafo: k, cerca: 'ordine', con: 'ordine scritto' }, { tipo: 'sostituisci', paragrafo: k, cerca: ', salvo', con: ' e poi salvo' }], '', `testi[${k - 1}]`) }; });
racconta(attaccate.o.proposto === attaccate.atteso && attaccate.o.accettato === attaccate.atteso && attaccate.o.diretto === attaccate.atteso && attaccate.o.rifiutato && attaccate.o.annullato && attaccate.o.unAnnulla, 'due sostituzioni attaccate, una che aggiunge e una che cambia, restano in ordine', attaccate);
const commento = await pagina.evaluate(async (k) => {
  const A = M.AscBuilder.Word.Api, quanti = () => A.GetDocument().GetAllComments().map((c) => [c.GetAuthorName(), c.GetText(), c.GetQuoteText()]), r = { prima: quanti().length, testo: testi()[k] };
  await scrivi(L.elencoTesto(L.controllaTesto(doc(), [{ tipo: 'commenta', paragrafo: k + 1, testo: '30 giorni', commento: 'Altrove sono 60.' }]).buone), true);
  r.dopo = quanti(); r.uguale = testi()[k] === r.testo; await annulla(); r.annullato = quanti().length; return r;
}, G);
racconta(commento.dopo.length === commento.prima + 1 && uguali(commento.dopo.at(-1), ['Assistente', 'Altrove sono 60.', '30 giorni']) && commento.uguale && commento.annullato === commento.prima, 'commenta: una nota sulle parole giuste, il testo non cambia', commento);
const stile = await pagina.evaluate(async (k) => {
  const c = L.controllaTesto(doc(), [{ tipo: 'stile', paragrafi: [k, k + 1], stile: 'Titolo 1' }]), di = () => doc().paragrafi.slice(k - 1, k + 1).map((p) => p.stile), r = { prima: di(), revisione: c.buone[0].revisione, quante: c.buone[0].quante };
  await scrivi(L.elencoTesto(c.buone), true); r.dopo = di(); r.mie = mie(); await annulla(); r.annullato = di(); return r;
}, n.titolo);
racconta(uguali(stile.dopo, ['Titolo 1', 'Titolo 1']) && uguali(stile.prima, stile.annullato) && stile.revisione === false && stile.mie === 0, 'stile: cambia senza lasciare revisione, e lo dice', stile);

// ---------- più proposte insieme, ricontrollo, selezione ----------
o = await giro([
  { tipo: 'sostituisci', paragrafo: n.giorni, cerca: '30 giorni', con: '15 giorni' }, { tipo: 'sostituisci', paragrafo: n.giorni, cerca: 'penale', con: 'sanzione' }, { tipo: 'commenta', paragrafo: n.giorni, testo: 'accordo scritto', commento: 'Quale?' },
  { tipo: 'formato', paragrafo: n.giorni, testo: 'materiale', grassetto: true }, { tipo: 'inserisci', dopo: n.giorni, paragrafi: [{ testo: 'In coda.' }] }, { tipo: 'riscrivi', paragrafo: n.giorni, testo: 'Altro.' },
], '15', `testi.slice(${G}, ${G + 2})`);
racconta(uguali(o.accettato, ["Il fornitore consegna il materiale entro 15 giorni dalla data dell'ordine, salvo diverso accordo scritto fra le parti. Il ritardo comporta una sanzione.", 'In coda.']) && uguali(o.diretto, o.accettato) && o.unAnnulla && o.annullato && o.scartate.length === 1, 'sei proposte sullo stesso paragrafo: cinque insieme con un Annulla solo, la sesta in conflitto si scarta', o);
const ricontrollo = await pagina.evaluate(async (k) => {
  const passi = L.elencoTesto(L.controllaTesto(doc(), [{ tipo: 'sostituisci', paragrafo: k + 1, cerca: 'penale', con: 'sanzione' }, { tipo: 'sostituisci', paragrafo: k + 2, cerca: 'Dettagli', con: 'Particolari' }]).buone);
  await scrivi(L.elencoTesto(L.controllaTesto(doc(), [{ tipo: 'sostituisci', paragrafo: k + 1, cerca: 'penale', con: 'multa' }]).buone), false);
  const r = { superati: L.superati(M, passi).length }, prima = testi().join();
  r.errore = await scrivi(passi, true).then(() => '', (e) => e.message); r.uguale = testi().join() === prima; await annulla(); r.tornato = L.superati(M, passi).length; return r;
}, G);
racconta(ricontrollo.superati === 1 && ricontrollo.errore.includes('è cambiato') && ricontrollo.uguale && ricontrollo.tornato === 0, 'se il paragrafo è cambiato dopo la proposta non si scrive nulla, nemmeno il resto', ricontrollo);
const selezione = await pagina.evaluate((k) => {
  const A = M.AscBuilder.Word.Api, d = L.modelloTesto(M); A.private_CreateApiParagraph(d.GetAllParagraphs()[k]).Search('30 giorni', true)[0].Select();
  const v = doc(), m = L.mappaTesto(v), c = L.controllaTesto(v, [{ tipo: 'sostituisci_ovunque', cerca: '30 giorni', con: '15 giorni' }, { tipo: 'elimina', paragrafo: k + 2 }], '', m); d.RemoveSelection();
  return [v.testoSelezionato, [...m.ambito], c.buone.map((b) => b.quante), c.scartate, doc().selezione];
}, G);
racconta(uguali(selezione.slice(0, 3), ['30 giorni', [n.giorni], [1]]) && selezione[3][0].includes('fuori dalla selezione') && selezione[4] === null, 'con una selezione le proposte valgono solo lì', selezione);

// ---------- casi difficili ----------
await apri('documento-difficile.docx');
const casi = await pagina.evaluate(() => doc().paragrafi.map((p) => [p.testo, p.contiene, p.dove]));
const posto = (t) => casi.findIndex((c) => c[0].includes(t)) + 1;
const speciali = (i) => pagina.evaluate((k) => aspetto(k).join('').match(/<\d+>/g)?.join('') ?? '', i);
if (process.env.MAPPA) console.log(JSON.stringify(casi));
esito(casi[posto('nota a piè') - 1][1].includes('nota') && casi[posto('campo modulo') - 1][1].includes('campo modulo') && casi[posto('Formula') - 1][1].includes('formula') && casi[posto('Testo della nota') - 1][2] === 'nota', 'riconosce note, campi modulo, formule');
const conNota = posto('nota a piè');
o = await giro([{ tipo: 'sostituisci', paragrafo: conNota, cerca: 'piè e testo', con: 'fondo, e testo' }], '', `testi[${conNota - 1}]`);
racconta(buono(o, 'Con nota a fondo, e testo dopo.') && o.avvisi.join().includes('nota'), 'attorno a una nota: si cambia il testo, con l\'avviso', o);
const notaResta = await pagina.evaluate(async (k) => { const p = doc(), x = L.elencoTesto(L.controllaTesto(p, [{ tipo: 'riscrivi', paragrafo: k, testo: 'Tutto nuovo.' }]).buone); await scrivi(x, true); await decidi(true); const a = aspetto(k - 1).join(''); while (M.Asc.editor.asc_getCanUndo()) await annulla(); return a; }, conNota);
racconta(/<57>/.test(notaResta), 'riscrivendo tutto il paragrafo la nota resta', notaResta);
for (const [cerca, con, atteso, che] of [
  ['sito della ditta', 'portale della ditta', 'Vedi il portale della ditta per i dettagli.', 'dentro un collegamento'],
  ['riga\tcon', 'riga e poi\tcon', 'Prima riga\nseconda riga e poi\tcon tabulazione', 'con a capo e tabulazioni'],
  ['😀', '🎉 due', 'Emoji 🎉 due e trattino unificatore\u00a0fisso e‑ok', 'con le emoji'],
  ['campo modulo', 'modulo lungo', 'Cliente in linea dopo il modulo lungo', 'accanto a un campo modulo'],
  ['30 giorni', '15 giorni', ' Testo della nota 15 giorni.', 'dentro una nota'],
]) {
  const k = posto(cerca), s = await speciali(k - 1);
  o = await giro([{ tipo: 'sostituisci', paragrafo: k, cerca, con }], con, `testi[${k - 1}]`);
  racconta(k && buono(o, atteso) && await speciali(k - 1) === s, `sostituisci ${che}`, o);
}
// Un documento già rivisto da altri: si cambia anche il testo che hanno inserito loro, e rifiutando il loro lavoro torna com'era.
const rivisto = casi.findIndex((c) => c[0].includes('500 euro')) + 1;
o = await giro([{ tipo: 'riscrivi', paragrafo: rivisto, testo: 'Importo di 600 euro lordi.' }], '600', `testi[${rivisto - 1}]`);
racconta(o.proposto === 'Importo di 600 euro lordi.' && o.rifiutato && o.annullato && o.unAnnulla && !o.restano, 'sul testo inserito da altri: proporre e rifiutare lascia le loro revisioni', o);

// ---------- un documento lungo ----------
await apri('documento-lungo.docx');
const lungo = await pagina.evaluate(async () => {
  const t = [performance.now()], segna = () => { t.push(performance.now()); return Math.round(t.at(-1) - t.at(-2)); }, r = {}, prima = pieni().join('\n'); segna();
  const d = doc(); r.vista = segna(); const m = L.mappaTesto(d, 'nella sezione 120'); r.fuori = m.fuori; r.lungo = m.testo.length;
  const c = L.controllaTesto(d, [{ tipo: 'sostituisci_ovunque', cerca: '30 giorni', con: '15 giorni' }], '15', m); r.quante = c.buone[0].quante; r.controllo = segna();
  await scrivi(L.elencoTesto(c.buone), true); r.scrittura = segna(); r.mie = mie(); segna();
  await decidi(false); r.decisione = segna(); r.rifiutato = pieni().join('\n') === prima; await annulla(); await annulla(); r.annullato = pieni().join('\n') === prima;
  return r;
});
racconta(lungo.quante === 300 && lungo.mie === 600 && lungo.rifiutato && lungo.annullato && lungo.lungo < 70000 && lungo.fuori.includes('sezioni nominate'), `300 sostituzioni in ${d2(lungo.scrittura)} secondi, rifiutate in ${d2(lungo.decisione)}; lettura in ${d2(lungo.vista)}`, lungo);
if (process.env.MAPPA) console.log(lungo);

// ---------- dopo tutto questo il file si salva ----------
const salvato = await pagina.evaluate(async () => { const d = doc(); await scrivi(L.elencoTesto(L.controllaTesto(d, [{ tipo: 'sostituisci_ovunque', cerca: 'acciaio', con: 'ferro' }]).buone), true); const da = performance.now(), r = await L.inCoda(M, () => chiedi('document:save', { targetExt: 'DOCX' })); return [r.file.size, Math.round(performance.now() - da)]; });
esito(salvato[0] > 1000, `il documento si salva con una proposta in sospeso (${salvato[0]} byte)`);
// ---------- una proposta alla volta ----------
await apri('documento-ricco.docx');
const una = await pagina.evaluate(async () => {
  const d = doc(), k = d.paragrafi.findIndex((p) => p.testo.includes('30 giorni') && p.testo.includes('fornitore')), r = {};
  const c = L.controllaTesto(d, [{ tipo: 'sostituisci', paragrafo: k + 1, cerca: 'fornitore', con: 'venditore' }, { tipo: 'sostituisci', paragrafo: k + 1, cerca: '30 giorni', con: '15 giorni' }, { tipo: 'inserisci', dopo: k + 1, paragrafi: [{ testo: 'Uno.' }, { testo: 'Due.' }] }, { tipo: 'inserisci', dopo: k + 1, paragrafi: [{ testo: 'Tre.' }] }, { tipo: 'elimina', paragrafo: k + 2 }, { tipo: 'commenta', paragrafo: k + 1, testo: 'materiale', commento: 'Quale?' }], 'porta a 15 giorni');
  c.buone.forEach((p, i) => { p.chi = `assistente-${i}`; });
  const primo = d.paragrafi[k].testo, di = () => doc().paragrafi.slice(k, k + 5).map((p) => p.testo);
  await scrivi(L.elencoTesto(c.buone.slice(0, 5)), true);
  r.prima = di();
  const attese = [primo.replace('fornitore', 'venditore'), primo.replace('30 giorni', '15 giorni')];
  r.accettata = await decidi(true, ['assistente-1']) > 0 && di()[0] === primo.replace('fornitore', 'venditore').replace('30 giorni', '15 giorni');
  r.rifiutata = await decidi(false, ['assistente-0']) > 0 && di()[0] === attese[1];
  r.ancora = await decidi(true, ['assistente-0']);
  await decidi(false, ['assistente-2']);
  r.senzaDue = di()[1] === 'Tre.';
  const passi = L.riaggancia(M, L.elencoTesto([c.buone[5]]));
  await scrivi(passi, true);
  r.commento = L.superati(M, L.elencoTesto([c.buone[5]])).length === 1;
  await decidi(true, ['assistente-3', 'assistente-4']);
  r.fine = mie();
  r.seguito = di()[1] === 'Tre.' && di()[2] !== d.paragrafi[k + 1].testo;
  return r;
});
esito(una.accettata && una.rifiutata && una.ancora === 0 && una.senzaDue && una.commento && una.fine === 0 && una.seguito, `proposte nello stesso punto, decise una per una: ${JSON.stringify(una)}`);

// ---------- dettato al cursore ----------
await apri('documento-ricco.docx');
const detta = await pagina.evaluate(async () => {
  const r = {}, di = (f) => L.gruppoInCoda(M, (fine) => L.scriviDettato(M, (prima) => L.dettato(f, prima), fine));
  const correggi = (pezzi, nuovi, chi) => L.gruppoInCoda(M, (fine) => L.correggiDettati(M, pezzi, nuovi, L.confronta, chi, fine));
  const d = doc(), k = d.paragrafi.findIndex((p) => p.testo.includes('30 giorni') && p.testo.includes('fornitore')), id = d.paragrafi[k].id;
  r.va = L.vaiA(M, id) && !L.conSelezione(M) && !L.vaiA(M, 'mai');
  const primo = d.paragrafi[k].testo, riga = (i = 0) => doc().paragrafi[k + i].testo;
  const a = await di('premessa'); r.inizio = riga() === `Premessa ${primo}`;
  await annulla(); r.unAnnulla = riga() === primo;
  const P = L.modelloTesto(M).GetAllParagraphs()[k]; P.MoveCursorToEndPos(false); P.Document_SetThisElementCurrent(true);
  const b = await di('la consegna avviene lunedi a capo il resto segue');
  r.due = [riga().slice(primo.length), riga(1)];
  const c = await correggi(b, ['La consegna avviene lunedì.', 'Il resto segue.'].map((t, i) => (i ? t : ` ${t}`)), '');
  r.corretto = [riga().slice(primo.length), riga(1)];
  await di('ancora una frase'); r.cursore = riga(1);
  const indietro = await correggi(c, b.map((x) => x.testo), ''); r.comEra = !!indietro && riga(1);
  await L.inCoda(M, () => new Promise((ok) => { L.applicaTesto(M, [{ tipo: 'testo', id: b[1].id, prima: riga(1), tratti: [{ da: 0, a: 2, nuovo: 'Un' }] }], false, ok); }));
  r.toccata = await correggi(indietro, ['x', 'y'], '');
  r.contesto = L.primaDi(M, b[1]).split('\n').length;
  return r;
});
esito(detta.va && detta.inizio && detta.unAnnulla && detta.contesto === 3, `dettato all'inizio di un paragrafo: maiuscola, spazio dopo, un Annulla: ${JSON.stringify(detta)}`);
esito(uguali(detta.due, [' La consegna avviene lunedi', 'Il resto segue']) && uguali(detta.corretto, [' La consegna avviene lunedì.', 'Il resto segue.']), 'la correzione cambia la frase dettata, anche su due paragrafi');
esito(detta.cursore === 'Il resto segue. Ancora una frase' && detta.comEra === 'Il resto segue Ancora una frase' && detta.toccata === null, 'dopo la correzione si riprende dalla fine; "Com\'era detto" torna indietro; una frase toccata a mano non si corregge');

esito(!esterne.size, 'nessuna chiamata verso l\'esterno');
await chiudi();
