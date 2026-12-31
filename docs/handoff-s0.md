# abaco - handoff S0

31/12/2026. Linee guida seguite: fabbrica 0.5.

## Stato

1. **Fatto**: ossatura della repo, script del motore, .xlsm ammessi, pagina di prova, prova automatica, procedura di pubblicazione.
2. **Non ancora fatto**: la pubblicazione sul sottodominio. Parte solo da main e richiede i passi del punto 20. Finché il sito non risponde, S0 non è conclusa.
3. **Prova automatica** (`npm run prova`): in un server che imita GitHub Pages i 5 file di `prova/file` si aprono, in 1-2 secondi ciascuno. Controlla anche le funzioni interne del motore usate da abaco e l'assenza di chiamate verso l'esterno.
   Superata anche su una macchina pulita di GitHub: costruzione e prova in meno di un minuto.
4. **Controprove**: la prova fallisce, come deve, con il convertitore compresso, senza la modifica .xlsm e con le statistiche di Google.

## Mappa

| File | Cosa fa |
|---|---|
| `motore/costruisci.sh` | scarica il motore al commit fissato, ammette i .xlsm, costruisce, prepara `dist/` |
| `motore/prepara.mjs` | adatta `dist/` a GitHub Pages e aggiunge pagina e file di prova |
| `app/index.html` | pagina di prova con i 5 file; sarà sostituita dall'app |
| `prova/motore.mjs` | prova automatica in Chrome |
| `.github/workflows/pubblica.yml` | costruisce e prova a ogni invio; pubblica solo da main |

## Esiti sui punti da verificare

5. **File compressi** (istruzioni, punto 40): su un server che non dichiara la compressione il motore non apre nessun file. Rimedio: convertitore pubblicato decompresso, 42,11 MB invece di 6,90.
6. **Peso alla prima visita**: circa 70 MB prima di aprire un file, di cui 42,11 di convertitore. Dalla seconda visita sono già nel browser.
7. **Peso del sito**: 458 MB, sotto il limite di 1 GB.

## Scelte

8. **Statistiche di Google**: `editor.html` del motore invia le visite all'account Google Analytics dei suoi autori. abaco usa `cornice.html`, copia generata senza quel blocco. L'indirizzo della cornice diventa quindi `/cornice.html?embed=1` al posto di `/editor?embed=1`.
9. **Pagine del progetto originale**: circa 180 pagine di presentazione, con le stesse statistiche, non si pubblicano.
10. **.xlsm in sola lettura** già nella pagina di prova, perché il motore non li deve salvare.
11. **`prova.html` non pubblicata**: contiene il campo della chiave API e il salvataggio, che appartengono a S2 e S3.
12. **Licenza**: `LICENSE` conteneva la GPL-3.0; sostituita con la AGPL-3.0 prevista dalle istruzioni.

## Deroghe

13. **B27, file unico**: il motore pesa troppo (già prevista).
14. **R1-R11**: non applicate alla pagina di prova, sono previste in S4.

## Limiti noti

15. **Menu del motore**: "Salva con nome" resta raggiungibile anche su un .xlsm. Da chiudere in S2, quando si gestisce il salvataggio.
16. **`editor.html`** resta nel sito, perché serve al funzionamento senza rete del motore, e contiene ancora le statistiche. abaco non lo apre mai.
17. **Interfaccia del motore in inglese**: non affrontata.

## Punti aperti

18. **Riduzione del peso** (istruzioni, punto 60 e sezione L). Il servizio che fa funzionare il motore senza rete scarica in anticipo anche gli editor di testi e presentazioni: toglierli gli impedisce di installarsi. (a) Rimandare e tenere tutto; (b) ammettere una terza modifica al motore, sul file `sw.js`.
19. **Dove pubblicare**. (a) GitHub Pages, come da istruzioni; (b) Cloudflare Pages, per cui il motore è predisposto: il convertitore resterebbe compresso, 6,90 MB invece di 42,11.
20. **Passi per la prima pubblicazione**, a carico dell'autore:
    1. GitHub, repo abaco, Settings, Pages: in "Source" scegliere "GitHub Actions".
    2. Nella gestione DNS di nautargo.com aggiungere un record CNAME: nome `abaco`, destinazione `imo09.github.io`. Se è su Cloudflare, "Solo DNS".
    3. Portare il ramo della sessione su main.
    4. In Settings, Pages, "Custom domain" scrivere `abaco.nautargo.com` e salvare; quando è disponibile, attivare "Enforce HTTPS".
    5. Aprire https://abaco.nautargo.com e premere i 5 pulsanti.

    Senza sottodominio il motore non funziona: usa indirizzi che partono dalla radice del sito.

## Scelte orizzontali

21. **Controllare cosa chiama la base**: prima di pubblicare un componente di terzi, provarlo con un nome di dominio vero. Su localhost le statistiche erano spente e non si vedevano.
22. **Prova su un server che imita quello di pubblicazione**, e controprove che la fanno fallire apposta.
