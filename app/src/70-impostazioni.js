// IMPOSTAZIONI E GUIDA. Le Impostazioni si aprono solo dall'ingranaggio in barra (Regola R3); la Guida dalle Impostazioni e dalle "i" (R5).

const TEMI = [['auto', 'Automatico', 'auto'], ['chiaro', 'Chiaro', 'sole'], ['scuro', 'Scuro', 'luna']];
const AVVII = [['tempo', 'A tempo', 'tempo'], ['tocco', 'A tocco', 'tocco'], ['no', 'Spenta', 'spento']];   // le tre scelte della Regola R1
const LIVELLI_VOCE = [['fedele', 'Com\'è detto'], ['corretto', 'Corretto'], ['curato', 'Curato']];
const nomeDi = (elenco, valore) => elenco.find(([v]) => v === valore)[1];

function vistaImpostazioni() {
  return [el('div.colonna', {},
    sezione('aspetto', 'aspetto', 'Aspetto', 'Tema ' + nomeDi(TEMI, P.tema).toLowerCase(),
      campo('Tema', info('tema'), segmenti('tema', 'Tema', TEMI, P.tema, v => imposta('tema', v)), 'sole'),
      campo('Schermata di avvio', info('avvio'), segmenti('avvio', 'Schermata di avvio', AVVII, P.avvio, v => imposta('avvio', v)), 'avvio'),
      campo('Colori', info('colori'), el('div.colori', {}, Object.values(PARTI).map(({ app }) => el('div.colore', { 'data-app': app }, marchio(app), el('div', {}, app, el('div.campioni', {}, el('span'), el('span'), el('span')))))), 'aspetto')),

    sezione('assistente', 'assistente', 'Assistente IA', chiaveClaude() ? 'Con chiave' : 'Senza chiave', ...impostaChiave())),

    el('div.colonna', {},
    sezione('documenti', 'documento', 'Documenti', P.firma || 'Autore',
      campo('Nome nelle revisioni', info('firma'), el('input.casella', { type: 'text', name: 'firma', maxlength: '60', autocomplete: 'off', placeholder: 'Autore', value: P.firma, 'aria-label': 'Nome nelle revisioni',
        onchange: e => { imposta('firma', e.target.value.trim()); schede.forEach(s => s.M && firmaMotore(s)); } }))),

    Voce && sezione('dettatura', 'voce', 'Dettatura', nomeDi(LIVELLI_VOCE, P.dettatura),
      campo('Testo dettato', info('dettatura'), segmenti('dettatura', 'Testo dettato', LIVELLI_VOCE, P.dettatura, v => imposta('dettatura', v))),
      !chiaveClaude() && P.dettatura !== 'fedele' && el('p.tenue', { testo: 'Senza chiave il testo resta com\'è detto.' }),
      el('div.riga', {}, el('span.etichetta', { testo: 'Trascrivi solo sul dispositivo' }), info('voce'), el('span.cresce'),
        voceSulPosto !== 'unavailable' && voceSulPosto && interruttore('voceLocale', 'Trascrivi solo sul dispositivo', P.voceLocale, usaVoceLocale)),
      voceSulPosto === 'unavailable' && el('p.tenue', { testo: 'Questo browser non lo permette per l\'italiano.' })),

    sezione('aiuto', 'guida', 'Aiuto', P.aiuti ? 'Icone accese' : 'Icone spente',
      el('div.riga', {}, el('span.etichetta', { testo: 'Icone di aiuto' }), info('aiuti'), el('span.cresce'),
        interruttore('aiuti', 'Icone di aiuto', P.aiuti, v => imposta('aiuti', v))),
      el('a.btn', { href: '#guida', id: 'apri-guida', testo: 'Apri la Guida', icona: 'guida' })),

    sezione('licenze', 'codice', 'Codice e licenze', 'AGPL-3.0',
      el('p', { testo: '{{NOME}} è codice aperto. Fogli, documenti e presentazioni si aprono con OnlyOffice, nella versione per browser del progetto ranuts/document.' }),
      el('a.rimando', { href: 'https://github.com/imo09/desk', target: '_blank', rel: 'noopener', testo: 'Codice di {{NOME}}' }),
      el('a.rimando', { href: 'https://github.com/ranuts/document', target: '_blank', rel: 'noopener', testo: 'ranuts/document' }),
      el('a.rimando', { href: 'https://github.com/ONLYOFFICE/sdkjs', target: '_blank', rel: 'noopener', testo: 'OnlyOffice' }))),

    // versione e firma in fondo (R2, R7): lo stesso numero della schermata di avvio, perché arriva dalla stessa fonte (R11).
    // Se una versione nuova aspetta, qui resta il pulsante per passarci anche dopo che l'avviso è andato via (R9).
    el('footer.piede', {}, marchio('desk'), el('span.nome-app', { testo: '{{NOME}}' }), el('span.mono', { id: 'versione', testo: 'versione {{VERSIONE}}' }), el('b', { testo: 'nautargo' }),
      aggiorna && el('button.btn', { type: 'button', id: 'aggiorna', icona: 'scarica', testo: 'Aggiorna alla versione nuova', onclick: aggiorna }))
  ];
}

