// Il documento aperto nel motore. Usa funzioni interne, legate alla versione fissata: prova/testo.mjs le controlla.
import { inCoda } from './coda.mjs';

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
export function caratteri(p) {
  const tutti = [];
  p.CheckRunContent((run) => {
    if (run.GetReviewType() === TOLTO || run.GetFieldType) return;   // e nemmeno un campo di una diapositiva, come il suo numero
    run.Content.forEach((x, i) => {
      const t = x.Type === 1 ? String.fromCodePoint(x.Value) : x.Type === 2 ? ' ' : x.Type === 16 ? '\n' : x.Type === 21 ? '\t' : '';
      for (let k = 0; k < t.length; k++) tutti.push({ run, i, t: t[k] });   // come le posizioni di una stringa: un'emoji ne occupa due
    });
  });
  return tutti;
}
export const testoDi = (p) => caratteri(p).map((c) => c.t).join('');

export function contiene(p) {
  const c = new Set();
  p.CheckRunContent((run) => { if (run.GetFieldType) c.add('campo'); else if (run.GetReviewType() !== TOLTO) for (const x of run.Content) if (SPECIALI[x.Type]) c.add(SPECIALI[x.Type]); });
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
// I pezzi di [da, a) che stanno di seguito nello stesso tratto, dall'ultimo al primo: così le posizioni dei precedenti non cambiano.
export function* pezziDi(c, da, a) {
  for (let fine = a; fine > da;) {
    let inizio = fine - 1;
    while (inizio > da && c[inizio - 1].run === c[inizio].run && c[inizio].i - c[inizio - 1].i <= 1) inizio--;
    yield { run: c[inizio].run, da: c[inizio].i, a: c[fine - 1].i + 1 };
    fine = inizio;
  }
}
// Il tratto che nel paragrafo ha più caratteri: dà l'aspetto a un paragrafo nuovo.
export const prevalente = (p) => [...caratteri(p).reduce((n, { run }) => n.set(run, (n.get(run) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1])[0]?.[0];

// Dall'ultimo al primo, così le posizioni degli altri non cambiano. Nello stesso punto prima chi toglie, poi chi aggiunge, e chi aggiunge dall'ultimo: così restano in ordine.
export const dalFondo = (tratti) => [...tratti].reverse().sort((x, y) => y.da - x.da || y.a - x.a);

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
  for (const x of pezziDi(c, da, a)) A.private_CreateApiRun(x.run).GetRange(x.da, x.a).Delete();
}

function tratto(m, p, da, a) {
  const c = caratteri(p), uno = (k) => m.AscBuilder.Word.Api.private_CreateApiRun(k.run).GetRange(k.i, k.i + 1);
  return uno(c[da]).ExpandTo(uno(c[a - 1]));
}

const PASSI = {
  testo(m, p, x, rev, firma) { for (const t of dalFondo(x.tratti)) { firma(t.chi); cambiaTratto(m, p, t, rev); } },
  formato(m, p, x) {
    const r = tratto(m, p, x.da, x.a), fai = { grassetto: 'SetBold', corsivo: 'SetItalic', sottolineato: 'SetUnderline' };
    for (const [k, v] of Object.entries(x.formato)) r[fai[k]](v);
  },
  commenta(m, p, x) { tratto(m, p, x.da, x.a).AddComment(x.nota, AUTORE.nome, AUTORE.id); },
  stile(m, p, x) { p.SetParagraphStyleById(x.stile); },
  inserisci(m, p, x) {
    const A = m.AscBuilder.Word.Api, qui = A.private_CreateApiParagraph(p), mio = p.GetParagraphStyle() ?? modelloTesto(m).Get_Styles().Get_Default_Paragraph();
    // Il formato dato a mano si porta dietro solo se lo stile è lo stesso: un elenco resta elenco, un carattere scelto a mano resta quello.
    const modello = prevalente(p);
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

const perId = (m) => new Map(modelloTesto(m).GetAllParagraphs().map((p) => [p.GetId(), p]));
// I passi che non si possono più fare, perché nel frattempo il paragrafo è sparito o è cambiato.
export function superati(m, passi) {
  const ora = perId(m);
  return passi.filter((x) => !ora.has(x.id) || testoDi(ora.get(x.id)) !== x.prima);
}
// Commenti e stili non dipendono dal resto del paragrafo: se intorno è cambiato qualcosa (per esempio una proposta già nel testo) si riagganciano.
// Il commento, solo se la sua frase c'è ancora una volta sola.
export function riaggancia(m, passi) {
  const ora = perId(m);
  return passi.map((x) => {
    const testo = ora.has(x.id) ? testoDi(ora.get(x.id)) : null;
    if (testo === null || testo === x.prima || !['commenta', 'stile'].includes(x.tipo)) return x;
    if (x.tipo === 'stile') return { ...x, prima: testo };
    const frase = x.prima.slice(x.da, x.a), da = testo.indexOf(frase);
    return da < 0 || testo.indexOf(frase, da + 1) >= 0 ? x : { ...x, prima: testo, da, a: da + frase.length };
  });
}

// Ciò che fa "fai" è un comando solo, cioè un Annulla. "fine" si chiama quando il motore ha chiuso il gruppo: l'app passa di qui attraverso logica/coda.mjs.
export function gruppo(m, fai, fine) {
  const e = m.Asc.editor, storia = m.AscCommon.History;
  e._beforeEvalCommand();
  storia.startGroupPoints();
  try { return fai(modelloTesto(m), e.DocInfo.get_UserInfo()); } finally {
    storia.endGroupPoints();
    if (storia.Is_LastPointEmpty()) { e.evalCommand = false; fine?.(); } else {
      modelloTesto(m).Recalculate();   // per documenti e presentazioni il motore non ridisegna da solo: senza, a schermo resterebbe il testo di prima
      modelloTesto(m).Document_UpdateSelectionState();
      e._afterEvalCommand(fine);
    }
  }
}

// Scrive i passi. Con rev entrano come revisioni firmate "Assistente"; stili e commenti non ne lasciano.
// "chi" distingue una proposta dall'altra: diventa il codice dell'autore, che non si vede, e permette a decidiRevisioni di prenderne una sola.
export function applicaTesto(m, passi, rev, fine, poi) {
  if (superati(m, passi).length) throw new Error('il testo è cambiato dopo la proposta');
  gruppo(m, (d, utente) => {
    const prima = { rev: d.IsTrackRevisions(), id: utente.get_Id(), nome: utente.get_FullName() }, paragrafi = perId(m);
    const firma = (chi) => utente.put_Id(chi ?? AUTORE.id);
    utente.put_FullName(AUTORE.nome);
    try {
      for (const tipo of ORDINE) {
        const suoi = passi.filter((x) => x.tipo === tipo);
        d.SetGlobalTrackRevisions(rev && tipo !== 'stile');
        for (const x of tipo === 'inserisci' ? suoi.reverse() : suoi) { firma(x.chi); PASSI[tipo](m, paragrafi.get(x.id), x, rev, firma); }   // dopo lo stesso paragrafo, dall'ultimo: così restano in ordine
      }
      // Un documento che finisce con un blocco riceve dal motore un paragrafo vuoto in fondo: non è una proposta.
      const ultimo = d.Content.at(-1);
      if (!paragrafi.has(ultimo.GetId()) && ultimo.IsEmpty?.()) ultimo.SetReviewType(COMUNE);
      poi?.();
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
// Accetta o rifiuta quelle dell'assistente, e solo quelle: tutte, oppure quelle delle proposte elencate in "quali". Restituisce quante ne ha decise. Una decisione può chiuderne o spostarne altre nello stesso paragrafo:
// se ne prende una per paragrafo, poi l'elenco si rilegge. Dal fondo: due paragrafi nuovi di seguito, tolti dal primo, ne lascerebbero uno vuoto.
export function decidiRevisioni(m, accetta, fine, quali) {
  return gruppo(m, (d) => {
    const posto = new Map(d.GetAllParagraphs().map((p, i) => [p.GetId(), i]));
    let quante = 0;
    for (let giri = 0, mie; giri < 1000 && (mie = revisioni(m).filter((r) => r.get_UserName() === AUTORE.nome && (!quali || quali.includes(r.get_UserId())))).length; giri++) {
      const ultime = new Map(mie.map((r) => [posto.get(r.get_Paragraph()?.GetId()) ?? -1, r]));
      for (const [, r] of [...ultime].sort((a, b) => b[0] - a[0])) if (r.IsValid()) { d[accetta ? 'AcceptRevisionChange' : 'RejectRevisionChange'](r); quante++; }
    }
    d.RemoveSelection();   // il motore lascia selezionata l'ultima decisa: sembrerebbe una scelta di chi scrive
    return quante;
  }, fine);
}

// ---------- cursore e dettato ----------
// Porta in vista un paragrafo, con il cursore all'inizio. false se non c'è più.
export function vaiA(m, id) {
  const d = modelloTesto(m), p = perId(m).get(id);
  if (!p) return false;
  d.RemoveSelection();
  p.MoveCursorToStartPos(false);
  p.Document_SetThisElementCurrent(true);
  d.Document_UpdateSelectionState();
  d.RecalculateCurPos(true, true);
  return true;
}
// Quanti paragrafi tocca la selezione; 0 se c'è solo il cursore.
export const conSelezione = (m) => { const d = modelloTesto(m); return d.IsSelectionUse() && !d.IsSelectionEmpty() ? d.GetSelectedParagraphs().length || 1 : 0; };
// Il nome che il motore scrive accanto alle revisioni e ai commenti di chi usa l'app.
// Nei PDF lo prende da un altro posto.
export const firmaTesto = (m, nome) => { m.Asc.editor.DocInfo.get_UserInfo().put_FullName(nome); if (m.Asc.editor.getPDFDoc) m.Asc.editor.User.setUserName(nome); };

// Come si scrive al cursore: nelle presentazioni i comandi sono altri (logica/slide-motore.mjs).
const manoTesto = (m) => { const api = m.AscBuilder.Word.Api.GetDocument(); return { scrivi: (t) => api.EnterText(t), spezza: () => api.InsertParagraphBreak(), togli: () => conSelezione(m) && api.EnterText('') }; };

// Dov'è il cursore nel testo del paragrafo, contato come in testoDi.
export function cursore(p) {
  const qui = p.Get_ClassesByPos(p.Get_ParaContentPos(false, false, false)).at(-1), c = caratteri(p);
  let n = 0, trovato = false;
  p.CheckRunContent((run) => {
    if (trovato) return;
    const suoi = c.filter((x) => x.run === run);
    trovato = run === qui;
    n += trovato ? suoi.filter((x) => x.i < run.State.ContentPos).length : suoi.length;
  });
  return n;
}
export function mettiCursore(p, n) {
  const c = caratteri(p), x = c[n - 1] ?? c[0];
  if (!x) return;
  x.run.State.ContentPos = n ? x.i + 1 : x.i;
  x.run.Make_ThisElementCurrent(false);
}

// Scrive al cursore una frase dettata, un Annulla solo. "azioni" riceve il testo che precede il cursore e dice che cosa fare (logica/dettato.mjs).
// Restituisce i pezzi scritti, uno per paragrafo, { id, da, testo }: servono a correggerli o a toglierli dopo.
export function scriviDettato(m, azioni, fine, mano = manoTesto(m)) {
  return gruppo(m, (d) => {
    const pezzi = [], qui = () => d.GetCurrentParagraph();
    mano.togli();
    const elenco = azioni(testoDi(qui()).slice(0, cursore(qui())));
    elenco.forEach((x, i) => {
      if (x.tipo === 'paragrafo') { mano.spezza(); return; }
      const p = qui(), da = cursore(p), dopo = testoDi(p)[da] ?? '', testo = x.testo + (i === elenco.length - 1 && /[\p{L}\d]/u.test(dopo) ? ' ' : '');
      mano.scrivi(testo);
      pezzi.push({ id: p.GetId(), da, testo });
    });
    return pezzi;
  }, fine);
}

// Cambia i pezzi dettati: nuovi[i] prende il posto di pezzi[i], con i tratti che calcola "confronto". Il cursore resta dov'era rispetto al testo.
// "chi", se c'è, le fa entrare come revisioni con quel codice (vedi applicaTesto).
// "come" dice dove cercare i paragrafi e chi scrive i passi: le presentazioni danno i loro.
// Se un pezzo è stato toccato a mano non si cambia nulla e si restituisce null; altrimenti i pezzi come sono adesso.
export function correggiDettati(m, pezzi, nuovi, confronto, chi, fine, { ora = perId(m), scelta = conSelezione(m), applica = applicaTesto } = {}) {
  const passi = [], adesso = [];
  for (const [i, x] of pezzi.entries()) {
    const p = ora.get(x.id), testo = p ? testoDi(p) : '';
    let da = testo.startsWith(x.testo, x.da) ? x.da : testo.indexOf(x.testo);
    if (!p || !x.testo || da < 0 || (da !== x.da && testo.indexOf(x.testo, da + 1) >= 0)) { fine?.(); return null; }
    const tratti = confronto(x.testo, nuovi[i]).map((t) => ({ da: da + t.da, a: da + t.a, nuovo: t.nuovo, ...(chi && { chi }) }));
    if (tratti.length) passi.push({ tipo: 'testo', id: x.id, prima: testo, tratti });
    adesso.push({ id: x.id, da, testo: nuovi[i] });
  }
  if (!passi.length) { fine?.(); return adesso; }
  const p = modelloTesto(m).GetCurrentParagraph(), mio = !scelta && p && passi.find((x) => x.id === p.GetId()), n = mio && cursore(p);
  applica(m, passi, !!chi, fine, () => { if (mio) mettiCursore(p, mio.tratti.reduce((k, t) => (t.a <= n ? k + t.nuovo.length - (t.a - t.da) : k), n)); });
  return adesso;
}
// Ciò che precede un pezzo dettato, per dare contesto alla correzione: il suo paragrafo fino a lì, e i due prima.
export function primaDi(m, { id, da }, P = modelloTesto(m).GetAllParagraphs()) {
  const i = P.findIndex((p) => p.GetId() === id);
  return i < 0 ? '' : [...P.slice(Math.max(0, i - 2), i).map(testoDi), testoDi(P[i]).slice(0, da)].join('\n');
}

// ---------- confronto fra due versioni ----------
// Il documento aperto, come serve a confrontaCon per diventare la versione nuova. Resta valido anche dopo averne aperto un altro nella stessa cornice.
export function versione(m) {
  const scrittore = new m.AscCommonWord.BinaryFileWriter(modelloTesto(m));
  return { dati: scrittore.Write(true), immagini: { ...m.AscCommon.g_oDocumentUrls.getUrls() } };
}
// Confronta il documento aperto, la versione vecchia, con la nuova: resta il vecchio con le differenze come revisioni, quindi accettarle tutte dà il nuovo e rifiutarle tutte il vecchio.
// Le revisioni già presenti nelle due versioni contano come accettate: lo fa il motore. Restituisce quante revisioni ha scritto.
// Il motore spezza le parole a ogni segno di punteggiatura, e 1.200,00 diventerebbe un groviglio: mentre confronta, punto e virgola non contano come punteggiatura.
// Il confronto non si annulla: dopo Accetta, due Annulla e un Ripeti il motore perderebbe i segni, e i due testi resterebbero mescolati.
export async function confrontaCon(m, { dati, immagini }) {
  const segni = m.AscCommon.g_aPunctuation, prima = [segni[44], segni[46]];
  segni[44] = segni[46] = 0;
  try { await inCoda(m, () => m.AscCommonWord.CompareDocuments(m.Asc.editor, { GetBinary: () => dati, GetImageMap: () => immagini })); }
  finally { [segni[44], segni[46]] = prima; }
  m.AscCommon.History.Clear();
  modelloTesto(m).Document_UpdateUndoRedoState();
  return revisioni(m).length;
}
