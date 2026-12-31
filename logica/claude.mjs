// La via con chiave: una richiesta all'API di Claude, dal browser. La chiave viaggia solo nell'intestazione e non finisce mai negli errori.
import { leggiRisposta } from './risposta.mjs';

export const MODELLO = 'claude-sonnet-5-6';
const STRUMENTO = {
  name: 'proponi_operazioni',
  description: 'Propone le modifiche al foglio di calcolo, nella forma descritta dalle istruzioni. Chi usa il foglio le vede in anteprima e decide se applicarle. Va usato sempre, anche per rispondere a una domanda: in quel caso "operazioni" è vuoto.',
  input_schema: {
    type: 'object',
    properties: {
      messaggio: { type: 'string', description: 'Una o due frasi in italiano' },
      operazioni: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            tipo: { type: 'string', enum: ['cella', 'riempi', 'sostituisci_dove'] },
            foglio: { type: 'string' }, cella: { type: 'string' }, intervallo: { type: 'string' }, colonna: { type: 'string' },
            uguale: { description: 'Il valore da cercare nella colonna' },
            valore: { description: 'Numero, testo, true o false, null per svuotare, oppure formula che inizia con =' },
          },
          required: ['foglio', 'valore'],
        },
      },
    },
    required: ['messaggio', 'operazioni'],
  },
};

const MOTIVI = {
  401: 'la chiave non è valida: controllala nelle Impostazioni', 402: 'il credito della chiave è finito', 403: 'la chiave non ha il permesso di usare questo modello',
  413: 'la richiesta è troppo grande', 429: 'hai raggiunto il limite della chiave: aspetta un minuto, o controlla il limite di spesa', 529: 'Claude è sovraccarico: riprova fra poco',
};

// chiediClaude({ chiave, testo, segnale }) -> { messaggio, operazioni }. "testo" è quello di testoPerClaude: lo stesso che si vede con "Vedi cosa parte".
export async function chiediClaude({ chiave, testo, segnale, rete = fetch }) {
  let r, dati;
  try {
    r = await rete('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: segnale,
      headers: { 'content-type': 'application/json', 'x-api-key': chiave, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      // Il modello non ammette di imporre lo strumento: con "auto" può anche rispondere a testo, che si legge come nella via senza chiave.
      body: JSON.stringify({ model: MODELLO, max_tokens: 16000, output_config: { effort: 'medium' }, tools: [STRUMENTO], tool_choice: { type: 'auto' }, messages: [{ role: 'user', content: testo }] }),
    });
    dati = await r.json();
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error(r ? `risposta non leggibile (${r.status})` : 'non riesco a raggiungere Claude: controlla la rete');
  }
  if (!r.ok) throw new Error(MOTIVI[r.status] ?? (r.status >= 500 ? 'Claude ha un problema: riprova fra poco' : `Claude ha rifiutato la richiesta: ${dati?.error?.message ?? r.status}`));
  if (dati.stop_reason === 'refusal') throw new Error('Claude ha scelto di non rispondere a questa richiesta');
  if (dati.stop_reason === 'max_tokens') throw new Error('la risposta è troppo lunga: chiedi meno cose alla volta');
  const usato = dati.stop_reason === 'tool_use' && dati.content.find((b) => b.type === 'tool_use');
  return leggiRisposta(usato ? JSON.stringify(usato.input) : (dati.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n'));
}
