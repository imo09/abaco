# desk

App **nautargo**, su https://desk.nautargo.com, per aprire e modificare nel browser fogli Excel, con abaco, documenti Word, con stilo, e presentazioni PowerPoint, con palco; e per compilare, firmare e tradurre PDF, con modulo. Un assistente propone le modifiche e le mostra prima di applicarle, e si può dettare. I file restano sul dispositivo.

```bash
npm ci
npm run motore   # scarica e costruisce il motore, poi l'app, in dist/ (serve una volta sola)
node app/build.mjs   # ricostruisce solo l'app
npm run prova    # logica, regole, app, assistente e dettatura in Chrome; serve Python con pypdf
```

| Cartella | Cosa contiene |
|---|---|
| `app/` | schermate, stile, icone, service worker, versione |
| `logica/` | mappa del file, istruzioni e risposta dell'assistente, controllo delle modifiche, dettato; i file `testo-*` sono per i documenti, gli `slide-*` per le presentazioni, i `pdf-*` per i PDF |
| `motore/` | costruzione del motore, scrittura diretta nei file con macro, lettura dei .csv, creazione dei file tradotti da un PDF |
| `prova/` | prove automatiche e file di prova, con dati inventati |

Requisiti: `docs/abaco-istruzioni.md` e, per i documenti, `docs/stilo-istruzioni.md`. Stato e scelte: l'ultimo handoff in `docs/`. Licenza: AGPL-3.0. Componenti di terzi: `THIRD_PARTY.md`.
