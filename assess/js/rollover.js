/* Reading check · rollover.js — backups and the new school year guide, on the Admin page (21 Dec 2026, Ev).
   Backups: Backups/<name>.zip (zip.js), everything or everything but recordings; Restore puts every file in the zip back
   (job 'restorebackup'). The guide: a help page, then six steps (back up · move up a year · class lists · who's leaving ·
   groups · review). Nothing changes until Start <year>, which runs ONE job 'rollover' holding the whole plan, saving its
   progress after each stage, so a closed window finishes it on the next open. Year 6 is the only year suggested as
   leaving (Ev). Groups: Keep / Rename / Empty (name kept in Groups.csv) / Delete, every group answered.
   State while the guide is open: `ny` (lost on reload; nothing has changed by then). */
let ny = null, adminMode = 'main';
const YEAR_NEXT = { K: '1', 1: '2', 2: '3', 3: '4', 4: '5', 5: '6', 6: 'Leave' };
const nyYearName = y => y === 'K' ? 'Kindergarten' : y === 'Leave' ? 'Leaving' : y ? `Year ${y}` : '–';
const BACKUPS = 'Backups';
const targetYear = () => { const d = new Date(); return String(d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear()); };
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/* ---------- backups ---------- */
async function backupEntries(kind) {
  const out = [];
  const walk = async (dir, path) => { for await (const [n, e] of dir.entries()) {
    if (!path && (n === BACKUPS || n === JOBS_DIR)) continue;
    if (e.kind === 'directory') await walk(e, path + n + '/');
    else if (kind === 'full' || !isRecording(n)) out.push({ path: path + n, file: await e.getFile() }); } };
  await walk(root, '');
  return out;
}
async function makeBackup(kind, label) {
  const job = busyStart('Making a backup. Keep this window open.');
  try {
    const entries = await backupEntries(kind); job.total = entries.length;
    const zip = await makeZip(entries, job), dir = await root.getDirectoryHandle(BACKUPS, { create: true });
    let name = `${label} ${new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}.zip`;
    for (let i = 2; await exists(dir, name); i++) name = name.replace(/( \(\d+\))?\.zip$/, ` (${i}).zip`);
    job.step(name, 'Saving'); await writeFile(dir, name, zip);
    return { name, files: entries.length, size: zip.size };
  } finally { job.done(); }
}
async function listBackups() {
  const out = []; let dir; try { dir = await root.getDirectoryHandle(BACKUPS); } catch { return out; }
  for await (const [n, e] of dir.entries()) if (e.kind === 'file' && /\.zip$/i.test(n)) { const f = await e.getFile(); out.push({ name: n, size: f.size, when: f.lastModified }); }
  return out.sort((a, b) => b.when - a.when);
}
JOB_RUNNERS.restorebackup = async d => {
  const f = await (await (await root.getDirectoryHandle(BACKUPS)).getFileHandle(d.file)).getFile(), list = await readZip(f);
  const job = busyStart(`Restoring ${d.file}. Keep this window open.`, list.length);
  try { for (const x of list) {
    const parts = x.path.split('/').filter(p => p && p !== '..'), name = parts.pop(); if (!name) continue;
    job.step(name, 'Restoring');
    let dir = root; for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
    await writeFile(dir, name, x.blob);
  } } finally { job.done(); }
  await loadStudents(true); await rebuildMasters(); allData = null;
  return { files: list.length };
};
async function backupsHtml() {
  const list = await listBackups();
  return list.length ? `<table class="yg"><thead><tr><th>Backup</th><th>Made</th><th>Size</th><th class="r"></th></tr></thead><tbody>${list.map(b => `<tr><td>${esc(b.name)}</td><td>${new Date(b.when).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })}</td><td>${fmtSize(b.size)}</td><td class="r"><button class="btn sm" data-restorebk="${esc(b.name)}">Restore</button></td></tr>`).join('')}</tbody></table>
    <p class="note">Restore puts every file in the backup back as it was: the student list, results, word lists (and recordings, if the backup has them). Files added since the backup are left where they are.</p>`
    : '<p class="note">No backups yet. The new school year guide makes one first, or make one now.</p>';
}
async function nySectionHtml() {
  return `<div class="card"><p class="adAnswer">Once a year, before Term 1: move everyone up, match next year’s class lists, archive leavers and check every group.</p>
    <div class="bar"><button class="btn pri" data-ny="help">Start a new school year ›</button><button class="btn" data-ny="backup">Make a backup now</button><button class="btn" data-ny="figures">Save this year’s figures</button></div>
    <p class="note">${await figuresNote()}</p>
    <h3>Backups</h3><div id="adBk">${await backupsHtml()}</div></div>`;
}

