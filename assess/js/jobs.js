/* Reading check · jobs.js — work that must finish even if the window closes (20 Dec 2026, Ev).
   Moving a student's folder (Archive, Restore, and later the new school year guide) takes many file writes. Each such
   job is written first to "In progress/<id>.json" INSIDE the connected folder, so it travels with that school's folder:
   whichever folder is opened next, on whichever computer, finishes its own unfinished jobs (finishJobs, from useFolder).
   Every step is safe to run twice: copies skip files already there at the same size, deletes skip what's gone, and
   Students.csv changes set values rather than toggle them. The job file is deleted only when the job has finished.
   Two windows or two computers never run one job at once: this browser holds a lock while it runs a job, and the
   job file's "beat" is updated every 20 s, so another computer only takes over a job that has been silent for 10 min.
   While a job runs, closing the window asks first. Runners: JOB_RUNNERS[kind] = async (data, job) => result. */
const JOBS_DIR = 'In progress', JOB_STALE_MS = 10 * 60 * 1000, JOB_BEAT_MS = 20 * 1000;
const DEVICE = (() => { try { let d = localStorage.getItem('rrt-device'); if (!d) { d = crypto.randomUUID(); localStorage.setItem('rrt-device', d); } return d; } catch { return 'tab-' + Math.random().toString(36).slice(2); } })();
const JOB_RUNNERS = {};
let jobsRunning = 0;
const jobLock = (id, fn, opts = {}) => navigator.locks ? navigator.locks.request('rrt-job-' + id, opts, fn) : fn(true);
async function jobsDir(create) { try { return await root.getDirectoryHandle(JOBS_DIR, { create }); } catch { return null; } }
const jobSave = (dir, job) => writeOnce(dir, job.id + '.json', JSON.stringify(job, null, 1));      // quiet: no save pop-up for the job file
async function runJob(kind, data) {
  const job = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, kind, data, device: DEVICE, started: new Date().toISOString(), beat: Date.now() };
  const dir = await jobsDir(true); await writeFile(dir, job.id + '.json', JSON.stringify(job, null, 1));
  return jobLock(job.id, () => execJob(job, dir));
}
async function execJob(job, dir) {
  jobsRunning++;
  Object.defineProperty(job, 'save', { value: () => jobSave(dir, job).catch(() => { }), enumerable: false, configurable: true });      // runners record progress in job.data, then save
  const t = setInterval(() => { job.beat = Date.now(); jobSave(dir, job).catch(() => { }); }, JOB_BEAT_MS);
  try {
    const out = await JOB_RUNNERS[job.kind](job.data, job);
    try { await dir.removeEntry(job.id + '.json'); } catch (e) { if (e.name !== 'NotFoundError') console.warn(e); }
    try { let empty = true; for await (const _ of dir.entries()) { empty = false; break; } if (empty) await root.removeEntry(JOBS_DIR); } catch { }
    return out;
  } finally { clearInterval(t); jobsRunning--; }
}
// on opening a folder: finish what was left undone. Returns { done, waiting, failed }
async function finishJobs() {
  const out = { done: [], waiting: 0, failed: [] }, dir = await jobsDir(false); if (!dir) return out;
  const jobs = [];
  for await (const [n, e] of dir.entries()) {
    if (e.kind !== 'file' || !n.endsWith('.json')) continue;
    try { const j = JSON.parse(await (await e.getFile()).text()); if (j && j.id && JOB_RUNNERS[j.kind]) jobs.push(j); } catch (err) { console.warn('Unreadable job file', n, err); }
  }
  if (!jobs.length) return out;
  jobs.sort((a, b) => a.id.localeCompare(b.id));      // oldest first
  const busy = busyStart('Finishing work that was interrupted. Keep this window open.', jobs.length);
  try {
    for (const j of jobs) {
      busy.step(jobLabel(j), 'Finishing');
      if (j.device !== DEVICE && Date.now() - (j.beat || 0) < JOB_STALE_MS) { out.waiting++; continue; }      // another computer may still be on it
      await jobLock(j.id, async lock => {
        if (lock === null) { out.waiting++; return; }      // another window of this browser is running it now
        try { j.device = DEVICE; j.beat = Date.now(); await execJob(j, dir); out.done.push(jobLabel(j)); }
        catch (e) { console.warn('Couldn’t finish', j, e); out.failed.push(jobLabel(j)); }
      }, { ifAvailable: true });
    }
  } finally { busy.done(); }
  if (out.done.length && typeof rebuildMasters === 'function') { try { await rebuildMasters(); } catch { } }
  return out;
}
const jobLabel = j => ({ archive: `archiving ${j.data.name}`, restore: `restoring ${j.data.name}`, rename: `renaming ${j.data.from} to ${j.data.to}`, tidy: `tidying up ${(j.data.paths || []).length} recordings`, rollover: `starting ${j.data.target}`, restorebackup: `restoring the backup ${j.data.file}`, figures: 'saving the year figures' })[j.kind] || j.kind;
function jobsMessage(r) {
  return [r.done.length ? `✓ Finished ${r.done.map(esc).join(', ')}, which stopped part-way last time.` : '',
    r.waiting ? `${r.waiting} job${r.waiting === 1 ? ' is' : 's are'} still running on another computer or window; it will finish there.` : '',
    r.failed.length ? `⚠ Couldn’t finish ${r.failed.map(esc).join(', ')} yet (is Students.csv or one of their files open?). The app will try again next time this folder opens; nothing is lost.` : ''].filter(Boolean).join(' ');
}
window.addEventListener('beforeunload', e => { if (jobsRunning) { e.preventDefault(); e.returnValue = ''; } });
