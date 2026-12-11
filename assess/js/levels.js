/* Reading check · levels.js — the Difficulty ladder: putting passages on one shared difficulty scale (1–100),
   and the expected-progress markers (e.g. "Y2 T3": by the end of Year 2 Term 3, students should read at that difficulty).
     Passages        a card for each passage on its rung; tap a card then tap a number (or drag it, ▲▼, arrow keys).
                     The difficulty is saved in the passage's own file (Difficulty: 32). Passages can share a number.
     Expectations    Expectations.csv (School year, Term, Difficulty): markers on the right of the ladder, placed the same way.
   Below the ladder, a table compares passages using the readings so far.
   Loaded in order by assess/index.html (after library.js). */
let ladderDrag = null;
// rewrite one passage's file with a new difficulty (its text, label, edition and graphemes unchanged)
async function setDifficulty(p, num) {
  const d = await root.getDirectoryHandle(PASS_DIR, { create: true });
  await writeFile(d, p.file, passTxt({ ...p, num }));
  p.num = num; p.level = levelName(p);
}

/* ---------- expected progress: markers such as "Y2 T3" (by the end of Year 2 Term 3, read at this difficulty) ---------- */
const EXP_FILE = 'Expectations.csv';
let expectations = [];        // { year: 'K' | '1'…'6', term: 1–4, num: 1–100 }
const yLabel = y => y === 'K' ? 'K' : 'Y' + y;
const expName = e => `${yLabel(e.year)} T${e.term}`;
const expKey = (y, t) => { const i = yearIndex(y); return i == null || !t ? null : i * 4 + (+t - 1); };
async function loadExpectations() {
  expectations = [];
  if (!root) return expectations;
  try {
    const rows = parseCsv(await readText(root, EXP_FILE) || ''), h = (rows[0] || []).map(x => x.trim().toLowerCase());
    const cy = h.findIndex(x => x.includes('year')), ct = h.findIndex(x => x.startsWith('term')), cd = h.findIndex(x => x.startsWith('difficulty'));
    for (const r of rows.slice(1)) { const y = normYear(r[cy]), t = parseInt(r[ct], 10);
      if (yearIndex(y) != null && t >= 1 && t <= 4 && isDiff(r[cd])) expectations.push({ year: y, term: t, num: +r[cd] }); }
  } catch (e) { console.warn(e); }
  return expectations;
}
async function saveExpectations() {
  const list = [...expectations].sort((a, b) => expKey(a.year, a.term) - expKey(b.year, b.term));
  await writeFile(root, EXP_FILE, csvFile([['School year', 'Term', 'Difficulty'], ...list.map(e => [e.year, e.term, e.num])]));
}
// the expected difficulty for a school year and term: a marker's number, or evenly between the markers either side
function expected(year, term) {
  const k = expKey(year, term); if (k == null || !expectations.length) return null;
  const m = expectations.map(e => ({ k: expKey(e.year, e.term), n: e.num })).sort((a, b) => a.k - b.k);
  const hit = m.find(x => x.k === k); if (hit) return hit.n;
  const lo = [...m].reverse().find(x => x.k < k), hi = m.find(x => x.k > k);
  return lo && hi ? Math.round((lo.n + (hi.n - lo.n) * (k - lo.k) / (hi.k - lo.k)) * 10) / 10 : null;
}