async function figuresNote() {
  const F = await readFigureFile().catch(() => new Map()); if (!F.size) return `${FIG_FILE}: not saved yet. Saving keeps this year’s figures for comparing with later years (Summaries › Over the years), including children who leave. Starting a new school year saves them too.`;
  const last = [...F.values()].map(r => r.Saved).filter(Boolean).sort((a, b) => auDateOf(b) - auDateOf(a))[0], ys = [...new Set([...F.values()].map(r => r.Year))].sort();
  return `${FIG_FILE}: ${ys.join(', ')}${last ? `, last saved ${esc(last)}` : ''}. Saved years stay as they were.`;
}
/* ---------- the guide ---------- */
const NY_STEPS = ['Back up', 'Move up a year', 'Class lists and new students', 'Who’s leaving', 'Groups', 'Review and finish'];
async function startGuide() {
  const all = await readRoster(), at = all.filter(x => x.active);
  ny = { step: 0, target: targetYear(), at, yrs: {}, backup: null, lists: null, check: {}, missing: {}, recKeep: 'all', bringBack: new Set(), groups: {}, pastTrim: 'all', clsFilter: '', yrFilter: '' };
  for (const x of at) ny.yrs[x.name] = YEAR_NEXT[x.year] || x.year || '';
  adminMode = 'guide'; renderGuide();
}
const nyDefault = x => YEAR_NEXT[x.year] || x.year || '';
// who ends up where, worked out from every answer so far
function nyPlan() {
  const P = { leave: new Set(), renames: [], adds: [], cls: {}, ids: {} };
  for (const x of ny.at) if (ny.yrs[x.name] === 'Leave') P.leave.add(x.name);
  if (ny.lists) {
    for (const m of ny.lists.matched) { if (m.row.cls) P.cls[m.name] = m.row.cls; if (m.row.sid) P.ids[m.name] = m.row.sid; }
    ny.lists.check.forEach((c, i) => { const a = ny.check[i];
      if (a === 'new') P.adds.push(c.row);
      else if (a === 'same' || a === 'rename') { if (c.row.cls) P.cls[c.name] = c.row.cls; if (c.row.sid) P.ids[c.name] = c.row.sid;
        if (a === 'rename') P.renames.push({ from: c.name, first: c.row.first, last: c.row.last, to: safeName(`${c.row.first} ${c.row.last}`) }); } });
    P.adds.push(...ny.lists.added.map(r => r));
    for (const n of ny.lists.missing) if (ny.missing[n] === 'leave') P.leave.add(n);
  }
  return P;
}
function stepper() {
  return `<ol class="nySteps">${NY_STEPS.map((t, i) => `<li${i + 1 === ny.step ? ' aria-current="step"' : ''} class="${i + 1 < ny.step ? 'done' : ''}">${i + 1}. ${t}</li>`).join('')}</ol>`;
}
function nyFoot(nextOk, nextLabel = 'Next ›') {
  return `<div class="bar nyFoot">${ny.step > 1 ? '<button class="btn" data-ny="back">‹ Back</button>' : ''}<button class="btn quiet" data-ny="stop">Stop here (nothing changes yet)</button><span style="flex:1"></span>
    <button class="btn pri" data-ny="${ny.step === 6 ? 'start' : 'next'}"${nextOk ? '' : ' disabled'}>${nextLabel}</button></div>`;
}
async function renderGuide() {
  const body = $('#adminBody');
  if (ny.step === 0) { body.innerHTML = helpHtml(); return; }
  let html = '';
  try { html = await ({ 1: nyStep1, 2: nyStep2, 3: nyStep3, 4: nyStep4, 5: nyStep5, 6: nyStep6 })[ny.step](); } catch (e) { console.warn(e); html = `<p class="warnTxt">Something went wrong on this step: ${esc(e.message)}</p>${nyFoot(false)}`; }
  body.innerHTML = `<p class="note">Admin › Start a new school year</p><h1>Start ${ny.target}</h1>${stepper()}<div class="card nyBody">${html}</div>`;
}
function helpHtml() {
  const t = targetYear();
  return `<p class="note">Admin › New school year</p><h1>Starting a new school year</h1>
  <div class="card nyHelp">
  <p class="adAnswer">Do this once, in the last weeks of Term 4 or before Day 1 of Term 1. One person does it for the whole school folder: everyone else just opens the same folder as usual. It takes about 20 minutes, and nothing changes until the last step.</p>
  <h3>Before you start</h3><ul>
    <li>Get the latest class lists as CSV files (one per class, or one for the school). If they aren’t ready until the new year, skip that step and import them later. A <b>Student ID</b> column helps if your lists have one.</li>
    <li>Know who is leaving: Year 6, and anyone moving schools.</li>
    <li>Ask staff to finish and save any readings in progress, and close the folder’s files in Excel on every computer.</li></ul>
  <h3>What the guide does, in order</h3><ol>
    <li><b>Backs up</b> the student list and results into Backups, so you can undo it all.</li>
    <li><b>Moves everyone up a year.</b> You fix the few who repeat or skip. Year 6 are set to leave.</li>
    <li><b>Matches your latest class lists</b> to your students. You sort out any that don’t match, such as a name change.</li>
    <li><b>Archives students who have left,</b> and asks about finished readers.</li>
    <li><b>Checks every group with you:</b> keep, rename, empty or delete.</li>
    <li>Sets <b>Term 1, Week 1</b>, and saves a note of every change in the folder.</li></ol>
  <h3>What stays the same</h3><p>Every reading, recording and word list stays. Each child’s progress chart carries on into the new year, and their new teacher sees all of it as soon as they’re in that class.</p>
  <h3>Three kinds of student</h3><table class="yg"><thead><tr><th>Kind</th><th>Who</th><th>What the app does</th></tr></thead><tbody>
    <tr><td><b>At school</b></td><td>Still here and still being checked</td><td>In every list, summary and chart</td></tr>
    <tr><td><b>Beyond decodables</b></td><td>Still here, no longer needs reading checks</td><td>Moves up with their class, counted on its own. Can be brought back.</td></tr>
    <tr><td><b>Archived</b></td><td>Left the school (Year 6, or moved away)</td><td>Hidden from lists and summaries. Their folder moves to Archive › year. Can be restored.</td></tr></tbody></table>
  <h3>Keeping the folder a sensible size</h3><p>Recordings are most of the folder, about 0.5 MB each. Admin › How big is the folder? can keep only the first and last recording of each past year.</p>
  <div class="bar"><button class="btn" data-ny="stop">‹ Admin</button><button class="btn" onclick="print()">Print this page</button><span style="flex:1"></span><button class="btn pri big" data-ny="go">Start ${t} ›</button></div></div>`;
}
// 1. back up
async function nyStep1() {
  if (!adminScan || adminScan.root !== root) { adminScan = await scanFolder(); adminScan.root = root; }
  const S = adminScan, full = S.total - S.backups - S.jobs, light = full - S.rec, big = full > 1e9, tooBig = full > ZIP_LIMIT;
  ny.bkKind ||= big ? 'light' : 'full';
  const classes = new Set(ny.at.map(x => x.cls).filter(Boolean)).size, groups = new Set(ny.at.flatMap(x => x.groups)).size;
  const leaving = ny.at.filter(x => nyDefault(x) === 'Leave').length;
  return `<h2>Start a new school year</h2><p>Six steps, in this order. Nothing changes until you press <b>Start ${ny.target}</b> at the end.</p>
    <div class="nyTiles"><div><b>This folder</b><span>${plural(ny.at.length, 'student')} · ${plural(classes, 'class', 'classes')} · ${plural(groups, 'group')} · ${fmtSize(full)}</span></div>
      <div><b>Moving up</b><span>K → Year 1, Year 1 → Year 2 … You’ll see everyone before anything changes.</span></div>
      <div><b>Leaving</b><span>${plural(leaving, 'student')} in Year 6.</span></div></div>
    <h3>1. Back up</h3>
    <div class="adTidy">
      <label class="adOpt"><input type="radio" name="nyBk" value="full"${ny.bkKind === 'full' ? ' checked' : ''}${tooBig ? ' disabled' : ''}><span><b>Everything, recordings too (${fmtSize(full)})</b><span class="note">${tooBig ? 'Too big for one backup file (over 4 GB).' : 'Saved as one file in Backups.'}</span></span></label>
      <label class="adOpt"><input type="radio" name="nyBk" value="light"${ny.bkKind === 'light' ? ' checked' : ''}><span><b>Lists and results, without recordings (${fmtSize(light)})</b><span class="note">Suggested when a full backup is over 1 GB. Recordings stay where they are; the guide only removes recordings if you choose to in steps 4 and 6.</span></span></label></div>
    <div class="bar">${ny.backup ? `<span class="okTxt">✓ Backed up: ${plural(ny.backup.files, 'file')}, ${fmtSize(ny.backup.size)} (Backups › ${esc(ny.backup.name)})</span>` : '<button class="btn pri" data-ny="dobackup">Back up now</button>'}</div>
    <p class="note">Change your mind later? Admin › Backups lists each backup with a Restore button.</p>
    ${nyFoot(!!ny.backup)}`;
}
// 2. move up a year
async function nyStep2() {
  const classes = [...new Set(ny.at.map(x => x.cls).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const show = ny.at.filter(x => (!ny.clsFilter || x.cls === ny.clsFilter) && (ny.yrFilter !== 'changed' || ny.yrs[x.name] !== nyDefault(x)) && (ny.yrFilter !== 'leave' || ny.yrs[x.name] === 'Leave'))
    .sort((a, b) => (a.cls || '').localeCompare(b.cls || '', 'en', { numeric: true }) || a.name.localeCompare(b.name));
  const opt = ['K', '1', '2', '3', '4', '5', '6', 'Leave'];
  const changed = ny.at.filter(x => ny.yrs[x.name] !== nyDefault(x)).length, leaving = ny.at.filter(x => ny.yrs[x.name] === 'Leave').length;
  return `<h2>Everyone moves up a year</h2><p>Everyone is already moved up. <b>Change only the children who repeat or skip a year.</b> Year 6 are set to <b>Leaving</b>: you’ll choose what happens to them in step 4.</p>
    <div class="filters"><span class="note">Class:</span><button class="fbtn" data-nycls="" aria-pressed="${!ny.clsFilter}">All (${ny.at.length})</button>${classes.map(c => `<button class="fbtn" data-nycls="${esc(c)}" aria-pressed="${ny.clsFilter === c}">${esc(c)} (${ny.at.filter(x => x.cls === c).length})</button>`).join('')}
      <span class="note" style="margin-left:12px">Show:</span><button class="fbtn" data-nyyr="" aria-pressed="${!ny.yrFilter}">Everyone</button><button class="fbtn" data-nyyr="changed" aria-pressed="${ny.yrFilter === 'changed'}">Changed by me (${changed})</button><button class="fbtn" data-nyyr="leave" aria-pressed="${ny.yrFilter === 'leave'}">Leaving (${leaving})</button></div>
    <div class="tblWrap" style="max-height:480px"><table class="yg"><thead><tr><th>Student</th><th>Class</th><th>This year</th><th></th><th>Next year</th><th></th></tr></thead><tbody>
    ${show.map(x => { const v = ny.yrs[x.name], d = nyDefault(x), note = v === d ? '' : !x.year ? '' : v === 'Leave' ? 'Leaving (changed by you)' : yearIndex(v) <= yearIndex(x.year) ? `Repeating ${nyYearName(v)}` : yearIndex(v) > yearIndex(d) ? 'Skipping a year' : 'Changed by you';
      return `<tr><td>${esc(x.name)}${x.finished ? ' <span class="note">◆ Beyond decodables</span>' : ''}</td><td>${esc(x.cls)}</td><td>${nyYearName(x.year)}</td><td>→</td>
      <td><select data-nyy="${esc(x.name)}" aria-label="Next year for ${esc(x.name)}">${(x.year ? opt : ['', ...opt]).map(o => `<option value="${o}"${o === v ? ' selected' : ''}>${o ? nyYearName(o) : '– (not set)'}</option>`).join('')}</select></td><td class="note">${note}</td></tr>`; }).join('')}
    </tbody></table></div><p class="note">Classes come next, from next year’s class lists.</p>${nyFoot(true)}`;
}
// 3. class lists
function matchLists(rows) {
  const at = ny.at, byId = new Map(at.filter(x => x.id).map(x => [x.id, x])), byName = new Map(at.map(x => [x.name.toLowerCase(), x]));
  const used = new Set(), R = { matched: [], added: [], check: [], missing: [], byId: 0, byName: 0, skipped: 0 };
  for (const row of rows) {
    if (!row.first && !row.last) { R.skipped++; continue; }
    const nm = safeName(`${row.first} ${row.last}`);
    let cur = row.sid && byId.get(row.sid);
    if (cur && !used.has(cur.name)) {
      used.add(cur.name);
      if (cur.name !== nm) R.check.push({ row, name: cur.name, why: `${cur.name} (${nyYearName(cur.year)}) · same ID, different name`, kind: 'id' });
      else { R.matched.push({ row, name: cur.name }); R.byId++; }
      continue;
    }
    cur = byName.get(nm.toLowerCase());
    if (cur && !used.has(cur.name)) {
      used.add(cur.name);
      if (row.sid && cur.id && cur.id !== row.sid) R.check.push({ row, name: cur.name, why: `${cur.name} has a different Student ID (${cur.id})`, kind: 'clash' });
      else { R.matched.push({ row, name: cur.name }); R.byName++; }
      continue;
    }
    // a close match: same surname, and one first name starts the other (Matt / Matteo)
    const f = row.first.toLowerCase(), l = row.last.toLowerCase();
    cur = at.find(x => !used.has(x.name) && x.last.toLowerCase() === l && f.length >= 3 && x.first.length >= 3 && (x.first.toLowerCase().startsWith(f) || f.startsWith(x.first.toLowerCase())));
    if (cur) { used.add(cur.name); R.check.push({ row, name: cur.name, why: `${cur.name} (${nyYearName(cur.year)}) · a similar name`, kind: 'near' }); continue; }
    R.added.push(row);
  }
  R.missing = at.filter(x => !used.has(x.name) && ny.yrs[x.name] !== 'Leave').map(x => x.name);
  return R;
}
async function nyStep3() {
  const L = ny.lists;
  const head = `<h2>Match the latest class lists</h2><p>Choose your latest class list file(s) from your school’s admin system: whichever lists show the classes students will be in. The app matches each name to a student you already have, by <b>Student ID</b> if the list has one, otherwise by name. <b>Only the ones it can’t match need you.</b></p>
    <div class="bar"><button class="btn pri" data-ny="lists">Choose CSV files…</button><input type="file" id="nyFiles" accept=".csv,.txt,text/csv" multiple hidden>${L ? `<span class="note">${L.files.map(f => `${esc(f.name)} · ${plural(f.rows, 'row')}${f.bad ? ` · ⚠ ${esc(f.bad)}` : ''}`).join('<br>')}</span>` : ''}</div>`;
  if (!L) return head + `<p class="note">Lists not ready yet? Skip this step: you can import them any time later from Students › Manage students › Import, and it matches the same way.</p>${nyFoot(true, 'Skip this step ›')}`;
  const unanswered = L.check.filter((c, i) => !ny.check[i]).length;
  return head + `<div class="nyTiles"><div><b>Matched ${L.matched.length}</b><span>${L.byId} by Student ID, ${L.byName} by name. They get their new class.</span></div>
      <div><b>New to the school ${L.added.length}</b><span>Added as new students.</span></div><div><b>Check these ${L.check.length}</b><span>Couldn’t be matched for sure.</span></div>
      <div><b>Not in these lists ${L.missing.length}</b><span>Left the school, or missing from a list?</span></div></div>
    ${L.check.length ? `<h3>Check these: is this the same child?</h3><table class="yg"><thead><tr><th>In the class list</th><th>Best guess</th><th>Your answer</th></tr></thead><tbody>${L.check.map((c, i) => `<tr><td><b>${esc(c.row.first)} ${esc(c.row.last)}</b><div class="note">${esc(c.row.cls || '')}${c.row.sid ? ` · ID ${esc(c.row.sid)}` : ' · no ID'}</div></td><td>${esc(c.why)}</td>
      <td><select data-nyck="${i}" aria-label="Answer for ${esc(c.row.first)} ${esc(c.row.last)}"><option value="">Choose…</option>${c.kind === 'clash' ? '' : `<option value="rename"${ny.check[i] === 'rename' ? ' selected' : ''}>Same child: rename ${esc(c.name)} to ${esc(c.row.first)} ${esc(c.row.last)}</option><option value="same"${ny.check[i] === 'same' ? ' selected' : ''}>Same child: keep the name ${esc(c.name)}</option>`}
        ${c.kind === 'clash' ? `<option value="same"${ny.check[i] === 'same' ? ' selected' : ''}>Same child: keep ID ${esc(ny.at.find(x => x.name === c.name).id)}</option>` : ''}<option value="new"${ny.check[i] === 'new' ? ' selected' : ''}>A different child: add as new</option></select></td></tr>`).join('')}</tbody></table>` : ''}
    ${L.missing.length ? `<h3>Not in these lists</h3><table class="yg"><tbody>${L.missing.map(n => { const x = ny.at.find(s => s.name === n); return `<tr><td><b>${esc(n)}</b><div class="note">${esc(x.cls)} · ${nyYearName(x.year)}</div></td>
      <td><label class="nyR"><input type="radio" name="nym-${esc(n)}" data-nymiss="${esc(n)}" value="leave"${ny.missing[n] === 'leave' ? ' checked' : ''}> Left the school: archive in step 4</label>
      <label class="nyR"><input type="radio" name="nym-${esc(n)}" data-nymiss="${esc(n)}" value="stay"${ny.missing[n] !== 'leave' ? ' checked' : ''}> Still here: keep, class to be set</label></td></tr>`; }).join('')}</tbody></table>` : ''}
    <p class="note">Renaming a student renames their folder and files too, and keeps all their readings.</p>
    ${unanswered ? `<p class="warnTxt">${plural(unanswered, 'student')} still ${unanswered === 1 ? 'needs' : 'need'} an answer.</p>` : ''}${nyFoot(!unanswered)}`;
}
async function readLists(files) {
  const rows = [], info = [];
  for (const f of files) {
    const all = parseAnyCsv(await f.text()); if (all.length < 2) { info.push({ name: f.name, rows: 0, bad: 'no rows' }); continue; }
    const map = guessColumns(all[0]), named = (map.first != null && map.last != null) || map.full != null;
    if (!named) { info.push({ name: f.name, rows: all.length - 1, bad: 'no name columns found (First name and Surname, or Name)' }); continue; }
    info.push({ name: f.name, rows: all.length - 1, cols: Object.keys(map) });
    for (const r of all.slice(1)) rows.push(impRow(r, map));
  }
  ny.lists = { ...matchLists(rows), files: info }; ny.check = {}; ny.missing = {};
}
// 4. who's leaving
async function nyStep4() {
  const P = nyPlan(), leaving = [...P.leave].map(n => ny.at.find(x => x.name === n)).filter(Boolean);
  if (!ny.recCount) { ny.recCount = {}; const sd = await root.getDirectoryHandle(STUDENTS, { create: true }), job = busyStart('Counting recordings', ny.at.length);
    try { for (const x of ny.at) { job.step(x.name, 'Counting'); try { const fs = await filesIn(await sd.getDirectoryHandle(x.name)); ny.recCount[x.name] = { files: fs, all: fs.filter(f => isRecording(f.name)) }; } catch { ny.recCount[x.name] = { files: [], all: [] }; } } } finally { job.done(); } }
  const size = keep => leaving.reduce((a, x) => { const r = ny.recCount[x.name]; const drop = recordingsToDrop(r.files, keep); return a + r.all.filter(f => !drop.has(f.path)).length; }, 0);
  const nAll = size('all'), nFL = size('firstlast');
  const fin = ny.at.filter(x => x.finished && !P.leave.has(x.name));
  return `<h2>Students leaving, and finished readers</h2><p>Students who have left are <b>archived</b>: off every list and summary, but their results stay in the folder and they can be restored. Finished readers who are still at school stay with their class.</p>
    ${leaving.length ? `<h3>Archive ${plural(leaving.length, 'student')} who ${leaving.length === 1 ? 'has' : 'have'} left</h3><p class="note">${leaving.map(x => esc(x.name)).join(', ')}. Their folders move to Archive › ${new Date().getFullYear()}.</p>
      <div class="adTidy"><label class="adOpt"><input type="radio" name="nyRec" value="all"${ny.recKeep === 'all' ? ' checked' : ''}><span><b>Keep all their recordings</b><span class="note">${plural(nAll, 'recording')}.</span></span></label>
      <label class="adOpt"><input type="radio" name="nyRec" value="firstlast"${ny.recKeep === 'firstlast' ? ' checked' : ''}><span><b>Keep the first and last recording of each year</b><span class="note">Enough to hear their progress: ${nFL} of ${nAll} kept.</span></span></label>
      <label class="adOpt"><input type="radio" name="nyRec" value="none"${ny.recKeep === 'none' ? ' checked' : ''}><span><b>Delete all their recordings, keep results and reading sheets</b><span class="note">Can’t be undone, except from a backup with recordings.</span></span></label></div>`
      : '<p class="note">No one is leaving: nobody in Year 6, and no one marked as left in step 3.</p>'}
    <h3>Finished readers (Beyond decodables)</h3>${fin.length ? `<p class="note">Still at school, so they move up with their class. Bring any back who need reading checks again.</p><table class="yg"><tbody>${fin.map(x => `<tr><td><b>${esc(x.name)}</b><div class="note">${nyYearName(x.year)} → ${nyYearName(ny.yrs[x.name])} · finished ${esc(x.finished)}</div></td>
      <td><label class="nyR"><input type="checkbox" data-nyback="${esc(x.name)}"${ny.bringBack.has(x.name) ? ' checked' : ''}> Bring back to reading checks</label></td></tr>`).join('')}</tbody></table>` : '<p class="note">None.</p>'}
    ${nyFoot(true)}`;
}
// 5. groups
function nyGroups() {
  const P = nyPlan(), names = [...new Set([...ny.at.flatMap(x => x.groups), ...gpExtra])].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  return names.map(g => { const kids = ny.at.filter(x => x.groups.includes(g)), stay = kids.filter(x => !P.leave.has(x.name));
    const yrs = [...new Set(kids.map(x => x.year))].sort((a, b) => yearIndex(a) - yearIndex(b)), nxt = [...new Set(stay.map(x => ny.yrs[x.name]))].sort((a, b) => yearIndex(a) - yearIndex(b));
    return { g, n: kids.length, leaving: kids.length - stay.length, yrs, nxt }; });
}
async function nyStep5() {
  const G = nyGroups(), left = G.filter(x => !(ny.groups[x.g] && (ny.groups[x.g].act !== 'rename' || (ny.groups[x.g].to || '').trim()))).length;
  const yr = l => l.length ? l.map(y => y === 'K' ? 'K' : y).join(', ') : '–';
  return `<h2>Check every group</h2><p>Now you know who’s staying, check the groups. Groups usually change each year, so <b>every group needs your answer</b>. <b>Keep</b> and <b>Rename</b> keep the same children in it. <b>Empty</b> keeps the group’s name with nobody in it, ready to fill. <b>Delete</b> removes the group. Children keep all their readings whatever you choose.</p>
    ${G.length ? `<div class="bar"><button class="btn" data-ny="allempty">Set every group to Empty</button><span class="note">Then change the few you want to keep.</span></div>
    <table class="yg"><thead><tr><th>Group</th><th>Children</th><th>Their years</th><th>Next year</th></tr></thead><tbody>${G.map(x => { const a = ny.groups[x.g] || {};
      return `<tr><td><b>${esc(x.g)}</b></td><td>${x.n}${x.leaving ? ` <span class="note">(${x.leaving} leaving)</span>` : ''}</td><td>${x.n ? `${yr(x.yrs)} → ${x.leaving === x.n ? 'leaving' : yr(x.nxt)}` : '<span class="note">none yet</span>'}</td>
      <td><select data-nyg="${esc(x.g)}" aria-label="Next year for the group ${esc(x.g)}"><option value="">Choose…</option>${[['keep', 'Keep: same name, same children'], ['rename', 'Rename: same children'], ['empty', 'Empty: same name, no children'], ['delete', 'Delete the group']].map(([k, t]) => `<option value="${k}"${a.act === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
      ${a.act === 'rename' ? `<input class="ygId nyRen" data-nygto="${esc(x.g)}" value="${esc(a.to || '')}" placeholder="New name" aria-label="New name for ${esc(x.g)}">` : ''}
      ${x.n && x.leaving === x.n ? '<div class="note">All its children are leaving</div>' : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="note">No groups in this folder.</p>'}
    <p class="note">Past years stay as they were: each reading remembers the child’s groups when it was read.</p>
    ${left ? `<p class="warnTxt">${plural(left, 'group')} still ${left === 1 ? 'needs' : 'need'} an answer before you can go on.</p>` : ''}${nyFoot(!left)}`;
}
// 6. review
function nyChanges() {
  const P = nyPlan(), stay = ny.at.filter(x => !P.leave.has(x.name));
  let up = 0, rep = 0, skip = 0; for (const x of stay) { const v = ny.yrs[x.name], d = nyDefault(x); if (!x.year || !v) continue; if (v === d) up++; else if (yearIndex(v) <= yearIndex(x.year)) rep++; else skip++; }
  const acts = Object.values(ny.groups), gc = k => acts.filter(a => a.act === k).length;
  return { P, stay, up, rep, skip, cls: Object.keys(P.cls).filter(n => !P.leave.has(n)).length, gc };
}
async function nyStep6() {
  const C = nyChanges(), P = C.P;
  if (!ny.pastCount) { ny.pastCount = 0; const now = String(new Date().getFullYear());
    for (const x of C.stay) { const r = ny.recCount && ny.recCount[x.name]; if (!r) continue; const files = r.files.filter(f => { const d = dateInName(f.path); return d && d.slice(0, 4) < ny.target && d.slice(0, 4) <= now; });
      ny.pastCount += recordingsToDrop(files, 'firstlast').size; } }
  return `<h2>Ready to start ${ny.target}</h2><p>Here’s everything that will change. Press <b>Start ${ny.target}</b> to do it all at once.${ny.backup ? ' The backup from step 1 is your undo.' : ''}</p>
    <ul class="nyList"><li><b>${C.up}</b> students move up a year · <b>${C.rep}</b> repeat${C.rep === 1 ? 's' : ''} · <b>${C.skip}</b> skip${C.skip === 1 ? 's' : ''}</li>
      <li><b>${C.cls}</b> get their ${ny.target} class · <b>${P.adds.length}</b> new student${P.adds.length === 1 ? '' : 's'} added · <b>${P.renames.length}</b> renamed${P.renames.length ? ` (${P.renames.map(r => `${esc(r.from)} → ${esc(r.to)}`).join(', ')})` : ''}</li>
      <li><b>${Object.keys(ny.groups).length}</b> groups: ${C.gc('keep')} kept, ${C.gc('rename')} renamed, ${C.gc('empty')} emptied, ${C.gc('delete')} deleted</li>
      <li><b>${P.leave.size}</b> archived to Archive › ${new Date().getFullYear()}, recordings: ${({ all: 'all kept', firstlast: 'the first and last of each year kept', none: 'deleted, results kept' })[ny.recKeep]}</li>
      <li><b>${ny.at.filter(x => x.finished && !P.leave.has(x.name) && !ny.bringBack.has(x.name)).length}</b> stay Beyond decodables · <b>${ny.bringBack.size}</b> brought back to reading checks</li>
      <li>Term and week set to <b>Term 1, Week 1</b> on this computer</li></ul>
    <h3>Past years’ recordings for students at school</h3><div class="adTidy">
      <label class="adOpt"><input type="radio" name="nyPast" value="all"${ny.pastTrim === 'all' ? ' checked' : ''}><span><b>Keep them all</b></span></label>
      <label class="adOpt"><input type="radio" name="nyPast" value="firstlast"${ny.pastTrim === 'firstlast' ? ' checked' : ''}${ny.pastCount ? '' : ' disabled'}><span><b>Keep the first and last of each past year</b><span class="note">${ny.pastCount ? `Removes ${plural(ny.pastCount, 'recording')}.` : 'Nothing to remove.'} This year’s are kept.</span></span></label></div>
    <p class="note">Afterwards, a note is saved in the folder (<b>New school year ${ny.target}.txt</b>) listing every change, for anyone who wonders where a child went.</p>
    ${nyFoot(true, `Start ${ny.target} ›`)}`;
}
// the whole plan, worked out before anything changes, so the job can run (and rerun) from it alone
async function nyBuildPlan() {
  const C = nyChanges(), P = C.P, now = String(new Date().getFullYear());
  const renameTo = Object.fromEntries(P.renames.map(r => [r.from, r.to]));
  const gAct = g => ny.groups[g] || { act: 'keep' }, final = {};
  for (const x of C.stay) {
    const groups = x.groups.map(g => { const a = gAct(g); return a.act === 'keep' ? g : a.act === 'rename' ? a.to.trim().replace(/[;|]/g, ' ') : null; }).filter(Boolean);
    const f = { year: ny.yrs[x.name] || x.year, groups: [...new Set(groups)] };
    if (P.cls[x.name]) f.cls = P.cls[x.name];
    if (P.ids[x.name] && !x.id) f.id = P.ids[x.name];
    if (ny.bringBack.has(x.name)) f.finished = '';
    final[renameTo[x.name] || x.name] = f;
  }
  const sd = await root.getDirectoryHandle(STUDENTS, { create: true }), leavers = [];
  for (const n of P.leave) { let files = []; try { files = await filesIn(await sd.getDirectoryHandle(n)); } catch { }
    leavers.push({ name: n, drop: [...recordingsToDrop(files, ny.recKeep)] }); }
  const trim = [];
  if (ny.pastTrim === 'firstlast') for (const x of C.stay) { let files = []; try { files = await filesIn(await sd.getDirectoryHandle(x.name)); } catch { }
    const past = files.filter(f => { const d = dateInName(f.path); return d && d.slice(0, 4) < now; });
    for (const p of recordingsToDrop(past, 'firstlast')) trim.push(`${STUDENTS}/${x.name}/${p}`); }
  const empties = Object.entries(ny.groups).filter(([, a]) => a.act === 'empty').map(([g]) => g);
  const note = [`New school year ${ny.target}`, `Started on ${todayAu()} by the Reading check guide.`, '',
    'Moved up a year (or changed):', ...C.stay.map(x => `  ${x.name}: ${nyYearName(x.year)} → ${nyYearName(ny.yrs[x.name] || x.year)}${P.cls[x.name] ? `, class ${P.cls[x.name]}` : ''}`), '',
    'Renamed:', ...(P.renames.length ? P.renames.map(r => `  ${r.from} → ${r.to}`) : ['  none']), '',
    'New students:', ...(P.adds.length ? P.adds.map(r => `  ${r.first} ${r.last}${r.cls ? `, ${r.cls}` : ''}${r.sid ? `, ID ${r.sid}` : ''}`) : ['  none']), '',
    `Archived (Archive/${now}/), recordings ${({ all: 'all kept', firstlast: 'first and last of each year kept', none: 'deleted, results kept' })[ny.recKeep]}:`, ...(leavers.length ? leavers.map(l => `  ${l.name}`) : ['  none']), '',
    'Groups:', ...(Object.keys(ny.groups).length ? Object.entries(ny.groups).map(([g, a]) => `  ${g}: ${a.act === 'rename' ? `renamed to ${a.to}` : a.act}`) : ['  none']), '',
    'Brought back to reading checks:', ...(ny.bringBack.size ? [...ny.bringBack].map(n => `  ${n}`) : ['  none']), '',
    `Past years’ recordings: ${ny.pastTrim === 'firstlast' ? `first and last of each year kept (${trim.length} removed)` : 'all kept'}.`,
    ny.backup ? `Backup made first: Backups/${ny.backup.name}` : ''].join('\r\n');
  return { target: ny.target, date: todayAu(), year: now, renames: P.renames, adds: P.adds, final, leavers, trim, empties, note, done: [] };
}
JOB_RUNNERS.rollover = async (d, jobRec) => {
  const job = busyStart(`Starting ${d.target}. Keep this window open.`, 8);
  const stage = async (k, fn) => { job.step(k, 'Doing'); if (d.done.includes(k)) return; await fn(); d.done.push(k); if (jobRec && jobRec.save) await jobRec.save(); };
  try {
    await stage('figures', () => saveFigures(true));      // this year's figures first, while every child is still here
    await stage('renames', async () => { for (const r of d.renames) await JOB_RUNNERS.rename({ from: r.from, to: r.to, first: r.first, last: r.last }); });
    await stage('students', () => editStudents(r => d.final[r.name] || null));
    await stage('new students', async () => {
      const have = new Set((await readRoster()).map(x => x.name.toLowerCase()));
      const fresh = d.adds.filter(r => !have.has(safeName(`${r.first} ${r.last}`).toLowerCase()));
      const byCls = {}; for (const r of fresh) (byCls[`${r.cls || ''}|${r.year || ''}`] ||= []).push(r);
      for (const [k, list] of Object.entries(byCls)) { const [cls, yr] = k.split('|'); await addStudents(list.map(r => ({ first: r.first, last: r.last })), cls, [], yr); }
      const ids = Object.fromEntries(d.adds.filter(r => r.sid).map(r => [safeName(`${r.first} ${r.last}`), r.sid]));
      if (Object.keys(ids).length) await editStudents(r => ids[r.name] && !r.id ? { id: ids[r.name] } : null);
    });
    await stage('leavers', async () => { for (const l of d.leavers) await JOB_RUNNERS.archive({ name: l.name, keep: 'plan', year: d.year, date: d.date, drop: l.drop, quiet: true }); });
    await stage('recordings', async () => { if (d.trim.length) await JOB_RUNNERS.tidy({ paths: d.trim }); });
    await stage('groups', async () => { if (!d.empties.length) return;
      const old = parseCsv(await readText(root, GROUPS_FILE) || '').slice(1).map(r => (r[0] || '').trim()).filter(Boolean);
      await writeFile(root, GROUPS_FILE, csvFile([['Group (kept with no children)'], ...[...new Set([...old, ...d.empties])].map(n => [n])])); await loadGroupNames(); });
    await stage('note', () => writeFile(root, `New school year ${d.target}.txt`, d.note));
  } finally { job.done(); }
  await rebuildMasters(); await loadStudents(true); allData = null;
  return { ok: true };
};
async function nyStart() {
  if (!(await ask(`<b>Start ${ny.target} now?</b> Everything on this page changes at once.${ny.backup ? ` The backup (${esc(ny.backup.name)}) is your undo.` : ''}`, `Start ${ny.target}`, 'Not yet'))) return;
  const plan = await nyBuildPlan();
  try { await runJob('rollover', plan); }
  catch (e) { console.warn(e); say(`Starting ${ny.target} stopped part-way (is a file open in Excel?). It will finish next time this folder opens, or from Admin › Unfinished work.`); adminMode = 'main'; ny = null; renderAdmin(true); return; }
  for (const [id, v] of [['#termSel', '1'], ['#weekSel', '1']]) { $(id).value = v; $(id).dispatchEvent(new Event('change')); }
  const t = ny.target; ny = null; adminMode = 'main'; await renderAdmin(true);
  say(`✓ ${t} has started. A note of every change is in the folder: New school year ${t}.txt.`);
}

/* ---------- events ---------- */
$('#adminBody').addEventListener('click', async e => {
  const b = e.target.closest('[data-ny],[data-nycls],[data-nyyr],[data-restorebk]'); if (!b) return;
  if (b.dataset.restorebk != null) {
    const f = b.dataset.restorebk;
    if (!(await ask(`<b>Restore the backup “${esc(f)}”?</b> Every file in it goes back as it was then, including the student list. Files added since are left where they are.`, 'Restore', 'Cancel'))) return;
    b.disabled = true;
    try { const r = await runJob('restorebackup', { file: f }); say(`✓ Restored ${plural(r.files, 'file')} from ${f}.`); } catch (err) { console.warn(err); say('The restore stopped part-way (is a file open in Excel?). It will finish next time this folder opens.'); }
    renderAdmin(true); return;
  }
  if (b.dataset.nycls != null) { ny.clsFilter = b.dataset.nycls; return renderGuide(); }
  if (b.dataset.nyyr != null) { ny.yrFilter = b.dataset.nyyr; return renderGuide(); }
  const a = b.dataset.ny;
  if (a === 'help') { adminMode = 'guide'; ny = { step: 0 }; renderGuide(); }
  else if (a === 'go') await startGuide().then(() => { ny.step = 1; renderGuide(); });
  else if (a === 'stop') { ny = null; adminMode = 'main'; renderAdmin(); }
  else if (a === 'back') { ny.step--; renderGuide(); }
  else if (a === 'next') { ny.step++; ny.clsFilter = ny.yrFilter = ''; renderGuide(); }
  else if (a === 'start') { b.disabled = true; await nyStart(); }
  else if (a === 'dobackup') { b.disabled = true; try { ny.backup = await makeBackup(ny.bkKind, 'Before new school year'); } catch (err) { console.warn(err); say(err.why || 'Couldn’t make the backup. Is there space on the disk?'); } renderGuide(); }
  else if (a === 'backup') { b.disabled = true; try { const r = await makeBackup(adminScan && adminScan.total - adminScan.backups > 1e9 ? 'light' : 'full', 'Backup'); say(`✓ Backed up: ${plural(r.files, 'file')}, ${fmtSize(r.size)} (Backups › ${r.name}).`); } catch (err) { console.warn(err); say(err.why || 'Couldn’t make the backup.'); } renderAdmin(true); }
  else if (a === 'figures') { b.disabled = true; try { const r = await runJob('figures', { final: false }); say(`✓ Saved ${r.updated} rows of figures to ${FIG_FILE} (Summaries › Over the years).`); } catch (err) { console.warn(err); say(`Couldn’t save ${FIG_FILE}. Is it open in Excel?`); } renderAdmin(); }
  else if (a === 'lists') $('#nyFiles').click();
  else if (a === 'allempty') { for (const x of nyGroups()) if (!ny.groups[x.g]) ny.groups[x.g] = { act: 'empty' }; else if (!ny.groups[x.g].act) ny.groups[x.g].act = 'empty'; renderGuide(); }
});
$('#adminBody').addEventListener('change', async e => {
  const t = e.target; if (!ny) return;
  if (t.name === 'nyBk') { ny.bkKind = t.value; return; }
  if (t.dataset.nyy) { ny.yrs[t.dataset.nyy] = t.value; ny.lists = ny.lists && { ...ny.lists, missing: ny.lists.missing }; return renderGuide(); }
  if (t.id === 'nyFiles') { if (t.files.length) { await readLists([...t.files]); renderGuide(); } return; }
  if (t.dataset.nyck != null) { if (t.value) ny.check[t.dataset.nyck] = t.value; else delete ny.check[t.dataset.nyck]; return renderGuide(); }
  if (t.dataset.nymiss) { ny.missing[t.dataset.nymiss] = t.value; return; }
  if (t.name === 'nyRec') { ny.recKeep = t.value; return; }
  if (t.dataset.nyback) { t.checked ? ny.bringBack.add(t.dataset.nyback) : ny.bringBack.delete(t.dataset.nyback); return; }
  if (t.dataset.nyg) { ny.groups[t.dataset.nyg] = { ...(ny.groups[t.dataset.nyg] || {}), act: t.value || undefined }; if (!t.value) delete ny.groups[t.dataset.nyg]; return renderGuide(); }
  if (t.dataset.nygto) { ny.groups[t.dataset.nygto].to = t.value; return renderGuide(); }
  if (t.name === 'nyPast') { ny.pastTrim = t.value; return; }
});
