// Funzioni interne del motore usate da abaco: non sono garantite fra una versione e l'altra. In più: nessuna chiamata verso l'esterno.
import { chiudi, esito, esterne, pagina, sito } from './sito.mjs';

await pagina.goto(sito);
await pagina.evaluate(() => fileNuovo('foglio'));
await pagina.waitForFunction(() => M && !occupato, null, { timeout: 90000 });
const mancanti = await pagina.evaluate(() => {
  const api = M.AscBuilder.Cell.Api, foglio = api.GetActiveSheet(), cella = foglio.GetRange('A1');
  const attese = [
    [api, 'api', ['GetActiveSheet', 'GetSheet', 'GetSheets', 'GetSelection']],
    [foglio, 'foglio', ['GetRange', 'GetUsedRange', 'GetName']],
    [cella, 'cella', ['GetValue', 'GetText', 'GetFormula', 'SetValue', 'GetAddress']],
    [M.Asc.editor, 'editor', ['_beforeEvalCommand', '_afterEvalCommand', 'asc_Undo', 'asc_Redo']],
    [M.Asc.editor.wb, 'foglio di lavoro', ['undo', 'redo']],
    [M.AscCommon.History, 'storia', ['startGroupPoints', 'endGroupPoints', 'Is_LastPointEmpty', 'TurnOff', 'TurnOn']],
    [M.Common.UI.Themes, 'temi', ['setTheme']],
  ];
  return attese.flatMap(([o, n, funzioni]) => funzioni.filter((f) => typeof o[f] !== 'function').map((f) => `${n}.${f}`));
});
esito(!mancanti.length, `funzioni interne presenti${mancanti.length ? `, mancano: ${mancanti.join(', ')}` : ''}`);
esito(!esterne.size, `nessuna chiamata verso l'esterno${esterne.size ? `, trovate: ${[...esterne].join(' ')}` : ''}`);
await chiudi();
