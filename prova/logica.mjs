// Prove della logica, senza browser. Uso: node --test prova/logica.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { area, cella, indirizzo, sposta } from '../logica/riferimenti.mjs';
import { ISTRUZIONI, leggiRisposta, testoPerClaude } from '../logica/risposta.mjs';
import { MODELLO, chiediClaude } from '../logica/claude.mjs';
import { mappa } from '../logica/mappa.mjs';
import { controlla, elenco } from '../logica/operazioni.mjs';
import { modifica } from '../motore/chirurgo.mjs';
import { daCsv, numero, righe } from '../motore/csv.mjs';
import { condivise } from './condivise.mjs';

// Un file finto con la stessa forma di quello del motore: { Foglio: { A1: valore, o { formula, valore }, o { valore, testo } } }
function finto(contenuti, attivo = Object.keys(contenuti)[0]) {
  return {
    file: 'finto.xlsx', attivo, selezione: 'A1', nomi: [],
    fogli: Object.entries(contenuti).map(([nome, celle]) => {
      const p = Object.keys(celle).map(cella), lim = (f, k) => f(...p.map((x) => x[k]));
      return {
        nome, area: `${indirizzo(lim(Math.min, 'r'), lim(Math.min, 'c'))}:${indirizzo(lim(Math.max, 'r'), lim(Math.max, 'c'))}`,
        celle(dove) {
          const a = area(dove);
          return new Map(Object.entries(celle).filter(([k]) => { const x = cella(k); return x.r >= a.r1 && x.r <= a.r2 && x.c >= a.c1 && x.c <= a.c2; })
            .map(([k, v]) => [k, typeof v === 'object' ? { testo: String(v.valore), ...v } : { valore: v, testo: String(v) }]));
        },
        formula(t) { if (t.includes('SBAGLIATA')) throw new Error('formula scritta male'); return t; },
        blocco: (celle) => (celle.includes('Z1') ? 'Z1 è protetta' : null),
      };
    }),
  };
}
const elencoMovimenti = () => {
  const m = { A1: 'Stato', B1: 'Importo', C1: 'Doppio' };
  for (let r = 2; r <= 3001; r++) { m[`A${r}`] = r % 3 ? 'Pagato' : 'In attesa'; m[`B${r}`] = r; m[`C${r}`] = { formula: `=B${r}*2`, valore: r * 2 }; }
  return m;
};

test('indirizzi', () => {
  assert.deepEqual(cella('XFD1048576'), { r: 1048576, c: 16384 });
  for (const x of ['XFE1', 'A0', 'A1048577', 'a1', 'A1:B2', '', 'AAAA1']) assert.equal(cella(x), null, x);
  assert.deepEqual(area('$D$9:B3'), { r1: 3, c1: 2, r2: 9, c2: 4 });
  assert.equal(area('B:B'), null);
  assert.equal(indirizzo(3, 28), 'AB3');
});

test('formule che scorrono', () => {
  for (const [f, atteso] of [
    ['=A1+$B$2+C$3+$D4', '=B3+$B$2+D$3+$D6'],
    ['=SUM(A:A)+SUM(3:3)+SUM($A:B)+SUM($3:4)', '=SUM(B:B)+SUM(5:5)+SUM($A:C)+SUM($3:6)'],
    ['=LOG10(E5)&"A1 ""b"" A2"', '=LOG10(F7)&"A1 ""b"" A2"'],
    ["='Foglio A1'!A1+Dati2!B4+'L''A1'!C1", "='Foglio A1'!B3+Dati2!C6+'L''A1'!D3"],
    ['=Tab[[#This Row],[A1]]+Tab[B2]+IVA*TASSO_A1+1E5+città1', '=Tab[[#This Row],[A1]]+Tab[B2]+IVA*TASSO_A1+1E5+città1'],
    ['=_xlfn.MAXIFS(A1:B2,C1:C2,">0")', '=_xlfn.MAXIFS(B3:C4,D3:D4,">0")'],
  ]) assert.equal(sposta(f, 2, 1), atteso);
  assert.equal(sposta("=A1+B2+SUM(A1:B9)+'F A1'!A1+Dati!$A$1:A2", -1, 0), '=#REF!+B1+SUM(#REF!)+#REF!+Dati!$A$1:A1');
});

