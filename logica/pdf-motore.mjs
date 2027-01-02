// Il PDF aperto nel motore: campi dei moduli, immagini e firme, testo delle pagine. Usa funzioni interne, legate alla versione fissata: prova/pdf.mjs le controlla.

// La finestra del motore con un PDF aperto, oppure null. Con protetto = true, quella di un PDF che aspetta la password.
export function trovaPdf(finestra, protetto = false) {
  try {
    const e = finestra.Asc?.editor, file = e?.getPDFDoc?.()?.Viewer?.file;
    if (file && (protetto ? file.isNeedPassword() : file.isValid() && e.isDocumentLoadComplete)) return finestra;
  } catch { return null; }
  for (let i = 0; i < finestra.frames.length; i++) { const m = trovaPdf(finestra.frames[i], protetto); if (m) return m; }
  return null;
}
// true se la password è quella giusta
export function apriProtetto(m, password) {
  const e = m.Asc.editor;
  e.DocumentRenderer.open(null, password);
  return !e.getPDFDoc().Viewer.file.isNeedPassword();
}

const pdf = (m) => m.Asc.editor.getPDFDoc();

// Il motore ha due modi separati: disegnare i campi, oppure compilarli ma senza poter spostare un'immagine. Qui servono compilare e spostare insieme.
// Perciò, sul solo file aperto, gli si risponde che i campi non si stanno disegnando. Il programma del motore non cambia.
export function preparaPdf(m) {
  const d = pdf(m);
  d.IsEditFieldsMode = m.Asc.editor.IsEditFieldsMode = () => false;
  // Solo nei PDF il motore "salva" da sé ogni pochi secondi, senza scrivere nulla sul disco: dopo un Annulla un file modificato risulterebbe invariato.
  m.Asc.editor.asc_SetFastCollaborative(false);
  for (const w of d.widgets) w.AddToRedraw();
  d.Viewer.paint();
}

// Il testo di una pagina, letto senza toccare la selezione di chi lavora. Di una scansione non c'è.
function testoPagina(file, i) {
  file.pages[i].text ??= file.getText(file.pages[i].originIndex);
  const o = { Text: '' };
  Object.create(file, { Selection: { value: { Page1: i, Line1: 0, Glyph1: 0, Page2: i, Line2: 1e9, Glyph2: -1, quads: [], IsSelection: true } } }).copySelection(i, o);
  return o.Text.trim();
}

// I campi con lo stesso nome sono uno solo: i pulsanti di una scelta, o lo stesso dato ripetuto in più punti.
function campiPdf(m) {
  const T = m.AscPDF.FIELD_TYPES, tipi = { [T.text]: 'testo', [T.checkbox]: 'casella', [T.radiobutton]: 'scelta', [T.combobox]: 'elenco', [T.listbox]: 'elenco' }, campi = new Map();
  for (const w of pdf(m).widgets) {
    const nome = w.GetFullName(), tipo = tipi[w.GetType()];
    if (tipo && !w.IsHidden()) campi.get(nome)?.parti.push(w) ?? campi.set(nome, { nome, tipo, parti: [w] });
  }
  for (const c of campi.values()) if (c.tipo === 'casella' && new Set(c.parti.map((w) => w.GetExportValue())).size > 1) c.tipo = 'scelta';
  return [...campi.values()];
}
const voceElenco = (x) => (Array.isArray(x) ? x[0] : x);   // quando ha anche un codice, ciò che si legge viene prima
function valoreCampo({ tipo, parti }) {
  if (tipo === 'casella') return parti[0].IsChecked();
  if (tipo === 'scelta') return parti.find((w) => w.IsChecked())?.GetExportValue() ?? '';
  const w = parti[0], voce = tipo === 'elenco' ? (w.GetOptions() ?? [])[w.GetCurIdxs()[0]] : undefined;
  return String(voceElenco(voce) ?? w.GetValue(true) ?? '');
}

