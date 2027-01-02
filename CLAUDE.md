# desk

Web app nautargo, su desk.nautargo.com. Ha quattro parti: abaco per i fogli Excel, stilo per i documenti Word, palco per le presentazioni PowerPoint, modulo per i PDF. Un assistente propone le modifiche e le mostra prima di applicarle; si può anche dettare.
Identità Sovrastampa: una veste per app, scelta con data-app (docs/handoff-identita.md).

## Prima di ogni sessione
1. Leggi docs/abaco-istruzioni.md, docs/stilo-istruzioni.md (dove divergono vale questa) e l'ultimo handoff in docs/.
2. Regole comuni: github.com/imo09/fabbrica, linee-guida.md (versione 0.5).

## Come si lavora
- Fai solo ciò che la sessione chiede. Nessuna modifica non sollecitata.
- A parità di risultato, la soluzione con meno codice.
- Discuti e proponi prima; scrivi codice quando l'autore dice di procedere.
- Rispondi in italiano, per punti numerati e brevi. Spiega i termini tecnici con parole semplici.
  I passi a carico dell'autore vanno scritti uno per uno.
- Se un dato manca, dillo. Non inventare.

## Vincoli
- Il motore non si modifica, salvo ammettere .xlsm e .docm con uno script. Versione fissata.
- I .docm si aprono in sola lettura.
- Mai salvare un .xlsm con il motore: perderebbe le macro. Solo motore/chirurgo.mjs, sempre a partire dall'originale.
- Tutto ciò che scrive, annulla o salva nel motore passa dalla coda, logica/coda.mjs: due gruppi attaccati lo bloccano.
- Lo stato è per scheda (app/src/22-schede.js). F, M e occupato sono scorciatoie verso la scheda attiva: dopo un'attesa si usa la scheda s.
- I nomi esportati da logica/ finiscono in un oggetto solo: devono essere tutti diversi. Quelli dei documenti stanno in logica/testo-*.mjs, quelli delle presentazioni in logica/slide-*.mjs, quelli dei PDF in logica/pdf-*.mjs.
- Il nome in archivio è "desk" ({{ARCHIVIO}}, da versione.json) e non cambia più, anche se cambiasse quello a schermo ({{NOME}}): farebbe perdere chiave, preferenze e Recenti.
- Dopo una scrittura in un documento o in una presentazione va ridisegnato a mano: lo fa gruppo() in logica/testo-motore.mjs.
- Nessuna modifica dell'assistente senza controllo, anteprima e consenso.
- La chiave API sta solo sul dispositivo: mai nel codice, nei commit, nei registri.
- Repo pubblica: niente dati personali o aziendali, nemmeno nei file di prova.
- Testi in italiano, virgola decimale, " - " al posto di lineetta lunga e punto mediano.
  "nautargo" sempre minuscolo e in grassetto a schermo.
- Contrasti: 4,50 testi, 3,00 segni, controllati da una prova.

## Fine sessione
- Prove verdi prima di ogni commit su main.
- Aggiorna l'handoff in docs/: stato, scelte, deroghe, punti aperti, "Scelte orizzontali".
