/* Reading check · tutorial.js — "Practise the strokes": a short interactive tutorial (button under the Stroke key).
   Each step shows one stroke from the key, then the teacher draws it on a sample word 3 times. It uses the same
   recognisers as the real passage (struckWords, throughKey, isScribble, trimEnds… in pen.js) on its own little
   sentence and canvas, so it never touches the reading, the recording or any marks. Loaded after keys.js. */
const TUT_WORDS = ['Sam', 'and', 'his', 'big', 'dog', 'ran', 'to', 'the', 'shop.'], TUT_REPS = 3;
const TUT_SAID = { 0: 'Sim', 1: 'an', 2: 'has', 3: 'bag', 4: 'dig', 5: 'run', 7: 'a', 8: 'ship' };
let tut = null;          // { steps, i, done, cur, timer }

function tutSteps() {
  const used = GESTURES.filter(g => dirMap[g.k] && isActive(dirMap[g.k])).sort((p, q) => TYPES.indexOf(dirMap[p.k]) - TYPES.indexOf(dirMap[q.k]));
  const figs = [...$('#legend').children].map(f => f.outerHTML), targets = [4, 5, 3, 8, 2, 1, 7, 0];
  const steps = used.map((g, k) => {
    const type = dirMap[g.k], hint = type === DEFAULT_MAP[g.k] && HINT[g.k] ? HINT[g.k] : g.name;
    if (g.zone === 'gap') return { kind: 'gap|', key: g.k, type, fig: figs[k], gap: 5, say: `Draw a <b>short bar</b> (about as tall as the words) in the gap before “ran”.`, hint };
    const t = targets[k % targets.length], where = g.zone === 'above' ? 'just <b>above</b>' : g.zone === 'below' ? 'just <b>under</b>' : '<b>through</b>';
    const dir = { '→': 'left to right', '←': 'right to left', '↓': 'straight down', '↑': 'straight up', '↘': 'as a slash', '↗': 'as a slash', '↙': 'as a slash', '↖': 'as a slash' }[g.d];
    const write = type === 'Substituted';
    return { kind: 'word', key: g.k, type, fig: figs[k], word: t, write, hint, dir,
      say: `Draw a line ${where} “${clean(TUT_WORDS[t])}”, ${dir}.` + (write ? ` Then <b>write the word they said</b> (say they read “${TUT_SAID[t] || 'it'}”) in the space <b>just above</b> “${clean(TUT_WORDS[t])}”.` : '') };
  });
  if (isActive('Sounded out')) steps.push({ kind: 'long', type: 'Sounded out', word: 4, fig: '', hint: 'Press and hold on the word',
    say: 'Press and <b>hold</b> the pen on “dog” until the dot fills (about half a second), then lift. The word spreads out (d-o-g) to show it was sounded out.' });
  steps.push({ kind: 'stop', type: 'Stopped here', fig: figs[used.length], gap: 7, hint: 'Tall bar: full stop',
    say: 'Draw a <b>tall line</b> (taller than the words) in the gap before “the”. This is where the child stopped.' });
  steps.push({ kind: 'scribble', type: 'Rub out', fig: figs[used.length + 1], word: 3, hint: 'Scribble: rubs out what it covers',
    say: 'Scribble back and forth over the pink mark on “big” to rub it out.' });
  return steps;
}

