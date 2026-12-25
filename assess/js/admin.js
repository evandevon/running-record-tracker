/* Reading check · admin.js — the Admin page (20 Dec 2026, Ev): one place to look after the folder.
   Sections, each headed by the teacher's question: Which folder am I working in? (folder, Change / Disconnect, unfinished
   jobs from jobs.js with Finish now) · How big is the folder? (sizes from a walk of the folder; tidy-ups: past years'
   recordings to the first and last of each year, recordings older than 2 years, archived students' recordings; run as
   a 'tidy' job, so it finishes after a closed window) · Who has left? (archivedHtml, Restore). Archive and delete also
   stay on the Students page. The new school year guide joins this page next. */
const fmtSize = b => b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : b >= 1e3 ? `${Math.round(b / 1e3)} KB` : `${b} bytes`;
let adminScan = null, adminPick = new Set();
// every file in the folder, sorted into kinds, with what each tidy-up would remove
async function scanFolder() {
  const all = [], job = busyStart('Measuring the folder');
  try {
    const walk = async (dir, path) => { for await (const [n, e] of dir.entries()) {
      if (e.kind === 'directory') await walk(e, path + n + '/');
      else { const f = await e.getFile(); all.push({ path: path + n, name: n, size: f.size }); job.step(n, 'Measuring'); } } };
    await walk(root, '');
  } finally { job.done(); }
  const thisYear = String(new Date().getFullYear()), cut = new Date(); cut.setFullYear(cut.getFullYear() - 2);
  const cutStr = cut.toISOString().slice(0, 10);
  const top = f => f.path.split('/')[0], who = f => f.path.split('/').slice(0, top(f) === ARCHIVE ? 3 : 2).join('/');
  const S = { total: 0, recYears: {}, arcRec: 0, arcOther: 0, backups: 0, other: 0, jobs: 0, rec: 0, files: all.length };
  const recs = [];
  for (const f of all) {
    S.total += f.size;
    const t = top(f);
    if (t === 'Backups') { S.backups += f.size; continue; }
    if (t === JOBS_DIR) { S.jobs += f.size; continue; }
    if (isRecording(f.name) && (t === STUDENTS || t === ARCHIVE)) {
      S.rec += f.size; const d = dateInName(f.path);
      recs.push({ ...f, d, arch: t === ARCHIVE, owner: who(f) });
      if (t === ARCHIVE) S.arcRec += f.size; else { const y = d ? d.slice(0, 4) : 'Undated'; S.recYears[y] = (S.recYears[y] || 0) + f.size; }
      continue;
    }
    if (t === ARCHIVE) S.arcOther += f.size; else S.other += f.size;
  }
  // the tidy-ups: sets of paths (relative to the folder)
  const firstLast = new Set(), byOwnerYear = {};
  for (const r of recs) if (!r.arch && r.d && r.d.slice(0, 4) < thisYear) (byOwnerYear[r.owner + '|' + r.d.slice(0, 4)] ||= []).push(r);
  for (const list of Object.values(byOwnerYear)) { list.sort((a, b) => a.d.localeCompare(b.d) || a.path.localeCompare(b.path)); for (const r of list.slice(1, -1)) firstLast.add(r.path); }
  S.tidy = {
    firstlast: { label: 'Past years: keep the first and last recording of each year', note: 'For students at school. This year’s recordings aren’t touched.', paths: firstLast },
    old: { label: 'Recordings older than 2 years: delete them', note: `Recorded before ${cut.toLocaleDateString('en-AU')}, for every student, archived ones too.`, paths: new Set(recs.filter(r => r.d && r.d < cutStr).map(r => r.path)) },
    arch: { label: 'Archived students: delete all their recordings', note: 'Children who have left. Their results stay.', paths: new Set(recs.filter(r => r.arch).map(r => r.path)) },
  };
  S.sizeOf = new Map(recs.map(r => [r.path, r.size]));
  return S;
}
function tidyPaths() { const out = new Set(); for (const k of adminPick) for (const p of adminScan.tidy[k].paths) out.add(p); return out; }
function sizeHtml(S) {
  const years = Object.keys(S.recYears).sort((a, b) => b.localeCompare(a));
  const rows = [...years.map(y => [`${y} recordings`, S.recYears[y], 'rec']), ['Archived students’ recordings', S.arcRec, 'arc'], ['Archived students’ results and sheets', S.arcOther, 'res'],
    ['Results, sheets, passages and lists', S.other, 'res'], ['Backups', S.backups, 'bak']].filter(r => r[1] > 0);
  const max = Math.max(1, ...rows.map(r => r[1])), pct = S.total ? Math.round(S.rec / S.total * 100) : 0;
  const drop = tidyPaths(), save = [...drop].reduce((a, p) => a + (S.sizeOf.get(p) || 0), 0);
  return `<p class="adAnswer">The folder is <b>${fmtSize(S.total)}</b>${S.total ? `, and recordings are ${pct}% of it` : ''}.</p>
    <p class="note">The app only opens a recording when you play it, so size doesn’t slow it down. It does fill laptops that keep the folder synced. About 0.5 MB a recording: 4 readings a year for 500 children is about 1 GB a year.</p>
    <div class="adBars">${rows.map(([t, b, k]) => `<div class="adBar"><span>${esc(t)}</span><span class="adTrack"><i class="k-${k}" style="width:${Math.max(1, Math.round(b / max * 100))}%"></i></span><b>${fmtSize(b)}</b></div>`).join('')}</div>
    <h3>Tidy up recordings</h3>
    <div class="adTidy">${Object.entries(S.tidy).map(([k, t]) => { const n = t.paths.size, b = [...t.paths].reduce((a, p) => a + (S.sizeOf.get(p) || 0), 0);
      return `<label class="adOpt"><input type="checkbox" data-tidy="${k}"${adminPick.has(k) ? ' checked' : ''}${n ? '' : ' disabled'}><span><b>${t.label}</b><span class="note">${t.note} ${n ? `${n} recording${n === 1 ? '' : 's'}, ${fmtSize(b)}.` : 'Nothing to remove.'}</span></span></label>`; }).join('')}</div>
    <div class="bar"><button class="btn pri" id="adTidyGo"${drop.size ? '' : ' disabled'}>${drop.size ? `Tidy up: ${fmtSize(S.total)} → ${fmtSize(S.total - save)} (asks first)` : 'Tidy up (tick what to remove)'}</button></div>
    <p class="note">Results, reading sheets, word lists and charts are never deleted. Your school’s records rules decide how long to keep recordings.</p>
    <details class="how"><summary>Tips for big schools</summary><p class="note">In OneDrive, right-click the <b>Archive</b> folder and choose <b>Free up space</b>. It stays online and off laptops, and still opens when someone needs it.</p></details>`;
}
async function jobsHtml() {
  const dir = await jobsDir(false), list = [];
  if (dir) for await (const [n, e] of dir.entries()) { if (e.kind !== 'file' || !n.endsWith('.json')) continue;
    try { list.push(JSON.parse(await (await e.getFile()).text())); } catch { list.push({ id: n, kind: '?', data: {} }); } }
  if (!list.length) return '<p class="note">✓ Nothing unfinished. Moves, renames and tidy-ups have all finished.</p>';
  return `<p>${list.length} job${list.length === 1 ? '' : 's'} didn’t finish (the window may have closed part-way):</p><ul class="adJobs">${list.map(j => `<li><b>${esc(jobLabel(j))}</b> <span class="note">started ${j.started ? new Date(j.started).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' }) : '?'} on ${j.device === DEVICE ? 'this computer' : 'another computer'}${j.beat ? `, last active ${wksAgoTxt(j.beat)}` : ''}</span></li>`).join('')}</ul>
    <div class="bar"><button class="btn" id="adJobsGo">Finish them now</button></div><p class="note">They also finish by themselves the next time this folder opens. A job another computer is still working on is left to that computer.</p>`;
}
const wksAgoTxt = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
async function renderAdmin(rescan) {
  const body = $('#adminBody');
  if (adminMode === 'guide' && ny) return renderGuide();
  if (!root) { body.innerHTML = `<h1>Admin</h1><div class="card welcome"><p>Choose where to auto-save first. This page looks after that folder.</p><div class="bar"><button class="btn pri big" data-ad="folder">📁 Choose where to auto-save</button></div></div>`; return; }
  body.innerHTML = `<h1>Admin</h1><p class="note">Looking after the folder: where it is, the new school year and backups, how big it is, and who has left. Archive and delete are also on the Students page.</p>
    <section class="adSec"><h2>Which folder am I working in?</h2><div class="card"><p class="adAnswer">Saving to <b>“${esc(root.name)}”</b>${$('#demoBar').hidden ? '' : ' (sample data)'}.</p>
      <div class="bar"><button class="btn" data-ad="folder">Change folder</button><button class="btn" data-ad="disconnect">Disconnect</button></div>
      <h3>Unfinished work</h3><div id="adJobs"><p class="note">Checking…</p></div>
      <h3>Master spreadsheets</h3><p class="note">They’re rebuilt after every reading. Rebuild them yourself after editing a student’s readings file by hand.</p><div class="bar"><button class="btn" id="btnRebuild">Rebuild masters</button></div></div></section>
    <section class="adSec"><h2>Is it time for a new school year?</h2><div id="adNy"><p class="note">Loading…</p></div></section>
    <section class="adSec"><h2>How big is the folder?</h2><div class="card" id="adSize"><p class="note">Measuring…</p></div></section>
    <section class="adSec"><h2>Who has left?</h2><div id="adArch"><p class="note">Loading…</p></div></section>`;
  try { $('#adJobs').innerHTML = await jobsHtml(); } catch (e) { console.warn(e); }
  try { $('#adArch').innerHTML = await archivedHtml(); } catch (e) { console.warn(e); }
  try { $('#adNy').innerHTML = await nySectionHtml(); } catch (e) { console.warn(e); }
  try { if (rescan || !adminScan || adminScan.root !== root) { adminScan = await scanFolder(); adminScan.root = root; adminPick = new Set([...adminPick].filter(k => adminScan.tidy[k].paths.size)); }
    $('#adSize').innerHTML = sizeHtml(adminScan); } catch (e) { console.warn(e); $('#adSize').innerHTML = '<p class="note">Couldn’t measure the folder.</p>'; }
}
// tidy job: delete each listed recording (safe to run again: one that's gone already is skipped)
JOB_RUNNERS.tidy = async d => {
  const job = busyStart('Tidying up recordings. Keep this window open.', d.paths.length); let n = 0;
  try { for (const p of d.paths) {
    const parts = p.split('/'), name = parts.pop(); job.step(name, 'Removing');
    try { let dir = root; for (const x of parts) dir = await dir.getDirectoryHandle(x); await dir.removeEntry(name); n++; } catch (e) { if (e.name !== 'NotFoundError') throw e; }
  } } finally { job.done(); }
  return { removed: n };
};
$('#adminBody').addEventListener('change', e => { const k = e.target.dataset.tidy; if (!k) return; e.target.checked ? adminPick.add(k) : adminPick.delete(k); $('#adSize').innerHTML = sizeHtml(adminScan); });
$('#adminBody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ad === 'folder') $('#btnFolder').click();
  else if (b.dataset.ad === 'disconnect') $('#btnDisconnect').click();
  else if (b.id === 'adJobsGo') { b.disabled = true; const r = await finishJobs(); say(jobsMessage(r) || '✓ Nothing to finish.'); if (r.done.length) await loadStudents(true); renderAdmin(true); }
  else if (b.id === 'adTidyGo') {
    const drop = [...tidyPaths()], save = drop.reduce((a, p) => a + (adminScan.sizeOf.get(p) || 0), 0);
    if (!(await ask(`<b>Delete ${drop.length} recording${drop.length === 1 ? '' : 's'} (${fmtSize(save)})?</b> Results, reading sheets and word lists stay. This can’t be undone, except from a backup.`, `Delete ${drop.length} recording${drop.length === 1 ? '' : 's'}`, 'Cancel'))) return;
    b.disabled = true;
    try { const r = await runJob('tidy', { paths: drop }); say(`✓ Removed ${r.removed} recording${r.removed === 1 ? '' : 's'}, about ${fmtSize(save)}.`); }
    catch (err) { console.warn(err); say('Couldn’t remove every recording (is one open somewhere?). The rest will be removed next time this folder opens.'); }
    adminPick.clear(); renderAdmin(true);
  }
});
