/* Reading check · summary.js — the Summaries view: One student, or Groups (any groupings, compared).
   Everything comes from the connected folder, nothing is stored here:
     Students.csv                      classes, school years, groups
     <Name> - readings.csv             one row per reading (difficulty, school year at the time, term, accuracy, WCPM, recording…)
     each reading's - words.csv        every word's marks (marks breakdown)        · recording / sheet (play, open)
     <Name> - word lists.csv           known / learning words
     Expectations.csv                  ⚑ markers from the Difficulty ladder → the expected line (expected() in levels.js)
   Charts are hand-drawn SVG: one measure per chart, hover/focus tooltips, a legend, and a table of the same data.
   Loaded in order by assess/index.html (after session.js). */
const BAND_COL = { Easy: '#0aac23', Instructional: '#fbb315', Hard: '#dc3c3d' };       // status colours, always with the word
const BAND_ICON = { Easy: '↑', Instructional: '✓', Hard: '↓' }, BAND_FIT = { Easy: 'Too easy', Instructional: 'Just right', Hard: 'Too hard' };      // saved band → book-fit words (status.js fitOf)
const SERIES = ['#6a4ce2', '#0e9aa7', '#257de0', '#d6559a', '#8c6d1f', '#64748b'];       // fixed order, never cycled past 6; no red, amber or green (those mean a status)
const EXPECT_COL = 'var(--muted)';
let grpInit = false, wantStudent = '', sumMode = 'cls', sumData = null, allData = null, grpSel = [], playIdx = -1, playAll = false, sumAudioUrl = null;

/* ---------- switching between Record and Summaries ---------- */
for (const b of document.querySelectorAll('[data-smode]')) b.onclick = () => { sumMode = b.dataset.smode; stopPlay(); openSummaries(); };

async function openSummaries(force) {
  for (const b of document.querySelectorAll('[data-smode]')) b.setAttribute('aria-selected', String(b.dataset.smode === sumMode));
  $('#sumStudentL').hidden = $('#sumCmpL').hidden = sumMode !== 'one'; $('#sumPick').hidden = sumMode !== 'grp'; $('#sumClassL').hidden = sumMode !== 'cls';
  if (!root) { $('#sumBody').innerHTML = `<div class="card"><p>Summaries are made from the readings saved in your folder.</p><button class="btn pri" id="sumConnect">📁 Connect folder</button></div>`;
    $('#sumConnect').onclick = () => { showView('record'); $('#btnFolder').click(); }; $('#sumStudent').innerHTML = ''; $('#sumPick').innerHTML = ''; return; }
  $('#sumBody').innerHTML = '<p class="note">Reading the folder…</p>';
  await loadExpectations();
  if (!allData || force) { if (typeof yrsCache !== 'undefined') yrsCache = null; allData = await loadEveryone(); folderSig = await readingsSig().catch(() => ''); }
  fillGroupChoices();
  if (sumMode === 'one') {
    const keep = wantStudent || (res ? res.student : $('#student').value) || $('#sumStudent').value, by = {}; wantStudent = '';
    for (const st of roster) (by[st.cls || 'No class'] = by[st.cls || 'No class'] || []).push(st);
    $('#sumStudent').innerHTML = '<option value="">Choose a student…</option>' + Object.keys(by).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      .map(c => `<optgroup label="${esc(c)}">${by[c].map(st => `<option value="${esc(st.name)}">${esc(st.name)}</option>`).join('')}</optgroup>`).join('');
    $('#sumStudent').value = roster.some(x => x.name === keep) ? keep : '';
    if ($('#sumStudent').value) await loadSummary($('#sumStudent').value);
    else $('#sumBody').innerHTML = '<p class="note">Choose a student to see their summary.</p>';
  } else if (sumMode === 'sch') renderSchool();
  else if (sumMode === 'yrs') { if (force) yrsCache = null; renderYears(); }
  else { if (sumMode === 'cls') fillClassChoice(); renderGroups(); }
}
$('#sumStudent').addEventListener('change', () => { stopPlay(); if ($('#sumStudent').value) { $('#sumCmp').value = ''; loadSummary($('#sumStudent').value); } });
$('#sumCmp').addEventListener('change', () => { if (sumData) renderSummary(); });
$('#sumReload').onclick = () => { stopPlay(); openSummaries(true); };
$('#sumPrint').onclick = exportSummaryPdf;
// the summary on screen as a PDF to pass on (a specialist, a therapist, a leader): everything shown, no buttons
async function exportSummaryPdf() {
  const one = sumMode === 'one', who = one ? (sumData && sumData.name) : sumMode === 'sch' ? 'Whole school' : curGroups().map(g => g.name).join(', ');
  if (!who) { say('Choose a student or a group first.'); return; }
  const b = $('#sumPrint'), was = b.textContent; b.disabled = true; b.textContent = 'Making the PDF…';
  try {
    const restore = openAllFolds($('#sumBody')); redrawSum(true); await new Promise(r => setTimeout(r, 60));
    const box = document.createElement('div'); box.className = 'sheet-render sumPdf'; box.style.width = '1100px';
    const today = new Date(), ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    box.innerHTML = `<div class="pdfHead"><b>${one ? 'Reading summary' : 'Group reading summary'}: ${esc(who)}</b><span>Made ${fmtDate(today)} with Reading check · from the readings saved in ${esc(root ? root.name : '')}</span></div>` + $('#sumBody').innerHTML;
    restore(); setTimeout(() => redrawSum(true), 60);
    for (const x of box.querySelectorAll('.gJump')) x.remove();
    for (const d of box.querySelectorAll('details')) d.open = true;
    for (const x of box.querySelectorAll('.player, audio, #plNow, .sumTbl td:first-child, .sumTbl th:first-child, .sumTbl td:last-child, .sumTbl th:last-child, .grpTbl .linkbtn ~ *')) x.remove();
    for (const l of box.querySelectorAll('.grpTbl .linkbtn')) l.replaceWith(document.createTextNode(l.textContent));
    for (const t of box.querySelectorAll('.tip, .cross')) t.remove();
    const name = one ? `${safeName(who)} - reading summary ${ymd}.pdf` : `${safeName(who).slice(0, 80)} - group summary ${ymd}.pdf`;
    const pdf = await boxToPdf(box, 1180, name.replace(/\.pdf$/, ''), one ? 'Reading summary' : 'Group reading summary');
    download(pdf, name);
    let where = '';
    if (root) { try {      // a copy in the folder: the student's own folder, or Summaries/ for a group
      const d = one ? await (await root.getDirectoryHandle(STUDENTS, { create: true })).getDirectoryHandle(safeName(who), { create: true }) : await root.getDirectoryHandle('Summaries', { create: true });
      await writeFile(d, name, pdf); where = one ? ` and saved in Students › ${safeName(who)}` : ' and saved in the Summaries folder';
    } catch (e) { console.warn(e); } }
    say(`✓ PDF downloaded${where}.`);
  } catch (e) { console.warn(e); say('Couldn’t make the PDF. Try Ctrl+P and choose Save as PDF instead.'); }
  finally { b.disabled = false; b.textContent = was; }
}
addEventListener('afterprint', () => { document.body.classList.remove('printSum'); document.querySelectorAll('details.how[data-pr]').forEach(d => { d.open = false; delete d.dataset.pr; }); });
addEventListener('beforeprint', () => document.querySelectorAll('details.how:not([open])').forEach(d => { d.open = true; d.dataset.pr = 1; }));      // method notes print open

/* ---------- reading the folder ---------- */
const auDate = s => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? new Date(+m[3], m[2] - 1, +m[1]) : null; };
const num = v => { const f = parseFloat(v); return isFinite(f) ? f : null; };
async function fileIn(dir, path) {            // "folder/file.mp3" or "file.mp3" inside a student folder
  try { let d = dir; const parts = path.split('/'); const f = parts.pop(); for (const x of parts) d = await d.getDirectoryHandle(x); return await (await d.getFileHandle(f)).getFile(); }
  catch { return null; }
}
async function readStudent(name, dirAt) {      // dirAt: their folder somewhere else (an archived child, years.js)
  const st = roster.find(x => x.name === name) || { name, cls: '', year: '', groups: [] };
  let sDir = dirAt || null; if (!sDir) try { sDir = await (await root.getDirectoryHandle(STUDENTS)).getDirectoryHandle(safeName(name)); } catch { return { st, sDir, reads: [] }; }
  const rows = parseCsv(await readText(sDir, `${safeName(name)} - readings.csv`) || '');
  const h = rows[0] || [], get = (r, k) => { const i = h.indexOf(k); return i < 0 ? '' : (r[i] ?? ''); };
  const reads = rows.slice(1).filter(r => r.some(Boolean)).map(r => {
    const id = get(r, 'Reading ID'), ts = /^R[0-9A-Z]+$/.test(id) ? parseInt(id.slice(1), 36) : null;
    const rec = get(r, 'Recording'), base = rec ? rec.replace(/\.(mp3|webm|m4a|wav)$/i, '') : '';
    const x = { student: name, id, when: ts && isFinite(ts) ? new Date(ts) : auDate(get(r, 'Date')), date: get(r, 'Date'), term: +get(r, 'Term') || null, week: get(r, 'Week'),
      // the school year when they read (older readings: the year they're in now)
      year: normYear(get(r, 'School year')) || st.year || '', passage: get(r, 'Passage'),
      // the child's groups when they read (saved since 19 Dec 2026); null = not recorded
      groups: (get(r, 'Groups') || '').trim() ? splitGroups(get(r, 'Groups')) : null,
      label: [get(r, 'Scheme'), get(r, 'Level')].filter(Boolean).join(' '), diff: num(get(r, 'Difficulty (1-100)') || get(r, 'Level number')),
      acc: num(get(r, 'Accuracy %')), band: get(r, 'Band'), wcpm: num(get(r, 'WCPM')), sc: get(r, 'SC rate'), errors: num(get(r, 'Errors')),
      scn: num(get(r, 'Self-corrections')), wordsRead: get(r, 'Words read'), total: get(r, 'Total words in passage') || get(r, 'Passage words'), secs: get(r, 'Reading time (s)') || get(r, 'Time (s)'),
      expr: get(r, 'Expression (1-4)'), note: get(r, 'Note'), rec, base,
      // comprehension questions: Asked / Skipped / Not asked (passage had questions) / '' (none), and scores
      qs: get(r, 'Questions'), comp: num(get(r, 'Comprehension %')), qt: Object.fromEntries(Q_TYPES.map(t => [t, get(r, t)])) };
    x.exp = expected(x.year, x.term); x.tk = termKey(x);
    // the passage's difficulty NOW (Ev, 9 Dec 2026): moving a passage on the ladder moves every reading of it.
    // The difficulty saved in readings.csv stays as it was (savedDiff) and is used if the passage is no longer in the folder.
    // A reading kept at its own number ("Follows ladder" = No, chosen when the passage moved) never follows (Ev, 11 Dec 2026).
    const lp = livePassage(x.passage), whenRead = num(get(r, 'Difficulty when read'));
    x.kept = !followsLadder(get(r, 'Follows ladder'));
    if (!x.kept && lp && lp.num != null && lp.num !== x.diff) { x.savedDiff = whenRead ?? x.diff; x.diff = lp.num; if (lp.label) x.label = lp.label; }
    else if (!x.kept && whenRead != null && whenRead !== x.diff) x.savedDiff = whenRead;
    return x;
  }).filter(x => x.when).sort((a, b) => a.when - b.when);
  return { st, sDir, reads };
}
// a reading's passage in the folder today: same title, or the same story under a new level number (free passages)
function livePassage(title) {
  if (!title) return null; const t = String(title).trim(), L = myPass && myPass.length ? myPass : PASSAGES;
  return L.find(p => p.title === t) || L.find(p => orcName(p.title) === orcName(t)) || null;
}
async function loadEveryone() {
  const out = {}, job = busyStart('Loading your data', roster.length);
  try { for (const st of roster) { job.step(`${st.name} - readings.csv`); out[st.name] = await readStudent(st.name); } } finally { job.done(); }
  return out;
}
// a school term in a calendar year: "2026 T3" (readings are grouped by this)
const termKey = x => x.when && x.term ? `${x.when.getFullYear()} T${x.term}` : null;

