/* Reading check · fold.js — sections that fold away (25 Dec 2026, Ev: "the mix").
   A page leads with its sentence, its actions and the strip that explains them; the charts behind them sit in folds whose
   header gives the chart's headline, so a folded page still tells the story. Each fold remembers open/closed on this
   computer (localStorage rrt-fold:<key>). Export PDF and printing open every fold first. A fold that opens redraws the
   charts inside it at their full width (they're drawn small while hidden). Uses native <details>, so it works by keyboard. */
const foldOpen = (key, dflt = false) => { try { const v = localStorage.getItem('rrt-fold:' + key); return v == null ? dflt : v === '1'; } catch { return dflt; } };
function foldHtml(key, title, head, body, o = {}) {
  return `<details class="fold${o.cls ? ' ' + o.cls : ''}" data-fold="${key}"${foldOpen(key, !!o.open) ? ' open' : ''}><summary><span class="fTitle">${title}</span><span class="fHead"${o.headId ? ` id="${o.headId}"` : ''}>${head}</span></summary><div class="foldBody">${body}</div></details>`;
}
let foldRedrawT = 0;
document.addEventListener('toggle', e => {
  const d = e.target; if (!(d instanceof HTMLDetailsElement) || !d.classList.contains('fold') || d.dataset.tmp) return;
  try { localStorage.setItem('rrt-fold:' + d.dataset.fold, d.open ? '1' : '0'); } catch { }
  if (d.open) { clearTimeout(foldRedrawT); foldRedrawT = setTimeout(() => { if (typeof redrawSum === 'function') redrawSum(true); }, 30); }
}, true);
// open every fold for a PDF or print; returns a function that puts them back
function openAllFolds(scope = document) {
  const shut = [...scope.querySelectorAll('details.fold:not([open])')];
  for (const d of shut) { d.dataset.tmp = 1; d.open = true; }
  return () => { for (const d of shut) { d.open = false; setTimeout(() => delete d.dataset.tmp, 300); } };
}
let foldPrintRestore = null;
addEventListener('beforeprint', () => { foldPrintRestore = openAllFolds(); if (typeof redrawSum === 'function') redrawSum(true); });
addEventListener('afterprint', () => { if (foldPrintRestore) { foldPrintRestore(); foldPrintRestore = null; } });

// folds written straight into index.html (the Record page): apply what this computer remembers; data-dflt="1" starts open
for (const d of document.querySelectorAll('details.fold[data-fold]')) d.open = foldOpen(d.dataset.fold, d.dataset.dflt === '1');
