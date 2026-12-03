/* Reading check · summary.js — the Summaries view (stage 3: one student).
   Everything comes from the connected folder, nothing is stored here:
     <Name> - readings.csv            one row per reading (difficulty, accuracy, WCPM, recording path…)
     each reading's - words.csv       every word's marks (for the mark and word-list breakdown)
     each reading's recording / sheet (play all; open the sheet)
     <Name> - word lists.csv          known / learning words
   Charts are hand-drawn SVG: one measure per chart, a hover/focus tooltip on every point, a table view below.
   Loaded in order by assess/index.html (after session.js). */
const BAND_COL = { Easy: '#0aac23', Instructional: '#fbb315', Hard: '#dc3c3d' };       // status colours, always with the word
const BAND_ICON = { Easy: '✓', Instructional: '●', Hard: '▲' };
let sumData = null, playIdx = -1, playAll = false, sumAudioUrl = null;

/* ---------- switching between Record and Summaries ---------- */
function showView(v) {
  if (v === 'sum' && t0 !== null && tEnd === null) { say('Finish the reading first.'); return; }
  for (const b of document.querySelectorAll('.views [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
  $('.grid').hidden = v === 'sum'; $('#sumView').hidden = v !== 'sum';
  if (v === 'sum') openSummaries(); else stopPlay();
}
for (const b of document.querySelectorAll('.views [data-view]')) b.onclick = () => showView(b.dataset.view);

function openSummaries() {
  if (!root) { $('#sumBody').innerHTML = `<div class="card"><p>Summaries are made from the readings saved in your folder.</p><button class="btn pri" id="sumConnect">📁 Connect folder</button></div>`;
    $('#sumConnect').onclick = () => { showView('record'); $('#btnFolder').click(); }; $('#sumStudent').innerHTML = ''; return; }
  const keep = (res ? res.student : $('#student').value) || $('#sumStudent').value, by = {};      // the student chosen on the Record side first
  for (const st of roster) (by[st.cls || 'No class'] = by[st.cls || 'No class'] || []).push(st);
  $('#sumStudent').innerHTML = '<option value="">Choose a student…</option>' + Object.keys(by).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map(c => `<optgroup label="${esc(c)}">${by[c].map(st => `<option value="${esc(st.name)}">${esc(st.name)}</option>`).join('')}</optgroup>`).join('');
  $('#sumStudent').value = roster.some(x => x.name === keep) ? keep : '';
  if ($('#sumStudent').value) loadSummary($('#sumStudent').value);
  else $('#sumBody').innerHTML = '<p class="note">Choose a student to see their summary.</p>';
}
$('#sumStudent').addEventListener('change', () => { stopPlay(); if ($('#sumStudent').value) loadSummary($('#sumStudent').value); });
$('#sumPrint').onclick = () => { document.body.classList.add('printSum'); for (const d of document.querySelectorAll('.wlSum details')) d.open = true; print(); };
addEventListener('afterprint', () => document.body.classList.remove('printSum'));

/* ---------- reading the student's data ---------- */
const auDate = s => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? new Date(+m[3], m[2] - 1, +m[1]) : null; };
const num = v => { const f = parseFloat(v); return isFinite(f) ? f : null; };
async function fileIn(dir, path) {            // "folder/file.mp3" or "file.mp3" inside a student folder
  try { let d = dir; const parts = path.split('/'); const f = parts.pop(); for (const x of parts) d = await d.getDirectoryHandle(x); return await (await d.getFileHandle(f)).getFile(); }
  catch { return null; }
}
async function loadSummary(name) {
  $('#sumBody').innerHTML = '<p class="note">Reading the folder…</p>';
  try {
    const sDir = await (await root.getDirectoryHandle(STUDENTS)).getDirectoryHandle(safeName(name));
    const rows = parseCsv(await readText(sDir, `${safeName(name)} - readings.csv`) || '');
    const h = rows[0] || [], get = (r, k) => { const i = h.indexOf(k); return i < 0 ? '' : (r[i] ?? ''); };
    const reads = rows.slice(1).filter(r => r.some(Boolean)).map(r => {
      const id = get(r, 'Reading ID'), ts = /^R[0-9A-Z]+$/.test(id) ? parseInt(id.slice(1), 36) : null;
      const rec = get(r, 'Recording'), base = rec ? rec.replace(/\.(mp3|webm|m4a)$/i, '') : '';
      const day = auDate(get(r, 'Date'));
      return { id, when: ts && isFinite(ts) ? new Date(ts) : day, date: get(r, 'Date'), term: get(r, 'Term'), week: get(r, 'Week'), passage: get(r, 'Passage'),
        label: get(r, 'Level'), scheme: get(r, 'Scheme'), diff: num(get(r, 'Difficulty (1-100)') || get(r, 'Level number')),
        acc: num(get(r, 'Accuracy %')), band: get(r, 'Band'), wcpm: num(get(r, 'WCPM')), sc: get(r, 'SC rate'), errors: num(get(r, 'Errors')),
        expr: get(r, 'Expression (1-4)'), note: get(r, 'Note'), rec, base };
    }).filter(x => x.when).sort((a, b) => a.when - b.when);
    // the word-by-word files: every mark, and errors on list words
    const marks = {}, listErr = {};
    for (const x of reads) {
      if (!x.base) continue;
      const f = await fileIn(sDir, x.base + ' - words.csv'); if (!f) continue;
      const w = parseCsv(await f.text()), wh = w[0] || [], cM = wh.indexOf('Marks'), cL = wh.indexOf('List'), cR = wh.indexOf('Result');
      for (const r of w.slice(1)) {
        for (const t of String(r[cM] || '').split(';').map(s => s.trim()).filter(Boolean)) marks[t] = (marks[t] || 0) + 1;
        if (r[cL] && r[cR] === 'Error') listErr[r[cL]] = (listErr[r[cL]] || 0) + 1;
      }
    }
    const lists = await loadStuLists(name, true);
    sumData = { name, sDir, reads, marks, listErr, lists, st: roster.find(x => x.name === name) || {} };
    renderSummary();
  } catch (e) { console.warn(e); $('#sumBody').innerHTML = `<p class="note">No readings saved for ${esc(name)} yet.</p>`; }
}

/* ---------- the page ---------- */
const fmtDate = d => d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
function renderSummary() {
  const D = sumData, R = D.reads, z = R[R.length - 1], a = R[0];
  if (!R.length) { $('#sumBody').innerHTML = `<h2>${esc(D.name)}</h2><p class="note">No readings saved yet.</p>` + wordListsHtml(); return; }
  const tile = (k, v, sub = '') => `<div class="tile"><span>${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const change = (k, unit = '') => { const f = R.find(x => x[k] != null), l = [...R].reverse().find(x => x[k] != null); if (!f || !l || f === l) return '';
    const d = Math.round((l[k] - f[k]) * 10) / 10; return `${d > 0 ? '+' : ''}${d}${unit} since first`; };
  const lvl = x => [x.scheme, x.label].filter(Boolean).join(' ') || (x.diff ? 'difficulty ' + x.diff : '–');
  $('#sumBody').innerHTML = `
    <div class="sumHead"><h2>${esc(D.name)}</h2><span class="note">${esc(D.st.cls || '')}${(D.st.groups || []).length ? ' · ' + D.st.groups.map(esc).join(' · ') : ''} · ${R.length} reading${R.length === 1 ? '' : 's'}, ${fmtDate(a.when)} – ${fmtDate(z.when)}</span></div>
    <div class="tiles">${tile('Latest difficulty', z.diff ?? '–', esc(lvl(z)))}${tile('Latest accuracy', z.acc != null ? z.acc + '%' : '–', esc(z.band || ''))}${tile('Latest WCPM', z.wcpm ?? '–', change('wcpm'))}${tile('Accuracy change', change('acc', ' pts').split(' ')[0] || '–', 'since first reading')}</div>
    <section class="card sumCard"><h3>Difficulty over time</h3><div class="chart" id="chDiff"></div>
      <div class="legend" aria-label="Accuracy band">${Object.keys(BAND_COL).map(b => `<span><i class="dot" style="background:${BAND_COL[b]}"></i>${BAND_ICON[b]} ${b}</span>`).join('')}<span class="note">Each dot is a reading, coloured by how accurately it was read.</span></div></section>
    <div class="sumTwo">
      <section class="card sumCard"><h3>Accuracy %</h3><div class="chart sm" id="chAcc"></div></section>
      <section class="card sumCard"><h3>Words correct per minute</h3><div class="chart sm" id="chWcpm"></div></section>
    </div>
    <section class="card sumCard"><h3>Recordings</h3>
      <div class="player"><button class="btn pri" id="plAll">▶ Play all</button><button class="btn" id="plPrev" aria-label="Previous">⏮</button><button class="btn" id="plPause">❚❚ Pause</button><button class="btn" id="plNext" aria-label="Next">⏭</button>
        <span id="plNow" class="note" role="status"></span></div>
      <audio id="sumAudio" controls preload="none"></audio>
      <div class="tblWrap"><table class="yg sumTbl"><thead><tr><th></th><th>Date</th><th>Term</th><th>Passage</th><th>Level</th><th>Difficulty</th><th>Accuracy</th><th>WCPM</th><th>SC rate</th><th>Expr.</th><th>Note</th><th>Sheet</th></tr></thead><tbody>
      ${[...R].reverse().map(x => { const i = R.indexOf(x); return `<tr data-ri="${i}"><td>${x.rec ? `<button class="btn sm" data-play="${i}" aria-label="Play ${esc(fmtDate(x.when))}">▶</button>` : ''}</td><td>${esc(x.date)}</td><td>T${esc(x.term)} W${esc(x.week)}</td><td>${esc(x.passage)}</td><td>${esc([x.scheme, x.label].filter(Boolean).join(' '))}</td><td>${x.diff ?? '–'}</td>
        <td>${x.acc != null ? `${x.acc}% <span class="bandTag" style="--b:${BAND_COL[x.band] || '#888'}">${BAND_ICON[x.band] || ''} ${esc(x.band)}</span>` : '–'}</td><td>${x.wcpm ?? '–'}</td><td>${esc(x.sc)}</td><td>${esc(x.expr)}</td><td>${esc(x.note)}</td><td>${x.base ? `<button class="btn sm" data-sheet="${i}">Open</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div></section>
    <div class="sumTwo">
      <section class="card sumCard"><h3>Marks across all readings</h3>${marksHtml()}</section>
      <section class="card sumCard"><h3>Word lists</h3>${wordListsHtml()}</section>
    </div>`;
  const pts = (k) => R.filter(x => x[k] != null).map(x => ({ x: x.when, y: x[k], r: x }));
  lineChart($('#chDiff'), pts('diff'), { min: 1, max: 100, pad: 6, colourBy: true, unit: '', name: 'Difficulty' });
  lineChart($('#chAcc'), pts('acc'), { min: 0, max: 100, lo: 50, refs: [[95, 'Easy 95%'], [90, 'Instructional 90%']], unit: '%', name: 'Accuracy' });
  lineChart($('#chWcpm'), pts('wcpm'), { min: 0, unit: '', name: 'WCPM' });
  const without = R.filter(x => x.diff == null).length;
  if (without) $('#chDiff').insertAdjacentHTML('afterend', `<p class="note">${without} reading${without === 1 ? ' has' : 's have'} no difficulty yet (set it in ＋ Passages › Difficulty ladder; earlier readings keep the value they were saved with).</p>`);
}
function marksHtml() {
  const D = sumData, ks = TYPES.filter(t => D.marks[t]);
  if (!ks.length) return '<p class="note">No marks recorded yet.</p>';
  const mx = Math.max(...ks.map(t => D.marks[t]));
  const bars = ks.sort((a, b) => D.marks[b] - D.marks[a]).map(t => `<div class="hbar" tabindex="0" title="${esc(t)}: ${D.marks[t]}"><span class="hl">${esc(t)}</span><span class="ht"><i style="width:${(D.marks[t] / mx * 100).toFixed(1)}%;background:var(${VAR[t]})"></i></span><b>${D.marks[t]}</b></div>`).join('');
  const le = Object.keys(D.listErr);
  return bars + (le.length ? `<p class="note" style="margin-top:10px">Errors on list words: ${le.map(l => `<b>${esc(l)}</b> ${D.listErr[l]}`).join(' · ')}</p>` : '');
}
function wordListsHtml() {
  const L = sumData.lists;
  if (!L.length) return '<p class="note">No word lists of their own. Add them with Word lists next to the student picker.</p>';
  return L.map(l => { const k = l.words.filter(x => x.known), pct = l.words.length ? Math.round(k.length / l.words.length * 100) : 0;
    return `<div class="wlSum"><div class="dwHead"><i class="ldot" style="background:${esc(l.colour)}"></i><b>${esc(l.name)}</b><span class="note">${k.length} of ${l.words.length} known (${pct}%)</span></div>
      <div class="prog" role="img" aria-label="${pct}% known"><i style="width:${pct}%"></i></div>
      <details><summary>Show the words</summary><div class="chips">${[...k.sort((a, b) => (auDate(a.changed) || 0) - (auDate(b.changed) || 0)), ...l.words.filter(x => !x.known)]
        .map(x => `<span class="wchip${x.known ? ' known' : ''}" title="${x.known ? 'Known since ' + esc(x.changed || '?') : 'Learning'}">${x.known ? '✓ ' : ''}${esc(x.w)}${x.known && x.changed ? ` <small>${esc(x.changed.slice(0, 5))}</small>` : ''}</span>`).join('')}</div></details></div>`; }).join('');
}

/* ---------- a small line chart: one measure, dates along the bottom ---------- */
function lineChart(el, pts, o) {
  if (!pts.length) { el.innerHTML = '<p class="note">Nothing to show yet.</p>'; return; }
  const W = el.clientWidth || 640, H = o.colourBy ? 260 : 190, m = { l: 40, r: 16, t: 14, b: 30 };
  const ys = pts.map(p => p.y); let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (o.lo != null) y0 = Math.min(y0, o.lo);
  const pad = o.pad ?? Math.max(2, (y1 - y0) * 0.15);
  y0 = Math.max(o.min ?? -Infinity, Math.floor(y0 - pad)); y1 = Math.min(o.max ?? Infinity, Math.ceil(y1 + pad)); if (y1 === y0) y1 = y0 + 1;
  const xs = pts.map(p => +p.x), x0 = Math.min(...xs), x1 = Math.max(...xs), span = x1 - x0 || 864e5;
  const X = t => m.l + (pts.length === 1 ? (W - m.l - m.r) / 2 : (t - x0) / span * (W - m.l - m.r)), Y = v => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
  const ticks = niceTicks(y0, y1, 4), dTicks = dateTicks(x0, x1, Math.max(2, Math.floor((W - 60) / 110)));
  const line = pts.length > 1 ? `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + X(+p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ')}" fill="none" stroke="var(--series)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '';
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(o.name)} over time, ${pts.length} readings">
    ${ticks.map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${m.l - 6}" y="${Y(t) + 4}" class="ax" text-anchor="end">${t}${o.unit}</text>`).join('')}
    ${(o.refs || []).filter(r => r[0] >= y0 && r[0] <= y1).map((r, k) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(r[0])}" y2="${Y(r[0])}" class="ref"/><text x="${m.l + 6}" y="${Y(r[0]) + (k ? 13 : -4)}" class="ax refl">${r[1]}</text>`).join('')}
    ${dTicks.map(t => `<text x="${X(t)}" y="${H - 8}" class="ax" text-anchor="middle">${new Date(t).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}</text>`).join('')}
    ${line}
    <line class="cross" y1="${m.t}" y2="${H - m.b}" x1="0" x2="0" visibility="hidden"/>
    ${pts.map((p, i) => `<circle cx="${X(+p.x)}" cy="${Y(p.y)}" r="5.5" fill="${o.colourBy ? BAND_COL[p.r.band] || 'var(--series)' : 'var(--series)'}" stroke="var(--card)" stroke-width="2" class="pt" data-i="${i}" tabindex="0"/>`).join('')}
  </svg><div class="tip" hidden></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), cross = el.querySelector('.cross');
  const show = i => { const p = pts[i], r = p.r, cx = X(+p.x), cy = Y(p.y);
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
    tip.replaceChildren();
    const strong = document.createElement('b'); strong.textContent = `${o.name}: ${p.y}${o.unit}`; tip.append(strong);
    for (const t of [fmtDate(r.when) + ` · T${r.term} W${r.week}`, r.passage + (r.label ? ` (${[r.scheme, r.label].filter(Boolean).join(' ')})` : ''), r.acc != null ? `${BAND_ICON[r.band] || ''} ${r.acc}% ${r.band}${r.wcpm != null ? ` · ${r.wcpm} WCPM` : ''}` : ''].filter(Boolean)) {
      const d = document.createElement('div'); d.textContent = t; tip.append(d); }
    tip.hidden = false; const bw = el.clientWidth, tw = tip.offsetWidth; tip.style.left = Math.min(bw - tw - 4, Math.max(4, cx / W * bw - tw / 2)) + 'px'; tip.style.top = Math.max(0, cy - tip.offsetHeight - 14) + 'px'; };
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W;
    let best = 0; pts.forEach((p, i) => { if (Math.abs(X(+p.x) - x) < Math.abs(X(+pts[best].x) - x)) best = i; }); show(best); });
  svg.addEventListener('pointerleave', hide);
  for (const c of svg.querySelectorAll('.pt')) { c.addEventListener('focus', () => show(+c.dataset.i)); c.addEventListener('blur', hide); }
}
function niceTicks(a, b, n) {
  const step0 = (b - a) / n, mag = 10 ** Math.floor(Math.log10(step0)), step = [1, 2, 5, 10].map(k => k * mag).find(s => s >= step0) || mag * 10;
  const out = []; for (let t = Math.ceil(a / step) * step; t <= b + 1e-9; t += step) out.push(Math.round(t * 100) / 100); return out;
}
function dateTicks(a, b, n) {
  if (a === b) return [a];
  const out = []; for (let i = 0; i < n; i++) out.push(a + (b - a) * i / (n - 1)); return out;
}

/* ---------- recordings: play one, or play all in date order ---------- */
async function playAt(i) {
  const D = sumData; if (!D) return;
  while (i < D.reads.length && !D.reads[i].rec) i++;
  if (i < 0 || i >= D.reads.length) { stopPlay(); $('#plNow').textContent = playAll ? '✓ Played every recording.' : ''; playAll = false; return; }
  const x = D.reads[i], f = await fileIn(D.sDir, x.rec);
  if (!f) { $('#plNow').textContent = `Couldn’t find the recording for ${x.date}.`; if (playAll) return playAt(i + 1); return; }
  if (sumAudioUrl) URL.revokeObjectURL(sumAudioUrl); sumAudioUrl = URL.createObjectURL(f);
  const a = $('#sumAudio'); a.src = sumAudioUrl; playIdx = i;
  for (const tr of document.querySelectorAll('.sumTbl tr[data-ri]')) tr.classList.toggle('playing', +tr.dataset.ri === i);
  const row = document.querySelector(`.sumTbl tr[data-ri="${i}"]`); if (row) row.scrollIntoView({ block: 'nearest' });
  const n = D.reads.filter(r => r.rec).length, k = D.reads.slice(0, i + 1).filter(r => r.rec).length;
  $('#plNow').textContent = `${playAll ? `Playing ${k} of ${n}: ` : 'Playing: '}${fmtDate(x.when)} · ${x.passage}`;
  try { await a.play(); } catch { }
}
function stopPlay() { const a = $('#sumAudio'); if (a) a.pause(); playIdx = -1; for (const tr of document.querySelectorAll('.sumTbl tr.playing')) tr.classList.remove('playing'); }
$('#sumBody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.play) { playAll = false; playAt(+b.dataset.play); }
  else if (b.id === 'plAll') { playAll = true; playAt(0); }
  else if (b.id === 'plNext') playAt(playIdx + 1);
  else if (b.id === 'plPrev') { let i = playIdx - 1; while (i > 0 && !sumData.reads[i].rec) i--; playAt(Math.max(0, i)); }
  else if (b.id === 'plPause') { const a = $('#sumAudio'); if (a.paused) a.play().catch(() => { }); else a.pause(); }
  else if (b.dataset.sheet) {
    const x = sumData.reads[+b.dataset.sheet];
    const f = await fileIn(sumData.sDir, x.base + ' - sheet.pdf') || await fileIn(sumData.sDir, x.base + ' - sheet.html');
    if (!f) { $('#plNow').textContent = 'Couldn’t find that sheet.'; return; }
    window.open(URL.createObjectURL(/\.pdf$/i.test(f.name) ? new Blob([f], { type: 'application/pdf' }) : new Blob([await f.text()], { type: 'text/html' })), '_blank');
  }
});
document.addEventListener('ended', e => { if (e.target.id === 'sumAudio' && playAll) playAt(playIdx + 1); }, true);
document.addEventListener('play', e => { if (e.target.id === 'sumAudio') $('#plPause') && ($('#plPause').textContent = '❚❚ Pause'); }, true);
document.addEventListener('pause', e => { if (e.target.id === 'sumAudio') $('#plPause') && ($('#plPause').textContent = '▶ Resume'); }, true);
