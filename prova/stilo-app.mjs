// I documenti dentro l'app: file nuovo, menu Altro, PDF, .docm, due finestre, assistente con e senza "Mostra nel testo", salvataggio con proposte.
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { chiudi, contesto, esito, esterne, nuovaPagina, pagina, sito } from './sito.mjs';

const CHIAVE = 'sk-ant-prova-0123456789', guasti = [];
const prepara = async (p) => {
  p.setDefaultTimeout(Number(process.env.ATTESA) || 20000);
  p.on('pageerror', (e) => guasti.push(e.stack));
  await p.addInitScript(() => { try { sessionStorage.setItem('desk-visto', '1'); } catch { /* cornice */ } });
};
process.on('exit', () => guasti.length && console.log('guasti:', guasti.join(' | ')));
const aperto = (p, nome) => p.waitForFunction((n) => F && F.nome === n && M && !occupato, nome);
// Un vero file del browser (OPFS), come se fosse scelto dal disco.
const apri = async (p, nome, aspetta = true) => {
  await p.evaluate(async ([n, b64]) => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle(n, { create: true });
    if (!(await h.getFile()).size) { const w = await h.createWritable(); await w.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); await w.close(); }
    for (const f of ['requestPermission', 'queryPermission']) FileSystemFileHandle.prototype[f] ??= async () => 'granted';
    apriHandle(h);
  }, [nome, fs.readFileSync(`prova/file/${nome}`).toString('base64')]);
  if (aspetta) await aperto(p, nome);
};
const suDisco = async (p, nome) => Buffer.from(unzipSync(Buffer.from(await p.evaluate(async (n) => [...new Uint8Array(await (await (await (await navigator.storage.getDirectory()).getFileHandle(n)).getFile()).arrayBuffer())], nome)))['word/document.xml']).toString();
const riga = (i) => pagina.evaluate(async (n) => (await logica()).documento(M, 'x').paragrafi[n - 1].testo, i);
// Numeri dei paragrafi: la vista comincia dall'intestazione della pagina.
const numeri = (inizio) => pagina.evaluate(async (t) => (await logica()).documento(M, 'x').paragrafi.flatMap((p, i) => (p.testo.startsWith(t) ? [i + 1] : [])), inizio);
const mie = () => pagina.evaluate(async () => (await logica()).revisioni(M).filter((r) => r.get_UserName() === 'Assistente').length);
const proposte = () => pagina.locator('.anteprima').last().locator('.proposta');
// Ciò che si vede della pagina: cambia solo se il motore ridisegna.
const aSchermo = async () => { await pagina.waitForTimeout(400); return (await pagina.screenshot({ clip: { x: 220, y: 300, width: 590, height: 200 }, caret: 'initial' })).toString('base64'); };
const ferma = (p = pagina) => p.waitForFunction(() => !document.querySelector('dialog') && !history.state?.finestra);
const scegli = async (testo, p = pagina) => { await p.click(`dialog >> text=${testo}`); await ferma(p); };
const altro = async (voce) => { await pagina.click('#altro'); await pagina.click(`#menu-${voce}`); };
const foto = async (n, p = pagina) => { if (process.env.FOTO) { await p.waitForTimeout(600); await p.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };

// Claude simulato: risponde con le operazioni messe in "risposta"; tiene da parte ciò che è partito.
let risposta, partito;
await contesto.route('https://api.anthropic.com/**', (r) => {
  partito = r.request().postDataJSON();
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'tool_use', id: 't', name: 'proponi_operazioni', input: risposta }] }) });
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
await pagina.evaluate((k) => localStorage.setItem('desk-chiave', k), CHIAVE);
await pagina.reload();
esito(await pagina.title() === 'desk' && await pagina.evaluate(() => chiaveClaude()) === CHIAVE, 'a schermo il nome è desk, e la chiave salvata con il nome di prima c\'è ancora');

