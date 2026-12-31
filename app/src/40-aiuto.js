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
    titolo: 'Aprire un foglio',
    breve: 'abaco apre file .xlsx, .xlsm, .xls e .csv. Restano sul dispositivo: aprirli non li invia a nessuno.',
    come: 'Tocca Apri un foglio, oppure trascina il file nella schermata Inizio. Un foglio alla volta: se quello aperto ha modifiche da salvare, abaco lo chiede prima di chiuderlo. Foglio nuovo parte da un foglio vuoto.',
    attenzione: 'La prima apertura scarica il foglio di calcolo, qualche decina di MB: poi resta sul dispositivo e funziona anche senza rete. I file protetti da password non si aprono.'
  },
  formati: {
    titolo: 'File .xls e .csv',
    breve: 'Si aprono e si modificano, ma si salvano come .xlsx. Il file di partenza non viene toccato.',
    come: 'Nei .csv i numeri si leggono all\'italiana: 2,50 e 1.234,50. Se i campi sono separati da virgole, il decimale è il punto. Date, codici con zeri davanti e formule restano testo.',
    attenzione: 'Se il .xls contiene macro, nel nuovo .xlsx non ci sono: per conservarle, salvalo prima come .xlsm con Excel.'
  },
  macro: {
    titolo: 'File con macro',
    breve: 'Il file si legge, e si modifica solo con l\'assistente. Le macro restano intatte e si eseguono in Excel.',
    come: 'Al salvataggio abaco riparte dal file che hai aperto e ci scrive soltanto le celle cambiate: tutto il resto, macro comprese, resta identico.',
    attenzione: 'Aprendo il file salvato, Excel ricalcola le formule. Nella Visualizzazione protetta o nelle anteprime alcuni risultati possono sembrare vuoti finché non abiliti la modifica.'
  },
  recenti: {
    titolo: 'Recenti e copia dell\'originale',
    breve: 'Gli ultimi 12 fogli aperti. Di ognuno abaco tiene una copia, com\'era prima che lo toccasse: dopo un salvataggio compare Originale, per scaricarla.',
    come: 'Toccando un nome il foglio si riapre. Se il file è stato spostato, abaco propone la propria copia. L\'originale resta lo stesso finché riapri ciò che abaco ha salvato, e si rinnova se il file è stato cambiato altrove.',
    attenzione: 'Le copie stanno solo su questo dispositivo e occupano spazio: togliendo un foglio dai Recenti si elimina la copia, non il tuo file. Cancellando i dati del browser si perdono tutte.'
  },

  tema: {
    titolo: 'Tema',
    breve: 'Colori chiari o scuri. Automatico segue la scelta del telefono o del computer.',
    opzioni: 'Automatico: cambia da solo quando il dispositivo passa da chiaro a scuro, anche ad app aperta. Chiaro e Scuro: restano fissi.',
    attenzione: 'La scelta vale solo su questo dispositivo.'
  },
  avvio: {
    titolo: 'Schermata di avvio',
    breve: 'La schermata con marchio e nome che compare aprendo l\'app. Puoi lasciarla breve, farla restare finché non entri, oppure spegnerla.',
    opzioni: 'A tempo: resta circa 1,6 secondi e un tocco la salta. A tocco: resta finché non tocchi lo schermo, in qualsiasi punto, o premi Invio, Spazio o Esc. Spenta: l\'app si apre direttamente.',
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
    come: 'Con Chrome e Edge su computer abaco chiede una volta il permesso di scrivere sul file. Con gli altri browser, e sul telefono, il file aggiornato va fra gli scaricati. Vale anche Ctrl+S.',
    esempio: 'Se il salvataggio non riesce compare una striscia con il motivo. Riprova tenta di nuovo; Salva un altro file lascia stare quello di partenza.',
    attenzione: 'Il salvataggio non è automatico: chiudendo la pagina con modifiche da salvare, il browser chiede conferma. Se il file è stato cambiato da un altro programma dopo l\'apertura, abaco te lo dice prima di sovrascriverlo.'
  },
  aggiornamento: {
    titolo: 'Versione e aggiornamenti',
    breve: 'Il numero di versione è in fondo alle Impostazioni. Quando esce una versione nuova compare un avviso con il pulsante Aggiorna.',
    come: 'L\'app controlla all\'apertura e ogni volta che torna in primo piano. L\'avviso resta 10 secondi; dopo, il pulsante per aggiornare si trova in fondo alle Impostazioni. Aggiorna ricarica l\'app e conferma la versione; con un foglio da salvare aspetta che tu lo salvi. Se lo ignori, la versione nuova entra alla prossima apertura.',
    attenzione: 'Dopo la prima apertura l\'app funziona anche senza rete.'
  }
};
