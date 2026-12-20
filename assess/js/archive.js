/* Reading check · archive.js — students who have left the school (20 Dec 2026, Ev).
   Archive: their Students.csv row stays (Active N, Archived = date) and their folder moves from Students/<Name>
   to Archive/<year>/<Name>, so they're off every list, summary and master but nothing is lost. Recordings: keep all
   (default), keep the first and last of each year, or delete them (results, sheets and word lists always kept).
   Restore moves the folder back. Students marked as left before Archive existed are moved automatically when the
   folder opens (archiveOldLeavers, with the loading card). A move is a copy, checked file by file, then a delete. */
const ARCHIVE = 'Archive';
const REC_KEEP = { all: 'Keep them all', firstlast: 'Keep the first and last of each year', none: 'Delete them, keep results' };
const dateInName = n => { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(n); return m ? m[0] : ''; };
const isRecording = n => /\.(mp3|wav|webm|m4a|ogg)$/i.test(n);
// every file under a folder, with its folder and path
async function filesIn(dir, path = '') {
  const out = [];
  for await (const [n, e] of dir.entries()) {
    if (e.kind === 'directory') out.push(...await filesIn(e, `${path}${n}/`));
    else out.push({ dir, name: n, path: path + n });
  }
  return out;
}
// which recordings go: none, all but the first and last of each year, or all
function recordingsToDrop(files, keep) {
  if (keep === 'all') return new Set();
  const recs = files.filter(f => isRecording(f.name));
  if (keep === 'none') return new Set(recs.map(f => f.path));
  const byYear = {}, drop = new Set();
  for (const f of recs) { const d = dateInName(f.path); if (d) (byYear[d.slice(0, 4)] ||= []).push(f); }      // undated recordings are kept
  for (const list of Object.values(byYear)) {
    list.sort((a, b) => dateInName(a.path).localeCompare(dateInName(b.path)) || a.path.localeCompare(b.path));
    for (const f of list.slice(1, -1)) drop.add(f.path);
  }
  return drop;
}
async function recordingCount(dir) { try { return (await filesIn(dir)).filter(f => isRecording(f.name)).length; } catch { return 0; } }
// copy a folder into another (merging), skipping some files; then delete the original. Safe to run again after an
// interruption: files already copied (same size) are skipped, and a source that's gone means the move already finished.
async function moveFolder(fromParent, name, toParent, drop = new Set(), job, opts = {}) {
  let src; try { src = await fromParent.getDirectoryHandle(name); } catch { return { copied: 0, dropped: 0, stuck: false, gone: true }; }
  const files = await filesIn(src), dest = await toParent.getDirectoryHandle(opts.as || name, { create: true }), rn = opts.rename || (n => n);
  let copied = 0, dropped = 0;
  for (const f of files) {
    if (drop.has(f.path)) { dropped++; continue; }
    if (job) job.step(f.name, 'Moving');
    let d = dest; for (const part of f.path.split('/').slice(0, -1)) d = await d.getDirectoryHandle(rn(part), { create: true });
    const file = await (await f.dir.getFileHandle(f.name)).getFile(), to = rn(f.name);
    try { if ((await (await d.getFileHandle(to)).getFile()).size === file.size) { copied++; continue; } } catch { }
    await writeFile(d, to, file);      // read back and checked by writeFile
    copied++;
  }
  let stuck = false;
  try { await fromParent.removeEntry(name, { recursive: true }); } catch (e) { if (e.name !== 'NotFoundError') { console.warn(e); stuck = true; } }      // a file open elsewhere?
  return { copied, dropped, stuck };
}
const studentsDir = () => root.getDirectoryHandle(STUDENTS, { create: true });
const archiveDir = () => root.getDirectoryHandle(ARCHIVE, { create: true });
// where a student's folder is now: Archive/<year>/<Name>, or still in Students/<Name>
async function findStudentFolder(name) {
  const n = safeName(name);
  try { const a = await root.getDirectoryHandle(ARCHIVE), years = [];
    for await (const [y, e] of a.entries()) if (e.kind === 'directory') years.push([y, e]);
    years.sort((p, q) => q[0].localeCompare(p[0]));
    for (const [y, e] of years) { try { return { parent: e, dir: await e.getDirectoryHandle(n), year: y, archived: true }; } catch { } }
  } catch { }
  try { const s = await root.getDirectoryHandle(STUDENTS); return { parent: s, dir: await s.getDirectoryHandle(n), year: '', archived: false }; } catch { }
  return null;
}
// the year of a child's last reading, from the dates in their folders and files (this year if none)
async function lastYearIn(dir) {
  let y = ''; try { for (const f of await filesIn(dir)) { const d = dateInName(f.path); if (d && d.slice(0, 4) > y) y = d.slice(0, 4); } } catch { }
  return y || String(new Date().getFullYear());
}
// archive one student as a job (jobs.js), so it finishes even if the window closes part-way.
// The job holds everything it needs: the date, the year folder and exactly which recordings to leave out.
async function archiveStudent(name, keep = 'all', opts = {}) {
  let here = null; try { here = await (await studentsDir()).getDirectoryHandle(safeName(name)); } catch { }
  const year = opts.year || String(new Date().getFullYear());
  const drop = here ? [...recordingsToDrop(await filesIn(here), keep)] : [];
  return runJob('archive', { name, keep, year, date: todayAu(), drop, quiet: !!opts.quiet, title: opts.title || '' });
}
JOB_RUNNERS.archive = async d => {
  // Students.csv first (so they leave every list even if the move stops part-way), then the folder
  await editStudents(r => r.name === d.name ? { active: 'N', archived: d.date } : null);
  const job = busyStart(d.title || `Archiving ${d.name}. Keep this window open.`);
  let out;
  try { out = await moveFolder(await studentsDir(), safeName(d.name), await (await archiveDir()).getDirectoryHandle(d.year, { create: true }), new Set(d.drop), job); }
  finally { job.done(); }
  if (!d.quiet) { await rebuildMasters(); allData = null; }
  return { ...out, year: d.year, moved: !out.gone };
};
// rename a student (20 Dec 2026, Ev: e.g. a new surname, found by Student ID on import): Students.csv, then their folder,
// the files in it that start with their name, and the Student column of every CSV in it. A job, so it finishes after a closed window.
async function renameStudent(from, first, last) {
  const t = safeName(`${first} ${last}`);
  if (t.toLowerCase() !== from.toLowerCase() && (await readRoster()).some(x => x.name.toLowerCase() === t.toLowerCase()))
    throw Object.assign(new Error('taken'), { why: `There’s already a student called ${t}.` });
  return runJob('rename', { from, to: t, first, last });
}
JOB_RUNNERS.rename = async d => {
  if ((await readRoster()).some(x => x.name === d.from))      // not done yet: the import's own first name / surname, else first word and the rest
    await editStudents(r => r.name === d.from ? { first: d.first ?? d.to.split(' ')[0], last: d.last ?? d.to.split(' ').slice(1).join(' ') } : null);
  const sd = await studentsDir(), pre = d.from + ' - ', rn = n => n.startsWith(pre) ? d.to + ' - ' + n.slice(pre.length) : n;
  const job = busyStart(`Renaming ${d.from} to ${d.to}. Keep this window open.`);
  let out;
  try {
    if (d.from.toLowerCase() === d.to.toLowerCase()) {      // capitals only: on Windows both names are one folder, so rename the files in place
      out = { stuck: false };
    } else out = await moveFolder(sd, d.from, sd, new Set(), job, { as: d.to, rename: rn });
    let dest = null; try { dest = await sd.getDirectoryHandle(d.to); } catch { }
    if (dest) for (const f of await filesIn(dest)) {
      if (!/\.csv$/i.test(f.name)) continue;
      const rows = parseCsv(await readText(f.dir, f.name) || ''); if (!rows.length) continue;
      // the Student column, and file paths that start with their name (the Recording column: summaries find the recording,
      // sheet and words through it)
      let n = 0; for (const r of rows.slice(1)) r.forEach((v, i) => {
        if (v === d.from && rows[0][i] === 'Student') { r[i] = d.to; n++; }
        else if (v && v.includes(pre) && /\.[a-z0-9]{2,4}$/i.test(v)) { r[i] = v.split(pre).join(d.to + ' - '); n++; } });
      if (n) { job.step(f.name, 'Updating'); await writeFile(f.dir, f.name, csvFile(rows)); }
    }
  } finally { job.done(); }
  await rebuildMasters(); allData = null;
  return out;
};
// bring an archived student back: folder to Students/<Name>, then Active Y
async function restoreStudent(name) {
  if (roster.some(x => x.name.toLowerCase() === name.toLowerCase())) throw Object.assign(new Error('same name'), { why: `There’s already a student called ${name} on the list. Rename one of them in Students.csv first.` });
  const at = await findStudentFolder(name);
  return runJob('restore', { name, year: at && at.archived ? at.year : '' });
}
JOB_RUNNERS.restore = async d => {
  let out = { stuck: false };
  if (d.year) {
    let yd = null; try { yd = await (await root.getDirectoryHandle(ARCHIVE)).getDirectoryHandle(d.year); } catch { }
    if (yd) {
      const job = busyStart(`Restoring ${d.name}. Keep this window open.`);
      try { out = await moveFolder(yd, safeName(d.name), await studentsDir(), new Set(), job); } finally { job.done(); }
      try { let empty = true; for await (const _ of yd.entries()) { empty = false; break; }      // tidy an empty year folder
        if (empty) await (await root.getDirectoryHandle(ARCHIVE)).removeEntry(d.year); } catch { }
    }
  }
  await editStudents(r => r.name === d.name ? { active: 'Y', archived: '' } : null);
  await rebuildMasters(); allData = null;
  return out;
};

