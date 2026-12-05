/* Reading check · status.js — the one status language used everywhere (Home, Students, Summaries, PDFs).
   A student's latest reading is compared with what the ⚑ markers expected in the term it was read:
     ▼▼ Well below  8 or more under expected (about 2 terms with the free passages, 4 points a term)
     ▼  Below       3 to 7 under
     ●  On track    within 2 either way
     ▲  Above       3 or more over
     ?  Not read    no reading yet
   Each has a fixed colour (css --st-*), an icon and a word, so colour never carries the meaning alone.
   Loaded by index.html straight after data.js. */
const ST = {
  wb: { i: '▼▼', t: 'Well below', n: '8 or more under expected (about 2 terms)' },
  b: { i: '▼', t: 'Below', n: '3 to 7 under expected (about a term)' },
  ok: { i: '●', t: 'On track', n: 'within 2 of expected' },
  a: { i: '▲', t: 'Above', n: '3 or more over expected' },
  n: { i: '?', t: 'Not read', n: 'no reading yet' }
};
const ST_ORDER = ['wb', 'b', 'ok', 'a', 'n'];
// difficulty d against expected e → a key of ST; null when there's nothing to compare with
function statusOf(d, e) {
  if (d == null) return 'n';
  if (e == null) return null;
  const g = d - e;
  return g <= -8 ? 'wb' : g <= -3 ? 'b' : g >= 3 ? 'a' : 'ok';
}
const stColour = k => `var(--st-${k})`;
const stChip = (k, title) => k ? `<span class="st st-${k}" title="${esc(title || ST[k].n)}">${ST[k].i} ${ST[k].t}</span>` : '';
const stLegend = (ks = ST_ORDER) => `<span class="stLegend">${ks.map(k => stChip(k)).join('')}</span>`;
// the old name, used by tables: an empty string when there's no reading or no expectation
const vsTag = (d, e) => d == null || e == null ? '' : stChip(statusOf(d, e), `${d} read, ${e} expected: ${ST[statusOf(d, e)].n}`);
