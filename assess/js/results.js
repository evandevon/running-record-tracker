/* Reading check · results.js — Result panel: rating, note, downloads, marked sheet (print), session list.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- results, downloads and the marked sheet ---------- */
const session = [];
let rating = null;
$('.rate').addEventListener('click', e => {
  const b = e.target.closest('button[data-r]'); if (!b) return;
  rating = rating === +b.dataset.r ? null : +b.dataset.r;
  $('.rate').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', +x.dataset.r === rating));
  syncRes(); renderSession(); saveSoon(200);
});
$('#note').addEventListener('change', () => { syncRes(); saveSoon(200); });
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// e.g. "Ava Thompson - 2026-12-02 (T4 W08) - The lost hat": the year-first date keeps a student's files in order
const stemName = r => safeName(`${r.student} - ${ymd(r.when)} (T${r.term || '?'} W${String(r.week || '?').padStart(2, '0')}) - ${r.passage.title}`);
const baseName = r => r.base || stemName(r);
const csvCell = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const csv = rows => rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
// copy the current sheet, data and audio into the session record
function syncRes() {
  if (!res) return;
  res.columns = sheetColumns(); res.words = wordTable(); res.summary = summary();
  res.audio = audioBlob; res.sheet = sheetHtml(); res.mp3 = res.mp3 || mp3Blob; res.sheetW = stage.getBoundingClientRect().width;
}
function sheetHtml() {
  const s = summary(), sr = stage.getBoundingClientRect();
  const pas = passage.cloneNode(true); pas.removeAttribute('id'); pas.querySelectorAll('.wmenu').forEach(e => e.remove());
  const labs = [...stage.querySelectorAll('.endbar-lab')].map(e => e.outerHTML).join('');
  const marks = rows().map(x => `<tr><td>${esc(x.word)}</td><td>${esc(x.type)}</td><td>${esc(x.ref.said || '')}</td><td>${x.ref.t == null ? '' : x.ref.t + ' s'}</td></tr>`).join('');
  const when = res ? res.when : new Date();
  return `<div class="sheet" data-w="${Math.round(sr.width)}">
    <h1>Reading record</h1>
    <div class="hd"><span>Student: <b>${esc(curStudent())}</b></span><span>Class: <b>${esc(className())}</b></span><span>Date: <b>${when.toLocaleDateString('en-AU')} · Term ${esc(termOf())} Week ${esc(weekOf())}</b></span><span>Time: <b>${when.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' })}</b></span>
      <span>Passage: <b>${esc(P.title)}</b></span><span>Book level: <b>${esc(P.level)}</b></span><span>Words: <b>${N}</b></span><span>Reading time: <b>${s.seconds == null ? '–' : s.seconds + ' s'}</b></span></div>
    <div class="sc"><div>Words read<b>${s.wordsRead}/${N}${s.endAssumed ? '' : ''}</b></div><div>Errors<b>${s.errors}</b></div><div>Self-corrections<b>${s.selfCorrections}</b></div><div>Accuracy<b>${s.accuracy}% · ${band(s.accuracy)}</b></div><div>SC rate<b>${s.scRate}</b></div><div>WCPM<b>${s.wcpm ?? '–'}</b></div></div>
    <div class="stage sheet-stage" style="width:${Math.round(sr.width)}px;min-height:${Math.round(sr.height)}px">${pas.outerHTML}<img alt="" src="${cv.toDataURL('image/png')}" style="width:${Math.round(sr.width)}px;height:${Math.round(sr.height)}px">${labs}</div>
    <p>Expression and phrasing: <b>${rating ? rating + ' / 4' : 'not rated'}</b>${$('#note').value.trim() ? ` · Note: ${esc($('#note').value.trim())}` : ''}</p>
    ${marks ? `<table><thead><tr><th>Word</th><th>Mark</th><th>Said</th><th>Time</th></tr></thead><tbody>${marks}</tbody></table>` : '<p>No marks: every word read correctly.</p>'}
    <div class="foot">Running Record Tracker trial · ${s.endAssumed ? 'whole passage counted as read' : 'stopped after word ' + (endIdx + 1)} · ${audioBlob ? 'audio recorded' : 'no audio'}</div></div>`;
}
function printSheet(r) {
  const box = $('#sheetPrint'); box.innerHTML = r.sheet;
  const w = +box.firstElementChild.dataset.w || 800; box.style.zoom = Math.min(1, 700 / w);
  const old = document.title; document.title = baseName(r);
  addEventListener('afterprint', () => { document.title = old; }, { once: true });
  print();
}
async function audioFile(r, btn) {
  if (!r.audio) return;
  if (!r.mp3 && typeof lamejs !== 'undefined') {
    const was = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = 'Converting to MP3…'; }
    try {
      await ensureMp3(r);
    } catch (e) { $('#resMsg').textContent = 'Couldn’t make an MP3 (' + e.message + '), so here is the original recording.'; }
    if (btn) { btn.disabled = false; btn.textContent = was; }
  }
  if (r.mp3) download(r.mp3, baseName(r) + '.mp3');
  else download(r.audio, baseName(r) + (r.audio.type.includes('mp4') ? '.m4a' : '.webm'));
}
const dataCsv = list => csv([list[0].columns.map(c => c[0]), ...list.map(r => r.columns.map(c => c[1]))]);
const wordsCsv = r => csv([r.words.head, ...r.words.rows]);
$('#dlAudio').onclick = e => { syncRes(); audioFile(res, e.currentTarget); };
$('#dlSheet').onclick = e => { syncRes(); downloadSheet(res, e.currentTarget); };
$('#dlData').onclick = () => { syncRes(); download(new Blob([dataCsv([res])], { type: 'text/csv' }), baseName(res) + ' - data.csv'); };
$('#dlWords').onclick = () => { syncRes(); download(new Blob([wordsCsv(res)], { type: 'text/csv' }), baseName(res) + ' - words.csv'); };
// save the finished reading straight away (it is also saved as you go) before moving on
function leaveResult() { if (!res) return; syncRes(); renderSession(); if (root) { clearTimeout(saveTimer); saveReading(res); } }
function goNext(name) {
  if (res && res.awaitEnd) { $('#student').value = res.student; needEnd(); return; }
  leaveResult();
  if (name) { $('#student').value = name; passAuto = passManualFor !== ''; passManualFor = null; }
  resetReading();
  if (typeof showSuggestion === 'function') setTimeout(() => showSuggestion(!!name), 60);      // the next child's suggested passage
  if (name && root) loadStuLists(name).then(applyLists); else applyLists(); $('#stage').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
// the line above the passage: who is reading, and what
function updateRecHead() {
  const n = res ? res.student : $('#student').value, pOk = res || $('#passageSel').value !== '';
  $('#recName').textContent = n || 'Choose a student';
  const t = $('#termSel').value, w = $('#weekSel').value;
  $('#recMeta').textContent = pOk ? [P.title, P.label || '', P.num ? 'difficulty ' + P.num : '', P.graphemes ? 'sounds: ' + P.graphemes : '', t && w ? `Term ${t} Week ${w}` : ''].filter(Boolean).join(' · ') : n ? 'Now choose the passage, then press Start.' : 'Then choose the passage, then press Start.';
}
for (const id of ['#termSel', '#weekSel']) $(id).addEventListener('change', updateRecHead);
function setStartLabel() {
  const b = $('#btnTime'), n = $('#student').value, pOk = $('#passageSel').value !== '', ready = !!n && pOk;
  updateRecHead();
  b.textContent = ready ? '● Start: ' + n.split(' ')[0] : '● Start'; b.title = ready ? `Start recording ${n} reading ${P.title}` : 'Choose a student and a passage first';
  b.classList.toggle('notready', !ready);
  const cp = $('#choosePrompt');
  cp.hidden = true;      // 11 Dec 2026: the line above the passage and the red ring around the next control say the same, in less space
  // a red box around the one control that needs doing next
  $('#student').closest('label').classList.toggle('need', !n && t0 === null && roster.length > 0);
  $('#passageSel').closest('label').classList.toggle('need', !!n && !pOk && t0 === null);
  cp.innerHTML = !n ? '<strong>1. Choose the student</strong> who is reading, <span class="dim">then 2. the passage, then 3. press Start.</span>'
    : '<span class="dim">1. ' + esc(n) + ' ✓</span> <strong>2. Now choose the passage</strong> <span class="dim">then 3. press Start.</span>';
  stage.classList.toggle('unchosen', !pOk && t0 === null);
}
$('#student').addEventListener('change', () => { if (t0 === null) setStartLabel(); });
$('#passageSel').addEventListener('change', () => { if (t0 === null) setStartLabel(); });
setStartLabel();
function openResult() {
  if (!res) return;
  renderResultQs();
  $('#btnResSum').textContent = `Go to ${res.student.split(' ')[0]}’s summary`;
  const s = summary();
  $('#resTitle').textContent = `${res.student} · ${P.title}`;
  const tile = (k, v, sub = '') => `<div class="tile"><span>${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  // every number with something to compare it to (9 Dec 2026): book fit beside accuracy, the typical WCPM for their year and term
  const st = roster.find(x => x.name === res.student), yr = st ? st.year : '', tm = +$('#termSel').value || curTerm(), g = wcpmGuide(yr, tm), fit = fitOf(s.accuracy);
  $('#resTiles').innerHTML = tile('Accuracy', `${s.accuracy}%`, fit ? `${fit.i} ${fit.t}` : '') + tile('WCPM', s.wcpm ?? '–', g != null ? `typical ${g} for ${yr === 'K' ? 'Kindergarten' : 'Year ' + yr}, Term ${tm}` : '')
    + tile('Errors', s.errors) + tile('Self-corrected', s.selfCorrections, s.errors ? `of ${s.errors + s.selfCorrections} slips` : '');
  const past = typeof allData === 'object' && allData && allData[res.student] ? allData[res.student].reads.map(x => x.passage) : [];
  $('#resNext').innerHTML = typeof nextStepHtml === 'function' ? nextStepHtml([...past, P.title], P.num, s.accuracy) : '';
  // what they've read before comes from their readings file (the summaries may not be loaded on Record)
  if (root && typeof readStudent === 'function') { const who = res.student, pt = P.title, pn = P.num, acc = s.accuracy;
    readStudent(who).then(d => { if (res && res.student === who && $('#result').open) $('#resNext').innerHTML = nextStepHtml([...d.reads.map(x => x.passage), pt], pn, acc); }).catch(() => {}); }
  $('#resEnd').innerHTML = endIdx === null
    ? `Counted as reading all ${N} words${s.seconds != null ? ` in ${s.seconds} s` : ''}. Stopped early? <button class="linkbtn" id="btnMarkStop">Mark where they stopped</button>`
    : `Read ${s.wordsRead} of ${N} words${s.seconds != null ? ` in ${s.seconds} s` : ''}.`;
  const mk = $('#btnMarkStop'); if (mk) mk.onclick = () => { $('#result').close(); $('#endPrompt').hidden = false; say('Draw a tall line after the last word they read, then press Result.'); };
  // the teacher picks who's next; the list is the same as the picker at the top (✓ = done this session)
  $('#nextSel').innerHTML = RICH_SELECT + '<option value="">Choose…</option>' + $('#student').innerHTML.replace(RICH_SELECT, '').replace(/<option value="">[^<]*<\/option>/, ''); $('#nextSel').value = '';
  $('#resMsg').textContent = '';
  if (!$('#result').open) $('#result').showModal();
  $('#resUpNext').innerHTML = typeof upNextHtml === 'function' ? upNextHtml() : '';
  $('#nextSel').focus();
}
$('#nextSel').addEventListener('change', () => { if ($('#nextSel').value) goNext($('#nextSel').value); });
$('#btnShowRes').onclick = openResult;
// straight to this student's summary, with this reading saved first so it's included
$('#btnResSum').onclick = async () => {
  if (!res) return; const name = res.student; $('#result').close();
  syncRes(); renderSession(); if (root) { clearTimeout(saveTimer); await saveReading(res); }
  allData = null; openStudentSummary(name);
};
$('#btnFix').onclick = () => { $('#result').close(); say('Change any annotations on the passage (they save as you go), then choose the next student at the top.'); };
function summaryText() {
  const s = summary(), r = res;
  return [`${r.student}${r.className ? ` (${r.className})` : ''}: ${P.title}${P.level ? ` (${P.level})` : ''}, ${r.when.toLocaleDateString('en-AU')}, Term ${r.term} Week ${r.week}`,
    `Accuracy ${s.accuracy}% (${band(s.accuracy)}) · WCPM ${s.wcpm ?? '–'} · Errors ${s.errors} · Self-corrections ${s.selfCorrections}${s.selfCorrections ? ` (${s.scRate})` : ''} · Words read ${s.wordsRead}/${N}${s.seconds != null ? ` · ${s.seconds} s` : ''}`,
    `Expression ${rating ? rating + '/4' : 'not rated'}${$('#note').value.trim() ? ` · Note: ${$('#note').value.trim()}` : ''}`].join('\n');
}
$('#btnCopySum').onclick = () => copy(summaryText(), 'Summary', '#resMsg');
$('#btnCopyRow2').onclick = () => copy(sheetColumns().map(c => String(c[1]).replace(/[\t\n]/g, ' ')).join('\t'), 'Spreadsheet row (paste under the column headers)', '#resMsg');
$('#btnRedo').onclick = async () => {
  const r = res, k = session.indexOf(r); if (k >= 0) session.splice(k, 1);
  clearTimeout(saveTimer); if (r && r.id) deletedReadings.add(r.id);      // a save still waiting must not write the attempt back
  if (root && r && r.base) {     // take the abandoned attempt back out of the folder
    try {
      const sDir = await (await root.getDirectoryHandle(STUDENTS)).getDirectoryHandle(safeName(r.student));
      if (r.dir) { try { await sDir.removeEntry(r.dir, { recursive: true }); } catch { } }
      else for (const ext of ['.mp3', '.webm', '.m4a', '.wav', ' - sheet.html', ' - sheet.pdf', ' - words.csv', ' - questions.csv']) { try { await sDir.removeEntry(r.base + ext); } catch { } }
      const fname = `${safeName(r.student)} - readings.csv`;
      await oneAtATime('readings:' + safeName(r.student).toLowerCase(), async () => { const rows = parseCsv(await readText(sDir, fname) || '');
        if (rows.length) { const keep = [rows[0], ...rows.slice(1).filter(x => x[0] !== r.id)]; if (keep.length > 1) await writeFile(sDir, fname, csvFile(keep)); else await sDir.removeEntry(fname); } });
      await rebuildMasters();
      if (typeof refreshWordFile === 'function') await refreshWordFile(r.student);      // known words came partly from this attempt
      folderMsg('Removed that attempt from the folder.'); setTimeout(() => folderMsg(''), 4000);
    } catch (e) { folderMsg('Couldn’t remove the earlier attempt’s files (is the readings file open in Excel?). You can delete them by hand.'); }
  }
  renderSession(); renderStudents(); resetReading();
};
$('#tableWrap').addEventListener('click', e => {
  const td = e.target.closest('td.tm'); if (!td || !audioUrl) return;
  const p = $('#player'); p.currentTime = Math.max(0, +td.dataset.t - 1.5); p.play();
});
function renderSession() {
  $('#dlClass').disabled = !session.length;
  if (res) $('#btnShowRes').textContent = res.savedOk ? 'Result ✓ saved' : 'Result';
  $('#sessWrap').innerHTML = session.length ? `<table><thead><tr><th>Student</th><th>Passage</th><th>Acc.</th><th>WCPM</th><th></th></tr></thead><tbody>${session.map((r, k) => `<tr>
    <td>${esc(r.student)}${r.savedOk ? ' <span title="Saved to the folder" style="color:#1a7f37">✓</span>' : ''}</td><td class="note">${esc(r.passage.title)}</td><td>${r.summary ? r.summary.accuracy + '%' : ''}</td><td>${r.summary ? r.summary.wcpm ?? '–' : ''}</td>
    <td><button class="btn" data-k="${k}" data-a="audio"${r.audio ? '' : ' disabled'}>Audio</button> <button class="btn" data-k="${k}" data-a="sheet">Sheet</button> <button class="btn" data-k="${k}" data-a="data">Data</button></td></tr>`).join('')}</tbody></table>`
    : '<div class="empty">Finished readings appear here, so you can download them again later in this session.</div>';
}
$('#sessWrap').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const r = session[+b.dataset.k]; if (r === res) syncRes();
  if (b.dataset.a === 'audio') audioFile(r, b);
  if (b.dataset.a === 'sheet') printSheet(r);
  if (b.dataset.a === 'data') download(new Blob([dataCsv([r]), '\r\n', wordsCsv(r)], { type: 'text/csv' }), baseName(r) + ' - data.csv');
});
document.addEventListener('click', async e => { if (e.target.id !== 'btnRebuild') return; if (!root) { folderMsg('Connect a folder first.'); return; } try { await rebuildMasters(); folderMsg('✓ Master spreadsheets rebuilt.'); setTimeout(() => folderMsg(''), 4000); } catch (err) { folderMsg('Couldn’t rebuild the masters. Is one open in Excel? Close it and try again.'); } });      // the button is on Admin (25 Dec 2026)
$('#dlClass').onclick = () => { if (res) syncRes(); download(new Blob([dataCsv(session)], { type: 'text/csv' }), `Reading checks - ${ymd(new Date())}.csv`); };
