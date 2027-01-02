// I PDF dentro l'app: aprire moduli, scansioni e file protetti, compilare a mano e con l'assistente (Claude simulato), firme, immagini, salvataggio.
// La traduzione in un altro file è in prova/modulo-traduci.mjs.
import fs from 'node:fs';
import { chiudi, esito, esterne, pagina, sito } from './sito.mjs';
import { apriPdf, aperto, campi, chiedi, foto, guasti, leggiPdf, partito, prepara } from './modulo-comune.mjs';

await prepara(pagina);

// ---------- aprire e compilare a mano ----------
await apriPdf(pagina, 'modulo.pdf');
esito(await pagina.evaluate(() => document.documentElement.dataset.app) === 'modulo' && await pagina.textContent('#stato') === 'Invariato', 'un PDF apre modulo, con la sua veste');
let c = await campi();
esito(c.length === 9 && c.find((x) => x.nome === 'trasporto').opzioni.join() === 'incluso,escluso' && c.find((x) => x.nome === 'regione').opzioni.join() === 'Lazio,Umbria,Toscana' && c.find((x) => x.nome === 'data').massimo === 10 && c.find((x) => x.nome === 'codice').fisso, `i campi, con scelte, limiti e sola lettura: ${c.map((x) => x.tipo)}`);
esito(await pagina.evaluate(() => M.document.querySelector('#slot-btn-tb-edit-mode').offsetWidth) === 0, 'Modifica PDF del motore non si vede');
const qui = (nome) => pagina.evaluate((n) => { const d = M.Asc.editor.getPDFDoc(), v = d.Viewer, w = d.widgets.filter((x) => x.GetFullName() === n).at(-1), [x0, y0, x1, y1] = w.GetRect(), r = M.document.getElementById('id_viewer').getBoundingClientRect(), o = attiva.cornice.getBoundingClientRect(), p = v.drawingPages[w.GetPage()], k = p.W / v.file.pages[w.GetPage()].W; return [o.x + r.x + (v.width - v.documentWidth) / 2 + p.X - v.scrollX + (x0 + x1) / 2 * k, o.y + r.y + p.Y - v.scrollY + (y0 + y1) / 2 * k]; }, nome);
// Un clic che cade mentre il motore ridisegna la pagina può perdersi: si aspetta che abbia finito, come fa una mano.
const fermo = () => pagina.waitForTimeout(80).then(() => pagina.waitForFunction(() => M.Asc.editor.getPDFDoc().Viewer.canInteract()));
const tocca = async (nome) => { await pagina.mouse.move(...await qui(nome)); await fermo(); await pagina.mouse.down(); await fermo(); await pagina.mouse.up(); await fermo(); };
await tocca('ragione_sociale');
await pagina.keyboard.type('Ditta Esempio', { delay: 80 });
await pagina.keyboard.press('Tab');
await pagina.keyboard.type('Terni', { delay: 80 });
await tocca('accetto');
await tocca('trasporto');
c = Object.fromEntries((await campi()).map((x) => [x.nome, x.valore]));
esito(c.ragione_sociale === 'Ditta Esempio' && c.citta === 'Terni' && c.accetto === true && c.trasporto === 'escluso' && await pagina.textContent('#stato') === 'Da salvare', `si compila toccando i campi: ${JSON.stringify(c)}`);

// ---------- con l'assistente ----------
await pagina.click('#apri-assistente');
esito(await pagina.textContent('.selezione') === 'Tutto il PDF' && await pagina.locator('#nel-testo').isHidden() && (await pagina.locator('.pronte button').allTextContents()).includes('Traduci in Word'), 'il pannello parla del PDF, con le sue richieste pronte');
await foto('modulo-compilato');
await chiedi('Importo 1.500,00, consegna il 5 marzo 2026, regione Umbria, trasporto incluso, giorno giovedì, togli l\'accettazione', 'Fatto. Manca solo la firma.', [
  { tipo: 'compila', campo: 3, valore: '1.500,00' }, { tipo: 'compila', campo: 4, valore: '05/03/2026' }, { tipo: 'compila', campo: 5, valore: 'Umbria' }, { tipo: 'compila', campo: 6, valore: false }, { tipo: 'compila', campo: 7, valore: 'incluso' },
  { tipo: 'compila', campo: 8, valore: 'altro' }, { tipo: 'compila', campo: 9, valore: 'Giovedì' }]);
