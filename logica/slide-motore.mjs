// La presentazione aperta nel motore. Usa funzioni interne, legate alla versione fissata: prova/slide.mjs le controlla.
// Il testo si legge come nei documenti; si scrive nei tratti, perché i comandi del motore sugli intervalli di testo nelle presentazioni non funzionano.
import { caratteri, contiene, correggiDettati, dalFondo, gruppo, modelloTesto, pezziDi, prevalente, primaDi, scriviDettato, testoDi } from './testo-motore.mjs';

// La finestra del motore pronta a leggere e scrivere una presentazione, oppure null.
export function trovaSlide(finestra) {
  try { const e = finestra.Asc?.editor; if (e?.WordControl?.m_oLogicDocument?.Slides && e.isDocumentLoadComplete) return finestra; } catch { return null; }
  for (let i = 0; i < finestra.frames.length; i++) { const m = trovaSlide(finestra.frames[i]); if (m) return m; }
  return null;
}

// ---------- lettura ----------
// Che cos'è un segnaposto, e se ci si scrive un testo: titolo, riquadri di testo, e quelli che l'app lascia stare (data, numero, immagini).
function ruolo(m, x) {
  const F = m.AscFormat, t = x.isPlaceholder?.() ? x.getPlaceholderType() : undefined;
  if (t === undefined) return 'forma';
  if (t === F.phType_title || t === F.phType_ctrTitle) return 'titolo';
  if (t === F.phType_subTitle) return 'sottotitolo';
  if (t === F.phType_ftr || t === F.phType_hdr) return 'piè di pagina';
  return t === null || t === F.phType_obj || t === F.phType_body ? 'testo' : '';
}
const riquadro = (r) => r === 'testo' || r === 'sottotitolo';
const corpoNote = (s) => s.notes?.getBodyShape()?.getDocContent();
const testoDiNote = (s) => (corpoNote(s)?.Content ?? []).map(testoDi).join('\n');

// I testi di una diapositiva, nell'ordine in cui sono nel file: [{ p, dove, vuoto }], e che cos'altro contiene.
function dentroSlide(m, s) {
  const T = m.AscDFH, testi = [], altro = new Set();
  let tabelle = 0;
  const metti = (c, dove, anche) => { const P = c?.Content ?? [], pieno = P.some((p) => testoDi(p).trim() || contiene(p).length); if (pieno || (anche && P.length)) for (const p of P) testi.push({ p, dove, vuoto: !pieno }); };
  const guarda = (x) => {
    const tipo = x.getObjectType(), r = ruolo(m, x);
    if (tipo === T.historyitem_type_GroupShape) x.spTree.forEach(guarda);
    else if (tipo === T.historyitem_type_GraphicFrame) {
      tabelle++;
      x.graphicObject?.Content.forEach((riga, i) => {
        let k = 1;   // una cella unita occupa più colonne
        for (const cella of riga.Content) { if (cella.GetVMerge() !== 2) metti(cella.Content, `tabella ${tabelle}, riga ${i + 1}, colonna ${k}`); k += cella.GetGridSpan(); }   // 2: continua la cella di sopra
      });
    } else if (tipo === T.historyitem_type_Shape) { if (r) metti(x.getDocContent?.(), r, r === 'titolo' || riquadro(r)); }
    else altro.add({ [T.historyitem_type_ChartSpace]: 'grafico', [T.historyitem_type_ImageShape]: 'immagine', [T.historyitem_type_SmartArt]: 'schema', [T.historyitem_type_OleObject]: 'oggetto' }[tipo]);
  };
  s.cSld.spTree.forEach(guarda);
  metti(corpoNote(s), 'note');
  altro.delete(undefined);
  return { testi, altro: [...altro] };
}
const perIdSlide = (m) => new Map(modelloTesto(m).Slides.map((s) => [s.GetId(), s]));
const perIdTesto = (m) => new Map(modelloTesto(m).Slides.flatMap((s) => dentroSlide(m, s).testi.map(({ p }) => [p.GetId(), p])));
// Con lo schema diapositiva aperto i comandi del motore sulle diapositive agiscono sui layout: prima si torna alla vista normale.
function vistaNormale(m) { if (modelloTesto(m).IsMasterMode()) m.Asc.editor.asc_changePresentationViewMode(m.Asc.c_oAscPresentationViewMode.normal); }
const interaSlide = (m, s) => dentroSlide(m, s).testi.map(({ p }) => testoDi(p)).join('\n');

