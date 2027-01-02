# desk - handoff di palco, le presentazioni

02/01/2027, versione 0.6.0 (con il confronto fra versioni in stilo, punti 32-37). Fabbrica 0.5. Terza app dentro desk: apre, crea, modifica e salva presentazioni, con lo stesso assistente.

## Stato

1. **palco c'è**: Apri (.pptx, .ppt), Nuova, Salva in .pptx, Esporta in PDF, Annulla e Ripeti, Recenti, altra finestra, una scheda accanto a foglio e documento. Chiude il punto 18 di `handoff-identita.md`.
2. **Assistente**: undici operazioni, sei richieste pronte, rimandi ai testi `[12]` e alle diapositive `[D3]`. Con la chiave e con copia e incolla.
3. **Ridisegno dopo la scrittura**: risolto. Chiude i punti 10 e 18 di `handoff-desk.md`.
4. **Presentare**: il triangolo in basso a sinistra è del motore; la cornice ora ammette lo schermo intero.
5. **Prove**: `npm run prova`. Nuove: `prova/slide-logica.mjs`, `prova/slide.mjs`, `prova/palco-app.mjs`, con Claude simulato. Il dettato in palco è in `prova/dettatura.mjs`.

## Dove sta che cosa

| File | Che cosa fa |
|---|---|
| `logica/slide-motore.mjs` | legge e scrive la presentazione nel motore, selezione, vai al punto |
| `logica/slide-mappa.mjs` | la presentazione come testo numerato, una diapositiva per blocco |
| `logica/slide-operazioni.mjs` | controllo delle operazioni e loro traduzione in passi |
| `logica/slide-risposta.mjs` | istruzioni per l'assistente e richieste pronte |
| `logica/testo-motore.mjs`, `testo-operazioni.mjs`, `testo-mappa.mjs` | la parte comune ora è esportata: lettura dei caratteri, gruppo con un solo Annulla, controllo |
| `app/src/22-schede.js` | `PARTI.slide`: formati, nomi e articoli di palco |
| `app/nuovo.pptx` | il file di Nuova: 16:9, sei layout in italiano. Lo crea `prova/genera-presentazione.py` |

## Operazioni