// students marked as left before Archive existed (Active N, no Archived date): moved once, automatically, when the folder opens
async function archiveOldLeavers() {
  if (!root) return 0;
  let old; try { old = (await readRoster()).filter(x => !x.active && !x.archived); } catch { return 0; }
  if (!old.length) return 0;
  const title = `Moving ${old.length} student${old.length === 1 ? '' : 's'} who left into Archive. Keep this window open.`, job = busyStart(title, old.length);
  let moved = 0; const stuck = [];
  try {
    const sd = await studentsDir();
    for (const x of old) {
      job.step(x.name, 'Moving');
      let dir = null; try { dir = await sd.getDirectoryHandle(x.name); } catch { }
      try { const r = await archiveStudent(x.name, 'all', { year: dir ? await lastYearIn(dir) : '', quiet: true, title }); if (r.moved) moved++; if (r.stuck) stuck.push(x.name); }
      catch (e) { console.warn(e); stuck.push(x.name); }      // its job file stays: tried again next time the folder opens
    }
    if (moved) await rebuildMasters();
  } finally { job.done(); }
  if (moved || stuck.length) folderMsg([moved ? `✓ Moved ${moved} student${moved === 1 ? '' : 's'} who left earlier into Archive (Students › Archived).` : '',
    stuck.length ? `⚠ Couldn’t finish moving ${stuck.map(esc).join(', ')}: is one of their files open? Their folder is still in Students; nothing is lost.` : ''].filter(Boolean).join(' '));
  return moved;
}
// the Archived list (Students page tab and the Students window), with Restore
async function archivedRows() {
  const list = (await readRoster()).filter(x => !x.active);
  for (const x of list) { const at = await findStudentFolder(x.name); x.where = at; x.recs = at ? await recordingCount(at.dir) : 0; }
  return list.sort((a, b) => (auDateOf(b.archived) - auDateOf(a.archived)) || a.name.localeCompare(b.name));
}
const auDateOf = s => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? new Date(+m[3], m[2] - 1, +m[1]).getTime() : 0; };
const monthYear = s => { const t = auDateOf(s); return t ? new Date(t).toLocaleDateString('en-AU', { month: 'short', year: 'numeric' }) : '–'; };
async function archivedHtml() {
  const list = await archivedRows();
  if (!list.length) return emptyHtml('No archived students', 'Students who leave the school show here. Use ✕ on a student’s row, then Archive.');
  return `<div class="card tblCard"><div class="tblWrap" style="max-height:none"><table class="yg stuTbl"><thead><tr><th>Student</th><th>Last class</th><th>Year</th><th>Left</th><th>Folder</th><th>Recordings</th><th class="r">Actions</th></tr></thead><tbody>
    ${list.map(x => `<tr><td><b>${esc(x.name)}</b>${x.id ? ` <span class="note">ID ${esc(x.id)}</span>` : ''}</td><td>${esc(x.cls)}</td><td>${esc(x.year)}</td><td>${monthYear(x.archived)}</td>
      <td>${x.where ? (x.where.archived ? `Archive › ${esc(x.where.year)}` : 'Students (not moved)') : '<span class="note">none</span>'}</td><td>${x.recs}</td>
      <td class="r"><button class="btn sm" data-restore="${esc(x.name)}">Restore</button></td></tr>`).join('')}
  </tbody></table></div></div>
  <p class="note">Archived students are off every list, summary and master spreadsheet. Their readings, sheets and word lists are kept in Archive › year. Restore puts them back on the list, in their old class and school year.</p>`;
}
async function doRestore(name, after) {
  try { const r = await restoreStudent(name); say(r.stuck ? `${name} is back on the list, but a copy of their folder is still in Archive (a file open?). Delete it by hand once it’s closed.` : `✓ ${name} is back on the list.`); }
  catch (e) { console.warn(e); say(e.why || `Couldn’t restore ${name}. Is Students.csv open in Excel? Close it and try again.`); }
  if (after) after(); if (typeof refreshPages === 'function') refreshPages();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-restore]'); if (!b) return;
  b.disabled = true; doRestore(b.dataset.restore, () => { if ($('#dlgStudents').open) renderLeft(); }); });
