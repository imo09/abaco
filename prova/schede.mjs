// Foglio e documento insieme: schede, Affianca, salvataggio dell'uno e dell'altro, e una sola cornice viva su telefono.
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { chiudi, contesto, esito, esterne, pagina, sito } from './sito.mjs';

const guasti = [];
const prepara = async (p) => {
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => guasti.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('abaco-visto', '1'); } catch { /* cornice */ } });
  await p.goto(sito);
};
// Apre un file come se fosse scelto dal disco: un vero file del browser (OPFS), su cui poi si salva.
const apri = async (p, nome, bytes = fs.readFileSync(`prova/file/${nome}`)) => {
  await p.evaluate(async ([n, b64]) => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle(n, { create: true }), w = await h.createWritable();
    await w.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); await w.close();
    for (const f of ['requestPermission', 'queryPermission']) FileSystemFileHandle.prototype[f] ??= async () => 'granted';
    apriHandle(h);
  }, [nome, Buffer.from(bytes).toString('base64')]);
  await p.waitForFunction((n) => F && F.nome === n && M && !occupato, nome);
};
const suDisco = (p, nome) => p.evaluate(async (n) => [...new Uint8Array(await (await (await (await navigator.storage.getDirectory()).getFileHandle(n)).getFile()).arrayBuffer())], nome).then((x) => Buffer.from(x));
const xml = (b, parte) => Buffer.from(unzipSync(b)[parte]).toString();
const scriviTesto = (p, testo) => p.evaluate((t) => conMotore(schede.find((s) => s.tipo === 'testo'), (e) => { const d = e.WordControl.m_oLogicDocument; d.MoveCursorToStartPos(); d.EnterText(t); }), testo);
const inizioTesto = (p) => p.evaluate(() => { const s = schede.find((x) => x.tipo === 'testo'); return s.M && s.M.AscBuilder.Word.Api.GetDocument().GetElement(0).GetText().trim(); });
const cella = (p, k) => p.evaluate(async (k_) => { const s = schede.find((x) => x.tipo === 'foglio'); return (await logica()).libro(s.M, 'x').fogli.find((f) => f.nome === 'Parametri').celle(`${k_}:${k_}`).get(k_)?.valore; }, k);
const foto = async (p, n) => { if (process.env.FOTO) { await p.waitForTimeout(700); await p.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };

await prepara(pagina);
await pagina.setViewportSize({ width: 1600, height: 900 });

// ---------- il documento da solo ----------
await apri(pagina, 'documento-ricco.docx');
esito(await pagina.textContent('#stato') === 'Invariato' && await pagina.locator('.linguetta').count() === 0, 'un .docx si apre da solo, senza la riga delle schede');
esito(await pagina.isVisible('#apri-assistente') && await pagina.isDisabled('#annulla'), 'sul documento c\'è l\'assistente, e nulla da annullare');
await scriviTesto(pagina, 'PROVA ');
await pagina.waitForFunction(() => F.modificato && F.annullabile);
await pagina.click('#annulla');
await pagina.waitForFunction(() => F.ripetibile);
esito(await inizioTesto(pagina) === 'Relazione tecnica di prova', 'Annulla dalla barra toglie ciò che si è scritto');
await pagina.click('#ripeti');
await pagina.waitForFunction(() => F.annullabile);
esito(await inizioTesto(pagina) === 'PROVA Relazione tecnica di prova', 'Ripeti lo rimette');

// ---------- foglio e documento insieme ----------
await apri(pagina, 'prova-1-ricco.xlsx');
esito(JSON.stringify(await pagina.locator('.linguetta').evaluateAll((t) => t.map((x) => [x.querySelector('b').textContent, x.hasAttribute('aria-current'), !!x.querySelector('.da-salvare')]))) === JSON.stringify([['stilo', false, true], ['abaco', true, false]]), 'due schede: quella in vista, e il punto su quella da salvare');
esito(await inizioTesto(pagina) === 'PROVA Relazione tecnica di prova', 'aprendo il foglio il documento resta aperto, con le sue modifiche');
await foto(pagina, 'schede');
await pagina.evaluate(() => applicaOperazioni([{ foglio: 'Parametri', cella: 'B3', valore: 0.1 }]));
await pagina.waitForFunction(() => F.modificato);
await pagina.click('#affianca');
const posti = () => pagina.locator('.cornice').evaluateAll((t) => t.map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), getComputedStyle(x).visibility]; }));
esito(JSON.stringify(await posti()) === JSON.stringify([[0, 800, 'visible'], [800, 800, 'visible']]), `affiancati a metà: ${JSON.stringify(await posti())}`);
await foto(pagina, 'affiancati');
await pagina.mouse.click(400, 500);
esito(await pagina.evaluate(() => attiva.tipo) === 'testo' && await pagina.textContent('#titolo') === 'documento-ricco.docx', 'toccando il documento, barra e titolo seguono lui');
await pagina.keyboard.press('Control+s');
await pagina.waitForFunction(() => F.salvato && !occupato);
esito(xml(await suDisco(pagina, 'documento-ricco.docx'), 'word/document.xml').includes('PROVA '), 'Ctrl+S dentro il documento salva il documento');
esito(await pagina.evaluate(() => schede.find((s) => s.tipo === 'foglio').F.modificato), 'e il foglio resta da salvare');
// tutti e due insieme, senza aspettare
await scriviTesto(pagina, 'DUE ');
await pagina.waitForFunction(() => F.modificato);
const insieme = await pagina.evaluate(() => Promise.all(schede.map((s) => salvaScheda(s))));
esito(insieme.every(Boolean) && xml(await suDisco(pagina, 'documento-ricco.docx'), 'word/document.xml').includes('DUE ') && /<c r="B3"[^>]*><v>0\.10*1?<\/v>/.test(xml(await suDisco(pagina, 'prova-1-ricco.xlsx'), 'xl/worksheets/sheet1.xml')), 'foglio e documento salvati nello stesso momento');
if (process.env.USCITA) fs.writeFileSync(`${process.env.USCITA}/schede-documento.docx`, await suDisco(pagina, 'documento-ricco.docx'));

