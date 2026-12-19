/* Reading check · recording.js — Microphone meter, Start/Pause/Finish, student and passage pickers, reset.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- recording ---------- */
let rec = null, chunks = [], stream = null, audioBlob = null, audioUrl = null, mp3Blob = null, meterStop = null, res = null;
const pickMime = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
/* ---------- microphone: one stream, metered before and during recording ---------- */
let micState = 'off', quietSince = 0;
function setMic(state, text, hint) {
  micState = state; const m = $('#micbox'); m.dataset.state = state; m.title = text + (hint ? ': ' + hint : '');
  $('#recText').textContent = text;
  $('#micHint').textContent = { rec: 'Rec', quiet: 'Can’t hear much', paused: 'Paused' }[state] || (state === 'off' && hint.startsWith('No') ? 'No mic' : '');
}
async function ensureMic() {
  if (stream && stream.getAudioTracks().some(t => t.readyState === 'live')) return stream;
  stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  if (meterStop) meterStop();
  meterStop = meter(stream);
  stream.getAudioTracks()[0].addEventListener('ended', () => { stream = null; setMic('off', 'Microphone off', 'It was disconnected. Turn it on again.'); });
  if (t0 === null || tEnd !== null) setMic('ready', 'Mic ready', 'Listening, not recording');
  return stream;
}
$('#btnMic').onclick = async () => {
  try { await ensureMic(); }
  catch { setMic('off', 'No microphone', 'Allow the microphone in the address bar, then try again'); }
};
// if the microphone was already allowed for this page, start the meter straight away
(async () => { try { const q = await navigator.permissions.query({ name: 'microphone' }); if (q.state === 'granted') await ensureMic(); } catch { } })();