6. **Sui testi**: sostituisci, riscrivi, inserisci (con il livello dell'elenco), elimina, sostituisci ovunque (note comprese), formato (grassetto, corsivo, sottolineato).
7. **Sulle diapositive**: nuova (layout, titolo, riquadri, note), duplica, sposta, elimina, note per chi parla.

## Scelte fatte

8. **Solo nel pannello**: il motore non ha revisioni nelle presentazioni, quindi "Mostra nel testo" lì non c'è.
9. **Si scrive nei tratti**: i comandi del motore sugli intervalli di testo nelle presentazioni danno errore. Il testo nuovo prende l'aspetto di quello che sostituisce.
10. **Ordine dei passi**: prima i testi, poi le diapositive intere, per ultime quelle da togliere. Tutti usano i numeri di partenza e nessuno vede l'effetto degli altri: una copia è com'era prima. Un solo Annulla; se un passo fallisce si annulla tutto.
11. **Dopo Applica** si vede la prima diapositiva nuova; se non ce ne sono, quella di prima.
12. **Presentazione lunga**: oltre 60.000 caratteri partono l'elenco dei titoli e le diapositive nominate, scelte o in vista.
13. **Selezione**: testo scelto, oppure più diapositive scelte nell'elenco a sinistra. Una sola diapositiva scelta non conta come selezione, perché ce n'è sempre una.
14. **Elenco delle diapositive**: in vista da subito, tranne su telefono. Negli altri due editor il pannello di sinistra parte nascosto.
15. **Dettatura**: con il cursore in un testo di una diapositiva o nelle note, ciò che si dice entra lì, con un Annulla per frase; con del testo scelto, o senza cursore, è un'istruzione. La correzione non è mai una revisione, perché nelle presentazioni non ci sono.
16. **Affianca con tre file**: si vedono i due toccati per ultimi.

## Deroghe

17. Nessuna nuova.

## Limiti

18. **Non si aprono** .pptm, .pps e .odp. I primi due vorrebbero una modifica al motore; il terzo è stato provato e il motore non lo apre.
19. **L'assistente non cambia** immagini, grafici, schemi SmartArt, colori, animazioni, né il layout di una diapositiva che c'è già. A mano, nel motore, si può. Se due schemi hanno layout con lo stesso nome, usa quello del primo.
20. **PDF**: le diapositive nascoste non ci sono.
21. **Una presentazione alla volta**, come fogli e documenti.

## Non provato

22. PowerPoint vero (i file salvati sono stati riletti dal motore e, in parte, con una libreria), Claude vero sulle presentazioni, microfono vero, telefono fisico, Safari, Firefox, secondo schermo durante la presentazione.

## Punti aperti

23. **Testo dettato al cursore**: chiuso nella 0.5.1, sì come in stilo (punto 15).
24. **Modelli**: Nuova parte da una presentazione bianca. Un modello con i propri colori e marchio vorrebbe un file da conservare sul dispositivo, perché la repo è pubblica.
25. **Due sostituzioni attaccate in stilo**: chiuso nella 0.5.1. L'ordine dei tratti è uno solo per documenti e presentazioni, `dalFondo` in `logica/testo-motore.mjs`.

## Provato per decidere, non fatto

26. **Due file dello stesso tipo**: con `MASSIMO.testo` a 2 due documenti si aprono e si affiancano. Da provare fogli e presentazioni, la memoria e il salvataggio di entrambi.
27. **Grafico da abaco a palco**: chiuso nella 0.7.0, punti 29-33 di `handoff-modulo.md`. Prima: con Ctrl+C e Ctrl+V fra le due schede arriva come grafico, non come immagine. È una copia: se poi cambia il foglio, il grafico in palco resta com'era. **Attenzione**: nel .pptx entra l'intera cartella Excel, compresi gli altri fogli e le celle fuori dal grafico; chi riceve la presentazione può aprirla.
28. **PDF nel motore**, provato:
    - campi di un modulo (testo, casella, elenco): si leggono con nome, tipo e scelte, si scrivono da codice, e nel PDF salvato ci sono (riletti con pypdf);
    - modifica del testo: a schermo è giusta, ma nel PDF salvato il testo sparisce o diventa illeggibile quando il file ha dentro i propri caratteri, cioè quasi sempre (riletto con pdfium e poppler). Funziona solo con i caratteri standard. Da non offrire;
    - conversione in .docx: niente tabelle (72 caselle di testo sparse), una riga per paragrafo, elenchi persi e lettere perse nelle legature ("Detagli"). Da sola non basta.

## Scelte orizzontali

29. **Un'app in più** costa quattro file in `logica/` e una voce in `PARTI`: schede, salvataggio, Recenti, PDF e pannello sono comuni.
30. **Controllo comune**: `controllaCon` riceve l'elenco dei tipi di operazione, così ogni app dichiara solo i propri.
31. **Comandi del motore**: prima di contarci vanno provati editor per editor. Lo stesso comando funziona nei documenti e si rompe nelle presentazioni.

## Confronto fra versioni, in stilo

32. **Che cosa fa**: menu Altro, Confronta con un'altra versione. Esce un documento nuovo con le differenze come revisioni, dalla vecchia alla nuova; i due file non si toccano. Anche su telefono, anche partendo da un .docm aperto.
33. **Dove sta**: `app/src/64-confronto.js`; `versione` e `confrontaCon` in `logica/testo-motore.mjs`; prova in `prova/versioni.mjs`. Il confronto è quello del motore: non è stato modificato.
34. **Una cornice sola**: la versione nuova si apre e si tiene in memoria, poi al suo posto si apre la vecchia. Nessuna scheda in più.
35. **Numeri interi**: il motore spezza a ogni punto e virgola; durante il confronto quei due segni non contano come punteggiatura, così 1.200,00 diventa 1.320,00 tutto intero.
36. **Non si annulla**: con Accetta tutte, due Annulla e un Ripeti il motore perde i segni delle revisioni e mescola i due testi. Perciò il confronto esce dall'elenco degli Annulla; le decisioni prese dopo si annullano.
37. **Limiti**: una formula può risultare cambiata anche se è uguale; un testo spostato è tolto e aggiunto; circa 2.400 paragrafi chiedono 6,50 secondi, con l'app ferma. Le revisioni già nei due file contano come accettate. Non provato con Word vero.
