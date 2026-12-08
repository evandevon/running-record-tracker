/* Reading check · busy.js — the "Loading your data" card (bottom right): a spinner, a progress bar, and the file being read.
   const job = busyStart('Loading your data', total); job.step('Ava Smith - readings.csv') before each file; job.done() at the end (use try/finally).
   It only appears if the work takes longer than 350 ms, so quick loads don't flash. Jobs can nest: the first job's title stays, and
   the bar and file name follow the newest job. A job with no total shows a sliding bar. Loaded straight after content.js. */
let busyJobs = [], busyTimer = null, busyRaf = 0;
function busyDraw() {
  const b = $('#busy'), top = busyJobs[0], cur = busyJobs[busyJobs.length - 1];
  if (!top) { b.hidden = true; return; }
  $('#busyTitle').textContent = top.title;
  const pct = cur.total ? Math.min(100, Math.round(Math.max(0, cur.n - 0.5) / cur.total * 100)) : null;
  $('#busyBar').classList.toggle('ind', pct == null); $('#busyFill').style.width = pct == null ? '' : pct + '%';
  $('#busyFile').textContent = [cur.file && cur.verb + ' ' + cur.file, cur.total && `${Math.min(cur.n, cur.total)} of ${cur.total}`].filter(Boolean).join(' · ');
}
function busyQueue() { if ($('#busy').hidden || busyRaf) return; busyRaf = requestAnimationFrame(() => { busyRaf = 0; busyDraw(); }); }
function busyStart(title, total = 0) {
  const job = {
    title, total, n: 0, file: '',
    step(file, verb = 'Reading') { this.n++; this.file = file || ''; this.verb = verb; busyQueue(); },
    done() { busyJobs = busyJobs.filter(j => j !== this);
      if (busyJobs.length) busyQueue(); else { clearTimeout(busyTimer); busyTimer = null; $('#busy').hidden = true; } }
  };
  busyJobs.push(job);
  if (!busyTimer && $('#busy').hidden) busyTimer = setTimeout(() => { busyTimer = null; if (busyJobs.length) { $('#busy').hidden = false; busyDraw(); } }, 350);
  return job;
}
