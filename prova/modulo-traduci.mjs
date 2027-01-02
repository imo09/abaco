// Tradurre un PDF in un documento, un foglio, una presentazione: anteprima, avvisi, file nuovo nella sua app, salvataggio. Claude è simulato.
import fs from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { chiudi, esito, esterne, pagina } from './sito.mjs';
import { aperto, apriPdf, chiedi, foto, guasti, partito, prepara } from './modulo-comune.mjs';

await prepara(pagina);
await apriPdf(pagina, 'modulo.pdf');
const anteprima = pagina.locator('.anteprima').last();
// il file nuovo si salva scaricandolo: qui non c'è una finestra per scegliere dove
await pagina.evaluate(() => { delete window.showSaveFilePicker; });
const salva = async () => { const [d] = await Promise.all([pagina.waitForEvent('download'), pagina.keyboard.press('Control+s')]); return [d.suggestedFilename(), unzipSync(fs.readFileSync(await d.path()))]; };
const torna = async () => { await pagina.evaluate(() => attivaScheda(schede.find((s) => s.tipo === 'pdf'))); await aperto(pagina, 'modulo.pdf'); };
const pulito = (xml) => strFromU8(xml).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');

// ---------- in Word, dal menu ----------
await pagina.click('#altro');
await pagina.click('#menu-traduci');
await pagina.waitForSelector('#menu-0');
const voci = await pagina.locator('dialog .btn').allTextContents();
esito(voci.join() === 'Traduci in Word,Traduci in Excel,Traduci in PowerPoint', `dal menu si sceglie in che cosa tradurre: ${voci}`);
await pagina.click('dialog >> text=Traduci in Word');
esito(/Word/.test(await pagina.inputValue('#richiesta')) && await pagina.locator('#pannello').isVisible(), 'e la richiesta è pronta nell\'assistente');
await chiedi(await pagina.inputValue('#richiesta'), 'Ecco il documento. La firma non si porta.', [{ tipo: 'crea_documento', blocchi: [
  { tipo: 'titolo', livello: 1, testo: 'Richiesta di fornitura' }, { tipo: 'paragrafo', testo: 'Ragione sociale: ' }, { tipo: 'titolo', livello: 2, testo: 'Condizioni' },
  { tipo: 'paragrafo', testo: 'La consegna avviene entro 30 giorni dall\'ordine presso il magazzino della Ditta Esempio. Il pagamento è a 90 giorni.' },
  { tipo: 'elenco', numerato: true, voci: ['I colli sono etichettati.', 'I resi si accettano entro 14 giorni.'] },
  { tipo: 'tabella', righe: [['Voce', 'Quantità', 'Importo'], ['Cemento', '12', '1.234,50']] }] }]);
esito(partito().messages[0].content[0].type === 'document' && (await anteprima.textContent()).includes('Un documento Word, 6 blocchi') && await anteprima.locator('.tradotto li').count() === 2, 'il documento si vede prima di crearlo');
const attenzioni = (await anteprima.locator('.attento').allTextContents()).join('\n');
esito(attenzioni.includes('numeri che nel PDF non ci sono: 90') && attenzioni.includes('mancano: 60'), `un numero cambiato si dice: ${attenzioni.replaceAll('\n', ' | ')}`);
await foto('traduci-word');
await anteprima.locator('text=Crea in stilo').click();
await aperto(pagina, 'modulo.docx');
esito(await pagina.evaluate(() => document.documentElement.dataset.app === 'stilo' && F.modificato && schede.length === 2), 'nasce in stilo, da salvare; il PDF resta aperto');
await foto('traduci-stilo');
let [nome, parti] = await salva();
const documento = strFromU8(parti['word/document.xml']), testo = pulito(parti['word/document.xml']);
const stile = (nome_) => new RegExp(`<w:style [^>]*w:styleId="([^"]+)"[^>]*><w:name w:val="${nome_}"`, 'i').exec(strFromU8(parti['word/styles.xml']))?.[1];
esito(nome === 'modulo.docx' && testo.includes('|Richiesta di fornitura|') && testo.includes('|1.234,50|') && documento.includes(`<w:pStyle w:val="${stile('heading 1')}" />`) && documento.match(/<w:numPr>/g).length === 2 && documento.includes('<w:tbl>'), 'salvato: titoli, elenco numerato e tabella sono veri');
await torna();