// ---------- documento nuovo, menu, PDF ----------
await pagina.click('#nuovo-testo');
await aperto(pagina, 'Documento nuovo.docx');
esito(await pagina.evaluate(async () => (await logica()).documento(M, 'x').stili.length) >= 6, 'Documento nuovo si apre, con i suoi stili');
await pagina.click('#chiudi-file');
await pagina.waitForFunction(() => !F && location.hash === '');
esito(await pagina.locator('.cornice').count() === 0, 'Chiudi il documento torna all\'Inizio e spegne la cornice');
await apri(pagina, 'documento-ricco.docx');
await pagina.click('#altro');
esito(JSON.stringify(await pagina.locator('.menu button').allTextContents()) === JSON.stringify(['Esporta in PDF', 'Confronta con un\'altra versione', 'Sposta in un\'altra finestra']), 'menu Altro su schermo largo: Chiudi sta in barra');
await foto('menu');
const [pdf] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#menu-pdf')]);
esito(pdf.suggestedFilename() === 'documento-ricco.pdf' && fs.readFileSync(await pdf.path()).subarray(0, 5).toString() === '%PDF-', 'Esporta in PDF scarica un PDF');
await pagina.waitForFunction(() => !occupato);
await pagina.evaluate(() => conMotore(attiva, (e) => { const d = e.WordControl.m_oLogicDocument; d.MoveCursorToStartPos(); d.EnterText('X'); }));
await pagina.waitForFunction(() => F.modificato);
await Promise.all([pagina.waitForEvent('download'), altro('pdf')]);
await pagina.waitForFunction(() => !occupato);
await pagina.waitForTimeout(300);
esito(await pagina.textContent('#stato') === 'Da salvare', 'dopo un PDF le modifiche restano da salvare');
await pagina.click('#annulla');

// ---------- assistente, proposte solo nel pannello ----------
await pagina.click('#apri-assistente');
esito(await pagina.textContent('.selezione') === 'Tutto il documento' && await pagina.textContent('.su-file') === 'su documento-ricco.docx', 'senza selezione la richiesta vale per tutto il documento');
await pagina.click('.pronte >> text=Accorcia');
esito((await pagina.inputValue('#richiesta')).startsWith('Accorcia il testo'), 'una richiesta pronta riempie la casella');
const [primo, secondo, terzo] = await numeri('Il fornitore'), ATTESO = (await riga(primo)).replace('30 giorni', '15 giorni');
await chiedi('Porta la consegna a 15 giorni nella sezione 1', `Ho cambiato il termine al paragrafo [${primo}].`, [
  { tipo: 'sostituisci', paragrafo: primo, cerca: '30 giorni', con: '15 giorni' }, { tipo: 'elimina', paragrafo: primo + 1 }, { tipo: 'commenta', paragrafo: primo - 1, commento: 'Da verificare' }]);
esito(partito.tools[0].input_schema.properties.operazioni.items.properties.paragrafo && partito.messages[0].content.includes(`[${primo}|`) && partito.messages[0].content.endsWith('nella sezione 1'), 'a Claude arrivano paragrafi numerati e lo strumento dei documenti');
esito(await proposte().count() === 3 && await proposte().first().locator('del').textContent() === '30' && await proposte().first().locator('ins').textContent() === '15', 'tre proposte: il tolto barrato, il nuovo sottolineato');
esito(await mie() === 0 && (await riga(primo)).includes('30 giorni'), 'con "Mostra nel testo" spento il documento non cambia');
await foto('proposte-pannello');
await proposte().nth(1).locator('input').uncheck();
await pagina.click('text=Applica 2 proposte');
await pagina.waitForSelector('.annulla-qui');
esito(await riga(primo) === ATTESO && await mie() === 0 && (await riga(primo + 1)).startsWith('Dettagli'), 'Applica scrive solo le spuntate, senza revisioni');
await pagina.click('.annulla-qui');
await pagina.waitForSelector('text=Applica 2 proposte');
esito((await riga(primo)).includes('30 giorni'), 'un solo Annulla le riporta indietro, e tornano da decidere');
await pagina.click('.vai');
await pagina.waitForTimeout(300);
esito(await pagina.evaluate(async (n) => { const L = await logica(); return L.modelloTesto(M).GetCurrentParagraph().GetId() === L.documento(M, 'x').paragrafi[n - 1].id; }, primo), 'il rimando fra parentesi quadre porta al suo paragrafo');

