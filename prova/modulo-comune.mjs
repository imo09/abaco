// Parte comune delle prove sui PDF dentro l'app: aprire un file, Claude simulato, leggere un PDF con un altro programma.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { contesto, pagina, sito } from './sito.mjs';

export const guasti = [];
// Se un file non si apre, la prova dice che cosa c'è sullo schermo: su GitHub è l'unico modo di saperlo.
export const aperto = (p, nome) => p.waitForFunction((n) => F && F.nome === n && M && !occupato, nome).catch(async (e) => {
  console.log('NO', nome, 'non si apre:', await p.evaluate(() => {
    const finestre = (w) => [w, ...Array.from({ length: w.frames.length }, (_, i) => finestre(w.frames[i])).flat()];
    const pdf = attiva?.cornice ? finestre(attiva.cornice.contentWindow).map((w) => w.Asc?.editor?.getPDFDoc?.()?.Viewer?.file && [w.Asc.editor.isDocumentLoadComplete, w.Asc.editor.getPDFDoc().Viewer.file.isNeedPassword(), w.Asc.editor.getPDFDoc().Viewer.file.isValid()]).filter(Boolean) : null;
    return JSON.stringify({ stato: document.getElementById('stato')?.textContent, occupato, file: F?.nome, fuoco: document.activeElement?.id || document.activeElement?.tagName, finestre: [...document.querySelectorAll('dialog')].map((d) => [d.open, d.textContent, d.querySelector('input')?.value]), 'caricato, chiede password, valido': pdf });
  }));
  throw e;
});
export async function apriPdf(p, nome, aspetta = true) {
  await p.evaluate(async ([n, b64]) => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle(n, { create: true }), w = await h.createWritable();
    await w.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); await w.close();
    for (const f of ['requestPermission', 'queryPermission']) FileSystemFileHandle.prototype[f] ??= async () => 'granted';
    apriHandle(h);
  }, [nome, fs.readFileSync(`prova/file/${nome}`).toString('base64')]);
  if (aspetta) await aperto(p, nome);
}
export const campi = (p = pagina) => p.evaluate(async () => (await logica()).moduloPdf(M, 'x').campi);
export const foto = async (n, p = pagina) => { if (process.env.FOTO) { await p.waitForTimeout(700); await p.screenshot({ path: `${process.env.FOTO}/${n}.png` }); } };

// Claude simulato: risponde a pezzi, come fa davvero con i PDF, con le operazioni messe da chiedi().
let risposta, corpo;
export const partito = () => corpo;
await contesto.route('https://api.anthropic.com/**', (r) => {
  corpo = r.request().postDataJSON();
  const eventi = [{ type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 't', name: 'proponi_operazioni', input: {} } }, ...JSON.stringify(risposta).match(/[^]{1,50}/g).map((x) => ({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: x } })), { type: 'message_delta', delta: { stop_reason: 'tool_use' } }];
  return r.fulfill({ status: 200, contentType: 'text/event-stream; charset=utf-8', headers: { 'access-control-allow-origin': '*' }, body: eventi.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') });
});
export async function chiedi(domanda, messaggio, operazioni) {
  const prima = await pagina.locator('.storico .voce').count();
  risposta = { messaggio, operazioni };
  await pagina.fill('#richiesta', domanda);
  await pagina.press('#richiesta', 'Enter');
  await pagina.waitForFunction((n) => !inCorso && document.querySelectorAll('.storico .voce').length >= n + 2, prima);
  await pagina.waitForTimeout(100);
}
export async function prepara(p) {
  p.setDefaultTimeout(Number(process.env.ATTESA) || 20000);
  p.on('pageerror', (e) => guasti.push(e.stack));
  await p.addInitScript(() => { try { sessionStorage.setItem('desk-visto', '1'); } catch { /* cornice */ } });
  await p.goto(sito);
  await p.evaluate(() => localStorage.setItem('desk-chiave', 'sk-ant-prova-0123456789'));
  await p.reload();
}
// Un altro programma legge il PDF: campi, testo di ogni pagina, immagini per pagina. Serve Python con pypdf.
export const leggiPdf = (byte) => JSON.parse(execFileSync('python3', ['-c', `
import io, json, sys, pypdf
r = pypdf.PdfReader(io.BytesIO(sys.stdin.buffer.read()))
def contate(x):   # il motore le mette come riempimento (Pattern) di un riquadro
    x = x.get_object(); dentro = [v.get_object() for c in ('/XObject', '/Pattern') for v in x.get(c, {}).values()]
    return sum(v.get('/Subtype') == '/Image' or ('/Resources' in v and contate(v['/Resources'])) for v in dentro)
print(json.dumps({'campi': {k: str(v.get('/V', '')) for k, v in (r.get_fields() or {}).items()}, 'testo': [p.extract_text() for p in r.pages], 'immagini': [contate(p['/Resources']) for p in r.pages]}))`], { input: byte }).toString());
