// Da abaco a palco e a stilo con copia e incolla: la tabella ha l'aspetto del foglio e solo valori, il grafico porta con sé solo i suoi dati.
import fs from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { chiudi, contesto, esito, esterne, pagina, sito } from './sito.mjs';

const guasti = [], file = (n) => fs.readFileSync(`prova/file/${n}`);
await contesto.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: sito });
pagina.setDefaultTimeout(Number(process.env.ATTESA) || 20000);
pagina.on('pageerror', (e) => guasti.push(e.stack));
await pagina.addInitScript(() => { try { sessionStorage.setItem('desk-visto', '1'); } catch { /* cornice */ } });
await pagina.goto(sito);

const apri = async (nome) => {
  await pagina.evaluate(([n, b]) => { apriFile(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], n)); }, [nome, file(nome).toString('base64')]);
  await pagina.waitForFunction((n) => F && F.nome === n && M && !occupato, nome);
};
const va = (tipo) => pagina.evaluate((t) => attivaScheda(schede.find((x) => x.tipo === t)), tipo);
const premi = async (tasti) => { await pagina.evaluate(() => M.focus()); await pagina.keyboard.press(tasti); await pagina.waitForTimeout(1200); };
const copiaCelle = async (rif) => { await va('foglio'); await pagina.evaluate((r) => { const e = M.Asc.editor; e.wb.getWorksheet().objectRender.controller.resetSelection(); e.asc_findCell(r); }, rif); await premi('Control+c'); };
const copiaGrafico = async () => {
  await va('foglio');
  await pagina.evaluate(() => { const w = M.Asc.editor.wb.getWorksheet(), c = w.objectRender.controller; c.resetSelection(); w.model.Drawings[0].graphicObject.select(c, 0); });
  await premi('Control+c');
};
const diapositiva = async (n) => { await va('slide'); await pagina.evaluate((i) => M.Asc.editor.WordControl.GoToPage(i), n); await pagina.waitForTimeout(400); };
const copiaOggetto = async (n, tabella) => {
  await diapositiva(n);
  await pagina.evaluate((t) => { const d = M.Asc.editor.WordControl.m_oLogicDocument, c = d.GetCurrentController(); c.resetSelection(); c.selectObject(d.GetCurrentSlide().cSld.spTree.find((x) => (t ? x.graphicObject : x.getAllSeries)), 0); }, tabella);
  await premi('Control+c');
};
const quanti = () => pagina.evaluate(() => M.Asc.editor.WordControl.m_oLogicDocument.GetCurrentSlide().cSld.spTree.length);
const salvato = async (tipo) => unzipSync(Buffer.from(await pagina.evaluate(async (t) => [...new Uint8Array(await (await salvaMotore(schede.find((x) => x.tipo === t))).file.arrayBuffer())], tipo)));
const foto = async (n) => { if (process.env.FOTO) { await pagina.waitForTimeout(600); await pagina.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };

const pezzi = (xml, tag) => xml.match(new RegExp(`<${tag}[ >].*?</${tag}>`, 'gs')) ?? [];
const scritto = (xml) => pezzi(xml, 'a:t').map((x) => x.replace(/<[^>]+>/g, '')).join('');
// Tutto il testo del file, comprese le cartelle Excel dentro i grafici.
const tutto = (zip) => Object.entries(zip).map(([n, b]) => (n.endsWith('.xlsx') ? tutto(unzipSync(b)) : /\.(xml|rels)$/.test(n) ? strFromU8(b) : '')).join('\n');
const SEGRETI = ['cella estranea', 'foglio estraneo', 'Riservato', 'Segreto', 'nascosta', 'riga segreta'];
const trapelati = (zip) => SEGRETI.filter((x) => tutto(zip).includes(x));
const cartelle = (zip) => Object.keys(zip).filter((n) => n.endsWith('.xlsx')).map((n) => unzipSync(zip[n]));
const fogli = (cartella) => [...strFromU8(cartella['xl/workbook.xml']).matchAll(/<sheet [^>]*name="([^"]*)"/g)].map((x) => x[1].replaceAll('&apos;', "'"));
const delGrafico = (zip) => cartelle(zip).filter((c) => fogli(c).join() === "Dati d'esempio");
const celle = (cartella) => [...strFromU8(cartella['xl/worksheets/sheet1.xml']).matchAll(/<c r="([A-Z]+\d+)"/g)].map((x) => x[1]).join();
const ATTESE = 'C2,D2,B3,C3,D3,B4,C4,D4,B5,C5,D5,B6,C6,D6';

await apri('presentazione-ricca.pptx');
await apri('da-copiare.xlsx');
await foto('incolla-foglio');

// ---------- tabella in palco ----------
await copiaCelle('B2:F8');
await diapositiva(4);
const prima = await quanti();
await premi('Control+v');
esito(await quanti() === prima + 1, 'Ctrl+V mette una tabella nella diapositiva');
await foto('incolla-tabella');
let zip = await salvato('slide');
const tabella = pezzi(strFromU8(zip['ppt/slides/slide5.xml']), 'a:tbl')[0] ?? '', righe = pezzi(tabella, 'a:tr').map((r) => pezzi(r, 'a:tc'));
const testi = righe.map((r) => r.map(scritto).join('|'));
esito(testi.join(' ') === 'Mese|Previsto|Fatto|Nota Gen|1.200,00|1.100,50| Feb|1.300,00|1.420,00| Mar|900,00|950,00| Apr|1.500,00|1.480,00| Totale|4.900,00|4.950,50|da rivedere', `valori con il formato del foglio, senza riga e colonna nascoste: ${testi.join(' ')}`);
esito(!/tableStyleId/.test(tabella), 'nessuno stile di tabella aggiunto');
const colore = (cella) => /<a:tcPr.*?<\/a:lnB>.*?<a:solidFill><a:srgbClr val="(\w+)"|<a:tcPr(?:(?!<a:ln).)*<a:solidFill><a:srgbClr val="(\w+)"/s.exec(cella)?.slice(1).find(Boolean);
const carattere = (cella) => /<a:rPr.*?<\/a:rPr>/s.exec(cella)?.[0] ?? '';
esito(colore(righe[0][0]) === '2F4858' && /FFFFFF/.test(carattere(righe[0][0])) && / b="(1|true)"/.test(carattere(righe[0][0])) && /algn="ctr"/.test(righe[0][0]), 'intestazione con fondo, colore, grassetto e centratura del foglio');
esito(colore(righe[2][2]) === 'FFC7CE' && /9C0006/.test(carattere(righe[2][2])) && !colore(righe[2][1]), 'i colori della formattazione condizionale, solo dove ci sono');
esito(/<a:lnT[^>]*>\s*<a:solidFill>/.test(righe[5][0]) && !/<a:lnB[^>]*>\s*<a:solidFill>/.test(righe[3][0]), 'i bordi del foglio, e solo quelli');
const larghe = [...tabella.matchAll(/<a:gridCol w="(\d+)"/g)].map((x) => Number(x[1]));
esito(larghe.length === 4 && Math.abs(larghe[0] / larghe[1] - 2) < 0.15 && Math.abs(larghe[3] / larghe[1] - 1.5) < 0.15, `colonne in proporzione: ${larghe}`);
esito(!trapelati(zip).length, `nel file non c'è altro del foglio: ${trapelati(zip)}`);
await pagina.click('#annulla');
await pagina.waitForTimeout(400);
esito(await quanti() === prima && await pagina.isDisabled('#annulla'), 'un solo Annulla la toglie');

await copiaCelle('B2:F8');
await diapositiva(4);
await pagina.evaluate(() => M.Asc.editor.Paste());
await pagina.waitForTimeout(1200);
esito(await quanti() === prima + 1 && await pagina.evaluate(() => M.Asc.editor.WordControl.m_oLogicDocument.GetCurrentSlide().cSld.spTree.at(-1).graphicObject.TableStyle === null), 'anche con il pulsante Incolla');
await pagina.click('#annulla');
await pagina.waitForTimeout(400);

// ---------- grafico in palco ----------
await copiaGrafico();
await diapositiva(1);
const senza = await quanti();
await premi('Control+v');
esito(await quanti() === senza + 1, 'Ctrl+V mette il grafico');
await foto('incolla-grafico');
zip = await salvato('slide');
esito(delGrafico(zip).length === 1 && celle(delGrafico(zip)[0]) === ATTESE, `nel grafico solo il suo foglio e le sue celle: ${delGrafico(zip).map(celle)}`);
esito(delGrafico(zip).every((c) => !/<f[ >]/.test(strFromU8(c['xl/worksheets/sheet1.xml']))) && !trapelati(zip).length, `solo valori, e nient'altro del file Excel: ${trapelati(zip)}`);
const grafico = Object.keys(zip).filter((n) => /charts\/chart\d+\.xml$/.test(n)).map((n) => strFromU8(zip[n])).find((x) => x.includes('esempio')) ?? '';
const citate = [...grafico.matchAll(/<c:f>([^<]*)/g)].map((x) => x[1].replaceAll('&apos;', "'"));
esito(citate.length === 6 && citate.every((x) => /^'Dati d''esempio'!\$[BCD]\$\d/.test(x)) && /<c:externalData/.test(grafico), `gli indirizzi sono quelli del foglio: ${citate.join(' ')}`);

// "Modifica dati": la finestra si apre senza errori, e ciò che si scrive arriva al grafico.
await pagina.evaluate(() => M.Asc.editor.asc_editChartInFrameEditor());
const dati = await pagina.waitForFunction(() => { const w = M.document.querySelector('iframe[src*="index_internal"]')?.contentWindow; return w?.Asc?.editor?.wbModel?.aWorksheets?.[0]?.sName && w.Asc.editor.canEdit(); }).then(() => pagina.frames().find((f) => f.url().includes('index_internal')));
await pagina.waitForTimeout(3000);
await foto('incolla-modifica-dati');
await dati.evaluate(() => { Asc.editor.asc_findCell('C3'); Asc.editor.asc_enableKeyEvents(true); window.focus(); });
await pagina.keyboard.type('5000');
await pagina.keyboard.press('Enter');
await pagina.waitForTimeout(800);
const primo = () => pagina.evaluate(() => M.Asc.editor.WordControl.m_oLogicDocument.GetCurrentSlide().cSld.spTree.find((x) => x.getAllSeries).getAllSeries()[0].val.numRef.numCache.pts[0].val);
esito(Number(await primo()) === 5000, `"Modifica dati" funziona sul grafico incollato: ${await primo()}`);
await dati.parentFrame().locator('.asc-window .header .tools .close').last().click({ force: true });
await pagina.waitForTimeout(1500);
for (let i = 0; i < 4 && await pagina.isEnabled('#annulla'); i++) { await pagina.click('#annulla'); await pagina.waitForTimeout(400); }
esito(await quanti() === senza && await pagina.isDisabled('#annulla'), 'Annulla riporta a prima del grafico');

// ---------- copie dentro palco: restano come le fa il motore ----------
const originale = unzipSync(file('presentazione-ricca.pptx')), sua = pezzi(strFromU8(originale['ppt/slides/slide3.xml']), 'a:tbl')[0];
await copiaOggetto(2, true);
await diapositiva(4);
await premi('Control+v');
await copiaOggetto(3, false);
await diapositiva(4);
await premi('Control+v');
zip = await salvato('slide');
const stile = /<a:tableStyleId>([^<]+)/, copia = pezzi(strFromU8(zip['ppt/slides/slide5.xml']), 'a:tbl')[0] ?? '';
esito(stile.test(sua) && stile.exec(copia)?.[1] === stile.exec(sua)[1], 'una tabella copiata in palco tiene il suo stile');
const sueCartelle = cartelle(zip).map((c) => `${fogli(c)}:${celle(c)}`);
esito(sueCartelle.length === 2 && sueCartelle[0] === sueCartelle[1] && sueCartelle[0] === cartelle(originale).map((c) => `${fogli(c)}:${celle(c)}`)[0], `un grafico copiato in palco tiene la sua cartella: ${sueCartelle}`);

// ---------- stilo ----------
await apri('documento-ricco.docx');
const inizio = () => pagina.evaluate(() => M.Asc.editor.WordControl.m_oLogicDocument.MoveCursorToStartPos(false));
await copiaGrafico();
await va('testo');
await inizio();
await premi('Control+v');
await copiaCelle('B2:F8');
await va('testo');
await inizio();
await premi('Control+v');
await foto('incolla-stilo');
zip = await salvato('testo');
const inStilo = pezzi(strFromU8(zip['word/document.xml']), 'w:tbl')[0] ?? '';
esito(delGrafico(zip).length === 1 && celle(delGrafico(zip)[0]) === ATTESE && !trapelati(zip).length, `in stilo il grafico porta solo i suoi dati: ${trapelati(zip)}`);
esito(/1\.200,00/.test(inStilo) && /2F4858/i.test(inStilo) && /FFC7CE/i.test(inStilo), 'in stilo la tabella ha i valori e i colori del foglio');

esito(!guasti.length && !esterne.size, `nessun errore di pagina, nessuna chiamata fuori: ${[...guasti, ...esterne].join(' | ')}`);
await chiudi();
