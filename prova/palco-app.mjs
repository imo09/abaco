// Le presentazioni dentro l'app: file nuovo, assistente con Claude simulato, salvataggio, PDF, .ppt, presentare a schermo intero, tre schede, telefono.
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { chiudi, contesto, esito, esterne, pagina, sito } from './sito.mjs';

const guasti = [];
const prepara = async (p) => {
  p.setDefaultTimeout(Number(process.env.ATTESA) || 20000);
  p.on('pageerror', (e) => guasti.push(e.stack));
  await p.addInitScript(() => { try { sessionStorage.setItem('desk-visto', '1'); } catch { /* cornice */ } });
};
const aperto = (p, nome) => p.waitForFunction((n) => F && F.nome === n && M && !occupato, nome);
// Un vero file del browser (OPFS), come se fosse scelto dal disco.
const apri = async (p, nome, aspetta = true) => {
  await p.evaluate(async ([n, b64]) => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle(n, { create: true }), w = await h.createWritable();
    await w.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); await w.close();
    for (const f of ['requestPermission', 'queryPermission']) FileSystemFileHandle.prototype[f] ??= async () => 'granted';
    apriHandle(h);
  }, [nome, fs.readFileSync(`prova/file/${nome}`).toString('base64')]);
  if (aspetta) await aperto(p, nome);
};
const suDisco = async (nome) => unzipSync(Buffer.from(await pagina.evaluate(async (n) => [...new Uint8Array(await (await (await (await navigator.storage.getDirectory()).getFileHandle(n)).getFile()).arrayBuffer())], nome)));
const com = () => pagina.evaluate(async () => { const d = (await logica()).presentazione(M, 'x'); return { titoli: d.diapositive.map((s) => s.titolo), testi: d.paragrafi.map((p) => p.testo), note: d.diapositive.map((s) => s.note), vista: d.vista }; });
const proposte = () => pagina.locator('.anteprima').last().locator('.proposta');
const foto = async (n, p = pagina) => { if (process.env.FOTO) { await p.waitForTimeout(700); await p.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };

// Claude simulato: risponde con le operazioni messe in "risposta"; tiene da parte ciò che è partito.
let risposta, partito;
await contesto.route('https://api.anthropic.com/**', (r) => {
  partito = r.request().postDataJSON();
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'proponi_operazioni', input: risposta }] }) });
});
const chiedi = async (domanda, messaggio, operazioni) => {
  const prima = await pagina.locator('.voce').count();
  risposta = { messaggio, operazioni };
  await pagina.fill('#richiesta', domanda);
  await pagina.press('#richiesta', 'Enter');
  await pagina.waitForFunction((n) => !inCorso && document.querySelectorAll('.voce').length >= n + 2, prima);
  await pagina.waitForTimeout(100);
};

await prepara(pagina);
await pagina.goto(sito);
await pagina.evaluate(() => localStorage.setItem('desk-chiave', 'sk-ant-prova-0123456789'));
await pagina.reload();

// ---------- presentazione nuova ----------
await pagina.click('#nuovo-slide');
await aperto(pagina, 'Presentazione nuova.pptx');
esito(await pagina.evaluate(() => document.documentElement.dataset.app) === 'palco' && await pagina.textContent('#titolo') === 'Presentazione nuova.pptx', 'Nuova apre palco, con la sua veste');
const nuova = await pagina.evaluate(async () => { const d = (await logica()).presentazione(M, 'x'); return [d.diapositive.length, d.layout.map((l) => l.nome).join()]; });
esito(nuova[0] === 1 && nuova[1] === 'Titolo,Titolo e contenuto,Intestazione sezione,Due contenuti,Solo titolo,Vuota', `una diapositiva, con i layout in italiano: ${nuova}`);
await pagina.click('#apri-assistente');
esito(await pagina.textContent('.selezione') === 'Tutta la presentazione' && await pagina.locator('#nel-testo').isHidden(), 'senza selezione si chiede su tutta la presentazione; "Mostra nel testo" non c\'è');
esito(await pagina.evaluate(() => M.Asc.editor.WordControl.splitters[0].position > 0), 'l\'elenco delle diapositive si vede');
await foto('palco-nuova');
await pagina.click('.pronte >> text=Crea una scaletta');
esito((await pagina.inputValue('#richiesta')).startsWith('Crea le diapositive'), 'una richiesta pronta riempie la casella');
await chiedi('Crea due diapositive sulla riunione di avvio', 'Ecco la scaletta.', [
  { tipo: 'riscrivi', paragrafo: 1, testo: 'Riunione di avvio' },
  { tipo: 'nuova_diapositiva', dopo: 1, titolo: 'Temi', riquadri: [[{ testo: 'Tempi' }, { testo: 'consegna', livello: 2 }, { testo: 'Ruoli' }]], note: 'Presentare i partecipanti.' },
  { tipo: 'nuova_diapositiva', dopo: 1, layout: 'Due contenuti', titolo: 'Prossimi passi', riquadri: [[{ testo: 'Oggi' }], [{ testo: 'Domani' }]] }]);