test('lettura della risposta', () => {
  const r = JSON.parse(fs.readFileSync('prova/pagina/risposte.json', 'utf8'));
  assert.deepEqual(leggiRisposta(r[0].t).operazioni, [{ foglio: 'Parametri', cella: 'B3', valore: 0.1 }]);
  assert.equal(leggiRisposta(r[1].t).operazioni.length, 8);
  assert.match(leggiRisposta(r[3].t).messaggio, /Indicami/);
  assert.throws(() => leggiRisposta(r[7].t), /non c'è il blocco JSON/);
  assert.throws(() => leggiRisposta('{"operazioni": [{]}'), /incompleto/);
  assert.throws(() => leggiRisposta('{"messaggio": "x"}'), /manca l'elenco/);
});

test('mappa: poche righe, formule uguali dette una volta', () => {
  const m = mappa(finto({ Movimenti: elencoMovimenti() })).fogli[0];
  assert.equal(m.righe_mostrate, 'prime 6 e ultime 2');
  assert.deepEqual(m.celle.C2, { formula: '=B2*2', risultato: 4 });
  assert.deepEqual(m.celle.C3001, { come_sopra: true, risultato: 6002 });
  assert.equal(m.celle.C7, undefined);
});

test('mappa: formule uguali salvo una costante, date, area che non parte da A1', () => {
  const celle = mappa(finto({ F: {
    B3: { valore: 46188, testo: '15/06/2026' }, C3: { formula: '=SUMIF(D!$A$1:$A$9,"Casa",D!B1)', valore: 0 }, D3: { formula: '=SUMIF(D!$A$1:$A$9,"Sport",D!C1)', valore: 1 },
    C4: { formula: '=SUMIF(D!$A$1:$A$9,"Casa",D!B2)', valore: 2 }, D4: { formula: '=B4+1', valore: 3 }, D5: { formula: '=B5+2', valore: 4 },
  } })).fogli[0].celle;
  assert.deepEqual(celle.B3, { data: '15/06/2026', numero: 46188 });
  assert.equal(celle.C3.risultato, 0);
  assert.deepEqual(celle.D3, { come_a_sinistra: true, costanti: ['Sport'], risultato: 1 });
  assert.deepEqual(celle.C4, { come_sopra: true, risultato: 2 });
  assert.deepEqual(celle.D5, { come_sopra: true, costanti: [2], risultato: 4 });
});

test('mappa: file grande, per intero solo i fogli pertinenti', () => {
  const lungo = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`A${i + 1}`, 'x'.repeat(100)]));
  const l = finto({ Attivo: { ...lungo, B1: { formula: "=Dati!A1+'Altri dati'!A1", valore: 0 } }, Dati: lungo, 'Altri dati': lungo, Citato: lungo, Estraneo: lungo });
  const righe = (m) => Object.fromEntries(m.fogli.map((f) => [f.nome, Object.keys(f.celle).length]));
  assert.equal(righe(mappa(l)).Estraneo, 20);
  assert.deepEqual(righe(mappa(l, 'correggi il foglio citato', 5000)), { Attivo: 21, Dati: 20, 'Altri dati': 20, Citato: 20, Estraneo: 1 });
  assert.match(testoPerClaude(mappa(l), 'prova'), /RICHIESTA\nprova$/);
});

