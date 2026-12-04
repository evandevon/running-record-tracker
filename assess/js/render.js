/* Reading check · render.js — Ticks, drawing the passage and canvas (mark lines, arrowheads, ink), the eraser and scribble.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- ticks ----------
   A word is ticked (read correctly) once a later word or gap has been marked, or once it's inside
   the end-of-reading line. A word with only "not an error" marks counts as correct. */
function frontier() {
  let f = -1;
  for (const [i, l] of Object.entries(anns)) if (l.length) f = Math.max(f, +i);
  for (const [g, l] of Object.entries(ins)) if (l.length) f = Math.max(f, +g - 1);
  return f;
}
function wordState(i) {
  const l = anns[i] || [];
  if (l.some(x => ERRORS.has(x.type))) return 'err';
  if (over[i] === 'nr' || (endIdx !== null && i > endIdx)) return 'nr';
  if (l.length || i < frontier() || (endIdx !== null && i <= endIdx)) return 'ok';
  return 'pend';
}
function logProgress() {
  if (t0 === null || tEnd !== null) return;
  const f = frontier(), last = progress.length ? progress[progress.length - 1].word : -1;
  if (f > last) progress.push({ word: f, t: stamp() });
}
const TICK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';
const DASH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg>';

/* ---------- rendering ---------- */
// a message: in the marking screen's message line, and as a short notice on the other pages
function say(t) {
  $('#msg').textContent = t;
  const g = document.querySelector('.grid'), n = $('#toast');
  if (n && g && g.hidden && t) { n.textContent = t; n.hidden = false; clearTimeout(say.tm); say.tm = setTimeout(() => { n.hidden = true; }, 5000); }
}
function annHtml(x, type) {
  const label = type + (x.said ? ': ' + x.said : x.inkId ? (inks.find(g => g.id === x.inkId)?.status === 'reading' ? ': reading…' : ': (ink)') : '');
  const sel = selAnn === x.id;
  return `<span class="ann${sel ? ' sel' : ''}" data-a="${x.id}" style="--c:var(${VAR[type]})">${esc(label)}${sel ? '<span class="annx" aria-label="Remove">×</span>' : ''}</span>`;
}
function render() {
  let html = '';
  for (let g = 0; g <= N; g++) {
    (ins[g] || []).forEach((x, k) => {
      html += `<span class="w ins" data-kind="g" data-idx="${g}" data-k="${k}"><span class="wt">‸${x.said ? ' ' + esc(x.said) : ''}</span>${annHtml(x, 'Inserted')}</span> `;
    });
    if (g === N) break;
    const list = anns[g] || [], st = wordState(g);
    const li = listOf(g);
    const cls = 'w' + (list.length ? ' m' : '') + (list.some(x => x.type === 'Omitted') ? ' omit' : '') + (st === 'nr' ? ' nrd' : '') + (li >= 0 ? ' lst' : '') + (st === 'ok' && !list.length ? ' okw' : '');
    const main = list.find(x => ERRORS.has(x.type)) || list[0];   // an error's colour wins the highlight
    const sty = [main ? `--c:var(${VAR[main.type]})` : '', li >= 0 ? `--lc:light-dark(${lists[li].colour},color-mix(in srgb,${lists[li].colour} 45%,white))` : ''].filter(Boolean).join(';');
    const tick = st === 'err' ? '' : `<span class="tick ${st}" title="${st === 'ok' ? 'Read correctly' : st === 'nr' ? 'Not read' : 'Not reached yet'}">${st === 'nr' ? DASH : TICK}</span>`;
    html += `<span class="${cls}" data-kind="w" data-idx="${g}"${sty ? ` style="${sty}"` : ''}${li >= 0 ? ` title="${esc(lists[li].name)}"` : ''}><span class="wt">${esc(list.some(x => x.type === 'Sounded out') ? soundOut(WORDS[g]) : WORDS[g])}${tick}</span>${list.map(x => annHtml(x, x.type)).join('')}</span> `;
  }
  passage.innerHTML = html;
  logProgress();
  if (res && tEnd !== null) saveSoon();
  draw(); renderData();
}
// the tidy line drawn for a stroke mark on word box b (k = its place among the word's stroke marks)
// a mark made by tapping (no stroke) is drawn with the stroke for its type, so every mark looks the same
const gestureOf = x => x.gesture || Object.keys(dirMap).find(k => dirMap[k] === x.type) || null;
function gestureSeg(b, x, k) {
  const g = GK[gestureOf(x)];
  if (g.zone === 'above') return [{ x: b.x - 2, y: b.y - 3 }, { x: b.x + b.w + 2, y: b.y - 3 }];
  if (g.zone === 'below') return [{ x: b.x - 2, y: b.y + b.h }, { x: b.x + b.w + 2, y: b.y + b.h }];
  if (g.zone === 'gap') return [{ x: b.x - 6, y: b.y + 2 }, { x: b.x - 6, y: b.y + b.h - 2 }];
  const [dx, dy] = DVEC[g.d], cx = b.x + b.w / 2 + k * 4, cy = b.y + b.h / 2 + k * 4;
  const hx = dx ? b.w / 2 + 6 : 0, hy = dy ? b.h / 2 + 6 : 0;
  return [{ x: cx - dx * hx, y: cy - dy * hy }, { x: cx + dx * hx, y: cy + dy * hy }];
}
/* ---------- eraser ----------
   Rubs out handwriting (and the mark it made, or the "said" it filled in), stroke marks, labels,
   inserted words and the stopped line, wherever the eraser passes. */
