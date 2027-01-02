// Il confronto fra due versioni di un documento, dal menu Altro: l'esito, i due versi, i casi in cui non si può.
import fs from 'node:fs';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { chiudi, contesto, esito, esterne, pagina, sito } from './sito.mjs';

const guasti = [], file = (n) => fs.readFileSync(`prova/file/${n}`);
const prepara = async (p) => {
  p.setDefaultTimeout(Number(process.env.ATTESA) || 20000);
  p.on('pageerror', (e) => guasti.push(e.stack));
  await p.addInitScript(() => { try { sessionStorage.setItem('desk-visto', '1'); } catch { /* cornice */ } delete window.showSaveFilePicker; });
  await p.goto(sito);
};
const apri = async (nome, byte, p = pagina) => {
  await p.evaluate(([n, b]) => { apriFile(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], n)); }, [nome, byte.toString('base64')]);
  await p.waitForFunction((n) => F && F.nome === n && M && !occupato, nome);
};
const ferma = (p) => p.waitForFunction(() => !document.querySelector('dialog') && !history.state?.finestra);
const scegli = async (testo, p = pagina) => { await p.click(`dialog >> text=${testo}`); await ferma(p); };
const confronta = async (nome, byte, recente, p = pagina) => {
  await p.click('#altro');
  const [scelta] = await Promise.all([p.waitForEvent('filechooser'), p.click('#menu-confronta')]);
  await scelta.setFiles({ name: nome, mimeType: 'application/octet-stream', buffer: byte });
  if (recente) await scegli(recente, p);
};
const finito = (p = pagina) => p.waitForFunction(() => F && / - confronto\.docx$/.test(F.nome) && M && !occupato);
const testi = (p = pagina) => p.evaluate(async () => { const L = await logica(); return L.modelloTesto(M).GetAllParagraphs().map(L.testoDi).filter(Boolean).join('\n'); });
// Le revisioni come si leggono: -tolto, +aggiunto
const segni = (p = pagina) => p.evaluate(async () => (await logica()).revisioni(M).flatMap((r) => ({ 1: [`+${r.get_Value()}`], 2: [`-${r.get_Value()}`] })[r.get_Type()] ?? []));
const decidi = (come) => pagina.evaluate(async (c) => (await logica()).inCoda(M, () => M.Asc.editor[c]()), come);
const foto = async (n, p = pagina) => { if (process.env.FOTO) { await p.waitForTimeout(600); await p.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };

// La versione nuova: la vecchia con un numero, un importo e una parola cambiati, e un paragrafo in più.
const vecchia = file('documento-ricco.docx'), zip = unzipSync(vecchia);
let xml = strFromU8(zip['word/document.xml']);
const cambia = (da, a) => { if (!xml.includes(da)) throw new Error(`manca ${da}`); xml = xml.replace(da, a); };
cambia('30 giorni', '45 giorni');
cambia('1.200,00', '1.320,00');
cambia('Indice da aggiornare', 'Indice aggiornato');
const fine = xml.lastIndexOf('<w:sectPr');
xml = `${xml.slice(0, fine)}<w:p><w:r><w:t>Clausola del tutto nuova.</w:t></w:r></w:p>${xml.slice(fine)}`;
const nuova = Buffer.from(zipSync({ ...zip, 'word/document.xml': strToU8(xml) }));

await prepara(pagina);
await apri('nuova.docx', nuova);
const testoNuovo = await testi();
await apri('contratto.docx', vecchia);
const testoVecchio = await testi();

// ---------- la vecchia è aperta, si sceglie la nuova ----------
await confronta('nuova.docx', nuova, 'Quello scelto');
await finito();
const visti = await segni();
esito(await pagina.textContent('#titolo') === 'contratto - confronto.docx' && await pagina.textContent('#stato') === 'Da salvare', 'esce un documento nuovo, da salvare');
esito(['-30', '+45', '-1.200,00', '+1.320,00', '+Clausola del tutto nuova.'].every((x) => visti.includes(x)) && visti.length < 12, `le differenze sono revisioni, con i numeri interi: ${visti.join(' | ')}`);
esito(await pagina.locator('text=Confronto fra due versioni').count() === 1, 'si dice come leggerle');
esito(await pagina.isDisabled('#annulla'), 'il confronto non si annulla');
await foto('confronto');
await decidi('asc_AcceptAllChanges');
esito(await testi() === testoNuovo, 'accettandole tutte si ha la versione nuova');
await pagina.click('#annulla');
await pagina.waitForFunction(async () => (await logica()).revisioni(M).length > 0);
esito((await segni()).join() === visti.join() && await pagina.isDisabled('#annulla'), 'un Annulla riporta le revisioni, e più indietro non si va');
await decidi('asc_RejectAllChanges');
esito(await testi() === testoVecchio, 'rifiutandole tutte si ha la versione vecchia');
await pagina.click('#annulla');
await pagina.waitForFunction(async () => (await logica()).revisioni(M).length > 0);
const [scaricato] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#salva')]);
const salvato = strFromU8(unzipSync(fs.readFileSync(await scaricato.path()))['word/document.xml']);
esito(scaricato.suggestedFilename() === 'contratto - confronto.docx' && /<w:ins [^>]*>.*?1\.320,00/s.test(salvato) && /<w:delText[^>]*>1\.200,00</.test(salvato), 'il file salvato contiene le revisioni');

// ---------- la nuova è aperta, con una modifica non salvata, e si sceglie la vecchia ----------
await apri('contratto.docx', nuova);
await pagina.evaluate(async () => { await nelGruppo(attiva, (L, fine) => L.gruppo(M, () => { L.vaiA(M, L.documento(M, 'x').paragrafi.find((p) => p.testo.startsWith('Clausola')).id); M.AscBuilder.Word.Api.GetDocument().EnterText('Mia. '); }, fine)); });
await pagina.waitForFunction(() => F.modificato);
await confronta('contratto.docx', vecchia, 'Quello aperto');
esito((await pagina.textContent('dialog')).includes('modifiche non ancora salvate'), 'con modifiche da salvare lo si chiede prima');
await scegli('Non salvare');
await finito();
const inversi = await segni();
esito(inversi.includes('-1.200,00') && inversi.includes('+1.320,00') && inversi.some((x) => x.includes('Mia. Clausola')), 'al contrario il verso resta dalla vecchia alla nuova, comprese le modifiche appena fatte');

// ---------- due versioni uguali, e file che non vanno ----------
await pagina.evaluate(() => { F.modificato = F.sporco = F.daParte = false; });
await apri('contratto.docx', vecchia);
await confronta('copia.docx', vecchia, 'Quello scelto');
await finito();
esito(!(await segni()).length && await pagina.locator('text=Nessuna differenza fra le due versioni').count() === 1, 'due versioni uguali: lo dice');
await pagina.evaluate(() => { F.modificato = F.sporco = F.daParte = false; });
await apri('contratto.docx', vecchia);
await confronta('macro.docm', file('macro-documento.docm'));
esito((await pagina.textContent('dialog')).includes('Un documento si confronta con un file .docx'), 'un .docm non si sceglie');
await scegli('Ho capito');
await confronta('rotto.docx', Buffer.from('PK rovinato'), 'Quello aperto');
await pagina.waitForSelector('dialog >> text=Confronto non riuscito');
esito((await pagina.textContent('dialog')).includes('non sono stati toccati'), 'un file rovinato: lo dice');
await scegli('Ho capito');
await apri('macro-documento.docm', file('macro-documento.docm'));
const conMacro = await testi();
await confronta('vecchia.docx', vecchia, 'Quello aperto');
await finito();
esito(await pagina.evaluate(() => !F.lettura) && (await decidi('asc_AcceptAllChanges'), await testi()) === conMacro, 'un .docm aperto si confronta, in un .docx nuovo');

// ---------- telefono ----------
const telefono = await contesto.browser().newContext({ viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 }, hasTouch: true, isMobile: true }), t = await telefono.newPage();
await prepara(t);
await apri('contratto.docx', vecchia, t);
await confronta('nuova.docx', nuova, 'Quello scelto', t);
await finito(t);
esito((await segni(t)).includes('+1.320,00'), 'funziona anche su telefono');
await foto('confronto-telefono', t);

esito(!guasti.length && !esterne.size, `nessun errore di pagina, nessuna chiamata fuori ${guasti.join(' | ')} ${[...esterne].join(' ')}`);
await chiudi();
