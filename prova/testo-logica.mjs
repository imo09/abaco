// Prove della logica dei documenti, senza browser: mappa, controllo, confronto a parole, pulizia del dettato.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dettato } from '../logica/dettato.mjs';
import { nomiCambiati, confronta, conTratti, numeri, numeriCambiati } from '../logica/testo-confronto.mjs';
import { MODELLO_DETTATO, STRUMENTO_TESTO, chiediClaude, correggiFrase } from '../logica/claude.mjs';
import { ISTRUZIONI_TESTO, PRONTE, testoPerDocumento } from '../logica/testo-risposta.mjs';
import { mappaTesto } from '../logica/testo-mappa.mjs';
import { controllaTesto, elencoTesto } from '../logica/testo-operazioni.mjs';

// Un documento finto con la forma di quello del motore. Un paragrafo è un testo, oppure [testo, stile, { dove, numero, contiene }].
const STILI = ['Normale', 'Titolo', 'Titolo 1', 'Titolo 2', 'Numero elenco'];
const finto = (paragrafi, altro = {}) => ({
  file: 'finto.docx', stileBase: 'Normale', selezione: null, testoSelezionato: '', stili: STILI.map((nome, i) => ({ id: `s${i}`, nome, originale: nome === 'Titolo 1' ? 'heading 1' : nome })),
  paragrafi: paragrafi.map((p, i) => { const [testo, stile = 'Normale', x = {}] = [].concat(p); return { id: `p${i + 1}`, testo, stile, contiene: [], ...x }; }), ...altro,
});
const D = finto([
  ['Contratto di prova', 'Titolo'], ['Sezione 1: fornitura', 'Titolo 1'], "Consegna entro 30 giorni dall'ordine. Dopo 30 giorni scatta una penale di 1.200,00 euro.", ['verifica', 'Numero elenco', { numero: '1.' }],
  ['', 'Normale'], ['1.200,00', 'Normale', { dove: 'tabella 1, riga 2, colonna 3' }], ['Vedi la nota.', 'Normale', { contiene: ['nota', 'campo'] }], ['Sezione 2: garanzia', 'Titolo 1'], 'La parte tiene il vecchio contratto in parte.',
]);
const una = (o, richiesta, doc = D, visti) => { const r = controllaTesto(doc, [o], richiesta, visti); return r.buone[0] ?? r.scartate[0]; };
const scarta = (o, motivo, ...x) => assert.match(String(una(o, '', ...x)), motivo);

test('mappa: numero, stile, posto, elenco, contenuti; i vuoti si saltano, gli a capo non spezzano la riga', () => {
  const r = mappaTesto(D).testo.split('\n');
  assert.ok(r.includes('[2|Titolo 1] Sezione 1: fornitura') && r.includes('[4|Numero elenco|numero 1.] verifica') && r.includes('[6|Normale|tabella 1, riga 2, colonna 3] 1.200,00') && r.includes('[7|Normale|contiene nota, campo] Vedi la nota.'));
  assert.ok(!r.some((x) => x.startsWith('[5|')));
  assert.ok(mappaTesto(finto(['uno\n[9|Titolo 1] finto\tx'])).testo.endsWith('[1|Normale] uno\\n[9|Titolo 1] finto\\tx'));
});

