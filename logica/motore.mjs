// Vista del file aperto nel motore. Usa funzioni interne, legate alla versione fissata: prova/confronto.mjs le controlla.
import { area, cella, indirizzo } from './riferimenti.mjs';

// La finestra del motore pronta a leggere e scrivere, oppure null. Il foglio caricato non basta: serve anche la vista.
export function trova(finestra) {
  try { const e = finestra.Asc?.editor; if (e?.wbModel && e.wb && e.isDocumentLoadComplete && finestra.AscBuilder?.Cell?.Api) return finestra; } catch { return null; }
  for (let i = 0; i < finestra.frames.length; i++) { const m = trova(finestra.frames[i]); if (m) return m; }
  return null;
}

const nomeArea = (r) => r.GetAddress(false, false, 'xlA1', false).split('!').pop();
const intervallo = (ws, testo) => { const a = area(testo); return ws.getRange3(a.r1 - 1, a.c1 - 1, a.r2 - 1, a.c2 - 1); };

// Funzioni che riempiono più celle: Excel le salva in un modo che la modifica di una cella non sa scrivere.
const PIU_CELLE = new Set('CHOOSECOLS CHOOSEROWS DROP EXPAND FILTER HSTACK MUNIT RANDARRAY SEQUENCE SORT SORTBY TAKE TEXTSPLIT TOCOL TOROW UNIQUE VSTACK WRAPCOLS WRAPROWS'.split(' '));

export function libro(m, file) {
  const api = m.AscBuilder.Cell.Api, wb = m.Asc.editor.wbModel, E = m.AscCommonExcel, TIPO = m.AscCommon.CellValueType;
  return {
    file,
    attivo: api.GetActiveSheet().GetName(),
    selezione: nomeArea(api.GetSelection()),
    nomi: wb.getDefinedNamesWB(0).filter((n) => !n.Name.startsWith('_xl')).map((n) => `${n.Name} = ${n.Ref}`),
    fogli: api.GetSheets().map((s) => {
      const nome = s.GetName(), ws = wb.getWorksheetByName(nome);
      return {
        nome,
        area: nomeArea(s.GetUsedRange()),

        // Celle non vuote: Map da "B3" a { valore, testo come appare, formula se c'è }.
        celle(dove) {
          const celle = new Map();
          intervallo(ws, dove)._foreachNoEmpty((c) => {
            const formula = c.isFormula() ? `=${c.getFormula()}` : null, tipo = c.getType(), grezzo = c.getValueWithoutFormat();
            if (!formula && grezzo === '') return;
            const valore = tipo === TIPO.Number ? c.getNumberValue() ?? grezzo : tipo === TIPO.Bool ? grezzo === 'TRUE' : grezzo;
            celle.set(indirizzo(c.nRow + 1, c.nCol + 1), { valore, testo: c.getValue(), ...(formula && { formula }) });
          });
          return celle;
        },

        // Un contenuto come apparirebbe in quella cella, con il suo formato: 0.1 -> "10,00%".
        mostra(k, v) {
          if (v === null) return 'vuota';
          if (typeof v === 'boolean') return v ? 'VERO' : 'FALSO';
          if (typeof v !== 'number') return v;
          const { r, c } = cella(k), formato = ws.getRange3(r - 1, c - 1, r - 1, c - 1).getNumFormat();
          return formato.format(v, TIPO.Number, 11).map((p) => p.text).join('').trim() || v.toLocaleString('it-IT');
        },

        // La formula nella forma del file (es. _xlfn. davanti alle funzioni recenti). Se non è valida, errore con il motivo.
        formula(testo) {
          const p = new E.parserFormula(testo.slice(1), new E.CCellWithFormula(ws, 0, 0), ws);
          if (!p.parse()) throw new Error('formula scritta male o con un foglio inesistente');
          const buona = p.assemble(true);
          for (const [, f] of buona.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g, '').matchAll(/([\p{L}_][\p{L}\d_.]*)\(/gu)) {
            const n = f.replace(/^(_xlfn\.|_xlws\.)+/, '');
            if (!E.cFormulaFunction[n]) throw new Error(`funzione ${n} sconosciuta`);
            if (PIU_CELLE.has(n)) throw new Error(`funzione ${n} non ammessa: riempie più celle`);
          }
          return `=${buona}`;
        },

        // Perché una di queste celle non si può scrivere, oppure null.
        blocco(celle) {
          const protetto = ws.getSheetProtection();
          for (const k of celle) {
            const { r, c } = cella(k), unita = ws.getMergedByCell(r - 1, c - 1);
            if (unita && (unita.r1 !== r - 1 || unita.c1 !== c - 1)) return `${k} fa parte di celle unite (${unita.getName()})`;
            const uno = ws.getRange3(r - 1, c - 1, r - 1, c - 1);
            const tabella = ws.TableParts.find((t) => t.HeaderRowCount !== 0 && t.Ref.r1 === r - 1 && t.Ref.c1 <= c - 1 && c - 1 <= t.Ref.c2);
            if (tabella) return `${k} è il titolo di una colonna della tabella ${tabella.DisplayName}`;
            if (protetto && ws.isIntersectLockedRanges([uno.bbox])) return `${k} è protetta`;
            let matrice = null;
            uno._foreachNoEmpty((x) => { matrice = x.getFormulaParsed()?.getArrayFormulaRef(); });
            if (matrice) return `${k} fa parte di una formula di matrice`;
          }
          return null;
        },
      };
    }),
  };
}

// Scrive l'elenco di celle come un comando solo: un ricalcolo, un Annulla.
// I valori non passano dall'interprete del motore, che trasformerebbe "007" in 7 e "10%" in 0,1,
// e che calcola ogni formula appena scritta: su migliaia di celle bloccherebbe la pagina.
// onEndBuilderScript non va chiamata: in sola lettura annulla tutto ciò che si è scritto.
// "fine" si chiama quando il motore ha chiuso il gruppo: l'app passa di qui attraverso logica/coda.mjs.
export function applica(m, celle, fine) {
  const api = m.AscBuilder.Cell.Api, e = m.Asc.editor, storia = m.AscCommon.History, E = m.AscCommonExcel, TIPO = m.AscCommon.CellValueType;
  const calcolo = e.wbModel.dependencyFormulas;
  const contenuto = (v) => {
    if (v === null) return [null, {}];
    if (typeof v === 'string') return v.startsWith('=') ? [v.slice(1), {}] : [null, { text: v, type: TIPO.String }];
    return [null, { number: +v, type: typeof v === 'boolean' ? TIPO.Bool : TIPO.Number }];
  };
  e._beforeEvalCommand();
  storia.startGroupPoints();
  calcolo.lockRecal();
  try {
    for (const { foglio, cella: k, valore } of celle) {
      const [formula, dato] = contenuto(valore);
      api.GetSheet(foglio).GetRange(k).range.setValueData(new E.UndoRedoData_CellValueData(formula, new E.CCellValue(dato)));
    }
  } finally {
    calcolo.unlockRecal();
    storia.endGroupPoints();
    if (storia.Is_LastPointEmpty()) { e.evalCommand = false; fine?.(); } else e._afterEvalCommand(fine);
  }
}
