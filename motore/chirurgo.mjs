// Modifica chirurgica di un file Excel: cambia solo le celle indicate, il resto resta identico byte per byte.
// operazioni: [{ foglio, cella, valore }]  valore = numero, testo, booleano, null (svuota) oppure formula che inizia con "="
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const deesc = (t) => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attr = (tag, nome) => { const m = new RegExp(`\\s${nome}\\s*=\\s*("([^"]*)"|'([^']*)')`).exec(tag); return m ? m[2] ?? m[3] : null; };
const colonna = (s) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const scomponi = (a) => { const m = /^([A-Z]{1,3})([1-9]\d*)$/.exec(a); if (!m || colonna(m[1]) > 16384 || +m[2] > 1048576) throw new Error(`Indirizzo non valido: ${a}`); return { c: colonna(m[1]), r: +m[2] }; };

function percorsoFogli(parti) {
  const wb = strFromU8(parti['xl/workbook.xml']);
  const rel = strFromU8(parti['xl/_rels/workbook.xml.rels']);
  const destinazioni = {};
  for (const [t] of rel.matchAll(/<Relationship\b[^>]*>/g)) destinazioni[attr(t, 'Id')] = { t: attr(t, 'Target'), tipo: attr(t, 'Type') };
  const fogli = {};
  for (const [t] of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const d = destinazioni[attr(t, 'r:id')];
    if (d && /\/worksheet$/.test(d.tipo)) fogli[deesc(attr(t, 'name'))] = d.t.startsWith('/') ? d.t.slice(1) : `xl/${d.t}`;
  }
  return fogli;
}

function cellaXml(ref, stile, valore) {
  const base = `<c r="${ref}"${stile !== null ? ` s="${stile}"` : ''}`;
  if (valore === null || valore === '') return stile !== null ? `${base}/>` : '';
  if (typeof valore === 'boolean') return `${base} t="b"><v>${valore ? 1 : 0}</v></c>`;
  if (typeof valore === 'number') { if (!Number.isFinite(valore)) throw new Error(`Numero non valido in ${ref}`); return `${base}><v>${valore}</v></c>`; }
  if (valore.startsWith('=')) return `${base}><f>${esc(valore.slice(1))}</f></c>`;
  return `${base} t="inlineStr"><is><t xml:space="preserve">${esc(valore)}</t></is></c>`;
}

function dentroArea(area, p) { const [a, b = a] = area.replace(/\$/g, '').split(':').map(scomponi); return p.r >= a.r && p.r <= b.r && p.c >= a.c && p.c <= b.c; }

function cambiaCella(xml, ref, valore) {
  const p = scomponi(ref);
  for (const [t] of xml.matchAll(/<mergeCell\b[^>]*>/g)) { const a = attr(t, 'ref'); if (dentroArea(a, p) && a.split(':')[0] !== ref) throw new Error(`${ref} fa parte di celle unite (${a})`); }
  for (const m of xml.matchAll(/<f\b[^>]*\bt="(?:array|dataTable)"[^>]*>/g)) { const a = attr(m[0], 'ref'); if (a && dentroArea(a, p)) throw new Error(`${ref} fa parte di una formula di matrice (${a})`); }
  if (/<sheetData\s*\/>/.test(xml)) xml = xml.replace(/<sheetData\s*\/>/, '<sheetData></sheetData>');
  const ini = /<sheetData\b[^>]*>/.exec(xml); if (!ini) throw new Error('Foglio con struttura non gestita');
  const da = ini.index + ini[0].length, a = xml.indexOf('</sheetData>', da);
  let corpo = xml.slice(da, a), formulaPrima = false, posto = corpo.length, trovata = false;
  for (const m of corpo.matchAll(/<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)) {
    const testa = /^<row\b[^>]*>/.exec(m[0])[0], n = +attr(testa, 'r');
    if (!n) throw new Error('Righe senza numero: struttura non gestita');
    if (n < p.r) continue;
    if (n > p.r) { posto = m.index; break; }
    trovata = true;
    const vuota = testa.endsWith('/>');
    const apri = testa.replace(/\s*\/?>$/, '>').replace(/\sspans="[^"]*"/, '');
    let celle = vuota ? '' : m[0].slice(testa.length, -6), qui = celle.length, vecchia = null;
    for (const c of celle.matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)) {
      const r = attr(/^<c\b[^>]*>/.exec(c[0])[0], 'r'); if (!r) throw new Error('Celle senza indirizzo: struttura non gestita');
      const k = scomponi(r).c; if (k < p.c) continue;
      qui = c.index; if (k === p.c) vecchia = c[0]; break;
    }
    if (vecchia) {
      const f = /<f\b[^>]*>/.exec(vecchia); formulaPrima = !!f;
      if (f && attr(f[0], 't') === 'shared' && attr(f[0], 'ref') && attr(f[0], 'ref') !== ref) throw new Error(`${ref} regge una formula condivisa con altre celle (${attr(f[0], 'ref')})`);
    }
    const stile = vecchia ? attr(/^<c\b[^>]*>/.exec(vecchia)[0], 's') : attr(testa, 's');
    celle = celle.slice(0, qui) + cellaXml(ref, stile, valore) + celle.slice(qui + (vecchia ? vecchia.length : 0));
    corpo = corpo.slice(0, m.index) + apri + celle + '</row>' + corpo.slice(m.index + m[0].length);
    break;
  }
  if (!trovata) corpo = corpo.slice(0, posto) + `<row r="${p.r}">${cellaXml(ref, null, valore)}</row>` + corpo.slice(posto);
  return { xml: xml.slice(0, da) + corpo + xml.slice(a), formulaPrima };
}

