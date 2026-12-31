// FORMATI ITALIANI (Buona prassi B14). Non tocca la pagina.

// conta(1, 'cella', 'celle') -> "1 cella"     conta(3000, 'cella', 'celle') -> "3.000 celle"
const migliaia = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
function conta(n, uno, tanti) { return migliaia(n) + ' ' + (n === 1 ? uno : tanti); }

// ora(data) -> "09:41"     momento(data) -> "oggi 09:41" oppure "24/12/2026 09:41"
const due = n => String(n).padStart(2, '0');
function ora(quando = new Date()) { const d = new Date(quando); return due(d.getHours()) + ':' + due(d.getMinutes()); }
function momento(quando) {
  const d = new Date(quando);
  return (d.toDateString() === new Date().toDateString() ? 'oggi' : due(d.getDate()) + '/' + due(d.getMonth() + 1) + '/' + d.getFullYear()) + ' ' + ora(d);
}
