// Il documento aperto nel motore. Usa funzioni interne, legate alla versione fissata: prova/testo.mjs le controlla.

// La finestra del motore pronta a leggere e scrivere un documento, oppure null.
export function trovaTesto(finestra) {
  try { const e = finestra.Asc?.editor; if (e?.WordControl?.m_oLogicDocument && e.isDocumentLoadComplete && finestra.AscBuilder?.Word?.Api) return finestra; } catch { return null; }
  for (let i = 0; i < finestra.frames.length; i++) { const m = trovaTesto(finestra.frames[i]); if (m) return m; }
  return null;
}
export const modelloTesto = (m) => m.Asc.editor.WordControl.m_oLogicDocument;

// Numeri del motore: tipo di revisione di un tratto, e tipo di ciò che contiene.
const COMUNE = 0, TOLTO = 1, AGGIUNTO = 2;
const SPECIALI = { 22: 'immagine', 23: 'campo', 52: 'formula', 55: 'formula', 57: 'nota', 64: 'nota', 69: 'campo', 73: 'nota' };
const CAMPO_MODULO = 68;
const AUTORE = { id: 'assistente', nome: 'Assistente' };

// Ciò che si legge nel paragrafo, un carattere alla volta, e dove sta nel motore. Il testo che una revisione ha tolto non conta.
function caratteri(p) {
  const tutti = [];
  p.CheckRunContent((run) => {
    if (run.GetReviewType() === TOLTO) return;
    run.Content.forEach((x, i) => {
      const t = x.Type === 1 ? String.fromCodePoint(x.Value) : x.Type === 2 ? ' ' : x.Type === 16 ? '\n' : x.Type === 21 ? '\t' : '';
      for (let k = 0; k < t.length; k++) tutti.push({ run, i, t: t[k] });   // come le posizioni di una stringa: un'emoji ne occupa due
    });
  });
  return tutti;
}
const testoDi = (p) => caratteri(p).map((c) => c.t).join('');

function contiene(p) {
  const c = new Set();
  p.CheckRunContent((run) => { if (run.GetReviewType() !== TOLTO) for (const x of run.Content) if (SPECIALI[x.Type]) c.add(SPECIALI[x.Type]); });
  const scendi = (x) => { for (const y of x.Content ?? []) { if (y.Type === CAMPO_MODULO) c.add('campo modulo'); if (y.CheckRunContent) scendi(y); } };
  scendi(p);
  return [...c];
}

// Gli stili nel file hanno il nome inglese; Word in italiano li mostra tradotti, e così l'app.
const ITALIANO = {
  normal: 'Normale', title: 'Titolo', subtitle: 'Sottotitolo', 'body text': 'Corpo testo', 'no spacing': 'Nessuna spaziatura', 'list paragraph': 'Paragrafo elenco',
  'list bullet': 'Punto elenco', 'list number': 'Numero elenco', quote: 'Citazione', 'intense quote': 'Citazione intensa', caption: 'Didascalia',
  header: 'Intestazione', footer: 'Piè di pagina', 'footnote text': 'Testo nota a piè di pagina', 'endnote text': 'Testo nota di chiusura', 'toc heading': 'Titolo sommario',
};
function nomeStile(n) {
  const numerato = /^(heading|toc|list bullet|list number) (\d)$/i.exec(n);
  return numerato ? `${{ heading: 'Titolo', toc: 'Sommario', 'list bullet': 'Punto elenco', 'list number': 'Numero elenco' }[numerato[1].toLowerCase()]} ${numerato[2]}` : ITALIANO[n.toLowerCase()] ?? n;
}

