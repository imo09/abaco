# desk - handoff identità Sovrastampa e passaggio a desk.nautargo.com

01/01/2027, versione 0.4.1. Fabbrica 0.5. Nessuna funzione nuova: cambiano marchi, colori, icone, avvio e indirizzo.

## Stato

1. **Identità**: scelta Sovrastampa. Dietro la lettera ne spunta una seconda, spostata: è la versione proposta. Chiude il punto 44 di `handoff-stilo.md` e i punti 15, 16 e 17 di `handoff-desk.md`.
2. **Indirizzo e repo**: `desk.nautargo.com` e `imo09/desk`. Chiude il punto 45 di `handoff-stilo.md`.
3. **palco**: nome, marchio e colori pronti, scheda "In arrivo" in Inizio. Non apre ancora nulla.
4. **Prove**: `npm run prova`.

## Dove sta che cosa

| File | Che cosa fa |
|---|---|
| `app/src/10-stile.css` | quattro vesti (desk, abaco, stilo, palco), ognuna chiara e scura, con gli stessi ruoli |
| `app/src/00-pagina.html` | tracciati dei marchi, in fondo; schermata di avvio |
| `app/src/50-interfaccia.js` | icone, `marchio('abaco')`; `icona: 'salva'` dentro `el()` mette l'icona davanti al testo |
| `app/src/55-stato.js` | `vestiPagina()`: dà alla pagina i colori dell'app del file in vista |
| `app/src/22-schede.js` | `ARRIVO`: l'app che ha la scheda ma non apre ancora |
| `app/icone/` | icona di desk. I .png si rifanno fotografando i due .svg a 192 e 512 pixel |

## Colori

| App | Tessera | Lettera | Assistente |
|---|---|---|---|
| desk | #1A1A1F | #FFFFFF | i colori delle tre app |
| abaco | #00694A | #B5F5D8 | #FFD23F |
| stilo | #2C3FD6 | #D3DCFF | #FF9EC4 |
| palco | #B23A10 | #FFD9C4 | #FFC63D |

## Scelte dell'autore

5. **Sovrastampa**, fra cinque alternative viste con le schermate.
6. **Dati al vecchio indirizzo**: si riparte da zero. Per questo anche il nome in archivio passa da "abaco" a "desk", prima che qualcuno usi il nuovo sito. Da qui in poi non cambia più.
7. **Palette Bosco, Ottone e Vinaccia**: tolte. Il colore dice in quale app si è.
8. **Una sola app**, che cambia veste secondo il file. palco dopo questa versione.

## Scelte fatte

9. **La veste segue `data-app`**: sulla pagina o su un solo pezzo. Con due file affiancati ogni motore tiene i colori della propria app.
10. **Inizio**: una scheda per app, con Apri e Nuovo. Apri propone solo i file di quell'app.
11. **Barra**: Salva e Assistente con icona e nome, gli altri con la sola icona e il nome al passaggio del mouse. Chiudi è in barra; su schermo stretto resta nel menu Altro.
12. **Prima e dopo**: il prima sta sul colore dell'app, il dopo su quello dell'assistente. Nelle frasi il tolto resta barrato e il nuovo è evidenziato oltre che sottolineato.
13. **Avvio**: 2,20 secondi. abaco, stilo e palco si uniscono, la p gira di 180 gradi e diventa la d. Con "riduci movimento" la schermata a tempo non compare e quella a tocco mostra la sola d. I marchi non hanno contorno, nemmeno sul fondo scuro (0.4.1).

## Deroghe

14. **R8, una colonna di 672 pixel**: su schermo largo Inizio usa tre schede affiancate e le Impostazioni due colonne. La Guida resta a 672.
15. Chiusa la deroga a R1 (punto 32 di `handoff-stilo.md`): la schermata di avvio ha il marchio vero.

## Non provato

16. Telefono fisico, Safari, Firefox. Restano da provare anche Word, microfono e Claude veri (`handoff-stilo.md`, punti 38-40).

## Punti aperti

17. **https** su `desk.nautargo.com`: da accendere in Settings, Pages, quando il certificato è pronto. Senza, l'app non tiene memoria senza rete e non scrive sui file.
18. **palco**: struttura, operazioni e ridisegno dopo la scrittura (`handoff-desk.md`, punti 7-10 e 18).

## Scelte orizzontali

19. **Un marchio, due lettere**: la seconda è del colore con cui l'app mostra ciò che propone.
20. **Colori per app con gli stessi ruoli**: un'app in più è un blocco in più nello stile, e le prove ne misurano da sole i contrasti.
21. **Cambio di indirizzo**: il browser lega i dati al sito. Va deciso prima, e il momento giusto per cambiare anche il nome in archivio è quello.