async function startReading() {
  // fool-proof order: a student, then a passage, then the term and week, then record
  if (!roster.length) { say('Add your students first (＋ Students).'); openStudents(); return; }
  if (!$('#student').value) { say('Choose the student who is reading first.'); nudge($('#student')); $('#student').focus(); return; }
  if ($('#passageSel').value === '') { say('Now choose the passage they will read.'); nudge($('#passageSel')); $('#passageSel').focus(); return; }
  if (!termConfirmed()) { openTermCheck(); return; }
  const b = $('#btnTime'); b.disabled = true; b.removeAttribute('title'); $('#passSug').hidden = true;      // the suggestion line goes while they read
  try {
    await ensureMic();
    const mime = pickMime(); chunks = [];
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.start(1000);
    setMic('rec', 'Recording', 'Mark as they read'); quietSince = performance.now();
  } catch (e) {
    rec = null;
    setMic('off', 'Not recording', 'No microphone: timing and marks only');
    say('No microphone, so this reading is timed and marked but not recorded.');
  }
  t0 = performance.now(); tEnd = null; pausedAt = null; pausedTotal = 0; beeped = false; progress = [{ word: frontier(), t: 0 }];
  $('#endPrompt').hidden = true;
  b.disabled = false; b.textContent = '❚❚ Pause'; b.className = 'btn big'; $('#btnFinish').hidden = false;
  $('#student').disabled = $('#passageSel').disabled = $('#termSel').disabled = $('#weekSel').disabled = true;
  clockTimer = setInterval(tick, 200); tick(); renderData();
  if (rec) say('Recording. Mark as they read.');
}
function meter(st) {
  try {
    const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 512;
    ac.createMediaStreamSource(st).connect(an);
    const d = new Float32Array(an.fftSize); let on = true;
    const loop = () => {
      if (!on) return;
      an.getFloatTimeDomainData(d);
      let sum = 0; for (const v of d) sum += v * v;
      const rms = Math.sqrt(sum / d.length), db = 20 * Math.log10(rms + 1e-8);
      const lvl = Math.max(0, Math.min(1, (db + 60) / 60));              // -60 dB .. 0 dB across the bar
      const now = performance.now();
      $('#lvl').style.width = (lvl * 100) + '%';
      $('.meter').setAttribute('aria-valuenow', Math.round(lvl * 100));
      // while recording, warn if nothing has been heard for a few seconds
      if (micState === 'rec' || micState === 'quiet') {
        if (lvl > 0.35) { quietSince = now; if (micState === 'quiet') setMic('rec', 'Recording', 'Mark as they read'); }
        else if (now - quietSince > 4000 && micState === 'rec') setMic('quiet', 'Recording', 'Can’t hear much. Check the mic?');
      }
      requestAnimationFrame(loop);
    };
    loop(); return () => { on = false; ac.close(); };
  } catch { return () => { }; }
}
function pauseReading() {
  pausedAt = performance.now(); clearInterval(clockTimer); tick();
  if (rec && rec.state === 'recording') rec.pause();
  const b = $('#btnTime'); b.textContent = '● Resume'; b.className = 'btn rec big';
  setMic('paused', 'Paused', 'Recording paused'); say('Paused. Press Resume when they’re ready to carry on.');
}
function resumeReading() {
  pausedTotal += performance.now() - pausedAt; pausedAt = null;
  if (rec && rec.state === 'paused') rec.resume();
  const b = $('#btnTime'); b.textContent = '❚❚ Pause'; b.className = 'btn big';
  if (rec) { setMic('rec', 'Recording', 'Mark as they read'); quietSince = performance.now(); } else setMic('off', 'Not recording', 'No microphone');
  clockTimer = setInterval(tick, 200); say('Carrying on.');
}
function finishReading() {
  if (pausedAt !== null) { pausedTotal += performance.now() - pausedAt; pausedAt = null; }
  tEnd = performance.now(); clearInterval(clockTimer); tick();
  $('#btnTime').hidden = true; $('#btnFinish').hidden = true;
  if (stream) setMic('ready', 'Mic ready', 'Listening, not recording');
  const done = () => {
    audioBlob = chunks.length ? new Blob(chunks, { type: rec ? rec.mimeType : 'audio/webm' }) : null;
    mp3Blob = null;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = audioBlob ? URL.createObjectURL(audioBlob) : null;
    if (audioUrl) $('#player').src = audioUrl;
    if (typeof showResultWave === 'function') showResultWave();      // waveform with trim handles (wave.js)
    $('#dlAudio').disabled = !audioBlob;
    res = { id: 'R' + Date.now().toString(36).toUpperCase(), student: $('#student').value, className: className(), schoolYear: (roster.find(x => x.name === $('#student').value) || {}).year || '', groups: ((roster.find(x => x.name === $('#student').value) || {}).groups || []).join('; '), passage: P, when: new Date(), term: $('#termSel').value, week: $('#weekSel').value };
    session.push(res); syncRes(); renderSession();
    $('#savedMsg').className = root ? 'saved' : 'saved err'; $('#savedMsg').textContent = root ? 'Saving…' : 'Not saved: no folder is connected. Use Listen and downloads below, or connect a folder at the top.';
    $('#student').disabled = $('#passageSel').disabled = $('#termSel').disabled = $('#weekSel').disabled = false;
    renderStudents(); renderData();
    if (endIdx === null) {      // the stopping point is needed before the result: save quietly now (keeps the audio safe), then ask
      res.awaitEnd = true; if (root) saveReading(res);
      $('#endPrompt').hidden = false; $('#endPrompt').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      say(`Finished. Now show where ${res.student.split(' ')[0]} stopped.`); updateStatus();
    } else {
      $('#btnShowRes').hidden = false; say('Finished.');
      askQuestions(() => { if (root) saveReading(res, { show: true }); openResult(); });
    }
  };
  if (rec && rec.state !== 'inactive') { rec.onstop = done; rec.stop(); } else done();
}
$('#btnTime').onclick = () => { if (t0 === null) startReading(); else if (tEnd === null) (pausedAt === null ? pauseReading() : resumeReading()); };
$('#btnFinish').onclick = () => { if (t0 !== null && tEnd === null) finishReading(); };
$('#btnAll').onclick = () => { snapshot(); endIdx = N - 1; $('#endPrompt').hidden = true; say('Counted the whole passage as read.'); render(); endResolved(); };