// ---------- Mostra nel testo ----------
const senza = await aSchermo();
await pagina.click('#nel-testo');
await pagina.waitForFunction(() => attiva.risposte[0].proposte.filter((p) => p.stato === 'testo').length >= 2);
esito(await mie() > 0 && (await proposte().locator('button').allTextContents()).includes('Accetta'), 'accendendo "Mostra nel testo" le proposte entrano nel documento come revisioni');
esito(await aSchermo() !== senza, 'e si vedono subito nella pagina');
await foto('proposte-testo');
await proposte().nth(0).locator('text=Accetta').click();
await pagina.waitForFunction(() => attiva.risposte[0].proposte[0].stato === 'si');
esito(await riga(primo) === ATTESO && await mie() > 0, 'se ne accetta una sola: le altre restano in sospeso');
await pagina.click('#nel-testo');
await pagina.waitForFunction(() => attiva.risposte[0].proposte[1].stato === 'attesa');
esito(await mie() === 0 && (await riga(primo + 1)).startsWith('Dettagli'), 'spegnendolo escono dal testo e restano nel pannello');
await pagina.click('#nel-testo');
await pagina.waitForFunction(() => attiva.risposte[0].proposte[1].stato === 'testo');
await pagina.click('text=Rifiuta tutte');
await pagina.waitForFunction(() => attiva.risposte[0].proposte.every((p) => p.stato === 'si' || p.stato === 'no'));
esito(await mie() === 0 && (await riga(primo + 1)).startsWith('Dettagli'), 'Rifiuta tutte lascia il testo com\'era');

// ---------- salvare con proposte nel testo ----------
await chiedi('Porta la consegna a 20 giorni nella sezione 2', '', [{ tipo: 'sostituisci', paragrafo: secondo, cerca: '30 giorni', con: '20 giorni' }]);
await pagina.waitForFunction(() => attiva.risposte.at(-1).proposte[0].stato === 'testo');
await pagina.click('#salva');
esito((await pagina.textContent('dialog')).includes('in sospeso'), 'salvando con proposte nel testo si chiede che cosa farne');
await foto('salva-proposte');
await scegli('Lasciale');
await pagina.waitForFunction(() => F.salvato && !occupato);
const lasciato = await suDisco(pagina, 'documento-ricco.docx');
esito(/<w:ins [^>]*w:author="Assistente"/.test(lasciato) && /<w:del [^>]*w:author="Assistente"/.test(lasciato), 'lasciate, nel file sono revisioni dell\'Assistente');
await proposte().nth(0).locator('text=Accetta').click();
await pagina.waitForFunction(() => attiva.risposte.at(-1).proposte[0].stato === 'si' && F.modificato);
await pagina.click('#salva');
await pagina.waitForFunction(() => !F.modificato && !occupato);
esito(!(await suDisco(pagina, 'documento-ricco.docx')).includes('w:author="Assistente"'), 'accettate, il file non ne ha più');
// il testo cambia dopo la proposta
await pagina.click('#nel-testo');
await pagina.waitForFunction(() => !P.nelTesto);
await chiedi('Porta la consegna a 10 giorni nella sezione 3', '', [{ tipo: 'sostituisci', paragrafo: terzo, cerca: '30 giorni', con: '10 giorni' }]);
await pagina.evaluate(async (n) => { const L = await logica(); await L.inCoda(M, () => L.vaiA(M, L.documento(M, 'x').paragrafi[n - 1].id)); await conMotore(attiva, (e) => e.WordControl.m_oLogicDocument.EnterText('ZZ ')); }, terzo);
await pagina.click('text=Applica 1 proposta');
await pagina.waitForSelector('text=Da rivedere');
esito(!(await riga(terzo)).includes('10 giorni'), 'se il paragrafo è cambiato nel frattempo la proposta non si applica');

// ---------- nome nelle revisioni ----------
esito(await pagina.evaluate(() => M.Asc.editor.DocInfo.get_UserInfo().get_FullName()) === 'Autore', 'senza un nome, le revisioni sono di "Autore"');
await pagina.evaluate(() => { location.hash = '#impostazioni'; });
await pagina.click('#documenti > summary');
await pagina.fill('input[name=firma]', 'Ufficio tecnico');
await pagina.press('input[name=firma]', 'Tab');
await pagina.waitForFunction(() => M.Asc.editor.DocInfo.get_UserInfo().get_FullName() === 'Ufficio tecnico');
esito(await pagina.evaluate(() => JSON.parse(localStorage.getItem('desk-preferenze')).firma) === 'Ufficio tecnico', 'il nome si cambia nelle Impostazioni, vale subito e si ricorda');