const [allegato, testo] = partito().messages[0].content;
esito(allegato.type === 'document' && Buffer.from(allegato.source.data, 'base64').equals(fs.readFileSync('prova/file/modulo.pdf')) && testo.text.includes('[1|testo|pagina 1') && testo.text.includes('adesso: "Ditta Esempio"') && partito().stream, 'a Claude arrivano il PDF intero e i campi, con i valori di adesso');
const proposte = pagina.locator('.anteprima').last().locator('.proposta');
esito(await proposte.count() === 6 && (await proposte.nth(1).textContent()).includes('data (gg/mm/aaaa), pagina 1') && (await pagina.textContent('.scartate')).includes('campo 8 (codice): è in sola lettura') && (await campi())[2].valore === '', 'le proposte si vedono campo per campo; il PDF non cambia ancora');
await foto('modulo-proposte');
await pagina.click('text=Applica 6 proposte');
await pagina.waitForSelector('.annulla-qui');
const valori = async () => (await campi()).map((x) => x.valore).join('|');
esito(await valori() === 'Ditta Esempio|Terni|1.500,00|05/03/2026|Umbria|false|incluso|MF-7|Giovedì', `Applica compila tutto: ${await valori()}`);
await foto('modulo-applicato');
await pagina.click('.annulla-qui');
await pagina.waitForSelector('text=Applica 6 proposte');
esito(await valori() === 'Ditta Esempio|Terni|||Lazio|true|escluso|MF-7|Lunedì', `un solo Annulla riporta indietro tutto: ${await valori()}`);
await pagina.click('text=Applica 6 proposte');
await pagina.waitForSelector('.annulla-qui');
await pagina.click('text=Cosa parte');
esito((await pagina.textContent('dialog')).includes('Il PDF intero') && (await pagina.textContent('.cosa-parte')).includes('"Umbria"'), 'Cosa parte dice che va tutto il PDF');
await pagina.keyboard.press('Escape');
await pagina.click('#pannello button[aria-label="Chiudi l\'assistente"]');

