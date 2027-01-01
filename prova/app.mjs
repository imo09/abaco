// L'app vera, dal tocco al file salvato: apertura, modifica, salvataggio, Recenti, copia dell'originale, file con macro, senza rete.
// I file "sul disco" sono veri file del browser (OPFS): stesso aggancio che dà la finestra Apri.
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { chiudi, contesto, esito, esterne, pagina, sito } from './sito.mjs';

const leggi = (n) => fs.readFileSync(`prova/file/${n}`);
pagina.setDefaultTimeout(20000);
const guasti = [];
pagina.on('pageerror', (e) => guasti.push(e.message));
const pronto = () => pagina.waitForFunction(() => M && F && !occupato);
const stato = () => pagina.textContent('#stato');
const foto = async (n) => { if (process.env.FOTO) { await pagina.waitForTimeout(700); await pagina.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };
const cella = (f, c) => pagina.evaluate(async ([f_, c_]) => { const { libro } = await logica(); return libro(M, 'x').fogli.find((x) => x.nome === f_).celle(`${c_}:${c_}`).get(c_)?.valore; }, [f, c]);
const scrivi = (celle) => pagina.evaluate((x) => applicaOperazioni(x), celle);
const suDisco = (nome) => pagina.evaluate(async (n) => { const f = await (await (await navigator.storage.getDirectory()).getFileHandle(n)).getFile(); return [...new Uint8Array(await f.arrayBuffer())]; }, nome).then((x) => Buffer.from(x));
// Mette un file sul disco e lo fa scegliere nella finestra Apri.
const scegli = async (nome, bytes = leggi(nome)) => {
  await pagina.evaluate(async ([n, b64]) => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle(n, { create: true }), w = await h.createWritable();
    await w.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); await w.close();
    window.showOpenFilePicker = async () => [h];
    for (const f of ['requestPermission', 'queryPermission']) FileSystemFileHandle.prototype[f] ??= async () => 'granted';
  }, [nome, bytes.toString('base64')]);
  await pagina.click('#apri-foglio');
};
// Prima si aspetta che l'ultima finestra di scelta abbia restituito il suo passo nella cronologia, come fa l'app: cambiando schermata nello stesso istante il browser annulla il cambio.
const inizio = async () => { await pagina.waitForFunction(() => !history.state?.finestra); await pagina.evaluate(() => { location.hash = ''; }); await pagina.waitForSelector('#apri-foglio'); };

await pagina.addInitScript(() => { try { sessionStorage.setItem('desk-visto', '1'); } catch { /* cornice */ } });
await pagina.goto(sito);
await foto('inizio-vuoto');

// 1. .xlsx: apri, modifica, salva sullo stesso file, riapri
await scegli('prova-1-ricco.xlsx');
await pronto();
esito(await stato() === 'Invariato', `.xlsx aperto: "${await stato()}"`);
await foto('foglio');
await scrivi([{ foglio: 'Parametri', cella: 'B3', valore: 0.1 }]);
await pagina.waitForFunction(() => F.modificato).catch(() => {});
esito(await stato() === 'Da salvare', `dopo una modifica: "${await stato()}"`);
await pagina.click('#annulla');
esito(await cella('Parametri', 'B3') === 0.22, 'Annulla dalla barra riporta il valore di prima');
await pagina.click('#ripeti');
esito(await cella('Parametri', 'B3') === 0.1, 'Ripeti lo rimette');
await pagina.mouse.click(300, 500);
await pagina.keyboard.press('Control+s');   // il Salva da tastiera, dentro il motore
await pagina.waitForFunction(() => F.salvato && !occupato);
esito((await stato()).startsWith('Salvato alle '), `Ctrl+S dentro il foglio: "${await stato()}"`);
const salvato = await suDisco('prova-1-ricco.xlsx');
esito(/<c r="B3"[^>]*><v>0\.10*1?<\/v>/.test(Buffer.from(unzipSync(salvato)['xl/worksheets/sheet1.xml']).toString()), 'il file sul disco contiene la modifica');
if (process.env.USCITA) fs.writeFileSync(`${process.env.USCITA}/app-prova-1-ricco.xlsx`, salvato);

// 2. Recenti: originale recuperabile, riapertura dall'aggancio
await inizio();
await pagina.waitForSelector('.recente');
await foto('inizio-recenti');
const [scaricato] = await Promise.all([pagina.waitForEvent('download'), pagina.click('[title="Scarica l\'originale"]')]);
esito(scaricato.suggestedFilename() === 'prova-1-ricco - originale.xlsx' && !Buffer.compare(fs.readFileSync(await scaricato.path()), leggi('prova-1-ricco.xlsx')), 'dai Recenti si scarica l\'originale, identico');
await pagina.reload();
await pagina.click('.recente');
await pronto();
esito(await cella('Parametri', 'B3') === 0.1, 'riaperto dai Recenti dopo la ricarica: la modifica c\'è');