// Vista del documento per logica/testo-mappa.mjs e logica/testo-operazioni.mjs, che non conoscono il motore.
// Ogni paragrafo: { id, testo, stile, dove?, numero? (di elenco), contiene: ['nota', ...] }. "selezione" elenca gli id, o è null.
export function documento(m, file) {
  const d = modelloTesto(m), S = d.Get_Styles(), predefinito = S.Get_Default_Paragraph(), tabelle = new Map();
  const nomi = new Map(Object.entries(S.Style).filter(([, x]) => x.GetType() === 1).map(([id, x]) => [id, nomeStile(x.GetName())]));
  const dove = (p) => {
    const cella = p.Parent.IsTableCellContent?.() && p.Parent.Parent;
    if (cella) {
      const t = cella.Row.Table.GetId();
      if (!tabelle.has(t)) tabelle.set(t, tabelle.size + 1);
      return `tabella ${tabelle.get(t)}, riga ${cella.Row.Index + 1}, colonna ${cella.Index + 1}`;
    }
    const zona = p.Parent.IsHdrFtr?.(true);
    if (zona) return zona.Type === m.AscCommon.hdrftr_Footer ? 'piè di pagina' : 'intestazione';
    if (p.Parent.IsFootnote?.()) return 'nota';
    return p.Parent.Is_DrawingShape?.() ? 'casella di testo' : undefined;
  };
  const scelti = d.IsSelectionUse() && !d.IsSelectionEmpty() ? d.GetSelectedParagraphs() : null;
  return {
    file,
    stili: Object.entries(S.Style).filter(([id, x]) => nomi.has(id) && !x.semiHidden).map(([id, x]) => ({ id, nome: nomi.get(id), originale: x.GetName() })),
    stileBase: nomi.get(predefinito),
    selezione: scelti && scelti.map((p) => p.GetId()),
    testoSelezionato: scelti ? d.GetSelectedText(false) : '',
    paragrafi: d.GetAllParagraphs().map((p) => ({
      id: p.GetId(), testo: testoDi(p), stile: nomi.get(p.GetParagraphStyle() ?? predefinito), dove: dove(p), numero: p.GetNumberingText?.() || undefined, contiene: contiene(p),
    })),
  };
}

// ---------- scrittura ----------
// Un testo nuovo al posto di [da, a): entra con il formato di ciò che sostituisce. Si tolgono solo i caratteri: note, campi e immagini restano.
function cambiaTratto(m, p, { da, a, nuovo }, rev) {
  const A = m.AscBuilder.Word.Api, c = caratteri(p), modello = c[da < a ? da : Math.max(0, da - 1)], dopo = c[da < a ? a - 1 : da - 1];
  if (nuovo) {
    const run = A.CreateRun().Run;
    run.AddText(nuovo);
    if (modello) run.SetPr(modello.run.Pr.Copy(true));
    run.SetReviewType(rev ? AGGIUNTO : COMUNE);
    const vicino = (dopo ?? c[0])?.run, sede = vicino?.GetParent() ?? p;
    let posto = vicino ? vicino.GetPosInParent(sede) : 0;
    if (dopo) { dopo.run.Split2(dopo.i + 1, sede, posto); posto++; }
    sede.AddToContent(posto, run, true);
  }
  // Dall'ultimo pezzo al primo, così le posizioni dei precedenti non cambiano.
  for (let fine = a; fine > da;) {
    let inizio = fine - 1;
    while (inizio > da && c[inizio - 1].run === c[inizio].run && c[inizio].i - c[inizio - 1].i <= 1) inizio--;
    A.private_CreateApiRun(c[inizio].run).GetRange(c[inizio].i, c[fine - 1].i + 1).Delete();
    fine = inizio;
  }
}

function tratto(m, p, da, a) {
  const c = caratteri(p), uno = (k) => m.AscBuilder.Word.Api.private_CreateApiRun(k.run).GetRange(k.i, k.i + 1);
  return uno(c[da]).ExpandTo(uno(c[a - 1]));
}

const PASSI = {
  testo(m, p, x, rev) { for (const t of [...x.tratti].sort((s, t_) => t_.da - s.da)) cambiaTratto(m, p, t, rev); },
  formato(m, p, x) {
    const r = tratto(m, p, x.da, x.a), fai = { grassetto: 'SetBold', corsivo: 'SetItalic', sottolineato: 'SetUnderline' };
    for (const [k, v] of Object.entries(x.formato)) r[fai[k]](v);
  },
  commenta(m, p, x) { tratto(m, p, x.da, x.a).AddComment(x.nota, AUTORE.nome, AUTORE.id); },
  stile(m, p, x) { p.SetParagraphStyleById(x.stile); },
  inserisci(m, p, x) {
    const A = m.AscBuilder.Word.Api, qui = A.private_CreateApiParagraph(p), mio = p.GetParagraphStyle() ?? modelloTesto(m).Get_Styles().Get_Default_Paragraph();
    // Il formato dato a mano si porta dietro solo se lo stile è lo stesso: un elenco resta elenco, un carattere scelto a mano resta quello.
    const piu = caratteri(p).reduce((n, { run }) => n.set(run, (n.get(run) ?? 0) + 1), new Map()), modello = [...piu].sort((a, b) => b[1] - a[1])[0]?.[0];
    for (const { testo, stile } of [...x.paragrafi].reverse()) {
      const q = A.CreateParagraph();
      if (stile === mio) q.Paragraph.SetPr(p.Pr.Copy());
      q.Paragraph.SetParagraphStyleById(stile);
      q.Paragraph.RemovePrChange();   // il paragrafo è tutto nuovo: il suo formato non è una revisione in più
      const run = q.AddText(testo);
      if (stile === mio && modello) run.Run.SetPr(modello.Pr.Copy(true));
      qui.InsertParagraph(q, 'after', true);
    }
  },
  elimina(m, p, x, rev) { const q = m.AscBuilder.Word.Api.private_CreateApiParagraph(p); if (rev) q.GetRange().Delete(); else q.Delete(); },
};
// Prima ciò che conta le posizioni sul testo di partenza, poi il testo, poi il paragrafo intero.
const ORDINE = ['commenta', 'formato', 'testo', 'stile', 'inserisci', 'elimina'];