// ---------- firme ----------
await pagina.click('#firma');
await pagina.click('dialog >> text=Inserisci');
esito((await pagina.locator('.avviso').allTextContents()).join() === 'Il riquadro è vuoto', 'una firma vuota non entra, e nessun falso avviso di versione nuova');
const r = await pagina.locator('.tela-firma').boundingBox();
await pagina.mouse.move(r.x + 60, r.y + 140); await pagina.mouse.down();
for (let i = 0; i <= 40; i++) await pagina.mouse.move(r.x + 60 + i * 6, r.y + 110 + 45 * Math.sin(i / 3));
await pagina.mouse.up();
await foto('modulo-firma-disegno');
await pagina.click('dialog >> text=Inserisci');
const oggetti = (n) => pagina.waitForFunction((k) => M.Asc.editor.getPDFDoc().drawings.length === k, n);
const dove = () => pagina.evaluate(() => { const x = M.Asc.editor.getPDFDoc().drawings.at(-1).spPr.xfrm; return [x.offX, x.offY, x.extX, x.extY]; });
await oggetti(1);
await pagina.waitForTimeout(400);
let d = await dove();
esito(Math.abs(d[2] - 56) < 1 && await pagina.evaluate(() => firmeSalvate().length === 1 && JSON.parse(localStorage.getItem('desk-firme')).length === 1), `la firma disegnata entra larga 56 mm e resta salvata: ${d.map(Math.round)}`);
// un clic altrove la lascia; riprenderla, trascinarla e ridimensionarla
const inPagina = (x, y) => pagina.evaluate(([mx, my]) => { const v = M.Asc.editor.getPDFDoc().Viewer, r = M.document.getElementById('id_viewer').getBoundingClientRect(), o = attiva.cornice.getBoundingClientRect(), i = M.Asc.editor.getPDFDoc().drawings.at(-1).GetPage(), p = v.drawingPages[i], k = p.W / v.file.pages[i].W * 72 / 25.4; return [o.x + r.x + (v.width - v.documentWidth) / 2 + p.X - v.scrollX + mx * k, o.y + r.y + p.Y - v.scrollY + my * k]; }, [x, y]);
const trascina = async (da, a) => { await pagina.mouse.move(...da); await pagina.mouse.down(); await pagina.mouse.move((da[0] + a[0]) / 2, (da[1] + a[1]) / 2, { steps: 4 }); await pagina.mouse.move(...a, { steps: 4 }); await pagina.mouse.up(); await pagina.waitForTimeout(300); };
await pagina.mouse.click(...await inPagina(190, 20));
await pagina.waitForTimeout(200);
await trascina(await inPagina(d[0] + d[2] / 2, d[1] + d[3] / 2), await inPagina(110, 145));
let e = await dove();
esito(Math.abs(e[0] + e[2] / 2 - 110) < 4 && Math.abs(e[1] + e[3] / 2 - 145) < 4, `si trascina sulla riga della firma: ${e.map(Math.round)}`);
await trascina(await inPagina(e[0] + e[2], e[1] + e[3]), await inPagina(e[0] + e[2] + 20, e[1] + e[3] + 20 * e[3] / e[2]));
const g = await dove();
esito(g[2] > e[2] + 8 && Math.abs(g[2] / g[3] - e[2] / e[3]) < 0.1, `dall'angolo si ridimensiona, con le stesse proporzioni: ${g.map(Math.round)}`);
// una seconda firma, da una foto su carta bianca
await pagina.click('#firma');
const foglietto = await pagina.evaluate(() => { const t = document.createElement('canvas'), x = t.getContext('2d'); t.width = 400; t.height = 300; x.fillStyle = 'rgb(236,234,230)'; x.fillRect(0, 0, 400, 300); x.strokeStyle = 'rgb(20,30,90)'; x.lineWidth = 6; x.beginPath(); x.moveTo(100, 200); x.lineTo(180, 100); x.lineTo(300, 190); x.stroke(); return t.toDataURL('image/png').split(',')[1]; });
const scegli = async (tocca, file) => { const [f] = await Promise.all([pagina.waitForEvent('filechooser'), tocca()]); await f.setFiles(file); };
await scegli(() => pagina.click('dialog >> text=Importa PNG'), [{ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(foglietto, 'base64') }]);
await pagina.waitForSelector('.voce-firma >> nth=1');
const seconda = await pagina.evaluate(async () => { const f = firmeSalvate()[1], i = new Image(); i.src = f.dati; await i.decode(); const t = document.createElement('canvas'), x = t.getContext('2d'); t.width = f.w; t.height = f.h; x.drawImage(i, 0, 0); return [f.w, f.h, x.getImageData(2, 2, 1, 1).data[3]]; });
esito(seconda[0] < 220 && seconda[1] < 120 && seconda[2] === 0, `da una foto: senza bordi e con il fondo trasparente: ${seconda}`);
await pagina.waitForTimeout(300);
await foto('modulo-firme');
const [scaricata] = await Promise.all([pagina.waitForEvent('download'), pagina.click('button[aria-label="Scarica la firma 2 in PNG"]')]);
esito(scaricata.suggestedFilename() === 'firma-2.png' && fs.readFileSync(await scaricata.path()).subarray(1, 4).toString() === 'PNG', 'ogni firma si scarica in PNG');
await pagina.click('button[aria-label="Inserisci la firma 2"]');
await oggetti(2);
await pagina.waitForTimeout(300);
await pagina.evaluate(() => annulla());
await oggetti(1);
esito(true, 'si sceglie quale inserire, e Annulla la toglie');
await pagina.click('#firma');
await pagina.click('button[aria-label="Elimina la firma 2"]');
await pagina.click('dialog >> nth=-1 >> text=Elimina >> nth=-1');
await pagina.waitForFunction(() => firmeSalvate().length === 1);
await pagina.keyboard.press('Escape');

// ---------- un'immagine qualsiasi ----------
await pagina.click('#altro');
esito((await pagina.locator('dialog .btn').allTextContents()).join() === 'Inserisci una firma,Inserisci un\'immagine,Traduci in Word, Excel o PowerPoint,Sposta in un\'altra finestra', 'menu Altro di un PDF');
await scegli(() => pagina.click('#menu-immagine'), [{ name: 'logo.png', mimeType: 'image/png', buffer: fs.readFileSync('app/icone/icona-192.png') }]);
await oggetti(2);
d = await dove();
esito(Math.abs(d[2] - 84) < 1 && Math.abs(d[2] - d[3]) < 1, `un'immagine entra larga il 40% della pagina: ${d.map(Math.round)}`);

