/* Reading check · pen.js — Pen input: handwriting reader, layout helpers, stroke classification, handwriting, insertions, the word menu.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- handwriting reader (Chrome's on-device recogniser) ---------- */
let HR = null;
const hrReady = (async () => {
  try {
    if (!('createHandwritingRecognizer' in navigator)) throw 0;
    if (navigator.queryHandwritingRecognizer && !(await navigator.queryHandwritingRecognizer({ languages: ['en'] }))) throw 0;
    HR = await navigator.createHandwritingRecognizer({ languages: ['en'] });
    $('#dHR').className = 'dot on'; $('#sHR').textContent = 'Handwriting reader: on (on this device)';
  } catch {
    HR = null; $('#dHR').className = 'dot off'; $('#sHR').textContent = 'Handwriting reader: not on this device (ink is kept)';
  }
})();
async function readInk(strokes, ptype) {
  await hrReady;
  if (!HR) return [];
  try {
    const d = HR.startDrawing({ recognitionType: 'text', inputType: ptype === 'pen' ? 'stylus' : (ptype || 'mouse'), alternatives: 3 });
    const z = strokes[0][0].t;
    for (const s of strokes) { const st = new HandwritingStroke(); for (const p of s) st.addPoint({ x: p.x, y: p.y, t: Math.round(p.t - z) }); d.addStroke(st); }
    const preds = await d.getPrediction(); d.clear();
    return [...new Set((preds || []).map(p => (p.text || '').trim()).filter(Boolean))].slice(0, 3);
  } catch { return []; }
}

/* ---------- layout helpers ---------- */
const stage = $('#stage'), passage = $('#passage'), cv = $('#cv'), ctx = cv.getContext('2d');
const rel = r => { const s = stage.getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height }; };
// text boxes of words and inserted-word markers, in reading order
function tokens() {
  return [...passage.querySelectorAll('.w')].map(el => {
    const b = rel(el.querySelector('.wt').getBoundingClientRect());
    return { ...b, el, kind: el.dataset.kind, idx: +el.dataset.idx, k: +(el.dataset.k || 0) };
  });
}
const words = () => tokens().filter(t => t.kind === 'w');
function anchorBox(a) {
  const sel = a.kind === 'w' ? `.w[data-kind="w"][data-idx="${a.idx}"]` : `.w[data-kind="g"][data-idx="${a.idx}"][data-k="${a.k}"]`;
  const el = passage.querySelector(sel);
  return el ? rel(el.querySelector('.wt').getBoundingClientRect()) : null;
}
const inBox = (p, b, pad = 4) => p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
const probe = document.createElement('span'); probe.hidden = true; document.body.appendChild(probe);
const colour = v => { probe.style.color = `var(${v})`; probe.hidden = false; const c = getComputedStyle(probe).color; probe.hidden = true; return c; };
const plen = pts => pts.reduce((a, p, k) => k ? a + Math.hypot(p.x - pts[k - 1].x, p.y - pts[k - 1].y) : 0, 0);
function bbox(pts) { const xs = pts.map(p => p.x), ys = pts.map(p => p.y); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; }
function farFrom(group, p) { const b = bbox(group.strokes.flat()); return p.x < b.x - 110 || p.x > b.x + b.w + 110 || p.y < b.y - 60 || p.y > b.y + b.h + 60; }

