// Prove della logica dei PDF, senza browser: testo per l'assistente, controllo dei campi e delle traduzioni, file nuovi, risposta a pezzi.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { STRUMENTO_PDF, chiediClaude } from '../logica/claude.mjs';
import { controllaPdf } from '../logica/pdf-operazioni.mjs';
import { ISTRUZIONI_PDF, PRONTE_PDF, mappaPdf, testoPerPdf } from '../logica/pdf-risposta.mjs';
import { eExcel } from '../motore/chirurgo.mjs';
import { creaDocx, creaXlsx } from '../motore/crea.mjs';

const campo = (nome, x = {}) => ({ id: nome, nome, tipo: 'testo', pagina: 1, x: 200, y: 106, aiuto: '', valore: '', opzioni: null, libero: false, massimo: 0, righe: false, obbligatorio: false, fisso: false, ...x });
const D = {
  file: 'finto.pdf',
  pagine: ['Richiesta\nRagione sociale\n', 'Condizioni\nLa consegna avviene entro 30 giorni presso il maga-\nzzino della Ditta Esempio.\n1. I colli sono etichettati.\nVoce Importo\nCemento 1.234,50\nPagina 2 di 2\n'],
  campi: [campo('ditta', { aiuto: 'Nome della ditta', massimo: 20 }), campo('data', { valore: '01/02/2026' }), campo('accetto', { tipo: 'casella', valore: false }), campo('regione', { tipo: 'elenco', opzioni: ['Lazio', 'Umbria'], valore: 'Lazio' }), campo('codice', { fisso: true, valore: 'MF-7' }), campo('note', { righe: true })],
};
const una = (o, richiesta = '', doc = D) => { const r = controllaPdf(doc, [o], richiesta); assert.deepEqual(r.scartate, []); return r.buone[0] ?? r.creazioni[0]; };
const scarto = (o, atteso) => { const r = controllaPdf(D, [o]); assert.equal(r.scartate.length, 1); assert.match(r.scartate[0], atteso); };
const TUTTO = [{ tipo: 'titolo', livello: 1, testo: 'Condizioni' }, { tipo: 'paragrafo', testo: 'La consegna avviene entro 30 giorni presso il magazzino della Ditta Esempio.' }, { tipo: 'elenco', numerato: true, voci: ['I colli sono etichettati.'] }, { tipo: 'tabella', righe: [['Voce', 'Importo'], ['Cemento', '1.234,50']] }];