// ---------- salvare ----------
await pagina.waitForTimeout(300);   // il motore annuncia una modifica con un attimo di ritardo
await pagina.keyboard.press('Control+s');
await pagina.waitForFunction(() => document.getElementById('stato').textContent.startsWith('Salvato alle'));
const salvato = await pagina.evaluate(async () => [...new Uint8Array(await (await F.handle.getFile()).arrayBuffer())]);
const l = leggiPdf(Buffer.from(salvato));
esito(l.campi.ragione_sociale === 'Ditta Esempio' && l.campi.importo === '1.500,00' && l.campi.trasporto === '/incluso' && l.campi.accetto === '/Off' && /^(Umbria|UMB)$/.test(l.campi.regione) && l.campi.giorno === 'Giovedì', `il PDF salvato, letto da un altro programma, ha i valori: ${JSON.stringify(l.campi)}`);
esito(l.testo[0].includes('Richiesta di fornitura') && l.testo[1].includes('1.234,50') && l.immagini[0] === 2, `il testo resta testo, e le due immagini ci sono: ${l.immagini}`);
await apriPdf(pagina, 'scansione.pdf');
esito(await pagina.evaluate(async () => { const m = (await logica()).moduloPdf(M, 'x'); return m.campi.length === 0 && m.pagine.join() === ''; }), 'una scansione si apre: nessun campo, nessun testo');
const autore = await pagina.evaluate(async () => { const e = M.Asc.editor, d = e.getPDFDoc(); e.AddFreeTextAnnot(0); while (!d.annots.length) await new Promise((ok) => setTimeout(ok, 50)); const a = d.annots.at(-1).GetAuthor(); annulla(); return a; });
await pagina.waitForFunction(() => !M.Asc.editor.getPDFDoc().annots.length);
esito(autore === 'Autore', `un commento porta il nome scelto nelle Impostazioni: ${autore}`);
// Ciò che non è sul disco resta "Da salvare", anche dopo un po' e con un Annulla.
const quadretto = () => pagina.evaluate(async () => { const t = document.createElement('canvas'); t.width = t.height = 40; t.getContext('2d').fillRect(0, 0, 40, 40); await mettiNellaPagina(attiva, { dati: t.toDataURL(), w: 40, h: 40 }, 0.2, Infinity, 'Prova'); });
await quadretto();
await pagina.waitForTimeout(3500);
await quadretto();
await oggetti(2);
await pagina.waitForTimeout(400);
await pagina.evaluate(() => annulla());
await oggetti(1);
await pagina.waitForTimeout(600);
esito(await pagina.textContent('#stato') === 'Da salvare', 'con una modifica mai salvata, dopo un Annulla resta Da salvare');
await pagina.evaluate(() => annulla());
await oggetti(0);
await pagina.evaluate(() => { location.hash = ''; });
await pagina.click('.recente >> text=modulo.pdf');
await aperto(pagina, 'modulo.pdf');
esito((await valori()).startsWith('Ditta Esempio|Terni|1.500,00'), 'riaprendolo i campi sono compilati');

// ---------- protetto da password, e file sbagliati ----------
await apriPdf(pagina, 'protetto.pdf', false);
await pagina.fill('#password-pdf', 'sbagliata');
await pagina.keyboard.press('Enter');
await pagina.waitForSelector('dialog >> text=non è quella giusta');
await foto('modulo-password');
await pagina.fill('#password-pdf', 'prova');
await pagina.keyboard.press('Enter');
await aperto(pagina, 'protetto.pdf');
esito((await campi()).length === 9, 'un PDF protetto chiede la password, e la richiede se è sbagliata');
const invio = await pagina.evaluate(async () => { const i = await daInviare(attiva, 'x'); return [!!i.pdf, i.visti.fuori, i.testo.includes('--- pagina 2 ---')]; });
esito(!invio[0] && invio[1].startsWith('Il PDF è protetto') && invio[2], 'a Claude di un PDF protetto va solo il testo, e lo si dice');
await apriPdf(pagina, 'protetto.pdf', false);
await pagina.click('dialog >> text=Annulla');
await pagina.waitForSelector('dialog >> text=serve la password');
await pagina.keyboard.press('Escape');
await pagina.waitForFunction(() => !history.state?.finestra);
await pagina.evaluate(() => { apriByte({ nome: 'falso.pdf', bytes: new TextEncoder().encode('ciao') }); });
await pagina.waitForSelector('dialog >> text=Non è un PDF');
await pagina.keyboard.press('Escape');
esito(true, 'rinunciando alla password, o con un file che non è un PDF, lo si dice');

esito(!guasti.length, `nessun errore nella pagina ${guasti.join('\n')}`);
esito([...esterne].every((u) => u.startsWith('https://api.anthropic.com')), 'niente dalla rete');
await chiudi();
