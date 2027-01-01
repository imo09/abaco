// L'assistente dentro l'app: le due vie, l'anteprima, gli avvisi, le storie d'uso. Claude è simulato con le risposte di prova/pagina/risposte.json.
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { chiudi, contesto, esito, esterne, pagina, sito } from './sito.mjs';

const RISPOSTE = Object.fromEntries(JSON.parse(fs.readFileSync('prova/pagina/risposte.json')).map((x) => [x.r, x.t]));
const CHIAVE = 'sk-ant-prova-0123456789';
const guasti = [], chiamate = [];
pagina.setDefaultTimeout(20000);
pagina.on('pageerror', (e) => guasti.push(e.message));
pagina.on('console', (m) => { if (m.text().includes(CHIAVE)) guasti.push('la chiave è finita nella console'); });
const foto = async (n) => { if (process.env.FOTO) { await pagina.waitForTimeout(500); await pagina.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };
const apri = async (nome) => {
  await pagina.evaluate(([n, b]) => { apriFile(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], n)); }, [nome, fs.readFileSync(`prova/file/${nome}`).toString('base64')]);
  await pagina.waitForFunction((n) => F && F.nome === n && M && !occupato, nome);
};
const cella = (f, c) => pagina.evaluate(async ([f_, c_]) => { const { libro } = await logica(); const x = libro(M, 'x').fogli.find((y) => y.nome === f_).celle(`${c_}:${c_}`).get(c_); return x?.formula ?? x?.valore; }, [f, c]);
const ultima = () => pagina.locator('.voce').last();
const righe = () => ultima().locator('tbody tr').evaluateAll((t) => t.map((r) => [...r.cells].map((c) => c.textContent)));

await contesto.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: sito });
await pagina.addInitScript(() => { try { sessionStorage.setItem('abaco-visto', '1'); } catch { /* cornice */ } });
await pagina.goto(sito);
await apri('prova-1-ricco.xlsx');
await pagina.click('#apri-assistente');

// ---------- senza chiave ----------
const domanda = "Porta l'IVA al 10%";
await pagina.keyboard.type(domanda);
esito(await pagina.inputValue('#richiesta') === domanda, 'aprendo il pannello si scrive subito nel campo');
esito((await pagina.textContent('.selezione')) === 'Selezione: Parametri, A1:C1', `selezione: "${await pagina.textContent('.selezione')}"`);
await pagina.click('text=Vedi cosa parte');
const visto = await pagina.textContent('.cosa-parte');
esito(visto.includes('Aliquota IVA') && visto.endsWith(`RICHIESTA\n${domanda}`), 'Vedi cosa parte mostra mappa e richiesta');
await foto('cosa-parte');
await pagina.click('dialog >> text=Chiudi');
await pagina.waitForSelector('dialog', { state: 'detached' });
await pagina.click('text=Copia per Claude');
esito(await pagina.waitForSelector('text=Testo copiato').then(() => pagina.evaluate(() => navigator.clipboard.readText())) === visto, 'negli appunti c\'è lo stesso testo');
const rispondi = async (t) => { await ultima().locator('textarea').fill(t); await ultima().locator('text=Leggi la risposta').click(); };
await rispondi(RISPOSTE['Testo senza JSON']);
esito((await ultima().locator('.errore').textContent()).startsWith('Non trovo le modifiche'), 'risposta senza proposte: lo dice e lascia riprovare');
await rispondi(RISPOSTE[domanda]);
await pagina.waitForSelector('.anteprima table');
esito(JSON.stringify(await righe()) === JSON.stringify([['Parametri, B3', '22,00%', '10,00%']]), `anteprima: ${JSON.stringify(await righe())}`);
const larghe = await ultima().locator('th').evaluateAll((t) => t.map((x) => Math.round(x.getBoundingClientRect().width)));
esito(Math.max(...larghe) - Math.min(...larghe) <= 2, `colonne uguali: ${larghe.join(', ')}`);
await foto('anteprima');
esito(await cella('Parametri', 'B3') === 0.22, 'prima di Applica il foglio non cambia');
await pagina.click('text=Applica 1 cella');
await pagina.waitForSelector('text=Applicato: 1 cella cambiata in Parametri.');
esito(await cella('Parametri', 'B3') === 0.1, 'Applica scrive il valore');
esito(await pagina.evaluate(() => document.activeElement.textContent) === 'Annulla', 'dopo Applica il fuoco è su Annulla');
await ultima().locator('text=Annulla').click();
esito(await cella('Parametri', 'B3') === 0.22, 'Annulla nel pannello lo riporta indietro');

