/* Reading check · wave.js — A waveform for a recording (8 Dec 2026): play/pause, a playhead, click or drag to move
   through it, and (in the result window) handles to trim silence or chatter off either end.
     waveFor(holder, audioEl, blob, { trim: true, onTrim(samples, rate) })
   The audio element does the playing; it can be hidden. Loaded after summary.js; uses decodeToMono (mp3.js). */
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function waveFor(holder, audio, blob, opts = {}) {
  if (!holder) return;
  if (holder._waveOff) holder._waveOff();      // a new recording in the same place: drop the old one's listeners
  const st = { samples: null, rate: 44100, dur: 0, a: 0, b: 1, drag: null, raf: 0 };
  holder.innerHTML = `<div class="wave${opts.trim ? ' trim' : ''}">
    <button type="button" class="btn wplay" aria-label="Play">▶</button>
    <div class="wbox"><canvas aria-hidden="true"></canvas><div class="wsh l"></div><div class="wsh r"></div><div class="wph"></div>
      ${opts.trim ? '<div class="wh l" role="slider" tabindex="0" aria-label="Trim start"></div><div class="wh r" role="slider" tabindex="0" aria-label="Trim end"></div>' : ''}
      <div class="wscrub" role="slider" tabindex="0" aria-label="Position in the recording" aria-valuemin="0" aria-valuemax="100"></div></div>
    <span class="wtime">Loading…</span>
    ${opts.trim ? '<div class="wtrim"><span class="note">Drag the grey handles to cut silence or chatter off the start and end.</span><button type="button" class="btn sm" data-w="trim" disabled>✂ Trim</button><button type="button" class="btn sm" data-w="reset" hidden>Reset</button></div>' : ''}
  </div>`;
  const q = c => holder.querySelector(c), cv = q('canvas'), box = q('.wbox'), ph = q('.wph'), playB = q('.wplay'), time = q('.wtime');
  const fr = () => st.dur ? Math.min(1, (audio.currentTime || 0) / st.dur) : 0;
  function draw() {
    if (!st.samples) return;
    const w = box.clientWidth, h = box.clientHeight, d = devicePixelRatio || 1;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    const n = st.samples.length, per = Math.max(1, Math.floor(n / w)), col = getComputedStyle(holder).getPropertyValue('--wcol').trim() || '#5b6b8c';
    let peak = 0.0001; const bars = [];
    for (let x = 0; x < w; x++) { let m = 0; const i0 = Math.floor(x * n / w); for (let i = i0; i < Math.min(n, i0 + per); i += 4) { const v = Math.abs(st.samples[i]); if (v > m) m = v; } bars.push(m); if (m > peak) peak = m; }
    c.fillStyle = col;
    bars.forEach((m, x) => { const bh = Math.max(1, (m / peak) * (h - 6)); c.fillRect(x, (h - bh) / 2, 1, bh); });
    place();
  }
  function place() {
    const f = fr(); ph.style.left = (f * 100) + '%';
    q('.wsh.l').style.width = (st.a * 100) + '%'; q('.wsh.r').style.width = ((1 - st.b) * 100) + '%';
    if (opts.trim) { q('.wh.l').style.left = (st.a * 100) + '%'; q('.wh.r').style.left = (st.b * 100) + '%';
      const cut = st.a > 0.001 || st.b < 0.999; q('[data-w="trim"]').disabled = !cut;
      q('[data-w="trim"]').textContent = cut ? `✂ Trim to ${fmtT((st.b - st.a) * st.dur)}` : '✂ Trim'; }
    time.textContent = st.dur ? `${fmtT(f * st.dur)} / ${fmtT(st.dur)}` : time.textContent;
    q('.wscrub').setAttribute('aria-valuenow', Math.round(f * 100)); q('.wscrub').setAttribute('aria-valuetext', time.textContent);
    playB.textContent = audio.paused ? '▶' : '❚❚'; playB.setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
  }
  const loop = () => { place(); if (!audio.paused) st.raf = requestAnimationFrame(loop); };
  const onPlay = () => { cancelAnimationFrame(st.raf); loop(); }, onTime = () => {
    if (opts.trim && !audio.paused && st.dur && audio.currentTime >= st.b * st.dur) audio.pause();      // preview stops at the end handle
    place(); };
  audio.addEventListener('play', onPlay); audio.addEventListener('pause', place); audio.addEventListener('timeupdate', onTime); audio.addEventListener('seeked', place);
  const ro = new ResizeObserver(() => draw());
  holder._waveOff = () => { cancelAnimationFrame(st.raf); ro.disconnect(); audio.removeEventListener('play', onPlay); audio.removeEventListener('pause', place); audio.removeEventListener('timeupdate', onTime); audio.removeEventListener('seeked', place); holder._waveOff = null; };
  playB.onclick = () => {
    if (audio.paused) { if (opts.trim && st.dur && (audio.currentTime < st.a * st.dur || audio.currentTime >= st.b * st.dur - 0.05)) audio.currentTime = st.a * st.dur; audio.play().catch(() => { }); }
    else audio.pause();
  };
  const fx = e => { const r = box.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  const seek = f => { if (st.dur) { audio.currentTime = f * st.dur; place(); } };
  box.addEventListener('pointerdown', e => {
    e.preventDefault(); box.setPointerCapture(e.pointerId);
    // a press on or near a trim handle (within 20 px) grabs it; anywhere else moves the playhead
    const h = e.target.closest('.wh'), px = box.getBoundingClientRect().width, f0 = fx(e);
    const near = opts.trim && !h ? (Math.abs(f0 - st.b) * px < 20 ? 'b' : Math.abs(f0 - st.a) * px < 20 ? 'a' : null) : null;
    st.drag = h ? (h.classList.contains('l') ? 'a' : 'b') : near || 'seek';
    if (st.drag === 'seek') seek(fx(e));
  });
  box.addEventListener('pointermove', e => {
    if (!st.drag) return; const f = fx(e);
    if (st.drag === 'seek') seek(f);
    else if (st.drag === 'a') { st.a = Math.min(f, st.b - 0.02); seek(st.a); }
    else { st.b = Math.max(f, st.a + 0.02); seek(st.b); }
  });
  const end = () => { st.drag = null; }; box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  holder.addEventListener('keydown', e => {
    const k = { ArrowLeft: -0.02, ArrowRight: 0.02 }[e.key]; if (k == null) return; e.preventDefault();
    if (e.target.matches('.wh.l')) { st.a = Math.max(0, Math.min(st.b - 0.02, st.a + k)); seek(st.a); }
    else if (e.target.matches('.wh.r')) { st.b = Math.min(1, Math.max(st.a + 0.02, st.b + k)); seek(st.b); }
    else if (e.target.matches('.wscrub')) seek(Math.min(1, Math.max(0, fr() + k)));
  });
  if (opts.trim) {
    q('[data-w="trim"]').onclick = async () => {
      const i0 = Math.floor(st.a * st.samples.length), i1 = Math.ceil(st.b * st.samples.length);
      audio.pause(); q('[data-w="trim"]').disabled = true; time.textContent = 'Trimming…';
      await opts.onTrim(st.samples.slice(i0, i1), st.rate, st.a * st.dur, (1 - st.b) * st.dur);      // + seconds cut off each end
    };
  }
  ro.observe(box);
  decodeToMono(blob).then(({ samples, rate }) => { st.samples = samples; st.rate = rate; st.dur = samples.length / rate; draw(); })
    .catch(() => { time.textContent = 'Can’t show this recording’s shape'; });
  return st;
}
// mono samples → a WAV file (16-bit), so a trimmed recording keeps full quality until it's saved as MP3
function wavBlob(samples, rate) {
  const n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, samples[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Blob([buf], { type: 'audio/wav' });
}
// the result window: show the recording, and trimming saves the shorter version over the saved MP3
function showResultWave() {
  if (!audioBlob) { $('#resWave').innerHTML = ''; return; }
  waveFor($('#resWave'), $('#player'), audioBlob, { trim: true, onTrim: async (samples, rate, cutA, cutB) => {
    const r = res; if (!r) return;
    trimTime(cutA, cutB);      // the reading time (and WCPM) shrink by what was cut; marks' times shift with the start
    audioBlob = wavBlob(samples, rate); r.audio = audioBlob; r.mp3 = null; mp3Blob = null; r.audioRev = (r.audioRev || 1) + 1;
    if (audioUrl) URL.revokeObjectURL(audioUrl); audioUrl = URL.createObjectURL(audioBlob); $('#player').src = audioUrl;
    showResultWave();
    openResult();      // new reading time and WCPM
    say(`Trimmed: the recording is now ${fmtT(samples.length / rate)}, and the reading time ${summary().seconds} s.${root ? ' Saving…' : ''}`);
    if (root) { syncRes(); clearTimeout(saveTimer); saveReading(r); }
  } });
}
// cutting the ends off the recording takes the same time off the reading: the timer started and stopped with it
function trimTime(cutA, cutB) {
  if (t0 === null || tEnd === null) return;
  const keep = Math.max(0.5, (tEnd - t0 - pausedTotal) / 1000 - cutA - cutB);
  t0 += cutA * 1000; tEnd = t0 + pausedTotal + keep * 1000;
  const shift = x => { if (x && typeof x.t === 'number') x.t = Math.max(0, Math.round((x.t - cutA) * 10) / 10); };
  for (const l of Object.values(anns)) l.forEach(shift);
  for (const l of Object.values(ins)) l.forEach(shift);
  progress.forEach(shift);
  tick(); renderData();
}
