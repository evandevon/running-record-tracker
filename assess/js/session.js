/* Reading check · session.js — the session's guard rails and what the teacher sees happening:
   the term and week check, no marking before Start, the stopping point before the result,
   the one-minute beep, and the status indicator (Ready / Recording / Saving… / ✓ All saved).
   Loaded in order by assess/index.html (last); all files share one global scope. */

/* ---------- term and week: checked once per session (and again if the date changes) ---------- */
let termOkDay = null;
const today = () => new Date().toDateString();
const termConfirmed = () => termOkDay === today() && $('#termSel').value && $('#weekSel').value;
function openTermCheck() {
  const tw = { term: +$('#termSel').value || 1, week: +$('#weekSel').value || 1 };
  $('#dtTerm').textContent = tw.term; $('#dtWeek').textContent = tw.week;
  $('#dtToday').textContent = 'Today is ' + new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.';
  if (!$('#dlgTerm').open) $('#dlgTerm').showModal();
  $('#dtOk').focus();
}
$('#dlgTerm').addEventListener('click', e => {
  const b = e.target.closest('button[data-d]'); if (!b) return;
  const st = b.closest('.stepper'), out = st.querySelector('b'), min = +st.dataset.min, max = +st.dataset.max;
  out.textContent = Math.min(max, Math.max(min, (+out.textContent || min) + +b.dataset.d));
});
$('#dlgTerm').addEventListener('cancel', e => e.preventDefault());      // Esc doesn't skip the check
$('#dtOk').onclick = () => {
  for (const [id, v] of [['#termSel', $('#dtTerm').textContent], ['#weekSel', $('#dtWeek').textContent]]) { $(id).value = v; $(id).dispatchEvent(new Event('change')); }
  termOkDay = today(); $('#dlgTerm').close();
  if (typeof curView === 'undefined' || curView === 'record') say(`Term ${$('#termSel').value}, Week ${$('#weekSel').value}. Choose the student, then the passage, then press Start.`);
  updateStatus();
};
// changing them at the top counts as checking them
for (const id of ['#termSel', '#weekSel']) $(id).addEventListener('change', () => { if (!$('#dlgTerm').open && $('#termSel').value && $('#weekSel').value) termOkDay = today(); });

/* ---------- nudges ---------- */
function nudge(el) { el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); setTimeout(() => el.classList.remove('nudge'), 1500); }
function needStart() {
  if (!$('#student').value) { say('Choose the student first, then the passage, then press Start.'); nudge($('#student')); return; }
  if ($('#passageSel').value === '') { say('Choose the passage next, then press Start.'); nudge($('#passageSel')); return; }
  say('Press Start first. It starts the recording and the timer, then you can mark.'); nudge($('#btnTime'));
}
function needEnd() { say('First show where they stopped: draw a tall line after the last word they read, or press They read it all.'); $('#endPrompt').hidden = false; nudge($('#endPrompt')); }
// the stopping point has been shown (line drawn, or "They read it all"): on to the result
function endResolved() {
  if (!res || tEnd === null || !res.awaitEnd) return;
  res.awaitEnd = false; $('#endPrompt').hidden = true; $('#btnShowRes').hidden = false;
  syncRes(); renderSession();
  if (root) { clearTimeout(saveTimer); saveReading(res, { show: true }); }
  openResult(); updateStatus();
}

/* ---------- one-minute beep (soft; recording carries on) ---------- */
let beeped = false, beepCtx = null;
try { const v = localStorage.getItem('rrt-beep'); if (v !== null) $('#beepOn').checked = v === '1'; } catch { }
$('#beepOn').addEventListener('change', () => { try { localStorage.setItem('rrt-beep', $('#beepOn').checked ? '1' : '0'); } catch { } });
function oneMinute(s) {
  if (beeped || t0 === null || tEnd !== null || pausedAt !== null || s < 60) return;
  beeped = true;
  if ($('#beepOn').checked) beep();
  say('One minute. They can keep reading; press Finish when they stop.');
}
function beep() {
  try {
    beepCtx = beepCtx || new AudioContext();
    const o = beepCtx.createOscillator(), g = beepCtx.createGain(), t = beepCtx.currentTime;
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(beepCtx.destination); o.start(t); o.stop(t + 0.4);
  } catch { }
}

/* ---------- status: what's happening right now ---------- */
let lastSavedAt = null;
function updateStatus() {
  const el = $('#status'); let s, text;
  const fmt = d => d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
  const pend = session.filter(r => r.dirty || r === saving), errs = session.filter(r => r.saveErr && !r.dirty);
  if (t0 !== null && tEnd === null) [s, text] = pausedAt !== null ? ['paused', '❚❚ Paused'] : ['rec', '● Recording'];
  else if (res && res.awaitEnd) [s, text] = ['ask', 'Finished: show where they stopped'];
  else if (pend.length) [s, text] = ['busy', 'Saving…'];
  else if (errs.length) [s, text] = ['err', `⚠ Not saved (${errs.map(r => r.student.split(' ')[0]).join(', ')}): trying again`];
  else if (!root && session.length) [s, text] = ['err', '⚠ Not saved: no folder connected'];
  else if (lastSavedAt) [s, text] = ['ok', `✓ All saved · ${fmt(lastSavedAt)}`];
  else [s, text] = ['idle', root ? 'Ready' : 'Ready (no folder connected)'];
  if (el.dataset.s !== s) el.dataset.s = s;
  if (el.textContent !== text) el.textContent = text;
}
$('#status').onclick = () => { if (res && res.awaitEnd) needEnd(); else if (root) openFolder(); else if (typeof chooseFolder === 'function') chooseFolder(); };
setInterval(updateStatus, 400); updateStatus();

// a new session starts with the term and week check
openTermCheck();
