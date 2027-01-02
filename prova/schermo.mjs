// Regole di fabbrica che si vedono sullo schermo: avvio (R1), ingranaggio (R3), "i" e Guida (R4, R5), temi (R6), misure (R8), versione nuova (R9).
import fs from 'node:fs';
import { cambiati, chiudi, esito, pagina, sito } from './sito.mjs';

const VERSIONE = JSON.parse(fs.readFileSync('app/versione.json')).versione, guasti = [];
pagina.setDefaultTimeout(20000);
pagina.on('pageerror', (e) => guasti.push(e.message));
const foto = async (n) => { if (process.env.FOTO) { await pagina.waitForTimeout(300); await pagina.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };
const avvio = () => pagina.evaluate(() => document.documentElement.dataset.avvio ?? 'niente');
const daCapo = async () => { await pagina.evaluate(() => sessionStorage.clear()); await pagina.goto('about:blank'); await pagina.goto(sito); };

// ---------- avvio ----------
await pagina.goto(sito);
esito(await avvio() === 'tempo' && (await pagina.textContent('#avvio')).includes(`versione ${VERSIONE}`), 'schermata di avvio a tempo, con la versione');
await foto('avvio');
await pagina.waitForFunction(() => !document.documentElement.dataset.avvio, null, { timeout: 4000 });
await pagina.reload();
esito(await avvio() === 'niente', 'alla ricarica non torna');
await pagina.click('#ingranaggio');
await pagina.click('#avvio-tocco');
await daCapo();
await pagina.waitForTimeout(3000);
esito(await avvio() === 'tocco', 'a tocco: resta finché non si tocca');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => !document.documentElement.dataset.avvio);
await pagina.click('#ingranaggio');
await pagina.click('#avvio-no');
await daCapo();
esito(await avvio() === 'niente', 'spenta: non compare');

// ---------- "i", Guida, Indietro ----------
await pagina.click('[data-i=apertura]');
await pagina.click('text=Approfondisci');
esito(await pagina.waitForSelector('#guida-apertura[open]').then(() => true, () => false), 'dalla "i" si arriva alla voce giusta della Guida');
await pagina.goBack();
esito(await pagina.waitForSelector('#apri-foglio').then(() => true, () => false), 'Indietro torna alla schermata di prima');

// ---------- temi ----------
await pagina.click('#ingranaggio');
await pagina.click('#tema-scuro');
await pagina.reload();
esito(await pagina.evaluate(() => document.documentElement.dataset.tema) === 'scuro', 'il tema scelto resta dopo la ricarica');
await pagina.click('#tema-auto');
await pagina.emulateMedia({ colorScheme: 'light' });
esito(await pagina.waitForFunction(() => document.documentElement.dataset.tema === 'chiaro').then(() => true, () => false), 'automatico segue il sistema');

// ---------- app: quattro schede in Inizio, e i colori dell'app in vista ----------
await pagina.goto(`${sito}/#`);
await pagina.waitForSelector('.app');
const tessere = await pagina.locator('.app').evaluateAll((t) => t.map((x) => [x.dataset.app, getComputedStyle(x).backgroundColor, x.querySelectorAll('button').length]));
esito(tessere.map(([a, , n]) => a + n).join(' ') === 'abaco2 stilo2 palco2 modulo1' && new Set(tessere.map((x) => x[1])).size === 4, 'Inizio: abaco, stilo, palco e modulo con i loro comandi, ognuno con il suo colore');
await foto('inizio');
await pagina.click('#nuovo-foglio');
await pagina.waitForFunction(() => M && F && !occupato, null, { timeout: 60000 });
const veste = () => pagina.evaluate(() => { const ruolo = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return [document.documentElement.dataset.app, document.querySelector('#marca svg').dataset.app, ruolo('--accento'), document.querySelector('meta[name="theme-color"]').content === ruolo('--tinta')]; });
const dentro = await veste();
await foto('foglio');
await pagina.click('#chiudi-file');
await pagina.waitForSelector('#apri-foglio');
const fuori = await veste();
esito(dentro[0] === 'abaco' && dentro[1] === 'abaco' && fuori[0] === 'desk' && fuori[1] === 'desk' && dentro[2] !== fuori[2] && dentro[3] && fuori[3], `barra, marchio e barra di sistema seguono l'app del file: ${dentro[2]}, poi ${fuori[2]}`);

