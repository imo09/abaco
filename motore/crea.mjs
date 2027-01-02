// Un .docx e un .xlsx nuovi a partire dai contenuti riconosciuti in un PDF. Si parte dai file vuoti dell'app: stili, pagina e caratteri sono i loro.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { indirizzo, nomeColonna } from '../logica/riferimenti.mjs';
import { numero } from './csv.mjs';

const pulito = (t) => t.replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// Cambia le parti di uno zip: { percorso: (testo che c'era) => testo nuovo }
function rifai(vuoto, cambi) {
  const parti = unzipSync(vuoto);
  for (const [f, fai] of Object.entries(cambi)) parti[f] = strToU8(fai(parti[f] ? strFromU8(parti[f]) : ''));
  return zipSync(parti, { level: 6 });
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', LARGA = 9638;   // la riga di scrittura di app/nuovo.docx, in ventesimi di punto
const PUNTI = 1;   // l'elenco puntato; ogni elenco numerato ha poi il suo numero, così riparte da 1
const corsa = (t, pr = '') => `<w:r>${pr && `<w:rPr>${pr}</w:rPr>`}${t.split('\n').map((x) => `<w:t xml:space="preserve">${pulito(x)}</w:t>`).join('<w:br/>')}</w:r>`;
const par = (t, pr = '', rpr = '') => `<w:p>${pr && `<w:pPr>${pr}</w:pPr>`}${t ? corsa(t, rpr) : ''}</w:p>`;
const livelli = (formato, testo) => Array.from({ length: 9 }, (_, i) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${formato}"/><w:lvlText w:val="${testo(i)}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 + 360 * i}" w:hanging="360"/></w:pPr></w:lvl>`).join('');

// creaDocx(byte di un .docx vuoto, blocchi di controllaPdf) -> byte del .docx
export function creaDocx(vuoto, blocchi) {
  let numerati = 0;
  const corpo = blocchi.map((b) => {
    if (b.tipo === 'titolo') return par(b.testo, `<w:pStyle w:val="Heading${b.livello}"/>`);
    if (b.tipo === 'paragrafo') return par(b.testo);
    if (b.tipo === 'elenco') { const n = b.numerato ? PUNTI + ++numerati : PUNTI; return b.voci.map((v) => par(v, `<w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${n}"/></w:numPr>`)).join(''); }
    const colonne = b.righe[0].length, l = Math.floor(LARGA / colonne);
    const righe = b.righe.map((r, i) => `<w:tr>${i === 0 && b.intestazione ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${r.map((c) => `<w:tc><w:tcPr><w:tcW w:w="${l}" w:type="dxa"/></w:tcPr>${par(c, `<w:spacing w:before="40" w:after="40"/>${numero(c.replace(/ ?[€%]$|^€ ?/, ''), ';') === null ? '' : '<w:jc w:val="right"/>'}`, i === 0 && b.intestazione ? '<w:b/>' : '')}</w:tc>`).join('')}</w:tr>`).join('');
    return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="${l * colonne}" w:type="dxa"/></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${l}"/>`.repeat(colonne)}</w:tblGrid>${righe}</w:tbl>${par('')}`;   // fra due tabelle, e dopo l'ultima, Word vuole un paragrafo
  }).join('');
  const numeri = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:numbering xmlns:w="${W}"><w:abstractNum w:abstractNumId="0">${livelli('bullet', () => '•')}</w:abstractNum><w:abstractNum w:abstractNumId="1">${livelli('decimal', (i) => `%${i + 1}.`)}</w:abstractNum><w:num w:numId="${PUNTI}"><w:abstractNumId w:val="0"/></w:num>${Array.from({ length: numerati }, (_, i) => `<w:num w:numId="${PUNTI + 1 + i}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join('')}</w:numbering>`;
  return rifai(vuoto, {
    'word/document.xml': (t) => t.replace('<w:body><w:p/>', () => `<w:body>${corpo}`),
    'word/numbering.xml': () => numeri,
    'word/_rels/document.xml.rels': (t) => t.replace('</Relationships>', '<Relationship Id="rIdNumeri" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>'),
    '[Content_Types].xml': (t) => t.replace('</Types>', '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>'),
  });
}

// creaXlsx(byte di un .xlsx vuoto, fogli di controllaPdf) -> byte del .xlsx. I testi restano testi, anche se cominciano con "=".
export function creaXlsx(vuoto, fogli) {
  const GRASSETTO = 1, DECIMALI = 2, via = (i) => `xl/worksheets/sheet${i + 1}.xml`, base = strFromU8(unzipSync(vuoto)[via(0)]), cambi = {};
  fogli.forEach(({ righe }, i) => {
    const testata = righe.length > 1 && righe[0].every((c) => typeof c === 'string'), colonne = Math.max(1, ...righe.map((r) => r.length));
    const dati = righe.map((r, k) => `<row r="${k + 1}">${r.map((c, j) => {
      const dove = indirizzo(k + 1, j + 1);
      if (typeof c === 'number') return `<c r="${dove}"${Number.isInteger(c) ? '' : ` s="${DECIMALI}"`}><v>${c}</v></c>`;
      return c && `<c r="${dove}" t="inlineStr"${k === 0 && testata ? ` s="${GRASSETTO}"` : ''}><is><t xml:space="preserve">${pulito(c)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const larghe = Array.from({ length: colonne }, (_, j) => Math.min(60, Math.max(9, ...righe.map((r) => String(r[j] ?? '').length + 3))));
    cambi[via(i)] = () => base.replace(/<dimension[^>]*\/>/, `<dimension ref="A1:${nomeColonna(colonne)}${righe.length}"/>`)
      .replace(/<sheetData\s*\/>|<sheetData>[\s\S]*<\/sheetData>/, () => `<cols>${larghe.map((l, j) => `<col min="${j + 1}" max="${j + 1}" width="${l}" customWidth="1"/>`).join('')}</cols><sheetData>${dati}</sheetData>`);
  });
  const altri = fogli.slice(1).map((f, i) => [i + 2, f]);
  return rifai(vuoto, {
    ...cambi,
    'xl/styles.xml': (t) => t.replace(/<fonts count="1">([\s\S]*?)<\/fonts>/, (_, f) => `<fonts count="2">${f}${f.replace('<font>', '<font><b/>')}</fonts>`)
      .replace(/<cellXfs count="1">([\s\S]*?)<\/cellXfs>/, (_, x) => `<cellXfs count="3">${x}<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>`),
    'xl/workbook.xml': (t) => t.replace(/name="Foglio1"/, () => `name="${pulito(fogli[0].nome)}"`).replace('</sheets>', () => `${altri.map(([n, f]) => `<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="${pulito(f.nome)}" sheetId="${n}" state="visible" r:id="rIdFoglio${n}"/>`).join('')}</sheets>`),
    'xl/_rels/workbook.xml.rels': (t) => t.replace('</Relationships>', `${altri.map(([n]) => `<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet${n}.xml" Id="rIdFoglio${n}"/>`).join('')}</Relationships>`),
    '[Content_Types].xml': (t) => t.replace('</Types>', `${altri.map(([n]) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
  });
}