// 2b. Cella ancora in scrittura: conta come modifica e si salva, con il pulsante e con Ctrl+S. "Salvato" solo se è tutto sul disco
const digita = async (dove, testo) => {
  await pagina.evaluate((d) => { const f = M.AscBuilder.Cell.Api.GetSheet('Parametri'); f.SetActive(); f.GetRange(d).Select(); }, dove);
  await pagina.evaluate(() => M.focus());
  await pagina.keyboard.type(testo);
};
const sulDisco = async (testo) => Buffer.from(unzipSync(await suDisco('prova-1-ricco.xlsx'))['xl/worksheets/sheet1.xml']).toString().includes(`<v>${testo}</v>`);
await digita('D9', '555');
await pagina.click('#salva');
await pagina.waitForFunction(() => F.salvato && !occupato);
esito(await sulDisco(555), 'cella ancora in scrittura, poi Salva: il valore è nel file');
await digita('D10', '556');
await pagina.evaluate(() => { F.salvato = null; });
await pagina.keyboard.press('Control+s');
await pagina.waitForFunction(() => F.salvato && !occupato).catch(() => {});
esito(await sulDisco(556), 'cella ancora in scrittura, poi Ctrl+S: il valore è nel file');
await pagina.evaluate(() => { window.lenta = FileSystemFileHandle.prototype.createWritable; FileSystemFileHandle.prototype.createWritable = async function (...a) { await new Promise((ok) => setTimeout(ok, 1500)); return lenta.apply(this, a); }; });
await scrivi([{ foglio: 'Parametri', cella: 'D11', valore: 557 }]);
await pagina.waitForFunction(() => F.modificato);
await pagina.click('#salva');
await pagina.waitForFunction(() => F.nonScritto);
esito(await pagina.evaluate(() => F.modificato), 'mentre scrive sul disco il foglio risulta ancora da salvare');
await digita('D12', '558');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => !occupato);
esito(await stato() === 'Da salvare' && !await sulDisco(558), `modifica fatta durante il salvataggio: "${await stato()}"`);
await pagina.evaluate(() => { FileSystemFileHandle.prototype.createWritable = lenta; });
// tolto dai Recenti con il foglio aperto: al salvataggio la copia si rifà, dai byte aperti
await pagina.evaluate(async () => { await eliminaRecente(F.voce.id); });
await pagina.click('#salva');
await pagina.waitForFunction(() => !F.modificato && !occupato);
esito(await sulDisco(558) && await pagina.evaluate(async () => uguali((await copiaDi(F.voce.id)).originale, F.base)), 'tolto dai Recenti e poi salvato: la copia dell\'originale c\'è');

// 3. Il file cambia fuori da desk: si chiede prima di sovrascrivere
await pagina.evaluate(async () => { const w = await F.handle.createWritable({ keepExistingData: true }); await w.close(); F.letto -= 5; });
await scrivi([{ foglio: 'Parametri', cella: 'B4', valore: 0.2 }]);
await pagina.waitForFunction(() => F.modificato);
await pagina.click('#salva');
esito(await pagina.waitForSelector('text=Il file è cambiato').then(() => true, () => false), 'file cambiato da un altro programma: lo dice prima di sovrascrivere');
await pagina.click('dialog >> text=Annulla');
esito(await stato() === 'Da salvare', 'annullando non salva e lo stato lo dice');

// 4. Un altro foglio con modifiche in sospeso: si chiede
await inizio();
await scegli('macro-pulsante.xlsm');
esito(await pagina.waitForSelector('dialog >> text=Non salvare').then(() => true, () => false), 'prima di chiudere un foglio modificato chiede');
await pagina.click('dialog >> text=Non salvare');
await pagina.waitForFunction(() => F && F.macro && M && !occupato);