esito(partito.tools[0].input_schema.properties.operazioni.items.properties.riquadri && partito.messages[0].content.includes('"Due contenuti" (titolo, 2 riquadri di testo)'), 'a Claude arrivano i layout e lo strumento delle presentazioni');
esito(await proposte().count() === 3 && (await proposte().nth(1).textContent()).includes('Nuova diapositiva dopo la 1') && (await proposte().nth(1).textContent()).includes('Note: Presentare i partecipanti.') && (await com()).titoli.length === 1, 'le proposte si vedono nel pannello, e la presentazione non cambia');
await foto('palco-proposte');
await pagina.click('text=Applica 3 proposte');
await pagina.waitForSelector('.annulla-qui');
let c = await com();
esito(c.titoli.join() === 'Riunione di avvio,Temi,Prossimi passi' && c.note[1] === 'Presentare i partecipanti.' && c.vista === 2 && await pagina.evaluate(() => F.modificato), 'Applica scrive tutto e mostra la prima diapositiva nuova');
await foto('palco-applicate');
await pagina.click('.annulla-qui');
await pagina.waitForSelector('text=Applica 3 proposte');
esito((await com()).titoli.length === 1, 'un solo Annulla riporta indietro tutto');
await pagina.click('text=Applica 3 proposte');
await pagina.waitForSelector('.annulla-qui');
await pagina.click('#chiudi-file');
await pagina.click('dialog >> text=/Non salvare|Chiudi senza/');
await pagina.waitForFunction(() => !F && location.hash === '' && !document.querySelector('dialog'));

// ---------- file dal disco: rimandi, selezione, rivedere ----------
await apri(pagina, 'presentazione-ricca.pptx');
if (!await pagina.isVisible('#richiesta')) await pagina.click('#apri-assistente');
await chiedi('Porta la consegna a 15 giorni', 'Cambiato in [4], alla diapositiva [D3] non c\'è altro.', [{ tipo: 'sostituisci', paragrafo: 4, cerca: '30 giorni', con: '15 giorni' }, { tipo: 'note', diapositiva: 2, testo: 'Dirlo a voce.' }, { tipo: 'elimina_diapositiva', diapositiva: 9 }]);
esito(await proposte().count() === 2 && await proposte().first().locator('del').textContent() === '30' && (await pagina.textContent('.scartate')).includes('la diapositiva 9 non esiste'), 'il tolto barrato, e ciò che non esiste scartato');
await pagina.click('.vai >> text=[D3]');
await pagina.waitForFunction(() => M.Asc.editor.WordControl.m_oLogicDocument.CurPage === 2);
await pagina.click('.vai >> text=[4]');
await pagina.waitForFunction(() => M.Asc.editor.WordControl.m_oLogicDocument.CurPage === 1);
esito(true, 'i rimandi portano alla diapositiva e al paragrafo');
await foto('palco-ricca');
await pagina.evaluate(() => conMotore(attiva, (e) => e.WordControl.m_oLogicDocument.SelectAll()));
await pagina.waitForFunction(() => document.querySelector('.selezione').textContent.startsWith('Selezione')).catch(() => {});
esito(await pagina.textContent('.selezione') === 'Selezione: 5 paragrafi', 'scegliendo del testo la richiesta vale per quello');
await pagina.evaluate(async () => { const L = await logica(); await L.inCoda(M, () => L.vaiASlide(M, L.presentazione(M, 'x').paragrafi[3].id)); await conMotore(attiva, (e) => e.WordControl.m_oLogicDocument.EnterText('ZZ ')); });
await pagina.click('text=Applica 2 proposte');
await pagina.waitForSelector('text=Da rivedere: il contenuto è cambiato');
c = await com();
esito(c.testi[3].startsWith('ZZ Consegna entro 30') && c.note[1] === 'Dirlo a voce.', 'ciò che è cambiato nel frattempo non si applica, il resto sì');

// ---------- salvare, PDF, .ppt ----------
await pagina.keyboard.press('Control+s');
await pagina.waitForFunction(() => F.salvato && !F.modificato && !occupato);
const zip = await suDisco('presentazione-ricca.pptx'), xml = Object.entries(zip).filter(([k]) => /^ppt\/(slides|notesSlides)\/[^/]+\.xml$/.test(k)).map(([, v]) => Buffer.from(v).toString()).join('');
esito(xml.includes('Dirlo a voce.') && xml.includes('ZZ ') && Object.keys(zip).some((k) => k.startsWith('ppt/charts/')) && Object.keys(zip).some((k) => k.startsWith('ppt/media/')), 'Salva scrive sul file, con grafico e immagine al loro posto');
await pagina.click('#altro');
const [pdf] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#menu-pdf')]);
esito(pdf.suggestedFilename() === 'presentazione-ricca.pdf' && fs.readFileSync(await pdf.path()).subarray(0, 5).toString() === '%PDF-', 'Esporta in PDF scarica un PDF');
await pagina.waitForFunction(() => !occupato);

