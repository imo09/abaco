// La dettatura dentro l'app. Il riconoscimento della voce e Claude sono simulati: nessun microfono vero.
import fs from 'node:fs';
import { chiudi, contesto, esito, esterne, pagina, sito } from './sito.mjs';

const guasti = [];
process.on('exit', () => guasti.length && console.log('guasti:', guasti.join(' | ')));
// Un riconoscimento finto: "dici" fa arrivare parole provvisorie o una frase conclusa, come fa il browser.
const finta = () => {
  try { sessionStorage.setItem('desk-visto', '1'); } catch { /* cornice */ }
  window.partite = 0;
  window.SpeechRecognition = class {
    start() { window.orecchio = this; window.partite++; }
    stop() { setTimeout(() => this.onend?.(), 20); }
    abort() { this.onend?.(); }
  };
  window.dici = (frase, conclusa = true) => orecchio.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: frase }], { isFinal: conclusa })] });
};
const prepara = async (p) => { p.setDefaultTimeout(Number(process.env.ATTESA) || 20000); p.on('pageerror', (e) => guasti.push(e.stack)); await p.addInitScript(finta); await p.goto(sito); };
const apri = async (nome, p = pagina) => {
  await p.evaluate(([n, b]) => { apriFile(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], n)); }, [nome, fs.readFileSync(`prova/file/${nome}`).toString('base64')]);
  await p.waitForFunction((n) => F && F.nome === n && M && !occupato, nome);
};
const testi = (p = pagina) => p.evaluate(async () => (await logica()).documento(M, 'x').paragrafi.map((x) => x.testo).filter(Boolean));
const dici = (...a) => pagina.evaluate((x) => dici(...x), a);
const finche = async (atteso) => {   // waitForFunction non aspetta le funzioni asincrone
  let ora;
  for (const fine = Date.now() + 8000; Date.now() < fine; await pagina.waitForTimeout(50)) if (JSON.stringify(ora = await testi()) === JSON.stringify(atteso)) return true;
  console.log('atteso', atteso, 'trovato', ora);
  return false;
};
const nelDocumento = () => pagina.mouse.click(500, 420);
const modo = () => pagina.locator('#ascolto .segmenti [aria-pressed=true]').textContent();
const foto = async (n, p = pagina) => { if (process.env.FOTO) { await p.waitForTimeout(600); await p.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };
const ferma = () => pagina.waitForFunction(() => !ascolto);

let risposta = (x) => x; const partite = [];
await contesto.route('https://api.anthropic.com/**', (r) => {
  const q = r.request().postDataJSON(), frase = q.messages[0].content.split('FRASE\n')[1];
  partite.push(q);
  const content = q.tools ? [{ type: 'text', text: '{"messaggio": "Capito.", "operazioni": []}' }] : [{ type: 'text', text: JSON.stringify({ frase: risposta(frase) }) }];
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ stop_reason: 'end_turn', content }) });
});

await prepara(pagina);
await pagina.click('#nuovo-testo');
await pagina.waitForFunction(() => F && M && !occupato);

// ---------- accendere, testo, comandi ----------
await pagina.click('#voce');
esito((await pagina.textContent('dialog')).includes('mandare l\'audio al suo fornitore'), 'la prima volta l\'app dice dove può andare la voce');
await foto('voce-avviso');
await pagina.click('text=Accendi il microfono');
await pagina.waitForSelector('#ascolto:visible');
esito(await modo() === 'Testo' && await pagina.evaluate(() => orecchio.lang === 'it-IT' && orecchio.continuous && partite === 1), 'nel documento la voce diventa testo; italiano, ascolto continuo');
await dici('la fornitura avviene', false);
esito(await pagina.textContent('.parole') === 'la fornitura avviene' && !(await testi()).length, 'le parole in arrivo si leggono nella striscia, non ancora nel testo');
await foto('ascolto');
await dici('la fornitura avviene lunedì punto');
await dici('la posa virgola invece virgola martedì punto nuovo paragrafo totale');
esito(await finche(['La fornitura avviene lunedì. La posa, invece, martedì.', 'Totale']), 'due frasi attaccate entrano in ordine, con punteggiatura, maiuscole e a capo');
await dici('da togliere');
await finche(['La fornitura avviene lunedì. La posa, invece, martedì.', 'Totale da togliere']);
await dici('cancella l\'ultima frase');
esito(await finche(['La fornitura avviene lunedì. La posa, invece, martedì.', 'Totale']), '"cancella l\'ultima frase" toglie solo quella');
esito(!partite.length, 'senza chiave nulla parte verso Claude');
await pagina.evaluate(() => orecchio.onend());
await pagina.waitForFunction(() => partite === 2);
esito(await pagina.isVisible('#ascolto'), 'se il browser si ferma dopo una pausa, l\'ascolto riparte da solo');
await dici('ferma');
await ferma();
esito(await pagina.isHidden('#ascolto'), '"ferma" spegne il microfono');