/* ---------- Difficulty ladder tab ---------- */
let readingStats = null;
async function loadReadingStats() {        // per passage: readings, mean accuracy, mean WCPM (from the master)
  readingStats = {};
  if (!root) return;
  try {
    const rows = parseCsv(await readText(root, 'Master - all readings.csv') || ''); if (rows.length < 2) return;
    const h = rows[0], cP = h.indexOf('Passage'), cA = h.indexOf('Accuracy %'), cW = h.indexOf('WCPM');
    for (const r of rows.slice(1)) {
      const k = orcName(r[cP]); if (!k) continue;      // by story name, so a free passage renumbered (L02 → L03) keeps its readings const s = readingStats[k] || (readingStats[k] = { n: 0, acc: [], wcpm: [] }); s.n++;
      const a = parseFloat(r[cA]), w = parseFloat(r[cW]); if (isFinite(a)) s.acc.push(a); if (isFinite(w)) s.wcpm.push(w);
    }
  } catch (e) { console.warn(e); }
}
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
// Everything on the ladder is an item: "p:3" (passage 3) or "e:1" (expectation marker 1)
let expSel = { year: 'K', term: 1 };          // the year and term on the new-marker card (kept between redraws)
const newMarker = () => ({ ...expSel });
const itemOf = k => { if (k === 'new') { const e = newMarker(); return { k, isNew: true, e, num: null, name: expName(e) }; } const [t, i] = k.split(':'); return t === 'p' ? { k, p: PASSAGES[+i], num: PASSAGES[+i].num, name: PASSAGES[+i].title } : { k, e: expectations[+i], num: expectations[+i].num, name: expName(expectations[+i]) }; };
function renderLadder(focusN) {
  const editable = !!root && !passSample, placed = PASSAGES.filter(p => p.num), loose = PASSAGES.filter(p => !p.num);
  $('#dlInfo').innerHTML = !editable ? 'Connect a folder and add your own passages to arrange them.'
    : `${placed.length} of ${PASSAGES.length} passages placed. <b>Tap a card, then tap a number</b> to move it, or drag it (▲▼ for one step). Passages can share a number.`;
  const card = p => { const k = 'p:' + PASSAGES.indexOf(p);
    return `<div class="lcard" data-k="${k}" ${editable ? 'tabindex="0"' : ''}><b>${esc(p.title)}</b>${p.label ? `<span class="note">${esc(p.label)}</span>` : ''}`
      + (editable && p.num ? `<button class="btn sm" data-lmv="${k}" data-d="1" aria-label="Harder">▲</button><button class="btn sm" data-lmv="${k}" data-d="-1" aria-label="Easier">▼</button>` : '') + '</div>'; };
  const mark = e => { const k = 'e:' + expectations.indexOf(e);
    return `<div class="lcard emk" data-k="${k}" tabindex="0" title="Expected by the end of ${e.year === 'K' ? 'Kindergarten' : 'Year ' + e.year} Term ${e.term}">⚑ <b>${expName(e)}</b><button class="btn sm" data-edel="${k}" aria-label="Remove ${expName(e)}">✕</button></div>`; };
  const by = {}, ex = {}; for (const p of placed) (by[p.num] = by[p.num] || []).push(p); for (const e of expectations) (ex[e.num] = ex[e.num] || []).push(e);
  let rungs = ''; for (let n = 100; n >= 1; n--) rungs += `<div class="rung${by[n] ? ' has' : ''}${ex[n] ? ' hasE' : ''}" data-n="${n}"><span class="rn">${n}</span><div class="rc">${(by[n] || []).map(card).join('')}</div><div class="re">${(ex[n] || []).sort((a, b) => expKey(a.year, a.term) - expKey(b.year, b.term)).map(mark).join('')}</div></div>`;
  const bad = expectations.filter(a => expectations.some(b => expKey(b.year, b.term) < expKey(a.year, a.term) && b.num > a.num));
  $('#dlList').innerHTML = (loose.length ? `<div class="tray" data-n="0"><span class="note">Not placed yet: drag onto a number</span><div class="rc">${loose.map(card).join('')}</div></div>` : '')
    + (editable ? `<div class="bar expAdd"><span><b style="color:var(--accent)">Expected progress</b> <span class="note">(right-hand side of the ladder)</span></span>
        <select id="expYear" aria-label="School year">${['K', '1', '2', '3', '4', '5', '6'].map(y => `<option value="${y}"${y === expSel.year ? ' selected' : ''}>${y === 'K' ? 'Kindergarten' : 'Year ' + y}</option>`).join('')}</select>
        <select id="expTerm" aria-label="Term">${[1, 2, 3, 4].map(t => `<option value="${t}"${t === expSel.term ? ' selected' : ''}>Term ${t}</option>`).join('')}</select>
        <div class="lcard emk newMk" data-k="new" tabindex="0" title="Drag onto a number, or tap it then tap a number">⚑ <b id="expNewName">K T1</b><span class="note">drag onto a number →</span></div></div>` : '')
    + (bad.length ? `<p class="note warnTxt">⚠ ${bad.map(expName).join(', ')} ${bad.length === 1 ? 'is' : 'are'} lower than an earlier marker. Check the order.</p>` : '')
    + `<div class="ladder" id="ladder"><div class="lend">Harder ↑</div>${rungs}<div class="lend">Easier ↓</div></div>` + compareTable();
  $('#dlHelp').innerHTML = `<details class="howExp"><summary><b>How expected progress works</b></summary><ol>
    <li><b>Put passages on the ladder.</b> Passages about as hard as each other go on the same number.</li>
    <li><b>Drag a ⚑ progress marker</b> onto the ladder: choose the year and term, then drag the ⚑ card onto a number (or tap it, then tap a number). For example, e.g. <b>Y1 T4</b> on 20 means “by the end of Year 1 Term 4, a student should read passages at 20”. A marker for the start and end of each year is plenty: in between, the app rises evenly.</li>
    <li><b>Give each student a school year</b> (Students › Add students › School year and groups). The term comes from each reading.</li>
    <li>Then every reading is compared with what was expected that term: <b>on track</b> (within 2), <b>above</b> or <b>below</b>. You see it on the Students page (“vs expected” column and the <i>Below expected</i> filter), on Home under <i>Needs attention</i>, and in Summaries as the dashed <i>Expected</i> line.</li>
  </ol><p class="note">No marker covering a student’s year and term means no comparison for that reading.</p></details>` + 'Each number is a step on one shared difficulty scale: put passages that are about as hard as each other on the same number (saved in each passage’s file). <b>⚑ markers</b> show expected progress, e.g. <b>Y2 T3</b> on 32 means by the end of Year 2 Term 3 a student should read at difficulty 32. Between markers the expectation rises evenly. The summaries draw this as the expected line. Saved in <b>Expectations.csv</b>.';
  ladderPick = null; if ($('#expNewName')) $('#expNewName').textContent = expName(newMarker());
  const nums = [...placed.map(p => p.num), ...expectations.map(e => e.num)].sort((a, b) => a - b);
  centreRung(focusN || (nums.length ? nums[Math.floor(nums.length / 2)] : 50));
}
function compareTable() {
  const list = [...PASSAGES].sort((a, b) => (a.num ?? 999) - (b.num ?? 999) || a.title.localeCompare(b.title));
  const st = p => readingStats && readingStats[orcName(p.title)] || { n: 0, acc: [], wcpm: [] };
  // flag a passage (3+ readings) whose average accuracy is 5+ points off its neighbours (within 10 either side)
  const flag = p => {
    const s = st(p), a = mean(s.acc); if (!p.num || s.acc.length < 3 || a == null) return '';
    const nb = PASSAGES.filter(q => q !== p && q.num && Math.abs(q.num - p.num) <= 10 && st(q).acc.length >= 3); if (!nb.length) return '';
    const exp = mean(nb.map(q => mean(st(q).acc) - (p.num - q.num) * 0.3));   // a little lower accuracy expected per step up
    return a - exp >= 5 ? '<span class="flag easy" title="Readers do better on this than on passages near its number">Seems easier</span>'
      : exp - a >= 5 ? '<span class="flag hard" title="Readers do worse on this than on passages near its number">Seems harder</span>' : '';
  };
  return `<details class="cmp" open><summary>Compare passages (from the readings so far)</summary><div class="cmpWrap"><table class="yg"><thead><tr><th>Difficulty</th><th>Passage</th><th>Label</th><th>Words</th><th>Readings</th><th>Avg accuracy</th><th>Avg WCPM</th><th></th></tr></thead><tbody>${list.map(p => {
    const s = st(p), a = mean(s.acc), w = mean(s.wcpm);
    return `<tr><td>${p.num ?? '–'}</td><td>${esc(p.title)}</td><td>${esc(p.label || '–')}</td><td>${p.text.split(' ').length}</td><td>${s.n}</td><td>${a == null ? '–' : a.toFixed(0) + '%'}</td><td>${w == null ? '–' : w.toFixed(0)}</td><td>${flag(p)}</td></tr>`;
  }).join('')}</tbody></table></div><p class="note">“Seems easier/harder” appears once a passage has 3+ readings and its average accuracy is well above or below passages near its number. Worth a look; you decide.</p></details>`;
}
// put an item on a rung, then show it there (the ladder centres on that rung and the card flashes)
async function moveItem(k, n) {
  const it = itemOf(k); n = Math.max(1, Math.min(100, n)); if (it.num === n) { centreRung(n); return; }
  if (it.p) {        // a passage with readings: the teacher chooses what happens to them first (Ev, 11 Dec 2026)
    const from = it.p.num, choice = await passageMoveChoice(it.p, n); if (choice === null) { renderLadder(from); return; }
    try { await setDifficulty(it.p, n); setPassages([...PASSAGES]); }
    catch (e) { console.warn(e); $('#dlMsg').textContent = 'Couldn’t save. Is the file open in another program?'; return; }
    const done = await applyMoveChoice(it.p.title, n, choice);
    $('#dlMsg').textContent = `✓ ${it.name}: difficulty ${n}.${done}`; renderLadder(n);
    const c = document.querySelector(`.lcard[data-k="${k}"]`); if (c) { c.classList.add('moved'); setTimeout(() => c.classList.remove('moved'), 1600); } return;
  }
  if (it.isNew) {        // a new progress marker (or the same year and term moved, so there's never two)
    let i = expectations.findIndex(e => e.year === it.e.year && e.term === it.e.term);
    if (i < 0) { expectations.push({ ...it.e, num: n }); i = expectations.length - 1; } else expectations[i].num = n;
    try { await saveExpectations(); } catch (e) { console.warn(e); $('#dlMsg').textContent = 'Couldn’t save. Is Expectations.csv open in another program?'; return; }
    $('#dlMsg').textContent = `✓ ⚑ ${it.name} expected at ${n}`; renderLadder(n); k = 'e:' + i;
    const c = document.querySelector(`.lcard[data-k="${k}"]`); if (c) { c.classList.add('moved'); setTimeout(() => c.classList.remove('moved'), 1600); } return;
  }
  try {
    if (it.p) { await setDifficulty(it.p, n); setPassages([...PASSAGES]); }
    else { it.e.num = n; await saveExpectations(); }
    $('#dlMsg').textContent = `✓ ${it.name}: ${it.p ? 'difficulty' : 'expected at'} ${n}`;
  } catch (e) { console.warn(e); $('#dlMsg').textContent = 'Couldn’t save. Is the file open in another program?'; return; }
  renderLadder(n);
  const c = document.querySelector(`.lcard[data-k="${k}"]`); if (c) { c.classList.add('moved'); setTimeout(() => c.classList.remove('moved'), 1600); }
}
/* ---------- readings of a passage that moves (Ev, 11 Dec 2026) ----------
   Each reading's row in readings.csv saves the passage's difficulty. When a passage with readings moves (ladder, ▲▼, or its
   Difficulty in the edit form) the teacher chooses:
     Update  their readings' difficulty is changed in the files too (the number when read is kept in "Difficulty when read")
     Keep    their readings stay at the old number everywhere ("Follows ladder" = No); only new readings use the new one
   A rename changes the Passage column of every reading of it. A passage moved outside the app (its file edited) updates
   the readings that follow the ladder without asking (syncReadingsToLadder, when the passages are read). */