// ---------- con chiave ----------
await foto('senza-chiave');
await pagina.click('#metti-chiave');
await pagina.waitForSelector('input[name=chiave]');
esito(await pagina.evaluate(() => document.activeElement.name === 'chiave' && !!F), 'dal pannello si arriva alla casella della chiave, con il foglio ancora aperto');
await pagina.fill('input[name=chiave]', 'sbagliata');
await pagina.click('text=Salva sul dispositivo');
esito(await pagina.isVisible('text=Non sembra una chiave'), 'una chiave scritta male si rifiuta');
await pagina.fill('input[name=chiave]', CHIAVE);
await pagina.click('text=Usa solo ora');
const archivi = () => pagina.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, bozze]));
esito(!(await archivi()).includes(CHIAVE), '"Usa solo ora": la chiave non sta in nessun archivio');
await pagina.click('#togli-chiave');
await pagina.fill('input[name=chiave]', CHIAVE);
await foto('impostazioni-assistente');
await pagina.click('text=Salva sul dispositivo');
esito((await archivi()).split(CHIAVE).length === 2, '"Salva": sta solo al suo posto');
await pagina.click('#indietro');
esito(await pagina.isHidden('#metti-chiave') && await pagina.isVisible('text=Chiedi'), 'con la chiave l\'invito sparisce e c\'è Chiedi');

let risposta;
await pagina.route('https://api.anthropic.com/**', async (r) => {
  if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
  chiamate.push({ corpo: r.request().postDataJSON(), testa: r.request().headers() });
  if (risposta.attesa) await new Promise((ok) => setTimeout(ok, risposta.attesa));
  return r.fulfill({ status: risposta.status ?? 200, headers: { 'access-control-allow-origin': '*' }, json: risposta.corpo }).catch(() => {});
});
const conStrumento = (t) => ({ corpo: { stop_reason: 'tool_use', content: [{ type: 'tool_use', input: JSON.parse(t) }] } });
const chiedi = async (t, r) => { risposta = r; const n = await pagina.locator('.voce').count(); await pagina.fill('#richiesta', t); await pagina.press('#richiesta', 'Enter'); await pagina.waitForFunction((k) => document.querySelectorAll('.voce').length >= k + 2 && !inCorso, n); };

const media = 'Nel Riepilogo aggiungi la media mensile di ogni reparto sotto il totale';
await chiedi(media, conStrumento(RISPOSTE[media]));
esito(chiamate[0].testa['x-api-key'] === CHIAVE && !JSON.stringify(chiamate[0].corpo).includes(CHIAVE) && chiamate[0].corpo.messages[0].content.endsWith(media), 'con la chiave la richiesta parte da sola');
await ultima().locator('input[type=checkbox]').nth(0).uncheck();
await foto('media');
await ultima().locator('text=Applica 7 celle').click();
await pagina.waitForSelector('text=Applicato: 7 celle cambiate in Riepilogo.');
esito(await cella('Riepilogo', 'B17') === '=AVERAGE(B4:B15)' && await cella('Riepilogo', 'A17') !== 'Media mensile', 'si applicano solo le righe spuntate');

const fisso = 'Scrivi 900000 come totale di gennaio';
await chiedi(fisso, conStrumento(RISPOSTE[fisso]));
esito((await righe())[1]?.[0] === 'Attenzione: formula sostituita da un valore fisso', 'formula sostituita da un numero: avviso su riga propria');
await foto('avviso-formula');
const formula = await cella('Riepilogo', 'H4');
await ultima().locator('text=Rifiuta').click();
esito(await cella('Riepilogo', 'H4') === formula, 'Rifiuta non tocca il foglio');

const spiega = 'Cosa calcola la cella I4 del Riepilogo?';
await chiedi(spiega, conStrumento(RISPOSTE[spiega]));
esito(await ultima().locator('table').count() === 0 && (await ultima().textContent()).includes('obiettivo mensile'), 'una domanda riceve una risposta e nessuna modifica');