// ---------- F8, Esc, e chi decide il modo ----------
await nelDocumento();
await pagina.keyboard.press('F8');
await pagina.waitForSelector('#ascolto:visible');
esito(!await pagina.locator('dialog').count() && await modo() === 'Testo', 'F8 dal documento accende il microfono, senza ripetere l\'avviso');
await pagina.keyboard.press('Control+a');
await pagina.waitForFunction(() => document.querySelector('#modo-istruzione').getAttribute('aria-pressed') === 'true');
esito(true, 'con del testo selezionato la voce è un\'istruzione');
await dici('rendi più formale');
await pagina.waitForSelector('#pannello:visible');
esito(await pagina.inputValue('#richiesta') === 'Rendi più formale' && (await testi()).length === 2, 'l\'istruzione va nella casella del pannello, non nel testo');
await pagina.click('#modo-testo');
esito(await modo() === 'Testo', 'il modo si cambia con un tocco');
await nelDocumento();
await pagina.waitForTimeout(200);
await pagina.click('#richiesta');
esito(await modo() === 'Istruzione', 'con il cursore nel pannello è di nuovo un\'istruzione');
await pagina.fill('#richiesta', '');
await pagina.keyboard.press('Escape');
await ferma();
esito(await pagina.isVisible('#pannello'), 'Esc spegne il microfono e lascia il pannello');

// ---------- seconda passata, con la chiave ----------
await pagina.evaluate(() => usaChiave('sk-ant-prova-0123456789', false));
await pagina.evaluate(() => { F.modificato = F.sporco = false; });   // il documento di prima non serve più
await apri('documento-ricco.docx');
const base = await testi();
await nelDocumento();
await pagina.evaluate(async () => { const L = await logica(); await L.inCoda(M, () => L.vaiA(M, L.documento(M, 'x').paragrafi.find((p) => p.testo === 'Indice da aggiornare').id)); });
await pagina.keyboard.press('End');
await pagina.keyboard.press('Enter');
const con = (t) => base.flatMap((x) => (x === 'Indice da aggiornare' ? [x, t] : [x]));
await pagina.keyboard.press('F8');
await pagina.waitForSelector('#ascolto:visible');
risposta = () => 'La consegna è martedì.';
await dici('la consegna è lunedì anzi no martedì');
esito(await finche(con('La consegna è martedì.')), 'con la chiave la frase entra e poi si corregge da sola');
const q = partite.at(-1);
esito(q.model.includes('haiku') && q.output_config.effort === 'low' && q.output_config.format.type === 'json_schema' && q.messages[0].content.includes('Indice da aggiornare'), 'alla correzione vanno la frase e le righe prima, non tutto il documento');
await pagina.click('text=Com\'era detto');
esito(await finche(con('La consegna è lunedì anzi no martedì')), '"Com\'era detto" riporta le parole dette');
await dici('cancella l\'ultima frase');
await finche(base);
risposta = () => 'Il prezzo è 250 euro.';
await dici('il prezzo è 150 euro');
await pagina.waitForSelector('text=cambierebbe numeri o nomi');
esito((await testi()).includes('Il prezzo è 150 euro'), 'se la correzione cambia un numero non si applica: si chiede');
await foto('dettato-chiede');
await pagina.click('text=Lascia com\'è');
esito((await testi()).includes('Il prezzo è 150 euro'), '"Lascia com\'è" non tocca nulla');
await dici('ferma');
await ferma();
// con "Mostra nel testo"
await pagina.click('#nel-testo');
await nelDocumento();
await pagina.evaluate(async () => { const L = await logica(); await L.inCoda(M, () => L.vaiA(M, L.documento(M, 'x').paragrafi.find((p) => p.testo.startsWith('Il prezzo')).id)); });
await pagina.keyboard.press('End');
risposta = (x) => x.replace('perche', 'perché');
await pagina.keyboard.press('F8');
await pagina.waitForSelector('#ascolto:visible');
await dici('perche serve');
await pagina.waitForSelector('text=Dettato, corretto nel testo');
esito(await pagina.evaluate(async () => (await logica()).revisioni(M).some((r) => r.get_UserId().startsWith('dettato-'))), 'con "Mostra nel testo" la correzione è una revisione');
await pagina.locator('.voce').last().locator('text=Accetta').click();
await pagina.waitForSelector('text=correzione accettata');
esito((await testi()).includes('Il prezzo è 150 euro perché serve'), 'e si accetta dal pannello');

