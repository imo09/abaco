// File minimo con ciò che Excel scrive e i file di prova non hanno: formule condivise e di matrice,
// celle unite, una tabella, righe vuote, l'indice delle formule, un foglio protetto.
import { strToU8, zipSync } from 'fflate';

const TESTA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const PACK = 'http://schemas.openxmlformats.org/package/2006', TIPO = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const testo = (r, t) => `<c r="${r}" t="inlineStr"><is><t>${t}</t></is></c>`;
const righe = [2, 3, 4, 5, 6].map((r) => `<row r="${r}" spans="1:3"><c r="A${r}"><v>${r}</v></c><c r="B${r}"><f t="shared" ${r === 2 ? 'ref="B2:B6" si="0">A2*$A$2+LOG10(A2)' : 'si="0">'}</f><v>0</v></c>${r === 4 ? '' : `<c r="C${r}"><f t="shared" ${r === 2 ? 'ref="C2:C6" si="1">B2&amp;"A2"' : 'si="1">'}</f><v>0</v></c>`}</row>`).join('');

export const condivise = () => zipSync(Object.fromEntries(Object.entries({
  '[Content_Types].xml': `<Types xmlns="${PACK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TIPO}.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${TIPO}.worksheet+xml"/><Override PartName="/xl/calcChain.xml" ContentType="${TIPO}.calcChain+xml"/><Override PartName="/xl/tables/table1.xml" ContentType="${TIPO}.table+xml"/></Types>`,
  '_rels/.rels': `<Relationships xmlns="${PACK}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="L'elenco &amp; altro" sheetId="1" r:id="rId1"/><sheet name="Protetto" sheetId="2" r:id="rId2"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PACK}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="/xl/worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${REL}/calcChain" Target="calcChain.xml"/></Relationships>`,
  'xl/calcChain.xml': `<calcChain xmlns="${MAIN}">${[2, 3, 4, 5, 6].map((r) => `<c r="B${r}" i="1"/>`).join('')}</calcChain>`,
  'xl/worksheets/sheet2.xml': `<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData><sheetProtection sheet="1" objects="1" scenarios="1"/></worksheet>`,
  'xl/worksheets/sheet1.xml': `<worksheet xmlns="${MAIN}" xmlns:r="${REL}"><sheetData><row r="1">${testo('A1', 'Numero')}${testo('B1', 'Calcolo')}${testo('C1', 'Unione')}</row>${righe}<row r="8"/><row r="9"><c r="E9"><f t="array" ref="E9:F9">A2:B2*2</f><v>0</v></c><c r="F9"><v>0</v></c></row><row r="10">${testo('A10', 'unite')}</row></sheetData><mergeCells count="1"><mergeCell ref="A10:C11"/></mergeCells><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>`,
  'xl/worksheets/_rels/sheet1.xml.rels': `<Relationships xmlns="${PACK}/relationships"><Relationship Id="rId1" Type="${REL}/table" Target="../tables/table1.xml"/></Relationships>`,
  'xl/tables/table1.xml': `<table xmlns="${MAIN}" id="1" name="Elenco" displayName="Elenco" ref="A1:C6"><autoFilter ref="A1:C6"/><tableColumns count="3"><tableColumn id="1" name="Numero"/><tableColumn id="2" name="Calcolo"/><tableColumn id="3" name="Unione"/></tableColumns></table>`,
}).map(([k, x]) => [k, strToU8(TESTA + x)])));
