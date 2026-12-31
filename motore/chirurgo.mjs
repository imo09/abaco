// Modifica chirurgica di un file Excel: cambia solo le celle indicate, il resto resta identico byte per byte.
// operazioni: [{ foglio, cella, valore }]  valore = numero, testo, booleano, null (svuota) oppure formula che inizia con "="
// Le formule vanno nella forma del file: le prepara logica/operazioni.mjs.
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';
import { area, cella, dentro, sposta } from '../logica/riferimenti.mjs';

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const deesc = (t) => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attr = (tag, nome) => { const m = new RegExp(`\\s${nome}\\s*=\\s*("([^"]*)"|'([^']*)')`).exec(tag); return m ? m[2] ?? m[3] : null; };
const testa = (xml) => /^<[^>]*>/.exec(xml)[0];
const CELLE = /<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g, RIGHE = /<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g;

// Destinazioni dichiarate in un file .rels, con il percorso completo dentro lo zip.
function legami(parti, via) {
  const cartella = via.slice(0, via.lastIndexOf('/') + 1), rel = parti[`${cartella}_rels/${via.slice(cartella.length)}.rels`];
  if (!rel) return [];
  return [...strFromU8(rel).matchAll(/<Relationship\b[^>]*>/g)].filter(([t]) => attr(t, 'TargetMode') !== 'External')
    .map(([t]) => ({ id: attr(t, 'Id'), tipo: attr(t, 'Type').split('/').pop(), via: decodeURIComponent(new URL(attr(t, 'Target'), `http://x/${cartella}`).pathname.slice(1)) }));
}