let erasing = false;
$('#btnErase').onclick = () => setEraser(!erasing);
function setEraser(on) { erasing = on; $('#btnErase').setAttribute('aria-pressed', on); stage.classList.toggle('erasing', on); say(on ? 'Eraser on: rub over anything to remove it. Tap Eraser again to go back to the pen.' : 'Pen.'); }
addEventListener('keydown', e => { if (e.key === 'Escape' && erasing) setEraser(false); });
function segDist(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy;
  const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L)) : 0;
  return Math.hypot(p.x - a.x - t * vx, p.y - a.y - t * vy);
}
const nearPath = (p, pts, ox, oy, R) => pts.some((q, k) => k ? segDist(p, { x: pts[k - 1].x + ox, y: pts[k - 1].y + oy }, { x: q.x + ox, y: q.y + oy }) < R : Math.hypot(p.x - q.x - ox, p.y - q.y - oy) < R);
function dropMark(id) {
  for (const [i, l] of Object.entries(anns)) {
    const k = l.findIndex(x => x.id === id);
    if (k >= 0) { const [x] = l.splice(k, 1); if (x.inkId) inks = inks.filter(g => g.id !== x.inkId); if (!l.length) delete anns[i]; return true; }
  }
  for (const [g, l] of Object.entries(ins)) {
    const k = l.findIndex(x => x.id === id);
    if (k >= 0) {
      const [x] = l.splice(k, 1);
      inks = inks.filter(v => !(v.anchor.kind === 'g' && v.anchor.idx === +g && v.anchor.k === k) && v.id !== x.inkId);
      inks.forEach(v => { if (v.anchor.kind === 'g' && v.anchor.idx === +g && v.anchor.k > k) v.anchor.k--; });
      if (!l.length) delete ins[g]; return true;
    }
  }
  return false;
}
function dropInk(id) {
  inks = inks.filter(g => g.id !== id);
  for (const [i, l] of Object.entries(anns)) {
    for (const x of l.slice()) if (x.inkId === id) {
      if (x.type === 'Substituted' && x.how === 'written above') l.splice(l.indexOf(x), 1);   // the writing made this mark
      else { x.inkId = null; x.said = null; x.alts = null; }                                   // the writing only filled in "said"
    }
    if (!l.length) delete anns[i];
  }
  for (const l of Object.values(ins)) for (const x of l) if (x.inkId === id) { x.inkId = null; x.said = null; x.alts = null; }
}
function eraseAt(p) {
  const R = 12; let hit = 0;
  if (pending && pending.strokes.some(st => nearPath(p, st, 0, 0, R))) { pending = null; clearTimeout(inkTimer); hit++; }
  for (const g of inks.slice()) { const b = anchorBox(g.anchor); if (b && g.strokes.some(st => nearPath(p, st, b.x, b.y, R))) { dropInk(g.id); hit++; } }
  for (const [i, l] of Object.entries(anns)) {
    const b = anchorBox({ kind: 'w', idx: +i }); if (!b) continue;
    l.filter(gestureOf).forEach((x, k) => { if (nearPath(p, gestureSeg(b, x, k), 0, 0, R) && dropMark(x.id)) hit++; });
  }
  for (const el of passage.querySelectorAll('.ann')) if (inBox(p, rel(el.getBoundingClientRect()), 4) && dropMark(+el.dataset.a)) hit++;
  if (endIdx !== null) { const eb = endBarBox(); if (eb && inBox(p, eb, 6)) { endIdx = null; hit++; } }
  if (hit) { selAnn = null; render(); }
  return hit;
}
function draw() {
  const r = stage.getBoundingClientRect(), d = devicePixelRatio || 1;
  if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
  ctx.lineCap = ctx.lineJoin = 'round';
  const arrowHead = (a, z) => {
    const ang = Math.atan2(z.y - a.y, z.x - a.x), L = 7, w = 0.5;
    ctx.beginPath(); ctx.moveTo(z.x - L * Math.cos(ang - w), z.y - L * Math.sin(ang - w)); ctx.lineTo(z.x, z.y);
    ctx.lineTo(z.x - L * Math.cos(ang + w), z.y - L * Math.sin(ang + w)); ctx.stroke();
  };
  const line = (pts, ox = 0, oy = 0) => { ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p.x + ox, p.y + oy) : ctx.moveTo(p.x + ox, p.y + oy)); ctx.stroke(); };
  // stroke marks, redrawn across each word's current position so they follow any reflow
  ctx.lineWidth = 3; ctx.globalAlpha = .55;
  for (const [i, list] of Object.entries(anns)) {
    const b = anchorBox({ kind: 'w', idx: +i }); if (!b) continue;
    list.filter(gestureOf).forEach((x, k) => {
      const seg = gestureSeg(b, x, k); ctx.strokeStyle = colour(VAR[x.type]); line(seg);
      if (GK[gestureOf(x)].zone !== 'gap') arrowHead(seg[0], seg[1]);   // a tiny head shows which way it was drawn
    });
  }
  // handwriting, anchored to its word so it moves with it
  ctx.globalAlpha = 1; ctx.lineWidth = 2.6; ctx.strokeStyle = colour('--pen');
  for (const g of inks) { const b = anchorBox(g.anchor); if (b) g.strokes.forEach(s => line(s, b.x, b.y)); }
  if (pending) pending.strokes.forEach(s => line(s));
  const now = performance.now(); ghosts = ghosts.filter(g => g.until > now);
  if (ghosts.length) { ctx.save(); ctx.globalAlpha = .45; ctx.strokeStyle = colour('--omit'); ctx.setLineDash([4, 5]); ghosts.forEach(g => line(g.pts)); ctx.restore(); }
  if (cur && cur.erase) { ctx.save(); ctx.globalAlpha = .18; ctx.lineWidth = 24; ctx.strokeStyle = colour('--ink'); line(cur.pts); ctx.restore(); }
  else if (cur && !cur.scroll) line(cur.pts);
  stage.querySelectorAll('.endbar-lab').forEach(e => e.remove());
  if (endIdx !== null) {
    const eb = endBarBox();
    if (eb) {
      ctx.strokeStyle = colour('--ink'); ctx.lineWidth = 5; ctx.globalAlpha = .85;
      line([{ x: eb.x + 4, y: eb.y }, { x: eb.x + 4, y: eb.y + eb.h }]); ctx.globalAlpha = 1;
      const l = document.createElement('span'); l.className = 'endbar-lab'; l.innerHTML = 'stopped <span class="annx" aria-hidden="true">×</span>'; l.setAttribute('aria-label', 'Stopped here. Tap to remove');
      l.style.top = (eb.y - 2) + 'px'; stage.appendChild(l);
      // right of the line if it fits, otherwise to its left, so the × can always be reached
      const lw = l.offsetWidth, room = stage.clientWidth - 4;
      l.style.left = (eb.x + 10 + lw <= room ? eb.x + 10 : Math.max(2, eb.x - lw - 4)) + 'px';
    }
  }
}