/* ---------- groupings: every class, school year and group, plus Everyone ---------- */
function groupings() {
  const g = [{ id: 'all', kind: 'All', name: 'Everyone', has: () => true }];
  for (const c of [...new Set(roster.map(x => x.cls).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) g.push({ id: 'c:' + c, kind: 'Class', name: c, has: st => st.cls === c });
  for (const y of [...new Set(roster.map(x => x.year).filter(Boolean))].sort((a, b) => (yearIndex(a) ?? 99) - (yearIndex(b) ?? 99))) g.push({ id: 'y:' + y, kind: 'School year', name: y === 'K' ? 'Kindergarten' : 'Year ' + y, has: st => st.year === y });
  for (const n of allGroups()) g.push({ id: 'g:' + n, kind: 'Group', name: n, has: st => (st.groups || []).includes(n) });
  return g;
}
const groupById = id => groupings().find(g => g.id === id);
function fillGroupChoices() {
  const G = groupings();
  // One student: compare with a grouping
  const cur = $('#sumCmp').value;
  $('#sumCmp').innerHTML = '<option value="">No group</option>' + ['All', 'Class', 'School year', 'Group'].map(k => { const xs = G.filter(g => g.kind === k);
    return xs.length ? `<optgroup label="${k === 'All' ? 'Everyone' : k}">${xs.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</optgroup>` : ''; }).join('');
  $('#sumCmp').value = G.some(g => g.id === cur) ? cur : '';
  fillGroupPicker();
}
// one point per term: the average of a set of readings, placed at their average date
function byTerm(reads, k) {
  const t = {}; for (const r of reads) { if (!r.tk || r[k] == null) continue; (t[r.tk] = t[r.tk] || []).push(r); }
  return Object.entries(t).map(([tk, rs]) => ({ tk, x: new Date(mean(rs.map(r => +r.when))), from: new Date(Math.min(...rs.map(r => +r.when))), to: new Date(Math.max(...rs.map(r => +r.when))), y: Math.round(mean(rs.map(r => r[k])) * 10) / 10, n: rs.length, students: new Set(rs.map(r => r.student)).size }))
    .sort((a, b) => a.x - b.x);
}
const readsOf = g => roster.filter(g.has).flatMap(st => (allData[st.name] || { reads: [] }).reads);

/* ---------- One student ---------- */
async function loadSummary(name) {
  $('#sumBody').innerHTML = '<p class="note">Reading the folder…</p>';
  try {
    const { st, sDir, reads } = allData[name] && allData[name].sDir ? allData[name] : await readStudent(name);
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
    const lists = await listsWithStatus(name);      // known / learning / not seen yet, from the readings
    sumData = { name, sDir, reads, marks, listErr, lists, st };
    if (!$('#sumCmp').value && st.cls) $('#sumCmp').value = 'c:' + st.cls;      // compare with their class by default
    renderSummary();
  } catch (e) { console.warn(e); $('#sumBody').innerHTML = `<p class="note">Couldn’t read ${esc(name)}’s readings.</p>`; }
}
const fmtDate = d => d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
// '12/11/2026' (as todayAu writes it) → a Date, or null
const auToDate = t => { const m = String(t || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; };
const tile = (k, v, sub = '') => `<div class="tile"><span>${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
function renderSummary() {
  const D = sumData, R = D.reads, z = R[R.length - 1], a = R[0];
  if (parentView && R.length) { renderParent(); return; }      // parent.js (20 Dec 2026)
  if (!R.length) { $('#sumBody').innerHTML = `<h2>${esc(D.name)}</h2>${emptyHtml('No readings saved yet', 'Their charts and suggested words appear after their first reading. Lines over time start from the second.')}<section class="card sumCard"><h3>Word lists</h3>${wordListsHtml()}</section>`; return; }
  const change = k => { const f = R.find(x => x[k] != null), l = [...R].reverse().find(x => x[k] != null); if (!f || !l || f === l) return '';
    const d = Math.round((l[k] - f[k]) * 10) / 10; return `${d > 0 ? '+' : ''}${d}`; };
  const lastD = levelShown(R), cmp = groupById($('#sumCmp').value);
  const yr = D.st.year ? (D.st.year === 'K' ? 'Kindergarten' : 'Year ' + D.st.year) : '';
  $('#sumBody').innerHTML = `
    <div class="sumHead"><h2>${esc(D.name)}</h2>${pvSwitch()}${finBtnHtml(D.st)}<button type="button" class="btn sm" id="btnSumHtml" title="One file with the chart, every reading and the recordings inside it: email it or put it on a USB stick">⬇ Summary file</button><span class="note">${[esc(D.st.cls || ''), esc(yr), ...(D.st.groups || []).map(esc)].filter(Boolean).join(' · ')} · ${R.length} reading${R.length === 1 ? '' : 's'}, ${fmtDate(a.when)} – ${fmtDate(z.when)}</span></div>
    ${D.st.finished ? '' : nextStepHtml(R.map(x => x.passage), z.diff, z.acc)}
    <div class="tiles">${tile('Difficulty read well', lastD ? lastD.diff : '–', esc(lastD ? [lastD.label, '90%+ accuracy'].filter(Boolean).join(' · ') : 'no book read at 90%+ yet'))}${offTile(lastD, D.st, R)}${tile('Latest accuracy', z.acc != null ? z.acc + '%' : '–', fitOf(z.acc) ? `${fitOf(z.acc).i} ${fitOf(z.acc).t}` : '')}${tile('Latest WCPM', z.wcpm ?? '–', [wcpmGuide(z.year, z.term) != null ? `typical ${wcpmGuide(z.year, z.term)}` : '', change('wcpm') ? change('wcpm') + ' since first' : ''].filter(Boolean).join(' · '))}${(() => { const c = [...R].reverse().find(x => x.comp != null);
      return R.some(x => x.qs) ? tile('Comprehension', c ? c.comp + '%' : '–', c ? `${esc(Q_TYPES.filter(t => c.qt[t]).map(t => `${t} ${c.qt[t]}`).join(' · '))}${c !== z ? ` · ${fmtDate(c.when)}` : ''}` : 'no questions answered yet') : ''; })()}</div>
    <h3 class="secH"><span>Difficulty</span>How hard are the texts they read, compared with expected?</h3>
      <section class="card sumCard"><h3>Difficulty over time</h3><div class="chOpts"><span class="seg" role="group" aria-label="Which years"><button type="button" class="btn sm" data-chy="all" aria-pressed="${chYears !== 'this'}">All years</button><button type="button" class="btn sm" data-chy="this" aria-pressed="${chYears === 'this'}">This year</button></span><label><input type="checkbox" id="chGrp"${chGroups ? ' checked' : ''}> Show their groups</label></div><div class="chart" id="chDiff"></div><div class="slegend" id="lgDiff"></div><p class="note" id="chGrpNote"></p></section>
      ${foldHtml('one-terms', 'Terms behind or ahead', oneTermsHead(R), `<section class="card sumCard"><div class="chart" id="chTerms"></div>
        <p class="note">Each reading’s difficulty against what was expected that term, in terms (1 term ≈ ${termStep()} difficulty points, from your ⚑ markers). The shaded band is on track.</p></section>`)}
    <h3 class="secH"><span>Reading</span>How accurately and fluently do they read?</h3>
    <section class="card sumCard"><p class="gActLine">${oneReadLine(R)}</p></section>
    ${foldHtml('one-accspeed', 'Accuracy and speed over time', 'the Accuracy and WCPM columns in Every reading below, as two charts', `<div class="sumTwo">
      <section class="card sumCard"><h3>Accuracy %</h3><div class="chart sm" id="chAcc"></div><div class="slegend" id="lgAcc"></div></section>
      <section class="card sumCard"><h3>Words correct per minute</h3><div class="chart sm" id="chWcpm"></div><div class="slegend" id="lgWcpm"></div><p class="note">Dashed: typical for their year and term (${WCPM_SRC}). No published guide for Kindergarten. A guide only: these passages are decodable texts.</p></section>
    </div>`)}
    <h3 class="secH"><span>Understanding</span>Do they understand what they read?</h3>
    ${compHtml(R)}
    <h3 class="secH"><span>Detail</span>Every reading, the marks and word lists</h3>
    <section class="card sumCard"><h3>Every reading</h3>
      <div class="player"><button class="btn pri" id="plAll">▶ Play all</button><button class="btn" id="plPrev" aria-label="Previous">⏮</button><button class="btn" id="plPause">❚❚ Pause</button><button class="btn" id="plNext" aria-label="Next">⏭</button>
        <span id="plNow" class="note" role="status"></span></div>
      <audio id="sumAudio" preload="none" hidden></audio><div id="sumWave"><p class="note">Press Play all, or ▶ on a reading, to hear it here.</p></div>
      <div class="tblWrap"><table class="yg sumTbl"><thead><tr><th></th><th>Date</th><th>Term</th><th>Year</th><th>Passage</th><th>Book level</th><th>Difficulty</th><th title="The passage’s difficulty compared with what was expected for this student that term">Passage vs expected</th><th>Words read</th><th>Errors</th><th>Self-corrected</th><th>Accuracy</th><th>WCPM</th><th>Self-correction rate</th><th>Expression</th><th>Comprehension</th><th>Note</th><th>Sheet</th><th><span class="sr">Delete</span></th></tr></thead><tbody>
      ${[...R].reverse().map(x => { const i = R.indexOf(x); return `<tr data-ri="${i}"><td>${x.rec ? `<button class="btn sm" data-play="${i}" aria-label="Play ${esc(fmtDate(x.when))}">▶</button>` : ''}</td><td>${esc(x.date)}</td><td>T${esc(x.term ?? '')} W${esc(x.week)}</td><td>${esc(x.year)}</td><td>${esc(x.passage)}</td><td>${esc(x.label)}</td><td>${x.diff ?? '–'}${x.savedDiff != null ? ` <span class="note" title="The passage has moved on the ladder since this reading">(was ${x.savedDiff})</span>` : x.kept ? ` <span class="note" title="Kept at the difficulty it was read at when the passage moved">(kept)</span>` : ''}</td><td>${x.exp != null ? `<span class="note">exp. ${x.exp}</span> ${vsTag(x.diff, x.exp)}${x.diff != null ? `<small class="tOff">${termsTxt(termsOff(x.diff, x.exp))}</small>` : ''}` : '–'}</td><td>${esc(x.wordsRead)}${x.total ? ' / ' + esc(x.total) : ''}</td><td>${x.errors ?? '–'}</td><td>${x.scn ?? '–'}</td>
        <td>${x.acc != null ? `${x.acc}% ${fitChip(x)}${stepHint(x)}` : '–'}</td><td>${x.wcpm ?? '–'}${wcpmGuide(x.year, x.term) != null ? ` <span class="note">typical ${wcpmGuide(x.year, x.term)}</span>` : ''}</td><td>${esc(x.sc)}</td><td>${esc(x.expr)}</td><td>${x.comp != null ? `<span title="${esc(Q_TYPES.filter(t => x.qt[t]).map(t => `${t} ${x.qt[t]}`).join(' · '))}">${x.comp}%</span>` : x.qs === 'Skipped' ? '<span class="note">skipped</span>' : x.qs === 'Not asked' ? '<span class="note">not asked</span>' : '<span class="note">–</span>'}</td><td>${esc(x.note)}</td><td>${x.base ? `<button class="btn sm" data-sheet="${i}">Open</button>` : ''}</td><td><button class="btn sm delRd" data-delrd="${i}" aria-label="Delete the reading of ${esc(x.passage)} on ${esc(fmtDate(x.when))}" title="Delete this reading"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></td></tr>`; }).join('')}
      </tbody></table></div></section>
    <section class="card sumCard" id="sugCard"><h3>Suggested word list</h3><div id="sugWords"><p class="note">Working it out from their readings…</p></div></section>
    <section class="card sumCard"><h3>Word lists</h3>${wordListsHtml()}</section>
    <section class="card sumCard"><p class="gActLine">${marksLine()}</p>${foldHtml('one-marks', 'Marks across all readings', marksHead(), marksHtml())}</section>`;
  drawOne(); fillSuggest();
}
// the one-student charts (again on resize, so they always fill the width)
// One student's difficulty chart settings (19 Dec 2026), remembered on this computer
let chYears = 'all', chGroups = true;
try { chYears = localStorage.getItem('rrt-chyears') || 'all'; chGroups = localStorage.getItem('rrt-chgroups') !== '0'; } catch { }
// which year each part of the ladder is expected in, from the ⚑ markers: Kindergarten up to its last marker, and so on
function yearBands() {
  const ys = [...new Set(expectations.map(e => e.year))].sort((a, b) => (yearIndex(a) ?? 99) - (yearIndex(b) ?? 99));
  let lo = 0; const out = [];
  for (const y of ys) { const hi = Math.max(...expectations.filter(e => e.year === y).map(e => e.num)); if (hi > lo) out.push({ lo, hi, label: (y === 'K' ? 'Kinder' : 'Year ' + y) + ' level' }); lo = Math.max(lo, hi); }
  if (out.length) out.push({ lo, hi: 101, label: 'Beyond decodables', colour: 'var(--st-f)' });
  return out;
}
// a child's groups over time as columns: one per run of readings with the same groups; school-wide groups they're
// always in (e.g. EAL/D) are left out of the label when other groups change
function groupCols(RR) {
  const known = RR.filter(x => x.groups && x.groups.length); if (!known.length) return [];
  const always = known[0].groups.filter(g => known.every(x => x.groups.includes(g)));
  const lab = gs => { const rest = gs.filter(g => !always.includes(g)); return (rest.length ? rest : gs).join(' + '); };
  const runs = [];
  RR.forEach((x, i) => { const k = x.groups && x.groups.length ? lab(x.groups) : null, last = runs[runs.length - 1];
    if (last && last.k === k) last.to = i; else runs.push({ k, from: i, to: i }); });
  const t = i => +RR[i].when, mid = (i, j) => (t(i) + t(j)) / 2, PAL = ['#a5b4fc', '#f9a8d4', '#fcd9a8', '#a5d8f3', '#cbd5e1']; let c = 0; const col = {};      // soft colours, never a line colour
  return runs.filter(r => r.k).map(r => ({ x0: r.from ? mid(r.from - 1, r.from) : -Infinity, x1: r.to < RR.length - 1 ? mid(r.to, r.to + 1) : Infinity, label: r.k,
    colour: col[r.k] || (col[r.k] = PAL[c++ % PAL.length]) }));
}
function drawOne() {
  const D = sumData, R = D.reads; if (!R.length || !$('#chDiff')) return;
  const cmp = groupById($('#sumCmp').value);
  const mine = (k, RR = R) => RR.filter(x => x[k] != null).map(x => ({ x: x.when, y: x[k], r: x }));
  // a group's average for each term, drawn as a level line across the dates of that term's readings (one term = a line, not a dot)
  const grp = k => cmp ? byTerm(readsOf(cmp), k).flatMap(p => { const tip = [`${cmp.name} average: ${p.y}`, `${p.tk} · ${p.n} reading${p.n === 1 ? '' : 's'}, ${p.students} student${p.students === 1 ? '' : 's'}`];
    return (p.from < p.to ? [p.from, p.to] : [p.x]).map(x => ({ x, y: p.y, tip })); }) : [];
  const expOf = RR => RR.filter(x => x.exp != null).map(x => ({ x: x.when, y: x.exp, tip: [`Expected: ${x.exp}`, `${x.year === 'K' ? 'Kindergarten' : 'Year ' + x.year} Term ${x.term}`] }));
  const expPts = expOf(R);
  const series = (k, RR = R) => { const ep = RR === R ? expPts : expOf(RR); return [...(k === 'diff' && ep.length ? [{ name: 'Expected', colour: 'var(--st-ok)', pts: ep, band: 2 }] : []),
    { name: D.name.split(' ')[0], colour: k === 'diff' && ep.length ? 'var(--ink)' : SERIES[0], pts: mine(k, RR), colourBy: k === 'diff' ? (ep.length ? 'status' : 'band') : false },
    ...(cmp ? [{ name: `${cmp.name} average`, colour: SERIES[1], pts: grp(k).filter(p => RR === R || +p.x >= +RR[0].when), small: true }] : [])]; };
  // finished (19 Dec 2026, Ev): the top of the ladder as a line, and a finish marker on the day they finished
  const top = expectations.length ? Math.max(...expectations.map(e => e.num)) : null, fd = D.st && D.st.finished ? auToDate(D.st.finished) : null;
  const finS = fd && top != null ? [{ name: 'Finished decodables', colour: 'var(--st-f)', pts: [{ x: +fd, y: top, tip: ['Finished the decodable checks', fmtDate(fd)] }], big: true }] : [];
  // the difficulty chart (19 Dec 2026, Ev): this year or all years, year levels on the right, their groups as coloured columns
  const yNow = new Date().getFullYear(), Rd = chYears === 'this' && R.some(x => x.when.getFullYear() === yNow) ? R.filter(x => x.when.getFullYear() === yNow) : R;
  lineChart($('#chDiff'), [...series('diff', Rd), ...finS.filter(s => Rd === R || +s.pts[0].x >= +Rd[0].when)], { min: 1, max: 100, pad: 6, name: 'Difficulty', legend: $('#lgDiff'), bands: !expPts.length, tall: true,
    yearBands: yearBands(), cols: chGroups ? groupCols(Rd) : [],
    ...(top != null && (fd || R.some(x => x.diff >= top)) ? { hi: top, refs: [[top, `Top of the ladder (${top}): beyond decodables`]] } : {}) });
  const gl = $('#chGrpNote'); if (gl) { const any = Rd.some(x => x.groups); gl.textContent = !chGroups ? '' : any ? `Coloured columns: ${D.name.split(' ')[0]}’s groups at the time of each reading.${Rd.some(x => !x.groups) ? ' Readings saved before 19 Dec 2026 didn’t record groups.' : ''}` : 'Groups at the time of each reading are saved from 19 Dec 2026, so older readings have no columns.'; }
  lineChart($('#chAcc'), series('acc'), { min: 0, max: 100, lo: 50, refs: [[95, 'Too easy from 95%'], [90, 'Just right from 90%']], unit: '%', name: 'Accuracy', legend: $('#lgAcc') });
  const gPts = R.map(x => ({ x: x.when, y: wcpmGuide(x.year, x.term), tip: [`Typical for ${x.year === 'K' ? 'Kindergarten' : 'Year ' + x.year} Term ${x.term}: ${wcpmGuide(x.year, x.term)} WCPM`, 'Hasbrouck & Tindal (2017), middle reader'] })).filter(p => p.y != null);
  lineChart($('#chWcpm'), [...series('wcpm'), ...(gPts.length ? [{ name: 'Typical for their year', colour: 'var(--muted)', pts: gPts, dash: true }] : [])], { min: 0, name: 'WCPM', legend: $('#lgWcpm') });
  const tPts = R.filter(x => x.diff != null && x.exp != null).map(x => { const t = termsOff(x.diff, x.exp);
    return { x: x.when, y: t, tip: [termsTxt(t, true), `Difficulty ${x.diff}, expected ${x.exp} (${x.year === 'K' ? 'Kindergarten' : 'Year ' + x.year} Term ${x.term})`, `${x.passage} · ${fmtDate(x.when)}`, x.acc != null ? `${x.acc}% ${x.band}` : ''] }; });
  if (tPts.length) { lineChart($('#chTerms'), [{ name: D.name.split(' ')[0], colour: 'var(--ink)', pts: tPts }], { name: 'Terms behind or ahead', pad: 0.5, okBand: 2 / termStep(), refs: [[0, 'expected']] });
    for (const c of $('#chTerms').querySelectorAll('.pt')) { const p = tPts[+c.dataset.i]; if (p) c.setAttribute('fill', stColour(statusOf(p.y * termStep(), 0))); } }
  else $('#chTerms').innerHTML = `<p class="note">${expHint()}</p>`;
  const cr = R.filter(x => x.comp != null);
  if ($('#chComp')) lineChart($('#chComp'), [{ name: 'Questions right', colour: SERIES[0], pts: cr.map(x => ({ x: x.when, y: x.comp, tip: [`${x.comp}% of questions right`, Q_TYPES.filter(t => x.qt[t]).map(t => `${t} ${x.qt[t]}`).join(' · '), `${x.passage} · ${fmtDate(x.when)}`] })) }],
    { min: 0, max: 100, lo: 0, hi: 100, refs: [[compPref(), `Understands ${compPref()}%`]], unit: '%', name: 'Comprehension' });
  const notes = [];
  const without = R.filter(x => x.diff == null).length;
  if (without) notes.push(`${without} reading${without === 1 ? ' has' : 's have'} no difficulty (the passage had none when it was read).`);
  if (!expPts.length) notes.push(expHint());
  for (const n of document.querySelectorAll('.chNote')) n.remove();
  if (notes.length) $('#chDiff').insertAdjacentHTML('afterend', notes.map(n => `<p class="note chNote">${n}</p>`).join(''));
}
// how far a difficulty is from expected, in terms (− behind, + ahead), to the nearest half term; null if either is missing
const termsOff = (d, e) => d == null || e == null ? null : Math.round((d - e) / termStep() * 2) / 2;
const termWords = a => a === 0.5 ? 'half a term' : `${Math.floor(a)}${a % 1 ? '½' : ''} term${a > 1 ? 's' : ''}`;
// 'on track' within 2 points (the status rule), else '2 terms behind' / '1½ terms ahead'
const termsTxt = (t, long) => t == null ? '' : Math.abs(t * termStep()) <= 2 ? (long ? 'On track (within half a term)' : 'on track') : `${termWords(Math.abs(t))} ${t < 0 ? 'behind' : 'ahead'}`;
function offTile(x, st, R) {
  if (st && st.finished) return `<div class="tile offTile st-f"><span>Behind or ahead</span><b>${ST.f.i} Beyond decodables</b><small>finished the decodable checks on ${esc(st.finished)}</small></div>`;
  if (!x) return tile('Behind or ahead', '–');
  if (x.exp == null) return tile('Behind or ahead', '–', !x.year ? 'no school year set for this student' : !expectations.length ? 'no ⚑ markers on the ladder yet' : `no ⚑ marker covers ${x.year === 'K' ? 'K' : 'Y' + x.year} T${x.term}`);
  const t = termsOff(x.diff, x.exp), k = R ? stuStatus(st, R) : statusOf(x.diff, x.exp), reached = !R || levelOf(R) === x;
  return `<div class="tile offTile st-${k}"><span>Behind or ahead</span><b>${ST[k].i} ${reached ? esc(termsTxt(t)).replace(/^o/, 'O') : ST[k].t}</b><small>${reached ? `latest book read at 90%+: ${x.diff}, expected ${x.exp}` : `no book read at 90%+ yet (latest ${x.diff}, expected ${x.exp})`} (${x.year === 'K' ? 'K' : 'Y' + x.year} T${x.term})</small></div>`;
}
// a passage that was easy but below expected (or hard but above) says more about the passage than the child
function stepHint(x) {
  const k = x.diff != null && x.exp != null ? statusOf(x.diff, x.exp) : null;
  if (x.band === 'Easy' && (k === 'b' || k === 'wb')) return '<small class="stepHint">Too easy, so try a harder passage next time</small>';
  if (x.band === 'Hard' && (k === 'ok' || k === 'a')) return '<small class="stepHint">Too hard, so try an easier passage next time</small>';
  return '';
}
// the comprehension section of one student's summary: % over time, and how they go with each kind of question
function compHtml(R) {
  const asked = R.filter(x => x.comp != null), skipped = R.filter(x => x.qs === 'Skipped').length, notAsked = R.filter(x => x.qs === 'Not asked').length, none = R.filter(x => !x.qs).length;
  if (!asked.length) return `<section class="card sumCard"><p class="note">No comprehension questions answered yet. They’re asked after Finish when the passage has questions${skipped ? ` (${skipped} time${skipped === 1 ? '' : 's'} skipped)` : ''}.</p></section>`;
  const sum = {}; for (const x of asked) for (const t of Q_TYPES) { const m = /([\d.]+)\s*\/\s*(\d+)/.exec(x.qt[t] || ''); if (m) { sum[t] = sum[t] || [0, 0]; sum[t][0] += +m[1]; sum[t][1] += +m[2]; } }
  const bars = Q_TYPES.filter(t => sum[t]).map(t => { const [g, o] = sum[t], p = Math.round(g / o * 100);
    return `<div class="hbar" title="${t}: ${g} of ${o} right"><span class="hl">${t}</span><span class="ht"><i style="width:${p}%;background:${SERIES[Q_TYPES.indexOf(t)]}"></i></span><b>${p}%</b></div><p class="note hbarSub">${g} of ${o} right · ${({ Literal: 'facts stated in the text', Inferential: 'reading between the lines', Vocabulary: 'word meanings' })[t] || ''}</p>`; }).join('');
  const ps = Q_TYPES.filter(t => sum[t]).map(t => [t, sum[t][0] / sum[t][1]]), lo = ps.length > 1 ? ps.reduce((a, b) => b[1] < a[1] ? b : a) : null, hi = ps.length > 1 ? ps.reduce((a, b) => b[1] > a[1] ? b : a) : null;
  const avg = Math.round(mean(asked.map(x => x.comp)));
  const last = asked[asked.length - 1];
  const line = `<b>${avg >= compPref() ? 'Understands what they read' : 'Not yet understanding well'}</b>: ${avg}% of questions right on average over ${asked.length} reading${asked.length === 1 ? '' : 's'} (latest ${last.comp}%; the “understands” mark is ${compPref()}%).${lo && hi && hi[1] - lo[1] >= 0.2 ? ` Strongest: ${hi[0]}. Needs most work: ${lo[0]}.` : ''}`;
  return `<section class="card sumCard"><p class="gActLine">${line}</p></section>${foldHtml('one-comp', 'Questions over time and by kind', ps.map(([t, v]) => `${t} ${Math.round(v * 100)}%`).join(' · '), `<div class="sumTwo">
    <section class="card sumCard"><h3>% of questions right</h3><div class="chart sm" id="chComp"></div>
      <p class="note">Average ${avg}% over ${asked.length} reading${asked.length === 1 ? '' : 's'} with questions${skipped ? ` · ${skipped} skipped` : ''}${notAsked ? ` · ${notAsked} not asked` : ''}${none ? ` · ${none} on passages with no questions` : ''}. ½ marks count half. The line is the “understands” mark from the group summary.</p></section>
    <section class="card sumCard"><h3>By kind of question</h3>${bars}
      ${lo && hi && hi[1] - lo[1] >= 0.2 ? `<p class="note"><b>Strongest:</b> ${hi[0]} · <b>needs most work:</b> ${lo[0]}.</p>` : ''}</section></div>`)}`;
}
const expHint = () => !expectations.length ? 'No expected line yet: add ⚑ markers on the Difficulty ladder (＋ Passages).'
  : 'No expected line: set the student’s school year (＋ Students), or add ⚑ markers covering their year on the Difficulty ladder.';
// the mix (25 Dec 2026): a sentence for each part of One student, the charts fold away under it
function oneTermsHead(R) {
  const t = R.filter(x => x.diff != null && x.exp != null); if (!t.length) return 'no expected line yet';
  const f = t[0], l = t[t.length - 1], a = termsOff(f.diff, f.exp), b = termsOff(l.diff, l.exp);
  return t.length > 1 ? `${termsTxt(a)} at first → ${termsTxt(b)} now` : `${termsTxt(b)} now`;
}
function oneReadLine(R) {
  const A = R.filter(x => x.acc != null), W = R.filter(x => x.wcpm != null), z = A[A.length - 1], w = W[W.length - 1]; if (!z && !w) return 'No accuracy or speed recorded yet.';
  const typ = w ? wcpmGuide(w.year, w.term) : null, f = W[0];
  return [z ? `<b>Latest accuracy ${z.acc}%</b> (${fitOf(z.acc) ? fitOf(z.acc).t.toLowerCase() : ''} for that book).` : '',
    w ? `Reads ${w.wcpm} words correct a minute${typ != null ? ` (typical for their year and term: ${typ})` : ''}${f && f !== w ? `, ${w.wcpm >= f.wcpm ? 'up' : 'down'} from ${f.wcpm} at first` : ''}.` : ''].filter(Boolean).join(' ');
}
function marksHead() { const D = sumData, ks = TYPES.filter(t => D.marks[t]).sort((a, b) => D.marks[b] - D.marks[a]); return ks.length ? ks.slice(0, 3).map(t => `${t} ${D.marks[t]}`).join(' · ') : 'no marks yet'; }
function marksLine() {
  const D = sumData, err = ['Substituted', 'Mispronounced', 'Omitted', 'Told', 'Inserted'].filter(t => D.marks[t]).sort((a, b) => D.marks[b] - D.marks[a]);
  if (!err.length) return 'No errors marked yet.';
  const t = err[0], tip = { Substituted: 'swaps a word for one that looks or sounds similar', Mispronounced: 'says a word wrongly', Omitted: 'skips words', Told: 'gets stuck and is told the word', Inserted: 'adds words' }[t];
  return `<b>Most often ${tip}</b> (${D.marks[t]} time${D.marks[t] === 1 ? '' : 's'} across all readings)${D.marks['Self-corrected'] ? `, and self-corrected ${D.marks['Self-corrected']} time${D.marks['Self-corrected'] === 1 ? '' : 's'}` : ''}.`;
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
  return `<p class="note">From the readings: ✓ known if read correctly the last time it came up (self-corrections count), ✗ not known if read wrongly last time. ${LIST_GOAL}% of a list known is a common goal.</p>` + L.map(l => {
    const k = l.words.filter(x => x.known), lr = l.words.filter(x => !x.known && x.seen), un = l.words.filter(x => !x.seen), n = l.words.length || 1;
    const pk = Math.round(k.length / n * 100), pl = Math.round(lr.length / n * 100);
    const sk = sugKindOf(l.name);
    return `<div class="wlSum${sk ? ' sugList' : ''}"${sk ? ` style="--c:${sk.c}"` : ''}><div class="dwHead"><i class="ldot" style="background:${esc(l.colour)}"></i><b>${esc(l.name)}</b>${sk ? `<span class="note sugWhy">Suggested: ${esc(sk.why)}</span>` : ''}<span class="note"><b>${pk}% known</b>${pk >= LIST_GOAL ? ' ✓ goal' : ''} · ${k.length} known · ${lr.length} not known · ${un.length} not seen yet</span></div>
      <div class="prog three" style="--goal:${LIST_GOAL}%" role="img" aria-label="${pk}% known, ${pl}% not known"><i style="width:${pk}%"></i><i class="lr" style="width:${pl}%"></i></div>
      <details><summary>Show the words</summary>
        ${k.length ? `<div class="wlRow"><span class="wlK">✓ Known</span><div class="chips">${k.sort((a, b) => (auDate(a.changed) || 0) - (auDate(b.changed) || 0)).map(x => wordChip(x).replace('</span>', ` <small>${esc(x.changed.slice(0, 5))}</small></span>`)).join('')}</div></div>` : ''}
        ${lr.length ? `<div class="wlRow"><span class="wlK">✗ Not known</span><div class="chips">${lr.map(wordChip).join('')}</div></div>` : ''}
        ${un.length ? `<div class="wlRow"><span class="wlK">Not seen yet</span><div class="chips">${un.map(wordChip).join('')}</div></div>` : ''}
      </details></div>`; }).join('');
}

/* ---------- Groups ---------- */
/* The group summary is one page in five sections, each under a big heading that names the question it answers.
   The charts are drawn again when the window is resized, so they always fill the width. */
const GTABS = [
  { k: 'ov', t: 'Overview', q: 'How is this group going?' },
  { k: 'help', t: 'Who needs help', q: 'Who needs what kind of help next?' },
  { k: 'words', t: 'Word lists', q: 'Which words should each child practise?' },
  { k: 'prog', t: 'Progress', q: 'Are we improving term by term?' },
  { k: 'cov', t: 'Coverage', q: 'Who have we heard this term?' },
  { k: 'tbl', t: 'Table', q: 'Every student, every number' }];
let grpRows = [], grpG = [];
// the sections of each tab (Groups adds a prioritised list and a comparison first; My class swaps some parts for its own)
const secsFor = mode => mode === 'grp' ? [GTABS[0], { k: 'prio', t: 'Prioritised list', q: 'Who should I look at first?' }, { k: 'cmp', t: 'Compare groups', q: 'Are our groups catching up with the rest of their year?' }, ...GTABS.slice(1)] : GTABS;
function renderGroups() {
  const G = curGroups(), cls = sumMode === 'cls';
  if (!G.length) { grpG = []; grpRows = [];
    $('#sumBody').innerHTML = `<div class="gEmpty"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>
      <b>${cls ? 'No class chosen' : 'Nothing to show'}</b><p>${cls ? 'Choose your class above.' : 'Choose a year above, then any of its classes or groups.'}</p></div>`; return; }
  const students = [...new Map(G.flatMap(g => roster.filter(g.has).map(st => [st.name, st]))).values()];
  const now = new Date();
  const rows = students.map(st => { const R = ((allData && allData[st.name]) || { reads: [] }).reads, z = R[R.length - 1], d = levelShown(R), f = R.find(x => x.diff != null);
    return { st, R, z, d, expNow: d ? d.exp : null, ch: f && d && f !== d ? Math.round((d.diff - f.diff) * 10) / 10 : null }; });
  rows.forEach(r => { r.s = stuStatus(r.st, r.R); });      // only books read at 90%+ count; Beyond decodables and Not measured aren't counted
  grpRows = rows; grpG = G;
  const withS = rows.filter(r => measured(r.s)), okN = withS.filter(r => okOrAbove(r.s)).length, tgt = tgtPref();
  const below = rows.filter(r => r.s === 'b').length, wbelow = rows.filter(r => r.s === 'wb').length;
  const curTk = `${now.getFullYear()} T${curTerm()}`, notHeard = rows.filter(r => r.s !== 'f' && !r.R.some(x => x.tk === curTk));
  const okPct = withS.length ? Math.round(okN / withS.length * 100) : null;
  const card = (h, body, cls2 = '') => `<section class="card sumCard ${cls2}"><h3>${h}</h3>${body}</section>`;
  const SECS = secsFor(sumMode);
  const intro = k => { const t = SECS.find(x => x.k === k); return `<div class="gIntro"><h2>${t.t}</h2><p>${cls && k === 'ov' ? 'How is my class going?' : t.q}</p></div>`; };
  const how = t => howD(t);
  // The mix (25 Dec 2026, Ev): the sentence, the actions and the strip that explains them are open; every chart behind them
  // is in a fold whose header gives its headline (fold.js). Removed: the Groups dot strip and the week grid (each repeated
  // something beside it). Groups' tiles became the answer sentence.
  const strip = `<section class="card sumCard gStrip"><div id="gSnap"></div><p class="note">${stLegend()}</p></section>`;
  const gAnswer = `<div class="answer"><b>${withS.length ? `${okN} of ${withS.length} ${G.length === 1 ? 'in ' + esc(G[0].name) + ' ' : ''}${withS.length === 1 ? 'is' : 'are'} on track or above (${okPct}%; target ${tgt}%).` : 'Nobody here can be compared with their age yet.'}</b>
    ${wbelow ? ` ${wbelow} well below,` : ''}${below ? ` ${below} below.` : wbelow ? '' : ' Nobody is below.'}${notHeard.length ? ` ${notHeard.length === 1 ? esc(notHeard[0].st.name) + ' hasn’t' : notHeard.length + ' haven’t'} been heard in Term ${curTerm()}.` : ''}</div>`;
  const worst = rows.filter(r => r.d && r.expNow != null && r.s !== 'f').sort((x, y) => (x.d.diff - x.expNow) - (y.d.diff - y.expNow))[0];
  const ovBody = (cls ? classAnswerHtml(rows) : gAnswer) + strip + (cls ? '' : foldHtml('g-bars', 'Highest difficulty each child reads',
      worst && worst.d.diff < worst.expNow ? `${esc(worst.st.name)} is furthest below expected (${worst.d.diff} against ${worst.expNow})` : 'everyone is at or above expected',
      `<section class="card sumCard"><div class="chart" id="gBars"></div><div class="slegend" id="lgB"></div>
      <p class="note">Sorted from hardest to easiest. Each bar is the hardest passage the child has read with 90%+ accuracy. Striped: not at 90% yet, so it shows the hardest they’ve tried. <b>?</b> = not read yet. The dotted line is what’s expected this term (Term ${curTerm()}).</p></section>`));
  const why = foldHtml(`${sumMode}-why`, 'Why these groups?', 'accurate, fluent, understands: for each child, then the two charts', `<div id="gWhy"></div>
    <div class="gGrid">
      ${card('Accuracy and speed', `<div class="quadSet"><label>Accurate from <input type="number" id="qAcc" min="80" max="100" step="1">%</label><label>Fluent from <input type="number" id="qWc" min="5" max="250" step="1"> WCPM</label><button class="btn sm" id="qReset">Reset</button><span class="note" id="qNote"></span></div>
        <div class="chart" id="gQuad"></div><div class="slegend" id="lgQ"></div><div id="gQuadLists"></div>
        <p class="note">Each corner is a reading group idea. Across is accuracy, up is words correct per minute (WCPM); dot colour is how they compare with expected. Compare children reading similar difficulty: a harder passage lowers both numbers.</p>`)}
      ${card('Speed and understanding', `<div class="quadSet"><label>Understands from <input type="number" id="qComp" min="10" max="100" step="5">% of questions</label></div>
        <div class="chart" id="gComp"></div><div class="slegend" id="lgC"></div><div id="gCompLists"></div>
        <p class="note">Each corner is a reading group idea. Across is speed compared with what’s typical for that difficulty (100% = typical, from all readings in your folder at about the same difficulty). Up is the % of questions right (½ marks count half).</p>`)}
    </div>`);
  const stale = rows.filter(r => (r.s === 'b' || r.s === 'wb') && (!r.z || Date.now() - r.z.when >= 28 * 864e5));
  $('#sumBody').innerHTML = `${sumMode === 'grp' ? `<p class="showing" id="gShowing">${esc(showingLine(G, students))}${G.some(g => g.rest) ? '' : ` <span class="note">Tick a group above to compare it with the rest of ${esc(yrName(grpYear))}.</span>`}</p>` : ''}<nav class="gJump" aria-label="Jump to a section">${SECS.filter(t => t.k !== 'cmp' || G.some(g => g.rest)).map(t => `<a href="#gs-${t.k}">${t.t}</a>`).join('')}</nav>
  ${sumMode === 'grp' ? `<div class="gPanel" id="gs-ov" data-panel="ov">${ovBody}</div>
  <div class="gPanel" id="gs-prio" data-panel="prio">${intro('prio')}${prioHtml(rows)}</div>
  ${G.some(g => g.rest) ? `<div class="gPanel" id="gs-cmp" data-panel="cmp">${intro('cmp')}${cmpHtml(G)}</div>` : ''}` : `<div class="gPanel" id="gs-ov" data-panel="ov">${ovBody}</div>`}
  <div class="gPanel" id="gs-help" data-panel="help">${intro('help')}
    <section class="card sumCard nextSteps"><h3>Reading group ideas</h3><p class="note">Ideas only: nothing here changes your groups. Use them or don’t.</p><div id="gNext"></div>
      ${why}
      ${how('From each child’s latest reading. Under 90% accuracy, or low on both accuracy and speed → Decoding. Accurate but slower than the fluency line → Fluency. Quick but making errors → Slow down and self-check. Reads well but under the “understands” line → Understanding. Accurate and fluent → Move up. Each child is in one idea; finished readers are in Beyond decodables, and children with fewer than 2 readings in Read again first. The lines can be changed in “Why these groups?”.')}</section>
    ${cls ? classOrderHtml(rows) : ''}</div>
  <div class="gPanel" id="gs-words" data-panel="words">${intro('words')}
    <section class="card sumCard"><h3>Suggested words for each child</h3>
      <div class="bar cwBar">${SUG_KINDS.map(K => `<label class="cwTick"><input type="checkbox" data-cwk="${K.k}"${cwKinds[K.k] ? ' checked' : ''}> <span class="cwK" style="--c:${K.c}">${K.t}</span></label>`).join('')}
        <button class="btn sm pri" id="cwPrint">Print word cards</button><span class="note">Four children to an A4 page, ready to cut out and hand out.</span></div>
      ${foldHtml('words', 'Each child’s words', `${rows.filter(r => r.s !== 'f').length} children`, '<div id="gWords"></div>')}
      ${how('The same suggestions as on each child’s own summary, from every word they’ve read in a passage (names left out). <b>Known</b>: read with no marks the last two times. <b>Trickier</b>: self-corrected, hesitated, sounded out or wrong at some point. <b>Very hard</b>: wrong more than once, or told last time.')}</section></div>
  <div class="gPanel" id="gs-prog" data-panel="prog">${intro('prog')}
    <section class="card sumCard gAct"><p class="gActLine" id="gProgLine">Working it out…</p>${stale.length ? `<button class="btn pri" id="gRecStale">● Record the ${stale.length} behind</button>` : ''}</section>
    ${foldHtml(`${sumMode}-trend`, '% on track or above, term by term', '', `<section class="card sumCard"><div class="quadSet"><label>School target <input type="number" id="tgtPct" min="10" max="100" step="5">% on track or above</label></div>
      <div class="trendCards" id="gTrend"></div>
      <p class="note">Of the students read each term, how many were on track or above (their latest book read at 90%+ that term, against that term’s ⚑ expectation). Dotted green = the school target. <i>n</i> = students read. A hollow dot means fewer than half were read.</p></section>`, { headId: 'fhTrend' })}
    ${cls ? foldHtml('cls-band', 'The class over the year', '', `<section class="card sumCard"><p class="note">Tap names to draw their own line. Tap again to take it away.</p><div class="nameChips" id="bandNames"></div><div class="chart" id="gBand"></div><div class="slegend" id="lgBand"></div>
      ${how('For each term, every child’s latest book read at 90% or better is placed on the difficulty scale (4 points = 1 term). The shaded band runs from the child a quarter of the way up to the child three quarters up; the dark line is the middle child. The dashed line is where their year should be at the end of each term.')}</section>`, { headId: 'fhBand' })
      : foldHtml('grp-diff', 'Average difficulty by term', '', `<section class="card sumCard"><div class="chart" id="gDiff"></div><div class="slegend" id="lgG"></div><p class="note">Each point is a grouping’s average for one term. Dashed lines show what’s expected for the same students.</p></section>`, { headId: 'fhDiff' })}
    ${foldHtml(`${sumMode}-accspeed`, 'Accuracy and speed', '', `<div class="gGrid">
      ${card('Average accuracy % by term', '<div class="chart sm" id="gAcc"></div><div class="slegend" id="lgGa"></div>')}
      ${card('Average WCPM by term', `<div class="chart sm" id="gWcpm"></div><div class="slegend" id="lgGw"></div><p class="note">Dashed: typical words correct per minute for their year and term. ${WCPM_SRC}; a guide only, as these passages are decodable texts.</p>`)}
    </div>`, { headId: 'fhAcc' })}</div>
  <div class="gPanel" id="gs-cov" data-panel="cov">${intro('cov')}<section class="card sumCard gAct" id="gCover"></section></div>
  <div class="gPanel" id="gs-tbl" data-panel="tbl">${intro('tbl')}
    ${foldHtml('tbl', `All ${rows.length} students`, 'every number for each child: tap a name for their summary, a heading to sort', `<section class="card sumCard">
      <div class="tblWrap"><table class="yg grpTbl"><thead><tr>${['Student', 'Class', 'Year', 'Groups', 'Readings', 'Difficulty read well', 'Expected then', 'Status', 'Terms', 'Change', 'Accuracy', 'WCPM', 'Comprehension', 'Last read'].map((h, i) => `<th data-sort="${i}">${h}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(r => { const last = r.z ? r.z.when : null, days = last ? Math.floor((now - last) / 864e5) : null, off = r.d ? termsOff(r.d.diff, r.expNow) : null, c = [...r.R].reverse().find(x => x.comp != null);
        return `<tr class="stRow"${r.s ? ` style="--c:${stColour(r.s)}"` : ''}><td><button class="linkbtn" data-open="${esc(r.st.name)}">${esc(r.st.name)}</button></td><td>${esc(r.st.cls)}</td><td>${esc(r.st.year)}</td><td>${esc((r.st.groups || []).join('; '))}</td><td data-v="${r.R.length}">${r.R.length}</td>
        <td data-v="${r.d ? r.d.diff : -1}">${r.d ? `${r.d.diff}${r.d.label ? ` <span class="note">${esc(r.d.label)}</span>` : ''}` : '–'}</td><td data-v="${r.expNow ?? -1}">${r.expNow ?? '–'}</td>
        <td data-v="${r.d && r.expNow != null ? r.d.diff - r.expNow : -999}">${r.s ? stChip(r.s, r.s === 'f' ? `Finished the decodable checks ${r.st.finished}` : '') : '–'}</td><td data-v="${off ?? -999}">${r.s === 'f' ? `as of ${esc(r.st.finished)}` : off == null ? '–' : esc(termsTxt(off))}</td><td data-v="${r.ch ?? -999}">${r.ch == null ? '–' : (r.ch > 0 ? '+' : '') + r.ch}</td>
        <td data-v="${r.z && r.z.acc != null ? r.z.acc : -1}">${r.z && r.z.acc != null ? `${r.z.acc}% ${fitChip(r.z)}` : '–'}</td>
        <td data-v="${r.z && r.z.wcpm != null ? r.z.wcpm : -1}">${r.z && r.z.wcpm != null ? r.z.wcpm : '–'}${r.z && wcpmGuide(r.z.year, r.z.term) != null ? ` <span class="note">typical ${wcpmGuide(r.z.year, r.z.term)}</span>` : ''}</td><td data-v="${c ? c.comp : -1}">${c ? c.comp + '%' : '–'}</td>
        <td data-v="${days ?? 99999}"><span class="lastRead ${days == null ? 'never' : days < 1 ? 'today' : 'past'}">${last ? fmtDate(last) : 'never'}</span></td></tr>`; }).join('')}
      </tbody></table></div>
      <details class="how"><summary>How it’s worked out</summary><div>Difficulty read well = their latest book read at 90% accuracy or better. Status compares it with what their year should read that term (within 2 points = on track). Beyond decodables (finished) and Not measured (no ⚑ markers for their year) aren’t counted as on track.</div></details></section>`)}</div>`;
  drawAllG();
}
function drawAllG() { for (const t of secsFor(sumMode)) drawGTab(t.k); }
// draw one section's charts
function drawGTab(k) {
  const G = grpG, rows = grpRows; if (!G.length || !document.querySelector(`.gPanel[data-panel="${k}"]`)) return;
  if (k === 'prio' || k === 'cmp') { drawGroupExtras(k); return; }
  if (k === 'ov') {
    classSnapshot($('#gSnap'), G.map((g, i) => ({ g, colour: SERIES[i], rows: rows.filter(r => g.has(r.st)) })), 'strips');
    if (sumMode === 'cls') { drawClassOverview(rows); return; }
    barChart($('#gBars'), rows.map(r => {
      const ok = r.R.filter(x => x.diff != null && (x.acc == null || x.acc >= 90)), tried = r.R.filter(x => x.diff != null);
      const top = a => a.reduce((m, x) => !m || x.diff > m.diff ? x : m, null), best = top(ok) || top(tried);
      return { name: r.st.name, best, reached: !!top(ok), exp: expected(r.st.year, curTerm()), year: r.st.year };
    }).sort((a, b) => (b.best ? b.best.diff : -1) - (a.best ? a.best.diff : -1)), $('#lgB'));
  }
  if (k === 'words') { fillClassWords(rows); return; }
  if (k === 'help') { quadChart(rows); compChart(rows); nextSteps(); }
  if (k === 'prog') {
    const ser = (key, withExp) => G.flatMap((g, i) => { const rs = readsOf(g);
      const pts = byTerm(rs, key).map(p => ({ x: p.x, y: p.y, tip: [`${g.name}: ${p.y}`, `${p.tk} · ${p.n} reading${p.n === 1 ? '' : 's'}, ${p.students} student${p.students === 1 ? '' : 's'}`] }));
      const ex = withExp ? byTerm(rs, 'exp').map(p => ({ x: p.x, y: p.y, tip: [`${g.name} expected: ${p.y}`, p.tk] })) : [];
      return [{ name: g.name, colour: SERIES[i], pts }, ...(ex.length ? [{ name: `${g.name} expected`, colour: SERIES[i], pts: ex, dash: true }] : [])]; });
    trendCards(G, rows); if ($('#gBand')) bandChart(); progHeads(rows);
    if ($('#gDiff')) lineChart($('#gDiff'), ser('diff', true), { min: 1, max: 100, pad: 6, name: 'Difficulty', legend: $('#lgG') });
    lineChart($('#gAcc'), ser('acc'), { min: 0, max: 100, lo: 50, refs: [[95, 'Too easy from 95%'], [90, 'Just right from 90%']], unit: '%', name: 'Accuracy', legend: $('#lgGa') });
    lineChart($('#gWcpm'), [...ser('wcpm'), ...guideSeries(G)], { min: 0, name: 'WCPM', legend: $('#lgGw') });
  }
  if (k === 'cov') coverLine(rows);
}
// the "what to teach" box on Who needs help: both quadrant charts' groups, pulled together
let quadOut = [], compOut = [], nsGroups = [], quadCuts = { a: 95, w: 60 };
function nextSteps() {
  const pick = (L, ks) => [...new Set(L.filter(x => ks.includes(x.k)).map(x => x.name))];
  // Each child goes in one group (11 Dec 2026, Ev): finished readers in Beyond decodables, fewer than 2 readings in Read again first,
  // everyone else from the charts. Headings keep the familiar names, then a short phrase saying what it means.
  const fin = grpRows.filter(r => r.s === 'f').map(r => r.st.name);
  const few = grpRows.filter(r => r.s !== 'f' && r.R.length < 2), fewN = few.map(r => r.st.name), out = new Set([...fin, ...fewN]);
  const keep = L => L.filter(n => !out.has(n));
  const S0 = [
    { t: 'Decoding support', n: 'sounds, word attack', why: 'Both low, or struggling with both', names: [...new Set([...pick(quadOut, ['ll']), ...pick(compOut, ['bo'])])], c: SERIES[5] },
    { t: 'Fluency practice', n: 'repeated reading, phrasing', why: 'Accurate but slow, or slow but understands', names: [...new Set([...pick(quadOut, ['as']), ...pick(compOut, ['sc'])])], c: SERIES[2] },
    { t: 'Slow down and self-check', n: 'does it make sense?', why: 'Quick but slipping', names: pick(quadOut, ['qs']), c: SERIES[4] },
    { t: 'Comprehension', n: 'strategies, vocabulary', why: 'Fluent, not understanding', names: pick(compOut, ['wc']), c: SERIES[3] },
    { t: sumMode === 'cls' ? 'Stretch' : 'Extend', n: 'harder texts, deeper questions', why: sumMode === 'cls' ? 'Accurate and fluent, or finished' : 'Accurate and fluent', names: [...new Set([...pick(quadOut, ['af']).filter(n => !pick(compOut, ['wc', 'bo', 'sc']).includes(n)), ...(sumMode === 'cls' ? grpRows.filter(r => r.s === 'f').map(r => r.st.name) : [])])], c: SERIES[0] }];
  const S = [
    { t: 'Decoding', p: 'Words first', n: 'sounds and word attack, in easier texts', why: 'Under 90% accuracy, or low on both', names: keep(S0[0].names), c: S0[0].c },
    { t: 'Fluency', p: 'Build speed', n: 're-read texts they read accurately', why: 'Accurate but slow, or slow but understands', names: keep(S0[1].names), c: S0[1].c },
    { t: 'Slow down and self-check', p: 'Check it makes sense', n: 'pause, check, fix their own mistakes', why: 'Quick but making errors', names: keep(S0[2].names), c: S0[2].c },
    { t: 'Understanding', p: 'Ask “why” as they read', n: 'questions during reading, retell', why: 'Reads well, understands less', names: keep(S0[3].names), c: S0[3].c },
    { t: 'Move up', p: 'Ready for harder books', n: 'the next difficulty; teach any new sounds in it first', why: 'Accurate and fluent', names: keep(S0[4].names), c: S0[4].c,
      foot: L => { const top = Math.max(0, ...(myPass || []).map(p => p.num || 0)), at = L.filter(n => { const r = grpRows.find(r => r.st.name === n); return top && r && r.d && r.d.diff >= top; });
        return at.length ? `${at.map(esc).join(' and ')} ${at.length === 1 ? 'is' : 'are'} already at the hardest passage. If they no longer need decodables, mark them as finished to move them to Beyond decodables.` : ''; } },
    { t: 'Beyond decodables', p: 'Reading wider texts', n: 'wider texts, vocabulary and comprehension; a small dip in fluency at first is normal', why: 'Marked as finished', names: fin, c: SERIES[1] },
    { t: 'Read again first', p: 'Not enough readings yet', n: 'read them before choosing a group', why: 'No readings, or only 1', names: fewN, c: '#5d6577', cnt: n => ` · ${(few.find(r => r.st.name === n) || { R: [] }).R.length}` }];
  const lv = names => { const ds = names.map(n => grpRows.find(r => r.st.name === n)).filter(r => r && r.d && r.s !== 'f').map(r => r.d.diff); return ds.length ? (Math.min(...ds) === Math.max(...ds) ? ` · level ${ds[0]}` : ` · levels ${Math.min(...ds)}–${Math.max(...ds)}`) : ''; };
  nsGroups = S; whyTable();
  $('#gNext').innerHTML = `<div class="nsGrid">${S.map(x => `<div class="ns" style="--c:${x.c}"><b>${x.t} <span class="nsN">${x.names.length}</span></b><span class="nsP">${x.p}</span><span class="note">${x.n} · ${x.why}${sumMode === 'cls' ? lv(x.names) : ''}</span>
    <div>${x.names.map(n => `<button class="linkish" data-open="${esc(n)}">${esc(n)}${x.cnt ? x.cnt(n) : ''}</button>`).join(', ') || '<span class="note">nobody</span>'}</div>${x.foot && x.foot(x.names) ? `<p class="note nsFoot">${x.foot(x.names)}</p>` : ''}</div>`).join('')}</div>`;
}
// redraw the charts when the window changes size, so they always fill the width
let sumResizeT = 0, sumLastW = 0;
function redrawSum(force) {      // also when a fold opens (fold.js), so its charts fill the width
  if ($('#sumView').hidden) return; const w = $('#sumBody').clientWidth; if (w === sumLastW && !force) return; sumLastW = w;
  if (sumMode === 'one' && sumData) drawOne(); else if (sumMode === 'grp' || sumMode === 'cls') drawAllG(); else if (sumMode === 'sch') drawSchool();
}
addEventListener('resize', () => { clearTimeout(sumResizeT); sumResizeT = setTimeout(redrawSum, 200); });
$('#sumBody').addEventListener('click', e => {
  const o = e.target.closest('[data-open]');
  if (o) { wantStudent = o.dataset.open; sumMode = 'one'; $('#sumCmp').value = ''; openSummaries(); return; }
  const th = e.target.closest('.grpTbl th[data-sort]'); if (!th) return;
  const i = +th.dataset.sort, tb = th.closest('table').tBodies[0], up = th.dataset.dir !== 'up';
  for (const x of th.parentElement.children) delete x.dataset.dir; th.dataset.dir = up ? 'up' : 'down';
  const val = tr => { const c = tr.cells[i]; return c.dataset.v !== undefined ? +c.dataset.v : c.textContent.trim().toLowerCase(); };
  [...tb.rows].sort((a, b) => { const x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * (up ? 1 : -1); }).forEach(r => tb.append(r));
});

// about how many difficulty points one term of progress is, from the ⚑ markers (4 with the free passages)
function termStep() {
  const E = [...expectations].map(e => ({ k: yearIndex(e.year) * 4 + e.term - 1, n: e.num })).sort((a, b) => a.k - b.k);
  const steps = E.slice(1).map((e, i) => (e.n - E[i].n) / (e.k - E[i].k)).filter(v => v > 0 && isFinite(v));
  return steps.length ? Math.round(mean(steps) * 10) / 10 : 4;
}
/* ---------- class snapshot: a status strip per grouping, then every child on one "behind ↔ ahead" line ---------- */
function classSnapshot(el, groups, part) {      // part: 'strips', 'dots', or both when left out
  const step = termStep(), lim = step * 4, W = el.clientWidth || 640, L = 130, R = 48, plotW = W - L - R;
  const X = g => L + (Math.max(-lim, Math.min(lim, g)) + lim) / (2 * lim) * plotW;
  const strips = groups.map(({ g, rows }) => {
    const c = ST_ORDER.map(k => [k, rows.filter(r => r.s === k).length]).filter(x => x[1]), tot = c.reduce((a, x) => a + x[1], 0), none = rows.length - tot;
    return `<div class="snapRow"><b title="${esc(g.name)}">${esc(g.name)}</b><div class="snapBar" role="img" aria-label="${esc(g.name)}: ${c.map(([k, n]) => `${n} ${ST[k].t}`).join(', ')}">${c.map(([k, n]) =>
      `<span class="st-${k}${k === 'n' ? ' nr' : ''}" style="flex:${n} 1 0" title="${n} ${ST[k].t}">${ST[k].i} ${n}</span>`).join('')}</div><span class="note">${rows.length} student${rows.length === 1 ? '' : 's'}${none ? ` · ${none} without an expectation` : ''}</span></div>`;
  }).join('');
  const rowH = 58, H = groups.length * rowH + 34;
  const dots = groups.map(({ g, rows }, gi) => {
    const y0 = gi * rowH + rowH - 8, stack = {};
    return `<text x="${L - 10}" y="${y0 - 6}" class="ax" text-anchor="end" style="font-weight:700;fill:var(--ink)">${esc(g.name.length > 16 ? g.name.slice(0, 15) + '…' : g.name)}</text><line x1="${L}" x2="${W - R}" y1="${y0}" y2="${y0}" stroke="var(--line)"/>`
      + rows.filter(r => r.d && r.expNow != null).sort((a, b) => (a.d.diff - a.expNow) - (b.d.diff - b.expNow)).map(r => {
        const gap = r.d.diff - r.expNow, bx = Math.round(X(gap) / 12), n = stack[bx] = (stack[bx] || 0) + 1, cx = bx * 12, cy = y0 - 7 - (n - 1) * 11;
        return `<circle cx="${cx}" cy="${Math.max(gi * rowH + 6, cy)}" r="5.5" fill="${stColour(r.s)}" stroke="var(--card)" stroke-width="1.5" tabindex="0" class="sdot"><title>${esc(r.st.name)}: ${r.d.diff} (expected ${r.expNow}) · ${ST[r.s].t}</title></circle>`; }).join('');
  }).join('');
  const ticks = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(t => `<line x1="${X(t * step)}" x2="${X(t * step)}" y1="0" y2="${H - 30}" class="grid"/><text x="${X(t * step)}" y="${H - 12}" class="ax" text-anchor="middle">${t === 0 ? 'expected' : `${Math.abs(t)} term${Math.abs(t) === 1 ? '' : 's'} ${t < 0 ? 'behind' : 'ahead'}`}</text>`).join('');
  el.innerHTML = (part === 'dots' ? '' : `<div class="snapStrips">${strips}</div>`) + (part === 'strips' ? '' : `${part ? '' : '<h4 class="snapH">Every student: behind or ahead of expected</h4>'}
    <div class="chart"><svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Each student's latest reading, behind or ahead of expected">
      ${ticks}<line x1="${X(0)}" x2="${X(0)}" y1="0" y2="${H - 30}" stroke="var(--st-ok)" stroke-width="2.5" stroke-dasharray="1 5" stroke-linecap="round"/>${dots}</svg></div>
    <p class="note">${stLegend(ST_ORDER.filter(k => k !== 'n'))} One term ≈ ${step} difficulty points (from your ⚑ markers). The dotted green line is expected; on track is within 2 of it. Dots past the ends are further out. Hover a dot for the name.</p>`);
}
/* ---------- accuracy × fluency quadrants (group summary) ----------
   Across: accuracy of the latest reading; up: WCPM. Two lines split the four kinds of help:
   accurate and fluent · accurate but slow (fluency practice) · quick but slipping (slow down, self-monitor) · both low (decoding support).
   The lines are the teacher's (saved in this browser): accuracy 95% (easy), fluency the group's median until changed. */
const QUADS = [
  { k: 'af', t: 'Accurate and fluent', n: 'Keep moving them up in difficulty' },
  { k: 'as', t: 'Accurate but slow', n: 'Fluency practice: repeated reading, phrasing' },
  { k: 'qs', t: 'Quick but slipping', n: 'Slow down: check it makes sense, self-correct' },
  { k: 'll', t: 'Both low', n: 'Decoding support: sounds, word attack' }];
let quadRows = [];
const median = a => { const b = [...a].sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
const quadPref = () => { try { return JSON.parse(localStorage.getItem('rrt-quad') || '{}'); } catch { return {}; } };
// a scatter split into four by two lines, with names placed where they fit and a tooltip per dot.
// items: [{ r, x, y }] (r = a group row: r.st, r.s); o: { x0, x1, y0, y1, xCut, yCut, xTicks, yTicks, xFmt, yFmt, xLabel, yLabel, corners: [tl, tr, bl, br], aria, tip(item) }
function scatterQuad(el, items, o) {
  const W = el.clientWidth || 640, H = 380, m = { l: 48, r: 16, t: 14, b: 44 };
  const X = v => m.l + (Math.max(o.x0, Math.min(o.x1, v)) - o.x0) / (o.x1 - o.x0) * (W - m.l - m.r), Y = v => m.t + (1 - (Math.max(o.y0, Math.min(o.y1, v)) - o.y0) / (o.y1 - o.y0)) * (H - m.t - m.b);
  const short = s => { const [f, ...l] = s.split(' '); return l.length ? `${f} ${l[l.length - 1][0]}` : f; };
  const cx = X(o.xCut), cy = Y(o.yCut), lab = (x, y, a, t) => `<text x="${x}" y="${y}" text-anchor="${a}" class="qLab">${t}</text>`;
  // names beside dots where they fit (right, left, above, below), never over another name or dot; the rest are in the lists and tooltips
  const pts = items.map(it => ({ x: X(it.x), y: Y(it.y) })), cw = t => t.length * 7.4;
  const boxes = [[cx - 8 - cw(o.corners[0]), m.t + 2, o.corners[0]], [cx + 8, m.t + 2, o.corners[1]], [cx - 8 - cw(o.corners[2]), H - m.b - 20, o.corners[2]], [cx + 8, H - m.b - 20, o.corners[3]]].map(([x, y, t]) => ({ x, y, w: cw(t), h: 15 }));
  const hits = b => boxes.some(q => b.x < q.x + q.w && b.x + b.w > q.x && b.y < q.y + q.h && b.y + b.h > q.y)
    || pts.some(p => p.x > b.x - 6 && p.x < b.x + b.w + 6 && p.y > b.y - 6 && p.y < b.y + b.h + 6) || b.x < m.l || b.x + b.w > W - m.r || b.y < m.t;
  const names = items.map((it, i) => { const t = short(it.r.st.name), w = t.length * 6.6 + 2, { x, y } = pts[i];
    for (const [bx, by] of [[x + 9, y - 6], [x - 9 - w, y - 6], [x - w / 2, y - 22], [x - w / 2, y + 9]]) {
      const b = { x: bx, y: by, w, h: 13 }; if (!hits(b)) { boxes.push(b); return `<text x="${bx}" y="${by + 10}" class="ax qName">${esc(t)}</text>`; } }
    return ''; });
  const dots = items.map((it, i) => { const { x, y } = pts[i], k = it.r.s && it.r.s !== 'n' ? it.r.s : null, off = it.x < o.x0 ? '◀' : it.x > o.x1 ? '▶' : '';
    return `<g class="qdot" data-i="${i}" tabindex="0"><circle cx="${x}" cy="${y}" r="6.5" fill="${k ? stColour(k) : 'var(--muted)'}" stroke="var(--card)" stroke-width="2"/>${off ? `<text x="${x - 4}" y="${y - 9}" class="ax">${off}</text>` : ''}${names[i]}</g>`; }).join('');
  const [tl, tr, bl, br] = o.corners;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(o.aria)}">
    ${o.xTicks.map(t => `<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${H - m.b}" class="grid"/><text x="${X(t)}" y="${H - m.b + 16}" class="ax" text-anchor="middle">${o.xFmt(t)}</text>`).join('')}
    ${o.yTicks.map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${m.l - 6}" y="${Y(t) + 4}" class="ax" text-anchor="end">${o.yFmt(t)}</text>`).join('')}
    <line x1="${cx}" x2="${cx}" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/><line x1="${m.l}" x2="${W - m.r}" y1="${cy}" y2="${cy}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/>
    ${lab(cx - 8, m.t + 14, 'end', tl)}${lab(cx + 8, m.t + 14, 'start', tr)}${lab(cx - 8, H - m.b - 8, 'end', bl)}${lab(cx + 8, H - m.b - 8, 'start', br)}
    ${dots}
    <text x="${(m.l + W - m.r) / 2}" y="${H - 6}" class="ax" text-anchor="middle" style="font-weight:700;fill:var(--ink)">${esc(o.xLabel)} →</text>
    <text x="12" y="${(m.t + H - m.b) / 2}" class="ax" text-anchor="middle" transform="rotate(-90 12 ${(m.t + H - m.b) / 2})" style="font-weight:700;fill:var(--ink)">${esc(o.yLabel)} →</text></svg><div class="tip" hidden></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip');
  const show = i => { const { x, y } = pts[i]; tip.replaceChildren();
    o.tip(items[i]).filter(Boolean).forEach((t, k) => { const d = document.createElement(k ? 'div' : 'b'); d.textContent = t; tip.append(d); });
    tip.hidden = false; const bw = el.clientWidth, tw = tip.offsetWidth;
    tip.style.left = Math.min(bw - tw - 4, Math.max(4, x / W * bw + 12)) + 'px'; tip.style.top = Math.max(0, y / H * el.clientHeight - tip.offsetHeight / 2) + 'px'; };
  for (const g of svg.querySelectorAll('.qdot')) { g.addEventListener('pointerenter', () => show(+g.dataset.i)); g.addEventListener('focus', () => show(+g.dataset.i)); g.addEventListener('pointerleave', () => { tip.hidden = true; }); g.addEventListener('blur', () => { tip.hidden = true; }); }
}
// four boxes of names under a quadrant chart, laid out like the chart (top-left, top-right, bottom-left, bottom-right)
const quadListsHtml = (groups, items, which) => `<div class="quadLists">${groups.map(q => { const L = items.filter(it => which(it) === q.k);
  return `<div class="quadL"><b>${q.t} <span class="note">(${L.length})</span></b><span class="note">${q.n}</span><div>${L.map(it => `<button class="linkish" data-open="${esc(it.r.st.name)}">${esc(it.r.st.name)}</button>`).join(', ') || '<span class="note">–</span>'}</div></div>`; }).join('')}</div>`;

function quadChart(rows) {
  quadRows = rows; const el = $('#gQuad'), P = rows.filter(r => r.z && r.z.acc != null && r.z.wcpm != null);
  const pref = quadPref(), med = P.length ? Math.round(median(P.map(r => r.z.wcpm))) : 40;
  // the fluency line: typical for their year this term (Hasbrouck & Tindal) when everyone is in one year, else the group's middle
  const yrs = [...new Set(rows.map(r => r.st.year).filter(Boolean))], guide = yrs.length === 1 ? wcpmGuide(yrs[0], curTerm()) : null;
  const aCut = pref.acc ?? 95, wCut = pref.wc ?? guide ?? med; quadCuts = { a: aCut, w: wCut };
  $('#qAcc').value = aCut; $('#qWc').value = wCut;
  $('#qNote').textContent = pref.wc != null ? '' : guide != null ? `(fluency line: typical for ${yrs[0] === 'K' ? 'Kindergarten' : 'Year ' + yrs[0]} Term ${curTerm()}, ${guide}, Hasbrouck & Tindal 2017)` : `(fluency line is this group’s middle WCPM, ${med})`;
  quadOut = [];
  if (!P.length) { el.innerHTML = emptyHtml('No timed readings yet', 'Each child appears here after a reading with accuracy and words per minute.'); $('#gQuadLists').innerHTML = ''; $('#lgQ').innerHTML = ''; return; }
  setTimeout(() => { const lst = $('#gQuadLists'); if (lst) lst.insertAdjacentHTML('afterbegin', fewHtml(P.length, 5, P.length === 1 ? 'child' : 'children')); });
  const yMax = Math.max(wCut * 1.6, ...P.map(r => r.z.wcpm)) * 1.08, y1 = Math.ceil(yMax / 20) * 20;
  const items = P.map(r => ({ r, x: r.z.acc, y: r.z.wcpm }));
  const quad = it => it.x >= aCut ? (it.y >= wCut ? 'af' : 'as') : (it.y >= wCut ? 'qs' : 'll');
  scatterQuad(el, items, { x0: 80, x1: 100, y0: 0, y1, xCut: aCut, yCut: wCut, xTicks: [80, 85, 90, 95, 100], yTicks: niceTicks(0, y1, 5),
    xFmt: t => `${t}%${t === 80 ? ' or less' : ''}`, yFmt: t => t, xLabel: 'Accuracy', yLabel: 'Words correct per minute',
    corners: ['Slow down and self-check', 'Move up', 'Decoding', 'Fluency'], aria: 'Scatter of accuracy against words correct per minute, split into four groups',
    tip: it => [it.r.st.name, `${it.r.z.acc}% accuracy · ${it.r.z.wcpm} WCPM`, `${it.r.z.passage}${it.r.z.diff != null ? ` · difficulty ${it.r.z.diff}` : ''} · ${fmtDate(it.r.z.when)}`, it.r.s && it.r.s !== 'n' ? `${ST[it.r.s].i} ${ST[it.r.s].t}` : '', QUADS.find(q => q.k === quad(it)).t] });
  const used = ST_ORDER.filter(k => P.some(r => r.s === k));
  $('#lgQ').innerHTML = used.length ? `<span>Dot colour: ${stLegend(used)}</span>` : '';
  quadOut = items.map(it => ({ name: it.r.st.name, k: quad(it) }));
  $('#gQuadLists').innerHTML = quadListsHtml(['qs', 'af', 'll', 'as'].map(k => QUADS.find(q => q.k === k)), items, quad)
    + (rows.length > P.length ? `<p class="note">Not shown: ${rows.length - P.length} without a reading that has accuracy and WCPM.</p>` : '');
}
const saveQuad = () => { const p = quadPref(), a = +$('#qAcc').value, w = +$('#qWc').value;
  if (a >= 80 && a <= 100) p.acc = a; if (w > 0) p.wc = w; try { localStorage.setItem('rrt-quad', JSON.stringify(p)); } catch { } quadChart(quadRows); nextSteps(); };
$('#sumBody').addEventListener('change', e => { if (e.target.id === 'qAcc' || e.target.id === 'qWc') saveQuad(); });
$('#sumBody').addEventListener('click', e => {
  if (e.target.id === 'qReset') { try { localStorage.removeItem('rrt-quad'); } catch { } quadChart(quadRows); nextSteps(); }
});
/* ---------- fluency × comprehension: speed compared with typical for the difficulty read, against % of questions right ---------- */
const CQUADS = [
  { k: 'sc', t: 'Slow but understands', n: 'Fluency practice: repeated reading, phrasing' },
  { k: 'pr', t: 'Fluent and understands', n: 'Keep extending: harder texts, deeper questions' },
  { k: 'bo', t: 'Struggling with both', n: 'Support with decoding, fluency and meaning' },
  { k: 'wc', t: 'Fluent, not understanding', n: 'Reads well but misses meaning: teach comprehension strategies, check vocabulary' }];
let compRows = [];
const compPref = () => { try { return +localStorage.getItem('rrt-comp') || 75; } catch { return 75; } };
// typical WCPM at about this difficulty (±4) across every reading in the folder; null if fewer than 5 to go on
function typicalWcpm(d) {
  const all = Object.values(allData || {}).flatMap(x => x.reads || []).filter(x => x.wcpm != null && x.diff != null);
  const near = all.filter(x => Math.abs(x.diff - d) <= 4);
  return near.length >= 5 ? median(near.map(x => x.wcpm)) : null;
}
function compChart(rows) {
  compRows = rows; const el = $('#gComp'), cut = compPref(); $('#qComp').value = cut;
  const items = [], missing = { skipped: [], none: [], never: [], thin: [] };
  for (const r of rows) {
    const c = [...r.R].reverse().find(x => x.comp != null && x.wcpm != null);
    if (!c) {
      (!r.R.length ? missing.never : r.R.some(x => x.qs === 'Skipped' || x.qs === 'Not asked') ? missing.skipped : missing.none).push(r); continue; }
    const typ = c.diff != null ? typicalWcpm(c.diff) : null;
    if (!typ) { missing.thin.push(r); continue; }
    items.push({ r, c, typ, x: Math.round(c.wcpm / typ * 100), y: c.comp });
  }
  const names = L => L.map(r => `<button class="linkish" data-open="${esc(r.st.name)}">${esc(r.st.name)}</button>`).join(', ');
  const miss = [[missing.skipped, 'Questions skipped or not asked', 'ask them next time'], [missing.none, 'No questions on the passages they’ve read', 'add questions to those passages'],
    [missing.thin, 'Not enough readings at their difficulty to compare speed yet', ''], [missing.never, 'Not read yet', '']].filter(m => m[0].length);
  const missHtml = miss.length ? `<div class="compMiss"><b>Not on the chart</b>${miss.map(([L, t, n]) => `<p><span class="note">${t}${n ? ` (${n})` : ''}:</span> ${names(L)}</p>`).join('')}</div>` : '';
  compOut = [];
  if (!items.length) { el.innerHTML = emptyHtml('No comprehension answers yet', 'Children appear here after a reading where you asked the questions.'); $('#lgC').innerHTML = ''; $('#gCompLists').innerHTML = missHtml; return; }
  const quad = it => it.y >= cut ? (it.x >= 100 ? 'pr' : 'sc') : (it.x >= 100 ? 'wc' : 'bo');
  scatterQuad(el, items, { x0: 40, x1: 160, y0: -14, y1: 112, xCut: 100, yCut: cut, xTicks: [40, 70, 100, 130, 160], yTicks: [0, 25, 50, 75, 100],
    xFmt: t => t === 100 ? 'typical' : `${t}%`, yFmt: t => `${t}%`, xLabel: 'Speed compared with typical for that difficulty', yLabel: 'Questions right',
    corners: ['Fluency', 'Move up', 'Decoding', 'Understanding'], aria: 'Scatter of reading speed against comprehension, split into four groups',
    tip: it => [it.r.st.name, `${it.c.comp}% of questions right · ${Q_TYPES.filter(t => it.c.qt[t]).map(t => `${t} ${it.c.qt[t]}`).join(' · ')}`, `${it.c.wcpm} WCPM: ${it.x}% of typical (${Math.round(it.typ)}) for difficulty ${it.c.diff}`,
      `${it.c.passage} · ${fmtDate(it.c.when)}`, it.r.s && it.r.s !== 'n' ? `${ST[it.r.s].i} ${ST[it.r.s].t}` : '', CQUADS.find(q => q.k === quad(it)).t] });
  const used = ST_ORDER.filter(k => items.some(it => it.r.s === k));
  $('#lgC').innerHTML = used.length ? `<span>Dot colour: ${stLegend(used)}</span>` : '';
  compOut = items.map(it => ({ name: it.r.st.name, k: quad(it) }));
  $('#gCompLists').innerHTML = quadListsHtml(['sc', 'pr', 'bo', 'wc'].map(k => CQUADS.find(q => q.k === k)), items, quad) + missHtml;
}
$('#sumBody').addEventListener('change', e => { if (e.target.id === 'qComp') { const v = +e.target.value; if (v >= 10 && v <= 100) try { localStorage.setItem('rrt-comp', v); } catch { } compChart(compRows); nextSteps(); } });
/* ---------- % on track or above per term, one small chart per grouping (same scale), against the school target ---------- */
let trendArgs = null;
const tgtPref = () => { try { return +localStorage.getItem('rrt-target') || 80; } catch { return 80; } };
function trendCards(G, rows) {
  trendArgs = [G, rows]; const tgt = tgtPref(); $('#tgtPct').value = tgt;
  const all = [...new Set(rows.flatMap(r => r.R.map(x => x.tk)).filter(Boolean))].sort((a, b) => { const [ya, ta] = a.split(' T'), [yb, tb] = b.split(' T'); return ya - yb || ta - tb; }).slice(-6);
  if (!all.length) { $('#gTrend').innerHTML = emptyHtml('No readings yet', 'Each term appears here once children have been read in it.'); return; }
  const w = 300, h = 170, m = { l: 46, r: 16, t: 12, b: 28 }, X = i => m.l + (all.length < 2 ? (w - m.l - m.r) / 2 : i / (all.length - 1) * (w - m.l - m.r)), Y = p => m.t + (1 - p / 100) * (h - m.t - m.b);
  $('#gTrend').innerHTML = G.map(g => {
    const kids = rows.filter(r => g.has(r.st));
    const pts = all.map((tk, i) => {
      // each child read that term: on track or above only if their latest book read at 90%+ that term was at or above expected
      const done = kids.map(r => { const rs = r.R.filter(x => x.tk === tk && x.diff != null && x.exp != null); return rs.length ? stuStatus(null, rs) : null; }).filter(Boolean);
      const msr = done.filter(measured); return msr.length ? { i, tk, n: msr.length, p: Math.round(msr.filter(okOrAbove).length / msr.length * 100), thin: done.length < kids.length / 2 } : null; }).filter(Boolean);
    const line = pts.length > 1 ? `<polyline points="${pts.map(p => `${X(p.i)},${Y(p.p)}`).join(' ')}" fill="none" stroke="${SERIES[0]}" stroke-width="2.5" stroke-linejoin="round"/>` : '';
    const last = pts[pts.length - 1];
    return `<div class="trendCard"><b title="${esc(g.name)}">${esc(g.name)}</b><svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(g.name)}: ${pts.map(p => `${p.tk} ${p.p}% of ${p.n}`).join(', ')}">
      ${[0, 50, 100].map(t => `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${m.l - 5}" y="${Y(t) + 4}" class="ax" text-anchor="end">${t}%</text>`).join('')}
      <line x1="${m.l}" x2="${w - m.r}" y1="${Y(tgt)}" y2="${Y(tgt)}" stroke="var(--st-ok)" stroke-width="2.5" stroke-dasharray="1 5" stroke-linecap="round"/>
      ${line}${pts.map(p => `<circle cx="${X(p.i)}" cy="${Y(p.p)}" r="4.5" fill="${p.thin ? 'var(--card)' : SERIES[0]}" stroke="${SERIES[0]}" stroke-width="2"><title>${p.tk}: ${p.p}% on track or above (${p.n} of ${kids.length} read)</title></circle>`).join('')}
      ${all.map((tk, i) => `<text x="${X(i)}" y="${h - 6}" class="ax" text-anchor="middle">${tk.split(' ')[1]}</text>`).join('')}</svg>
      <span class="trendNow">${last ? `<b>${last.p}%</b> in ${esc(last.tk)} <span class="note">· n = ${last.n} of ${kids.length}</span>${last.p >= tgt ? ' <span class="st st-ok">● at target</span>' : ''}` : '<span class="note">No readings yet</span>'}</span></div>`;
  }).join('');
}
/* ---------- the mix (25 Dec 2026): the Progress sentence and the fold headlines ---------- */
function termPcts(rows) {
  const tks = [...new Set(rows.flatMap(r => r.R.map(x => x.tk)).filter(Boolean))].sort((a, b) => { const [ya, ta] = a.split(' T'), [yb, tb] = b.split(' T'); return ya - yb || ta - tb; });
  return tks.map(tk => { const done = rows.map(r => { const rs = r.R.filter(x => x.tk === tk && x.diff != null && x.exp != null); return rs.length ? stuStatus(null, rs) : null; }).filter(Boolean).filter(measured);
    return done.length ? { tk, p: Math.round(done.filter(okOrAbove).length / done.length * 100), n: done.length } : null; }).filter(Boolean);
}
const tkName = tk => `Term ${tk.split(' T')[1]}${tk.split(' T')[0] == new Date().getFullYear() ? '' : ' ' + tk.split(' T')[0]}`;
function progHeads(rows) {
  const P = termPcts(rows), last = P[P.length - 1], prev = P[P.length - 2], peak = P.reduce((m, x) => !m || x.p > m.p ? x : m, null);
  const stale = rows.filter(r => (r.s === 'b' || r.s === 'wb') && (!r.z || Date.now() - r.z.when >= 28 * 864e5)).length;
  let line = !last ? 'No terms to compare yet: each term appears once children have been read in it.'
    : !prev ? `<b>${last.p}% on track or above in ${tkName(last.tk)}.</b> From next term you’ll see how that changes.`
    : `<b>${last.p >= prev.p + 5 ? `More on track than in ${tkName(prev.tk)}` : last.p <= prev.p - 5 ? `Fewer on track than in ${tkName(prev.tk)}` : `About as many on track as in ${tkName(prev.tk)}`}</b> (${prev.p}% → ${last.p}%).${peak && peak !== last && peak.p >= last.p + 5 ? ` The best this year was ${peak.p}% in ${tkName(peak.tk)}.` : ''}`;
  if (last && stale) line += ` ${stale} behind ${stale === 1 ? 'hasn’t' : 'haven’t'} been read for 4 weeks or more, so ${stale === 1 ? 'their level' : 'their levels'} may be out of date.`;
  if ($('#gProgLine')) $('#gProgLine').innerHTML = line;
  if ($('#fhTrend')) $('#fhTrend').textContent = P.length ? P.slice(-4).map(x => `${tkName(x.tk).replace('Term ', 'T')} ${x.p}%`).join(' · ') : 'no terms yet';
  const latest = rows.map(r => r.z).filter(z => z && z.acc != null), wc = rows.map(r => r.z).filter(z => z && z.wcpm != null);
  const yrs = [...new Set(rows.map(r => r.st.year).filter(Boolean))], typ = yrs.length === 1 ? wcpmGuide(yrs[0], curTerm()) : null;
  if ($('#fhAcc')) $('#fhAcc').textContent = latest.length ? `latest readings: average accuracy ${Math.round(mean(latest.map(z => z.acc)))}%${wc.length ? ` · ${Math.round(mean(wc.map(z => z.wcpm)))} WCPM${typ != null ? ` (typical ${typ})` : ''}` : ''}` : 'no readings yet';
  const offs = rows.filter(r => r.d && r.expNow != null && r.s !== 'f').map(r => termsOff(r.d.diff, r.expNow));
  if ($('#fhBand')) $('#fhBand').textContent = offs.length ? `the middle child is ${termsTxt(Math.round(median(offs) * 2) / 2)} now` : 'no readings yet';
  if ($('#fhDiff')) { const ds = rows.filter(r => r.d && r.s !== 'f'), ex = rows.filter(r => r.expNow != null); $('#fhDiff').textContent = ds.length ? `average ${Math.round(mean(ds.map(r => r.d.diff)))} now${ex.length ? `, expected ${Math.round(mean(ex.map(r => r.expNow)))}` : ''}` : 'no readings yet'; }
}
// "Why these groups?": for each child, the three questions that decide their idea
function whyTable() {
  const el = $('#gWhy'); if (!el) return;
  const comp = Object.fromEntries(compRows.map(r => { const c = [...r.R].reverse().find(x => x.comp != null); return [r.st.name, c ? c.comp : null]; }));
  const ideaOf = n => (nsGroups.find(x => x.names.includes(n)) || {}).t || '–';
  const yes = '<span class="yn y">✓ yes</span>', no = '<span class="yn n">✗ not yet</span>', na = '<span class="note">–</span>';
  const L = grpRows.filter(r => r.s !== 'f' && r.z).sort((a, b) => nsGroups.findIndex(x => x.names.includes(a.st.name)) - nsGroups.findIndex(x => x.names.includes(b.st.name)) || a.st.name.localeCompare(b.st.name));
  el.innerHTML = L.length ? `<div class="prio"><table><thead><tr><th>Child</th><th>Accurate (${quadCuts.a}%+)</th><th>Fluent (${quadCuts.w}+ WCPM)</th><th>Understands (${compPref()}%+ of questions)</th><th>So the idea is</th></tr></thead><tbody>
    ${L.map(r => `<tr><td><button class="linkbtn" data-open="${esc(r.st.name)}">${esc(r.st.name)}</button></td><td>${r.z.acc == null ? na : r.z.acc >= quadCuts.a ? yes : no}</td><td>${r.z.wcpm == null ? na : r.z.wcpm >= quadCuts.w ? yes : no}</td>
      <td>${comp[r.st.name] == null ? '<span class="note">not asked</span>' : comp[r.st.name] >= compPref() ? yes : no}</td><td>${esc(ideaOf(r.st.name))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nobody has been read yet.</p>';
}
// Coverage: one line and the action (the week grid was removed: “Last read” already shows who’s due)
let coverRows = [];
function coverLine(rows) {
  coverRows = rows; const tk = `${new Date().getFullYear()} T${curTerm()}`, kids = rows.filter(r => r.s !== 'f'), gaps = kids.filter(r => !r.R.some(x => x.tk === tk));
  $('#gCover').innerHTML = `<p class="gActLine"><b>${kids.length - gaps.length} of ${kids.length} heard in Term ${curTerm()}.</b> ${gaps.length ? `Not yet: ${gaps.slice(0, 8).map(r => `<button class="linkish" data-open="${esc(r.st.name)}">${esc(r.st.name)}</button>`).join(', ')}${gaps.length > 8 ? ` and ${gaps.length - 8} more` : ''}.` : 'Everyone has been heard.'}</p>
    ${gaps.length ? `<button class="btn pri" id="coverRec">● Record the ${gaps.length} not heard yet</button>` : ''}`;
}
/* ---------- coverage: who has been read in which week of a term (a reading, not how it went: no status colours) ---------- */
let coverTk = '';
function coverage(rows) {      // the week grid (no longer shown since 25 Dec 2026; kept for a possible Coverage view)
  coverRows = rows; const now = new Date(), curTk = `${now.getFullYear()} T${curTerm()}`;
  const tks = [...new Set([curTk, ...rows.flatMap(r => r.R.map(x => x.tk)).filter(Boolean)])].sort((a, b) => { const [ya, ta] = a.split(' T'), [yb, tb] = b.split(' T'); return yb - ya || tb - ta; });
  if (!tks.includes(coverTk)) coverTk = curTk;
  const wk = x => parseInt(String(x.week).replace(/\D/g, ''), 10) || null;
  const inT = rows.map(r => ({ r, rs: r.R.filter(x => x.tk === coverTk) }));
  const maxW = Math.max(10, ...inT.flatMap(o => o.rs.map(wk)).filter(Boolean)), weeks = Array.from({ length: maxW }, (_, i) => i + 1);
  const gaps = inT.filter(o => !o.rs.length).map(o => o.r.st.name);
  $('#gCover').innerHTML = `<div class="quadSet"><label>Term <select id="coverTk">${tks.map(t => `<option${t === coverTk ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <span class="note">${inT.length - gaps.length} of ${inT.length} heard${gaps.length ? `, ${gaps.length} not yet` : ': everyone'}</span>
      ${gaps.length && coverTk === curTk ? `<button class="btn sm pri" id="coverRec">● Record the ${gaps.length} not heard yet</button>` : ''}</div>
    <div class="coverWrap"><table class="coverTbl"><thead><tr><th>Student</th>${weeks.map(w => `<th>W${w}</th>`).join('')}<th>This term</th></tr></thead><tbody>
    ${inT.sort((a, b) => a.r.st.name.localeCompare(b.r.st.name)).map(({ r, rs }) => `<tr><th scope="row"><button class="linkish" data-open="${esc(r.st.name)}">${esc(r.st.name)}</button></th>${weeks.map(w => { const n = rs.filter(x => wk(x) === w);
      return `<td>${n.length ? `<span class="cv" title="${esc(n.map(x => `${x.passage} · ${fmtDate(x.when)}`).join('\n'))}">${n.length > 1 ? n.length : ''}</span>` : ''}</td>`; }).join('')}
      <td class="${rs.length ? '' : 'cvNone'}">${rs.length ? `${rs.length} reading${rs.length === 1 ? '' : 's'}` : 'Not yet'}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">A filled square is a reading that week (a number = more than one). It shows who has been heard, not how they went, so it’s safe to share when planning who assesses whom.</p>`;
}
$('#sumBody').addEventListener('change', e => {
  if (e.target.id === 'coverTk') { coverTk = e.target.value; coverage(coverRows); }
  if (e.target.id === 'tgtPct') { const v = +e.target.value; if (v >= 10 && v <= 100) try { localStorage.setItem('rrt-target', v); } catch { } if (trendArgs) trendCards(...trendArgs); }
});
$('#sumBody').addEventListener('click', e => {
  if (e.target.id === 'coverRec') { const tk = `${new Date().getFullYear()} T${curTerm()}`; startList(`Not heard yet in Term ${curTerm()}`, coverRows.filter(r => r.s !== 'f' && !r.R.some(x => x.tk === tk)).map(r => r.st.name)); }
  if (e.target.id === 'gRecStale') startList('Behind, not read for 4 weeks', grpRows.filter(r => (r.s === 'b' || r.s === 'wb') && (!r.z || Date.now() - r.z.when >= 28 * 864e5)).map(r => r.st.name));
});
// the current school term: the one confirmed for Record, or a guess from the date (NSW terms)
function curTerm() { if (typeof termConfirmed === 'function' && termConfirmed()) return +$('#termSel').value; const m = new Date().getMonth(); return m < 4 ? 1 : m < 6 ? 2 : m < 9 ? 3 : 4; }
/* ---------- a bar per student: highest difficulty read; ? outline if never read; dotted expected, solid group average ---------- */
function barChart(el, items, lg) {
  items = [...items].sort((a, b) => (b.best ? b.best.diff : -1) - (a.best ? a.best.diff : -1) || a.name.localeCompare(b.name));
  const W = el.clientWidth || 640, n = items.length, many = n > 12, H = many ? 300 : 270, m = { l: 40, r: 92, t: 16, b: many ? 70 : 40 };
  const done = items.filter(x => x.best), avg = done.length ? Math.round(mean(done.map(x => x.best.diff)) * 10) / 10 : null;
  const exps = items.map(x => x.exp).filter(v => v != null), oneExp = exps.length && exps.every(v => v === exps[0]) ? exps[0] : null;
  const top = Math.max(10, ...done.map(x => x.best.diff), ...exps), y1 = Math.min(100, Math.ceil((top + 5) / 10) * 10);
  const band = (W - m.l - m.r) / Math.max(1, n), bw = Math.max(8, Math.min(40, band * 0.62));
  const X = i => m.l + band * i + band / 2, Y = v => m.t + (1 - v / y1) * (H - m.t - m.b), base = Y(0);
  const short = s => { const [f, ...l] = s.split(' '); return l.length ? `${f} ${l[l.length - 1][0]}` : f; };
  const ticks = niceTicks(0, y1, 4);
  items.forEach(x => { x.k = x.best && x.exp != null ? statusOf(x.best.diff, x.exp) : x.best ? 'x' : 'n'; });
  const kCol = k => k === 'x' ? 'var(--muted)' : stColour(k), used = ST_ORDER.filter(k => k !== 'n' && items.some(x => x.k === k));
  lg.innerHTML = (used.length ? `<span>${stLegend(used)}</span>` : '') + `<span><svg width="14" height="14" aria-hidden="true"><rect x="1" y="1" width="12" height="12" rx="2" fill="url(#hatch-x)" stroke="var(--muted)"/></svg>Striped: not at 90% yet</span>`
    + `<span><svg width="14" height="14" aria-hidden="true"><rect x="1.5" y="1.5" width="11" height="11" rx="2" fill="none" stroke="var(--muted)" stroke-dasharray="3 2"/></svg>? Not read yet</span>`
    + (exps.length ? `<span><svg width="26" height="10" aria-hidden="true"><line x1="1" x2="25" y1="5" y2="5" stroke="var(--st-ok)" stroke-width="2.5" stroke-dasharray="1 5" stroke-linecap="round"/></svg>Expected</span>` : '')
    + (avg != null ? `<span><svg width="26" height="10" aria-hidden="true"><line x1="1" x2="25" y1="5" y2="5" stroke="${SERIES[0]}" stroke-width="2"/></svg>Group average</span>` : '')
;
  if (!n) { el.innerHTML = '<p class="note">No students in this grouping.</p>'; return; }
  const bars = items.map((x, i) => {
    const cx = X(i), lab = many ? `<text x="${cx}" y="${base + 12}" class="ax" text-anchor="end" transform="rotate(-40 ${cx} ${base + 12})">${esc(short(x.name))}</text>` : `<text x="${cx}" y="${base + 16}" class="ax" text-anchor="middle">${esc(short(x.name))}</text>`;
    const expTick = x.exp != null && oneExp == null ? `<line x1="${cx - band * 0.45}" x2="${cx + band * 0.45}" y1="${Y(x.exp)}" y2="${Y(x.exp)}" stroke="var(--st-ok)" stroke-width="2.5" stroke-dasharray="1 5" stroke-linecap="round"/>` : '';
    if (!x.best) { const h = Math.min(46, (base - m.t) * 0.3);
      return `<g class="bar" data-i="${i}" tabindex="0"><rect x="${cx - bw / 2}" y="${base - h}" width="${bw}" height="${h}" rx="4" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="4 3"/><text x="${cx}" y="${base - h / 2 + 6}" text-anchor="middle" class="qm">?</text>${expTick}${lab}</g>`; }
    const y = Y(x.best.diff), h = base - y, r = Math.min(4, h / 2);
    const d = `M${cx - bw / 2} ${base}V${y + r}Q${cx - bw / 2} ${y} ${cx - bw / 2 + r} ${y}H${cx + bw / 2 - r}Q${cx + bw / 2} ${y} ${cx + bw / 2} ${y + r}V${base}Z`;
    const icon = x.k !== 'x' && h > 20 && bw >= 16 ? `<text x="${cx}" y="${y + 14}" text-anchor="middle" class="bIcon"${x.reached ? '' : ` style="fill:${kCol(x.k)}"`}>${ST[x.k].i}</text>` : '';
    return `<g class="bar" data-i="${i}" tabindex="0"><path d="${d}" fill="${x.reached ? kCol(x.k) : `url(#hatch-${x.k})`}" stroke="${kCol(x.k)}" stroke-width="1.5"/>${icon}${expTick}${lab}</g>`;
  }).join('');
  const hline = (v, cls, stroke, dash, label) => `<line x1="${m.l}" x2="${W - m.r + 4}" y1="${Y(v)}" y2="${Y(v)}" stroke="${stroke}" stroke-width="${dash ? 2.5 : 2}" ${dash ? `stroke-dasharray="${dash}" stroke-linecap="round"` : ''} class="${cls}"/><text x="${W - m.r + 8}" y="${Y(v) + 4}" class="ax refl" style="fill:var(--ink)">${label}</text>`;
  const lines = [oneExp != null ? hline(oneExp, 'expL', 'var(--st-ok)', '1 5', `Expected ${oneExp}`) : '', avg != null ? hline(avg, 'avgL', SERIES[0], '', `Average ${avg}`) : ''];
  if (oneExp != null && avg != null && Math.abs(Y(oneExp) - Y(avg)) < 14) lines[Y(avg) < Y(oneExp) ? 1 : 0] = lines[Y(avg) < Y(oneExp) ? 1 : 0].replace(/y="([\d.]+)" class="ax refl"/, (s, y) => `y="${+y - 8}" class="ax refl"`), lines[Y(avg) < Y(oneExp) ? 0 : 1] = lines[Y(avg) < Y(oneExp) ? 0 : 1].replace(/y="([\d.]+)" class="ax refl"/, (s, y) => `y="${+y + 8}" class="ax refl"`);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Highest difficulty read by each student${avg != null ? `, group average ${avg}` : ''}${oneExp != null ? `, expected ${oneExp}` : ''}">
    <defs>${['wb', 'b', 'ok', 'a', 'x'].map(k => `<pattern id="hatch-${k}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--card)"/><line x1="0" y1="0" x2="0" y2="6" stroke="${kCol(k)}" stroke-width="2.5"/></pattern>`).join('')}</defs>
    ${ticks.map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${m.l - 6}" y="${Y(t) + 4}" class="ax" text-anchor="end">${t}</text>`).join('')}
    ${bars}${lines.join('')}<line x1="${m.l}" x2="${W - m.r}" y1="${base}" y2="${base}" stroke="var(--muted)"/></svg><div class="tip" hidden></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip');
  const show = i => { const x = items[i], cx = X(i); tip.replaceChildren();
    const lines = [x.name, x.best ? `Highest: ${x.best.diff}${x.best.label ? ` (${x.best.label})` : ''}${x.reached ? '' : ', not at 90% yet'}` : 'Not read yet', x.best ? `${x.best.passage} · ${fmtDate(x.best.when)}${x.best.acc != null ? ` · ${x.best.acc}%` : ''}` : '',
      x.exp != null ? `Expected now: ${x.exp}${x.best ? ` · ${vsTag(x.best.diff, x.exp).replace(/<[^>]+>/g, '').trim()}` : ''}` : (x.year ? 'No ⚑ marker for this year and term' : 'No school year set')];
    lines.filter(Boolean).forEach((t, k) => { const d = document.createElement(k ? 'div' : 'b'); d.textContent = t; tip.append(d); });
    tip.hidden = false; const bwid = el.clientWidth, tw = tip.offsetWidth, top = x.best ? Y(x.best.diff) : base - 46;
    tip.style.left = Math.min(bwid - tw - 4, Math.max(4, cx / W * bwid - tw / 2)) + 'px'; tip.style.top = Math.max(0, top / H * el.clientHeight - tip.offsetHeight - 10) + 'px'; };
  svg.addEventListener('pointermove', e => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W; const i = Math.floor((x - m.l) / band); if (i >= 0 && i < n) show(i); else tip.hidden = true; });
  svg.addEventListener('pointerleave', () => { tip.hidden = true; });
  for (const g of svg.querySelectorAll('.bar')) { g.addEventListener('focus', () => show(+g.dataset.i)); g.addEventListener('blur', () => { tip.hidden = true; }); }
}
/* ---------- a line chart: one measure, dates along the bottom, one or more series ---------- */
function lineChart(el, series, o) {
  series = series.filter(s => s.pts.length);
  const all = series.flatMap(s => s.pts);
  const pStatus = (s, p) => s.colourBy === 'status' && p.r ? statusOf(p.y, p.r.exp) : null;
  if (o.legend) o.legend.innerHTML = series.map(s => s.band ? `<span><svg width="26" height="10" aria-hidden="true"><line x1="1" x2="25" y1="5" y2="5" stroke="var(--st-ok)" stroke-width="2.5" stroke-dasharray="1 4" stroke-linecap="round"/></svg>${esc(s.name)}</span>`
      : `<span><svg width="26" height="10" aria-hidden="true"><line x1="1" x2="25" y1="5" y2="5" stroke="${s.colour}" stroke-width="2.5" ${s.dash ? 'stroke-dasharray="5 4"' : ''}/></svg>${esc(s.name)}</span>`).join('')
    + (o.bands && all.some(p => p.r) ? Object.keys(BAND_COL).map(b => `<span><i class="dot" style="background:${BAND_COL[b]}"></i>${BAND_ICON[b]} ${BAND_FIT[b]}</span>`).join('') : '')
    + (series.some(s => s.colourBy === 'status') ? (() => { const ks = ST_ORDER.filter(k => series.some(s => s.pts.some(p => pStatus(s, p) === k))); return ks.length ? `<span>${stLegend(ks)}</span>` : ''; })() : '');
  if (!all.length) { el.innerHTML = emptyHtml('Nothing to draw yet', 'Each saved reading adds a point. A line needs two.'); return; }
  const W = el.clientWidth || 640, H = el.classList.contains('sm') ? 190 : o.tall ? 320 : 260, m = { l: 40, r: o.yearBands && o.yearBands.length ? 118 : 16, t: o.cols && o.cols.length ? 30 : 14, b: 30 };
  const ys = all.map(p => p.y); let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (o.lo != null) y0 = Math.min(y0, o.lo);
  if (o.hi != null) y1 = Math.max(y1, o.hi);
  if (o.okBand) { y0 = Math.min(y0, -1); y1 = Math.max(y1, 1); }
  const pad = o.pad ?? Math.max(2, (y1 - y0) * 0.15);
  y0 = Math.max(o.min ?? -Infinity, Math.floor(y0 - pad)); y1 = Math.min(o.max ?? Infinity, Math.ceil(y1 + pad)); if (y1 === y0) y1 = y0 + 1;
  const xs = all.map(p => +p.x), x0 = Math.min(...xs), x1 = Math.max(...xs), span = x1 - x0 || 864e5;
  const X = t => m.l + (x1 === x0 ? (W - m.l - m.r) / 2 : (t - x0) / span * (W - m.l - m.r)), Y = v => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
  const ticks = niceTicks(y0, y1, 4), nT = Math.max(2, Math.floor((W - 60) / 110)), dTicks = x1 === x0 ? [x0] : Array.from({ length: nT }, (_, i) => x0 + (x1 - x0) * i / (nT - 1));
  const unit = o.unit || '';
  const flat = series.flatMap((s, si) => s.pts.map(p => ({ ...p, si })));
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(o.name)} over time: ${series.map(s => esc(s.name)).join(', ')}">
    ${ticks.map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${m.l - 6}" y="${Y(t) + 4}" class="ax" text-anchor="end">${t}${unit}</text>`).join('')}
    ${(o.cols || []).map(c => { const a = Math.max(m.l, X(c.x0)), b = Math.min(W - m.r, X(c.x1)), w = b - a; if (w <= 0) return '';
      const fit = Math.floor((w - 8) / 6.6), lab = fit >= 4 ? (c.label.length > fit ? c.label.slice(0, fit - 1) + '…' : c.label) : '';
      return `<g class="gcol"><title>${esc(c.label)}</title><rect x="${a}" y="${m.t - 16}" width="${w}" height="${H - m.b - m.t + 16}" fill="${c.colour}" opacity=".16"/><rect x="${a}" y="${m.t - 16}" width="${w}" height="3" fill="${c.colour}"/>${lab ? `<text x="${a + 5}" y="${m.t - 3}" class="ax" style="font-weight:700;fill:var(--ink)">${esc(lab)}</text>` : ''}</g>`; }).join('')}
    ${(o.yearBands || []).filter(b => b.hi > y0 && b.lo < y1).map(b => { const lo = Math.max(b.lo, y0), hi = Math.min(b.hi, y1);
      return `${b.hi < y1 ? `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(b.hi)}" y2="${Y(b.hi)}" stroke="var(--muted)" stroke-dasharray="2 4" opacity=".8"/>` : ''}<text x="${W - m.r + 8}" y="${(Y(lo) + Y(hi)) / 2 + 4}" class="ax" style="font-weight:700;fill:${b.colour || 'var(--ink)'}">${esc(b.label)}</text>`; }).join('')}
    ${o.okBand ? `<rect x="${m.l}" width="${W - m.l - m.r}" y="${Y(o.okBand)}" height="${Y(-o.okBand) - Y(o.okBand)}" class="okBand"/>` : ''}
    ${(o.refs || []).filter(r => r[0] >= y0 && r[0] <= y1).map((r, k) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(r[0])}" y2="${Y(r[0])}" class="ref"/><text x="${m.l + 6}" y="${Y(r[0]) + (k ? 13 : -4)}" class="ax refl">${r[1]}</text>`).join('')}
    ${dTicks.map(t => `<text x="${X(t)}" y="${H - 8}" class="ax" text-anchor="middle">${x1 - x0 < 2 * 864e5 ? new Date(t).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }) : new Date(t).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', ...(x1 - x0 > 300 * 864e5 ? { year: '2-digit' } : {}) })}</text>`).join('')}
    ${series.map(s => s.pts.length > 1 ? `<path d="${s.pts.map((p, i) => (i ? 'L' : 'M') + X(+p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${s.colour}" stroke-width="${s.band ? 2.5 : 2}" stroke-linejoin="round" stroke-linecap="round" ${s.band ? 'stroke-dasharray="1 5"' : s.dash ? 'stroke-dasharray="6 5"' : ''}/>` : '').join('')}
    <line class="cross" y1="${m.t}" y2="${H - m.b}" x1="0" x2="0" visibility="hidden"/>
    ${flat.map((p, i) => { const s = series[p.si], r = s.band ? 2.5 : s.dash ? 3.5 : s.small ? 4.5 : s.big ? 9 : s.colourBy === 'status' ? 7 : 5.5, k = pStatus(s, p);
      const fill = k ? stColour(k) : s.colourBy && p.r ? BAND_COL[p.r.band] || s.colour : s.dash || s.band ? 'var(--card)' : s.colour;
      return `<circle cx="${X(+p.x)}" cy="${Y(p.y)}" r="${r}" fill="${fill}" stroke="${s.dash || s.band ? s.colour : 'var(--card)'}" stroke-width="2" class="pt" data-i="${i}" tabindex="0"/>`; }).join('')}
  </svg><div class="tip" hidden></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), cross = el.querySelector('.cross');
  const show = i => { const p = flat[i], s = series[p.si], cx = X(+p.x), cy = Y(p.y), r = p.r;
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
    tip.replaceChildren();
    const k = pStatus(s, p);
    const lines = p.tip || [`${s.name}: ${p.y}${unit}`, ...(k ? [`${ST[k].i} ${ST[k].t} (expected ${r.exp})`] : []), ...(r ? [fmtDate(r.when) + ` · T${r.term ?? ''} W${r.week}`, r.passage + (r.label ? ` (${r.label})` : ''), r.acc != null ? `${BAND_ICON[r.band] || ''} ${r.acc}% ${r.band}${r.wcpm != null ? ` · ${r.wcpm} WCPM` : ''}` : ''] : [])];
    lines.filter(Boolean).forEach((t, k) => { const d = document.createElement(k ? 'div' : 'b'); d.textContent = t; tip.append(d); });
    tip.hidden = false; const bw = el.clientWidth, tw = tip.offsetWidth; tip.style.left = Math.min(bw - tw - 4, Math.max(4, cx / W * bw - tw / 2)) + 'px'; tip.style.top = Math.max(0, cy - tip.offsetHeight - 14) + 'px'; };
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', e => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * H;
    let best = 0, bd = Infinity; flat.forEach((p, i) => { const d = Math.hypot(X(+p.x) - x, (Y(p.y) - y) * 0.6); if (d < bd) { bd = d; best = i; } }); show(best); });
  svg.addEventListener('pointerleave', hide);
  for (const c of svg.querySelectorAll('.pt')) { c.addEventListener('focus', () => show(+c.dataset.i)); c.addEventListener('blur', hide); }
}
function niceTicks(a, b, n) {
  const step0 = (b - a) / n, mag = 10 ** Math.floor(Math.log10(step0)), step = [1, 2, 5, 10].map(k => k * mag).find(s => s >= step0) || mag * 10;
  const out = []; for (let t = Math.ceil(a / step) * step; t <= b + 1e-9; t += step) out.push(Math.round(t * 100) / 100); return out;
}

/* ---------- recordings: play one, or play all in date order ---------- */
async function playAt(i) {
  const D = sumData; if (!D) return;
  while (i < D.reads.length && !D.reads[i].rec) i++;
  if (i < 0 || i >= D.reads.length) { stopPlay(); $('#plNow').textContent = playAll ? '✓ Played every recording.' : ''; playAll = false; return; }
  const x = D.reads[i], f = await fileIn(D.sDir, x.rec);
  if (!f) { $('#plNow').textContent = `No recording for ${x.date} in the folder (it may have been tidied away to save space).`; if (playAll) return playAt(i + 1); return; }
  if (sumAudioUrl) URL.revokeObjectURL(sumAudioUrl); sumAudioUrl = URL.createObjectURL(f);
  const a = $('#sumAudio'); a.src = sumAudioUrl; playIdx = i;
  if (typeof waveFor === 'function') waveFor($('#sumWave'), a, f);      // its shape, with a playhead to move through it
  for (const tr of document.querySelectorAll('.sumTbl tr[data-ri]')) tr.classList.toggle('playing', +tr.dataset.ri === i);
  const row = document.querySelector(`.sumTbl tr[data-ri="${i}"]`); if (row) row.scrollIntoView({ block: 'nearest' });
  const n = D.reads.filter(r => r.rec).length, k = D.reads.slice(0, i + 1).filter(r => r.rec).length;
  $('#plNow').textContent = `${playAll ? `Playing ${k} of ${n}: ` : 'Playing: '}${fmtDate(x.when)} · ${x.passage}`;
  try { await a.play(); } catch { }
}
/* Delete one reading for good: its folder (recording, marked sheet, words and questions files) and its row in the
   student's readings.csv, after a warning; then the masters, known words and summaries are rebuilt. */
async function deleteReading(x) {
  const D = sumData, first = x.student.split(' ')[0];
  if (!(await ask(`<b>Delete ${esc(first)}’s reading of “${esc(x.passage)}” on ${esc(fmtDate(x.when))}?</b> This removes the recording, marked sheet and results for good. It can’t be undone.`, 'Delete reading', 'Cancel'))) return;
  stopPlay();
  if (x.id) { deletedReadings.add(x.id); if (res && res.id === x.id) clearTimeout(saveTimer); }      // a save still waiting must not write it back
  const sDir = D.sDir, fname = `${safeName(x.student)} - readings.csv`;
  // the reading's own folder: from its recording's path, or by its date, term, week and passage
  let dir = x.base && x.base.includes('/') ? x.base.split('/')[0] : '';
  if (!dir && sDir) {
    const stem = safeName(`${ymd(x.when)} (T${x.term || '?'} W${String(x.week || '?').padStart(2, '0')}) - ${x.passage}`), hits = [];
    for await (const [n, h] of sDir.entries()) if (h.kind === 'directory' && (n === stem || n.startsWith(stem + ' ('))) hits.push(n);
    if (hits.length === 1) dir = hits[0];
  }
  try { await oneAtATime('readings:' + safeName(x.student).toLowerCase(), async () => {
    const rows = parseCsv(await readText(sDir, fname) || ''), h = rows[0] || [], ci = k => h.indexOf(k);
    const keep = [h, ...rows.slice(1).filter(r => x.id ? r[ci('Reading ID')] !== x.id
      : !(r[ci('Date')] === x.date && r[ci('Passage')] === x.passage && String(r[ci('Term')]) === String(x.term ?? '') && String(r[ci('Week')]) === String(x.week)))];
    if (keep.length === rows.length) throw new Error('That reading isn’t in the readings file any more.');
    await writeFile(sDir, fname, csvFile(keep));
  }); } catch (e) { if (x.id) deletedReadings.delete(x.id); console.warn(e); $('#plNow').textContent = `Not deleted: ${e.message && !/^[A-Z][a-z]+Error/.test(e.name || '') ? e.message : 'the readings file couldn’t be changed (is it open in Excel?).'}`; return; }
  let left = '';
  if (dir) { try { await sDir.removeEntry(dir, { recursive: true }); } catch (e) { console.warn(e); left = ` Its folder “${dir}” couldn’t be removed (is a file in it open?), so delete it by hand.`; } }
  else if (x.base) { for (const ext of ['.mp3', '.webm', '.m4a', '.wav', ' - sheet.pdf', ' - sheet.html', ' - words.csv', ' - questions.csv']) { try { await sDir.removeEntry(x.base + ext); } catch { } } }
  else left = ' Its files couldn’t be found automatically, so check the student’s folder.';
  // a reading from this session: off the session list too, so the student list and Today's list stop showing it as done (15 Dec 2026)
  for (let k = session.length - 1; k >= 0; k--) if (x.id && session[k].id === x.id) session.splice(k, 1);
  renderSession();
  try { await rebuildMasters(); } catch (e) { console.warn(e); }
  if (typeof refreshWordFile === 'function') await refreshWordFile(x.student);      // known words come from the readings
  allData = null; wantStudent = x.student; await openSummaries(true);
  say(`✓ Deleted ${first}’s reading of “${x.passage}” (${fmtDate(x.when)}).${left}`);
}
function stopPlay() { const a = $('#sumAudio'); if (a) a.pause(); playIdx = -1; for (const tr of document.querySelectorAll('.sumTbl tr.playing')) tr.classList.remove('playing'); }
$('#sumBody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || !sumData || sumMode !== 'one') return;
  if (b.dataset.play) { playAll = false; playAt(+b.dataset.play); }
  else if (b.id === 'plAll') { playAll = true; playAt(0); }
  else if (b.id === 'plNext') playAt(playIdx + 1);
  else if (b.id === 'plPrev') { let i = playIdx - 1; while (i > 0 && !sumData.reads[i].rec) i--; playAt(Math.max(0, i)); }
  else if (b.id === 'plPause') { const a = $('#sumAudio'); if (a.paused) a.play().catch(() => { }); else a.pause(); }
  else if (b.dataset.delrd) deleteReading(sumData.reads[+b.dataset.delrd]);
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
// One student's difficulty chart: All years / This year, and Show their groups (19 Dec 2026)
$('#sumBody').addEventListener('click', e => { const b = e.target.closest('[data-chy]'); if (!b) return;
  chYears = b.dataset.chy; try { localStorage.setItem('rrt-chyears', chYears); } catch { }
  document.querySelectorAll('[data-chy]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.chy === chYears))); drawOne(); });
$('#sumBody').addEventListener('change', e => { if (e.target.id !== 'chGrp') return;
  chGroups = e.target.checked; try { localStorage.setItem('rrt-chgroups', chGroups ? '1' : '0'); } catch { } drawOne(); });