// 5. .xlsm: avviso fisso, niente menu File del motore, salvataggio che lascia identiche le macro
esito((await pagina.textContent('#striscia')).startsWith('File con macro: si legge, e si modifica solo con l\'assistente.'), 'avviso fisso sui file con macro');
esito(await pagina.evaluate(() => getComputedStyle(M.document.querySelector('[data-layout-name="toolbar-file"]')).display === 'none'), 'il menu File del motore non c\'è');
await scrivi([{ foglio: 'SheetA', cella: 'D5', valore: 7 }]);
await scrivi([{ foglio: 'SheetA', cella: 'D6', valore: '=D5*2' }, { foglio: 'SheetB', cella: 'A1', valore: 'ok' }]);
esito(await cella('SheetA', 'D6') === 14, 'modifiche visibili nel motore');
await foto('macro');
await pagina.click('#annulla');
esito(await cella('SheetA', 'D6') === undefined && await cella('SheetA', 'D5') === 7, 'Annulla toglie solo l\'ultimo gruppo');
await pagina.click('#ripeti');
await pagina.click('#salva');
await pagina.waitForFunction(() => F.salvato && !occupato);
const A = unzipSync(leggi('macro-pulsante.xlsm')), xlsm = await suDisco('macro-pulsante.xlsm'), B = unzipSync(xlsm);
esito(!Buffer.compare(A['xl/vbaProject.bin'], B['xl/vbaProject.bin']) && /<f>D5\*2<\/f>/.test(Buffer.from(B['xl/worksheets/sheet1.xml']).toString()), '.xlsm salvato: macro identiche, formula scritta');
if (process.env.USCITA) fs.writeFileSync(`${process.env.USCITA}/app-macro-pulsante.xlsm`, xlsm);

// 6. Salvataggio che non riesce: si dice, e la modifica resta
await scrivi([{ foglio: 'SheetA', cella: 'D7', valore: 1 }]);
await pagina.evaluate(() => { window.vero = FileSystemFileHandle.prototype.createWritable; FileSystemFileHandle.prototype.createWritable = async () => { throw new DOMException('occupato', 'NoModificationAllowedError'); }; });
await pagina.click('#salva');
await pagina.waitForSelector('text=è in uso da un altro programma');
esito(await stato() === 'Non salvato', `file in uso: striscia con il rimedio, stato "${await stato()}"`);
await pagina.evaluate(() => { FileSystemFileHandle.prototype.createWritable = window.vero; });
await pagina.click('#striscia button:text-is("Riprova")');
await pagina.waitForFunction(() => !F.modificato && !occupato);
esito((await stato()).startsWith('Salvato') && (await pagina.textContent('#striscia')).startsWith('File con macro'), 'Riprova salva e rimette l\'avviso fisso');

// 7. File che non vanno: rifiutati con il motivo, senza toccare nulla
await inizio();
for (const [nome, inizioFile, motivo] of [['password.xlsx', [0xD0, 0xCF, 1, 2], 'password'], ['rotto.xlsx', [1, 2, 3], 'rovinato'], ['tronco.xlsx', [...leggi('prova-1-ricco.xlsx').subarray(0, 5000)], 'rovinato'], ['testo.odt', [0x50, 0x4B], 'abaco apre solo']]) {
  await scegli(nome, Buffer.from(inizioFile));
  esito((await pagina.textContent('dialog')).includes(motivo), `${nome}: rifiutato con il motivo`);
  await pagina.click('text=Ho capito');
  await pagina.waitForSelector('dialog', { state: 'detached' });
}

// 8. .csv, e i browser senza aggancio ai file: si legge dal campo e si salva scaricando un .xlsx
await pagina.evaluate(() => { delete window.showOpenFilePicker; Object.defineProperty(window, 'showOpenFilePicker', { value: undefined }); Object.defineProperty(window, 'showSaveFilePicker', { value: undefined }); });
const [campo] = await Promise.all([pagina.waitForEvent('filechooser'), pagina.click('#apri-foglio')]);
await campo.setFiles({ name: 'elenco.csv', mimeType: 'text/csv', buffer: Buffer.from('Nome;Importo\nPane;2,50\nCittà;10\n') });
await pagina.waitForFunction(() => F && F.nome === 'elenco.csv' && !occupato);
esito(await cella('Foglio1', 'A3') === 'Città' && await cella('Foglio1', 'B2') === 2.5, '.csv aperto: lettere accentate e "2,50" letto come 2,5');
await foto('csv');
const [csv] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#salva')]);
esito(csv.suggestedFilename() === 'elenco.xlsx', 'il .csv si salva come .xlsx, scaricandolo');

// 9. Foglio nuovo
await inizio();
await pagina.click('#nuovo-foglio');
await pagina.waitForFunction(() => F && F.nuovo && M && !occupato);
esito(await stato() === 'Mai salvato', `foglio nuovo: "${await stato()}"`);

// 10. Senza rete: l'app parte, il motore apre e salva
await pagina.waitForTimeout(500);
await contesto.setOffline(true);
await pagina.goto(sito);
await pagina.click('#nuovo-foglio');
esito(await pronto().then(() => true, () => false), 'senza rete l\'app si apre e il motore parte');
await contesto.setOffline(false);

esito(!guasti.length, `nessun errore nella pagina${guasti.length ? `: ${guasti.join(' | ')}` : ''}`);
esito(!esterne.size, `nessuna chiamata verso l'esterno${esterne.size ? `: ${[...esterne].join(' ')}` : ''}`);
await chiudi();
