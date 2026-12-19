/* Reading check · keys.js — Stroke key cards, colour key, extra-marks switch, scrolling (thumb strip, pen margin).
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- stroke key: the word "word" with each stroke and its meaning at the arrow tip ---------- */
function renderLegend() {
  const W = 240, H = 136, cx = 120, cy = 70;
  const fig = (inner, label, hint) => `<figure><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${inner}<text class="lh" x="${W / 2}" y="${H - 9}" text-anchor="middle">${esc(hint)}</text></svg></figure>`;
  const used = GESTURES.filter(g => dirMap[g.k] && isActive(dirMap[g.k])).sort((p, q) => TYPES.indexOf(dirMap[p.k]) - TYPES.indexOf(dirMap[q.k]));
  const cards = used.map(g => {
    const t = dirMap[g.k], c = `var(${VAR[t]})`, hint = dirMap[g.k] === DEFAULT_MAP[g.k] && HINT[g.k] ? HINT[g.k] : g.name;
    const label = `${g.name}: ${t}`;
    if (g.k === 'gap∧') return fig(`<text class="lw" x="${cx - 14}" y="${cy}" text-anchor="end">word</text><text class="lw" x="${cx + 14}" y="${cy}" text-anchor="start">word</text>
      <path d="M${cx - 10} ${cy + 14}L${cx} ${cy - 2}L${cx + 10} ${cy + 14}" style="stroke:${c}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <text class="lt" x="${cx}" y="${cy - 26}" text-anchor="middle" style="fill:${c}">${esc(t)}</text>`, label, hint);
    if (g.zone === 'gap') return fig(`<text class="lw" x="${cx - 10}" y="${cy}" text-anchor="end">word</text><text class="lw" x="${cx + 10}" y="${cy}" text-anchor="start">word</text>
      <path d="M${cx} ${cy - 17}L${cx} ${cy + 4}" style="stroke:${c}" stroke-width="3.5" stroke-linecap="round"/>
      <text class="lt" x="${cx}" y="${cy - 26}" text-anchor="middle" style="fill:${c}">${esc(t)}</text>`, label, hint);
    const [vx, vy] = DVEC[g.d], n = Math.hypot(vx, vy), ux = vx / n, uy = vy / n;
    const wx = 120 - ux * 42;                          // shift the word away from the tip so the label fits
    const L = vy === 0 ? 36 : 30;                       // half-length of the stroke
    const oy = g.zone === 'above' ? -27 : g.zone === 'below' ? 8 : -7;
    const x1 = wx - ux * L, y1 = cy + oy - uy * L, x2 = wx + ux * L, y2 = cy + oy + uy * L;
    const hx = -ux * 10, hy = -uy * 10, px = -uy * 6, py = ux * 6;   // arrowhead
    const head = `M${x2 + hx + px} ${y2 + hy + py}L${x2} ${y2}L${x2 + hx - px} ${y2 + hy - py}`;
    const tx = x2 + ux * 8, ty = y2 + uy * 8 + (uy > 0 ? 10 : uy < 0 ? -2 : 4.5);
    const anchor = ux > 0.1 ? 'start' : ux < -0.1 ? 'end' : 'middle';
    return fig(`<text class="lw" x="${wx}" y="${cy}" text-anchor="middle">word</text>
      <g style="stroke:${c}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M${x1} ${y1}L${x2} ${y2}"/><path d="${head}"/></g>
      <text class="lt" x="${tx}" y="${ty}" text-anchor="${anchor}" style="fill:${c}">${esc(t)}</text>`, label, hint);
  });
  cards.push(fig(`<text class="lw" x="${cx - 10}" y="${cy}" text-anchor="end">word</text><text class="lw" x="${cx + 10}" y="${cy}" text-anchor="start">word</text>
    <path d="M${cx} ${cy + 18}L${cx} ${cy - 38}" style="stroke:var(--ink)" stroke-width="4" stroke-linecap="round"/>
    <text class="lt" x="${cx}" y="${cy - 46}" text-anchor="middle" style="fill:var(--ink)">Stopped here</text>`, 'Tall line in a gap: where the child stopped', 'Tall bar: full stop'));
  cards.push(fig(`<text class="lw" x="${cx}" y="${cy}" text-anchor="middle">word</text>
    <path d="M${cx - 34} ${cy - 22}L${cx + 30} ${cy - 18}L${cx - 30} ${cy - 10}L${cx + 32} ${cy - 6}L${cx - 30} ${cy + 2}L${cx + 30} ${cy + 6}" style="stroke:var(--ink)" stroke-width="3" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity=".8"/>
    <text class="lt" x="${cx}" y="${cy - 34}" text-anchor="middle" style="fill:var(--ink)">Rub out</text>`, 'Scribble over something to rub it out', 'Scribble: rubs out what it covers'));
  // no stroke needed (11 Dec 2026): tap a word for the menu of marks; hold on a word for Sounded out; hold in a gap for Hesitated (19 Dec)
  const btn = (x, y, w, t, v) => `<rect x="${x}" y="${y}" width="${w}" height="20" rx="10" style="fill:var(--card);stroke:var(${VAR[v]})" stroke-width="2"/><text x="${x + w / 2}" y="${y + 14}" text-anchor="middle" style="font:700 11px system-ui,sans-serif;fill:var(${VAR[v]})">${t}</text>`;
  cards.push(fig(`<text class="lw" x="${cx}" y="${cy + 6}" text-anchor="middle">word</text>
    <circle cx="${cx + 4}" cy="${cy - 2}" r="9" style="fill:var(--accent)" opacity=".35"/><circle cx="${cx + 4}" cy="${cy - 2}" r="3.5" style="fill:var(--accent)"/>
    ${btn(cx - 104, cy - 46, 64, 'Omitted', 'Omitted')}${btn(cx - 32, cy - 58, 64, 'Told', 'Told')}${btn(cx + 40, cy - 46, 74, 'Substituted', 'Substituted')}`, 'Tap a word: choose its mark from a menu', 'Tap a word: pick from the menu'));
  if (isActive('Sounded out')) cards.push(fig(`<text class="lw" x="${cx}" y="${cy + 6}" text-anchor="middle">word</text>
    <circle cx="${cx}" cy="${cy - 2}" r="14" style="fill:none;stroke:var(${VAR['Sounded out']})" stroke-width="3" stroke-dasharray="66 22"/>
    <text class="lt" x="${cx}" y="${cy - 30}" text-anchor="middle" style="fill:var(${VAR['Sounded out']})">Sounded out</text>`, 'Hold the pen on a word: Sounded out', 'Hold on it: sounded it out'));
  if (isActive('Hesitated')) cards.push(fig(`<text class="lw" x="${cx - 10}" y="${cy}" text-anchor="end">word</text><text class="lw" x="${cx + 10}" y="${cy}" text-anchor="start">word</text>
    <circle cx="${cx}" cy="${cy - 6}" r="12" style="fill:none;stroke:var(${VAR.Hesitated})" stroke-width="3" stroke-dasharray="56 20"/>
    <text class="lt" x="${cx}" y="${cy - 30}" text-anchor="middle" style="fill:var(${VAR.Hesitated})">Hesitated</text>`, 'Hold the pen in the gap before a word: Hesitated', 'Hold in the gap: paused before it'));
  // tap a word's tick: not read (or counted again)
  cards.push(fig(`<text class="lw" x="${cx}" y="${cy + 6}" text-anchor="middle">word</text>
    <text x="${cx + 34}" y="${cy - 14}" text-anchor="middle" style="font:700 18px system-ui,sans-serif;fill:var(--muted)">✓</text>
    <circle cx="${cx + 34}" cy="${cy - 20}" r="12" style="fill:var(--accent)" opacity=".25"/>
    <text class="lt" x="${cx}" y="${cy - 40}" text-anchor="middle" style="fill:var(--ink)">Not read</text>`, 'Tap a word’s tick: not read, tap again to count it', 'Tap the tick: not read / count again'));
  // mouse: write above a word
  cards.push(fig(`<text class="lw" x="${cx}" y="${cy + 8}" text-anchor="middle">word</text>
    <path d="M${cx - 30} ${cy - 22}c6 -10 10 8 16 -2s8 -8 14 2 10 -6 16 -2 8 4 14 -2" style="stroke:var(${VAR.Substituted})" stroke-width="3" fill="none" stroke-linecap="round"/>
    <text class="lt" x="${cx}" y="${cy - 40}" text-anchor="middle" style="fill:var(${VAR.Substituted})">Substituted</text>`, 'With a mouse, write their word above a word: Substituted', 'Mouse: write above the word'));
  $('#legend').innerHTML = cards.join('');
}
renderLegend();
// hide the stroke key and side panel to give the passage the whole width (remembered on this computer)
function setSide(show) {
  document.querySelector('.grid').classList.toggle('noSide', !show);
  const b = $('#btnSide'); b.setAttribute('aria-pressed', String(show)); b.textContent = show ? '◂ Hide key' : '▸ Show key';
  try { localStorage.setItem('rrt-side', show ? '1' : '0'); } catch { }
  dispatchEvent(new Event('resize'));      // the pen layer and ticks re-measure the passage
}
$('#btnSide').addEventListener('click', () => setSide($('#btnSide').getAttribute('aria-pressed') !== 'true'));
try { if (localStorage.getItem('rrt-side') === '0') setSide(false); } catch { }