function openTutorial() {
  tut = { steps: tutSteps(), i: 0, done: 0, cur: null, timer: 0 };
  $('#dlgTut').showModal(); tutShow();
}
function tutShow() {
  const s = tut.steps[tut.i]; tut.done = 0; tut.phase = 'stroke'; tut.keep = []; clearTimeout(tut.wTimer);
  $('#tutCount').textContent = `Stroke ${tut.i + 1} of ${tut.steps.length}`;
  $('#tutTitle').innerHTML = `<i class="tdot" style="background:${VAR[s.type] ? `var(${VAR[s.type]})` : 'var(--ink)'}"></i>${esc(s.type)} <span class="note">${esc(s.hint)}</span>`;
  $('#tutFig').innerHTML = s.fig ? s.fig.replace(/<figure/, '<figure class="legend1"') : '<p class="note" style="font-size:40px;margin:0;text-align:center">● hold</p>';
  $('#tutSay').innerHTML = s.say;
  $('#tutPassage').innerHTML = TUT_WORDS.map((w, k) => `<span class="w${k === s.word ? ' tgt' : ''}${s.kind === 'scribble' && k === s.word ? ' m' : ''}" data-kind="w" data-idx="${k}"${s.kind === 'scribble' && k === s.word ? ' style="--c:var(--omit)"' : ''}><span class="wt">${esc(w)}</span></span>`).join(' ');
  $('#tutPrev').disabled = tut.i === 0;
  tutFeedback('', ''); tutDots(); tutSize(); tutDraw();
}
function tutDots() {
  $('#tutDots').innerHTML = Array.from({ length: TUT_REPS }, (_, k) => `<i class="${k < tut.done ? 'on' : ''}"></i>`).join('')
    + `<span>${tut.done >= TUT_REPS ? 'Done!' : `${tut.done} of ${TUT_REPS}`}</span>`;
  const last = tut.i === tut.steps.length - 1;
  $('#tutNext').textContent = last ? 'Finish' : tut.done >= TUT_REPS ? 'Next stroke →' : 'Skip →';
  $('#tutNext').classList.toggle('pri', tut.done >= TUT_REPS);
}
function tutFeedback(msg, cls) { const f = $('#tutMsg'); f.innerHTML = msg; f.className = 'tutMsg ' + cls; }

