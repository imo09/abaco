# abaco - handoff S1

31/12/2026. Linee guida seguite: fabbrica 0.5.

## Stato

1. **S1 conclusa**: logica separata dalla pagina, tre operazioni, modifica chirurgica a blocchi, prove automatiche. Niente è ancora collegato alla pagina: il sito pubblicato non cambia.
2. **Risultato uguale fra motore e modifica chirurgica** su 6 file: i 5 di `prova/file` e uno costruito dalla prova. Le stesse operazioni, applicate nei due modi, danno le stesse formule e gli stessi valori in tutte le celle.
3. **Verifica indipendente**: i 6 file scritti dalla modifica chirurgica si aprono in LibreOffice senza errori nelle celle; nei .xlsm le macro sono identiche. **Non provati in Excel vero.**
4. **Tempi** sul file ricco, 3.624 celle: circa 3 secondi nel motore, 0,20 nella modifica chirurgica. `npm run prova` dura circa 25 secondi.

## Mappa

| File | Cosa fa |
|---|---|
| `logica/riferimenti.mjs` | indirizzi, intervalli, formule che scorrono (`sposta`) |
| `logica/mappa.mjs` | riassunto del file per l'assistente |
| `logica/risposta.mjs` | istruzioni per l'assistente, testo da inviare, lettura della risposta |
| `logica/operazioni.mjs` | controllo, avvisi, elenco unico delle celle da scrivere |
| `logica/motore.mjs` | legge il file aperto nel motore e ci scrive |
| `motore/chirurgo.mjs` | scrive le celle nel file originale senza passare dal motore |
| `prova/logica.mjs` | prove senza browser |
| `prova/confronto.mjs`, `prova/condivise.mjs` | confronto fra i due modi; file costruito con i casi rari |
| `prova/sito.mjs` | server e Chrome, comuni alle prove |

Percorso: `libro` (motore.mjs), `mappa`, `testoPerClaude`, risposta, `leggiRisposta`, `controlla`, anteprima, `elenco`, poi `applica` nel motore oppure `modifica` sull'originale.

## Scelte

5. **Un solo elenco di celle** per i due modi: `riempi` e `sostituisci_dove` si traducono in celle singole prima di scrivere. Le formule sono già nella forma del file (`_xlfn.` davanti alle funzioni recenti).
6. **Testi alla lettera**: "007", "10%" e "1/2/2026" restano testo. Il comando normale del motore li cambierebbe in numeri e date.
7. **Limiti**: 200 celle singole, 100.000 celle per blocco, mappa di 20.000 caratteri. Oltre, i fogli non pertinenti si riducono alla prima riga.
8. **`null` svuota** la cella e ne conserva il formato.
9. **Rifiutate con il motivo**: celle unite tranne la prima, formule di matrice, celle protette, titoli delle tabelle, funzioni sconosciute, funzioni che riempiono più celle (FILTER, SORT, UNIQUE e simili), formule che citano la propria cella.
10. **Formule condivise**: Excel scrive una volta sola le formule copiate su più celle. Se si cambia la cella che le regge, le altre ricevono la formula per esteso. Prima la modifica era rifiutata.
11. **Fine del comando**: `onEndBuilderScript` del motore non si chiama più, perché in sola lettura annulla ciò che si è appena scritto.

## Deroghe

12. **B27, file unico**: come in S0.

## Da sapere per S2 e S3

13. **.xlsm e Annulla**: in sola lettura il motore ignora il comando Annulla. Come previsto (istruzioni, punto 31), si toglie l'operazione dall'elenco e si rigenera dall'originale.
14. **.xlsm e rifiuti**: chiamare `modifica()` prima dell'anteprima, così un eventuale rifiuto si vede subito.
15. **Risultati salvati**: la modifica chirurgica toglie i risultati vecchi delle formule e chiede a Excel di ricalcolare. Chi mostra il file senza calcolare vede quelle celle vuote. Scriverci i risultati del motore (istruzioni, punto 30) non è fatto.
16. **Formati**: le operazioni non li cambiano. Una data scritta in una cella nuova appare come numero.
17. **`fflate`** va portata nel sito quando la pagina userà la modifica chirurgica: oggi `dist/` non contiene né `logica/` né la libreria.
18. **Lingua**: le prove usano il motore in inglese. Da ripetere quando sarà in italiano.

## Punti aperti

19. **File superati**: `prova/prova.mjs`, `prova/verifica.py` e `prova/pagina/c2.mjs` hanno percorsi non validi e sono sostituiti dalle nuove prove. Lasciati al loro posto: (a) eliminarli, (b) tenerli.
20. **Prova in Excel vero** di un file scritto dalla modifica chirurgica: prevista in S2.

## Scelte orizzontali

21. **Due strade, un elenco**: se la stessa modifica può seguire due percorsi, si prepara un solo elenco e una prova confronta i risultati.
22. **File di prova costruiti nel codice** per i casi che quelli veri non hanno.
