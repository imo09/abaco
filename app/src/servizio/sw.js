// Service worker: l'app parte anche senza rete (Regola R9). Uno solo per l'app e per la cornice del motore, che lo cerca a questo indirizzo.
// Due memorie: quella dell'app cambia a ogni pubblicazione; quella del motore, molto più pesante, solo quando cambia il motore.
// La versione nuova entra solo quando l'app lo chiede (pulsante "Aggiorna") oppure quando l'app è stata chiusa del tutto.
const MEMORIA = '{{ARCHIVIO}}-{{VERSIONE}}-{{IMPRONTA}}';
const MOTORE = '{{ARCHIVIO}}-motore-{{MOTORE}}';
const FILE = ['./', 'manifest.webmanifest', 'nuovo.xlsx', 'nuovo.docx', 'nuovo.pptx', 'icone/icona.svg', 'icone/icona-192.png', 'icone/icona-512.png', 'icone/icona-maschera-512.png', '{{MODULI}}'];
const INDIRIZZI = FILE.map(f => new URL(f, location.href).pathname);

// installazione: i file si leggono dalla rete saltando la copia del browser, così non entra una pagina vecchia (errore E1)
self.addEventListener('install', e => {
  e.waitUntil(caches.open(MEMORIA).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))));
});
// attivazione: le memorie delle versioni precedenti si cancellano
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (/^({{ARCHIVIO}}-|document-editor-)/.test(k) && k !== MEMORIA && k !== MOTORE) await caches.delete(k);
    await self.clients.claim();
  })());
});
// l'app ha toccato "Aggiorna": la versione nuova prende il posto della vecchia
self.addEventListener('message', e => { if (e.data === 'aggiorna') self.skipWaiting(); });

// richieste: prima la memoria, poi la rete. I file del motore entrano in memoria la prima volta che servono.
self.addEventListener('fetch', e => {
  const r = e.request, via = new URL(r.url);
  if (r.method !== 'GET' || via.origin !== location.origin || r.headers.has('range')) return;
  if (INDIRIZZI.includes(via.pathname)) {
    e.respondWith(caches.match(via.pathname, { cacheName: MEMORIA }).then(m => m || fetch(r)));
    return;
  }
  // Due eccezioni prese dal service worker del motore: il correttore ortografico, che al primo avvio resterebbe in attesa per sempre
  // bloccando il salvataggio, e i file di prova.
  if (via.pathname.includes('/sdkjs/common/spell/') || via.pathname.startsWith('/prova/')) return;
  e.respondWith(caches.open(MOTORE).then(async c => {
    const m = await c.match(r, { ignoreSearch: true });
    if (m) return m;
    const nuova = await fetch(r);
    if (nuova.status === 200 && nuova.type === 'basic' && !nuova.redirected) e.waitUntil(c.put(via.pathname, nuova.clone()).catch(() => { /* spazio finito: si va avanti con la rete */ }));
    return nuova;
  }));
});