test('ciò che parte: campi numerati, e le pagine solo senza allegato', () => {
  const con = mappaPdf(D, true), senza = mappaPdf(D, false);
  assert.match(con.testo, /^FILE\nfinto\.pdf, 2 pagine\n\nCAMPI .*\n\[1\|testo\|pagina 1, a 200 punti da sinistra e 106 dall'alto\|al massimo 20 caratteri\] ditta \(Nome della ditta\), adesso: ""\n/);
  assert.ok(con.testo.includes('regione, opzioni: ["Lazio","Umbria"], adesso: "Lazio"') && !con.testo.includes('PAGINE'));
  assert.ok(senza.testo.includes('--- pagina 2 ---\nCondizioni') && senza.fuori === '');
  assert.match(mappaPdf({ ...D, pagine: ['x'.repeat(300000)] }, false).fuori, /prima parte/);
  assert.ok(testoPerPdf('M', 'R').startsWith(ISTRUZIONI_PDF) && testoPerPdf('M', 'R').endsWith('RICHIESTA\nR'));
  for (const t of STRUMENTO_PDF.input_schema.properties.operazioni.items.properties.tipo.enum) assert.ok(ISTRUZIONI_PDF.includes(`"${t}"`), t);
  assert.ok(PRONTE_PDF.every((p) => p.length === 2));
});
test('campi: valori buoni, con prima e dopo', () => {
  const p = una({ tipo: 'compila', campo: 1, valore: 'Ditta Esempio' }, 'la ditta è Ditta Esempio');
  assert.deepEqual([p.titolo, p.prima, p.dopo, p.avvisi, p.passi], ['ditta (Nome della ditta), pagina 1', '', 'Ditta Esempio', [], [{ id: 'ditta', prima: '', valore: 'Ditta Esempio' }]]);
  assert.deepEqual([una({ tipo: 'compila', campo: 3, valore: true }).prima, una({ tipo: 'compila', campo: 3, valore: true }).dopo], ['No', 'Sì']);
  assert.equal(una({ tipo: 'compila', campo: 1, valore: 12.5 }, '12,5').dopo, '12,5');
});
test('campi: la stessa data scritta in due modi non allarma, un numero mai detto sì', () => {
  assert.deepEqual(una({ tipo: 'compila', campo: 2, valore: '05/03/2026' }, 'consegna il 5 marzo 2026').avvisi, []);
  assert.match(una({ tipo: 'compila', campo: 2, valore: '06/03/2026' }, 'consegna il 5 marzo 2026').avvisi[0], /né nel PDF: 6$/);
});
test('campi: ciò che si scarta, con il motivo', () => {
  scarto({ tipo: 'compila', campo: 9, valore: 'x' }, /^campo 9: il campo non esiste/);
  scarto({ tipo: 'compila', campo: 5, valore: 'x' }, /^campo 5 \(codice\): è in sola lettura/);
  scarto({ tipo: 'compila', campo: 4, valore: 'Marche' }, /non è fra le scelte: Lazio, Umbria/);
  scarto({ tipo: 'compila', campo: 1, valore: 'x'.repeat(21) }, /ammette 20 caratteri, non 21/);
  scarto({ tipo: 'compila', campo: 3, valore: 'sì' }, /è una casella/);
  scarto({ tipo: 'compila', campo: 1, valore: 'a\nb' }, /più paragrafi/);
  scarto({ tipo: 'compila', campo: 4, valore: 'Lazio' }, /ha già questo valore/);
  scarto({ tipo: 'cancella' }, /^proposta 1: operazione "cancella" non prevista/);
  scarto({ tipo: 'crea_documento', blocchi: [{ tipo: 'video' }] }, /contenuto "video" non previsto/);
  scarto({ tipo: 'crea_foglio', fogli: [] }, /mancano i fogli/);
  assert.match(controllaPdf(D, [{ tipo: 'compila', campo: 1, valore: 'a' }, { tipo: 'compila', campo: 1, valore: 'b' }]).scartate[0], /è già in un'altra proposta/);
});
test('traduzione: se numeri e nomi tornano nessun avviso, altrimenti si dice quali', () => {
  assert.deepEqual(una({ tipo: 'crea_documento', blocchi: TUTTO }).avvisi, ['numeri del PDF che qui mancano: 1, 2, 2026, 7'], 'contano anche i valori dei campi');
  const pulito = { ...D, campi: [] }, con = (t) => una({ tipo: 'crea_documento', blocchi: [...TUTTO.slice(0, 1), { tipo: 'paragrafo', testo: t }, ...TUTTO.slice(2)] }, '', pulito).avvisi;
  assert.deepEqual(una({ tipo: 'crea_documento', blocchi: TUTTO }, '', pulito).avvisi, []);
  assert.deepEqual(con('La consegna avviene entro 20 giorni presso il magazzino della Ditta Rossi.'), ['numeri che nel PDF non ci sono: 20', 'nomi che nel PDF non ci sono: rossi', 'numeri del PDF che qui mancano: 30', 'nomi del PDF che qui mancano: esempio']);
  assert.match(una({ tipo: 'crea_documento', blocchi: TUTTO }, '', { ...pulito, pagine: ['', ''] }).avvisi[0], /è un'immagine/);
  assert.match(una({ tipo: 'crea_documento', blocchi: TUTTO }, '', { ...pulito, pagine: [...pulito.pagine, ''] }).avvisi[0], /immagini: la pagina 3$/);
});
test('traduzione in foglio e presentazione: nomi dei fogli validi, numeri uguali comunque scritti', () => {
  const f = una({ tipo: 'crea_foglio', fogli: [{ nome: 'Voci: 1/2', righe: [['Voce', 'Importo'], ['Cemento', 1234.5]] }, { nome: 'voci  1 2', righe: [[30]] }] }, '', { ...D, campi: [] });
  assert.deepEqual([f.in, f.fogli.map((x) => x.nome), f.avvisi.filter((x) => /^numeri/.test(x))], ['foglio', ['Voci  1 2', 'voci  1 2 2'], []]);
  const s = una({ tipo: 'crea_presentazione', diapositive: [{ titolo: 'Condizioni', righe: ['30 giorni', { testo: 'colli', livello: 2 }], note: 'x' }] });
  assert.deepEqual([s.in, s.diapositive[0].righe], ['slide', [{ testo: '30 giorni', livello: 1 }, { testo: 'colli', livello: 2 }]]);
});
test('il .docx nuovo: stili, due elenchi numerati che ripartono, tabella con numeri a destra', () => {
  const p = unzipSync(creaDocx(fs.readFileSync('app/nuovo.docx'), [...TUTTO, { tipo: 'elenco', numerato: true, voci: ['a & b < c'] }, { tipo: 'elenco', numerato: false, voci: ['punto'] }])), d = strFromU8(p['word/document.xml']), n = strFromU8(p['word/numbering.xml']);
  assert.ok(d.includes('<w:pStyle w:val="Heading1"/>') && d.includes('a &amp; b &lt; c') && d.includes('<w:numId w:val="2"/>') && d.includes('<w:numId w:val="3"/>') && d.includes('<w:numId w:val="1"/>'));
  assert.equal(n.match(/<w:num /g).length, 3);
  assert.equal(d.match(/<w:jc w:val="right"\/>/g).length, 1);
  assert.ok(d.endsWith('</w:sectPr></w:body></w:document>') && strFromU8(p['[Content_Types].xml']).includes('/word/numbering.xml'));
});
test('il .xlsx nuovo: più fogli, numeri veri, un testo che comincia con "=" resta testo', () => {
  const b = creaXlsx(fs.readFileSync('app/nuovo.xlsx'), [{ nome: 'Voci & altro', righe: [['Voce', 'Importo'], ['=1+1', 1234.5], ['x', 3]] }, { nome: 'Due', righe: [['a']] }]), p = unzipSync(b), t = (f) => strFromU8(p[f]);
  assert.ok(eExcel(b));
  assert.ok(t('xl/worksheets/sheet1.xml').includes('<c r="B2" s="2"><v>1234.5</v></c>') && t('xl/worksheets/sheet1.xml').includes('<t xml:space="preserve">=1+1</t>') && !t('xl/worksheets/sheet1.xml').includes('<f>'));
  assert.ok(t('xl/workbook.xml').includes('name="Voci &amp; altro"') && t('xl/workbook.xml').includes('name="Due"') && t('xl/_rels/workbook.xml.rels').includes('sheet2.xml') && t('xl/styles.xml').includes('cellXfs count="3"'));
});

// ---------- Claude: il PDF allegato e la risposta a pezzi ----------
const eventi = (elenco) => elenco.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
const aPezzi = (testo, n = 7) => new Response(new ReadableStream({ start(c) { const b = new TextEncoder().encode(testo); for (let i = 0; i < b.length; i += n) c.enqueue(b.slice(i, i + n)); c.close(); } }), { status: 200 });
const RISPOSTA = JSON.stringify({ messaggio: 'Città già a posto.', operazioni: [] });
const FLUSSO = [{ type: 'message_start', message: {} }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Ecco' } },
  { type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 't', name: 'proponi_operazioni', input: {} } }, { type: 'ping' }, ...RISPOSTA.match(/.{1,9}/g).map((x) => ({ type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: x } })), { type: 'message_delta', delta: { stop_reason: 'tool_use' } }, { type: 'message_stop' }];
test('il PDF parte come allegato prima del testo, e la risposta a pezzi si ricompone', async () => {
  let corpo;
  const pdf = new Uint8Array(40000).fill(200), r = await chiediClaude({ chiave: 'k', testo: 'T', pdf, strumento: STRUMENTO_PDF, rete: async (_, x) => { corpo = JSON.parse(x.body); return aPezzi(eventi(FLUSSO)); } });
  assert.deepEqual(r, JSON.parse(RISPOSTA));
  const [a, t] = corpo.messages[0].content;
  assert.deepEqual([corpo.stream, a.type, a.source.media_type, Buffer.from(a.source.data, 'base64').equals(Buffer.from(pdf)), t], [true, 'document', 'application/pdf', true, { type: 'text', text: 'T' }]);
});
test('una risposta interrotta, troppo lunga o con un errore a metà non passa per buona', async () => {
  const con = (testo) => chiediClaude({ chiave: 'k', testo: 'T', strumento: STRUMENTO_PDF, rete: async () => aPezzi(testo) });
  await assert.rejects(con(eventi(FLUSSO.slice(0, 8))), /interrotta a metà/);
  await assert.rejects(con(eventi([...FLUSSO.slice(0, 4), { type: 'message_delta', delta: { stop_reason: 'max_tokens' } }])), /troppo lunga/);
  await assert.rejects(con(eventi([...FLUSSO.slice(0, 4), { type: 'error', error: { type: 'overloaded_error' } }])), /sovraccarico/);
  await assert.rejects(chiediClaude({ chiave: 'k', testo: 'T', strumento: STRUMENTO_PDF, rete: async () => new Response('{}', { status: 401 }) }), /chiave non è valida/);
});