// La casella della chiave non ha un id: così non finisce fra le bozze che disegna() e ricarica() conservano.
function impostaChiave() {
  if (chiaveClaude()) return [
    el('p', { testo: chiaveSalvata() ? 'La chiave è salvata su questo dispositivo.' : 'La chiave vale finché l\'app è aperta.' }),
    el('button.btn', { type: 'button', id: 'togli-chiave', testo: 'Togli la chiave', icona: 'cestino', onclick: () => { usaChiave('', false); disegna(); avviso('Chiave tolta'); } })];
  const casella = el('input.casella', { type: 'password', name: 'chiave', autocomplete: 'off', spellcheck: 'false', placeholder: 'sk-ant-...', 'aria-label': 'Chiave API di Claude' });
  const errore = el('p.errore', { role: 'alert' });
  const usa = salva => {
    const chiave = casella.value.trim();
    casella.setAttribute('aria-invalid', String(!/^sk-ant-[\w-]{10,}$/.test(chiave)));
    if (casella.getAttribute('aria-invalid') === 'true') { errore.textContent = 'Non sembra una chiave di Claude: comincia con sk-ant-.'; casella.focus(); return; }
    usaChiave(chiave, salva);
    disegna();
    avviso(salva ? 'Chiave salvata' : 'Chiave attiva finché l\'app è aperta');
  };
  return [
    campo('Chiave API di Claude', info('chiave'), casella, 'chiave'), errore,
    el('div.azioni', {}, el('button.btn', { type: 'button', testo: 'Usa solo ora', icona: 'recenti', onclick: () => usa(false) }), el('button.btn.principale', { type: 'button', testo: 'Salva sul dispositivo', icona: 'salva', onclick: () => usa(true) })),
    el('a.rimando', { href: 'https://platform.claude.com/settings/keys', target: '_blank', rel: 'noopener', testo: 'Crea una chiave' })];
}

// Dal pannello dell'assistente alla casella della chiave. Il foglio resta aperto: con la freccia indietro si torna lì.
function vaiAllaChiave() {
  sezioniAperte.add('assistente');
  addEventListener('hashchange', () => document.querySelector('input[name=chiave]').focus(), { once: true });
  location.hash = '#impostazioni';
}

// La Guida mostra per esteso le stesse voci delle "i" (40-aiuto.js). Con una chiave si apre su quella voce:
// lì la frase breve non si ripete, perché chi arriva da "Approfondisci" l'ha appena letta nel riquadro.
function vistaGuida(chiave) {
  return Object.entries(AIUTO).map(([nome, voce]) =>
    el('details.sezione.scheda', { id: 'guida-' + nome, open: nome === chiave },
      el('summary', {}, el('span.sezione-titolo.cresce', { testo: voce.titolo }), icona('freccia')),
      el('div.sezione-corpo', {}, nome !== chiave && el('p', { testo: voce.breve }),
        PARAGRAFI.filter(([parte]) => voce[parte]).map(([parte, titolo]) => el('p', {}, el('b', { testo: titolo + '. ' }), voce[parte])))));
}
