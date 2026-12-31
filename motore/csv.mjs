// Da .csv a .xlsx. Il motore legge i .csv all'americana ("2,50" diventerebbe 250): qui i numeri si leggono all'italiana e il resto resta testo.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { indirizzo } from '../logica/riferimenti.mjs';

// righe('a;"b;c"') -> [['a', 'b;c']]. Il separatore è quello più frequente nella prima riga, fuori dalle virgolette.
export function righe(testo) {
  testo = testo.replace(/^\ufeff/, '');
  const dichiarato = /^sep=(.)\r?\n/i.exec(testo);
  if (dichiarato) testo = testo.slice(dichiarato[0].length);
  const prima = testo.replace(/"[^"]*"/g, '').split(/\r?\n/, 1)[0], volte = (s) => prima.split(s).length;
  const separatore = dichiarato?.[1] ?? [';', '\t', ','].reduce((a, b) => (volte(b) > volte(a) ? b : a));
  const tutte = [];
  let riga = [], campo = '', dentro = false;
  const fineRiga = () => { riga.push(campo); tutte.push(riga); riga = []; campo = ''; };
  for (let i = 0; i < testo.length; i++) {
    const x = testo[i];
    if (dentro) { if (x !== '"') campo += x; else if (testo[i + 1] === '"') { campo += x; i++; } else dentro = false; }
    else if (x === '"' && !campo) dentro = true;
    else if (x === separatore) { riga.push(campo); campo = ''; }
    else if (x === '\n') fineRiga();
    else if (x !== '\r' || testo[i + 1] !== '\n') campo += x;
  }
  if (campo || riga.length) fineRiga();
  return { separatore, righe: tutte };
}

// numero('1.234,50', ';') -> 1234.5. Con la virgola come separatore dei campi il decimale è il punto.
// Restano testo i codici con zeri davanti e i numeri troppo lunghi, che Excel altererebbe.
export function numero(t, separatore) {
  const pulito = separatore === ',' ? /^-?\d+(\.\d+)?$/.test(t) && t : /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : /^-?\d+\.\d+$/.test(t) && t;
  return pulito && !/^-?0\d/.test(pulito) && pulito.replace(/\D/g, '').length <= 15 ? Number(pulito) : null;
}

// daCsv(byte del .csv, byte di un .xlsx vuoto) -> byte del .xlsx
export function daCsv(bytes, vuoto) {
  let testo;
  try { testo = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { testo = new TextDecoder('windows-1252').decode(bytes); }
  const { separatore, righe: r } = righe(testo);
  if (r.length > 1048576 || r.some((x) => x.length > 16384)) throw new Error('ha più righe o colonne di quante ne contiene un foglio');
  const esc = (t) => t.replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const dati = r.map((campi, i) => `<row r="${i + 1}">${campi.map((t, c) => {
    if (!t) return '';
    const n = numero(t.trim(), separatore), dove = indirizzo(i + 1, c + 1);
    return n === null ? `<c r="${dove}" t="inlineStr"><is><t xml:space="preserve">${esc(t)}</t></is></c>` : `<c r="${dove}"><v>${n}</v></c>`;
  }).join('')}</row>`).join('');
  const parti = unzipSync(vuoto), foglio = 'xl/worksheets/sheet1.xml';
  parti[foglio] = strToU8(strFromU8(parti[foglio]).replace(/<sheetData\s*\/>|<sheetData>[\s\S]*<\/sheetData>/, () => `<sheetData>${dati}</sheetData>`).replace(/<dimension[^>]*\/>/, ''));
  return zipSync(parti, { level: 1 });
}