// I passi che non si possono più fare, perché nel frattempo il paragrafo è sparito o è cambiato.
export function superati(m, passi) {
  const ora = new Map(modelloTesto(m).GetAllParagraphs().map((p) => [p.GetId(), p]));
  return passi.filter((x) => !ora.has(x.id) || testoDi(ora.get(x.id)) !== x.prima);
}

// Ciò che fa "fai" è un comando solo, cioè un Annulla. "fine" si chiama quando il motore ha chiuso il gruppo: l'app passa di qui attraverso logica/coda.mjs.
function gruppo(m, fai, fine) {
  const e = m.Asc.editor, storia = m.AscCommon.History;
  e._beforeEvalCommand();
  storia.startGroupPoints();
  try { return fai(modelloTesto(m), e.DocInfo.get_UserInfo()); } finally {
    storia.endGroupPoints();
    if (storia.Is_LastPointEmpty()) { e.evalCommand = false; fine?.(); } else e._afterEvalCommand(fine);
  }
}

// Scrive i passi. Con rev entrano come revisioni firmate "Assistente"; stili e commenti non ne lasciano.
export function applicaTesto(m, passi, rev, fine) {
  if (superati(m, passi).length) throw new Error('il testo è cambiato dopo la proposta');
  gruppo(m, (d, utente) => {
    const prima = { rev: d.IsTrackRevisions(), id: utente.get_Id(), nome: utente.get_FullName() }, paragrafi = new Map(d.GetAllParagraphs().map((p) => [p.GetId(), p]));
    utente.put_Id(AUTORE.id); utente.put_FullName(AUTORE.nome);
    try {
      for (const tipo of ORDINE) {
        const suoi = passi.filter((x) => x.tipo === tipo);
        d.SetGlobalTrackRevisions(rev && tipo !== 'stile');
        for (const x of tipo === 'inserisci' ? suoi.reverse() : suoi) PASSI[tipo](m, paragrafi.get(x.id), x, rev);   // dopo lo stesso paragrafo, dall'ultimo: così restano in ordine
      }
      // Un documento che finisce con un blocco riceve dal motore un paragrafo vuoto in fondo: non è una proposta.
      const ultimo = d.Content.at(-1);
      if (!paragrafi.has(ultimo.GetId()) && ultimo.IsEmpty?.()) ultimo.SetReviewType(COMUNE);
    } finally {
      d.SetGlobalTrackRevisions(prima.rev);
      utente.put_Id(prima.id); utente.put_FullName(prima.nome);
    }
  }, fine);
}

// ---------- revisioni ----------
export function revisioni(m) {
  const g = modelloTesto(m).GetTrackRevisionsManager();
  g.CompleteTrackChanges();
  const t = g.Get_AllChanges();
  return (t.values ? [...t.values()] : Object.values(t)).flat().filter((r) => r.IsValid());   // quelle non valide sono di paragrafi già tolti
}
// Accetta o rifiuta tutte quelle dell'assistente, e solo quelle. Una decisione può chiuderne o spostarne altre nello stesso paragrafo:
// se ne prende una per paragrafo, poi l'elenco si rilegge. Dal fondo: due paragrafi nuovi di seguito, tolti dal primo, ne lascerebbero uno vuoto.
export function decidiRevisioni(m, accetta, fine) {
  return gruppo(m, (d) => {
    const posto = new Map(d.GetAllParagraphs().map((p, i) => [p.GetId(), i]));
    let quante = 0;
    for (let giri = 0, mie; giri < 1000 && (mie = revisioni(m).filter((r) => r.get_UserName() === AUTORE.nome)).length; giri++) {
      const ultime = new Map(mie.map((r) => [posto.get(r.get_Paragraph()?.GetId()) ?? -1, r]));
      for (const [, r] of [...ultime].sort((a, b) => b[0] - a[0])) if (r.IsValid()) { d[accetta ? 'AcceptRevisionChange' : 'RejectRevisionChange'](r); quante++; }
    }
    return quante;
  }, fine);
}