// ---------- istruzione che parte da sola ----------
await pagina.click('#richiesta');
const prima = partite.length;
await dici('riassumi il documento');
await pagina.waitForSelector('.domanda >> text=Riassumi il documento');
await pagina.waitForSelector('text=Capito.');
esito(partite.length === prima + 1 && partite.at(-1).tools.length === 1, 'un\'istruzione detta parte da sola dopo due secondi di silenzio');

// ---------- guasti ----------
await pagina.evaluate(() => { orecchio.onerror({ error: 'not-allowed' }); orecchio.onend(); });
await ferma();
await pagina.waitForSelector('text=Microfono negato');
esito(true, 'microfono negato: lo dice e si spegne');

// ---------- presentazione ----------
await apri('presentazione-ricca.pptx');
const diapositive = () => pagina.evaluate(async () => (await logica()).presentazione(M, 'x').paragrafi.map((p) => p.testo));
const finoA = async (prova) => { let ora; for (const fine = Date.now() + 8000; Date.now() < fine; await pagina.waitForTimeout(50)) if (prova(ora = await diapositive())) return true; console.log('trovato', ora); return false; };
const cursoreIn = async (inizio, tasto = 'End') => { await pagina.evaluate(async (t) => { const L = await logica(); await L.inCoda(M, () => L.vaiASlide(M, L.presentazione(M, 'x').paragrafi.find((p) => p.testo.startsWith(t)).id)); spostato({ view: M }); }, inizio); await pagina.frames().find((f) => f.url().includes('presentationeditor')).evaluate(() => window.focus()); await pagina.keyboard.press(tasto); await pagina.waitForTimeout(150); };
await pagina.evaluate(() => { posto = ''; document.activeElement?.blur(); });
await pagina.click('#voce');
await pagina.waitForSelector('#ascolto:visible');
esito(await modo() === 'Istruzione' && await pagina.locator('#modo-testo').count() === 0 && (await pagina.textContent('.parole')).includes('Per scrivere tocca un testo'), 'in una presentazione, senza un cursore in un testo la voce è un\'istruzione, e si dice come scrivere');
await cursoreIn('Collaudo');
await pagina.waitForSelector('#modo-testo');
esito(await modo() === 'Testo', 'toccando un testo diventa testo');
const partenza = await diapositive();
risposta = (x) => x.replace('lunedì anzi no martedì', 'martedì');
await dici('punto nuovo paragrafo firma lunedì anzi no martedì');
esito(await finoA((t) => t[6] === 'Collaudo entro marzo.' && t[7] === 'Firma martedì'), 'la frase entra al cursore, va a capo nell\'elenco, e con la chiave si corregge');
await foto('dettato-palco');
await pagina.locator('.voce').last().locator('text=Com\'era detto').click();
esito(await finoA((t) => t[7] === 'Firma lunedì anzi no martedì'), '"Com\'era detto" vale anche qui');
await dici('cancella l\'ultima frase');
esito(await finoA((t) => t[6] === 'Collaudo entro marzo' && t[7] === ''), '"cancella l\'ultima frase" toglie le parole');
for (let i = 0; i < 4 && await pagina.isEnabled('#annulla'); i++) { await pagina.click('#annulla'); await pagina.waitForTimeout(150); }
esito(JSON.stringify(await diapositive()) === JSON.stringify(partenza) && await pagina.isDisabled('#annulla'), 'ogni passaggio è un Annulla solo');
await cursoreIn('Collaudo', 'Control+a');
await pagina.waitForFunction(() => document.querySelector('#modo-istruzione').getAttribute('aria-pressed') === 'true');
esito(true, 'con del testo scelto è un\'istruzione');
const note = await pagina.locator('.cornice').evaluateAll((t) => { const r = t.find((x) => getComputedStyle(x).visibility === 'visible').getBoundingClientRect(); return [r.left + r.width * 0.35, r.bottom - 42]; });
await pagina.mouse.click(...note);
await pagina.waitForFunction(() => document.querySelector('#modo-testo')?.getAttribute('aria-pressed') === 'true');
await pagina.keyboard.press('End');
await dici('e del collaudo');
esito(await finoA((t) => t.some((x) => /^Ricordare i 30 giorni del contratto\. ?E del collaudo/.test(x))), 'si detta anche nelle note, toccandole');
await foto('dettato-note');
await dici('ferma');
await ferma();
await pagina.evaluate(() => { F.modificato = F.sporco = false; });