const FOLLOW = 'Follows ladder', WHEN_READ = 'Difficulty when read';
const followsLadder = v => !/^\s*n/i.test(String(v ?? ''));
const sameStory = (a, b) => !!a && !!b && (String(a).trim() === String(b).trim() || orcName(String(a).trim()) === orcName(String(b).trim()));
let moveChoices = {};      // passage title -> the choice made while the Passages window is open (▲▼ asks once)
$('#dlgLibrary').addEventListener('close', () => { moveChoices = {}; });
// every child's readings.csv in turn: fn(folder name, folder, file name)
async function eachReadingsFile(label, fn) {
  let sd; try { sd = await root.getDirectoryHandle(STUDENTS); } catch { return; }
  const ds = []; for await (const [name, e] of sd.entries()) if (e.kind === 'directory') ds.push([name, e]);
  const job = label ? busyStart(label, ds.length) : null;
  try { for (const [name, e] of ds) { if (job) job.step(`${name} - readings.csv`); await fn(name, e, `${name} - readings.csv`); } } finally { if (job) job.done(); }
}
const diffCol = h => h.includes('Difficulty (1-100)') || !h.includes('Level number') ? 'Difficulty (1-100)' : 'Level number';
// rewrite the rows of one passage's readings: fn(row as {column: value}, difficulty column) returns true if it changed the row
async function rewriteReadingsOf(match, fn, label = 'Updating readings') {
  let n = 0; const kids = new Set();
  await eachReadingsFile(label, async (name, dir, f) => {
    await oneAtATime('readings:' + name.toLowerCase(), async () => {
      const rows = parseCsv(await readText(dir, f) || ''); if (rows.length < 2) return;
      const h = [...rows[0]], dk = diffCol(h); let ch = false;
      const body = rows.slice(1).map(r => { const o = {}; h.forEach((k, i) => o[k] = r[i] ?? '');
        if (r.some(Boolean) && match(o) && fn(o, dk)) { ch = true; n++; kids.add(name); } return o; });
      if (!ch) return;
      for (const o of body) for (const k of Object.keys(o)) if (!h.includes(k)) h.push(k);
      await writeFile(dir, f, csvFile([h, ...body.map(o => h.map(k => o[k] ?? ''))]));
    });
  });
  return { n, kids: kids.size };
}
async function countReadingsOf(title) {
  const c = { follow: 0, kept: 0, kids: new Set() };
  await eachReadingsFile('Checking readings of this passage', async (name, dir, f) => {
    const rows = parseCsv(await readText(dir, f) || ''), h = rows[0] || [], ip = h.indexOf('Passage'), iF = h.indexOf(FOLLOW);
    if (ip >= 0) for (const r of rows.slice(1)) if (sameStory(r[ip], title)) { if (iF >= 0 && !followsLadder(r[iF])) c.kept++; else { c.follow++; c.kids.add(name); } }
  });
  return c;
}
// null = cancel; '' = nothing to ask (no readings follow it, or no folder); 'update' or 'keep'
async function passageMoveChoice(p, to) {
  if (!root || p.num == null || p.num === to) return '';
  if (moveChoices[p.title]) return moveChoices[p.title];
  const c = await countReadingsOf(p.title); if (!c.follow) return '';
  const from = p.num, kids = c.kids.size, rd = c.follow === 1 ? '1 reading' : c.follow + ' readings', by = kids === 1 ? '1 child' : kids + ' children';
  $('#dmvT').textContent = `“${p.title}” has ${rd} by ${by}`;
  $('#dmvBody').innerHTML = `<p>Moving it from ${from} to ${to} changes their levels and statuses.</p>
    <p><b>Update their readings to ${to}</b> (recommended): their files change too, so the app and the spreadsheets match. The number when they read it stays in the “${WHEN_READ}” column.</p>
    <p><b>Keep their readings at ${from}</b>: only new readings use ${to}. Choose this if ${from} was right for those children when they read it.</p>
    ${c.kept ? `<p class="note">${c.kept} older reading${c.kept === 1 ? ' is' : 's are'} already kept at ${c.kept === 1 ? 'its' : 'their'} own number and won’t change.</p>` : ''}`;
  $('#dmvUpdate').textContent = `Update their readings to ${to}`; $('#dmvKeep').textContent = `Keep their readings at ${from}`;
  const v = await new Promise(done => {
    const d = $('#dlgMove'), end = x => { d.onclose = null; if (d.open) d.close(); done(x); };
    $('#dmvUpdate').onclick = () => end('update'); $('#dmvKeep').onclick = () => end('keep'); $('#dmvCancel').onclick = () => end(null);
    d.onclose = () => end(null); d.showModal(); $('#dmvUpdate').focus();
  });
  if (v) moveChoices[p.title] = v;
  return v;
}
// after the passage file is saved: change the readings, rebuild the masters, refresh the screens. Returns text for the message.
async function applyMoveChoice(title, to, choice) {
  if (!choice) return '';
  let r;
  try {
    r = await rewriteReadingsOf(o => sameStory(o.Passage, title) && followsLadder(o[FOLLOW]), choice === 'keep'
      ? o => { o[FOLLOW] = 'No'; return true; }
      : (o, dk) => { if (String(o[dk]) === String(to)) return false; if (o[WHEN_READ] === '' || o[WHEN_READ] == null) o[WHEN_READ] = o[dk]; o[dk] = String(to); return true; });
  } catch (e) { console.warn(e); return ' Some readings couldn’t be updated (is a readings file open in Excel?). Close it and move the passage again.'; }
  await afterReadingsChanged();
  return !r.n ? '' : choice === 'keep' ? ` ${r.n} earlier reading${r.n === 1 ? '' : 's'} kept at ${r.n === 1 ? 'its' : 'their'} old number.` : ` ${r.n} reading${r.n === 1 ? '' : 's'} updated.`;
}
async function afterReadingsChanged() {
  try { await rebuildMasters(); } catch (e) { console.warn(e); }
  if (typeof allData !== 'undefined') allData = null;
  if (typeof curView !== 'undefined' && curView === 'sum' && typeof openSummaries === 'function') { if (sumMode === 'one') wantStudent = $('#sumStudent').value; openSummaries(true); }
}
// a passage renamed: every reading of it (kept or not) takes the new name
async function renameReadingsOf(oldTitle, newTitle) {
  if (!root || !oldTitle || !newTitle || oldTitle === newTitle) return 0;
  const r = await rewriteReadingsOf(o => sameStory(o.Passage, oldTitle), o => { o.Passage = newTitle; return true; }, 'Renaming the passage in readings');
  if (r.n) await afterReadingsChanged();
  return r.n;
}
// passages changed outside the app (or while it was closed): readings that follow the ladder take the passage's number
let ladderSyncing = null;
async function syncReadingsToLadder() {
  if (!root || passSample || ladderSyncing) return ladderSyncing;
  const live = (myPass || []).filter(p => p.num != null);
  if (!live.length) return;
  ladderSyncing = (async () => {
    const find = t => live.find(p => p.title === String(t).trim()) || live.find(p => sameStory(p.title, t));
    const r = await rewriteReadingsOf(o => followsLadder(o[FOLLOW]) && !!find(o.Passage), (o, dk) => {
      const p = find(o.Passage), cur = num(o[dk]); if (cur == null || cur === p.num) return false;
      if (o[WHEN_READ] === '' || o[WHEN_READ] == null) o[WHEN_READ] = o[dk]; o[dk] = String(p.num); return true; }, null);
    if (r.n) await afterReadingsChanged();
  })().catch(e => console.warn(e)).finally(() => { ladderSyncing = null; });
  return ladderSyncing;
}
// scroll the ladder (only the ladder, never the window) so rung n is in the middle
function centreRung(n) {
  const lad = $('#ladder'), r = lad && lad.querySelector(`.rung[data-n="${n}"]`); if (!r) return;
  lad.scrollTop = r.offsetTop - lad.clientHeight / 2 + r.offsetHeight / 2;
}
async function ladderClick(b) {
  if (b.dataset.lmv) { const it = itemOf(b.dataset.lmv); await moveItem(b.dataset.lmv, it.num + +b.dataset.d); return true; }
  if (b.dataset.edel) {
    const i = +b.dataset.edel.split(':')[1], nm = expName(expectations[i]);
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Remove?'; b.classList.add('danger'); return true; }
    expectations.splice(i, 1); await saveExpectations(); renderLadder(); $('#dlMsg').textContent = `Removed ${nm}.`; return true;
  }
  return false;
}
// Tap a card or marker to pick it up, then tap a number to put it there. Or drag it (the drag starts once the pen moves).
let ladderPick = null;
function pick(k) {
  ladderPick = k; for (const c of document.querySelectorAll('.lcard')) c.classList.toggle('picked', c.dataset.k === k);
  $('#ladder').classList.toggle('picking', k !== null);
  $('#dlMsg').textContent = k === null ? '' : `Now tap the number to put “${itemOf(k).name}” on (tap it again to cancel).`;
}
$('#dlgLibrary').addEventListener('pointerdown', e => {
  const c = e.target.closest('.lcard'); if (!c || e.target.closest('button') || libTab !== 'd' || !root || passSample) return;
  e.preventDefault();
  ladderDrag = { k: c.dataset.k, c, x0: e.clientX, y0: e.clientY, id: e.pointerId, started: false, over: null };
});
function startDrag(e) {
  const d = ladderDrag, r = d.c.getBoundingClientRect(), ghost = d.c.cloneNode(true);
  ghost.classList.add('ghost'); ghost.classList.remove('picked'); ghost.style.width = r.width + 'px';
  $('#dlgLibrary').append(ghost);       // inside the dialog, so it shows above it
  Object.assign(d, { ghost, dx: d.x0 - r.left, dy: d.y0 - r.top, started: true }); d.c.classList.add('dragging'); pick(null);
}
function moveGhost(e) {
  const d = ladderDrag; if (!d || !d.started) return;
  d.ghost.style.left = (e.clientX - d.dx) + 'px'; d.ghost.style.top = (e.clientY - d.dy) + 'px';
  d.last = e; moveGhostOver(e);
  // near the ladder's top or bottom edge it scrolls, faster the closer you go
  const lad = $('#ladder'); if (!lad) return; const lr = lad.getBoundingClientRect(), zone = 60;
  const inX = e.clientX >= lr.left - 40 && e.clientX <= lr.right + 40;
  d.speed = !inX ? 0 : e.clientY < lr.top + zone ? -Math.min(24, 4 + (lr.top + zone - e.clientY) / 2.5) : e.clientY > lr.bottom - zone ? Math.min(24, 4 + (e.clientY - lr.bottom + zone) / 2.5) : 0;
  if (d.speed && !d.raf) { const tick = () => { const g = ladderDrag; if (!g || !g.speed) { if (g) g.raf = 0; return; }
      lad.scrollTop += g.speed; moveGhostOver(g.last); g.raf = requestAnimationFrame(tick); }; d.raf = requestAnimationFrame(tick); }
}
function moveGhostOver(e) {
  const d = ladderDrag; if (!d || !e) return;
  const el = document.elementFromPoint(e.clientX, e.clientY), rung = el && el.closest(d.k.startsWith('p:') ? '.rung,.tray' : '.rung');
  if (d.over && d.over !== rung) d.over.classList.remove('over');
  d.over = rung; if (rung) rung.classList.add('over');
}
addEventListener('pointermove', e => {
  const d = ladderDrag; if (!d || e.pointerId !== d.id) return; e.preventDefault();
  if (!d.started && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8) startDrag(e);
  moveGhost(e);
}, { passive: false });
addEventListener('pointerup', async e => {
  const d = ladderDrag; if (!d || e.pointerId !== d.id) return;
  ladderDrag = null;
  if (!d.started) { pick(ladderPick === d.k ? null : d.k); return; }      // a tap: pick it up (or put it back)
  d.ghost.remove(); d.c.classList.remove('dragging'); if (d.over) d.over.classList.remove('over');
  const n = d.over && +d.over.dataset.n; if (n) await moveItem(d.k, n);
});
addEventListener('pointercancel', () => { const d = ladderDrag; if (!d) return; ladderDrag = null; if (d.ghost) d.ghost.remove(); d.c.classList.remove('dragging'); if (d.over) d.over.classList.remove('over'); });
// with something picked up, tapping a rung puts it there
$('#dlgLibrary').addEventListener('click', async e => {
  if (libTab !== 'd' || ladderPick === null || e.target.closest('.lcard,button')) return;
  const r = e.target.closest('.rung'); if (!r) return;
  const k = ladderPick; pick(null); await moveItem(k, +r.dataset.n);
});
// the new-marker card shows the year and term chosen
$('#dlgLibrary').addEventListener('change', e => { if (e.target.id === 'expYear' || e.target.id === 'expTerm') { expSel = { year: $('#expYear').value, term: +$('#expTerm').value }; const nm = $('#expNewName'); if (nm) nm.textContent = expName(newMarker()); if (ladderPick === 'new') pick('new'); } });
// keyboard: a focused card or marker moves with the arrow keys
$('#dlgLibrary').addEventListener('keydown', async e => {
  const c = e.target.closest && e.target.closest('.lcard'); if (!c || libTab !== 'd' || !root || passSample) return;
  if (c.dataset.k === 'new') { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(ladderPick === 'new' ? null : 'new'); } return; }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const k = c.dataset.k; await moveItem(k, (itemOf(k).num || 50) + (e.key === 'ArrowUp' ? 1 : -1));
    const again = document.querySelector(`.lcard[data-k="${k}"]`); if (again) again.focus(); }
});
