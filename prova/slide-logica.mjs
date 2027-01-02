// Prove della logica delle presentazioni, senza browser: mappa e controllo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STRUMENTO_SLIDE } from '../logica/claude.mjs';
import { mappaSlide } from '../logica/slide-mappa.mjs';
import { controllaSlide } from '../logica/slide-operazioni.mjs';
import { ISTRUZIONI_SLIDE, PRONTE_SLIDE, testoPerSlide } from '../logica/slide-risposta.mjs';

// Una presentazione finta con la forma di quella del motore. Una diapositiva è l'elenco dei suoi testi: [testo, dove, { livello, vuoto, contiene }].
const LAYOUT = [['Titolo', true, 1, false], ['Titolo e contenuto', true, 1, true], ['Due contenuti', true, 2, true], ['Vuota', false, 0, false]].map(([nome, titolo, riquadri, contenuto], indice) => ({ indice, nome, titolo, riquadri, contenuto }));
const finta = (slide, altro = {}) => {
  const paragrafi = slide.flatMap((testi, i) => testi.map(([testo, dove = 'testo', x = {}]) => ({ testo, dove, livello: 1, vuoto: !testo, diapositiva: i + 1, contiene: [], ...x }))).map((p, i) => ({ id: `p${i + 1}`, ...p }));
  const di = (i, dove) => paragrafi.filter((p) => p.diapositiva === i + 1 && (!dove || p.dove === dove)).map((p) => p.testo);
  return { file: 'finta.pptx', layout: LAYOUT, vista: 1, selezione: null, paragrafi, diapositive: slide.map((_, i) => ({ id: `s${i + 1}`, titolo: di(i, 'titolo').join(' '), layout: 'Titolo e contenuto', nascosta: false, contiene: [], note: di(i, 'note').join('\n'), intera: di(i).join('\n') })), ...altro };
};
const D = finta([
  [['Piano', 'titolo'], ['Ditta Esempio', 'sottotitolo']],
  [['Tempi', 'titolo'], ['Consegna entro 30 giorni'], ['verifica', 'testo', { livello: 2 }], ['Dire che 30 giorni bastano', 'note']],
  [['Importi', 'titolo'], ['1.200,00', 'tabella 1, riga 2, colonna 3'], ['', 'testo']],
]);
const controlla = (o, richiesta = '', doc = D) => controllaSlide(doc, [].concat(o), richiesta, mappaSlide(doc, richiesta));
const una = (...x) => { const r = controlla(...x); assert.deepEqual(r.scartate, []); return r.buone[0]; };
const scarto = (o, atteso, ...x) => { const r = controlla(o, ...x); assert.equal(r.scartate.length, 1); assert.match(r.scartate[0], atteso); };