export function modifica(bytes, operazioni) {
  const parti = unzipSync(bytes), fogli = percorsoFogli(parti), toccate = new Set();
  const testi = {}; let toltaFormula = false;
  for (const o of operazioni) {
    const via = fogli[o.foglio]; if (!via || !parti[via]) throw new Error(`Foglio non trovato: ${o.foglio}`);
    testi[via] ??= strFromU8(parti[via]);
    const e = cambiaCella(testi[via], o.cella.toUpperCase(), o.valore); testi[via] = e.xml; toltaFormula ||= e.formulaPrima;
  }
  // I risultati già salvati delle formule sarebbero vecchi per chi non ricalcola (anteprime, altri programmi):
  // si tolgono in tutti i fogli. Meglio una cella da calcolare che un numero sbagliato.
  for (const via of Object.values(fogli)) {
    const x = testi[via] ?? strFromU8(parti[via]);
    const y = x.replace(/(<c\b[^>]*>)(\s*<f\b[^>]*?(?:\/>|>[^<]*<\/f>))\s*<v\b[^>]*>[^<]*<\/v>/g, (_, c, f) => c.replace(/\st="[^"]*"/, '') + f);
    if (y !== strFromU8(parti[via])) testi[via] = y;
  }
  for (const via in testi) { parti[via] = strToU8(testi[via]); toccate.add(via); }
  // Excel ricalcola tutto alla prossima apertura
  let wb = strFromU8(parti['xl/workbook.xml']);
  if (/<calcPr\b/.test(wb)) wb = wb.replace(/<calcPr\b[^>]*?(\/?)>/, (t, f) => t.replace(/\sfullCalcOnLoad="[^"]*"/, '').replace(/\/?>$/, ` fullCalcOnLoad="1"${f}>`));
  else wb = wb.replace(/(<\/definedNames>|<\/sheets>)(?![\s\S]*(?:<\/definedNames>))/, '$1<calcPr fullCalcOnLoad="1"/>');
  parti['xl/workbook.xml'] = strToU8(wb); toccate.add('xl/workbook.xml');
  // l'indice delle formule va tolto se una formula è stata sostituita: Excel lo ricrea da sé
  if (toltaFormula && parti['xl/calcChain.xml']) {
    delete parti['xl/calcChain.xml'];
    for (const [via, re] of [['[Content_Types].xml', /<Override\b[^>]*calcChain[^>]*>/], ['xl/_rels/workbook.xml.rels', /<Relationship\b[^>]*calcChain[^>]*>/]]) { parti[via] = strToU8(strFromU8(parti[via]).replace(re, '')); toccate.add(via); }
  }
  return { bytes: zipSync(parti, { level: 6 }), toccate: [...toccate] };
}
