// ARCHIVIO SUL DISPOSITIVO (Regola R10). Le preferenze stanno in localStorage; i Recenti, con le copie dei file, in IndexedDB.

// ---------- preferenze: per ognuna i valori ammessi, il primo è il predefinito ----------
const PREFERENZE = {
  tema: ['auto', 'chiaro', 'scuro'],
  palette: ['bosco', 'ottone', 'vinaccia'],
  avvio: ['tempo', 'tocco', 'no'],
  aiuti: [true, false],
  nelTesto: [false, true],
  dettatura: ['corretto', 'fedele', 'curato'],
  voceLocale: [false, true]
};
const CHIAVE_PREFERENZE = '{{ARCHIVIO}}-preferenze';

// leggiPreferenze() -> sempre un oggetto completo. Un testo che non si legge si mette da parte, non si cancella.
function leggiPreferenze() {
  let lette = {}, grezzo = null;
  try { grezzo = localStorage.getItem(CHIAVE_PREFERENZE); lette = JSON.parse(grezzo) || {}; }
  catch (e) { try { localStorage.setItem('{{ARCHIVIO}}-da-parte', grezzo); } catch (e2) {} }
  for (const [nome, ammessi] of Object.entries(PREFERENZE)) if (!ammessi.includes(lette[nome])) lette[nome] = ammessi[0];
  if (typeof lette.firma !== 'string') lette.firma = '';   // il nome nelle revisioni: l'unica a testo libero
  return lette;
}
function salvaPreferenze() {
  try { localStorage.setItem(CHIAVE_PREFERENZE, JSON.stringify(P)); return true; } catch (e) { return false; }
}

// ---------- Recenti ----------
// recenti: { id, nome, nomeOriginale, quando, intervento, handle, cambiato }     handle: l'aggancio al file sul disco, dove il browser lo permette
// copie:   { id, originale, ultimo }     i byte del file com'era all'apertura e com'è dopo l'ultimo salvataggio
const QUANTI_RECENTI = 12;
let banca = null;
function apriBanca() {
  return banca ??= new Promise((ok, no) => {
    const r = indexedDB.open('{{ARCHIVIO}}', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('recenti', { keyPath: 'id' }); r.result.createObjectStore('copie', { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }).catch(e => { banca = null; throw e; });
}
// inBanca('readonly', (recenti, copie) => recenti.getAll()) -> il risultato, quando la scrittura è davvero finita
async function inBanca(modo, fai) {
  const t = (await apriBanca()).transaction(['recenti', 'copie'], modo);
  const richiesta = fai(t.objectStore('recenti'), t.objectStore('copie'));
  await new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error); });
  return richiesta && richiesta.result;
}
const elencoRecenti = async () => (await inBanca('readonly', r => r.getAll())).sort((a, b) => b.quando - a.quando);
const copiaDi = id => inBanca('readonly', (r, c) => c.get(id));
const eliminaRecente = id => inBanca('readwrite', (r, c) => { r.delete(id); c.delete(id); });
const scriviRecente = (voce, copia) => inBanca('readwrite', (r, c) => { r.put(voce); if (copia) c.put({ id: voce.id, ...copia }); });

const uguali = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// cercaRecente({ id, nome, base, handle }) -> { voce, copia } se quel file c'è già fra i Recenti, altrimenti null
async function cercaRecente({ id, nome, base, handle }) {
  const elenco = await elencoRecenti(), voce = elenco.find(v => v.id === id);
  if (voce) return { voce, copia: await copiaDi(voce.id) };
  for (const v of elenco) {
    if (v.nome !== nome || !!handle !== !!v.handle || handle && !await handle.isSameEntry(v.handle)) continue;
    const c = await copiaDi(v.id);
    if (handle || uguali(c.ultimo, base) || uguali(c.originale, base)) return { voce: v, copia: c };
  }
  return null;
}

// Lo stesso file in due finestre: chi lo apre per primo lo tiene, e lo lascia quando lo chiude o quando la finestra sparisce.
// occupa(id) -> la funzione che lo libera, oppure null se lo tiene un'altra finestra
const occupa = id => new Promise(ok => {
  if (!navigator.locks) { ok(() => {}); return; }
  navigator.locks.request('{{ARCHIVIO}}-file-' + id, { ifAvailable: true }, presa => (presa ? new Promise(libera => ok(libera)) : ok(null))).catch(() => ok(() => {}));
});

// ricordaApertura(F) -> la voce dei Recenti, nuova o quella che c'era già.
// L'originale è il file com'era prima che {{NOME}} lo toccasse: resta lo stesso finché si riapre ciò che {{NOME}} ha salvato,
// e si rinnova quando il file è cambiato fuori di qui.
async function ricordaApertura({ id, nome, base, handle }) {
  const elenco = await elencoRecenti();
  let { voce, copia } = await cercaRecente({ id, nome, base, handle }) || {};
  const stesso = copia && uguali(copia.ultimo, base);
  voce = { id: crypto.randomUUID(), nomeOriginale: nome, ...voce, nome, handle, quando: Date.now(), intervento: 'Aperto', cambiato: !!stesso && voce.cambiato };
  if (!stesso) voce.nomeOriginale = nome;
  await scriviRecente(voce, { originale: stesso ? copia.originale : base, ultimo: base });
  for (const v of elenco.filter(x => x.id !== voce.id).slice(QUANTI_RECENTI - 1)) await eliminaRecente(v.id);
  return voce;
}

// ricordaSalvataggio(voce, nome, handle, bytes, 'Salvato')
async function ricordaSalvataggio(voce, nome, handle, bytes, intervento) {
  const copia = voce && await copiaDi(voce.id);
  voce = { id: crypto.randomUUID(), nomeOriginale: nome, ...voce, nome, handle, quando: Date.now(), intervento, cambiato: !!copia };
  await scriviRecente(voce, { originale: copia ? copia.originale : bytes, ultimo: bytes });
  return voce;
}