// Vista del PDF per logica/pdf-operazioni.mjs e logica/pdf-risposta.mjs, che non conoscono il motore.
// pagine: il testo di ognuna     campi: { id, nome, tipo, pagina, x, y (punti dall'angolo in alto a sinistra), aiuto, valore, opzioni, massimo, righe, obbligatorio, fisso }
export function moduloPdf(m, file) {
  const d = pdf(m), f = d.Viewer.file;
  return {
    file,
    pagine: f.pages.map((_, i) => testoPagina(f, i)),
    campi: campiPdf(m).map((c) => {
      const w = c.parti[0], [x, y] = w.GetRect(), testo = c.tipo === 'testo';
      return {
        id: c.nome, nome: c.nome, tipo: c.tipo, pagina: w.GetPage() + 1, x: Math.round(x), y: Math.round(y), aiuto: w.GetTooltip() || '', valore: valoreCampo(c),
        opzioni: c.tipo === 'scelta' ? c.parti.map((p) => p.GetExportValue()) : c.tipo === 'elenco' ? (w.GetOptions() ?? []).map(voceElenco) : null,
        libero: c.tipo === 'elenco' && !!w.IsEditable?.(), massimo: (testo && w.GetCharLimit()) || 0, righe: testo && !!w.IsMultiline(), obbligatorio: !!w.IsRequired(), fisso: !!w.IsReadOnly(),
      };
    }),
  };
}

// Un passo: { id, prima, valore }. Sono superati quelli il cui campo è cambiato dopo la proposta.
export function superatiPdf(m, passi) {
  const ora = new Map(campiPdf(m).map((c) => [c.nome, valoreCampo(c)]));
  return passi.filter((p) => ora.get(p.id) !== p.prima);
}
// Un solo Annulla per tutti i campi. Il valore passa dai controlli che il modulo stesso fa (formati, calcoli), come quando si scrive a mano.
export function applicaPdf(m, passi, fine) {
  const d = pdf(m), campi = new Map(campiPdf(m).map((c) => [c.nome, c]));
  d.BlurActiveObject();
  d.DoAction(() => {
    for (const { id, valore } of passi) {
      const { tipo, parti } = campi.get(id), w = tipo === 'scelta' ? parti.find((p) => (valore ? p.GetExportValue() === valore : p.IsChecked())) : parti[0];
      const voce = tipo === 'elenco' ? (w.GetOptions() ?? []).findIndex((x) => voceElenco(x) === valore) : -1;
      if (tipo === 'scelta' || tipo === 'casella') w.SetChecked(tipo === 'casella' ? valore : !!valore); else if (voce >= 0) w.SetCurIdxs([voce]); else w.SetValue(valore);
      d.private_CommitField(w);
      for (const p of parti) p.SetNeedRecalc(true);
    }
  }, m.AscDFH.historydescription_Pdf_FieldCommit, d);
  fine();
}
export function vaiACampo(m, id) {
  const c = campiPdf(m).find((x) => x.nome === id);
  if (c) pdf(m).Viewer.navigateToPage(c.parti[0].GetPage());
  return !!c;
}

// Un'immagine come oggetto della pagina, al centro di ciò che si vede: resta scelta, con le maniglie per spostarla e ridimensionarla. Larghezza e altezza in millimetri.
// Il "timbro con immagine" del motore ha un difetto che blocca il salvataggio: non si usa.
export async function caricaImmagine(m, dati) {
  const e = m.Asc.editor, url = await new Promise((ok) => m.AscCommon.sendImgUrls(e, [dati], (r) => ok(r?.[0]?.url), true));
  if (!url) throw new Error('il motore non legge l\'immagine');
  return new Promise((ok) => e.ImageLoader.LoadImagesWithCallback([url], () => ok(e.ImageLoader.LoadImage(url, 1)), []));
}
export function mettiImmagine(m, img, larga, alta) {
  const d = pdf(m), k = m.AscCommon.g_dKoef_pix_to_mm;
  d.BlurActiveObject();
  d.DoAction(() => d.AddImages([{ src: img.src, Image: { width: larga / k, height: alta / k } }]), m.AscDFH.historydescription_Presentation_AddFlowImage, d);
}
// La larghezza in millimetri della pagina in vista
export const larghezzaPagina = (m) => pdf(m).GetPageWidthMM();