// Ciò che è scelto: più diapositive nell'elenco a sinistra, oppure del testo, o una forma intera. Con il solo cursore, nulla.
export function sceltaSlide(m) {
  const d = modelloTesto(m), quali = d.GetSelectedSlides();
  if (d.IsMasterMode()) return null;
  if (quali.length > 1) return { diapositive: quali.map((i) => i + 1), paragrafi: null, testo: '' };
  const testo = d.GetSelectedText(false) || '', paragrafi = testo.trim() ? d.GetSelectedParagraphs().map((p) => p.GetId()) : [];
  return paragrafi.length ? { diapositive: [d.CurPage + 1], paragrafi, testo } : null;
}

// Vista della presentazione per logica/slide-mappa.mjs e logica/slide-operazioni.mjs, che non conoscono il motore.
// diapositive: { id, titolo, layout, nascosta, contiene, note, senzaNote, intera }; senzaNote: la pagina delle note c'è ma il suo riquadro è stato tolto     paragrafi: { id, testo, dove, livello, vuoto, diapositiva, contiene }, di tutte, uno di seguito all'altro
// layout: { indice, nome, titolo, riquadri, contenuto } con quanti riquadri di testo hanno, e se uno è più di un sottotitolo: per le diapositive nuove
export function presentazione(m, file) {
  vistaNormale(m);
  const d = modelloTesto(m), paragrafi = [], diapositive = [], layout = [];
  d.GetAllLayouts().forEach((l, indice) => {
    const nome = l.cSld.name || `Layout ${indice + 1}`, ruoli = l.cSld.spTree.map((x) => ruolo(m, x));
    if (!layout.some((x) => x.nome === nome)) layout.push({ indice, nome, titolo: ruoli.includes('titolo'), riquadri: ruoli.filter(riquadro).length, contenuto: ruoli.includes('testo') });
  });
  d.Slides.forEach((s, i) => {
    const { testi, altro } = dentroSlide(m, s);
    for (const { p, dove, vuoto } of testi) paragrafi.push({ id: p.GetId(), testo: testoDi(p), dove, livello: (p.Pr.Lvl ?? 0) + 1, vuoto, diapositiva: i + 1, contiene: contiene(p) });
    diapositive.push({ id: s.GetId(), titolo: testi.filter((x) => x.dove === 'titolo').map(({ p }) => testoDi(p)).join(' ').trim(), layout: s.Layout?.cSld.name ?? '', nascosta: !s.isVisible(), contiene: altro, note: testoDiNote(s), senzaNote: !!s.notes && !corpoNote(s), intera: interaSlide(m, s) });
  });
  return { file, layout, vista: d.CurPage + 1, selezione: sceltaSlide(m), diapositive, paragrafi };
}

// ---------- scrittura ----------
// Un testo nuovo al posto di [da, a), nello stesso tratto: prende l'aspetto di ciò che sostituisce. Campi e formule restano.
function cambiaTesto(p, { da, a, nuovo }) {
  const c = caratteri(p), qui = c[da < a ? da : Math.max(0, da - 1)];
  for (const x of pezziDi(c, da, a)) x.run.RemoveFromContent(x.da, x.a - x.da, true);
  if (!nuovo) return;
  if (qui) qui.run.AddText(nuovo, da < a || !da ? qui.i : qui.i + 1);
  else p.AddToContent(0, trattoNuovo(p, nuovo, p.Content.at(-1).Pr), true);   // paragrafo vuoto: l'aspetto è quello del suo solo tratto, che lo chiude
}
function trattoNuovo(p, testo, aspetto) {
  const run = new (p.Content.at(-1).constructor)(p, false);
  run.SetPr(aspetto.Copy(true));
  run.AddText(testo);
  return run;
}
// Il paragrafo con questo testo e nient'altro: spariscono anche campi, formule e collegamenti.
function daCapo(p, testo) {
  const aspetto = (prevalente(p) ?? p.Content.at(-1)).Pr;
  p.RemoveFromContent(0, p.Content.length - 1);
  if (testo) p.AddToContent(0, trattoNuovo(p, testo, aspetto), true);
}
// Paragrafi nuovi dopo p, con il suo aspetto: [{ testo, livello? }]
function aggiungiDopo(p, righe) {
  const posto = p.GetIndex() + 1;
  righe.forEach(({ testo, livello }, i) => {
    const q = p.Copy(p.Parent);
    daCapo(q, testo);
    p.Parent.AddToContent(posto + i, q);
    if (livello) q.Set_PresentationLevel(livello - 1);
  });
}
// Un riquadro, o le note, con queste righe e nient'altro.
function riempi(contenuto, righe) {
  const primo = contenuto.Content[0];
  while (contenuto.Content.length > 1) contenuto.RemoveFromContent(1, 1);
  daCapo(primo, righe[0]?.testo ?? '');
  if (righe[0]?.livello) primo.Set_PresentationLevel(righe[0].livello - 1);
  aggiungiDopo(primo, righe.slice(1));
}
const aRighe = (testo) => testo.split('\n').map((t) => ({ testo: t }));
function scriviNote(m, s, testo) {
  if (!s.notes) {
    const note = m.AscCommonSlide.CreateNotes();
    note.setNotesMaster(modelloTesto(m).notesMasters[0]);
    note.setSlide(s);
    s.setNotes(note);
  }
  riempi(corpoNote(s), aRighe(testo));
}

