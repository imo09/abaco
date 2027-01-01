# stilo - handoff S0, S1, Aspetto

01/01/2027. Ramo `claude/beautiful-babbage-jc40b5`, non unito a main: l'app pubblicata non è cambiata. Guida: `docs/stilo-istruzioni.md` 0.3, fabbrica 0.5.

## Stato

1. **S0 fatta**: un foglio e un documento aperti insieme, ognuno nella sua cornice. Schede, Affianca con divisorio (da 1.200 pixel), Annulla, Ripeti, salvataggio, Recenti comuni. Si aprono .docx, .doc, .rtf, .txt. Su telefono resta viva una cornice sola: l'altro file si mette da parte con le sue modifiche.
2. **S1 fatta**: mappa, controllo, le otto operazioni del punto 25, confronto a parole intere, primo passaggio del dettato. È solo logica: nell'app non c'è ancora un pannello per i documenti (S3) né il microfono (S4).
3. **Aspetto pronto, da scegliere**: tre varianti in `docs/aspetto/varianti.html`.
4. **Prove**: `npm run prova`, 44 verdi su 44, anche su GitHub. Nessuna prova di abaco tolta; una modificata (punto 24).

## Dove sta che cosa

| File | Che cosa fa |
|---|---|
| `app/src/22-schede.js` | le parti, lo stato di ogni scheda, Affianca, divisorio, telefono |
| `logica/coda.mjs` | la coda del punto 64: ogni scrittura, Annulla e salvataggio passa di qui, anche per i fogli |
| `logica/testo-motore.mjs` | legge e scrive il documento nel motore; revisioni dell'assistente |
| `logica/testo-mappa.mjs` | il documento come testo numerato; che cosa parte se è lungo |
| `logica/testo-operazioni.mjs` | controlla le proposte, avvisa, scarta i conflitti |
| `logica/testo-confronto.mjs` | confronto a parole, numeri cambiati |
| `logica/dettato.mjs` | dal parlato al testo, senza rete |
| `prova/schede.mjs`, `testo-logica.mjs`, `testo.mjs`, `stilo-motore.mjs` | prove di S0, della logica, delle operazioni nel motore, del motore da solo |
| `docs/aspetto/costruisci.mjs` | rifà la pagina delle varianti e misura i contrasti |

## Scelte dell'autore

5. **Nome** (77): desk. Omonimi non controllati. Nel codice cambia in S5; in archivio resta "abaco".
6. **Istruzioni a voce** (78): nessuna parola da dire. Decidono il cursore e la selezione; serve una scorciatoia da tastiera.
7. **Testo dettato** (79): entra già corretto, con "Com'era detto".
8. **Dopo la 0.1** (80): sì, con riferimenti fra i file che si aggiornano. Tecnica da verificare.
9. **Conseguenza di 6**: i punti 38 e 39 e la storia 75 delle istruzioni, con il nome della parte detto a voce, non valgono più.

## Scelte fatte

10. **Testo tolto e messo**: si cancellano solo caratteri. Note, campi, immagini e campi modulo nel mezzo restano al loro posto.
11. **Sostituisci ovunque**: solo parole intere, maiuscole rispettate. Le altre volte si contano e si dicono.
12. **Apostrofi e spazi fissi**: "l'ordine" trova anche l'apostrofo tipografico, e il documento tiene il suo.
13. **Selezione**: limita al paragrafo intero, non alle sole parole scelte.
14. **Stile**: cambia senza revisione, come chiede il punto 25, anche se il motore potrebbe lasciarla.
15. **Decisioni in blocco**: Accetta o Rifiuta tutte sono un solo Annulla.
16. **"a capo" e "nuovo paragrafo"** aprono entrambi un capoverso. In più rispetto al punto 41: punto e virgola, punto interrogativo, punto esclamativo.
17. **Numeri in lettere**: un cambio avvisa come per le cifre. "Sei" è escluso, perché è anche un verbo.
18. **F8** per il microfono nei disegni: il motore non la usa, né nei fogli né nei documenti (provato).

## Misure, in Chrome su questo computer di prova

19. **Documento di 300 sezioni**: lettura 0,75 secondi, 300 sostituzioni 0,62, rifiuto di tutte 3,23.
20. **Coda sui fogli** (punto 11 delle istruzioni): cinque gruppi attaccati non bloccavano il motore nemmeno prima. Ora passano comunque dalla coda.

## Deroghe

21. Quelle del punto 7 delle istruzioni: un'app con due problemi, un solo sottodominio.

## Limiti noti

22. **Paragrafo vuoto in fondo**: se il documento finisce con un campo modulo a blocco, il motore aggiunge una riga vuota alla prima scrittura.
23. **Nomi degli stili**: tradotti in italiano i più comuni; gli altri restano come nel file.
24. **Prova modificata**: `prova/app.mjs` usava `testo.docx` come esempio di file rifiutato. Ora i .docx si aprono, quindi l'esempio è `testo.odt`.

## Non provato

25. Word vero: nessun file salvato è stato aperto in Word.
26. Telefono fisico, Safari, Firefox. Le prove "telefono" sono una finestra stretta di Chrome.
27. Microfono, riconoscimento della voce, risposte vere dell'assistente sui documenti.
28. File .doc aperto dall'app, e memoria occupata su telefono.

## Punti aperti

29. **Aspetto**: sette scelte, numerate nella pagina delle varianti.
30. **Selezione e microfono**: con del testo scelto, la voce è (a) un'istruzione su quel testo, come nei disegni, oppure (b) testo che lo sostituisce, come dice il punto 46.
31. **Scorciatoia del microfono**: (a) F8, (b) Alt+M, (c) altro.

## Scelte orizzontali

32. **Una coda per ogni motore esterno**: chi scrive, annulla o salva aspetta il proprio turno.
33. **Confronto a parole con i numeri interi**: vale per ogni app che mostra un prima e un dopo su un testo.
34. **Avviso sui numeri non nominati**: una proposta che cambia un importo non richiesto lo dice prima.