// ---------- presentare ----------
const cornice = () => pagina.frames().find((f) => f.url().includes('presentationeditor/main'));
await cornice().click('#slot-status-btn-preview button >> nth=0');
await pagina.waitForTimeout(1500);
const schermo = await pagina.evaluate(() => [!!document.fullscreenElement, M.Asc.editor.WordControl.DemonstrationManager.Mode]);
esito(schermo[0] && schermo[1], `il triangolo in basso a sinistra presenta a schermo intero: ${JSON.stringify(schermo)}`);
await foto('palco-presenta');
await pagina.keyboard.press('Escape');
await pagina.evaluate(() => document.fullscreenElement && document.exitFullscreen());
await pagina.waitForTimeout(500);

// ---------- tre app insieme ----------
await pagina.setViewportSize({ width: 1600, height: 900 });
await apri(pagina, 'documento-ricco.docx');
await apri(pagina, 'prova-1-ricco.xlsx');
esito((await pagina.locator('.linguetta b').allTextContents()).join() === 'palco,stilo,abaco', 'tre schede, una per app');
await pagina.click('#affianca');
await foto('palco-tre');
const visibili = () => pagina.locator('.cornice').evaluateAll((t) => t.map((x) => getComputedStyle(x).visibility).join());
esito(await visibili() === 'hidden,visible,visible', `Affianca mostra le due usate per ultime: ${await visibili()}`);
await pagina.locator('.linguetta').first().click();
esito(await visibili() === 'visible,hidden,visible' && await pagina.evaluate(() => attiva.tipo) === 'slide', `e la presentazione torna in vista toccandone la linguetta: ${await visibili()}`);
await foto('palco-affiancata');

// ---------- .ppt ----------
await pagina.click('#affianca');
await apri(pagina, 'presentazione-vecchia.ppt');
esito((await com()).titoli.join() === 'Relazione' && (await pagina.textContent('#striscia')).includes('Si salva come .pptx') && await pagina.locator('.linguetta').count() === 3, 'un .ppt si apre al posto della presentazione di prima, e si dice come si salva');
await pagina.evaluate(async () => { const L = await logica(); await L.inCoda(M, () => L.vaiASlide(M, L.presentazione(M, 'x').paragrafi[0].id)); await conMotore(attiva, (e) => e.WordControl.m_oLogicDocument.EnterText('XX ')); Object.defineProperty(window, 'showSaveFilePicker', { value: undefined }); });
await pagina.waitForFunction(() => F.modificato);
const [salvato] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#salva')]);
esito(salvato.suggestedFilename() === 'presentazione-vecchia.pptx' && Buffer.from(unzipSync(fs.readFileSync(await salvato.path()))['ppt/slides/slide1.xml']).toString().includes('XX '), 'un .ppt si salva come .pptx, in un altro file');

// ---------- telefono, tema scuro ----------
const telefono = await contesto.browser().newContext({ viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 }, hasTouch: true, isMobile: true, colorScheme: 'dark' });
const t = await telefono.newPage();
await prepara(t);
await t.goto(sito);
await foto('palco-telefono-inizio', t);
await apri(t, 'presentazione-ricca.pptx');
await foto('palco-telefono', t);
await t.click('#apri-assistente');
await t.evaluate(async () => { const s = attiva, i = await daInviare(s, 'Porta a 15 giorni'); await mostraRisposta({ messaggio: 'Fatto in [4].', operazioni: [{ tipo: 'sostituisci', paragrafo: 4, cerca: '30 giorni', con: '15 giorni' }, { tipo: 'nuova_diapositiva', dopo: 2, titolo: 'Passi', riquadri: [[{ testo: 'uno' }, { testo: 'due', livello: 2 }]] }] }, s, i); });
await foto('palco-telefono-proposte', t);
const piccoli = await t.evaluate(() => [...document.querySelectorAll('#pannello button, .barra button')].filter((b) => b.offsetParent && !b.matches('.vai')).map((b) => [b.textContent || b.getAttribute('aria-label'), b.getBoundingClientRect()]).filter(([, r]) => r.width < 44 || r.height < 44).map(([n]) => n));
esito(!piccoli.length && await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `telefono: bersagli di 44 pixel, nessuno scorrimento laterale${piccoli.length ? `: ${piccoli}` : ''}`);
await t.click('text=Applica 2 proposte');
await t.waitForSelector('.annulla-qui');
esito(await t.evaluate(async () => (await logica()).presentazione(M, 'x').diapositive.length) === 6, 'telefono: le proposte si applicano');

esito(!guasti.length, `nessun errore nella pagina${guasti.length ? `: ${guasti.join(' | ')}` : ''}`);
esito([...esterne].every((u) => u.startsWith('https://api.anthropic.com/')), `nessuna chiamata verso l'esterno, salvo Claude${esterne.size ? `: ${[...esterne].join(' ')}` : ''}`);
await chiudi();