// Ognuno riceve ciò che il passo tocca: un paragrafo, oppure una diapositiva (undefined vuol dire "prima di tutte"). "nuova" restituisce quella creata.
const PASSI_SLIDE = {
  formato(m, p, x) {
    const fai = { grassetto: 'SetBold', corsivo: 'SetItalic', sottolineato: 'SetUnderline' };
    for (const { run, da, a } of pezziDi(caratteri(p), x.da, x.a)) {
      const sede = run.GetParent(), posto = run.GetPosInParent(sede);
      if (a < run.Content.length) run.Split2(a, sede, posto);
      const mio = da ? run.Split2(da, sede, posto) : run;
      for (const [k, v] of Object.entries(x.formato)) mio[fai[k]](v);
    }
  },
  testo(m, p, x) { for (const t of dalFondo(x.tratti)) cambiaTesto(p, t); },
  inserisci(m, p, x) { aggiungiDopo(p, x.paragrafi); },
  elimina(m, p) { if (p.Parent.Content.length > 1) p.Parent.RemoveFromContent(p.GetIndex(), 1); else daCapo(p, ''); },   // un riquadro ha sempre almeno un paragrafo
  note(m, s, x) { scriviNote(m, s, x.testo); },
  nuova(m, s, x) {
    const d = modelloTesto(m), ora = d.CurPage;
    d.CurPage = s ? d.Slides.indexOf(s) : Math.min(0, d.Slides.length - 1);   // il motore la mette dopo quella in vista; -1 se non ce ne sono
    const posto = Math.min(d.CurPage + 1, d.Slides.length);
    d.addNextSlideAction(x.layout);
    d.CurPage = ora;
    if (!s) d.moveSlides([posto], 0);
    const nuova = d.Slides[s ? posto : 0], forme = nuova.cSld.spTree, titolo = forme.find((f) => ruolo(m, f) === 'titolo'), testi = forme.filter((f) => riquadro(ruolo(m, f)));
    if (x.titolo) riempi(titolo.getDocContent(), [{ testo: x.titolo }]);
    x.riquadri.forEach((righe, i) => { if (righe.length) riempi(testi[i].getDocContent(), righe); });
    if (x.note) scriviNote(m, nuova, x.note);
    return nuova;
  },
  duplica(m, s, x, copia) { const d = modelloTesto(m); d.insertSlide(d.Slides.indexOf(s) + 1, copia); return copia; },
  togli(m, s) { const d = modelloTesto(m); d.removeSlide(d.Slides.indexOf(s)); },
};
// Tutti gli spostamenti insieme: chi va dopo un'altra la segue anche se quella si sposta, e più diapositive dopo la stessa restano nell'ordine chiesto.
function spostaSlide(m, passi) {
  const d = modelloTesto(m), dopo = new Map(), mosse = new Set(passi.map((x) => x.id)), ordine = [], posto = (id) => d.Slides.findIndex((s) => s.GetId() === id);
  for (const x of passi) dopo.set(x.dopo, [...(dopo.get(x.dopo) ?? []), x.id]);
  const metti = (id) => { if (id) ordine.push(id); (dopo.get(id) ?? []).forEach(metti); };
  ['', ...d.Slides.map((s) => s.GetId()).filter((id) => !mosse.has(id))].forEach(metti);
  ordine.forEach((id, i) => {
    if (!mosse.has(id)) return;
    const da = posto(id), prima = i ? posto(ordine[i - 1]) : -1;
    if (da !== prima + 1) d.moveSlides([da], da < prima ? prima : prima + 1);
  });
}
// Nessun passo vede l'effetto degli altri: prima le righe nuove, che copiano l'aspetto di una com'è, poi ciò che conta le posizioni, poi il testo.
// Le diapositive intere dopo, e quelle tolte per ultime, perché altre possono contarci.
const ORDINE_SLIDE = ['inserisci', 'formato', 'testo', 'elimina', 'note', 'nuova', 'duplica', 'sposta', 'togli'];
const SU_DIAPOSITIVA = new Set(ORDINE_SLIDE.slice(4));

