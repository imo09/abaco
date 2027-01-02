// Ciò che si copia in abaco e si incolla in palco o in stilo: solo valori, con l'aspetto che hanno nel foglio, e mai il file Excel da cui vengono.
// Si corregge ciò che il motore legge dagli appunti, prima che lo inserisca: è ancora un solo incolla, quindi un solo Annulla.
// Usa funzioni interne, legate alla versione fissata: prova/incolla.mjs le controlla.
import { modelloTesto } from './testo-motore.mjs';

const visibili = (da, a, nascosta) => Array.from({ length: Math.max(0, a - da + 1) }, (_, i) => da + i).filter((i) => !nascosta(i));

// L'ultima copia fatta in abaco: ciò che è finito negli appunti, e lo stile di ogni cella visibile, riga per riga, con i colori della formattazione
// condizionale e delle tabelle. Negli appunti il motore mette solo lo stile proprio della cella.
let copiato = { dati: '', stili: [] }, riceventi = [];
export function ricordaCopia(m) {
  const P = m.AscCommonExcel.g_clipboardExcel.copyProcessor, vera = P.getBinaryForCopy;
  P.getBinaryForCopy = function (foglio, ...altro) {
    if (altro[2]) return vera.call(this, foglio, ...altro);   // un foglio intero duplicato: non è una copia negli appunti
    const z = new m.AscCommonExcel.MultiplyRange(foglio.selectionRange.ranges).getUnionRange();
    const righe = visibili(z.r1, Math.min(z.r2, foglio.getRowsCount() - 1), (r) => foglio.getRowHidden(r)), colonne = visibili(z.c1, Math.min(z.c2, foglio.getColsCount() - 1), (c) => foglio.getColHidden(c));
    const stile = (r, c) => { let x; foglio._getCellNoEmpty(r, c, (cella) => { x = cella ? cella.getCompiledStyle() : foglio.getCompiledStyle(r, c); }); return x; };
    copiato = { dati: vera.call(this, foglio, ...altro), stili: righe.map((r) => colonne.map((c) => stile(r, c))) };
    // Il pulsante Incolla non legge gli appunti: mette l'ultima copia che conosce. Gli si fa conoscere questa; con Ctrl+V non serve.
    riceventi = riceventi.filter((r) => !r.closed);
    for (const r of riceventi) r.AscCommon.g_clipboardBase.LastCopyBinary = [{ type: r.AscCommon.c_oAscClipboardDataFormat.Internal, data: copiato.dati }];
    return copiato.dati;
  };
}

// Con l'intera cartella Excel nel grafico, chi riceve il file leggerebbe anche gli altri fogli. Il motore sa farne una minima: le sole celle del grafico,
// come valori e agli stessi indirizzi.
function cartellaMinima(oggetto) {
  if (oggetto?.getAllSeries) Object.assign(oggetto, { externalReference: null, XLSX: oggetto.getXLSXFromCache() });
  oggetto?.spTree?.forEach(cartellaMinima);   // un gruppo
}
// "Modifica dati": alla finestra dei dati manca una scritta, e se la cartella è piccola l'errore che ne segue la lascia in sola lettura. Gliela diamo appena c'è.
function riparaModificaDati(m) {
  m.Asc.editor.asc_registerCallback('asc_doubleClickOnChart', () => {
    let volte = 0;
    const attesa = setInterval(() => {
      const barra = m.document.querySelector('iframe[src*="index_internal"]')?.contentWindow.SSE?.Views?.Toolbar?.prototype;
      if (barra) barra.tipTextDir ??= 'Direzione del testo';
      if (barra || ++volte > 600) clearInterval(attesa);
    }, 50);
  });
}
const coordinate = (m, letto) => m.AscCommonExcel.g_oRangeCache.getAscRange(letto.activeRange);
// Toglie dalla tabella appena creata le righe e le colonne nascoste nel foglio: resterebbero leggibili.
function senzaNascoste(tabella, foglio, { r1, c1, r2 }) {
  const nascosta = (c) => foglio.getColHidden(c);
  for (let r = r2; r >= r1; r--) if (foglio.getRowHidden(r)) tabella.private_RemoveRow(r - r1);
  for (const riga of tabella.Content) {
    let c = c1;
    for (const cella of [...riga.Content]) {
      const larga = cella.GetGridSpan(), resta = visibili(c, c + larga - 1, nascosta).length;
      if (resta) cella.Set_GridSpan(resta); else riga.Remove_Cell(riga.Content.indexOf(cella));
      c += larga;
    }
  }
  tabella.SetTableGrid(tabella.TableGrid.filter((_, i) => !nascosta(c1 + i)));
}
// Solo nelle presentazioni: lì il motore dà alla tabella lo stile predefinito, che colora anche le celle bianche, e non mostra i bordi.
function comeNelFoglio(m, tabella, corpo) {
  tabella.SetTableStyle(null);
  for (const cella of tabella.Content.flatMap((riga) => riga.Content)) {
    const { TableCellBorders: bordi, TableCellMar: margini } = cella.Pr;
    for (const b of Object.values(bordi)) if (b?.Value) b.Unifill = m.AscFormat.CreateSolidFillRGBA(b.Color.r, b.Color.g, b.Color.b, 255);
    margini.Left.W = margini.Right.W = 0.5;   // millimetri, come nel foglio: con zero le colonne si toccano
    cella.Content.Content[0].TextPr.Value.FontSize = corpo;   // una cella vuota non deve alzare la riga
  }
}
export function incollaValori(m) {
  const P = m.AscCommon.PasteProcessor.prototype, { _readFromBinaryExcel: leggi, _convertTableFromExcel: converti } = P;
  riparaModificaDati(m);
  riceventi.push(m);
  P._readFromBinaryExcel = function (dati) {
    const letto = leggi.call(this, dati), foglio = letto?.workbook.aWorksheets[0], disegni = letto?.pDrawings ?? foglio?.Drawings;
    if (disegni?.length) for (const d of disegni) cartellaMinima(d.graphicObject);
    else if (foglio && copiato.dati === `xslData;${dati}`) {
      const z = coordinate(m, letto), righe = visibili(z.r1, z.r2, (r) => foglio.getRowHidden(r)), colonne = visibili(z.c1, z.c2, (c) => foglio.getColHidden(c)), { stili } = copiato, suo = foglio.getCompiledStyle;
      foglio.getCompiledStyle = function (r, c, ...altro) { return stili[righe.indexOf(r)]?.[colonne.indexOf(c)] ?? suo.call(this, r, c, ...altro); };
    }
    return letto;
  };
  P._convertTableFromExcel = function (letto) {
    const caratteri = converti.call(this, letto), tabella = this.aContent.at(-1);
    senzaNascoste(tabella, letto.workbook.aWorksheets[0], coordinate(m, letto));
    if (modelloTesto(m).Slides) comeNelFoglio(m, tabella, letto.workbook.getDefaultSize());
    return caratteri;
  };
}
