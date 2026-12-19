/* Reading check · status.js — the one status language used everywhere (Home, Students, Summaries, PDFs).
   A student's latest reading is compared with what the ⚑ markers expected in the term it was read:
     ▼▼ Well below  8 or more under expected (about 2 terms with the free passages, 4 points a term)
     ▼  Below       3 to 7 under
     ●  On track    within 2 either way
     ▲  Above       3 or more over
     ?  Not read    no reading yet
   Two more (19 Dec 2026, Ev) are never counted as on track or behind, and are left out of percentages:
     ◆  Beyond decodables  marked finished (Students.csv Finished)
     —  Not measured       read, but their year has no ⚑ markers (e.g. Years 3–6)
   Each has a fixed colour (css --st-*), an icon and a word, so colour never carries the meaning alone.
   Loaded by index.html straight after data.js. */
const ST = {
  wb: { i: '▼▼', t: 'Well below', n: '8 or more under expected (about 2 terms)' },
  b: { i: '▼', t: 'Below', n: '3 to 7 under expected (about a term)' },
  ok: { i: '●', t: 'On track', n: 'within 2 of expected' },
  a: { i: '▲', t: 'Above', n: '3 or more over expected' },
  f: { i: '◆', t: 'Beyond decodables', n: 'finished the decodable checks: not counted as on track or behind' },
  nm: { i: '—', t: 'Not measured', n: 'no ⚑ expectation for their school year, so no comparison' },
  n: { i: '?', t: 'Not read', n: 'no reading yet' }
};
const ST_ORDER = ['wb', 'b', 'ok', 'a', 'f', 'nm', 'n'];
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

/* ---------- a child's level and status (9 Dec 2026, Ev) ----------
   Only a book read at 90% accuracy or better counts: a hard book read badly never makes a child look ahead.
   Their level is their latest reading read at 90%+. If none reached 90%, they are below the book they tried, so
   "on track" or "above" from that reading becomes "below". A finished child (Students.csv Finished = a date) is Beyond decodables, and a child whose year has no
   ⚑ markers is Not measured: neither counts as on track (19 Dec 2026, Ev). */
const levelOf = R => [...R].reverse().find(x => x.diff != null && (x.acc == null || x.acc >= 90)) || null;
function stuStatus(st, R) {
  if (st && st.finished) return 'f';
  if (!R || !R.length) return 'n';
  const d = levelOf(R); if (d) return statusOf(d.diff, d.exp) || 'nm';
  const z = [...R].reverse().find(x => x.diff != null); if (!z) return null;
  const k = statusOf(z.diff, z.exp); return !k ? 'nm' : k === 'ok' || k === 'a' ? 'b' : k;
}
const okOrAbove = k => k === 'ok' || k === 'a';
// can this status be compared with their age? (percentages use only these)
const measured = k => k === 'wb' || k === 'b' || k === 'ok' || k === 'a';
// the reading to show a child's level from: the one that sets their status, else their latest with a difficulty
const levelShown = R => levelOf(R) || [...R].reverse().find(x => x.diff != null) || null;
// a book's fit from its accuracy: ↑ too easy (95%+, move up) · ✓ just right (90–94%, stay) · ↓ too hard (under 90%, step down)
const fitOf = acc => acc == null ? null : acc >= 95 ? { k: 'easy', i: '↑', t: 'Too easy' } : acc >= 90 ? { k: 'right', i: '✓', t: 'Just right' } : { k: 'hard', i: '↓', t: 'Too hard' };
const fitChip = x => { const f = x && fitOf(x.acc); return f ? `<span class="fit fit-${f.k}" title="${f.t}: ${x.acc}% accuracy">${f.i} ${f.t} · ${x.acc}%</span>` : '<span class="note">–</span>'; };
const wksAgo = d => { if (!d) return '<span class="lastRead never">never</span>'; const w = Math.floor((Date.now() - d) / 6048e5);
  return w < 1 ? '<span class="lastRead today">this week</span>' : `<span class="lastRead past">${w >= 4 ? `<b>${w}</b>` : w} wk${w === 1 ? '' : 's'} ago</span>`; };
/* Typical words correct per minute (fluency guide): Hasbrouck & Tindal (2017) 50th percentile, US Grades 1–6 read as
   NSW Years 1–6 (the same ages). US fall → Term 1, winter (mid-year) → Term 2, spring → Term 4; Term 3 is halfway.
   No published norms for Kindergarten, or for Grade 1 in the fall. Norms are for cold reads of grade-level text. */
const WCPM_GUIDE = { 1: [null, 29, 45, 60], 2: [50, 84, 92, 100], 3: [83, 97, 105, 112], 4: [94, 120, 127, 133], 5: [121, 133, 140, 146], 6: [132, 145, 146, 146] };
// an empty chart says what will appear and when (9 Dec 2026, Ev): what, then when it fills in
const emptyHtml = (what, when) => `<div class="emptyChart"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 19h16M7 15v-3M12 15V8M17 15v-5"/></svg><div><b>${what}</b><span>${when}</span></div></div>`;
// a short note under a chart that has too little data to trust yet
const fewHtml = (n, need, what) => n > 0 && n < need ? `<p class="fewNote">Only ${n} ${what} so far: this firms up once about ${need} have been read.</p>` : '';
const wcpmGuide = (year, term) => { const g = WCPM_GUIDE[normYear(year)]; return g && term >= 1 && term <= 4 ? g[term - 1] : null; };
const WCPM_SRC = 'Typical = Hasbrouck & Tindal (2017), middle (50th percentile) reader';
