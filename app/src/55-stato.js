// STATO: le preferenze, applicate alla pagina.

let P = leggiPreferenze();

// imposta('tema', 'scuro'): cambia una preferenza, la salva, la applica e ridisegna
function imposta(nome, valore) {
  P[nome] = valore;
  if (!salvaPreferenze()) avviso('Vale solo finché l\'app è aperta: archivio negato', { durata: 6 });
  applicaPreferenze();
  disegna();
}

// Applica le preferenze alla pagina e ne tiene la copia leggera che il codice in testa alla pagina legge prima del primo disegno (S2).
function applicaPreferenze() {
  try {
    localStorage.setItem('{{ARCHIVIO}}-tema', P.tema);
    localStorage.setItem('{{ARCHIVIO}}-avvio', P.avvio);
  } catch (e) { /* senza archivio le preferenze valgono finché l'app è aperta */ }
  applicaTema(P.tema);
  document.documentElement.dataset.aiuti = P.aiuti ? 'si' : 'no';
}
// La pagina prende i colori dell'app del file in vista; altrove quelli di desk. In barra il marchio, e lo stesso colore sulla barra di sistema.
function vestiPagina() {
  const app = percorso()[0] === 'foglio' && attiva ? PARTI[attiva.tipo].app : 'desk', radice = document.documentElement;
  if (radice.dataset.app === app) return;
  radice.dataset.app = app;
  document.getElementById('marca').replaceChildren(marchio(app));
  applicaTema();
}
// Il motore segue il tema, anche quando cambia quello del sistema.
new MutationObserver(vestiMotori).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });

// Due schede aperte (errore E12): le preferenze cambiate nell'altra valgono anche qui.
addEventListener('storage', evento => {
  if (evento.key !== CHIAVE_PREFERENZE) return;
  P = leggiPreferenze();
  applicaPreferenze();
  disegna();
});

// Archiviazione protetta (S53): si chiede al browser di non cancellare i dati quando lo spazio scarseggia. È lui a decidere.
function chiediProtezione() {
  try { navigator.storage.persist().catch(() => {}); } catch (e) { /* il browser non la prevede */ }
}