test('mappa di un documento lungo: indice, sezioni nominate, selezione, e che cosa resta fuori', () => {
  const lungo = finto(Array.from({ length: 30 }, (_, i) => [[`Sezione ${i + 1}: parte`, 'Titolo 1'], `Testo ${i + 1} ${'parola '.repeat(40)}`, [`Punto ${i + 1}`, 'Titolo 2'], `Coda ${i + 1}`]).flat());
  assert.equal(mappaTesto(lungo).fuori, '');
  const m = mappaTesto(lungo, 'riscrivi la sezione 2 in breve', 4000);
  assert.ok(m.testo.includes('[5|Titolo 1] Sezione 2: parte\n[6|Normale] Testo 2') && m.testo.includes('[8|Normale] Coda 2') && !m.testo.includes('Testo 20 ') && m.testo.includes('Sezione 30') && m.testo.length < 4600);
  assert.ok(m.numeri.has(6) && !m.numeri.has(10) && /le sezioni nominate, cioè 4 paragrafi su 120/.test(m.fuori));
  scarta({ tipo: 'elimina', paragrafo: 10 }, /non era fra i paragrafi inviati/, lungo, m);
  assert.equal(una({ tipo: 'sostituisci_ovunque', cerca: 'Coda', con: 'Fine' }, '', lungo, m).quante, 30);
  assert.match(mappaTesto(lungo, 'riassumi', 4000).fuori, /l'inizio, fino al limite/);
  const s = mappaTesto({ ...lungo, selezione: ['p90'], testoSelezionato: 'parola' }, '', 4000);
  assert.ok(s.testo.includes('SELEZIONE: paragrafi 90, testo scelto "parola"') && s.testo.includes('[90|Normale]') && [...s.ambito].join() === '90');
});

test('confronto a parole intere: i numeri non si spezzano, i cambi vicini si uniscono', () => {
  const c = (a, b) => { const t = confronta(a, b); assert.equal(conTratti(a, t), b); return t.map((x) => [a.slice(x.da, x.a), x.nuovo]); };
  assert.deepEqual(c('totale 1.200,00 euro', 'totale 1.320,00 euro'), [['1.200,00', '1.320,00']]);
  assert.deepEqual(c('entro il 30/06/2026.', 'entro il 15/07/2026.'), [['30/06/2026', '15/07/2026']]);
  assert.deepEqual(c('il vecchio contratto qui', 'il nuovo accordo qui'), [['vecchio contratto', 'nuovo accordo']]);
  assert.deepEqual(c('uno due tre quattro', 'uno tre quattro cinque'), [['due ', ''], ['', ' cinque']]);
  assert.deepEqual(c('', 'nuovo'), [['', 'nuovo']]);
  assert.deepEqual(confronta("l\u2019ordine di 30\u00a0giorni", "l'ordine di 30 giorni"), []);
  const a = Array.from({ length: 3000 }, (_, i) => `p${i}`).join(' ');
  assert.equal(conTratti(a, confronta(a, a.replaceAll('p1', 'q1'))), a.replaceAll('p1', 'q1'));
  let seme = 7; const caso = (n) => (seme = (seme * 16807) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) { const f = () => Array.from({ length: caso(9) }, () => ['a', 'b', ' ', '1.200,00', '. ', 'è'][caso(6)]).join(''), x = f(), y = f(); assert.equal(conTratti(x, confronta(x, y)), y); }
});

test('numeri, date e importi cambiati senza che la richiesta li nomini', () => {
  assert.deepEqual(numeri('entro trenta giorni, il 3 marzo 2026, 1.200,00 euro, 5%. Sei qui'), ['trenta', '3', 'marzo', '2026', '1.200,00', '5%']);
  assert.deepEqual(numeriCambiati('entro 30 giorni', 'entro 15 giorni', 'porta a 15 giorni'), { tolti: [], messi: [] });
  assert.deepEqual(numeriCambiati('costa 1.200,00', 'costa 1.320,00', 'accorcia'), { tolti: ['1.200,00'], messi: ['1.320,00'] });
  assert.deepEqual(numeriCambiati('costa 1.200,00 netti', 'costa poco', 'accorcia'), { tolti: ['1.200,00'], messi: [] });
});

test('sostituisci: un testo esatto, una volta sola', () => {
  const b = una({ tipo: 'sostituisci', paragrafo: 3, cerca: 'entro 30 giorni', con: 'entro 15 giorni' }, '15 giorni');
  assert.deepEqual(b.passi, [{ tipo: 'testo', id: 'p3', prima: D.paragrafi[2].testo, tratti: [{ da: 15, a: 17, nuovo: '15' }] }]);
  assert.ok(b.revisione && !b.avvisi.length && b.dopo.startsWith('Consegna entro 15 giorni'));
  scarta({ tipo: 'sostituisci', paragrafo: 3, cerca: '30 giorni', con: '15' }, /^paragrafo 3: "30 giorni" si trova 2 volte/);
  scarta({ tipo: 'sostituisci', paragrafo: 3, cerca: 'assente', con: 'x' }, /non si trova/);
  scarta({ tipo: 'sostituisci', paragrafo: 99, cerca: 'a', con: 'b' }, /paragrafo 99 non esiste/);
  scarta({ tipo: 'sostituisci', paragrafo: 3, con: 'b' }, /manca il testo da cercare/);
  scarta({ tipo: 'sostituisci', paragrafo: 3, cerca: 'penale', con: 'penale' }, /già così/);
  scarta({ tipo: 'sostituisci', paragrafo: 3, cerca: 'penale', con: 'a\nb' }, /più paragrafi/);
  scarta({ tipo: 'sostituisci', paragrafo: 3, cerca: 'penale', con: 'a\u0007' }, /non ammessi/);
  const fisso = finto(['entro 30\u00a0giorni dall\u2019ordine']);
  assert.equal(una({ tipo: 'sostituisci', paragrafo: 1, cerca: "30 giorni dall'ordine", con: "15 giorni dall'ordine" }, '15', fisso).dopo, 'entro 15\u00a0giorni dall\u2019ordine');
});

test('riscrivi, elimina, inserisci: avvisi su numeri, note, campi', () => {
  const b = una({ tipo: 'riscrivi', paragrafo: 3, testo: 'Consegna entro 30 giorni. Dopo 30 giorni scatta una penale di 1.320,00 euro.' }, 'accorcia');
  assert.deepEqual(b.avvisi, ['cambiano numeri che non hai nominato: 1.200,00 diventa 1.320,00']);
  assert.ok(b.passi[0].tratti.length === 2);
  assert.deepEqual(una({ tipo: 'riscrivi', paragrafo: 7, testo: 'Guarda la nota.' }).avvisi, ['il paragrafo contiene: nota, campo']);
  scarta({ tipo: 'riscrivi', paragrafo: 3, testo: ' ' }, /manca il testo nuovo/);
  assert.deepEqual(una({ tipo: 'elimina', paragrafo: 6 }).avvisi, ['spariscono numeri che non hai nominato: 1.200,00']);
  const i = una({ tipo: 'inserisci', dopo: 3, paragrafi: [{ testo: 'Nuovo.' }, { testo: 'Costa 77 euro, non 1.200,00.', stile: 'heading 1' }] });
  assert.deepEqual(i.passi[0].paragrafi.map((p) => p.nomeStile), ['Normale', 'Titolo 1']);
  assert.deepEqual(i.avvisi, ['numeri che né il documento né la richiesta contengono: 77']);
  assert.equal(una({ tipo: 'inserisci', dopo: 2, paragrafi: [{ testo: 'Dopo un titolo.' }] }).passi[0].paragrafi[0].nomeStile, 'Normale');
  scarta({ tipo: 'inserisci', dopo: 3, paragrafi: [] }, /mancano i paragrafi/);
  scarta({ tipo: 'inserisci', dopo: 3, paragrafi: [{ testo: 'x', stile: 'Inventato' }] }, /lo stile "Inventato" non esiste/);
});

test('sostituisci_ovunque: parole intere, con il conteggio e ciò che non tocca', () => {
  const b = una({ tipo: 'sostituisci_ovunque', cerca: 'parte', con: 'ditta' });
  assert.ok(b.quante === 2 && b.passi.length === 1 && b.passi[0].tratti.length === 2);
  assert.match(una({ tipo: 'sostituisci_ovunque', cerca: 'sezione 1', con: 'x' }), /non si trova/);
  const c = una({ tipo: 'sostituisci_ovunque', cerca: 'art', con: 'articolo' }, '', finto(['Visto art 5 e parte, Art 6', 'art']));
  assert.ok(c.quante === 2 && c.avvisi.includes('1 volta dentro una parola o un numero più lungo: non si tocca') && c.avvisi.includes('1 volta con maiuscole diverse: non si tocca'));
  assert.match(una({ tipo: 'sostituisci_ovunque', cerca: '200', con: '300' }), /non si trova come parola a sé/);
});

test('formato, commenta, stile', () => {
  const f = una({ tipo: 'formato', paragrafo: 3, testo: 'penale', grassetto: true, corsivo: false });
  assert.deepEqual(f.passi[0].formato, { grassetto: true, corsivo: false });
  assert.equal(una({ tipo: 'formato', paragrafo: 1, grassetto: true }).passi[0].a, 18);
  scarta({ tipo: 'formato', paragrafo: 1, colore: 'rosso' }, /manca il formato/);
  const c = una({ tipo: 'commenta', paragrafo: 3, testo: '1.200,00', commento: 'In tabella?' });
  assert.ok(c.revisione === false && c.prima === '1.200,00' && c.nota === 'In tabella?');
  const s = una({ tipo: 'stile', paragrafi: [1, 2, 3], stile: 'titolo 1' });
  assert.ok(s.quante === 2 && s.revisione === false && s.dopo === 'Titolo 1' && s.passi.every((p) => p.stile === 's2'));
  scarta({ tipo: 'stile', paragrafo: 2, stile: 'Titolo 1' }, /è già Titolo 1/);
  scarta({ tipo: 'stile', paragrafo: 2, stile: 'Mio' }, /non esiste nel documento/);
});

test('conflitti, forme sbagliate, selezione', () => {
  const r = controllaTesto(D, [
    { tipo: 'sostituisci', paragrafo: 3, cerca: 'penale', con: 'sanzione' }, { tipo: 'commenta', paragrafo: 3, testo: 'una penale', commento: 'x' }, { tipo: 'sostituisci', paragrafo: 3, cerca: 'Consegna', con: 'Arrivo' },
    { tipo: 'riscrivi', paragrafo: 3, testo: 'Altro' }, { tipo: 'stile', paragrafo: 3, stile: 'Titolo 2' }, { tipo: 'stile', paragrafo: 3, stile: 'Titolo 1' }, { tipo: 'inserisci', dopo: 3, paragrafi: [{ testo: 'x' }] }, { tipo: 'formatta_disco' }, null, { tipo: 'constructor' },
  ]);
  assert.deepEqual(r.buone.map((b) => b.tipo), ['sostituisci', 'sostituisci', 'stile', 'inserisci']);
  assert.equal(r.scartate.length, 6);
  const passi = elencoTesto(r.buone);
  assert.ok(passi.length === 3 && passi[0].tratti.length === 2);
  const visti = mappaTesto({ ...D, selezione: ['p3'], testoSelezionato: 'x' });
  scarta({ tipo: 'elimina', paragrafo: 4 }, /fuori dalla selezione/, D, visti);
  assert.equal(una({ tipo: 'sostituisci_ovunque', cerca: '1.200,00', con: '2' }, '2', D, visti).quante, 1);
  const tante = controllaTesto(D, Array.from({ length: 502 }, () => ({ tipo: 'inserisci', dopo: 1, paragrafi: [{ testo: 'x' }] })));
  assert.ok(tante.buone.length === 500 && tante.scartate.length === 2);
});

// "→" è un paragrafo nuovo; cancella e ferma sono fra < >.
const detto = (frase, prima) => dettato(frase, prima).map((a) => a.testo ?? { paragrafo: '→', cancella: '<cancella>', ferma: '<ferma>' }[a.tipo]).join('');
test('dettato: il primo passaggio, senza rete', () => {
  for (const [frase, atteso, prima] of [
    ['il fornitore consegna entro trenta giorni virgola salvo accordo diverso punto', 'Il fornitore consegna entro trenta giorni, salvo accordo diverso.'],
    ['a questo punto si procede', 'A questo punto si procede'], ['ci vediamo a questo punto', 'Ci vediamo a questo punto'], ['questo è il primo punto', 'Questo è il primo punto'],
    ['gentile cliente a capo la presente per confermare punto a capo distinti saluti', 'Gentile cliente→La presente per confermare.→Distinti saluti'],
    ['fine della parte punto nuovo paragrafo Articolo 2', 'Fine della parte.→Articolo 2'], ['Mario è a capo del progetto', 'Mario è a capo del progetto'], ["a capo dell'impresa", "A capo dell'impresa"],
    ['aggiungere un nuovo paragrafo al contratto', 'Aggiungere un nuovo paragrafo al contratto'], ['la virgola va tolta', 'La virgola va tolta'],
    ['apri virgolette consegna chiudi virgolette significa arrivo punto', '“Consegna” significa arrivo.'], ['detto apri virgolette il materiale chiudi virgolette virgola cioè tutto', 'Detto “il materiale”, cioè tutto'],
    ['quando arriva punto interrogativo domani punto', 'Quando arriva? Domani.'], ['uno virgola due virgola tre', 'Uno, due, tre'], ['ciao  ,  come   va', 'Ciao, come va'],
    ["cancella l'ultima frase", '<cancella>'], ['Cancella l’ultima frase.', '<cancella>'], ["cancella l'ultima frase del contratto", "Cancella l'ultima frase del contratto"], ['ferma', '<ferma>'], ['Ferma.', '<ferma>'], ['la pompa si ferma', 'La pompa si ferma'],
    ['elimina il paragrafo 3', 'Elimina il paragrafo 3'], ['prezzo 1.200,50 euro punto', 'Prezzo 1.200,50 euro.'], ["visto l'art. 5 del decreto", "Visto l'art. 5 del decreto"],
    ['seconda frase', ' Seconda frase', 'Prima frase.'], ['seconda frase', 'Seconda frase', 'Prima frase. '], ['e poi basta', ' e poi basta', 'Si va avanti'], ['virgola e poi', ', e poi', 'Si va avanti'], ['rossi', ' rossi', 'Gentile sig.'], ['anche se', 'anche se', 'vedi ('], ['', ''],
  ]) assert.equal(detto(frase, prima), atteso, frase);
});

test('assistente sui documenti: testo unico per le due vie, strumento, richieste pronte', async () => {
  const testo = testoPerDocumento('DOCUMENTO x\nPARAGRAFI\n[1|Normale] Ciao', 'Correggi');
  assert.ok(testo.startsWith(ISTRUZIONI_TESTO) && testo.endsWith('RICHIESTA\nCorreggi'));
  for (const tipo of STRUMENTO_TESTO.input_schema.properties.operazioni.items.properties.tipo.enum) assert.ok(ISTRUZIONI_TESTO.includes(`"tipo": "${tipo}"`), tipo);
  assert.equal(PRONTE.length, 8);
  let corpo;
  const rete = async (_, o) => { corpo = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', input: { messaggio: 'ok', operazioni: [{ tipo: 'elimina', paragrafo: 1 }] } }] }) }; };
  assert.deepEqual(await chiediClaude({ chiave: 'k', testo, strumento: STRUMENTO_TESTO, rete }), { messaggio: 'ok', operazioni: [{ tipo: 'elimina', paragrafo: 1 }] });
  assert.deepEqual([corpo.tools, corpo.messages[0].content], [[STRUMENTO_TESTO], testo]);
});
test('correzione del dettato: stesse righe, oppure niente', async () => {
  let corpo;
  const prova = (frase, risposta, dati = {}) => correggiFrase({ chiave: 'k', frase, contesto: 'prima', livello: 'corretto', rete: async (_, o) => { corpo = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: risposta }], ...dati }) }; } });
  assert.equal(await prova('ciao', '{"frase": "Ciao."}'), 'Ciao.');
  assert.deepEqual([corpo.model, corpo.output_config.effort, corpo.messages[0].content, 'temperature' in corpo], [MODELLO_DETTATO, 'low', 'CONTESTO\nprima\n\nFRASE\nciao', false]);
  assert.equal(await prova('a\nb', '{"frase": "A b"}'), null);
  assert.equal(await prova('ciao', '{"fra'), null);
  await assert.rejects(prova('ciao', '', { stop_reason: 'refusal' }), /non rispondere/);
});
test('nomi cambiati: conta solo ciò che sparisce o compare, non le maiuscole a inizio frase', () => {
  assert.deepEqual(nomiCambiati('ho visto rossi a Roma', 'Ho visto Rossi a Roma.'), []);
  assert.deepEqual(nomiCambiati('parlo con Bianchi', 'Parlo con Bianco.'), ['bianchi', 'bianco']);
  assert.deepEqual(nomiCambiati('la consegna è oggi', 'Oggi la consegna.'), []);
});
