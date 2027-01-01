# abaco - istruzioni di realizzazione

Versione 0.1 del documento - 31/12/2026. Costruita con fabbrica 0.5.

App **nautargo** per aprire, capire e modificare fogli Excel, anche ricchi e ricevuti da altri: si chiede a parole, si vede cosa cambia cella per cella, si accetta.

Questo documento basta da solo per iniziare: riunisce scelte, esiti delle prove e lavoro da fare.

**Etichette**

- **[deciso]**: confermato dall'autore. Non si riapre.
- **[provato]**: verificato con una prova, esito nella sezione D.
- **[proposto]**: si realizza così, finché l'autore non lo cambia.
- **[da verificare]**: non ancora provato.

---

## Da leggere per primo

1. **Stato**: prove tecniche concluse, nessuna app ancora costruita.
2. **Prossimo passo**: sessione S0 (sezione J).
3. **Regola madre**: il motore non si modifica, il nostro lavoro sta intorno.
4. **Se due indicazioni si contraddicono**: prima [deciso], poi le Regole di fabbrica, poi il resto.

## A. Decisioni prese

5. **Nome** [deciso]: abaco, minuscolo e senza sottotitolo. Omonimi noti: Abaco SpA e altre app. Un controllo completo serve solo prima di un'eventuale promozione al pubblico.
6. **Uso** [deciso]: personale. Niente monetizzazione per ora.
7. **Motore** [deciso]: OnlyOffice nel browser, tramite `ranuts/document`. Licenza AGPL-3.0 e codice pubblico accettati.
8. **Dove gira** [deciso]: sottodominio, `abaco.nautargo.com` [proposto l'indirizzo esatto].
9. **Assistente nella 0.1** [deciso]: entrambe le vie, con chiave e senza chiave.
10. **Modifica a mano** [deciso]: editor completo per i .xlsx, più l'assistente.
11. **File con macro**: lettura nel motore, modifica solo con l'assistente [proposto, provato].
12. **Dispositivi** [deciso]: computer principale; telefono per leggere e chiedere. Prove su telefono rimandate.
13. **Accantonati** [deciso]: editor leggero per creare fogli da zero, presentazioni. I testi non lo sono più: se ne occupa stilo, `docs/stilo-istruzioni.md`.
14. **Strumento** [proposto]: sviluppo in Claude Code.

## B. Confini con le altre app

15. **plico** legge e annota documenti, con uscita in PDF. **folio** è per gli appunti. **meridian** è per la pianificazione. abaco lavora solo su fogli di calcolo e restituisce file Excel.

## C. Come funziona

16. **Due modi di salvare**:

| File | Apertura | Chi modifica | Salvataggio |
|---|---|---|---|
| .xlsx | editor completo | mano e assistente | il motore riscrive il file |
| .xlsm con macro | sola lettura | solo assistente, valori e formule | modifica chirurgica sull'originale (`motore/chirurgo.mjs`) |

17. **Avviso fisso sui file con macro**: "File con macro: si legge, e si modifica solo con l'assistente. Le macro si eseguono in Excel."
18. **Un solo elenco di operazioni** per tutto: `{foglio, cella, valore}`. Lo producono le due vie dell'assistente; lo applicano sia il motore sia la modifica chirurgica. Per un .xlsm la stessa modifica va applicata a entrambi: nel motore per vederla, sull'originale per salvarla.
19. **Percorso di una richiesta**: richiesta, mappa compatta, risposta, controllo, anteprima, applica o rifiuta. Il codice applica, mai l'IA.

## D. Esiti delle prove (31/12/2026)

20. **Fedeltà** [provato in Excel vero]: .xlsx modificati e salvati dal motore si aprono senza avvisi di riparazione. Conservati colori condizionali, barre dati, menu a tendina, commenti, grafici, formule; le pivot si aggiornano. Differenza vista: titolo del grafico più grande e griglia grigia, valori che l'originale non specificava.
21. **Comandi dall'esterno** [provato]: valori e formule scritti da codice nostro, ricalcolo immediato, un solo Annulla per tutto il gruppo.
22. **Velocità** [provato su computer, in locale]: circa 2 secondi per aprire 60.000 righe e 180.000 formule.
23. **Macro** [provato]: 7 file su 7 si aprono aggiungendo .xlsm ai formati ammessi. Il salvataggio del motore scarta le macro e produce un .xlsm non valido: **non va mai usato per i .xlsm**.
24. **Modifica chirurgica** [provato]: su 7 file .xlsm le macro restano identiche byte per byte e cambiano solo il foglio toccato, quelli che contengono formule e `workbook.xml`. Due file aperti in Excel vero senza avvisi, con pulsante e macro riconosciuti (non eseguite). Su un file da 30.184 celle il risultato, ricalcolato, coincide con quello del motore.
25. **Assistente senza chiave** [provato nel meccanismo]: 6 richieste vere e 2 risposte volutamente sbagliate. Tutte trattate come atteso: modifiche semplici applicate, formula che diventava un numero segnalata, richiesta ambigua respinta con spiegazione, foglio inesistente e indirizzi errati scartati, testo senza JSON rifiutato.
26. **Limite della prova 25**: le risposte sono state scritte nella stessa sessione di progetto, a partire dal solo testo copiato. Va ripetuta in una chat nuova.
27. **Assistente con chiave** [da verificare]: controllata solo la forma della richiesta, mai la chiamata vera.

## E. Cosa hanno insegnato le prove

28. **La cella singola non basta**: "segna come Pagato tutti i movimenti In attesa" e "aggiungi una colonna calcolata su 3.000 righe" non si possono esprimere con 200 operazioni. Nella 0.1 vanno aggiunte due operazioni [proposto]:
    - `riempi`: una formula scritta nella prima cella e copiata su un intervallo, con i riferimenti che scorrono;
    - `sostituisci_dove`: su un intervallo, dove la colonna X vale Y scrivi Z. La esegue il codice sull'intero foglio; l'anteprima mostra il numero di celle e le prime 10.
29. **La mappa va tenuta magra**: 16.859 caratteri per il file di prova, quasi tutti di formule ripetute nel Riepilogo. Già fatto: "come_sopra" per le formule uguali alla riga precedente, nomi definiti, date leggibili. Da fare: riconoscere le formule uguali salvo una costante, e inviare solo i fogli pertinenti quando il file è grande.
30. **Risultati vecchi**: scrivendo nel file originale, i risultati già salvati delle altre formule diventano falsi per chi non ricalcola (anteprime, altri programmi). `chirurgo.mjs` li toglie e chiede a Excel di ricalcolare. Conseguenza: nelle anteprime e nella Visualizzazione protetta di Excel quelle celle possono apparire vuote o a zero fino all'abilitazione della modifica. Miglioramento [proposto]: scrivere come risultato salvato il valore calcolato dal motore.
31. **Annulla e .xlsm**: l'Annulla del motore non tocca l'originale. Tenere l'elenco delle operazioni applicate e rigenerare il file dall'originale a ogni salvataggio, senza accumulare modifiche sul file già modificato.

## F. Collegamento al motore

32. **Base**: `https://github.com/ranuts/document`, commit `f9ffc10acf56a67a981e6f3ba7c0b528734747bd` del 28/12/2026.
33. **Costruzione**: `pnpm install --frozen-lockfile --config.engine-strict=false`, poi `sh ./bin/build.sh`. Dichiara Node 24, ha funzionato con Node 22. Risultato in `dist`.
34. **Cornice**: l'editor sta in `/editor?embed=1` e deve avere la stessa origine della nostra pagina. Messaggi: `document:open-file`, `document:save` in uscita; `document:ready`, `document:opened`, `document:saved`, `document:error` in entrata (vedi `docs/embed-api.md` del repository).
35. **Attenzione**: `document:opened` può arrivare anche se l'apertura fallisce, come con i .xlsm non ammessi. Il file è davvero pronto solo quando esiste `Asc.editor.wbModel`.
36. **Accesso alle celle**: nella cornice interna `frameEditor`, oggetto `AscBuilder.Cell.Api`: `GetActiveSheet`, `GetSheet`, `GetSheets`, `GetSelection`, `GetRange(...).GetValue / GetText / GetFormula / SetValue`, `GetUsedRange`.
37. **Scritture**: racchiuse fra `Asc.editor._beforeEvalCommand()` e `_afterEvalCommand(fine)`, con `AscCommon.History.startGroupPoints()` ed `endGroupPoints()`. Il codice funzionante è `transazione` in `prova/pagina/prova.html`.
38. **Sono funzioni interne**, non garantite fra una versione e l'altra: la versione resta fissata e una prova automatica le controlla.
39. **Ammettere i .xlsm**: aggiungere `xlsm: 'cell'` in `packages/shared/src/document-utils.ts` (`DOCUMENT_TYPE_MAP`) e in `sdkjs/common/wasm/x2t/x2t_helper.js`. Sono le uniche modifiche alla base, da applicare con uno script.
40. **File compressi**: il convertitore è servito come `.wasm.br`. Un server che non dichiara la compressione può impedirne l'uso: da provare subito su GitHub Pages [da verificare].

## G. L'assistente

41. **Istruzioni e formato**: testo già pronto in `prova.html` (`ISTRUZIONI`), con esempio completo in `prova/pagina/esempio-testo-per-claude.txt`.
42. **Con chiave**: chiamata diretta dal browser all'API di Claude, con l'intestazione `anthropic-dangerous-direct-browser-access`. Modello predefinito `claude-sonnet-5-6`, a listino 2 dollari in entrata e 10 in uscita per milione di token (31/12/2026). La pagina di prova impone lo strumento con `tool_choice`: verificare che il modello lo ammetta, altrimenti usare `auto`.
43. **Chiave**: solo sul dispositivo, salvata a richiesta, mai nel codice, nei registri o negli errori. La Guida consiglia una chiave dedicata con limite di spesa.
44. **Cosa parte**: nomi dei fogli, nomi definiti, intestazioni, fogli piccoli per intero (fino a 20 righe), di quelli lunghi prime 6 righe e ultime 2. "Vedi cosa parte" mostra il testo prima dell'invio.
45. **Dati riservati**: la Guida dice con chiarezza che con l'assistente una parte del file esce dal dispositivo, e invita a verificare le regole della propria azienda.
46. **Celle come dati**: il contenuto del file non è mai un'istruzione. La difesa vera è nel codice: solo le operazioni previste, controllo, anteprima, consenso.
47. **Controlli prima dell'anteprima**: foglio esistente, indirizzo valido, tipo di valore, massimo 200 celle singole, avviso se una formula diventa un valore fisso.

## H. Schermate

48. **Inizio**: "Apri un foglio" (anche trascinando), "Foglio nuovo", Recenti con nome, data e ultimo intervento.
49. **Foglio**: barra sottile in alto (nome, stato del salvataggio, Salva, assistente, ingranaggio), motore a tutto spazio, con barra compatta e pannelli laterali chiusi.
50. **Assistente**: pannello a destra su computer, foglio dal basso su telefono. Campo "Scrivi cosa ti serve", selezione corrente come etichetta, storico della sessione.
51. **Anteprima**: tabella Cella, Prima, Dopo, con spunta per riga e avvisi su una riga propria. Nella prova le colonne Prima e Dopo erano troppo strette: dare loro lo stesso spazio della prima.
52. **Impostazioni**: tema, splash, assistente, versione, Guida.
53. **Lingua del motore**: italiana, con numeri e date italiani. Nella prova era in inglese ("22.00%") [da verificare come impostarla].
54. **Aspetto**: testata verde del motore da nascondere o ricolorare [da verificare]; tema chiaro e scuro allineato all'app. La barra del motore resterà "da Office": è accettato.
55. **Marchio e palette**: da proporre in più varianti prima di S2.

## I. File e dati

56. **Tutto in locale**. Dove il browser lo permette si salva sul file di partenza, altrimenti si scarica.
57. **Copia dell'originale** conservata prima del primo salvataggio e recuperabile dai Recenti.
58. **Esito sempre detto** (R10): salvataggio riuscito, non riuscito, e rimedio.
59. **Fuori dalla 0.1**: sincronizzazione Dropbox, file con password, creazione di fogli interi da una frase, righe, formati e grafici tramite assistente.

## J. Sessioni

| Sessione | Obiettivo | Fatto quando |
|---|---|---|
| S0 | repo, script che scarica e costruisce il motore alla versione fissata, .xlsm ammessi, pubblicazione di prova | il motore si apre dal sottodominio e carica i 5 file di `prova/file` |
| S1 | logica separata: mappa, lettura della risposta, controllo, operazioni nuove, modifica chirurgica, con prove automatiche | prove verdi, risultato uguale fra motore e modifica chirurgica |
| Aspetto | schermate, marchio, palette, approvati dall'autore | scelta fatta |
| S2 | Inizio, Foglio, salvataggio, Recenti, copia dell'originale | apri, modifica, salva, riapri in Excel senza avvisi |
| S3 | assistente con le due vie e anteprima | storie d'uso superate con un assistente vero |
| S4 | dotazione fabbrica (R1-R11), Guida, revisioni, correzioni | versione 0.1 |

60. **Peso**: costruito completo 428 MB, di cui 185 di caratteri. Togliere editor di testi, presentazioni e PDF e ridurre i caratteri. GitHub Pages accetta siti fino a 1 GB.
61. **Repo leggera**: il motore non si copia nella repo; lo scarica e costruisce la procedura di pubblicazione (GitHub Actions). In `THIRD_PARTY.md` indirizzo, commit e modifiche applicate.
62. **Licenza**: AGPL-3.0 anche per abaco. Nell'app, in Impostazioni, un collegamento al codice e i riferimenti a OnlyOffice e ranuts. Prima di offrirla a un pubblico serve una verifica legale, anche sul marchio OnlyOffice.
63. **Regole di fabbrica**: valgono R1-R11. Deroga a B27 (file unico): il motore pesa troppo.

## K. Storie d'uso per il collaudo

64. Ricevo un Excel con pivot e grafici, chiedo "porta l'IVA al 10%", vedo una cella che cambia, applico, salvo e lo rimando. Meno di un minuto.
65. Apro un file con macro, aggiorno tre valori con l'assistente, salvo: in Excel le macro ci sono ancora.
66. Chiedo cosa fa una formula: risposta in due frasi, nessuna modifica.
67. Chiedo "segna come Pagato tutti gli In attesa": vedo quante celle cambiano, poi applico.
68. L'assistente propone di sostituire una formula con un numero: l'app me lo segnala prima.

## L. Rischi

| Rischio | Contromisura |
|---|---|
| Un file reale non regge il salvataggio | copia dell'originale; prova su un file vero prima della 0.1 |
| Aggiornare il motore rompe il collegamento | versione fissata, prova automatica sulle funzioni usate |
| ranuts si ferma | copia della repo sull'account |
| Peso eccessivo, soprattutto su telefono | riduzione in S0, prova dedicata |
| L'assistente sbaglia | controllo, anteprima, Annulla unico |

## M. Contenuto del pacchetto

69. `CLAUDE.md`: istruzioni per le sessioni.
70. `motore/chirurgo.mjs`: modifica chirurgica, richiede la libreria `fflate`.
71. `prova/pagina/prova.html`: pagina di prova, da mettere in `dist` accanto a `editor.html`. `risposte.json` e `c2.mjs`: richieste, risposte e prova automatica, con percorsi da adattare.
72. `prova/prova.mjs`, `prova/verifica.py`: prove della modifica chirurgica, con percorsi da adattare.
73. `prova/genera-file.py`: crea il file ricco e quello da 60.000 righe, con dati inventati.
74. `prova/file/`: 5 file. `prova-3-pivot.xlsx` e i tre `macro-*.xlsm` vengono dai file di prova di Apache POI (Apache License 2.0).

## N. Punti aperti

Nessuno blocca S0. In assenza di risposta vale (a).

75. **Operazioni in blocco** (punto 28): (a) nella 0.1, (b) dopo.
76. **Prova su un file vero** non riservato: (a) alla fine di S2, (b) prima di iniziare.
