/* Reading check · home.js — the app's structure: Home, Record, Students, Summaries (+ Passages window).
     Home       one big Record button, tiles to the other areas, a setup checklist (hides when done),
                Needs attention (links to the Students list, filtered) and recent readings.
     Students   the class list: pick a class / school year / group, filter (due, below expected, never read),
                each student's last reading, difficulty, progress line and vs expected; Record, Summary, Word lists.
     Record     the marking screen plus Today's list (the session): tap the next student; ticks as they're done.
   Reads the folder through summary.js (loadEveryone, groupings). Loaded in order by assess/index.html (last). */
let curView = 'home', stuGroup = '', stuFilter = 'all', stuKind = 'school', stuSort = 'name', queue = null, queueSig = '';
const VIEWS = { home: '#homeView', record: '.grid', students: '#stuView', sum: '#sumView', admin: '#adminView' };

/* ---------- moving between views ---------- */
function showView(v) {
  if (v !== 'record' && t0 !== null && tEnd === null) { say('Finish the reading first.'); nudge($('#btnFinish')); return; }
  if (v !== 'record' && res && res.awaitEnd) { needEnd(); return; }
  curView = v;
  for (const b of document.querySelectorAll('.views [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
  for (const [k, sel] of Object.entries(VIEWS)) $(sel).hidden = k !== v;
  if (v !== 'sum') stopPlay();
  if (v === 'record') { try { render(); } catch { } dispatchEvent(new Event('resize')); renderQueue(true); if (!termConfirmed()) openTermCheck(); }      // the term and week are checked when recording begins
  if (v === 'home') renderHome(true);
  if (v === 'students') renderStudentsPage(true);
  if (v === 'sum') openSummaries(true);
  if (v === 'admin') renderAdmin(true);
  scrollTo(0, 0);
}
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', e => { e.preventDefault(); showView(b.dataset.view); });
$('#navPassages').onclick = () => openLibrary('p');
// re-read the folder for the page in view (after connecting, importing, or coming back to it)
async function refreshPages() {
  if (curView === 'home') await renderHome(true);
  else if (curView === 'students') await renderStudentsPage(true);
  else if (curView === 'admin') await renderAdmin(true);
}
/* Coming back to the window: if the folder's readings or student list changed (another teacher's readings synced by
   OneDrive, or edits in Excel), the page in view refreshes itself. Never mid-reading, with a window open, or while
   a recording plays in Summaries. */
let folderSig = '', sigBusy = false;
async function readingsSig() {
  const parts = [];
  try { const f = await (await root.getFileHandle(STU_FILE)).getFile(); parts.push(f.size + ':' + f.lastModified); } catch { }
  let sd = null; try { sd = await root.getDirectoryHandle(STUDENTS); } catch { return parts.join('|'); }
  for await (const [n, h] of sd.entries()) {
    if (h.kind !== 'directory') continue;
    try { const f = await (await h.getFileHandle(`${n} - readings.csv`)).getFile(); parts.push(n + ':' + f.size + ':' + f.lastModified); } catch { parts.push(n); }
  }
  return parts.sort().join('|');
}
async function refreshIfChanged() {
  if (!root || sigBusy || !['home', 'students', 'sum'].includes(curView) || document.querySelector('dialog[open]')) return;
  if (typeof t0 !== 'undefined' && t0 !== null && tEnd === null) return;      // a reading in progress
  const a = $('#sumAudio'); if (curView === 'sum' && a && !a.paused) return;
  sigBusy = true;
  try {
    const sig = await readingsSig();
    if (folderSig && sig !== folderSig) {
      const y = scrollY; allData = null;
      if (curView === 'sum') { if (sumMode === 'one') wantStudent = $('#sumStudent').value; await openSummaries(true); } else await refreshPages();
      scrollTo(0, y);
    }
    folderSig = sig;
  } catch (e) { console.warn(e); } finally { sigBusy = false; }
}
addEventListener('focus', () => setTimeout(refreshIfChanged, 300));      // after the student list has re-read itself
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(refreshIfChanged, 300); });
setInterval(() => { if (!document.hidden) refreshIfChanged(); }, 30000);      // and every 30 s while open
async function readAll(force) {
  if (!root) { allData = null; return null; }
  if (!allData || force) { await loadExpectations(); allData = await loadEveryone(); folderSig = await readingsSig().catch(() => ''); }      // what's on screen now
  return allData;
}