// ---------- in Excel ----------
await chiedi('Porta la tabella in Excel', 'Ecco la tabella.', [{ tipo: 'crea_foglio', fogli: [{ nome: 'Voci', righe: [['Voce', 'Quantità', 'Importo'], ['Cemento', 12, 1234.5]] }] }]);
esito((await anteprima.locator('.tradotto td').allTextContents()).join('|') === 'Cemento|12|1.234,50' && (await anteprima.locator('.attento').allTextContents()).join().includes('mancano'), `il foglio si vede prima, e si dice che cosa del PDF non c'è: ${await anteprima.locator('.tradotto td').allTextContents()}`);
await anteprima.locator('text=Crea in abaco').click();
await aperto(pagina, 'modulo.xlsx');
esito(await pagina.evaluate(async () => { const f = M.Asc.editor.wbModel.getActiveWs(); return f.getName() === 'Voci' && f.getRange2('C2').getValueWithFormat() === '1,234.50'.replace(/[,.]/g, (x) => ({ ',': '.', '.': ',' })[x]) && f.getRange2('B2').getNumberValue?.() !== undefined; }).catch((e) => e.message) === true, 'nasce in abaco: numeri veri, con la virgola e due decimali');
await foto('traduci-abaco');
[nome, parti] = await salva();
esito(nome === 'modulo.xlsx' && strFromU8(parti['xl/worksheets/sheet1.xml']).includes('<v>1234.5</v>'), 'salvato come .xlsx');
await torna();

// ---------- in PowerPoint ----------
await chiedi('Fanne una presentazione', 'Ecco la sintesi.', [{ tipo: 'crea_presentazione', diapositive: [{ titolo: 'Richiesta di fornitura', righe: [] }, { titolo: 'Condizioni', righe: ['Consegna entro 30 giorni', { testo: 'resi entro 14', livello: 2 }], note: 'Dire del pagamento a 60 giorni.' }] }]);
await foto('traduci-powerpoint');
await anteprima.locator('text=Crea in palco').click();
await aperto(pagina, 'modulo.pptx');
await pagina.waitForFunction(() => F.modificato);
const p = await pagina.evaluate(async () => { const d = (await logica()).presentazione(M, 'x'); return [d.diapositive.map((s) => s.titolo).join(), d.diapositive[1]?.note, d.vista, d.paragrafi.filter((x) => x.diapositiva === 2 && x.dove === 'testo').map((x) => x.livello + x.testo).join()]; });
esito(JSON.stringify(p) === JSON.stringify(['Richiesta di fornitura,Condizioni', 'Dire del pagamento a 60 giorni.', 1, '1Consegna entro 30 giorni,2resi entro 14']), `nasce in palco, senza la diapositiva vuota: ${JSON.stringify(p)}`);
await foto('traduci-palco');
[nome, parti] = await salva();
esito(nome === 'modulo.pptx' && Object.keys(parti).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length === 2, 'salvata come .pptx, con due diapositive');

// ---------- rinunciare, e non perdere un file da salvare ----------
await torna();
await pagina.evaluate(() => attivaScheda(schede.find((s) => s.tipo === 'testo')));
await pagina.evaluate(() => { F.modificato = true; mostraStato(); });
await torna();
await chiedi('In Word', 'Ecco.', [{ tipo: 'crea_documento', blocchi: [{ tipo: 'paragrafo', testo: 'Condizioni' }] }]);
await anteprima.locator('text=Crea in stilo').click();
await pagina.waitForSelector('dialog');
esito((await pagina.textContent('dialog')).includes('modulo.docx'), 'se il documento aperto ha modifiche da salvare, prima lo si chiede');
await pagina.click('dialog >> text=Annulla');
await pagina.waitForTimeout(200);
await anteprima.locator('text=Lascia stare').click();
esito(await anteprima.textContent() === 'Non creato.', 'Lascia stare non crea nulla');

esito(!guasti.length, `nessun errore nella pagina ${guasti.join('\n')}`);
esito([...esterne].every((u) => u.startsWith('https://api.anthropic.com')), 'niente dalla rete');
await chiudi();