// ---------- foglio ----------
await apri('prova-1-ricco.xlsx');
await pagina.click('#voce');
await pagina.waitForSelector('#ascolto:visible');
esito(await modo() === 'Istruzione' && await pagina.locator('#modo-testo').count() === 0, 'in un foglio la voce è sempre un\'istruzione');
await pagina.evaluate(() => { location.hash = '#impostazioni'; });
await ferma();
esito(true, 'uscendo dal file il microfono si spegne');
await pagina.waitForSelector('#dettatura');
await pagina.evaluate(() => { for (const d of document.querySelectorAll('#documenti, #dettatura')) d.open = true; });
await foto('impostazioni-voce');
await pagina.click('#dettatura-fedele');
esito(await pagina.evaluate(() => JSON.parse(localStorage.getItem('desk-preferenze')).dettatura) === 'fedele', 'il livello si sceglie nelle Impostazioni');

// ---------- telefono, e browser che non trascrive ----------
const telefono = await contesto.browser().newContext({ viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
const t = await telefono.newPage();
await prepara(t);
await t.evaluate(() => localStorage.setItem('desk-voce', '1'));
await apri('documento-ricco.docx', t);
await t.click('#voce');
await t.waitForSelector('#ascolto:visible');
await t.evaluate(() => dici('una frase abbastanza lunga da non stare tutta quanta in una riga', false));
await foto('telefono-ascolto', t);
esito(await t.evaluate(() => !orecchio.continuous && document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#ascolto button')].every((b) => b.getBoundingClientRect().height >= 44)), 'telefono: a frasi, senza scorrimento laterale, bersagli di 44 pixel');
const muto = await contesto.browser().newContext();
const m = await muto.newPage();
await m.addInitScript(() => { try { sessionStorage.setItem('desk-visto', '1'); } catch { /* cornice */ } delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
await m.goto(sito);
await m.click('#nuovo-testo');
await m.waitForFunction(() => F && M && !occupato);
esito(await m.locator('#voce').count() === 0, 'dove il browser non trascrive il microfono non compare');

esito(!guasti.length, 'nessun errore nella pagina');
esito([...esterne].every((u) => u.startsWith('https://api.anthropic.com/')), 'nessuna chiamata verso l\'esterno, salvo Claude');
await chiudi();