// ---------- due finestre ----------
await pagina.evaluate(() => { location.hash = '#foglio'; });
await pagina.click('#salva');
await pagina.waitForFunction(() => !F.modificato && !occupato);
const due = await nuovaPagina();
await prepara(due);
await due.goto(sito);
await apri(due, 'documento-ricco.docx', false);
await due.waitForSelector('dialog');
esito((await due.textContent('dialog')).includes('già aperto in un\'altra finestra'), 'lo stesso file in due finestre: l\'app lo dice');
await scegli('Mostra dov\'è', due);
await pagina.waitForSelector('text=È qui: documento-ricco.docx');
esito(await due.evaluate(() => !F), 'Mostra dov\'è avvisa la finestra che lo tiene');
await apri(due, 'documento-ricco.docx', false);
await scegli('Apri in sola lettura', due);
await aperto(due, 'documento-ricco.docx');
esito(await due.textContent('#stato') === 'Sola lettura' && await due.locator('#salva, #annulla').count() === 0 && await due.evaluate(() => M.Asc.editor.isViewMode || M.Asc.editor.restrictions !== 0), 'oppure si apre in sola lettura, senza Salva');
await apri(due, 'documento-ricco.docx', false);
await due.waitForSelector('dialog');
esito((await due.textContent('dialog')).includes('già aperto'), 'riaprendolo da lì si chiede di nuovo: non diventa modificabile di nascosto');
await due.close();
const [tre] = await Promise.all([contesto.waitForEvent('page'), altro('finestra')]);
await prepara(tre);
await tre.evaluate(() => { for (const f of ['requestPermission', 'queryPermission']) FileSystemFileHandle.prototype[f] ??= async () => 'granted'; });
if (await tre.evaluate(() => !F && !document.querySelector('dialog') && !occupato)) await tre.waitForTimeout(1500);
if (await tre.locator('dialog').count()) await scegli('Apri il file', tre);
await aperto(tre, 'documento-ricco.docx');
esito(await tre.evaluate(() => !F.lettura) && await pagina.evaluate(() => !F), 'Sposta in un\'altra finestra: là si modifica, qui si chiude');
await tre.close();

// ---------- .docm ----------
await apri(pagina, 'macro-documento.docm');
esito(await pagina.textContent('#stato') === 'Sola lettura' && (await pagina.textContent('#striscia')).includes('si legge soltanto') && await pagina.locator('#salva').count() === 0, 'un .docm si legge soltanto, e lo si dice');
await pagina.keyboard.press('Control+s');
esito(await pagina.evaluate(() => salvaScheda()) === false, 'e non si salva nemmeno con Ctrl+S');
await foto('sola-lettura');

// ---------- telefono ----------
const telefono = await contesto.browser().newContext({ viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
const t = await telefono.newPage();
await prepara(t);
await t.goto(sito);
await apri(t, 'documento-ricco.docx');
await t.click('#altro');
esito((await t.locator('.menu button').allTextContents()).join() === 'Annulla,Ripeti,Esporta in PDF,Confronta con un\'altra versione,Impostazioni,Chiudi il documento' && await t.isHidden('#ingranaggio'), 'telefono: Annulla, Ripeti e Impostazioni stanno nel menu Altro');
await foto('telefono-menu', t);
await t.keyboard.press('Escape');
await ferma(t);
await t.click('#apri-assistente');
await t.evaluate(() => mostraNelTesto(true));
await t.evaluate(async (n) => { const s = attiva, i = await daInviare(s, 'Porta a 15 giorni'); await mostraRisposta({ messaggio: 'Fatto in [' + n + '].', operazioni: [{ tipo: 'sostituisci', paragrafo: n, cerca: '30 giorni', con: '15 giorni' }, { tipo: 'riscrivi', paragrafo: n + 1, testo: 'Dettagli della prima parte' }] }, s, i); }, primo);
await foto('telefono-proposte', t);
const piccoli = await t.evaluate(() => [...document.querySelectorAll('#pannello button, .barra button, #ascolto button')].filter((b) => b.offsetParent && !b.matches('.vai')).map((b) => [b.textContent || b.getAttribute('aria-label'), b.getBoundingClientRect()]).filter(([, r]) => r.width < 44 || r.height < 44).map(([n]) => n));
esito(!piccoli.length && await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `telefono: bersagli di 44 pixel, nessuno scorrimento laterale${piccoli.length ? `: ${piccoli}` : ''}`);
await apri(t, 'prova-1-ricco.xlsx');
await t.waitForFunction(() => document.querySelectorAll('.cornice').length === 1);
esito(await t.evaluate(() => schede[0].risposte[0].proposte.every((p) => p.stato === 'rivedere') && !schede[0].F.modificato === false), 'telefono: passando al foglio le proposte in sospeso escono dal testo e si chiudono');

esito(!guasti.length, `nessun errore nella pagina${guasti.length ? `: ${guasti.join(' | ')}` : ''}`);
esito([...esterne].every((u) => u.startsWith('https://api.anthropic.com/')), `nessuna chiamata verso l'esterno, salvo Claude${esterne.size ? `: ${[...esterne].join(' ')}` : ''}`);
await chiudi();
