/* Reading check · data.js — Scores (summary), word table, spreadsheet columns, the data panel, Undo/Clear.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- collected data ---------- */
function rows() {
  const out = [];
  for (const [g, l] of Object.entries(ins)) l.forEach((x, k) => out.push({ order: +g - 0.5 + k * 0.01, word: +g < N ? '(before) ' + clean(WORDS[g]) : '(at end)', idx: +g, type: 'Inserted', ref: x }));
  for (const [i, l] of Object.entries(anns)) l.forEach((x, k) => out.push({ order: +i + k * 0.01, word: clean(WORDS[i]), idx: +i, type: x.type, ref: x }));
  return out.sort((a, b) => a.order - b.order);
}
function summary() {
  const last = endIdx === null ? N - 1 : endIdx;
  const inRange = i => i <= last && over[i] !== 'nr';
  const r = rows().filter(x => x.type === 'Inserted' ? x.idx <= last + 1 : inRange(x.idx));
  const read = [...Array(last + 1).keys()].filter(inRange).length;
  const errWords = new Set(r.filter(x => ERRORS.has(x.type)).map(x => x.idx)).size;
  const insCount = r.filter(x => x.type === 'Inserted').length;
  const errors = errWords + insCount, sc = r.filter(x => x.type === 'Self-corrected').length;
  const acc = read ? Math.max(0, (read - errors) / read) : 0, secs = elapsed();
  const wcpm = (tEnd !== null && secs > 0) ? Math.round(Math.max(0, read - errors) / (secs / 60)) : null;
  return { passageWords: N, wordsRead: read, endAssumed: endIdx === null, errors, selfCorrections: sc, accuracy: Math.round(acc * 1000) / 10, scRate: sc ? '1:' + Math.round((errors + sc) / sc) : '–', seconds: secs === null ? null : Math.round(secs * 10) / 10, wcpm };
}
const band = a => a >= 95 ? 'Easy' : a >= 90 ? 'Instructional' : 'Hard';
// Every word in the passage, in order, with its result. Inserted words get their own rows.
function wordTable() {
  const last = endIdx === null ? N - 1 : endIdx, d = res ? res.when : new Date();
  const base = [d.toLocaleDateString('en-AU'), curStudent(), P.title];
  const head = ['Date', 'Student', 'Passage', 'Position', 'Word', 'List', 'Result', 'Marks', 'Said'];
  const out = [];
  const insRows = g => (ins[g] || []).forEach(x => out.push([...base, 'before ' + (g + 1), '', '', 'Inserted', 'Inserted', x.said || '']));
  for (let i = 0; i < N; i++) {
    insRows(i);
    const l = anns[i] || [], read = i <= last && over[i] !== 'nr', err = l.some(x => ERRORS.has(x.type));
    const li = listOf(i);
    out.push([...base, i + 1, clean(WORDS[i]), li >= 0 ? lists[li].name : '', !read ? 'Not read' : err ? 'Error' : 'Correct',
      [...new Set(l.map(x => x.type))].join('; '), l.map(x => x.said).filter(Boolean).join(' / ')]);
  }
  insRows(N);
  return { head, rows: out };
}
// One spreadsheet row per reading: the numbers teachers normally record.
// Stopping point = the number of the last word read (blank if not marked), beside the passage's total words.
function sheetColumns() {
  const s = summary(), d = res ? res.when : new Date();
  return [
    ['Date', d.toLocaleDateString('en-AU')], ['Year', d.getFullYear()], ['Term', termOf()], ['Week', weekOf()],
    ['Student', curStudent()], ['Class', className()],
    ['School year', res ? res.schoolYear || '' : (roster.find(x => x.name === curStudent()) || {}).year || ''],
    ['Groups', res && res.groups != null ? res.groups : ((roster.find(x => x.name === curStudent()) || {}).groups || []).join('; ')], ['Passage', P.title], ['Level', P.label != null ? P.label : P.level || ''], ['Difficulty (1-100)', P.num ?? ''],
    ['Words read', s.wordsRead + (s.endAssumed ? ' (assumed all)' : '')], ['Stopping point', endIdx === null ? '' : endIdx + 1], ['Total words in passage', s.passageWords], ['Errors', s.errors], ['Self-corrections', s.selfCorrections],
    ['Accuracy %', s.accuracy], ['Band', band(s.accuracy)], ['SC rate', s.scRate], ['Seconds', s.seconds ?? ''], ['WCPM', s.wcpm ?? ''],
    ['Expression (1-4)', rating ?? ''], ['Note', $('#note').value.trim()],
    ...qColumns(res && res.q, !!(P.questions && P.questions.length))
  ];
}
function renderData() {
  const r = rows(), s = summary();
  $('#tErr').textContent = s.errors; $('#tSC').textContent = s.selfCorrections;
  $('#tRead').textContent = s.wordsRead + '/' + N + (s.endAssumed ? '' : ' ✓');
  $('#tAcc').textContent = s.accuracy + '%'; $('#tWcpm').textContent = s.wcpm ?? '–';
  const wrap = $('#tableWrap');
  if (!wrap.contains(document.activeElement)) {
    wrap.innerHTML = r.length ? `<table><thead><tr><th>Word</th><th>Mark</th><th>Said</th><th>Time</th></tr></thead><tbody>${r.map((x, k) => `<tr>
      <td>${esc(x.word)}</td><td><span class="pill" style="--c:var(${VAR[x.type]})">${esc(x.type)}</span></td>
      <td>${['Substituted', 'Inserted', 'Mispronounced'].includes(x.type) || x.ref.said ? `<input data-k="${k}" value="${esc(x.ref.said || '')}" placeholder="${x.ref.inkId ? 'ink kept; type if wanted' : 'optional'}" aria-label="What was said for ${esc(x.word)}">` : ''}</td>
      <td class="note${x.ref.t == null ? '' : ' tm'}" data-t="${x.ref.t ?? ''}">${x.ref.t == null ? '' : x.ref.t + ' s'}</td></tr>`).join('')}</tbody></table>`
      : '<div class="empty">Nothing marked yet. Try writing above a word, stroking through one, tapping one, or long-pressing a gap.</div>';
  }

}
$('#tableWrap').addEventListener('change', e => {
  const inp = e.target.closest('input[data-k]'); if (!inp) return;
  const x = rows()[+inp.dataset.k]; if (!x) return;
  snapshot(); x.ref.said = inp.value.trim() || null; inp.blur(); render();
});

/* ---------- buttons ---------- */
$('#btnUndo').onclick = () => {
  if (pending) { pending = null; clearTimeout(inkTimer); draw(); return; }
  const s = undoStack.pop(); if (!s) return;
  ({ anns, ins, inks, over, endIdx, progress } = JSON.parse(s)); selAnn = null; closeRing(); say('Undone.'); render();
};
$('#btnClear').onclick = () => { snapshot(); anns = {}; ins = {}; inks = []; over = {}; endIdx = null; progress = []; pending = null; selAnn = null; closeRing(); say('Cleared.'); render(); };