// I passi che non si possono più fare, perché nel frattempo ciò che toccano è sparito o è cambiato.
export function superatiSlide(m, passi) {
  const P = perIdTesto(m), S = perIdSlide(m);
  return passi.filter((x) => {
    if (!SU_DIAPOSITIVA.has(x.tipo)) return !P.has(x.id) || testoDi(P.get(x.id)) !== x.prima;
    if ((x.id && !S.has(x.id)) || (x.dopo && !S.has(x.dopo))) return true;
    return x.prima !== undefined && (x.tipo === 'note' ? testoDiNote(S.get(x.id)) : interaSlide(m, S.get(x.id))) !== x.prima;
  });
}

// Scrive i passi: un Annulla solo. Nelle presentazioni il motore non ha revisioni, quindi si scrive sempre il testo definitivo.
// Alla fine resta in vista la diapositiva di prima, o la prima fra quelle nuove. "fine" come in applicaTesto.
// "poi" si chiama dopo i passi, nello stesso gruppo. Se un passo fallisce si annulla tutto: mai una parte sola.
export function applicaSlide(m, passi, fine, poi) {
  vistaNormale(m);
  if (superatiSlide(m, passi).length) throw new Error('il contenuto è cambiato dopo la proposta');
  const d = modelloTesto(m), storia = m.AscCommon.History, punto = storia.Index, prima = d.CurPage, inVista = d.Slides[prima], P = perIdTesto(m), S = perIdSlide(m), nuove = [];
  let errore;
  gruppo(m, () => {
    try {
      const copie = new Map(passi.filter((x) => x.tipo === 'duplica').map((x) => [x, S.get(x.id).createDuplicate()]));   // com'è adesso, prima di ogni altra modifica
      for (const tipo of ORDINE_SLIDE) {
        const suoi = passi.filter((x) => x.tipo === tipo);
        if (tipo === 'sposta') { if (suoi.length) spostaSlide(m, suoi); continue; }
        for (const x of ['inserisci', 'nuova'].includes(tipo) ? suoi.reverse() : suoi) {   // dopo lo stesso punto, dall'ultima: così restano in ordine
          const nata = PASSI_SLIDE[tipo](m, (SU_DIAPOSITIVA.has(tipo) ? S : P).get(x.id), x, copie.get(x));
          if (nata) nuove.push(nata);
        }
      }
      poi?.();
    } catch (e) { errore = e; }
  }, () => {
    if (errore) { if (storia.Index > punto) m.Asc.editor.Undo(); return; }   // a chi aspetta basta l'errore
    const posti = nuove.map((s) => d.Slides.indexOf(s)).filter((i) => i >= 0), resta = d.Slides.indexOf(inVista), ora = posti.length ? Math.min(...posti) : resta < 0 ? Math.min(prima, d.Slides.length - 1) : resta;
    if (ora >= 0 && (ora !== prima || resta !== prima)) m.Asc.editor.WordControl.GoToPage(ora);
    fine?.();
  });
  if (errore) throw errore;
}

// Porta in vista una diapositiva, o quella di un paragrafo con il cursore lì. false se non c'è più.
export function vaiASlide(m, id) {
  vistaNormale(m);
  const d = modelloTesto(m), W = m.Asc.editor.WordControl, mia = perIdSlide(m).get(id);
  if (mia) { W.GoToPage(d.Slides.indexOf(mia)); return true; }
  for (const [i, s] of d.Slides.entries()) {
    const x = dentroSlide(m, s).testi.find(({ p }) => p.GetId() === id);
    if (!x) continue;
    W.GoToPage(i);
    if (x.dove === 'note') return true;
    x.p.MoveCursorToStartPos(false);
    x.p.Document_SetThisElementCurrent(true);
    d.Document_UpdateSelectionState();
    return true;
  }
  return false;
}

// ---------- dettato ----------
// true se c'è un cursore in un testo: di una diapositiva o delle note. Altrove la voce non saprebbe dove scrivere.
export const cursoreSlide = (m) => !modelloTesto(m).IsMasterMode() && !!modelloTesto(m).GetCurrentParagraph();
// Come scriviDettato, correggiDettati e primaDi dei documenti. Qui una correzione non è mai una revisione.
export function scriviDettatoSlide(m, azioni, fine) {
  const d = modelloTesto(m);
  if (!cursoreSlide(m)) throw new Error('tocca prima il testo dove scrivere');
  return scriviDettato(m, azioni, fine, { scrivi: (t) => d.EnterText(t), spezza: () => d.AddNewParagraph(), togli: () => sceltaSlide(m)?.paragrafi && d.Remove(-1) });
}
export const correggiDettatiSlide = (m, pezzi, nuovi, confronto, chi, fine) => correggiDettati(m, pezzi, nuovi, confronto, '', fine, { ora: perIdTesto(m), scelta: !!sceltaSlide(m), applica: (m_, passi, rev, fine_, poi) => applicaSlide(m_, passi, fine_, poi) });
export const primaDiSlide = (m, pezzo) => primaDi(m, pezzo, [...perIdTesto(m).values()]);
