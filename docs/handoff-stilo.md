# desk - handoff di stilo, da S0 a S5

01/01/2027, versione 0.3.0. Guida: `docs/stilo-istruzioni.md` 0.3, fabbrica 0.5.

## Stato

1. **S0 e S1**: un foglio e un documento aperti insieme, ognuno nella sua scheda; mappa, controllo e otto operazioni sui documenti.
2. **Aspetto**: scelto (punti 13-18). Marchio di desk, marchio di stilo e colore di stilo sono segnaposto.
3. **S2 fatta**: Documento nuovo, menu Altro, Esporta in PDF, Sposta in un'altra finestra, un file modificabile in una finestra sola, .docm in sola lettura, nome nelle revisioni.
4. **S3 fatta**: assistente sui documenti, con chiave e con copia e incolla, otto richieste pronte, rimandi ai paragrafi, "Mostra nel testo".
5. **S4 fatta, senza un microfono vero**: testo al cursore, istruzioni, correzione con la chiave, "Com'era detto", F8.
6. **S5 fatta**: nome desk, Guida, Impostazioni. Il nome in archivio resta "abaco", quindi chiave, preferenze e Recenti si ritrovano.
7. **Prove**: `npm run prova`. Nuove: `prova/stilo-app.mjs` e `prova/dettatura.mjs`, con Claude e voce simulati.

## Dove sta che cosa

| File | Che cosa fa |
|---|---|
| `app/versione.json` | `nome` è quello a schermo, `archivio` quello delle chiavi nel browser: il secondo non cambia mai |
| `app/src/22-schede.js` | le parti, lo stato di ogni scheda, Affianca, divisorio, telefono |
| `app/src/62-foglio.js` | barra, menu Altro, PDF, altra finestra, apertura e salvataggio dei due tipi di file |
| `app/src/65-assistente.js` | pannello unico, che segue il file in vista; domanda; anteprima dei fogli |
| `app/src/66-proposte.js` | proposte sui documenti, nel pannello e nel testo |
| `app/src/67-dettatura.js` | microfono, modo, striscia di ascolto, seconda passata |
| `logica/coda.mjs` | la coda del punto 64: ogni scrittura, Annulla e salvataggio passa di qui |
| `logica/testo-motore.mjs` | legge e scrive il documento nel motore; revisioni; dettato al cursore |
| `logica/testo-mappa.mjs`, `testo-operazioni.mjs`, `testo-confronto.mjs`, `testo-risposta.mjs` | documento come testo numerato; controllo; confronto a parole, numeri e nomi cambiati; istruzioni per l'assistente |
| `logica/dettato.mjs` | dal parlato al testo, senza rete |

## Scelte dell'autore

8. **Nome** (77): desk. Omonimi non controllati.
9. **Istruzioni a voce** (78): nessuna parola da dire. Decidono il cursore e la selezione; c'è una scorciatoia. I punti 38, 39 e la storia 75 delle istruzioni non valgono più.
10. **Testo dettato** (79): entra già corretto, con "Com'era detto".
11. **Dopo la 0.1** (80): sì, con riferimenti fra i file che si aggiornano. Tecnica da verificare.
12. **Marchi e colore di stilo** (varianti 11, 12, 13): segnaposto, da studiare.
13. **Schede** (14): sottolineate, sotto la barra.
14. **Affianca** (15): pulsante con nome.
15. **Proposte** (16): elenco, con barrato e sottolineato dentro la frase.
16. **Ascolto** (17): striscia in basso, con i due modi Testo e Istruzione in vista.
17. **Selezione e microfono** (18): con del testo scelto, la voce è un'istruzione.
18. **Scorciatoia** (19): F8.

## Scelte fatte