// ---------- divisorio ----------
await pagina.mouse.move(800, 600); await pagina.mouse.down(); await pagina.mouse.move(1000, 600, { steps: 5 }); await pagina.mouse.up();
esito((await posti())[1][0] === 1000, `il divisorio si trascina: ${JSON.stringify(await posti())}`);
await pagina.focus('#divisorio'); await pagina.keyboard.press('ArrowLeft');
esito(await pagina.evaluate(() => Number(localStorage.getItem('abaco-divisorio'))) === 60.5, 'e si sposta da tastiera; il posto si ricorda');
await pagina.setViewportSize({ width: 1100, height: 800 });
esito((await posti()).filter((x) => x[2] === 'visible').length === 1 && await pagina.locator('#affianca').count() === 0, 'sotto i 1.200 pixel se ne vede uno solo');
await pagina.setViewportSize({ width: 1600, height: 900 });

// ---------- assistente: un pannello solo, che segue il file in vista ----------
await pagina.click('.linguetta >> text=abaco');
await pagina.click('#apri-assistente');
esito(await pagina.isVisible('#pannello'), 'affiancati, l\'assistente si apre');
await pagina.evaluate(() => mostraRisposta({ messaggio: '', operazioni: [{ foglio: 'Parametri', cella: 'B3', valore: 0.05 }] }));
await pagina.evaluate(() => attivaScheda(schede.find((s) => s.tipo === 'testo')));
esito(await pagina.textContent('.su-file') === 'su documento-ricco.docx' && await pagina.locator('text=Applica 1 cella').count() === 0, 'passando al documento il pannello dice su quale file lavora, con il suo storico');
await pagina.evaluate(() => attivaScheda(schede.find((s) => s.tipo === 'foglio')));
await pagina.click('text=Applica 1 cella');
await pagina.waitForSelector('text=Applicato: 1 cella');
esito(await cella(pagina, 'B3') === 0.05 && await pagina.evaluate(() => attiva.tipo) === 'foglio', 'tornando al foglio la proposta è ancora lì, e si applica');
await pagina.click('#affianca');
await pagina.click('.linguetta >> text=stilo');
esito(await pagina.isVisible('#pannello') && (await pagina.textContent('.selezione')).startsWith('Tutto il documento'), 'con il solo documento in vista il pannello è il suo');
await pagina.click('#apri-assistente');

