# desk - handoff identità della suite e prova del motore

01/01/2027. Linee guida seguite: fabbrica 0.5. Sessione di sola proposta: nessuna modifica al codice. Le scelte sono arrivate dopo: `handoff-identita.md`.

## Stato

1. **Suite**: l'autore vuole raccogliere gli strumenti sotto il nome desk: abaco per i fogli di calcolo, stilo per i documenti di testo, più un terzo strumento per le presentazioni. Nome di lavoro del terzo: palco [proposto].
2. **Identità**: proposte cinque direzioni, ognuna con marchio di desk e delle tre app, quattro colori per app, carattere e barra d'esempio. Le tavole stanno fuori dalla repo. Scelta non ancora fatta.
3. **Motore**: provato su testi e presentazioni, esito qui sotto.

## Le cinque direzioni

| N. | Nome | Idea | abaco | stilo | palco |
|---|---|---|---|---|---|
| 1 | Strumenti | l'oggetto antico, con aste e grani del marchio attuale | pallottoliere, verde bosco | stilo sulla riga, blu inchiostro | cavalletto, ottone |
| 2 | Trama | la trama del documento; l'assistente ha lo stesso giallo ovunque | nove celle, petrolio | quattro righe, vinaccia | quadro 16:9, indaco |
| 3 | Lettera | l'iniziale minuscola su colore pieno | a, smeraldo | s, cobalto | p, arancio brace |
| 4 | Segno | il gesto tipico su fondo scuro, cambia solo l'accento | uguale, lime | cursore, azzurro | avvia, ambra |
| 5 | Formato | la sagoma prima del colore | quadrato, terracotta | pagina verticale, ardesia | rettangolo orizzontale, prugna |

4. **Filo comune** [proposto]: in ogni marchio un solo elemento è acceso, ed è il colore con cui l'app mostra le proposte dell'assistente. Nasce dal grano acceso del marchio attuale di abaco.
5. **Contrasti**: per ogni proposta misurati testo su barra, testo su pulsante, nome su bianco (minimo 4,50) e segni su fondo (minimo 3,00). Tutti sopra il minimo.

## Prova del motore su testi e presentazioni

Fatta il 01/01/2027 sul sito pubblicato (`abaco.nautargo.com`, versione fissata), con due file inventati.

6. **Editor presenti**: il sito contiene già `sdkjs/word`, `sdkjs/slide` e le due interfacce (`documenteditor`, `presentationeditor`). La stessa cornice (`cornice.html?embed=1`) apre .docx e .pptx senza modifiche alla base.
7. **Presentazione .pptx** [provato]: aperta in 5,40 secondi; lette le diapositive e i testi; riscritto un titolo e aggiunta una diapositiva con una forma, da codice nostro; un solo Annulla disponibile dopo il gruppo; salvata con `document:save` e `targetExt: 'PPTX'`; il file riletto con un altro programma contiene le modifiche.
8. **Documento .docx** [provato]: stesso percorso, apertura in 4,40 secondi; riscritto un paragrafo e aggiunto uno nuovo; salvato con `targetExt: 'DOCX'` e riletto con le modifiche.
9. **Accesso**: `AscBuilder.Slide.Api` e `AscBuilder.Word.Api`, con `GetPresentation`, `GetSlideByIndex`, `GetAllShapes`, `GetDocContent`, `CreateSlide`, `CreateShape`, `AddSlide`; `GetDocument`, `GetAllParagraphs`, `GetElement`, `CreateParagraph`, `Push`. Scritture racchiuse come per i fogli: `_beforeEvalCommand`, `History.startGroupPoints`, `endGroupPoints`, `_afterEvalCommand`.
10. **Limite visto**: dopo la scrittura da codice lo schermo della presentazione non si è ridisegnato (titolo vecchio, miniatura nuova vuota), anche se modello e file salvato erano giusti. Come forzare il ridisegno è [da verificare].
11. **Non provato**: PowerPoint e Word veri, file ricchi (animazioni, schemi, revisioni, note), telefono, peso.

## Conseguenze sulle istruzioni

12. **Punto 60** (togliere editor di testi e presentazioni per ridurre il peso): da non fare se desk va avanti.
13. **Punti 13 e 15** (testi e presentazioni accantonati, abaco solo fogli): da aggiornare quando la suite è decisa.
14. **Un elenco di operazioni per app**: per i fogli è `{foglio, cella, valore}`; per testi e presentazioni va definito l'equivalente (paragrafo, diapositiva, forma), con lo stesso percorso di controllo, anteprima e consenso.

## Punti aperti

15. **Direzione d'identità**: da scegliere fra le cinque, anche mescolando.
16. **Nome del terzo strumento**: palco, oppure gesso, podio, leggio, lanterna. "deck" è sconsigliato: differisce da desk per una lettera.
17. **Struttura**: (a) tre app separate con lo stesso motore, ognuna sul suo sottodominio, (b) una sola app desk che cambia veste secondo il tipo di file.
18. **Ridisegno dopo la scrittura** nelle presentazioni (punto 10).

## Scelte orizzontali

19. **Elemento acceso**: il colore dell'assistente è uno per app e compare solo dove l'assistente propone o ha scritto.
20. **Stessa cornice per tutti i formati**: il collegamento al motore di abaco vale anche per testi e presentazioni; cambia solo l'oggetto con cui si leggono e scrivono i contenuti.