test('mappa: layout, diapositiva in vista, testi numerati di seguito', () => {
  const { testo, numeri, diapositive, ambito, fuori } = mappaSlide(D);
  assert.match(testo, /^PRESENTAZIONE finta\.pptx, 3 diapositive\nLAYOUT: "Titolo" \(titolo, 1 riquadro di testo\), .*"Vuota" \(senza testi\)\nIN VISTA: diapositiva 1\nDIAPOSITIVA 1 \(layout "Titolo e contenuto"\)\n\[1\|titolo\] Piano\n/);
  assert.ok(testo.includes('\n[5|testo|livello 2] verifica\n[6|note] Dire') && testo.endsWith('[9|testo|vuoto] '));
  assert.deepEqual([numeri.size, diapositive.size, ambito, fuori], [9, 3, null, '']);
});
test('mappa: la selezione, di testo o di diapositive, è l\'ambito', () => {
  const t = mappaSlide({ ...D, selezione: { diapositive: [2], paragrafi: ['p4'], testo: '30 giorni' } });
  assert.ok(t.testo.includes('SELEZIONE: paragrafi 4, testo scelto "30 giorni"')); assert.deepEqual([...t.ambito], [4]);
  const s = mappaSlide({ ...D, selezione: { diapositive: [1, 3], paragrafi: null, testo: '' } });
  assert.ok(s.testo.includes('SELEZIONE: diapositive 1, 3.')); assert.deepEqual([[...s.ambito], [...s.ambitoDiapositive]], [[1, 2, 7, 8, 9], [1, 3]]);
});
test('mappa: se è lunga partono i titoli e le diapositive nominate, per numero o per titolo', () => {
  const lunga = finta(Array.from({ length: 30 }, (_, i) => [[i === 11 ? 'Collaudo finale' : `Parte numero ${i + 1}`, 'titolo'], ['testo '.repeat(40)]]));
  const quali = (r) => [...mappaSlide(lunga, r, 3000).diapositive].join();
  assert.equal(quali('accorcia le diapositive 3-5 e la slide 9'), '1,3,4,5,9');
  assert.equal(quali('accorcia la diapositiva 7 e 8'), '1,7,8');
  assert.equal(quali('rivedi il collaudo finale'), '1,12');
  const m = mappaSlide(lunga, '', 3000);
  assert.ok(m.diapositive.size > 1 && m.diapositive.size < 30 && m.testo.includes('\n30. Parte numero 30\n') && m.fuori.includes('su 30'));
  assert.match(controllaSlide(lunga, [{ tipo: 'elimina_diapositiva', diapositiva: 20 }], '', m).buone[0].avvisi.join(), /non era fra quello inviato/);
});
test('testo: le operazioni dei documenti, con il titolo che dice la diapositiva', () => {
  const s = una({ tipo: 'sostituisci', paragrafo: 4, cerca: '30', con: '15' }, 'porta a 15 giorni');
  assert.deepEqual([s.titolo, s.revisione, s.avvisi, s.passi[0].tipo], ['Diapositiva 2, testo', false, [], 'testo']);
  assert.equal(una({ tipo: 'elimina', paragrafo: 5 }).titolo, 'Diapositiva 2, testo, riga da togliere');
  assert.equal(una({ tipo: 'formato', paragrafo: 4, grassetto: true, corsivo: false }).titolo, 'Diapositiva 2, testo, grassetto, non corsivo');
  assert.equal(una({ tipo: 'sostituisci_ovunque', cerca: '30 giorni', con: '15 giorni' }).titolo, 'In tutta la presentazione, 2 volte');
  const i = una({ tipo: 'inserisci', dopo: 4, paragrafi: [{ testo: 'una', livello: 2 }, 'due'] });
  assert.deepEqual(i.passi[0].paragrafi, [{ testo: 'una', livello: 2 }, { testo: 'due' }]);
  scarto({ tipo: 'inserisci', dopo: 4, paragrafi: [{ testo: 'x', livello: 12 }] }, /livello va da 1 a 9/);
  scarto({ tipo: 'stile', paragrafo: 4, stile: 'Titolo' }, /stile/);
});
test('diapositiva nuova: layout, riquadri, note, numeri inventati', () => {
  const p = una({ tipo: 'nuova_diapositiva', dopo: 2, titolo: 'Passi', riquadri: [['Firma']], note: 'a\nb' });
  assert.deepEqual([p.titolo, p.nuova.layout, p.passi[0].layout, p.passi[0].id, p.passi[0].note], ['Nuova diapositiva dopo la 2', 'Titolo e contenuto', 1, 's2', 'a\nb']);
  assert.equal(una({ tipo: 'nuova_diapositiva', dopo: 0, layout: 'due contenuti' }).titolo, 'Nuova diapositiva all\'inizio');
  assert.match(una({ tipo: 'nuova_diapositiva', dopo: 1, titolo: 'Costo 77' }).avvisi.join(), /77/);
  scarto({ tipo: 'nuova_diapositiva', dopo: 1, layout: 'Inventato' }, /"Inventato" non esiste/);
  scarto({ tipo: 'nuova_diapositiva', dopo: 1, layout: 'Vuota', titolo: 'x' }, /non ha un titolo/);
  scarto({ tipo: 'nuova_diapositiva', dopo: 1, riquadri: [['a'], ['b']] }, /riquadri di testo, non 2/);
  scarto({ tipo: 'nuova_diapositiva', titolo: 'x' }, /manca la posizione/);
  scarto({ tipo: 'nuova_diapositiva', dopo: 9 }, /la diapositiva 9 non esiste/);
});
test('diapositive intere: duplica, sposta, elimina, note', () => {
  assert.equal(una({ tipo: 'sposta_diapositiva', diapositiva: 3, dopo: 0 }).titolo, 'Diapositiva 3, all\'inizio');
  scarto({ tipo: 'sposta_diapositiva', diapositiva: 3, dopo: 2 }, /già in quel posto/);
  scarto({ tipo: 'duplica_diapositiva', diapositiva: 0 }, /non esiste/);
  const n = una({ tipo: 'note', diapositiva: 2, testo: 'Dire che 40 giorni bastano' });
  assert.match(n.avvisi.join(), /30 diventa 40/);
  scarto({ tipo: 'note', diapositiva: 2, testo: 'Dire che 30 giorni bastano' }, /già così/);
  const sposta = (...x) => x.map(([diapositiva, dopo]) => ({ tipo: 'sposta_diapositiva', diapositiva, dopo }));
  assert.deepEqual(controlla(sposta([2, 0], [3, 2])).scartate, []);
  assert.match(controlla(sposta([2, 3], [3, 2])).scartate.join(), /si rincorrono.*si rincorrono/);
  const inserisci = { tipo: 'inserisci', dopo: 6, paragrafi: ['x'] };
  assert.equal(controlla([inserisci, { ...inserisci }]).scartate.length, 0);
  for (const altra of [{ tipo: 'note', diapositiva: 2, testo: 'y' }, { tipo: 'elimina_diapositiva', diapositiva: 2 }]) for (const due of [[inserisci, altra], [altra, inserisci]]) assert.equal(controlla(due).scartate.length, 1);
  assert.match(controllaSlide(D, [{ tipo: 'note', diapositiva: 2, testo: 'y' }], '', { ...mappaSlide(D), diapositive: new Set([1]) }).scartate.join(), /non era fra le diapositive inviate/);
  const r = controlla([{ tipo: 'elimina_diapositiva', diapositiva: 2 }, { tipo: 'elimina', paragrafo: 4 }, { tipo: 'note', diapositiva: 2, testo: 'x' }]);
  assert.deepEqual([r.buone.length, r.scartate.length], [1, 2]);
});
test('ciò che si manda: istruzioni con tutte le operazioni dello strumento, mappa, richiesta', () => {
  const testo = testoPerSlide(mappaSlide(D).testo, 'accorcia');
  assert.ok(testo.startsWith(ISTRUZIONI_SLIDE) && testo.endsWith('\nRICHIESTA\naccorcia'));
  for (const t of STRUMENTO_SLIDE.input_schema.properties.operazioni.items.properties.tipo.enum) assert.ok(ISTRUZIONI_SLIDE.includes(`"tipo": "${t}"`), t);
  assert.ok(PRONTE_SLIDE.length && !/[—·]/.test(ISTRUZIONI_SLIDE + PRONTE_SLIDE));
});
