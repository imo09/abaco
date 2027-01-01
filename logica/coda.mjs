// Una coda di scritture per ogni finestra del motore (stilo-istruzioni, punto 64).
// Il motore chiude un gruppo di modifiche in modo asincrono: due gruppi attaccati lo lasciano "occupato" per sempre, e il salvataggio
// non risponde più. Perciò tutto ciò che scrive, annulla o salva passa di qui: ognuno parte quando il precedente ha finito davvero.
const code = new WeakMap();

async function libero(m, attesa) {
  for (const scadenza = Date.now() + attesa; m.Asc.editor.isLongAction();) {
    if (Date.now() > scadenza) throw new Error('il motore è rimasto occupato: riapri il file');
    await new Promise((ok) => setTimeout(ok, 20));
  }
}

// inCoda(m, fai) -> ciò che restituisce fai, che può essere una promessa. Un errore riguarda solo chi l'ha provocato: la coda va avanti.
export function inCoda(m, fai, attesa = 30000) {
  const esito = (code.get(m) ?? Promise.resolve()).then(async () => {
    await libero(m, attesa);
    try { return await fai(); } finally { await libero(m, attesa); }
  });
  code.set(m, esito.catch(() => {}));
  return esito;
}

// gruppoInCoda(m, (fine) => applica(m, celle, fine)) -> ciò che restituisce la funzione, quando il motore ha chiuso il gruppo.
// "fine" può arrivare anche subito, prima che la funzione abbia restituito: perciò si risponde un attimo dopo.
export const gruppoInCoda = (m, fai) => inCoda(m, () => new Promise((ok) => { const r = fai(() => queueMicrotask(() => ok(r))); }));