/* ---------- pen input ---------- */
const pt = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
function setTouch() { cv.style.touchAction = 'none'; }
$('#penOnly').onchange = setTouch; setTouch();
let lpDot = null;
// A long press with a pen or finger is a "sounded out" mark here, not a right-click: no menu, no callout.
stage.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'pen') penSeen = true;
  const p0 = pt(e);
  // a finger when a pen is in use: it never draws, but dragging it scrolls the passage (the page can't pan here)
  if (e.pointerType === 'touch' && ($('#penOnly').checked || penSeen)) { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = { scroll: true, y: e.clientY, top: scroller.scrollTop, pts: [p0] }; return; }
  e.preventDefault(); cv.setPointerCapture(e.pointerId);
  // the word menu is open: a click anywhere but its buttons just closes it
  if ($('#ring')) { closeRing(); cur = null; return; }
  const p = p0;
  if (inScrollZone(p)) { cur = { scroll: true, y: e.clientY, top: scroller.scrollTop, pts: [p] }; return; }
  if (t0 === null) { needStart(); return; }      // marks only once the reading (and its timer) has started
  // the Eraser button, or the eraser end of a pen
  if (erasing || (e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32)))) {
    commitInk(); snapshot(); cur = { erase: true, pts: [p], hits: 0 }; cur.hits += eraseAt(p); draw(); return;
  }
  clearTimeout(inkTimer);
  if (pending && farFrom(pending, p)) commitInk();
  cur = { pts: [p], ptype: e.pointerType, long: false };
  // long-press in a gap before a word = Hesitated on that word (19 Dec 2026, Ev; it used to insert a word, which no key showed)
  clearTimeout(lpTimer);
  const g = gapAt(p);
  const lw = isActive('Sounded out') && g === null && !pending && hitTick(p) === null ? tokens().find(b => b.kind === 'w' && inBox(p, b, 2)) : null;
  if (lw) {
    lpDot = document.createElement('div'); lpDot.className = 'lp'; lpDot.style.left = p.x + 'px'; lpDot.style.top = p.y + 'px';
    stage.appendChild(lpDot); requestAnimationFrame(() => lpDot && lpDot.classList.add('go'));
    lpTimer = setTimeout(() => { if (cur && plen(cur.pts) < 8) { cur.long = true; removeLp(); addMark(lw.idx, 'Sounded out', 'long-press'); } }, 550);
  }
  if (g !== null && !pending && isActive('Hesitated') && g < WORDS.length && WORDS[g] && /\w/.test(WORDS[g])) {
    lpDot = document.createElement('div'); lpDot.className = 'lp'; lpDot.style.left = p.x + 'px'; lpDot.style.top = p.y + 'px';
    stage.appendChild(lpDot); requestAnimationFrame(() => lpDot && lpDot.classList.add('go'));
    lpTimer = setTimeout(() => { if (cur && plen(cur.pts) < 8) { cur.long = true; removeLp(); addMark(g, 'Hesitated', 'long-press'); } }, 550);
  }
});
function removeLp() { if (lpDot) { lpDot.remove(); lpDot = null; } }
cv.addEventListener('pointermove', e => {
  if (!cur) return;
  if (cur.scroll) { scroller.scrollTop = cur.top - (e.clientY - cur.y); return; }
  if (cur.erase) { for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) { const q = pt(ev); cur.pts.push(q); cur.hits += eraseAt(q); } draw(); return; }
  for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) cur.pts.push(pt(ev));
  if (plen(cur.pts) >= 8) { clearTimeout(lpTimer); removeLp(); }
  draw();
});
const up = e => { clearTimeout(lpTimer); removeLp(); if (!cur) return; const s = cur; cur = null; if (s.scroll) return;
  if (s.erase) { if (!s.hits) undoStack.pop(); say(s.hits ? `Rubbed out ${s.hits} thing${s.hits === 1 ? '' : 's'}. Undo brings ${s.hits === 1 ? 'it' : 'them'} back.` : 'Nothing to rub out there.'); render(); return; }
  if (!s.long) handleStroke(s); else draw(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

// Which gap (between words) is this point in? Returns g (insert before word g; N = after the last word) or null.
function gapAt(p, ws = words(), below = 14) {
  const line = ws.filter(w => p.y >= w.y - 14 && p.y <= w.y + w.h + below);
  if (!line.length) return null;
  for (const w of line) if (p.x > w.x + w.w * 0.2 && p.x < w.x + w.w * 0.8) return null; // on the middle of a word
  const right = line.filter(w => w.x + w.w * 0.2 >= p.x).sort((a, b) => a.x - b.x)[0];
  if (right) return right.idx;
  const last = line.sort((a, b) => b.x - a.x)[0];
  return last.idx + 1;
}
function hitTick(p) {
  for (const el of passage.querySelectorAll('.w[data-kind="w"] .tick')) {
    if (inBox(p, rel(el.getBoundingClientRect()), 3)) return +el.closest('.w').dataset.idx;
  }
  return null;
}
function endBarBox() {
  const b = anchorBox({ kind: 'w', idx: endIdx }); if (!b) return null;
  return { x: b.x + b.w + 2, y: b.y - 22, w: 8, h: b.h + 34 };
}
function hitAnn(p) {
  for (const el of passage.querySelectorAll('.ann')) {
    const b = rel(el.getBoundingClientRect());
    if (inBox(p, b, 3)) {
      const x = el.querySelector('.annx'), xb = x && rel(x.getBoundingClientRect());
      return { id: +el.dataset.a, onX: !!(xb && inBox(p, xb, 8)) };
    }
  }
  return null;
}

function handleStroke(s) {
  const pts = s.pts, L = plen(pts), dur = pts[pts.length - 1].t - pts[0].t;
  const a = pts[0], z = pts[pts.length - 1];
  // 0. A tiny wobble that isn't a tap (the pen resting, a palm) is ignored unless it's part of writing
  if (L < 10 && dur >= 450) { if (pending && !farFrom(pending, a)) addInk(s); else draw(); return; }
  // 1. A tap
  if (L < 10 && dur < 450) {
    if (pending && !farFrom(pending, a)) { addInk(s); return; }  // a dot in the writing
    const h = hitAnn(a);
    if (h) {
      if (h.onX || selAnn === h.id) { removeAnn(h.id); return; }
      selAnn = h.id; say('Tap the × to remove that mark.'); render(); return;
    }
    if (selAnn !== null) { selAnn = null; render(); }
    if (endIdx !== null) { const eb = endBarBox(); const lab = stage.querySelector('.endbar-lab'), lb = lab && rel(lab.getBoundingClientRect());
      if (eb && (inBox(a, eb, 10) || (lb && inBox(a, lb, 6)))) { snapshot(); endIdx = null; say('Removed the end-of-reading line.'); render(); return; } }
    const tk = hitTick(a);
    if (tk !== null) {
      snapshot();
      if (over[tk] === 'nr') { delete over[tk]; say(`“${clean(WORDS[tk])}” is counted again.`); }
      else { over[tk] = 'nr'; say(`“${clean(WORDS[tk])}” marked not read.`); }
      render(); return;
    }
    const w = tokens().find(b => inBox(a, b, 3));
    if (w && w.kind === 'w') openRing(w);
    draw(); return;
  }
  if (pending === null && selAnn !== null) { selAnn = null; }
  // 1b. A scribble (back and forth sideways at least 5 times, like a tight zigzag) rubs out what it covers
  if (isScribble(pts) && scribbleErase(pts)) return;   // a scribble over nothing carries on as an ordinary stroke (e.g. writing "mum")
  // 2–3. Lines and carets: the same reading of a stroke as the Practise-the-strokes tutorial (readStroke)
  const r = readStroke(pts, words(), { writing: pending && !farFrom(pending, a) });
  // 1c. With a mouse, anything else drawn in the writing space above a word is writing: it marks the word
  // Substituted and keeps the ink (unless a straight line over the top is set to a mark, e.g. Repeated)
  if (s.ptype === 'mouse' && aboveWord(pts) && !(r.kind === 'word' && r.zone === 'above' && dirMap[r.key])) { addInk(s); return; }
  if (r.kind === 'caret') { commitInk(); if (applyGesture('gap∧', [{ idx: r.gap }])) return; insertAt(r.gap, 'caret'); return; }
  if (r.kind === 'gap|') { commitInk(); if (applyGesture('gap|', [{ idx: r.gap }])) return; }
  if (r.kind === 'stop') {
    commitInk(); snapshot();
    endIdx = r.gap - 1;
    $('#endPrompt').hidden = true;
    say(`Stopped after “${clean(WORDS[endIdx])}”. ${N - 1 - endIdx} word${N - 1 - endIdx === 1 ? '' : 's'} after it won't be counted.`);
    render(); endResolved();
    // still recording: the stopping line can finish the reading too, after a check
    if (t0 !== null && tEnd === null) {
      const first = curStudent().split(' ')[0] || 'They';
      ask(`<b>Finish the reading here?</b> ${esc(first)} stopped after “${esc(clean(WORDS[endIdx]))}”. This stops the recording and the timer.`, 'Finish reading', 'Keep recording')
        .then(yes => { if (yes && t0 !== null && tEnd === null) finishReading(); });
    }
    return;
  }
  if (r.kind === 'word') {
    commitInk();
    if (applyGesture(r.key, r.targets)) return;
    say(`${GK[r.key].name} isn't set to a mark. Change it under Stroke settings.`); draw(); return;
  }
  // 4. Handwriting: only in the writing space above a word, or carrying on from writing just made
  if ((pending && !farFrom(pending, a)) || inWritingSpace(pts)) { addInk(s); return; }
  // 5. Anything else was probably accidental: show it briefly, then let it go
  ghosts.push({ pts, until: performance.now() + 700 }); draw(); setTimeout(draw, 720);
  say('That stroke wasn’t on a word or in the writing space above one, so it was ignored.');
}
// Direction of a stroke through a word. Generous bands: within 15° of flat (20° going left, so a sloppy
// back-stroke still counts) is sideways, within 15° of upright is up/down, and everything between is a slash.
// Any slash, whichever way it's drawn ("\" or "/", up or down), uses the slash mark unless that exact
// diagonal has its own mark in the stroke settings.
/* What a stroke means, for the real passage and the Practise-the-strokes tutorial alike (9 Dec 2026, made sturdier):
     caret ∧ in a gap (or just under it)         → 'caret' (Inserted)
     upright line in a gap: about word height     → 'gap|' (a pause) · taller → 'stop' (stopped here) · shorter → 'short'
     straight line over, through or under words   → 'word' with zone and key (through→ Omitted, through← Self-corrected…)
   The zone comes from where the line sits on the letters, measured on a 48 px word box: ascenders reach ~0.21 of the
   box, lowercase letters ~0.39, the baseline ~0.78. Above the tops of tall letters (< 0.25) is ABOVE, even on a
   word with tall letters; under the baseline (> 0.84) is BELOW; between is THROUGH. A line over the top counts from
   anywhere in the writing space above the word (up to 1.3 word heights), as long as it's straight and flat, spans most
   of the word and isn't part of writing in progress (opts.writing). */
function readStroke(pts, ws, opts = {}) {
  const L = plen(pts), a = pts[0], z = pts[pts.length - 1];
  if (!ws.length || L < 10) return { kind: 'none' };
  const core = trimEnds(densify(pts)), ca = core[0], cz = core[core.length - 1];
  const straight = Math.max(L ? Math.hypot(z.x - a.x, z.y - a.y) / L : 0, straightness(core), lineFit(core));
  const hgt = ws[0].h;
  const c = opts.writing ? null : caretGap(pts, ws); if (c !== null) return { kind: 'caret', gap: c };
  if (straight > 0.85 && Math.abs(z.y - a.y) > Math.abs(z.x - a.x) * 2.5) {
    const g = gapAt({ x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 }, ws), tall = Math.abs(z.y - a.y);
    if (g !== null && g <= Math.max(...ws.map(w => w.idx)) && tall >= hgt * 0.45 && tall < hgt * 1.4) return { kind: 'gap|', gap: g };
    if (g !== null && g > 0 && tall >= hgt * 1.4) return { kind: 'stop', gap: g };
    if (g !== null) return { kind: 'short', gap: g };
  }
  if (straight > 0.8 && L >= 18) {
    const hit = struckWords(core, ws);
    if (hit.targets.length && !(hit.zone !== 'through' && (L < 22 || opts.writing))) {
      const key = hit.zone === 'through' ? throughKey(cz.x - ca.x, cz.y - ca.y, hgt) : hit.zone + (z.x > a.x ? '→' : '←');
      return { kind: 'word', zone: hit.zone, key, targets: hit.targets };
    }
  }
  return { kind: 'other', wobbly: straight <= 0.8 };
}
// A caret (∧, like a roof) drawn in a gap or just under it: up one side, down the other, both sides fairly straight,
// ends at about the same height, and narrow (not a long slash). Returns the gap (insert before word g) or null.
function caretGap(pts, ws) {
  const d = densify(pts); if (d.length < 6) return null;
  let top = 0; for (let k = 1; k < d.length; k++) if (d[k].y < d[top].y) top = k;
  const A = d[0], T = d[top], Z = d[d.length - 1], up = d.slice(0, top + 1), dn = d.slice(top);
  if (up.length < 3 || dn.length < 3) return null;
  const hL = A.y - T.y, hR = Z.y - T.y, w = Math.abs(Z.x - A.x), h = Math.max(hL, hR), hgt = ws[0].h;
  if (hL < 8 || hR < 8 || h > hgt * 1.2 || w < 8 || w > hgt * 1.6) return null;
  if (Math.abs(hL - hR) > h * 0.6 || Math.max(straightness(up), lineFit(up)) < 0.85 || Math.max(straightness(dn), lineFit(dn)) < 0.85) return null;
  if (!((A.x < T.x && T.x < Z.x) || (A.x > T.x && T.x > Z.x))) return null;          // the peak sits between the feet
  return gapAt({ x: T.x, y: Math.min(T.y + h / 2, ws[0].y + ws[0].h / 2) }, ws.filter(b => (A.y + Z.y) / 2 >= b.y - 10 && T.y <= b.y + b.h + 40), 60);
}
function throughKey(dx, dy, h = 60) {
  const ang = Math.atan2(-dy, dx) * 180 / Math.PI, slope = Math.abs(Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI);
  // a left-to-right Omitted line may slope a little (under 25°); a Substituted slash is about 30–60° (25–65 allowed),
  // drawn anywhere along the word: it doesn't have to cross the whole word
  if (slope < (dx < 0 ? 20 : 25)) return 'through' + (dx >= 0 ? '→' : '←');
  const vert = 'through' + (dy > 0 ? '↓' : '↑');
  if (slope > 75) return vert;
  const k = 'through' + (dx >= 0 ? (dy > 0 ? '↘' : '↗') : (dy > 0 ? '↙' : '↖'));
  if (dirMap[k]) return slope > 65 && dirMap[vert] ? vert : k;      // steeper than 65° is the upright mark (a slightly slanted Told), not a slash
  // A diagonal with no mark of its own never borrows another diagonal's (9 Dec, Ev: a top-right to bottom-left stroke is not
  // Substituted). Steep enough, it's the upright mark: a slanted Told or Appealed. Otherwise it's left unmarked.
  return slope >= 45 && dirMap[vert] ? vert : k;
}
// how close a stroke stays to the straight line between its ends: 1 − (furthest point ÷ length). Unlike path length,
// small pen jitter on a short line barely changes it, but a curve or a hook does.
function lineFit(p) {
  const A = p[0], Z = p[p.length - 1], c = Math.hypot(Z.x - A.x, Z.y - A.y); if (c < 15) return 0;
  let dev = 0; for (const q of p) dev = Math.max(dev, Math.abs((Z.x - A.x) * (A.y - q.y) - (A.x - q.x) * (Z.y - A.y)) / c);
  return 1 - Math.max(0, dev - 2) / c;      // 2 px of jitter is free
}
function straightness(p) { const l = plen(p); return l ? Math.hypot(p[p.length - 1].x - p[0].x, p[p.length - 1].y - p[0].y) / l : 0; }
// the stroke without a little off each end: 12% of its length, or up to 10 px on a short stroke
function trimEnds(pts) {
  const L = plen(pts); if (pts.length < 5 || L < 20) return pts;
  const cut = Math.max(L * 0.12, Math.min(10, L * 0.22));
  let acc = 0, i0 = 0, i1 = pts.length - 1;
  for (let k = 1; k < pts.length; k++) {
    acc += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
    if (acc <= cut) i0 = k;
    if (acc <= L - cut) i1 = k;
  }
  return i1 - i0 >= 2 ? pts.slice(i0, i1 + 1) : pts;
}
let ghosts = [];
// A scribble goes back and forth at least 5 times along one direction: sideways, up-down or either
// diagonal (and the direction the points spread most). Each pass must cover a third of the scribble's
// length along that direction, and at least 12 px.
function isScribble(pts) {
  if (pts.length < 8) return false;
  const n = pts.length, mx = pts.reduce((t, p) => t + p.x, 0) / n, my = pts.reduce((t, p) => t + p.y, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of pts) { const dx = p.x - mx, dy = p.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const angles = [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, 0.5 * Math.atan2(2 * sxy, sxx - syy)];
  return angles.some(th => {
    const ux = Math.cos(th), uy = Math.sin(th), proj = pts.map(p => p.x * ux + p.y * uy);
    const extent = Math.max(...proj) - Math.min(...proj); if (extent < 16) return false;
    const step = Math.max(12, extent * 0.35);
    let dir = 0, ext = proj[0], passes = 0;
    for (const v of proj) {
      if (!dir) { if (Math.abs(v - ext) >= step) { dir = Math.sign(v - ext); passes = 1; ext = v; } }
      else if (dir > 0) { if (v > ext) ext = v; else if (ext - v >= step) { dir = -1; passes++; ext = v; } }
      else { if (v < ext) ext = v; else if (v - ext >= step) { dir = 1; passes++; ext = v; } }
    }
    return passes >= 5;
  });
}
function scribbleErase(pts) {
  snapshot();
  const dense = densify(pts); let hits = 0;
  // anything the scribble passes over (handwriting, stroke marks, labels, the stopped line)
  cur = { erase: true, pts: dense, hits: 0 };
  for (const q of dense) hits += eraseAt(q);
  cur = null;
  // and any marks on a word whose text it scribbles across
  for (const w of words()) {
    const inside = dense.filter(q => inBox(q, w, 2));
    if (inside.length >= 5 && (Math.max(...inside.map(q => q.x)) - Math.min(...inside.map(q => q.x))) >= w.w * 0.4 && anns[w.idx]) {
      for (const x of anns[w.idx].slice()) if (dropMark(x.id)) hits++;
    }
  }
  if (!hits) { undoStack.pop(); return 0; }
  say(`Scribbled out ${hits} thing${hits === 1 ? '' : 's'}. Undo brings ${hits === 1 ? 'it' : 'them'} back.`); render();
  return hits;
}
// the stroke sits in the writing space above a word, clear of the word itself
function aboveWord(pts) {
  const b = bbox(pts), cx = b.x + b.w / 2;
  return inWritingSpace(pts) && tokens().some(w => cx > w.x - 30 && cx < w.x + w.w + 30 && b.y + b.h <= w.y + w.h * 0.2 && b.y + b.h > w.y - w.h * 1.8);
}
function inWritingSpace(pts) {
  const b = bbox(pts), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  return tokens().some(w => cx > w.x - 30 && cx < w.x + w.w + 30 && cy > w.y - Math.max(54, w.h * 1.6) && cy < w.y + w.h * 0.3);
}
// "creek." -> "c-r-e-e-k." (letters only; punctuation stays where it is)
const soundOut = w => w.replace(/([A-Za-zÀ-ÿ])(?=[A-Za-zÀ-ÿ])/g, '$1-');
function addMark(i, type, how) {
  const list = anns[i] || (anns[i] = []);
  if (list.some(x => x.type === type)) { say(`Already marked ${type}.`); return; }
  snapshot(); list.push({ id: seq++, type, how, t: stamp() });
  say(`${type}: “${clean(WORDS[i])}”`); render();
}
function applyGesture(key, targets) {
  const type = dirMap[key], g = GK[key];
  if (!type) return false;
  if (!isActive(type)) { say(`That stroke is for ${type}, an extra mark. Turn on “Extra marks” in the side panel to use it.`); draw(); return true; }
  snapshot();
  const added = [];
  for (const w of targets) {
    if (type === 'Inserted') { addIns(w.idx, 'stroke ' + key); added.push(w); continue; }
    const list = anns[w.idx] || (anns[w.idx] = []);
    if (list.some(x => x.type === type)) continue;
    list.push({ id: seq++, type, how: g.name.toLowerCase(), gesture: key, t: stamp() });
    added.push(w);
  }
  say(added.length ? `${type}: “${added.map(w => clean(WORDS[w.idx])).join(' ')}”` : `Already marked ${type}.`);
  if (!added.length) undoStack.pop();
  render(); return true;
}
function densify(pts) {
  const out = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
    for (let s = 1; s <= n; s++) out.push({ x: a.x + (b.x - a.x) * s / n, y: a.y + (b.y - a.y) * s / n });
  }
  return out;
}
function struckWords(raw, ws) {
  const pts = densify(raw);
  const L = plen(pts); let acc = 0, mid = pts[0];
  for (let k = 1; k < pts.length; k++) { acc += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y); if (acc >= L / 2) { mid = pts[k]; break; } }
  const a = pts[0], z = pts[pts.length - 1];
  if (Math.abs(z.y - a.y) < Math.abs(z.x - a.x) * 0.4) {
    // a mostly-flat line: which line of text is it nearest, and is it above, through or under the words?
    const my = pts.reduce((t, p) => t + p.y, 0) / pts.length;
    const near = ws.filter(b => my > b.y - Math.max(46, b.h * 1.3) && my < b.y + b.h + Math.max(30, b.h * 0.5));
    if (near.length) {
      // the nearest line of text by edge, not centre: a line in the space between two lines of text belongs to the one
      // it's closer to (over the top of the lower line, or under the upper one); a tie goes to "over the top"
      const edge = b => my < b.y ? b.y - my : my > b.y + b.h ? my - b.y - b.h + 0.5 : 0;
      const lineY = near.slice().sort((p, q) => edge(p) - edge(q))[0].y;
      const hits = near.filter(b => Math.abs(b.y - lineY) < 4).filter(b => {
        const xs = pts.filter(p => p.x >= b.x - 2 && p.x <= b.x + b.w + 2).map(p => p.x);
        return xs.length && (Math.max(...xs) - Math.min(...xs)) >= Math.min(b.w * 0.5, 40);
      });
      if (hits.length) {
        const r = (my - hits[0].y) / hits[0].h;
        return { zone: r < 0.25 ? 'above' : r > 0.84 ? 'below' : 'through', targets: hits };      // through = from the tops of tall letters to the baseline
      }
    }
  }
  // a slash: the word it crosses most (so a slash over "a" or "to" that runs past it still finds it)
  let best = null, most = 0;
  for (const b of ws) { const n = pts.filter(p => inBox(p, b, 3)).length; if (n > most) { most = n; best = b; } }
  if (!best) best = ws.find(b => inBox(mid, b, 10));
  return { zone: 'through', targets: best ? [best] : [] };
}

/* ---------- handwriting ---------- */
function addInk(s) {
  if (!pending) pending = { strokes: [], ptype: s.ptype };
  pending.strokes.push(s.pts);
  clearTimeout(inkTimer);
  inkTimer = setTimeout(commitInk, 900);
  draw();
}
function commitInk() {
  clearTimeout(inkTimer);
  const g = pending; pending = null;
  if (!g) return;
  const b = bbox(g.strokes.flat()), cx = b.x + b.w / 2, all = tokens();
  // the word (or inserted-word marker) on the line just under the writing, nearest to its middle
  const below = all.filter(w => w.y + w.h * 0.5 >= b.y + b.h - 6);
  const top = Math.min(...below.map(w => w.y));
  let line = below.filter(w => Math.abs(w.y - top) < 10);
  if (!line.length) line = all;
  const t = line.slice().sort((p, q) => Math.abs(p.x + p.w / 2 - cx) - Math.abs(q.x + q.w / 2 - cx))[0];
  if (!t) return;
  snapshot();
  const id = seq++;
  const anchor = t.kind === 'w' ? { kind: 'w', idx: t.idx } : { kind: 'g', idx: t.idx, k: t.k };
  const ink = { id, anchor, status: 'reading', strokes: g.strokes.map(st => st.map(p => ({ x: p.x - t.x, y: p.y - t.y, t: p.t }))) };
  inks.push(ink);
  let target;
  if (t.kind === 'g') { target = ins[t.idx][t.k]; }
  else {
    const list = anns[t.idx] || (anns[t.idx] = []);
    target = list.slice().reverse().find(x => ['Substituted', 'Mispronounced', 'Told', 'Self-corrected'].includes(x.type) && !x.inkId && !x.said);
    if (!target) { target = { id: seq++, type: 'Substituted', how: 'written above', t: stamp() }; list.push(target); }
  }
  target.inkId = id; target.said = null;
  const where = t.kind === 'g' ? 'the inserted word' : '“' + clean(WORDS[t.idx]) + '”';
  say(`Writing linked to ${where}${HR ? ', reading it…' : ''}`);
  render();
  readInk(g.strokes, g.ptype).then(alts => {
    const live = inks.find(x => x.id === id); if (!live) return;
    live.status = alts.length ? 'done' : 'ink';
    const tgt = findByInk(id);
    if (tgt && alts.length) { tgt.said = alts[0]; tgt.alts = alts.slice(1); say(`Read as “${alts[0]}”${alts.length > 1 ? ' (other guesses: ' + alts.slice(1).join(', ') + ')' : ''}`); }
    render();
  });
}
function findByInk(id) {
  for (const l of Object.values(anns)) for (const x of l) if (x.inkId === id) return x;
  for (const l of Object.values(ins)) for (const x of l) if (x.inkId === id) return x;
  return null;
}

/* ---------- insertions and removal ---------- */
function addIns(g, how) {
  const list = ins[g] || (ins[g] = []);
  list.push({ id: seq++, how, t: stamp() });
}
function insertAt(g, how) {
  commitInk(); snapshot(); addIns(g, how);
  say(`Inserted a word ${g < N ? 'before “' + clean(WORDS[g]) + '”' : 'at the end'}. Write it above the blue ‸ (or type it in the table).`);
  render();
}
function removeAnn(id) {
  snapshot();
  for (const [i, l] of Object.entries(anns)) {
    const k = l.findIndex(x => x.id === id);
    if (k >= 0) { const [x] = l.splice(k, 1); if (x.inkId) inks = inks.filter(g => g.id !== x.inkId); if (!l.length) delete anns[i]; say(`Removed ${x.type} from “${clean(WORDS[i])}”.`); }
  }
  for (const [g, l] of Object.entries(ins)) {
    const k = l.findIndex(x => x.id === id);
    if (k >= 0) { const [x] = l.splice(k, 1); inks = inks.filter(v => !(v.anchor.kind === 'g' && v.anchor.idx === +g && v.anchor.k === k)); inks.forEach(v => { if (v.anchor.kind === 'g' && v.anchor.idx === +g && v.anchor.k > k) v.anchor.k--; }); if (x.inkId) inks = inks.filter(v => v.id !== x.inkId); if (!l.length) delete ins[g]; say('Removed the inserted word.'); }
  }
  selAnn = null; render();
}

/* ---------- the word menu (8 Dec 2026) ----------
   A click or tap on a word floats its marks around it as buttons with full names; tap one to apply it. A mark the
   word already has is filled in; tapping it again takes it off. A click anywhere else only closes the menu. A long
   press is still Sounded out. The ring floats over the whole window; a word at the very edge of the screen gets a two-column block beside it. */
let ringFor = null;
const MENU_NAME = { Inserted: 'Inserted before' };
function openRing(w) {
  closeRing(); commitInk();
  ringFor = w.idx;
  const have = new Set((anns[w.idx] || []).map(x => x.type));
  const items = TYPES.filter(isActive).map(t => ({ t, name: MENU_NAME[t] || t, on: have.has(t) }));
  if (have.size) items.push({ t: '', name: 'Clear all', on: false });
  const r = document.createElement('div'); r.className = 'wmenu'; r.id = 'ring';      // fixed over the whole window
  r.setAttribute('role', 'toolbar'); r.setAttribute('aria-label', `Marks for “${clean(WORDS[w.idx])}”`);
  r.innerHTML = items.map(x => `<button type="button" class="wmb${x.on ? ' on' : ''}${x.t ? '' : ' clr'}" style="--c:var(${x.t ? VAR[x.t] : '--ink'})" data-t="${x.t}" aria-pressed="${x.on}"${x.t === 'Inserted' ? ' aria-label="Inserted word before this one"' : ''}>${x.t ? icon(x.t) : ''}<span>${esc(x.name)}</span></button>`).join('');
  document.body.appendChild(r);
  // always a ring centred on the word. It floats over the whole window (not clipped by the passage area), so it
  // keeps its shape. Only when the word is so close to the edge of the screen that part of the ring would be off it,
  // they sit in a neat two-column block beside the word instead (level with it, never over it).
  const wb = passage.querySelector(`.w[data-kind="w"][data-idx="${w.idx}"] .wt`).getBoundingClientRect();
  const btns = [...r.children], n = btns.length, ws = btns.map(b => b.offsetWidth), bw = Math.max(...ws), bh = btns[0].offsetHeight, pad = 6;
  const cx = wb.left + wb.width / 2, cy = wb.top + wb.height / 2;
  let rx = Math.max(wb.width / 2 + bw / 2 + 14, bw * 1.05 + 10), ry = wb.height / 2 + bh / 2 + Math.max(26, n * 4.2);
  const onScreen = (x, y, bwi) => x - bwi / 2 >= pad && x + bwi / 2 <= innerWidth - pad && y - bh / 2 >= pad && y + bh / 2 <= innerHeight - pad;
  const clash = ps => ps.some((p, k) => ps.some((q, j) => j > k && Math.abs(p.x - q.x) < (ws[k] + ws[j]) / 2 + 6 && Math.abs(p.y - q.y) < bh + 6));
  const at = d => { const a = (d - 90) * Math.PI / 180; return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }; };
  let pos = btns.map((b, k) => at(360 * k / n));
  if (!pos.every((p, k) => onScreen(p.x, p.y, ws[k]))) {
    // too near the edge of the screen for a ring (usually the last word on a line): a neat two-column block beside
    // the word on the side with more room, level with it, never over it
    const gap = 8, cols = 2, rows = Math.ceil(n / cols), blockW = cols * bw + gap, blockH = rows * bh + (rows - 1) * gap;
    const right = innerWidth - wb.right >= wb.left;
    const x0 = right ? Math.min(innerWidth - pad - blockW, wb.right + 14) : Math.max(pad, wb.left - 14 - blockW);
    const y0 = Math.min(innerHeight - pad - blockH, Math.max(pad, cy - blockH / 2));
    r.classList.add('block');
    pos = btns.map((b, k) => ({ x: x0 + (k % cols) * (bw + gap) + bw / 2, y: y0 + Math.floor(k / cols) * (bh + gap) + bh / 2 }));
    btns.forEach(b => { b.style.width = bw + 'px'; }); ws.fill(bw);
  }
  btns.forEach((b, k) => { b.style.left = (pos[k].x - ws[k] / 2) + 'px'; b.style.top = (pos[k].y - bh / 2) + 'px'; });
  r.addEventListener('click', e => { const b = e.target.closest('button'); if (b) applyMenu(b.dataset.t); });
  r.querySelector('button').focus({ preventScroll: true });
  say(`“${clean(WORDS[w.idx])}”: tap a mark. Click anywhere else to close.`);
}
function applyMenu(t) {
  const i = ringFor; if (i === null) return;
  closeRing();
  if (t === 'Inserted') { insertAt(i, 'menu'); return; }
  snapshot();
  if (!t) { (anns[i] || []).forEach(x => { if (x.inkId) inks = inks.filter(g => g.id !== x.inkId); }); delete anns[i]; say(`Cleared “${clean(WORDS[i])}”.`); }
  else {
    const list = anns[i] || (anns[i] = []), k = list.findIndex(x => x.type === t);
    if (k >= 0) { const [x] = list.splice(k, 1); if (x.inkId) inks = inks.filter(g => g.id !== x.inkId); if (!list.length) delete anns[i]; say(`Took ${t} off “${clean(WORDS[i])}”.`); }
    else { list.push({ id: seq++, type: t, how: 'menu', t: stamp() }); say(`${t}: “${clean(WORDS[i])}”`); }
  }
  render();
}
function closeRing() { const r = $('#ring'); if (r) r.remove(); ringFor = null; }
// it sits on the page, so it closes when the passage scrolls, the window changes, or a press lands anywhere outside it
scroller.addEventListener('scroll', () => { if ($('#ring')) closeRing(); });
addEventListener('resize', () => { if ($('#ring')) closeRing(); });
document.addEventListener('pointerdown', e => { if ($('#ring') && !e.target.closest('#ring') && e.target !== cv) closeRing(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeRing(); if (selAnn !== null) { selAnn = null; render(); } } });