/* ---------- per-student facts used by Home and Students ---------- */
const DAY = 864e5;
function factsOf(st) {
  const R = (allData && allData[st.name] || { reads: [] }).reads, z = R[R.length - 1], d = levelShown(R);
  const days = z ? Math.floor((Date.now() - z.when) / DAY) : null;
  const s = stuStatus(st, R), fin = s === 'f';      // only books read at 90%+ count; finished = Beyond decodables, not counted
  return { st, R, z, d, days, exp: d ? d.exp : null, due: !fin && (days == null || days > 70), never: !fin && !R.length, s,
    below: s === 'b' || s === 'wb', wb: s === 'wb', diffs: R.filter(x => x.diff != null).map(x => x.diff) };
}
const lastTxt = f => f.days == null ? '<span class="lastRead never">Never</span>' : `<span class="lastRead ${f.days < 1 ? 'today' : 'past'}">${f.days < 1 ? 'Today' : f.days === 1 ? 'Yesterday' : fmtDate(f.z.when)}</span>`;
function spark(vals) {
  if (vals.length < 2) return '<span class="note">–</span>';
  const mn = Math.min(...vals), mx = Math.max(...vals), W = 90, H = 24, sx = (W - 4) / (vals.length - 1), Y = v => mx === mn ? H / 2 : H - 3 - (v - mn) / (mx - mn) * (H - 6);
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${vals.map((v, i) => `${(2 + i * sx).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${SERIES[0]}" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

/* ---------- Home ---------- */
async function renderHome(force) {
  if (root) { $('#homeBody').innerHTML = $('#homeBody').innerHTML || '<p class="note">Reading the folder…</p>'; await readAll(force); if (libFor !== root) await loadLibrary(); }      // passages always from the connected folder
  const fr = typeof frStep === 'function' ? frStep() : 0; if (fr && fr !== 'done') { renderFirstRun(fr); return; }      // first-run steps (firstrun.js) until the first reading
  const F = root ? roster.map(factsOf) : [];
  const due = F.filter(f => f.due && !f.never).length, wb = F.filter(f => f.wb).length, below = F.filter(f => f.s === 'b').length, never = F.filter(f => f.never).length;
  const recent = root && allData ? Object.values(allData).flatMap(x => x.reads).sort((a, b) => b.when - a.when).slice(0, 6) : [];
  const classes = new Set(roster.map(x => x.cls).filter(Boolean)).size, groups = allGroups().length;
  const placed = PASSAGES.filter(p => p.num).length;
  const icon = { stu: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5c2.6 0 4.6 1.7 5.3 4.5"/>',
    book: '<path d="M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-5a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h5z"/>', chart: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/>' };
  const svg = k => `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon[k]}</svg>`;
  $('#homeBody').innerHTML = `<div class="homeGrid">
    <section class="homeMain">
      <h1>${root ? 'What would you like to do?' : 'Welcome to Reading check'}</h1>
      ${fr === 'done' ? firstDoneHtml() : ''}
      ${!root ? `<div class="card welcome"><p>Reading check records and marks students reading aloud, and keeps everything in a folder you choose (for example in OneDrive). Start by choosing that folder: every reading auto-saves there.</p>
        <div class="bar"><button class="btn pri big" data-go="folder">📁 Choose where to auto-save</button><button class="btn" data-go="try">Try it first, without saving</button></div></div>` : ''}
      <button class="bigRec" data-view="record"><span class="recIcon" aria-hidden="true"></span><span><b>Record readings</b><small>${queue ? `Carry on with ${esc(queue.label)}` : 'Choose a class or group, then work through the list: start, mark, finish, next.'}</small></span></button>
      <div class="tiles3">
        <button class="hTile" data-view="students">${svg('stu')}<b>Students</b><small>${root && !rosterSample ? `${roster.length} students · ${classes} class${classes === 1 ? '' : 'es'}${groups ? ` · ${groups} group${groups === 1 ? '' : 's'}` : ''}` : 'Add or import your class list'}. Groups, school years, word lists.</small></button>
        <button class="hTile" data-go="passages">${svg('book')}<b>Passages</b><small>${passSample ? 'Add your own passages' : `${PASSAGES.length} passage${PASSAGES.length === 1 ? '' : 's'} · ${placed} on the difficulty ladder`}${expectations.length ? ` · ${expectations.length} expected-progress markers` : ''}.</small></button>
        <button class="hTile" data-view="sum">${svg('chart')}<b>Summaries</b><small>One student, a class or any group: progress against what’s expected. Export a student’s summary as a PDF.</small></button>
      </div>
      ${recent.length ? `<div class="card"><div class="cardHead"><h2>Recent readings</h2></div><table class="yg recTbl"><tbody>${recent.map(r => `<tr><td><button class="linkbtn" data-sum="${esc(r.student)}">${esc(r.student)}</button></td><td>${esc(r.passage)}${r.diff != null ? ` · ${r.diff}` : ''}</td><td>${r.acc != null ? r.acc + '%' : '–'}</td><td class="note">${fmtDate(r.when)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    </section>
    <aside class="homeSide">
      ${root && roster.length && !rosterSample ? termSoFarHtml() : ''}
      ${root && roster.length && !rosterSample ? `<div class="card"><h2>Needs attention</h2><div class="attn">
        <button data-att="due"><span>Not read for 10 weeks</span><b class="${due ? '' : 'zero'}">${due}</b></button>
        <button data-att="wb"><span>${stChip('wb')}</span><b class="${wb ? 'stN st-wb' : 'zero'}">${wb}</b></button>
        <button data-att="below"><span>${stChip('b')}</span><b class="${below ? 'stN st-b' : 'zero'}">${below}</b></button>
        <button data-att="never"><span>Never read</span><b class="${never ? '' : 'zero'}">${never}</b></button></div></div>` : ''}
    </aside></div>`;
}
// "This term so far" (25 Dec 2026, the mix): how many of the children still reading decodables have been heard this term, and who's next
function termNotHeard() {
  const tk = `${new Date().getFullYear()} T${curTerm()}`, live = roster.filter(x => !x.finished);
  return { live, gaps: live.filter(st => !((allData && allData[st.name] && allData[st.name].reads) || []).some(x => termKey(x) === tk)), n: Object.values(allData || {}).flatMap(x => x.reads || []).filter(x => termKey(x) === tk).length };
}
function termSoFarHtml() {
  const { live, gaps, n } = termNotHeard(), heard = live.length - gaps.length, pc = live.length ? Math.round(heard / live.length * 100) : 0;
  return `<div class="card termSoFar"><h2>This term so far</h2><p class="gActLine"><b>${heard} of ${live.length} heard in Term ${curTerm()}</b> · ${n} reading${n === 1 ? '' : 's'}</p>
    <div class="tsfBar" role="img" aria-label="${pc}% heard this term"><i style="width:${pc}%"></i></div>
    ${gaps.length ? `<button class="btn pri" data-tsf="1">● Record the ${gaps.length} not heard yet</button>` : '<p class="note">Everyone has been heard this term.</p>'}</div>`;
}
$('#homeBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tsf) { startList(`Not heard yet in Term ${curTerm()}`, termNotHeard().gaps.map(st => st.name)); return; }
  if (b.dataset.view) showView(b.dataset.view);
  else if (b.dataset.go === 'folder') $('#btnFolder').click();
  else if (b.dataset.go === 'passages') openLibrary('p');
  else if (b.dataset.go === 'try') openTry();
  else if (b.dataset.att) { stuGroup = 'all'; stuFilter = b.dataset.att; showView('students'); }
  else if (b.dataset.sum) openStudentSummary(b.dataset.sum);
});
function openStudentSummary(name) { wantStudent = name; sumMode = 'one'; $('#sumCmp').value = ''; showView('sum'); }

/* ---------- Students: the class list ---------- */
async function renderStudentsPage(force) {
  if (!root || rosterSample || !roster.length) {
    $('#stuBody').innerHTML = `<h1>Students</h1><div class="card welcome"><p>${!root ? 'Choose where to auto-save first; your class list is kept in that folder.' : 'No students yet. Import a class list from your school system (any CSV), or type the names in.'}</p>
      <div class="bar">${!root ? '<button class="btn pri big" data-go="folder">📁 Choose where to auto-save</button>' : '<button class="btn pri big" data-go="import">Import a class list (CSV)</button><button class="btn" data-go="add">Type or paste names</button>'}</div></div>`;
    return;
  }
  await readAll(force);
  const G = groupings();
  if (!G.some(g => g.id === stuGroup)) stuGroup = (G.find(g => g.kind === 'Class') || G[0]).id;
  // three kinds of student (20 Dec 2026): At school · Beyond decodables (finished, still at school) · Archived (left)
  const nFin = roster.filter(x => x.finished).length;
  if (stuKind === 'beyond' && !nFin) stuKind = 'school';
  const kinds = `<div class="kindTabs" role="group" aria-label="Kind of student">${[['school', `At school (${roster.length - nFin})`], ['beyond', `Beyond decodables (${nFin})`], ['arch', `Archived (${archivedCount})`]]
    .map(([k, t]) => `<button class="fbtn" data-kind="${k}" aria-pressed="${stuKind === k}">${t}</button>`).join('')}</div>`;
  if (stuKind === 'arch') {
    $('#stuBody').innerHTML = `<div class="stuTop"><h1>Archived students</h1><span style="flex:1"></span><button class="btn" data-go="add">Manage students</button></div>${kinds}<div id="stuArch"><p class="note">Loading…</p></div>`;
    try { $('#stuArch').innerHTML = await archivedHtml(); } catch (e) { console.warn(e); $('#stuArch').innerHTML = '<p class="note">Couldn’t read the Archive folder.</p>'; }
    return;
  }
  const g = groupById(stuGroup), all = roster.filter(g.has).filter(x => !x.finished === (stuKind === 'school')).map(factsOf).sort((a, b) => (stuSort === 'id' ? (a.st.id || '\uffff').localeCompare(b.st.id || '\uffff', 'en', { numeric: true }) : 0) || a.st.name.localeCompare(b.st.name));
  const hasIds = roster.some(x => x.id);
  const filt = { all: () => true, due: f => f.due, wb: f => f.wb, below: f => f.s === 'b', never: f => f.never }, list = all.filter(filt[stuFilter] || filt.all);
  // the mix (25 Dec 2026): a picker in place of the row of chips; progress as a number, the lines behind a tick box; ⋯ for the rarer actions
  const kindName = { All: 'Everyone', Class: 'Classes', 'School year': 'School years', Group: 'Groups' };
  const picker = `<label class="gpPick"><span class="note">Showing</span> <select id="stuGrpSel" aria-label="Which class, year or group">${['All', 'Class', 'School year', 'Group'].map(k => { const xs = G.filter(x => x.kind === k); return !xs.length ? '' : k === 'All' ? xs.map(x => `<option value="${esc(x.id)}"${x.id === stuGroup ? ' selected' : ''}>${esc(x.name)}</option>`).join('')
    : `<optgroup label="${kindName[k]}">${xs.map(x => `<option value="${esc(x.id)}"${x.id === stuGroup ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`; }).join('')}</select></label>`;
  const chg = f => { const v = (f.diffs || []).filter(x => x != null); if (v.length < 2) return '<span class="note">–</span>'; const d = v[v.length - 1] - v[0];
    return `<span class="chgN ${d > 0 ? 'up' : d < 0 ? 'down' : ''}" title="Difficulty ${v[0]} at first, ${v[v.length - 1]} now">${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}</span>`; };
  $('#stuBody').innerHTML = `
    <div class="stuTop"><h1>${esc(g.name)}</h1><span class="note">${g.kind === 'All' ? '' : g.kind}</span><span style="flex:1"></span>
      <button class="btn" data-go="add">Manage students</button>
      <button class="btn pri big" data-go="reclist"${list.length ? '' : ' disabled'}>● Record this list (${list.length})</button></div>
    ${kinds}<div class="gpRow">${picker}<label class="tg" style="margin-left:auto"><input type="checkbox" id="stuSpark"${stuSpark ? ' checked' : ''}> Show progress lines</label></div>
    <div class="filters" role="group" aria-label="Show"><span class="note">Show:</span>
      ${[['all', `Everyone (${all.length})`], ['due', `Due for a reading (${all.filter(filt.due).length})`], ['wb', `▼▼ Well below (${all.filter(filt.wb).length})`], ['below', `▼ Below (${all.filter(filt.below).length})`], ['never', `Never read (${all.filter(filt.never).length})`]]
        .map(([k, t]) => `<button class="fbtn" data-flt="${k}" aria-pressed="${stuFilter === k}">${t}</button>`).join('')}
      ${hasIds ? `<span class="note" style="margin-left:16px">Sort:</span>${[['name', 'Name'], ['id', 'Student ID']].map(([k, t]) => `<button class="fbtn" data-sort="${k}" aria-pressed="${stuSort === k}">${t}</button>`).join('')}` : ''}</div>
    <div class="card tblCard"><div class="tblWrap" style="max-height:none"><table class="yg stuTbl"><thead><tr><th>Student</th><th>Class</th><th>Year</th><th>Last read</th><th>Difficulty</th><th title="Change in difficulty since their first reading">Progress</th><th>vs expected</th><th>Accuracy</th><th class="r">Actions</th></tr></thead><tbody>
      ${list.map(f => `<tr class="stRow"${f.s ? ` style="--c:${stColour(f.s)}"` : ''}><td><b>${esc(f.st.name)}</b>${f.st.id ? ` <span class="note">ID ${esc(f.st.id)}</span>` : ''}${(f.st.groups || []).length ? `<div class="note">${esc(f.st.groups.join(' · '))}</div>` : ''}</td><td>${esc(f.st.cls)}</td><td>${esc(f.st.year)}</td><td>${lastTxt(f)}</td>
        <td class="diffCell">${f.d ? `<b>${f.d.diff}</b>${f.d.label ? `<span class="note">${esc(f.d.label)}</span>` : ''}` : '–'}</td><td>${stuSpark ? spark(f.diffs) : chg(f)}</td><td>${f.s ? stChip(f.s, f.s === 'f' ? `Finished the decodable checks on ${f.st.finished}` : '') : '<span class="note">–</span>'}</td>
        <td>${f.z && f.z.acc != null ? `${f.z.acc}%` : '–'}</td>
        <td class="r"><div class="acts"><button class="btn sm recRow" data-rec="${esc(f.st.name)}">● Record</button><details class="moreMenu"><summary class="btn sm" aria-label="More for ${esc(f.st.name)}" title="More">⋯</summary><div class="moreList"><button class="btn sm" data-sum="${esc(f.st.name)}">Summary</button><button class="btn sm" data-wl="${esc(f.st.name)}">Word lists</button><button class="btn sm quiet" data-rm="${esc(f.st.name)}" aria-label="Remove ${esc(f.st.name)}">✕ Remove…</button></div></details></div></td></tr>`).join('')
        || `<tr><td colspan="9" class="note">No one here${stuFilter === 'all' ? '' : ' for this filter'}.</td></tr>`}
    </tbody></table></div></div>
    <p class="note">${stLegend()} ${expectations.length ? 'Compared with what the ⚑ markers expected in the term of their latest reading. ' : 'Add ⚑ expected-progress markers on the Difficulty ladder (Passages) to fill in “vs expected”. '}Tap ● Record to start with that student; the rest of this list becomes Today’s list.</p>`;
}
let stuSpark = false; try { stuSpark = localStorage.getItem('rrt-stu-spark') === '1'; } catch { }
$('#stuBody').addEventListener('change', e => {
  if (e.target.id === 'stuGrpSel') { stuGroup = e.target.value; renderStudentsPage(); }
  if (e.target.id === 'stuSpark') { stuSpark = e.target.checked; try { localStorage.setItem('rrt-stu-spark', stuSpark ? '1' : '0'); } catch { } renderStudentsPage(); }
});
// one ⋯ menu open at a time; a click elsewhere closes it
document.addEventListener('click', e => { for (const d of document.querySelectorAll('details.moreMenu[open]')) if (!d.contains(e.target) || e.target.closest('.moreList button')) d.open = false; });
$('#stuBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const visible = () => [...document.querySelectorAll('#stuBody [data-rec]')].map(x => x.dataset.rec), label = () => groupById(stuGroup).name + (stuFilter === 'all' ? '' : ` (${b.closest('#stuBody').querySelector('.fbtn[aria-pressed="true"]').textContent.replace(/\s*\(\d+\)$/, '').toLowerCase()})`);
  if (b.dataset.kind) { stuKind = b.dataset.kind; stuFilter = 'all'; renderStudentsPage(); }
  else if (b.dataset.sort) { stuSort = b.dataset.sort; renderStudentsPage(); }
  else if (b.dataset.grp) { stuGroup = b.dataset.grp; renderStudentsPage(); }
  else if (b.dataset.flt) { stuFilter = b.dataset.flt; renderStudentsPage(); }
  else if (b.dataset.go === 'folder') $('#btnFolder').click();
  else if (b.dataset.go === 'import') openImport();
  else if (b.dataset.go === 'add') openStudents();
  else if (b.dataset.go === 'groups') openStudents('edit');
  else if (b.dataset.go === 'reclist') { startList(label(), visible(), null); }
  else if (b.dataset.rec) startList(label(), visible(), b.dataset.rec);
  else if (b.dataset.sum) openStudentSummary(b.dataset.sum);
  else if (b.dataset.wl) openStuLists(b.dataset.wl);
  else if (b.dataset.rm) openRemove(b.dataset.rm);
});
// a session list from the Students page; optionally start with one student
function startList(label, names, first) {
  queue = { label, names }; queueSig = '';
  showView('record');
  if (first) pickFromQueue(first);
  else say(`Today’s list: ${label}. Tap a name to start with that student.`);
}

// remove a student: mark as left (keeps everything) or delete permanently (asks twice)
let rmName = '';
function openRemove(name) { rmName = name; $('#drT').textContent = `Remove ${name}?`; $('#drMsg').textContent = ''; const d = $('#drDelete'); d.dataset.sure = ''; d.querySelector('b').textContent = 'Delete permanently';
  $('#drYear').textContent = new Date().getFullYear(); document.querySelector('#drRec [value="all"]').checked = true; $('#drRecN').textContent = ''; $('#drRecFL').textContent = '';
  $('#dlgRemove').showModal();
  (async () => { try { const dir = await (await root.getDirectoryHandle(STUDENTS)).getDirectoryHandle(safeName(name)), files = await filesIn(dir), n = files.filter(f => isRecording(f.name)).length;
    if (rmName !== name) return; $('#drRecN').textContent = `(${n})`; $('#drRecFL').textContent = n ? `(keeps ${n - recordingsToDrop(files, 'firstlast').size} of ${n})` : ''; } catch { } })();
}
$('#dlgRemove').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'drCancel') { $('#dlgRemove').close(); return; }
  if (res && res.student === rmName && tEnd === null && t0 !== null) { $('#drMsg').textContent = 'Finish the reading first.'; return; }
  try {
    if (b.id === 'drLeft') { const keep = document.querySelector('#drRec input:checked').value; $('#dlgRemove').close();
      const r = await archiveStudent(rmName, keep);
      say(r.stuck ? `${rmName} is archived and copied to Archive › ${r.year}, but their old folder in Students couldn’t be removed (is one of their files open?). Delete it by hand once it’s closed.` : `✓ ${rmName} is archived (Archive › ${r.year}). Restore them any time from Students › Archived.`); }
    else if (b.id === 'drDelete') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.querySelector('b').textContent = `Yes, delete ${rmName} and all their readings`; $('#drMsg').textContent = 'Are you sure? Press again to delete. This can’t be undone.'; return; }
      const left = await deleteStudent(rmName); $('#dlgRemove').close();
      say(left ? `${rmName} is off the student list, but their folder couldn’t be deleted (is one of their files open?). Delete Students › ${rmName} by hand.` : `Deleted ${rmName} and their folder.`);
    }
    if (queue) queue.names = queue.names.filter(x => x !== rmName);
    allData = null; refreshPages();
  } catch (err) { console.warn(err); $('#drMsg').textContent = 'Couldn’t change the student list. Is Students.csv open in Excel? Close it and try again.'; }
});

/* ---------- Record: Today's list ---------- */
function pickFromQueue(name) {
  if (t0 !== null && tEnd === null) { say('Finish this reading first.'); nudge($('#btnFinish')); return; }
  if (res && res.awaitEnd) { needEnd(); return; }
  if (tEnd !== null) { goNext(name); return; }
  $('#student').value = name; $('#student').dispatchEvent(new Event('change'));
  renderQueue(true);
}
function renderQueue(force) {
  const el = $('#queueCard'); if (!el) return;
  const done = doneNames(), cur = res ? res.student : $('#student').value;
  const sig = JSON.stringify([queue, [...done], cur, t0 !== null && tEnd === null, root ? 1 : 0, roster.length]);
  if (!force && sig === queueSig) return; queueSig = sig;
  if (!queue) {
    if (!roster.length || rosterSample) { el.hidden = true; return; }
    el.hidden = false;
    const G = typeof groupings === 'function' ? groupings() : [];
    el.innerHTML = `<h2>Today’s list</h2><p class="note">Choose who’s reading this session, then tap each name in turn.</p>
      <div class="bar"><select id="qPick" aria-label="Class or group">${G.map(g => `<option value="${esc(g.id)}">${esc(g.kind === 'All' ? g.name : g.kind + ': ' + g.name)}</option>`).join('')}</select><button class="btn pri" id="qUse">Use this list</button></div>`;
    return;
  }
  el.hidden = false;
  const n = queue.names.length, k = queue.names.filter(x => done.has(x)).length, live = t0 !== null && tEnd === null;
  el.innerHTML = `<div class="cardHead"><h2>Today’s list</h2><button class="linkbtn" id="qChange">Change</button></div>
    <p class="note">${esc(queue.label)} · ${k} of ${n} done${live ? '' : ' · tap a name'}</p>
    <div class="prog"><i style="width:${n ? k / n * 100 : 0}%"></i></div>
    <div class="qList">${queue.names.map(x => { const d = done.has(x), c = x === cur;
      return `<button class="qItem${d ? ' done' : ''}${c ? ' cur' : ''}" data-q="${esc(x)}"${live && !c ? ' disabled' : ''}>${d ? '✓ ' : c ? '● ' : ''}${esc(x)}${c ? (live ? ' <small>reading now</small>' : ' <small>chosen</small>') : ''}</button>`; }).join('')}</div>`;
}
$('#queueCard').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.q) pickFromQueue(b.dataset.q);
  else if (b.id === 'qChange') { if (t0 !== null && tEnd === null) return; queue = null; renderQueue(true); }
  else if (b.id === 'qUse') { const g = groupById($('#qPick').value); if (!g) return; queue = { label: g.name, names: roster.filter(g.has).map(x => x.name).sort((a, b) => a.localeCompare(b)) }; renderQueue(true); say(`Today’s list: ${g.name}. Tap a name to start.`); }
});
setInterval(() => { if (curView === 'record') renderQueue(); }, 500);
// in the result window: the next few names on Today's list (the teacher still chooses)
function upNextHtml() {
  if (!queue) return '';
  const done = doneNames(), left = queue.names.filter(x => !done.has(x) && (!res || x !== res.student));
  return left.length ? `<span class="note">Up next on ${esc(queue.label)}:</span>${left.slice(0, 4).map(x => `<button class="btn" data-upnext="${esc(x)}">${esc(x)}</button>`).join('')}` : `<span class="note">✓ Everyone on ${esc(queue.label)} has read.</span>`;
}
$('#result').addEventListener('click', e => { const b = e.target.closest('[data-upnext]'); if (b) goNext(b.dataset.upnext); });

// windows that change students, passages or lists: refresh the page underneath when they close
for (const id of ['#dlgStudents', '#dlgLibrary', '#dlgStuLists']) $(id).addEventListener('close', () => { if (curView !== 'record') { allData = null; refreshPages(); } });
// the record screen sits below the header: keep its height in step with the header's
const setHeadH = () => document.documentElement.style.setProperty('--headH', $('.apphead').offsetHeight + 'px');
addEventListener('resize', setHeadH); setHeadH();
// start on Home
showView('home');