/* ---------- colour key and word lists ---------- */
function renderKey() {
  const sw = t => `<span class="sw" style="--c:var(${VAR[t]})"><i></i>${t}</span>`;
  $('#ckey').innerHTML = `<b>Errors</b>${TYPES.filter(t => isActive(t) && (ERRORS.has(t) || t === 'Inserted')).map(sw).join('')}`
    + `<b>Not errors</b>${TYPES.filter(t => isActive(t) && !ERRORS.has(t) && t !== 'Inserted').map(sw).join('')}`
    + (lists.length ? `<b>Word lists</b>${lists.map(l => `<span class="lw2" style="--lc:light-dark(${l.colour},color-mix(in srgb,${l.colour} 45%,white))">${esc(l.name || 'Untitled')}</span>`).join('')}` : '');
}
renderKey();
$('#extras').checked = extrasOn;
$('#extras').addEventListener('change', e => {
  extrasOn = e.target.checked; try { localStorage.setItem('rrt-extra-marks', extrasOn ? '1' : '0'); } catch { }
  renderLegend(); renderKey(); closeRing(); say(extrasOn ? 'Extra marks on: Mispronounced, Repeated and Appealed.' : 'Core marks only.');
});

new ResizeObserver(() => draw()).observe(stage);

/* ---------- scrolling the passage ---------- */
const scroller = $('#scroller'), reader = $('#reader'), thumb = $('#thumb'), knob = $('#knob');
// the Record panel fills exactly the space left below it (a message bar above can push it down), so the end of the
// passage and the ▼ end of the thumb strip are always on screen
const mainEl = $('.main'), wide = matchMedia('(min-width: 981px)');
function fitReader() {
  if (wide.matches) { const top = Math.max(mainEl.getBoundingClientRect().top, 0); mainEl.style.height = Math.max(320, innerHeight - top) + 'px'; }
  else mainEl.style.height = '';
  syncKnob();
}
let fitRaf = 0; addEventListener('scroll', () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fitReader); }, { passive: true });
new ResizeObserver(fitReader).observe($('#folderMsg'));
function syncKnob() {
  const track = thumb.clientHeight - 60, sh = scroller.scrollHeight, ch = scroller.clientHeight;
  const h = sh > ch ? Math.max(40, track * ch / sh) : track;
  const y = sh > ch ? (track - h) * scroller.scrollTop / (sh - ch) : 0;
  knob.style.height = h + 'px'; knob.style.top = (30 + y) + 'px';
  thumb.setAttribute('aria-valuenow', sh > ch ? Math.round(100 * scroller.scrollTop / (sh - ch)) : 0);
}
scroller.addEventListener('scroll', syncKnob);
addEventListener('resize', fitReader);
new ResizeObserver(syncKnob).observe(stage);
fitReader();
new ResizeObserver(fitReader).observe($('.main'));
// thumb strip: the knob goes where your finger (or pen or mouse) is, so the top and bottom of the strip are the
// start and end of the passage, however far down you start dragging
let tDrag = null;
function thumbTo(y) {
  const r = thumb.getBoundingClientRect(), track = thumb.clientHeight - 60, k = knob.offsetHeight, range = scroller.scrollHeight - scroller.clientHeight;
  const f = Math.min(1, Math.max(0, (y - r.top - 30 - k / 2) / Math.max(1, track - k)));
  scroller.scrollTop = f * range;
}
thumb.addEventListener('pointerdown', e => { e.preventDefault(); thumb.setPointerCapture(e.pointerId); tDrag = true; thumb.classList.add('drag'); thumbTo(e.clientY); });
thumb.addEventListener('pointermove', e => { if (tDrag) thumbTo(e.clientY); });
const tEndDrag = () => { tDrag = null; thumb.classList.remove('drag'); };
thumb.addEventListener('pointerup', tEndDrag); thumb.addEventListener('pointercancel', tEndDrag);
thumb.addEventListener('keydown', e => {
  const d = { ArrowUp: -60, ArrowDown: 60, PageUp: -scroller.clientHeight * .8, PageDown: scroller.clientHeight * .8 }[e.key];
  if (d) { e.preventDefault(); scroller.scrollBy({ top: d }); }
});
// passage text size: A− / A+ on Record, remembered in this browser. The space for writing above each line grows with
// it. Handwriting stays with its word; the marked sheet is saved at the size used.
const FS_MIN = 24, FS_MAX = 72, FS_STEP = 4;
let passFs = (() => { try { const v = +localStorage.getItem('rrt-fs'); return v >= FS_MIN && v <= FS_MAX ? v : 48; } catch { return 48; } })();
function setPassFs(v) {
  passFs = Math.min(FS_MAX, Math.max(FS_MIN, v));
  $('#passage').style.fontSize = passFs + 'px';
  try { localStorage.setItem('rrt-fs', passFs); } catch { }
  $('#fsDown').disabled = passFs <= FS_MIN; $('#fsUp').disabled = passFs >= FS_MAX;
  if (typeof draw === 'function') requestAnimationFrame(() => { draw(); syncKnob(); });
}
$('#fsDown').onclick = () => { setPassFs(passFs - FS_STEP); say(`Text size ${passFs}`); };
$('#fsUp').onclick = () => { setPassFs(passFs + FS_STEP); say(`Text size ${passFs}`); };
setPassFs(passFs);
// Pen scrolling: a stroke that starts in the dashed margin on the right scrolls instead of drawing.
function inScrollZone(p) { return p.x > stage.clientWidth - 58; }
window.__demo = { get anns() { return anns; }, get inks() { return inks; }, get ins() { return ins; }, get session() { return session; }, summary, tokens, gapAt };
render();
// A ✕ at the top right of every larger pop-up window, always in view however far it's scrolled (15 Dec 2026, Ev).
// It does what Esc does, so each window closes the way it already does. Not on short yes/no questions, the saving
// progress, or windows that need an answer first (the questions after a reading, the term and week check).
for (const id of ['result', 'dlgStudents', 'dlgStuLists', 'dlgLibrary', 'dlgTut', 'dlgTry', 'dlgFolder']) {
  const d = document.getElementById(id); if (!d) continue;
  const x = document.createElement('button'); x.type = 'button'; x.className = 'dlgX'; x.textContent = '✕'; x.setAttribute('aria-label', 'Close'); x.title = 'Close';
  x.addEventListener('click', () => { if (typeof d.requestClose === 'function') d.requestClose(); else d.close(); });
  d.prepend(x);
}
