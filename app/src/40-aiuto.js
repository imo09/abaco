// AIUTO: l'unica fonte di testo per le "i" e per la Guida (Regole R4 e R5, scheda S10).
// Il riquadro della "i" mostra titolo e breve; la Guida mostra la stessa voce per esteso. Scritti una volta sola, non possono divergere.
//
// Ogni voce:
//   titolo      poche parole
//   breve       una o due frasi: è ciò che si legge nel riquadro della "i"
//   serve, come, opzioni, esempio, attenzione     i paragrafi della Guida (B11); si mostrano solo quelli compilati
//
// Per aggiungere una "i" in una schermata si scrive, per esempio, info('tema'). La chiave deve esistere qui, e una prova lo controlla.

const PARAGRAFI = [['serve', 'A cosa serve'], ['come', 'Come funziona'], ['opzioni', 'Opzioni'], ['esempio', 'Esempio'], ['attenzione', 'Attenzione']];

const AIUTO = {
  apertura: {
    titolo: 'Aprire un file',
    breve: 'abaco apre i fogli .xlsx, .xlsm, .xls e .csv; stilo i documenti .docx, .docm, .doc, .rtf e .txt; palco le presentazioni .pptx e .ppt; modulo i .pdf. Restano sul dispositivo: aprirli non li invia a nessuno.',
    come: 'In Inizio ogni app ha i suoi comandi: Apri per un file che hai già, Nuovo per uno vuoto; modulo apre soltanto. Puoi anche trascinare un file nella schermata: si apre nell\'app giusta. Possono stare aperti insieme un foglio, un documento, una presentazione e un PDF, ognuno nella sua scheda. Aprendone un altro dello stesso tipo prende il posto del precedente: se questo ha modifiche da salvare, lo si chiede prima.',
    opzioni: 'Affianca, su schermo largo, mostra due file insieme: con più di due aperti, gli ultimi due toccati. La riga fra i due si trascina; barra e Annulla seguono il file toccato per ultimo.',
    attenzione: 'La prima apertura scarica il motore, qualche decina di MB: poi resta sul dispositivo e funziona anche senza rete. I file protetti da password non si aprono, tranne i PDF.'
  },
  finestre: {
    titolo: 'Più finestre',
    breve: 'Dal menu Altro, Sposta in un\'altra finestra porta il file aperto in una finestra nuova, per esempio su un secondo schermo.',
    come: 'Se hai modifiche da salvare lo si chiede prima. Nella finestra nuova l\'elenco degli Annulla riparte da zero.',
    attenzione: 'Lo stesso file si modifica in una finestra sola: aprendolo anche altrove si può guardarlo in sola lettura, o farsi mostrare dov\'è. Due copie dello stesso file in cartelle diverse contano come file diversi. Su telefono la voce non c\'è.'
  },
  lettura: {
    titolo: 'Sola lettura',
    breve: 'Il file si guarda, ma non si modifica e non si salva.',
    come: 'Succede con i documenti .docm, perché salvandoli si perderebbero le macro, e con un file già aperto in un\'altra finestra.',
    attenzione: 'L\'assistente risponde alle domande, ma non può applicare modifiche. Per lavorare su un .docm senza macro, salvalo prima come .docx con Word.'
  },
  pdf: {
    titolo: 'Esporta in PDF',
    breve: 'Dal menu Altro, per documenti e presentazioni. Il PDF va fra gli scaricati e il file resta com\'è.',
    come: 'Di una presentazione esce una pagina per diapositiva. Quelle nascoste restano fuori.',
    attenzione: 'Se nel testo ci sono proposte da decidere, lo si chiede prima. L\'aspetto può differire da quello di Word e PowerPoint, per i caratteri sostituiti.'
  },
  modulo: {
    titolo: 'PDF e moduli',
    breve: 'modulo apre qualsiasi PDF, anche una scansione. Si compilano i campi, si aggiungono firme, immagini, commenti ed evidenziazioni, e si salva sullo stesso file.',
    come: 'I campi si compilano toccandoli, oppure con l\'assistente. Evidenziatore, penne, timbri e commenti stanno nella scheda Commenta. Un PDF con password la chiede all\'apertura, e una volta salvato resta protetto.',
    attenzione: 'Il testo già stampato nel PDF non si modifica: per cambiarlo, traducilo in Word. Una scansione non ha campi: ci si scrive sopra con Commento del testo, che mette un riquadro bianco da trascinare; un doppio tocco per scriverci. Se il PDF ha una firma digitale, salvarlo la rende non valida.'
  },
  firme: {
    titolo: 'Firme e immagini',
    breve: 'Firma, nella barra, mostra le firme salvate: toccane una per metterla nella pagina in vista. Se ne possono tenere più d\'una, disegnate o da un PNG.',
    come: 'La firma entra al centro di ciò che vedi: si trascina, si ridimensiona dagli angoli e si toglie con Canc. Di una firma fotografata su carta bianca il fondo diventa trasparente. Inserisci un\'immagine, nel menu Altro, fa lo stesso con qualsiasi foto o logo.',
    attenzione: 'È l\'immagine di una firma, non una firma digitale. Le firme restano su questo dispositivo: non salvarle su uno condiviso. Firme e immagini si spostano finché il PDF è aperto; dopo averlo salvato e riaperto fanno parte della pagina.'
  },
  traduci: {
    titolo: 'Traduci un PDF',
    breve: 'Dal menu Altro, oppure chiedendolo all\'assistente: Claude legge il PDF e {{NOME}} ne ricostruisce il contenuto in un file Word, Excel o PowerPoint nuovo.',
    come: 'In Word arrivano titoli, paragrafi, elenchi e tabelle; in Excel le tabelle, una per foglio; in PowerPoint una sintesi. Vedi tutto prima di crearlo. Il file nuovo si apre nella sua app, da salvare; il PDF resta com\'è.',
    attenzione: 'L\'aspetto non è quello del PDF: caratteri, colonne, immagini e firme non si portano. {{NOME}} confronta numeri e nomi con il testo del PDF e segnala le differenze. Con una scansione il confronto non si può fare: ricontrolla a mano. Un PDF molto lungo va tradotto poche pagine per volta, scrivendo quali.'
  },
  confronto: {
    titolo: 'Confronta due versioni',
    breve: 'Dal menu Altro, nei documenti: scegli l\'altra versione e di\' qual è la più recente. Esce un documento nuovo con le differenze come revisioni; i due file di partenza non cambiano.',
    come: 'Barrato è ciò che c\'era nella vecchia, sottolineato ciò che c\'è nella nuova. Le revisioni si accettano o si rifiutano una per una, o tutte insieme, dalla scheda Collaborazione: accettandole tutte si ottiene la versione nuova, rifiutandole tutte la vecchia.',
    opzioni: 'L\'altra versione può essere .docx, .doc, .rtf o .txt. Un .docm va aperto per primo.',
    attenzione: 'Le revisioni già presenti nei due file contano come accettate. Una formula può risultare cambiata anche se è uguale. Con documenti di oltre cento pagine il confronto può tenere ferma l\'app per diversi secondi.'
  },
  formati: {
    titolo: 'File .xls e .csv',
    breve: 'Si aprono e si modificano, ma si salvano come .xlsx. Il file di partenza non viene toccato.',
    come: 'Nei .csv i numeri si leggono all\'italiana: 2,50 e 1.234,50. Se i campi sono separati da virgole, il decimale è il punto. Date, codici con zeri davanti e formule restano testo.',
    attenzione: 'Se il .xls contiene macro, nel nuovo .xlsx non ci sono: per conservarle, salvalo prima come .xlsm con Excel.'
  },
  formatiTesto: {
    titolo: 'File .doc, .rtf e .txt',
    breve: 'Si aprono e si modificano, ma si salvano come .docx. Il file di partenza non viene toccato.',
    attenzione: 'I salti di pagina possono differire da Word: alcuni caratteri, come Calibri e Cambria, sono sostituiti da altri di uguale larghezza.'
  },
  formatiSlide: {
    titolo: 'File .ppt',
    breve: 'Si apre e si modifica, ma si salva come .pptx. Il file di partenza non viene toccato.',
    attenzione: 'Se il .ppt contiene macro, nel nuovo .pptx non ci sono. I file .pptm, .pps e .odp non si aprono: salvali prima come .pptx con il programma che li ha creati.'
  },
  presentare: {
    titolo: 'Presentare',
    breve: 'Il triangolo in basso a sinistra, accanto al numero della diapositiva, avvia la presentazione. Esc la chiude.',
    opzioni: 'La freccia accanto al triangolo offre anche la partenza dall\'inizio e la vista per chi parla, con le note.',
    attenzione: 'Animazioni e transizioni possono apparire diverse da PowerPoint. Alcuni caratteri, come Calibri, sono sostituiti da altri di uguale larghezza.'
  },
  incolla: {
    titolo: 'Da abaco a palco e stilo',
    breve: 'Una tabella o un grafico copiati da abaco si incollano come copia: solo i valori, con l\'aspetto del foglio. Il file Excel non li segue.',
    come: 'Copia in abaco e incolla nell\'altra scheda, con Ctrl+C e Ctrl+V. La tabella tiene colori, bordi, formati e larghezze, e poi si modifica e si ridimensiona. Un grafico porta con sé solo i numeri che mostra, da cambiare con Modifica dati.',
    attenzione: 'Se poi cambia il foglio, la copia resta com\'era. Righe e colonne nascoste restano fuori; barre dei dati e icone della formattazione condizionale non si vedono. Incollando in un altro programma, il grafico può portare con sé l\'intero file.'
  },
  macro: {
    titolo: 'File con macro',
    breve: 'Il file si legge, e si modifica solo con l\'assistente. Le macro restano intatte e si eseguono in Excel.',
    come: 'Al salvataggio abaco riparte dal file che hai aperto e ci scrive soltanto le celle cambiate: tutto il resto, macro comprese, resta identico.',
    attenzione: 'Aprendo il file salvato, Excel ricalcola le formule. Nella Visualizzazione protetta o nelle anteprime alcuni risultati possono sembrare vuoti finché non abiliti la modifica.'
  },
  assistente: {
    titolo: 'Assistente',
    breve: 'Scrivi o detta cosa ti serve: Claude propone le modifiche, tu le vedi in anteprima e decidi quali applicare. Una parte del file esce dal dispositivo.',
    come: 'Senza chiave: Copia per Claude mette negli appunti il testo da incollare in una chat, poi riporti qui la risposta. Con una chiave, che si inserisce nelle Impostazioni, Chiedi fa tutto da solo. Ogni richiesta è a sé: Claude vede il file com\'è in quel momento, non le richieste di prima. Il pannello lavora sul file in vista e ne scrive il nome in alto.',
    opzioni: 'Nell\'anteprima ogni modifica ha la sua spunta. Applica scrive solo quelle spuntate, e un solo Annulla le riporta indietro. Rifiuta non tocca nulla. Nei documenti la richiesta vale per i paragrafi selezionati, o per tutto il documento se togli l\'etichetta Selezione; i pulsanti pronti scrivono nella casella una richiesta che puoi cambiare. Nelle presentazioni vale per le diapositive scelte nell\'elenco, per il testo o la forma selezionati, oppure per tutte; "questa diapositiva" è quella in vista.',
    esempio: '"Porta l\'IVA al 10%", "Aggiungi la media sotto il totale", "Segna come Pagato tutti gli In attesa", "Cosa calcola questa cella?".',
    attenzione: 'Claude può sbagliare: leggi l\'anteprima. Le proposte non valide si scartano, e c\'è un avviso quando una formula diventerebbe un valore fisso o quando cambiano numeri, date e importi. Nei fogli l\'assistente scrive valori e formule: non cambia righe, formati o grafici. Nei documenti non tocca immagini, campi e note. Nelle presentazioni scrive testi e note per chi parla, e crea, duplica, sposta o toglie diapositive: non tocca immagini, grafici, schemi, colori e animazioni. Nei PDF compila i campi, e non ne cambia il testo.'
  },
  nelTesto: {
    titolo: 'Mostra nel testo',
    breve: 'Acceso: le proposte compaiono subito nel documento, come revisioni da accettare o rifiutare. Spento: restano solo nel pannello finché non le applichi.',
    come: 'Il tolto è barrato e il nuovo è segnato, come in Word. Accetta e Rifiuta stanno nel pannello, per ognuna e per tutte insieme. Cambiando l\'interruttore le proposte in sospeso si spostano. Commenti e stili restano nel pannello finché non li accetti.',
    attenzione: 'Salvando con proposte in sospeso si chiede se accettarle, rifiutarle o lasciarle: in quel caso chi apre il file in Word le vede come revisioni dell\'Assistente.'
  },
  firma: {
    titolo: 'Nome nelle revisioni',
    breve: 'Il nome che compare accanto alle tue revisioni e ai tuoi commenti, nei documenti, nelle presentazioni e nei PDF. Vuoto vale Autore.',
    attenzione: 'Finisce dentro i file che salvi: chi li apre lo legge. Le proposte dell\'assistente portano sempre il nome Assistente.'
  },
  dettatura: {
    titolo: 'Dettatura',
    breve: 'Microfono in barra, oppure F8. In un documento, in un testo di una diapositiva o nelle note ciò che dici entra dov\'è il cursore; con del testo selezionato, nel pannello, in un foglio o in un PDF diventa un\'istruzione per l\'assistente.',
    come: 'In basso compare la striscia di ascolto, con le parole in arrivo e i due modi, Testo e Istruzione: quello acceso è quello che vale, e si cambia con un tocco finché non sposti il cursore. Si dicono anche punto, virgola, due punti, a capo, nuovo paragrafo, cancella l\'ultima frase, ferma. Un\'istruzione parte da sola dopo due secondi di silenzio, se c\'è una chiave. Ferma, F8 o Esc spengono il microfono, che si spegne anche dopo un minuto di silenzio.',
    opzioni: 'Com\'è detto: nessuna correzione. Corretto: con una chiave, Claude sistema punteggiatura, parole capite male e ripensamenti. Curato: scioglie anche lo stile parlato. Ogni correzione si vede nel pannello, con Com\'era detto per tornare indietro.',
    esempio: '"La consegna è lunedì, anzi no, martedì" diventa "La consegna è martedì".',
    attenzione: 'Se una correzione cambiasse numeri, date o nomi, prima si chiede. Il microfono compare solo nei browser che sanno trascrivere, come Chrome, Edge e Safari.'
  },
  voce: {
    titolo: 'La tua voce',
    breve: 'La trascrizione la fa il browser, che può mandare l\'audio al suo fornitore, per esempio Google o Apple. Solo sul dispositivo lo evita, dove il browser lo permette.',
    come: 'Accendendo Solo sul dispositivo la prima volta si può scaricare il pacchetto italiano del browser. Da qui passa solo il testo: l\'audio non si conserva.',
    attenzione: 'Con una chiave e i livelli Corretto o Curato, il testo dettato e poche righe prima vanno a Claude per la correzione.'
  },
  dati: {
    titolo: 'Dati che escono dal dispositivo',
    breve: 'Usando l\'assistente una parte del file viene inviata a Claude, di Anthropic. Senza assistente non esce nulla.',
    come: 'Partono i nomi del file e dei fogli, i nomi definiti, la selezione, i fogli fino a 20 righe per intero e, di quelli più lunghi, le prime 6 righe e le ultime 2, fino a 26 colonne. Dei documenti partono il nome, gli stili e i paragrafi; se il documento è lungo, solo quelli che riguardano la richiesta e la struttura dei titoli. Delle presentazioni partono i testi, le note e i nomi dei layout; se sono lunghe, i titoli e le diapositive che riguardano la richiesta. Un PDF parte per intero, com\'era all\'ultimo salvataggio, con l\'elenco dei campi e dei loro valori; se è protetto da password o supera i 22 MB parte solo il suo testo. Cosa parte mostra il testo esatto prima dell\'invio.',
    attenzione: 'Se il file contiene dati personali o aziendali, verifica prima le regole della tua azienda. Quel testo è trattato secondo le condizioni di Anthropic.'
  },
  chiave: {
    titolo: 'Chiave API di Claude',
    breve: 'Un codice personale a pagamento, che permette a {{NOME}} di parlare con Claude senza copia e incolla. Resta su questo dispositivo. Senza, l\'assistente funziona lo stesso.',
    come: 'Si crea nella Console di Anthropic, con un conto separato dall\'abbonamento a Claude. Usa solo ora la tiene finché l\'app è aperta; Salva sul dispositivo la conserva nel browser; Togli la chiave la cancella.',
    esempio: 'Il costo dipende da quanto testo parte e torna: al 31/12/2026 il listino è di 2,00 dollari per milione di token in entrata e 10,00 in uscita. Un token è un pezzo di parola. La correzione del dettato usa un modello più economico.',
    attenzione: 'Crea una chiave dedicata a {{NOME}}, con un limite di spesa. Non salvarla su un dispositivo condiviso: chi lo usa potrebbe leggerla. Se temi che sia stata vista, eliminala dalla Console.'
  },
  recenti: {
    titolo: 'Recenti e copia dell\'originale',
    breve: 'Gli ultimi 12 file aperti. Di ognuno {{NOME}} tiene una copia, com\'era prima che lo toccasse: dopo un salvataggio compare la freccia per scaricarla.',
    come: 'Toccando un nome il file si riapre. Se il file è stato spostato, {{NOME}} propone la propria copia. Per un file creato qui, l\'originale è il primo salvataggio. L\'originale resta lo stesso finché riapri ciò che {{NOME}} ha salvato, e si rinnova se il file è stato cambiato altrove.',
    attenzione: 'Le copie stanno solo su questo dispositivo e occupano spazio: togliendo un file dai Recenti si elimina la copia, non il tuo file. Cancellando i dati del browser si perdono tutte.'
  },

  tema: {
    titolo: 'Tema',
    breve: 'Colori chiari o scuri. Automatico segue la scelta del telefono o del computer.',
    opzioni: 'Automatico: cambia da solo quando il dispositivo passa da chiaro a scuro, anche ad app aperta. Chiaro e Scuro: restano fissi.',
    attenzione: 'La scelta vale solo su questo dispositivo.'
  },
  colori: {
    titolo: 'Colori',
    breve: 'Ogni app ha i suoi: verde per abaco, blu per stilo, arancio per palco, prugna per modulo. Barra, pulsanti e pannelli li prendono dal file in vista, così si vede subito dove sei.',
    come: 'I tre colori di ogni marchio tornano nell\'app: il primo su Salva e Applica, il secondo su barra e testate, il terzo, acceso, sull\'assistente e su ciò che propone.',
    attenzione: 'I colori dei tuoi file non cambiano.'
  },
  avvio: {
    titolo: 'Schermata di avvio',
    breve: 'Aprendo l\'app, i marchi di abaco, stilo e palco si uniscono in quello di {{NOME}}. Puoi lasciarla breve, farla restare finché non entri, oppure spegnerla.',
    opzioni: 'A tempo: dura circa 2,2 secondi e un tocco la salta. A tocco: resta finché non tocchi lo schermo, in qualsiasi punto, o premi Invio, Spazio o Esc. Spenta: l\'app si apre direttamente.',
    come: 'Compare una sola volta per sessione: ricaricando la pagina non torna.',
    attenzione: 'Se sul dispositivo è attiva l\'opzione "riduci movimento", la schermata a tempo non compare e quella a tocco resta ferma, senza animazione.'
  },
  aiuti: {
    titolo: 'Icone di aiuto',
    breve: 'Le piccole "i" accanto alle etichette aprono una spiegazione breve. Se non ti servono più puoi nasconderle.',
    come: 'Ogni "i" apre un riquadro con una o due frasi e il rimando Approfondisci, che porta al punto giusto della Guida. Il riquadro si chiude toccando fuori, con Esc o toccando di nuovo la "i".',
    attenzione: 'Con le icone nascoste la Guida resta qui, nelle Impostazioni.'
  },
  salvataggio: {
    titolo: 'Salvataggio',
    breve: 'Salva scrive sul file che hai aperto, dove il browser lo permette; altrimenti scarica il file aggiornato. L\'esito si legge sotto il nome.',
    come: 'Con Chrome e Edge su computer {{NOME}} chiede una volta il permesso di scrivere sul file. Con gli altri browser, e sul telefono, il file aggiornato va fra gli scaricati. Vale anche Ctrl+S.',
    esempio: 'Se il salvataggio non riesce compare una striscia con il motivo. Riprova tenta di nuovo; Salva un altro file lascia stare quello di partenza.',
    attenzione: 'Il salvataggio non è automatico: chiudendo la pagina con modifiche da salvare, il browser chiede conferma. Se il file è stato cambiato da un altro programma dopo l\'apertura, {{NOME}} te lo dice prima di sovrascriverlo.'
  },
  aggiornamento: {
    titolo: 'Versione e aggiornamenti',
    breve: 'Il numero di versione è in fondo alle Impostazioni. Quando esce una versione nuova compare un avviso con il pulsante Aggiorna.',
    come: 'L\'app controlla all\'apertura e ogni volta che torna in primo piano. L\'avviso resta 10 secondi; dopo, il pulsante per aggiornare si trova in fondo alle Impostazioni. Aggiorna ricarica l\'app e conferma la versione; con un file da salvare aspetta che tu lo salvi. Se lo ignori, la versione nuova entra alla prossima apertura.',
    attenzione: 'Aggiorna chiude i file aperti, che restano nei Recenti. L\'app funziona anche senza rete, dopo il primo file aperto.'
  }
};
