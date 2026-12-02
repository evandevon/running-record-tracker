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
  $('#legend').innerHTML = cards.join('');
}
renderLegend();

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
  renderLegend(); renderKey(); closeRing(); say(extrasOn ? 'Extra marks on: Mispronounced, Repeated, Hesitated, Appealed and Sounded out.' : 'Core marks only.');
});

new ResizeObserver(() => draw()).observe(stage);

/* ---------- scrolling the passage ---------- */
const scroller = $('#scroller'), reader = $('#reader'), thumb = $('#thumb'), knob = $('#knob');
function fitReader() { syncKnob(); }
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
// thumb strip: drag up or down anywhere on it (finger, pen or mouse); the text follows your thumb
let tDrag = null;
thumb.addEventListener('pointerdown', e => { e.preventDefault(); thumb.setPointerCapture(e.pointerId); tDrag = { y: e.clientY, top: scroller.scrollTop }; thumb.classList.add('drag'); });
thumb.addEventListener('pointermove', e => {
  if (!tDrag) return;
  const track = thumb.clientHeight - 60, k = knob.offsetHeight, range = scroller.scrollHeight - scroller.clientHeight;
  scroller.scrollTop = tDrag.top + (e.clientY - tDrag.y) * (range / Math.max(1, track - k));
});
const tEndDrag = () => { tDrag = null; thumb.classList.remove('drag'); };
thumb.addEventListener('pointerup', tEndDrag); thumb.addEventListener('pointercancel', tEndDrag);
thumb.addEventListener('keydown', e => {
  const d = { ArrowUp: -60, ArrowDown: 60, PageUp: -scroller.clientHeight * .8, PageDown: scroller.clientHeight * .8 }[e.key];
  if (d) { e.preventDefault(); scroller.scrollBy({ top: d }); }
});
// Pen scrolling: a stroke that starts in the dashed margin on the right scrolls instead of drawing.
function inScrollZone(p) { return p.x > stage.clientWidth - 58; }
window.__demo = { get anns() { return anns; }, get inks() { return inks; }, get ins() { return ins; }, get session() { return session; }, summary, tokens, gapAt };
render();
