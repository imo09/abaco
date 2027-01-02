// CONFRONTO fra due versioni di un documento: le differenze diventano revisioni, in un documento nuovo.

// Una scheda sola: la versione nuova si apre e si mette in memoria, poi al suo posto si apre la vecchia e il motore ci segna le differenze.
async function confrontaVersioni(s) {
  const formati = PARTI.testo.formati.filter(f => f !== '.docm');
  const scelta = el('input', { type: 'file', id: 'scelta-versione', hidden: true, accept: formati.join(',') });
  document.body.append(scelta);
  const file = await new Promise(ok => { scelta.onchange = () => ok(scelta.files[0]); scelta.oncancel = () => ok(null); scelta.click(); });
  scelta.remove();
  if (!file || !s.F || s.occupato) return;
  let altra;
  try { altra = { nome: file.name, bytes: await leggiByte(file) }; } catch (e) { illeggibile(e); return; }
  const motivo = formati.includes(estensione(file.name)) ? motivoRifiuto(file.name, altra.bytes) : 'Un documento si confronta con un file ' + formati.join(', ') + '.';
  if (motivo) { await domanda('Non riesco a confrontare ' + file.name, motivo, []); return; }
  const recente = await domanda('Qual è la versione più recente?', 'Aperto: ' + s.F.nome + '. Scelto: ' + file.name + '.', [['altra', 'Quello scelto'], ['questa', 'Quello aperto']]);
  if (!recente || !await decidiPrimaDiSalvare(s, 'Nel confronto contano come accettate.')) return;
  const nome = s.F.nome.replace(/\.[^.]+$/, '') + ' - confronto.docx';
  let c = null;
  try {
    if (s.F.modificato) s.F.daParte = true;   // per il motore è un salvataggio: per noi il file resta da salvare
    const questa = { nome, bytes: await leggiByte((await salvaMotore(s)).file) }, [nuova, vecchia] = recente === 'questa' ? [questa, altra] : [altra, questa];
    if (!await apriByte({ ...nuova, nuovo: true })) return;
    c = attiva;
    c.occupato = 'Apro...';
    mostraStato();
    const L = await logica(), dati = L.versione(c.M);
    await caricaNelMotore(c, vecchia.nome, vecchia.bytes);
    c.F.confronto = await L.confrontaCon(c.M, dati) > 0;
    const bytes = await leggiByte((await salvaMotore(c)).file);
    Object.assign(c.F, { nome, base: bytes, ultimo: bytes, daParte: true, modificato: true });
  } catch (e) {
    if (c) { c.occupato = ''; chiudiScheda(c); }
    await domanda('Confronto non riuscito', 'I due file non sono stati toccati. Motivo: ' + e.message + '.', []);
    return;
  }
  c.occupato = '';
  if (c === attiva) { avvisoFisso(c); disegna(); }
  mostraStato();
}