test('controllo: celle singole', () => {
  const l = finto({ F: { A1: 1, B1: { formula: '=A1', valore: 1 } }, G: { A1: 'x' } });
  const { buone, scartate } = controlla(l, [
    { cella: 'a1', valore: 5 }, { foglio: 'F', cella: 'B1', valore: 7 }, { foglio: 'G', cella: 'A1', valore: null }, { cella: 'C1', valore: '=A1*2' },
    { foglio: 'Manca', cella: 'A1', valore: 1 }, { cella: 'A1:B9', valore: 1 }, { cella: 'D3', valore: { x: 1 } }, { cella: 'D3' }, { cella: 'D3', valore: NaN },
    { cella: 'D3', valore: '=SBAGLIATA(' }, { cella: 'Z1', valore: 1 }, { tipo: 'elimina', cella: 'A1' }, { cella: 'D3', valore: '=SUM(D1:D9)' }, { cella: 'D3', valore: 'a\u0001' }, null,
  ]);
  assert.deepEqual(buone.map((b) => [b.dove, b.esempi[0].prima, b.esempi[0].dopo, b.avvisi]), [
    ['A1', 1, 5, []], ['B1', '=A1', 7, ['formula sostituita da un valore fisso']], ['A1', 'x', null, []], ['C1', null, '=A1*2', []],
  ]);
  assert.equal(scartate.length, 11);
  for (const [i, m] of [/inesistente/, /indirizzo/, /non valido/, /manca il valore/, /non valido/, /scritta male/, /protetta/, /non prevista/, /stessa cella/, /caratteri/, /non valida/].entries()) assert.match(scartate[i], m);
  assert.equal(controlla(l, Array.from({ length: 205 }, (_, i) => ({ cella: `H${i + 1}`, valore: 1 }))).scartate.length, 5);
});

test('controllo: riempi e sostituisci_dove', () => {
  const l = finto({ M: elencoMovimenti() });
  const { buone, scartate } = controlla(l, [
    { tipo: 'riempi', intervallo: 'D2:D3001', valore: '=B2*$B$2' },
    { tipo: 'riempi', intervallo: 'C2:C3', valore: 0 },
    { tipo: 'sostituisci_dove', intervallo: 'A2:A3001', colonna: 'A', uguale: ' in ATTESA ', valore: 'Pagato' },
    { tipo: 'sostituisci_dove', intervallo: 'C2:D9', colonna: 'B', uguale: 4, valore: '=B2' },
    { tipo: 'sostituisci_dove', intervallo: 'A2:A9', colonna: 'A', uguale: 'Sospeso', valore: 1 },
    { tipo: 'sostituisci_dove', intervallo: 'A2:A9', colonna: 'A', valore: 1 },
    { tipo: 'riempi', intervallo: 'D:D', valore: 1 }, { tipo: 'riempi', intervallo: 'A1:XFD1048576', valore: 1 },
  ]);
  assert.deepEqual(buone.map((b) => [b.dove, b.quante, b.esempi.length, b.avvisi]), [
    ['D2:D3001', 3000, 10, []], ['C2:C3', 2, 2, ['2 formule sostituite da un valore fisso', '2 celle non erano vuote']], ['A2:A3001', 1000, 10, []],
    ['C2:D9', 2, 2, []],
  ]);
  assert.equal(buone[0].celle.at(-1).valore, '=B3001*$B$2');
  assert.deepEqual(buone[3].celle.map((c) => [c.cella, c.valore]), [['C4', '=B4'], ['D4', '=C4']]);
  assert.equal(scartate.length, 4);
  assert.match(scartate[0], /nessuna riga/);
  const tutte = elenco(buone);
  assert.equal(tutte.length, 3000 + 2 + 1000 + 1); // D4 è toccata due volte: vale l'ultima
  assert.equal(tutte.find((c) => c.cella === 'D4').valore, '=C4');
});

const foglio = (bytes) => strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']);
const formula = (xml, k) => /<f[^>]*>([^<]*)/.exec(xml.slice(xml.indexOf(`r="${k}"`)))?.[1];
const F = "L'elenco & altro";

test('modifica chirurgica: formule condivise sciolte solo se serve', () => {
  const x = foglio(modifica(condivise(), [{ foglio: F, cella: 'B2', valore: 1 }]).bytes);
  assert.equal(formula(x, 'B6'), 'A6*$A$2+LOG10(A6)');
  assert.match(x, /<c r="C3"><f t="shared" si="1"/);
  assert.match(foglio(modifica(condivise(), [{ foglio: F, cella: 'B4', valore: 1 }]).bytes), /<c r="B4"><v>1<\/v><\/c>/);
});