// ---------- misure: niente scorrimento laterale, bersagli di almeno 44 px ----------
await pagina.goto(`${sito}/#`);
await pagina.evaluate((b) => { apriFile(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], 'un-nome-di-file-davvero-molto-lungo-per-uno-schermo-stretto.xlsm')); }, fs.readFileSync('prova/file/macro-pulsante.xlsm').toString('base64'));
await pagina.waitForFunction(() => M && F && !occupato, null, { timeout: 60000 });
await pagina.evaluate(async () => {
  mostraAssistente();
  await mostraRisposta({ messaggio: 'Una risposta di prova, con una modifica semplice, una in blocco e una scartata.', operazioni: [
    { foglio: 'SheetA', cella: 'D5', valore: 12345.6 }, { tipo: 'riempi', foglio: 'SheetB', intervallo: 'C2:C500', valore: '=IF(ISNUMBER(A2),A2*1.22,"senza importo")' }, { foglio: 'Manca', cella: 'A1', valore: 1 }] });
});
const VISTE = [['', 'inizio'], ['foglio', 'foglio'], ['impostazioni', 'impostazioni'], ['guida', 'guida']];
for (const [larga, alta] of [[320, 568], [360, 740], [390, 844], [1280, 720]]) {
  await pagina.setViewportSize({ width: larga, height: alta });
  const male = [];
  for (const [via, nome] of VISTE) {
    await pagina.evaluate((v) => { location.hash = v; }, via);
    await pagina.waitForFunction((n) => document.body.dataset.vista === n, nome);
    if (nome === 'guida' || nome === 'impostazioni') await pagina.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
    male.push(...await pagina.evaluate((n) => {
      const fuori = [], vede = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width && r.height && s.visibility !== 'hidden'; };
      if (document.documentElement.scrollWidth > innerWidth) fuori.push(`${n}: scorre di lato`);
      for (const e of document.querySelectorAll('button, a, summary, input, textarea, .spunta')) {
        if (!vede(e) || e.closest('p') || e.type === 'checkbox') continue;
        const r = e.getBoundingClientRect(), minimo = e.matches('.spunta') ? 32 : 44;
        if (r.height < minimo - 0.5 || r.left < -0.5 || r.right > innerWidth + 0.5) fuori.push(`${n}: ${e.id || e.textContent.slice(0, 20) || e.getAttribute('aria-label')} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return fuori;
    }, nome));
    if (larga === 360 || larga === 1280) for (const tema of ['chiaro', 'scuro']) { await pagina.evaluate((t) => applicaTema(t), tema); await foto(`${larga}-${nome}-${tema}`); }
  }
  esito(!male.length, `${larga}x${alta}: nessuno scorrimento laterale, bersagli grandi abbastanza${male.length ? `: ${male.join('; ')}` : ''}`);
}

// ---------- versione nuova ----------
await pagina.evaluate(() => { F.modificato = false; F = null; location.hash = ''; });
for (const f of ['index.html', 'sw.js']) cambiati[f === 'index.html' ? '/' : `/${f}`] = fs.readFileSync(`dist/${f}`, 'utf8').replaceAll(VERSIONE, '9.9.9');
cambiati['/sw.js'] = cambiati['/sw.js'].replace(/(desk-9\.9\.9-)\w+/, '$1nuova');
await pagina.waitForFunction(() => navigator.serviceWorker.controller);
await pagina.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
esito(await pagina.waitForSelector('.avviso >> text=Aggiorna').then(() => true, () => false), 'una versione nuova si annuncia, con il pulsante');
await pagina.click('.avviso >> text=Aggiorna');
await pagina.waitForFunction(() => document.querySelector('.avvio-piede .mono')?.textContent === 'versione 9.9.9').catch(() => {});
esito(await pagina.textContent('.avvio-piede .mono') === 'versione 9.9.9', 'Aggiorna passa alla versione nuova');

esito(!guasti.length, `nessun errore nella pagina${guasti.length ? `: ${guasti.join(' | ')}` : ''}`);
await chiudi();
