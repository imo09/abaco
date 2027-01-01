# Componenti di terzi

## Motore

- **Base**: https://github.com/ranuts/document
- **Versione fissata**: commit `f9ffc10acf56a67a981e6f3ba7c0b528734747bd` del 28/12/2026
- **Contiene**: editor OnlyOffice 9.3.0.133 (`sdkjs`, `web-apps`), Copyright Ascensio System SIA
- **Licenza**: AGPL-3.0. Avvisi completi nel file `NOTICE` della base, pubblicato anche nel sito in `/NOTICE`

Il motore non è copiato in questa repository: lo scarica e costruisce `motore/costruisci.sh`.

### Modifiche al codice

Due righe, `xlsm: 'cell',` e `docm: 'word',`, aggiunte ai formati ammessi in due file:

- `packages/shared/src/document-utils.ts`
- `public/sdkjs/common/wasm/x2t/x2t_helper.js`

### Preparazione per la pubblicazione

Fatta da `motore/prepara.mjs` sul sito già costruito:

- `x2t.wasm.br` è pubblicato decompresso, con lo stesso nome: GitHub Pages non dichiara la compressione
- `cornice.html` è `editor.html` senza il blocco e gli indirizzi delle statistiche di visita
- le pagine di presentazione del progetto originale non sono pubblicate
- `index.html`, `sw.js` e `robots.txt` sono quelli di desk

## Librerie

- **fflate** 0.8.4, https://github.com/101arrowz/fflate, licenza MIT: apre e richiude lo zip dei file Excel; pubblicata nel sito in `/motore/fflate.mjs`
- **Caratteri** Space Grotesk, Space Mono e Poppins: SIL Open Font License 1.1, testo in `app/font/OFL.txt`

## File di prova

`prova/file/prova-3-pivot.xlsx` e `prova/file/macro-*.xlsm` vengono dai file di prova di Apache POI, https://github.com/apache/poi, Apache License 2.0.
