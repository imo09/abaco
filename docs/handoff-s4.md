# abaco - handoff S2, S3, S4

31/12/2026. Linee guida seguite: fabbrica 0.5. Taglia: Maggiore (prima versione).

## Stato

1. **Versione 0.2.0**. Dalla 0.1.0: tre palette a scelta, marchio rifinito, chiave dell'assistente in vista nelle Impostazioni e raggiungibile dal pannello. Schermate: Inizio, Foglio, Assistente, Impostazioni, Guida.
2. **S2**: si apre, si modifica, si salva sul file di partenza o scaricando, si riprende dai Recenti, si recupera l'originale. Funziona anche senza rete dopo la prima apertura.
3. **S3**: assistente con copia e incolla o con chiave, "Vedi cosa parte", anteprima con spunte, applica, rifiuta, annulla. Le cinque storie d'uso (istruzioni, punti 64-68) sono superate con risposte vere di Claude, per la via copia e incolla.
4. **S4**: R1-R11, Guida, icone, revisione di conformità e d'uso con correzioni.
5. **Prove**: `npm run prova`, sette gruppi, tutti verdi. I file salvati si aprono in LibreOffice e openpyxl.
6. **Non provato**: Excel vero, API di Claude con una chiave vera, telefono fisico, Safari e Firefox.

## Mappa dell'app

| File | Cosa fa |
|---|---|
| `app/build.mjs`, `app/versione.json` | costruisce l'app in `dist/`; unica fonte della versione |
| `app/src/25-motore.js` | cornice del motore, messaggi, colori, apertura |
| `app/src/30-archivio.js` | preferenze, Recenti, copie |
| `app/src/40-aiuto.js` | testi delle "i" e della Guida |
| `app/src/60-inizio.js`, `62-foglio.js` | aprire; stato del foglio, modifiche, salvataggio |
| `app/src/65-assistente.js` | pannello, chiave, due vie, anteprima |
| `app/src/servizio/sw.js` | app e motore in memoria, per l'uso senza rete |
| `logica/claude.mjs` | richiesta all'API |
| `motore/csv.mjs` | da .csv a .xlsx con numeri italiani |
| `prova/regole.mjs`, `app.mjs`, `assistente.mjs`, `schermo.mjs` | regole di fabbrica; percorso del file; assistente; schermate |

## Scelte

7. **Guscio di fabbrica 0.1.0** come base, con il motore in una cornice che non si ridisegna mai: passando alle Impostazioni il foglio resta aperto.
8. **.xlsm**: ogni salvataggio riparte dai byte aperti e riscrive tutte le operazioni fatte. Il menu File del motore è nascosto e "Salva con nome" da tastiera è bloccato.
9. **.csv**: il motore li legge all'americana ("2,50" diventava 250). Si convertono prima, con numeri italiani; date, codici con zeri davanti e formule restano testo. .xls e .csv si salvano come .xlsx.
10. **Copia dell'originale**: ultimi 12 fogli, nel browser. Senza copia abaco non sovrascrive il file di partenza.
11. **File cambiato fuori da abaco**: prima di sovrascrivere lo chiede.
12. **Strumento dell'API**: il modello non ammette `tool_choice` imposto, quindi `auto` (istruzioni, punto 42). Se risponde a testo si legge come nella via senza chiave.
13. **Stesso testo nelle due vie**: quello di "Vedi cosa parte". Ogni richiesta è a sé, senza le precedenti.
14. **Anteprima con i formati delle celle**: "22,00%" e "10,00%", non 0,22 e 0,1. Prima di scrivere il controllo si rifà: se il foglio è cambiato, si decide di nuovo.
15. **Chiave**: "Usa solo ora" la tiene in memoria, "Salva sul dispositivo" nel browser. La casella resta fuori dalle bozze.

## Deroghe

16. **B27, file unico**: il motore pesa troppo.
17. **B22, copia di sicurezza e importazione**: tolte, perché i dati sono i file Excel dell'utente.
18. **Dalla rete**: solo `api.anthropic.com`, e solo con la chiave.

## Revisioni

19. **Conformità** (figura separata): 10 rilievi, 2 gravi. Gravi: una modifica fatta durante la scrittura risultava "Salvato"; una cella ancora in digitazione restava fuori dal file. Corretti tutti, con una prova per i difetti sui dati.
20. **Uso e aspetto** (figura separata): 17 rilievi, corretti 16. Non corretto: l'avviso dei file con macro occupa tre righe su telefono, perché il testo è fissato dalle istruzioni, punto 17.

## Limiti noti

21. **Un .xlsx rovinato all'interno**, ma con l'indice dello zip intero, viene rifiutato solo dopo circa 30 secondi.
22. **Risultati nei .xlsm**: Excel li ricalcola all'apertura; un'anteprima che non calcola li mostra vuoti (istruzioni, punto 30, non fatto).
23. **Formule in inglese** nella barra del motore e nell'anteprima (AVERAGE, non MEDIA).
24. **Formati**: l'assistente non li cambia. Una colonna nuova nasce con il formato generale.
25. **Peso**: la riduzione del motore resta rimandata.

## Punti aperti

26. **Palette**: chiuso. Bosco (predefinita), Ottone e Vinaccia si scelgono in Impostazioni, Aspetto, Colori. Ognuna ha tema chiaro e scuro; la prova dei contrasti le misura tutte e sei.
27. **Marchio**: chiuso. Pallottoliere con due montanti, aste sottili e sei grani, uno acceso. A schermo segue la palette; l'icona dell'app resta Bosco, perché il sistema ne installa una sola.
28. **Prove a carico dell'autore**: Excel vero, un file vero non riservato (istruzioni, punto 76), chiave API, telefono.
29. **Vecchia pagina di prova**: chiuso, `prova/pagina/prova.html` eliminata il 31/12/2026. Le istruzioni la citano ancora ai punti 37, 41 e 71: il suo contenuto è ora in `logica/` e `app/src/65-assistente.js`.

## Scelte orizzontali

30. **Copia dell'originale** prima del primo salvataggio, per ogni app che scrive su file dell'utente.
31. **Ricontrollo al momento di applicare**: una proposta mostrata in anteprima si verifica di nuovo prima di scrivere.
32. **Stesso testo per API e copia e incolla**: una sola strada da provare, e "Vedi cosa parte" dice la verità in entrambe.
33. **Casella di un segreto senza id**: resta fuori da bozze e ridisegni.
34. **Riquadro della "i"**: nel guscio usa la colonna `#vista`; dove la colonna è nascosta serve la larghezza dello schermo.