// ---------- altri formati, e file che non vanno ----------
for (const [nome, testo] of [['appunti.txt', 'Città e perché\r\nSeconda riga'], ['nota.rtf', '{\\rtf1\\ansi Ciao \\b mondo\\b0 .\\par}']]) {
  await apri(pagina, nome, Buffer.from(testo));
  esito((await inizioTesto(pagina)).startsWith(testo.startsWith('{') ? 'Ciao mondo' : 'Città e perché') && (await pagina.textContent('#striscia')).includes('Si salva come .docx'), `${nome} si apre: "${await inizioTesto(pagina)}"`);
}
await scriviTesto(pagina, 'X');
await pagina.waitForFunction(() => F.modificato);
await pagina.evaluate(() => { Object.defineProperty(window, 'showSaveFilePicker', { value: undefined }); });
const [scaricato] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#salva')]);
esito(scaricato.suggestedFilename() === 'nota.docx' && xml(fs.readFileSync(await scaricato.path()), 'word/document.xml').includes('X'), 'un .rtf si salva come .docx, in un altro file');
const rifiuto = async (nome, bytes) => { await pagina.evaluate(([n, b]) => { apriFile(new File([new Uint8Array(b)], n)); }, [nome, bytes]); const t = await pagina.textContent('dialog'); await pagina.click('text=Ho capito'); await pagina.waitForSelector('dialog', { state: 'detached' }); return t; };
esito((await rifiuto('chiuso.docx', [0xD0, 0xCF, 1])).includes('toglila in Word') && (await rifiuto('rotto.docx', [1, 2])).includes('Non è un file Word'), '.docx con password o rovinato: rifiutato con il motivo');
esito(await pagina.evaluate(() => aperte().length) === 2, 'e i file aperti restano aperti');

// ---------- Recenti comuni ----------
await pagina.waitForFunction(() => !history.state?.finestra);
await pagina.evaluate(() => { location.hash = ''; });
await pagina.waitForSelector('.recente');
esito(await pagina.locator('.riga-aperto').count() === 2 && (await pagina.locator('.recente b').allTextContents()).some((t) => t.startsWith('documento-ricco.docx')), 'Inizio: una riga per ogni file aperto, e Recenti in comune');
await pagina.click('.recente >> text=documento-ricco.docx');
await pagina.waitForFunction(() => F && F.nome === 'documento-ricco.docx' && M && !occupato);
esito((await inizioTesto(pagina)).startsWith('DUE PROVA'), 'il documento si riapre dai Recenti, con le modifiche salvate');

// ---------- telefono: una sola cornice viva ----------
const telefono = await contesto.browser().newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await telefono.route((u) => /^https?:$/.test(u.protocol) && u.origin !== sito, (r) => { esterne.add(r.request().url()); return r.abort(); });
const t = await telefono.newPage();
await prepara(t);
await apri(t, 'documento-ricco.docx');
await scriviTesto(t, 'TEL ');
await t.waitForFunction(() => F.modificato);
await apri(t, 'macro-pulsante.xlsm');
const vive = () => t.waitForFunction(() => document.querySelectorAll('.cornice').length === 1).then(() => true, () => false);
esito(await vive() && await t.evaluate(() => aperte().length === 2 && schede[0].F.modificato && !schede[0].M), 'telefono: aprendo il foglio, la cornice del documento si spegne e le modifiche restano');
await t.evaluate(() => applicaOperazioni([{ foglio: 'SheetA', cella: 'D5', valore: 7 }]));
await foto(t, 'telefono-schede');
await t.click('.linguetta >> text=stilo');
await t.waitForFunction(() => attiva.tipo === 'testo' && M && !occupato);
esito((await inizioTesto(t)).startsWith('TEL ') && await t.textContent('#stato') === 'Da salvare' && await vive(), 'tornando al documento si ritrova com\'era, ancora da salvare');
await t.click('#salva');
await t.waitForFunction(() => F.salvato && !occupato);
esito(xml(await suDisco(t, 'documento-ricco.docx'), 'word/document.xml').includes('TEL '), 'e si salva');
await t.click('.linguetta >> text=abaco');
await t.waitForFunction(() => attiva.tipo === 'foglio' && M && !occupato);
await t.click('#salva');
await t.waitForFunction(() => F.salvato && !occupato);
const A = unzipSync(fs.readFileSync('prova/file/macro-pulsante.xlsm')), B = unzipSync(await suDisco(t, 'macro-pulsante.xlsm'));
esito(!Buffer.compare(A['xl/vbaProject.bin'], B['xl/vbaProject.bin']) && /<c r="D5"[^>]*><v>7</.test(Buffer.from(B['xl/worksheets/sheet1.xml']).toString()), 'il foglio con macro ritrova le sue modifiche, e le macro restano identiche');
esito(await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'telefono: nessuno scorrimento laterale');

esito(!guasti.length, `nessun errore nella pagina${guasti.length ? `: ${guasti.join(' | ')}` : ''}`);
esito(!esterne.size, `nessuna chiamata verso l'esterno${esterne.size ? `: ${[...esterne].join(' ')}` : ''}`);
await chiudi();
