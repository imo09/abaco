// Il documento aperto nel motore. Usa funzioni interne, legate alla versione fissata: prova/testo.mjs le controlla.

// La finestra del motore pronta a leggere e scrivere un documento, oppure null.
export function trovaTesto(finestra) {
  try { const e = finestra.Asc?.editor; if (e?.WordControl?.m_oLogicDocument && e.isDocumentLoadComplete && finestra.AscBuilder?.Word?.Api) return finestra; } catch { return null; }
  for (let i = 0; i < finestra.frames.length; i++) { const m = trovaTesto(finestra.frames[i]); if (m) return m; }
  return null;
}
export const modelloTesto = (m) => m.Asc.editor.WordControl.m_oLogicDocument;