function percorsoFogli(parti) {
  const l = legami(parti, 'xl/workbook.xml'), fogli = {};
  for (const [t] of strFromU8(parti['xl/workbook.xml']).matchAll(/<sheet\b[^>]*>/g)) {
    const d = l.find((x) => x.id === attr(t, 'r:id'));
    if (d?.tipo === 'worksheet') fogli[deesc(attr(t, 'name'))] = d.via;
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

// Celle che non si possono scrivere una alla volta: si rifiuta l'intera modifica, spiegando perché.
function controllaCelle(xml, parti, via, celle) {
  const divieti = [];
  const aggiungi = (ref, motivo, libera) => { const a = ref && area(ref); if (a) divieti.push({ a, motivo: `${motivo} (${ref})`, libera }); };
  for (const [t] of xml.matchAll(/<mergeCell\b[^>]*>/g)) aggiungi(attr(t, 'ref'), 'fa parte di celle unite', true);
  for (const [t] of xml.matchAll(/<f\b[^>]*\bt="(?:array|dataTable)"[^>]*>/g)) aggiungi(attr(t, 'ref'), 'fa parte di una formula di matrice');
  // I titoli di una tabella sono scritti anche altrove nel file: cambiarne uno solo lo renderebbe da riparare.
  for (const l of legami(parti, via)) if (l.tipo === 'table') {
    const t = /<table\b[^>]*>/.exec(strFromU8(parti[l.via]))[0], a = area(attr(t, 'ref'));
    if (attr(t, 'headerRowCount') !== '0') divieti.push({ a: { ...a, r2: a.r1 }, motivo: `è il titolo di una colonna della tabella ${attr(t, 'displayName')}` });
  }
  for (const { ref, r, c } of celle) for (const d of divieti)
    if (dentro(d.a, { r, c }) && !(d.libera && r === d.a.r1 && c === d.a.c1)) throw new Error(`${ref} ${d.motivo}`);
}

// Excel scrive una volta sola le formule copiate su più celle. Se cambia la cella che regge il gruppo,
// prima si dà a ogni cella del gruppo la sua formula per esteso.
function sciogli(xml, celle) {
  const gruppi = {};
  for (const [c] of xml.matchAll(CELLE)) {
    const f = /<f\b[^>]*\bt="shared"[^>]*>([^<]+)<\/f>/.exec(c);
    if (!f || !attr(f[0], 'ref')) continue;
    const ref = attr(testa(c), 'r');
    if (celle.has(ref)) gruppi[attr(f[0], 'si')] = { p: cella(ref), formula: deesc(f[1]) };
  }
  if (!Object.keys(gruppi).length) return xml;
  return xml.replace(CELLE, (c) => {
    const f = /<f\b[^>]*\bt="shared"[^>]*?(?:\/>|>[^<]*<\/f>)/.exec(c), g = f && gruppi[attr(testa(f[0]), 'si')];
    if (!g) return c;
    const p = cella(attr(testa(c), 'r'));
    return c.slice(0, f.index) + `<f>${esc(sposta(g.formula, p.r - g.p.r, p.c - g.p.c))}</f>` + c.slice(f.index + f[0].length);
  });
}

// celle: Map da "B3" a valore. Una sola lettura del foglio, qualunque sia il numero di celle.
function cambiaFoglio(xml, celle, parti, via) {
  const nuove = [...celle].map(([ref, valore]) => { const p = cella(ref); if (!p) throw new Error(`Indirizzo non valido: ${ref}`); return { ref, valore, ...p }; }).sort((a, b) => a.r - b.r || a.c - b.c);
  controllaCelle(xml, parti, via, nuove);
  xml = sciogli(xml, celle).replace(/<sheetData\s*\/>/, '<sheetData></sheetData>');
  const ini = /<sheetData\b[^>]*>/.exec(xml), a = xml.indexOf('</sheetData>');
  if (!ini || a < 0) throw new Error('Foglio con struttura non gestita');
  const da = ini.index + ini[0].length, corpo = xml.slice(da, a), pezzi = [];
  let i = 0, fatto = 0, toltaFormula = false;
  const rigaNuova = (r) => { let x = ''; for (; nuove[i]?.r === r; i++) x += cellaXml(nuove[i].ref, null, nuove[i].valore); if (x) pezzi.push(`<row r="${r}">${x}</row>`); };
  for (const m of corpo.matchAll(RIGHE)) {
    if (i === nuove.length) break;
    const capo = testa(m[0]), r = +attr(capo, 'r');
    if (!r) throw new Error('Righe senza numero: struttura non gestita');
    if (r < nuove[i].r) continue;
    pezzi.push(corpo.slice(fatto, m.index)); fatto = m.index;
    while (nuove[i]?.r < r) rigaNuova(nuove[i].r);
    if (nuove[i]?.r !== r) continue;
    const dentroRiga = capo.endsWith('/>') ? '' : m[0].slice(capo.length, -6), stileRiga = attr(capo, 's');
    pezzi.push(capo.replace(/\s*\/?>$/, '>').replace(/\sspans="[^"]*"/, ''));
    let qui = 0;
    for (const c of dentroRiga.matchAll(CELLE)) {
      const t = testa(c[0]), p = cella(attr(t, 'r') ?? '');
      if (!p) throw new Error('Celle senza indirizzo: struttura non gestita');
      pezzi.push(dentroRiga.slice(qui, c.index)); qui = c.index;
      for (; nuove[i]?.r === r && nuove[i].c < p.c; i++) pezzi.push(cellaXml(nuove[i].ref, stileRiga, nuove[i].valore));
      if (nuove[i]?.r === r && nuove[i].c === p.c) {
        toltaFormula ||= /<f\b/.test(c[0]);
        pezzi.push(cellaXml(nuove[i].ref, attr(t, 's'), nuove[i].valore));
        qui = c.index + c[0].length; i++;
      }
    }
    pezzi.push(dentroRiga.slice(qui));
    for (; nuove[i]?.r === r; i++) pezzi.push(cellaXml(nuove[i].ref, stileRiga, nuove[i].valore));
    pezzi.push('</row>'); fatto = m.index + m[0].length;
  }
  pezzi.push(corpo.slice(fatto));
  while (i < nuove.length) rigaNuova(nuove[i].r);
  return { xml: xml.slice(0, da) + pezzi.join('') + xml.slice(a), toltaFormula };
}

// Un file Excel intero si riconosce dal suo indice, senza aprirne il contenuto.
export function eExcel(bytes) {
  let indice = false;
  try { unzipSync(bytes, { filter: (f) => { indice ||= f.name === '[Content_Types].xml'; return false; } }); } catch { return false; }
  return indice;
}

export function modifica(bytes, operazioni) {
  const parti = unzipSync(bytes), fogli = percorsoFogli(parti), toccate = new Set();
  const testi = {}, perFoglio = new Map(); let toltaFormula = false;
  for (const o of operazioni) {
    if (!parti[fogli[o.foglio]]) throw new Error(`Foglio non trovato: ${o.foglio}`);
    if (!perFoglio.has(o.foglio)) perFoglio.set(o.foglio, new Map());
    perFoglio.get(o.foglio).set(o.cella.toUpperCase(), o.valore);
  }
  for (const [foglio, celle] of perFoglio) {
    const via = fogli[foglio], e = cambiaFoglio(strFromU8(parti[via]), celle, parti, via);
    testi[via] = e.xml; toltaFormula ||= e.toltaFormula;
  }
  // I risultati già salvati delle formule sarebbero vecchi per chi non ricalcola (anteprime, altri programmi):
  // si tolgono in tutti i fogli. Meglio una cella da calcolare che un numero sbagliato.
  for (const via of Object.values(fogli)) {
    const x = testi[via] ?? strFromU8(parti[via]);
    const y = x.replace(/(<c\b[^>]*>)(\s*<f\b[^>]*?(?:\/>|>[^<]*<\/f>))\s*<v\b[^>]*>[^<]*<\/v>/g, (_, c, f) => c.replace(/\st="[^"]*"/, '') + f);
    if (testi[via] !== undefined || y !== x) testi[via] = y;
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