19. **Testo tolto e messo**: si cancellano solo caratteri. Note, campi, immagini e campi modulo nel mezzo restano al loro posto.
20. **Sostituisci ovunque**: solo parole intere, maiuscole rispettate. Le altre volte si contano e si dicono.
21. **Selezione**: limita al paragrafo intero, non alle sole parole scelte. La x accanto all'etichetta la toglie.
22. **"Mostra nel testo"**: una preferenza, spenta la prima volta. Commenti e stili entrano solo quando si accettano, perché il motore non li segna come revisioni.
23. **Proposta superata**: se il paragrafo è cambiato dopo, non si applica e si dice "Da rivedere".
24. **Salvare con proposte in sospeso**: si chiede se accettarle, rifiutarle o lasciarle come revisioni dell'Assistente. Vale anche per il PDF.
25. **Seconda passata della dettatura**: una frase per volta, con un modello più economico. Se cambiano numeri o nomi propri chiede prima.
26. **Istruzione dettata**: parte da sola dopo due secondi di silenzio, solo con la chiave.
27. **Microfono**: si spegne dopo un minuto di silenzio, uscendo dal file e con la pagina in secondo piano.
28. **Altra finestra**: il file si sposta, non si sdoppia. L'elenco degli Annulla riparte.
29. **"a capo" e "nuovo paragrafo"** aprono entrambi un capoverso. In più: punto e virgola, punto interrogativo, punto esclamativo.

## Deroghe

30. Quelle del punto 7 delle istruzioni: un'app con due problemi, un solo sottodominio.
31. **R3, ingranaggio**: con un file aperto su schermo stretto le Impostazioni stanno nel menu Altro, perché in barra non c'è posto.
32. **R1, avvio**: la schermata mostra un segnaposto al posto del marchio.

## Limiti noti

33. **Paragrafo vuoto in fondo**: se il documento finisce con un campo modulo a blocco, il motore aggiunge una riga vuota alla prima scrittura.
34. **Nomi degli stili**: tradotti in italiano i più comuni; gli altri restano come nel file.
35. **Telefono**: passando all'altro file le proposte in sospeso si chiudono e vanno chieste di nuovo.
36. **"Mostra dov'è"**: avvisa l'altra finestra, ma il browser può non portarla in primo piano.
37. **Misure**, su un documento di 300 sezioni: lettura 0,79 secondi, 300 sostituzioni 0,79, rifiuto di tutte 3,46.

## Non provato

38. **Word vero**: nessun file salvato è stato aperto in Word. Era la condizione per chiudere S2.
39. **Microfono vero** e qualità della trascrizione. Era la condizione per chiudere S4.
40. **Claude vero** sui documenti e sulla correzione del dettato: nelle prove le risposte sono simulate.
41. Telefono fisico, Safari, Firefox. Le prove "telefono" sono una finestra stretta di Chrome.
42. "Solo sul dispositivo": il pacchetto italiano del browser non è mai stato scaricato.
43. File .doc aperto dall'app, e memoria occupata su telefono.

## Punti aperti

44. **Marchio di desk, marchio di stilo, colore di stilo**: da studiare. Si cambiano in `app/icone/`, `marchio()` di `50-interfaccia.js` e schermata di avvio di `00-pagina.html`.
45. **Nome della repo e indirizzo**: restano "abaco". Cambiare indirizzo farebbe perdere chiave, preferenze e Recenti, perché il browser li lega al sito.
46. **Riferimenti fra i file** (80): tecnica da verificare prima di progettarli.

## Scelte orizzontali

47. **Una coda per ogni motore esterno**: chi scrive, annulla o salva aspetta il proprio turno.
48. **Confronto a parole con i numeri interi**: vale per ogni app che mostra un prima e un dopo su un testo.
49. **Avviso sui numeri non nominati**: una proposta che cambia un importo non richiesto lo dice prima.
50. **Nome a schermo e nome in archivio separati**: un'app si può rinominare senza perdere i dati di chi la usa.
51. **Un file, una finestra**: un blocco del browser evita che due finestre si sovrascrivano.
52. **Nelle prove nel browser**, `waitForFunction` non aspetta le funzioni asincrone: dà verde subito.