/* ---------- students and passages ---------- */
// students with a finished reading in this session (session lives in results.js, loaded later)
const doneNames = () => { try { return new Set(session.map(r => r.student)); } catch { return new Set(); } };
// when each student last read (from the folder's master), shown quietly after their name: "· 25 Nov"
let lastRead = {};
// "(never)", "(today)", "(25 Nov)": shown in light grey italics after the name (plain text where the browser can't style it)
function lastLabel(name, done) {
  const d = done ? new Date() : lastRead[name]; if (!d) return 'never';
  const now = new Date(), days = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : d.toLocaleDateString('en-AU', d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}
// green = today, orange = before today, red = never
const whenSpan = t => `<span class="when when-${t === 'today' ? 'today' : t === 'never' ? 'never' : 'past'}">(${esc(t)})</span>`;
// the student pickers use Chrome/Edge's customisable select, so the date can be styled apart from the name
const RICH_SELECT = '<button><selectedcontent></selectedcontent></button>';
let roster = CLASSES.flatMap(c => c.students.map(n => ({ name: n, cls: c.name }))), rosterSample = true;
function renderStudents() {
  const sel = $('#student'), keep = sel.value, by = {}, done = doneNames();
  for (const st of roster) (by[st.cls || 'No class'] = by[st.cls || 'No class'] || []).push(st);
  sel.innerHTML = roster.length
    ? RICH_SELECT + '<option value="">Choose a student…</option>' + Object.keys(by).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(c => `<optgroup label="${esc(c)}${rosterSample ? ' (sample)' : ''}">${by[c].map(st => `<option value="${esc(st.name)}" data-class="${esc(st.cls)}">${done.has(st.name) ? '✓ ' : ''}${esc(st.name)} ${whenSpan(lastLabel(st.name, done.has(st.name)))}</option>`).join('')}</optgroup>`).join('')
    : RICH_SELECT + '<option value="">No students yet: press ＋ Students</option>';
  sel.value = keep && roster.some(st => st.name === keep) ? keep : '';
  try { renderData(); } catch { }   // not ready yet on first load
  if (typeof setStartLabel === 'function' && t0 === null) setStartLabel();
}
renderStudents();
$('#passageSel').innerHTML = '<option value="">Choose a passage…</option>' + PASSAGES.map((p, k) => `<option value="${k}">${esc(p.title)} · ${esc(p.level)} · ${p.text.split(' ').length} words</option>`).join('');
function className() { if (res) return res.className; const o = $('#student').selectedOptions[0]; return o ? o.dataset.class : ''; }
const curStudent = () => res ? res.student : $('#student').value.trim();
// choosing another student or passage after Finish moves straight on (the finished reading is already saved)
$('#student').addEventListener('change', () => { if (tEnd !== null) goNext($('#student').value); else renderData(); });
$('#passageSel').addEventListener('change', () => { if (res && res.awaitEnd) { $('#passageSel').value = PASSAGES.indexOf(P); needEnd(); return; } if ($('#passageSel').value === '') { if (tEnd !== null) { leaveResult(); resetReading(); } else setStartLabel(); return; }
  if (tEnd !== null) leaveResult(); P = PASSAGES[+$('#passageSel').value]; resetReading(); });
function resetReading() {
  TEXT = P.text; WORDS = TEXT.split(' '); N = WORDS.length;
  anns = {}; ins = {}; inks = []; over = {}; endIdx = null; progress = []; undoStack = []; pending = null; selAnn = null; closeRing();
  t0 = null; tEnd = null; pausedAt = null; pausedTotal = 0; clearInterval(clockTimer); tick();
  if (rec && rec.state !== 'inactive') { rec.ondataavailable = null; rec.onstop = null; rec.stop(); }
  if (stream) setMic('ready', 'Mic ready', 'Listening, not recording');
  $('#btnFinish').hidden = true;
  rec = null; chunks = []; audioBlob = null; mp3Blob = null; res = null;
  if (audioUrl) { $('#player').removeAttribute('src'); audioUrl = null; }
  if ($('#resWave')._waveOff) $('#resWave')._waveOff(); $('#resWave').innerHTML = '';
  if ($('#result').open) $('#result').close();
  $('#endPrompt').hidden = true; $('#btnShowRes').hidden = true;
  rating = null; $('#note').value = ''; $('.rate').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', 'false'));
  const b = $('#btnTime'); b.hidden = false; b.disabled = false; b.textContent = '● Start'; b.className = 'btn rec big';
  setStartLabel();
  $('#student').disabled = $('#passageSel').disabled = $('#termSel').disabled = $('#weekSel').disabled = false;
  say(''); render();
}