const tutStage = () => $('#tutStage'), tutCv = () => $('#tutCv');
function tutSize() { const c = tutCv(), r = tutStage().getBoundingClientRect(), d = devicePixelRatio || 1; c.width = r.width * d; c.height = r.height * d; }
function tutBoxes() {
  const s = tutStage().getBoundingClientRect();
  return [...$('#tutPassage').querySelectorAll('.w')].map(el => { const b = el.querySelector('.wt').getBoundingClientRect();
    return { x: b.left - s.left, y: b.top - s.top, w: b.width, h: b.height, idx: +el.dataset.idx, kind: 'w' }; });
}
function tutGap(p, ws) {             // like gapAt(): which gap is the point in (before word g), or null
  const line = ws.filter(w => p.y >= w.y - 14 && p.y <= w.y + w.h + 14); if (!line.length) return null;
  for (const w of line) if (p.x > w.x + w.w * 0.2 && p.x < w.x + w.w * 0.8) return null;
  const right = line.filter(w => w.x + w.w * 0.2 >= p.x).sort((a, b) => a.x - b.x)[0];
  return right ? right.idx : line.sort((a, b) => b.x - a.x)[0].idx + 1;
}
function tutDraw(extra) {
  const c = tutCv(), g = c.getContext('2d'), d = devicePixelRatio || 1; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, c.width, c.height);
  const s = tut.steps[tut.i], ws = tutBoxes();
  if (s.gap != null) {                  // show the gap to draw in
    const a = ws[s.gap - 1], b = ws[s.gap]; if (a && b) { const x = (a.x + a.w + b.x) / 2; g.setLineDash([4, 4]); g.strokeStyle = colour('--accent'); g.lineWidth = 2;
      g.strokeRect(x - 12, a.y - 30, 24, a.h + 50); g.setLineDash([]); }
  }
  if (s.write && tut.phase === 'write') {            // the writing space above the word
    const w = ws[s.word]; g.setLineDash([4, 4]); g.strokeStyle = colour('--accent'); g.lineWidth = 2; g.strokeRect(w.x - 40, w.y - 46, w.w + 80, 42); g.setLineDash([]); }
  const strokes = [...(tut.keep || []), ...(extra || []), ...(tut.cur ? [tut.cur.pts] : [])];
  g.strokeStyle = colour('--pen'); g.lineWidth = 3; g.lineCap = g.lineJoin = 'round';
  for (const pts of strokes) { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); }
}
// What did that stroke do? Same rules as handleStroke() in pen.js, on the tutorial's words.
function tutRead(s) {
  const pts = s.pts, L = plen(pts), a = pts[0], z = pts[pts.length - 1], ws = tutBoxes();
  if (s.long) return { kind: 'long', idx: s.longIdx };
  if (L < 10) return { kind: 'tap' };
  if (isScribble(pts)) { const hit = ws.filter(b => pts.some(p => inBox(p, b, 4))).map(b => b.idx); return { kind: 'scribble', idxs: hit }; }
  const core = trimEnds(densify(pts)), ca = core[0], cz = core[core.length - 1];
  const straight = Math.max(L ? Math.hypot(z.x - a.x, z.y - a.y) / L : 0, straightness(core));
  if (straight > 0.85 && Math.abs(z.y - a.y) > Math.abs(z.x - a.x) * 2.5) {
    const g = tutGap({ x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 }, ws), tall = Math.abs(z.y - a.y), h = ws[0].h;
    if (g !== null && g < ws.length && tall >= h * 0.45 && tall < h * 1.4) return { kind: 'gap|', gap: g };
    if (g !== null && g > 0 && tall >= h * 1.4) return { kind: 'stop', gap: g };
    if (g !== null) return { kind: 'short', gap: g };
  }
  if (straight > 0.8 && L >= 18) {
    const hit = struckWords(core, ws);
    if (hit.targets.length) {
      if (hit.zone !== 'through' && L < 22) return { kind: 'other' };
      const key = hit.zone === 'through' ? throughKey(cz.x - ca.x, cz.y - ca.y) : hit.zone + (z.x > a.x ? '→' : '←');
      return { kind: 'word', key, idxs: hit.targets.map(t => t.idx) };
    }
  }
  return { kind: 'other', wobbly: straight <= 0.8 };
}
function tutJudge(r) {
  const s = tut.steps[tut.i], w = clean(TUT_WORDS[s.word] || ''), named = k => dirMap[k] ? `${dirMap[k]} (${GK[k].name.toLowerCase()})` : GK[k].name.toLowerCase();
  if (r.kind === 'tap') return [false, 'That was a tap. In a real reading a tap on a word opens the mark menu. Draw a line instead.'];
  if (s.kind === 'long') return r.kind === 'long' && r.idx === s.word ? [true, `✓ Sounded out: “${w}”`] : [false, 'Keep the pen still on “dog” and hold until the dot fills.'];
  if (s.kind === 'scribble') return r.kind === 'scribble' && r.idxs.includes(s.word) ? [true, '✓ Rubbed out. In a real reading, Undo brings it back.'] :
    [false, r.kind === 'scribble' ? 'Scribble right over the pink mark on “big”.' : 'Go back and forth quickly, at least 5 times, like a tight zigzag.'];
  if (s.kind === 'stop' || s.kind === 'gap|') {
    if (r.kind === s.kind && r.gap === s.gap) return [true, `✓ ${s.type}`];
    if (r.kind === 'stop' || r.kind === 'gap|' || r.kind === 'short') {
      const which = r.gap !== s.gap ? `That was in a different gap. Use the dashed box.` : '';
      return [false, which || (s.kind === 'stop' ? 'Too short: that reads as a pause. Make it taller than the words.' : r.kind === 'stop' ? 'Too tall: that reads as “stopped here”. Keep it about as tall as the words.' : 'Too short. Make it about as tall as the words.')];
    }
    return [false, 'Keep it a straight up-and-down line in the gap.'];
  }
  if (r.kind === 'word') {
    if (!r.idxs.includes(s.word)) return [false, `That was on “${clean(TUT_WORDS[r.idxs[0]])}”. Draw it on “${w}” (in the dashed box).`];
    if (r.key === s.key) return [true, `✓ ${s.type}: “${w}”`];
    return [false, `That read as ${named(r.key)}. ${GK[s.key].zone === 'through' ? 'Go through the middle of the word' : GK[s.key].zone === 'above' ? 'Keep it just above the word' : 'Keep it just under the word'}, ${s.say.includes('slash') ? 'on a slant' : s.say.match(/left to right|right to left|straight down|straight up/)[0]}.`];
  }
  if (r.kind === 'stop' || r.kind === 'gap|' || r.kind === 'short') return [false, 'That was a line in a gap. Draw it on the word.'];
  return [false, r.wobbly ? 'That was too curvy to read. Draw one quick, straight line.' : 'That wasn’t on a word. Draw it on the word in the dashed box.'];
}
function tutUp() {
  clearTimeout(tut.timer); $('#tutLp').hidden = true; const s = tut.cur; tut.cur = null; if (!s) return;
  const st = tut.steps[tut.i];
  if (st.write && tut.phase === 'write') {           // writing their word: wait for a short pause, then check where it went
    tut.keep.push(s.pts); tutDraw(); clearTimeout(tut.wTimer);
    tut.wTimer = setTimeout(() => {
      const w = tutBoxes()[st.word], all = tut.keep.slice(1).flat(), b = all.length ? bbox(all) : null, cy = b ? b.y + b.h / 2 : 0;
      if (b && cy < w.y + 4 && cy > w.y - 60 && b.x < w.x + w.w + 50 && b.x + b.w > w.x - 50) {
        tut.done++; tut.phase = 'stroke';
        tutFeedback(`✓ Substituted, with their word written above “${clean(TUT_WORDS[st.word])}”.` + (tut.done >= TUT_REPS ? ' — that’s 3. Next stroke when you’re ready.' : ' Again!'), 'ok');
        tutDots(); setTimeout(() => { if (tut && tut.phase === 'stroke') { tut.keep = []; tutDraw(); } }, 900);
      } else { tut.keep = tut.keep.slice(0, 1); tutDraw(); tutFeedback('✗ Write it in the dashed space just above the word, so it sits over the word they got wrong.', 'no'); }
    }, 1000);
    return;
  }
  const [ok, msg] = tutJudge(tutRead(s));
  if (ok && st.write) { tut.phase = 'write'; tut.keep = [s.pts]; tutDraw();
    tutFeedback(`✓ Slash. Now write “${TUT_SAID[st.word]}” in the dashed space above “${clean(TUT_WORDS[st.word])}”.`, 'ok'); return; }
  if (ok && st.kind === 'long') { const el = $(`#tutPassage .w[data-idx="${st.word}"]`); if (el) { el.classList.add('m', 'so'); el.querySelector('.wt').textContent = soundOut(TUT_WORDS[st.word]);
    setTimeout(() => { if (el.isConnected) { el.classList.remove('m', 'so'); el.querySelector('.wt').textContent = TUT_WORDS[st.word]; } }, 1200); } }
  if (ok) { tut.done++; if (tut.steps[tut.i].kind === 'scribble') { const m = $('#tutPassage .w.m'); if (m) { m.classList.remove('m'); setTimeout(() => m.classList.add('m'), 900); } } }
  tutFeedback(ok ? msg + (tut.done >= TUT_REPS ? ' — that’s 3. Next stroke when you’re ready.' : ' Again!') : '✗ ' + msg, ok ? 'ok' : 'no');
  tutDots(); tutDraw([s.pts]); setTimeout(() => { if (!tut.cur) tutDraw(); }, 700);
}
$('#tutCv').addEventListener('pointerdown', e => {
  if (!tut) return; e.preventDefault(); $('#tutCv').setPointerCapture(e.pointerId);
  const r = tutStage().getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() };
  tut.cur = { pts: [p] }; clearTimeout(tut.timer);
  const w = tut.phase !== 'write' && tutBoxes().find(b => inBox(p, b, 2));
  clearTimeout(tut.wTimer);
  if (w) { const d = $('#tutLp'); d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; d.hidden = false; d.classList.remove('go'); requestAnimationFrame(() => d.classList.add('go'));
    tut.timer = setTimeout(() => { if (tut.cur && plen(tut.cur.pts) < 8) { tut.cur.long = true; tut.cur.longIdx = w.idx; tutUp(); } }, 550); }
});
$('#tutCv').addEventListener('pointermove', e => {
  if (!tut || !tut.cur) return; const r = tutStage().getBoundingClientRect();
  for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) tut.cur.pts.push({ x: ev.clientX - r.left, y: ev.clientY - r.top, t: performance.now() });
  if (plen(tut.cur.pts) >= 8) { clearTimeout(tut.timer); $('#tutLp').hidden = true; }
  tutDraw();
});
$('#tutCv').addEventListener('pointerup', () => tut && tutUp());
$('#tutCv').addEventListener('pointercancel', () => { if (tut) { tut.cur = null; tutDraw(); } });
$('#tutCv').addEventListener('contextmenu', e => e.preventDefault());
$('#tutNext').onclick = () => { if (tut.i < tut.steps.length - 1) { tut.i++; tutShow(); } else $('#dlgTut').close(); };
$('#tutPrev').onclick = () => { if (tut.i > 0) { tut.i--; tutShow(); } };
$('#tutClose').onclick = () => $('#dlgTut').close();
$('#dlgTut').addEventListener('close', () => { if (tut) { clearTimeout(tut.timer); clearTimeout(tut.wTimer); } tut = null; });
$('#btnTutorial').onclick = openTutorial;
addEventListener('resize', () => { if (tut) { tutSize(); tutDraw(); } });