await chiedi('Segna come Pagato tutti i movimenti In attesa', conStrumento(JSON.stringify({ messaggio: 'Segno come Pagato i movimenti In attesa.', operazioni: [{ tipo: 'sostituisci_dove', foglio: 'Movimenti', intervallo: 'D2:D3001', colonna: 'D', uguale: 'In attesa', valore: 'Pagato' }] })));
const tutte = await righe();
esito(/^Movimenti, D2:D3001: [\d.]+ celle$/.test(tutte[0][0]) && tutte.length === 12, `molte celle: "${tutte[0][0]}", dieci esempi e "${tutte.at(-1)[0]}"`);
await foto('molte');
// Il foglio cambia dopo la proposta: l'anteprima si rifà e non applica alla cieca
const primo = tutte[1][0];
await pagina.evaluate((c) => applicaOperazioni([{ foglio: 'Movimenti', cella: c, valore: 'Sospeso' }]), primo);
await ultima().locator('text=/^Applica /').click();
await ultima().locator('text=Il foglio è cambiato').waitFor();
esito(await cella('Movimenti', primo) === 'Sospeso', 'foglio cambiato dopo la proposta: si ricontrolla prima di scrivere');
await ultima().locator('text=/^Applica /').click();
await ultima().locator('text=/^Applicato/').waitFor();
esito(await cella('Movimenti', tutte[2][0]) === 'Pagato', 'poi si applica');

// Anche oltre le celle mostrate come esempio
await chiedi('blocco', conStrumento(JSON.stringify({ messaggio: '', operazioni: [{ tipo: 'riempi', foglio: 'Movimenti', intervallo: 'E2:E50', valore: 1 }] })));
await pagina.evaluate(() => applicaOperazioni([{ foglio: 'Movimenti', cella: 'E30', valore: 999 }]));
await ultima().locator('text=/^Applica /').click();
esito(await ultima().locator('text=Il foglio è cambiato').waitFor().then(() => true, () => false) && await cella('Movimenti', 'E30') === 999, 'il ricontrollo guarda tutte le celle del blocco');
await ultima().locator('text=Rifiuta').click();
// Tastiera: Esc chiude il pannello e il fuoco torna sul suo pulsante
await pagina.press('#richiesta', 'Escape');
esito(await pagina.evaluate(() => pannello.hidden && document.activeElement.id === 'apri-assistente'), 'Esc chiude il pannello e il fuoco torna al pulsante');
await pagina.click('#apri-assistente');

await chiedi('x', conStrumento(RISPOSTE['Risposta malformata e celle inesistenti']));
esito(await ultima().locator('.scartate li').count() === 3 && await ultima().locator('table').count() === 0, 'proposte non valide: scartate, ognuna con il motivo');
await foto('scartate');
await chiedi('nessuno', { status: 401, corpo: { error: { message: 'x' } } });
esito((await ultima().textContent()).includes('la chiave non è valida') && await pagina.inputValue('#richiesta') === 'nessuno', 'chiave rifiutata: il motivo, e la richiesta resta scritta');
risposta = { ...conStrumento(RISPOSTE[spiega]), attesa: 3000 };
await pagina.press('#richiesta', 'Enter');
await pagina.click('text=Interrompi');
await pagina.waitForSelector('text=Interrotta.');
esito(!await pagina.isVisible('text=Interrompi'), 'Interrompi ferma l\'attesa');

// ---------- file con macro: tre valori, macro identiche ----------
await pagina.evaluate(() => { F.modificato = false; });
await apri('macro-pulsante.xlsm');
esito(await pagina.locator('.voce').count() === 0, 'un altro file comincia con lo storico vuoto');
await chiedi('tre valori', conStrumento(JSON.stringify({ messaggio: 'Fatto.', operazioni: [1, 2, 3].map((n) => ({ foglio: 'SheetB', cella: `C${n}`, valore: n * 10 })) })));
await ultima().locator('text=Applica 3 celle').click();
await pagina.waitForFunction(() => F.modificato);
await pagina.evaluate(() => { Object.defineProperty(window, 'showSaveFilePicker', { value: undefined }); });
const [file] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#salva')]);
const A = unzipSync(fs.readFileSync('prova/file/macro-pulsante.xlsm')), B = unzipSync(fs.readFileSync(await file.path()));
esito(file.suggestedFilename() === 'macro-pulsante.xlsm' && !Buffer.compare(A['xl/vbaProject.bin'], B['xl/vbaProject.bin']) && /<c r="C3"[^>]*><v>30</.test(Buffer.from(B['xl/worksheets/sheet2.xml']).toString()), '.xlsm: tre valori scritti, macro identiche');

// ---------- telefono ----------
await pagina.setViewportSize({ width: 360, height: 740 });
await foto('telefono');
esito(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('pannello').getBoundingClientRect().width === innerWidth), 'telefono: pannello dal basso, a tutta larghezza');

esito(!guasti.length, `nessun errore nella pagina${guasti.length ? `: ${guasti.join(' | ')}` : ''}`);
esito(!esterne.size, `nessun'altra chiamata verso l'esterno${esterne.size ? `: ${[...esterne].join(' ')}` : ''}`);
await chiudi();
