# desk - handoff di modulo, i PDF

02/01/2027, versione 0.7.0. Fabbrica 0.5. Quarta app dentro desk: apre, compila, firma e traduce i PDF. Nella stessa versione cambia l'incolla da abaco a palco e stilo (punti 29-33).

## Stato

1. **modulo c'è**: Apri (qualsiasi .pdf, anche scansioni e file con password), Salva sullo stesso file, Annulla e Ripeti, Recenti, altra finestra, una scheda accanto alle altre. Non c'è Nuovo.
2. **Campi**: a mano o con l'assistente, che li propone uno per uno. Un solo Annulla per tutti.
3. **Firme e immagini**: pulsante Firma in barra; nel menu Altro anche Inserisci un'immagine. Più firme salvate, disegnate o da PNG, da scaricare o eliminare.
4. **Traduzione** in Word, Excel o PowerPoint, con anteprima, avvisi e consenso. Il file nuovo si apre nella sua app, da salvare; il PDF non cambia.
5. **Prove**: `npm run prova`, 21 serie. Nuove: `prova/pdf-logica.mjs`, `prova/modulo-app.mjs`, `prova/modulo-traduci.mjs`, `prova/incolla.mjs`. Claude è simulato. I PDF salvati si rileggono con pypdf, che la pubblicazione ora installa.

## Dove sta che cosa

| File | Che cosa fa |
|---|---|
| `logica/pdf-motore.mjs` | campi, testo delle pagine, password, immagini, scrittura nel motore |
| `logica/pdf-operazioni.mjs` | controllo dei valori e delle traduzioni, avvisi su numeri e nomi |
| `logica/pdf-risposta.mjs` | istruzioni per l'assistente e richieste pronte |
| `motore/crea.mjs` | scrive un .docx e un .xlsx nuovi a partire dai file vuoti di Nuovo |
| `app/src/63-firme.js`, `69-traduci.js` | firme e immagini; anteprima e creazione del file tradotto |
| `logica/claude.mjs` | allega il PDF e riceve la risposta a pezzi, perché una traduzione è lunga |
| `logica/slide-incolla.mjs` | da abaco a palco e stilo, solo valori |
| `prova/genera-pdf.py`, `prova/genera-copia.py` | i file di prova, con dati inventati |

## Scelte fatte

6. **Il testo del PDF non si modifica**: il motore lo salva rovinato (punto 28 di `handoff-palco.md`). Il suo pulsante Modifica PDF è nascosto.
7. **Campi e firme insieme**: nel motore o si compila o si sposta un'immagine. Sul documento aperto una sua funzione viene sostituita, così valgono entrambi. I file del motore non cambiano.
8. **La firma è un'immagine**, non un'annotazione di tipo timbro: con quella il motore si blocca salvando.
9. **All'assistente va il PDF intero**, com'era all'ultimo salvataggio, più i campi con i valori di adesso. Con password, o oltre 22 MB, solo il testo, e lo si dice.
10. **Traduzione**: Claude riconosce i contenuti, l'app costruisce il file con i propri stili. Numeri e nomi si confrontano con il testo che l'app legge da sé nel PDF.
11. **Firme solo sul dispositivo**, nell'archivio del browser. Da una foto su carta chiara il fondo diventa trasparente.
12. **Voce**: in modulo è sempre un'istruzione, come nel foglio.
13. **Veste**: prugna e turchese. Il marchio con la "m" è provvisorio; l'icona di desk resta con tre app.

## Difetti del motore aggirati

14. **Falso salvataggio**: solo nei PDF il motore segnava da sé un file come salvato, senza scriverlo. Dopo un Annulla un PDF modificato risultava invariato, e si poteva perdere. Spento quel salvataggio; una prova lo sorveglia.
15. **Service worker**: la pagina dei PDF ne registrava uno vuoto al posto di quello di desk, con un falso "Nuova versione pronta" e l'app senza rete guasta. Quel file non si pubblica più (`motore/prepara.mjs`).
16. **Modifica dati nei grafici di palco**: poteva restare in sola lettura, per una scritta mancante. Ora si apre, per ogni grafico.

## Deroghe

17. **Una funzione del motore sostituita in memoria** (punto 7), e altre corrette per l'incolla (punto 29). Sono legate alla versione fissata: le prove falliscono se cambiano.

## Limiti

18. **Firme e immagini** si spostano finché il PDF è aperto. Salvato e riaperto, fanno parte della pagina.
19. **Firma digitale**: non si appone, e salvare un PDF che ne ha una la rende non valida.
20. **Scansioni**: niente campi. Ci si scrive con Commento del testo del motore: un riquadro bianco con il bordo, che copre ciò che ha sotto.
21. **Traduzione**: caratteri, colonne, immagini e firme non si portano. Nelle presentazioni una tabella diventa righe. Di una scansione i numeri non si possono confrontare.
22. **Password**: il PDF salvato resta protetto con la stessa.
23. **Un clic su una casella** può perdersi se cade mentre il motore ridisegna la pagina: visto solo con clic istantanei della prova.

## Non provato

24. Claude vero sui PDF, Acrobat, Word, Excel e PowerPoint veri, telefono fisico (il tocco è stato simulato), penna, Safari, Firefox, PDF molto lunghi.

## Punti aperti

25. **Scrivere su una scansione**: serve un testo semplice, senza riquadro? Il motore ne offre solo uno con riquadro.
26. **Marchio definitivo** di modulo.
27. **plico e teca**: l'unione si valuta quando si modificherà plico.
28. **Due file dello stesso tipo** e **stampa unione**: in attesa, come prima.

## Da abaco a palco e stilo

29. **Che cosa fa**: Ctrl+C in abaco, Ctrl+V nell'altra scheda. Arrivano solo i valori, con fondi, colori, bordi, formati, larghezze in proporzione e colori della formattazione condizionale. Un solo Annulla. Supera il punto 27 di `handoff-palco.md`.
30. **Grafico**: il .pptx contiene solo le celle che il grafico mostra, non più l'intera cartella. Modifica dati funziona, anche dopo aver salvato e riaperto.
31. **Come**: si corregge ciò che il motore legge dagli appunti, prima che lo inserisca. Le copie fatte dentro palco non passano di lì.
32. **Limiti**: barre dei dati e icone non si vedono; le celle senza fondo restano trasparenti; da un'altra finestra del browser mancano i colori della formattazione condizionale; incollando un grafico di abaco in un altro programma, l'intero file può seguirlo.
33. **Non provato**: PowerPoint vero, Modifica dati in stilo, grafici con categorie su più livelli.

## Scelte orizzontali

34. **Un'app in più** resta una voce in `PARTI`, una veste e i file di `logica/`. Assistente e proposte leggono da una tabella, `ASSISTE`, quali funzioni usare.
35. **Prima di contare su "salvato" o "modificato"** del motore, provarlo editor per editor, con attese di qualche secondo.
36. **Ogni editor nuovo del motore** va controllato per service worker, chiamate alla rete e salvataggi automatici.