test('modifica chirurgica: posto giusto per righe e celle nuove', () => {
  const x = foglio(modifica(condivise(), ['E12', 'B7', 'A8', 'C4', 'AA2', 'D2', 'B9'].map((c) => ({ foglio: F, cella: c, valore: 1 }))).bytes);
  assert.deepEqual([...x.matchAll(/<row r="(\d+)"/g)].map((m) => +m[1]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
  assert.deepEqual([...x.matchAll(/<c r="([A-Z]+)(2|4)"/g)].map((m) => m[1] + m[2]), ['A2', 'B2', 'C2', 'D2', 'AA2', 'A4', 'B4', 'C4']);
});

test('modifica chirurgica: rifiuti', () => {
  for (const [cella_, motivo] of [['B10', /celle unite/], ['B1', /titolo di una colonna/], ['F9', /matrice/], ['A1:B2', /Indirizzo/]]) assert.throws(() => modifica(condivise(), [{ foglio: F, cella: cella_, valore: 1 }]), motivo);
  assert.throws(() => modifica(condivise(), [{ foglio: 'Manca', cella: 'A1', valore: 1 }]), /Foglio non trovato/);
  assert.doesNotThrow(() => modifica(condivise(), [{ foglio: F, cella: 'A10', valore: 1 }]));
});

test('regole di testo', () => assert.doesNotMatch(ISTRUZIONI, /[—·]/));

test('.csv: numeri italiani, codici e formule restano testo', () => {
  assert.deepEqual(righe('\ufeffa;"b;""c""\nd"\r\n;2,50').righe, [['a', 'b;"c"\nd'], ['', '2,50']]);
  assert.deepEqual(righe('sep=|\na|b').righe, [['a', 'b']]);
  const casi = [['2,50', 2.5], ['1.234,5', 1234.5], ['1.234', 1234], ['12.5', 12.5], ['-3', -3], ['0,5', 0.5], ['0', 0], ['007', null], ['1234567890123456', null], ['31/12/2026', null], ['=A1', null], ['1,2,3', null], ['', null]];
  for (const [t, n] of casi) assert.equal(numero(t, ';'), n, t);
  assert.equal(numero('1.234', ','), 1.234);
  const x = strFromU8(unzipSync(daCsv(Buffer.from('Citt\xe0;2,50\n=A1;<b>', 'latin1'), fs.readFileSync('app/nuovo.xlsx')))['xl/worksheets/sheet1.xml']);
  assert.match(x, /Città<.*<c r="B1"><v>2\.5<\/v>.*=A1<.*&lt;b>/);
  assert.doesNotMatch(x, /<f>/);
});

test('via con chiave: richiesta, risposta con lo strumento o a testo, errori senza la chiave', async () => {
  let inviato;
  const chiedi = (dati, status = 200) => chiediClaude({ chiave: 'sk-ant-segreta', testo: 'domanda', rete: async (via, o) => { inviato = { via, ...o, body: JSON.parse(o.body) }; return { ok: status < 400, status, json: async () => dati }; } });
  const operazioni = [{ foglio: 'F', cella: 'A1', valore: 1 }], input = { messaggio: 'ok', operazioni };
  assert.deepEqual(await chiedi({ stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: '' }, { type: 'tool_use', input }] }), input);
  assert.deepEqual([inviato.via, inviato.headers['x-api-key'], inviato.headers['anthropic-dangerous-direct-browser-access'], inviato.body.model, inviato.body.tool_choice], ['https://api.anthropic.com/v1/messages', 'sk-ant-segreta', 'true', MODELLO, { type: 'auto' }]);
  assert.ok(!JSON.stringify(inviato.body).includes('segreta'));
  assert.deepEqual(await chiedi({ stop_reason: 'end_turn', content: [{ type: 'text', text: `Ecco:\n${JSON.stringify(input)}` }] }), input);
  await assert.rejects(chiedi({ stop_reason: 'max_tokens', content: [{ type: 'tool_use', input }] }), /troppo lunga/);
  await assert.rejects(chiedi({ stop_reason: 'refusal', content: [] }), /non rispondere/);
  for (const [s, r] of [[401, /chiave non è valida/], [429, /limite/], [500, /riprova/], [529, /sovraccarico/], [400, /rifiutato la richiesta: x/]]) await assert.rejects(chiedi({ error: { message: 'x' } }, s), r);
  await assert.rejects(chiediClaude({ chiave: 'sk-ant-segreta', testo: '', rete: async () => { throw new TypeError('sk-ant-segreta'); } }), (e) => /controlla la rete/.test(e.message) && !e.message.includes('segreta'));
});
