/* Reading check · firstrun.js — First-run steps (8 Dec 2026): from nothing to the first reading, on the Home page.
     1 Where to save   choose a folder (a new one starts with the 12 free passages and expected levels), or the demo
     2 Your class      paste names, class and school year (or import a CSV)
     3 First reader    practise the marks, or choose a child (their class becomes Today's list), term, week and the
                       suggested passage for their year, then go to Record
     ✓ Done            after the first reading: next reader, their summary, where the extra tools are
   Each step shows only until it's done, so a teacher can stop and come back. "Skip set-up" shows the full Home page.
   Replaces the old "Getting set up" checklist. Remembered in this browser only (localStorage rrt-fr-*).
   Loaded by index.html after home.js (renderHome asks frStep first). */
const frGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const frSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } };
const frReadCount = () => Object.values(allData || {}).reduce((n, x) => n + (x.reads || []).length, 0);
// which step to show: 1–3, 'done' (the card after the first reading), or 0 (the normal Home page)
function frStep() {
  if ((typeof demoMode !== 'undefined' && demoMode) || pendingRoot || frGet('rrt-fr-skip')) return 0;
  if (!root) return 1;
  if (rosterSample || !roster.length) return 2;
  const n = frReadCount();
  if (!n) return 3;
  return frGet('rrt-fr-s3') && !frGet('rrt-fr-done') && n < 10 ? 'done' : 0;
}
const FR_STEPS = ['Where to save', 'Your class', 'First reader'];
const frStepper = s => `<ol class="frSteps" aria-label="Set-up steps">${FR_STEPS.map((t, i) => `<li class="${i + 1 < s ? 'done' : i + 1 === s ? 'now' : ''}"${i + 1 === s ? ' aria-current="step"' : ''}><span>${i + 1 < s ? '✓' : i + 1}</span>${t}</li>`).join('')}</ol>`;
const yearName = y => y === 'K' ? 'Kindergarten' : 'Year ' + y;

// the passage that suits a child's school year this term: closest difficulty to expected, the easier one on a tie
function suggestPassage(year, term) {
  const e = expected(year, term), P = PASSAGES.map((p, i) => ({ p, i })).filter(x => x.p.num);
  if (e == null || !P.length) return { i: 0, e };
  return { ...P.reduce((a, b) => Math.abs(b.p.num - e) < Math.abs(a.p.num - e) || (Math.abs(b.p.num - e) === Math.abs(a.p.num - e) && b.p.num < a.p.num) ? b : a), e };
}

function renderFirstRun(s) {
  const skip = `<p class="frSkip"><button class="linkbtn" data-fr="skip">Skip set-up and show the full Home page</button></p>`;
  let body = '';
  if (s === 1) body = `<h1>Where should readings be saved?</h1>
    <p>Pick or make a folder called <b>Reading checks</b>. Inside OneDrive is best: it’s backed up and you can open it from other computers.
      Every reading saves there by itself: the recording, the marked sheet and the results.</p>
    <div class="bar"><button class="btn pri big" data-fr="folder">📁 Choose a folder</button><button class="btn" data-fr="try">Just look around first (demo)</button></div>
    <p class="frFree"><b>Ready to read straight away:</b> a new folder starts with the 12 free passages (Kindergarten to Year 2), with their difficulty, expected levels and questions set. Add your own or remove them any time in Passages.</p>
    <p class="note">Already have a Reading checks folder? Choose it: everything in it is picked up and this set-up is skipped.</p>`;
  if (s === 2) body = `<h1>Who’s in your class?</h1>
    <p>Paste names from a spreadsheet or your roll, one per line. Class and school year are used for the expected levels; groups can wait.</p>
    <div class="frClass"><label class="frNames">Names<textarea id="frNames" rows="9" placeholder="Amelia Chen&#10;Archie Fox&#10;Daniel Okafor&#10;…"></textarea></label>
      <div class="frSide"><label>Class<input id="frClass" placeholder="e.g. 1R" autocomplete="off"></label>
        <label>School year<select id="frYear">${YEAR_OPTS.map(y => `<option value="${y}">${y ? yearName(y) : 'Choose…'}</option>`).join('')}</select></label>
        <p class="note" id="frCount" role="status"></p></div></div>
    <div class="bar"><button class="btn pri big" data-fr="add" id="frAdd" disabled>Add students</button><button class="btn" data-fr="import">Or import a CSV file instead</button></div>
    <p class="note">You can add more classes, school years and groups any time on the Students page.</p>`;
  if (s === 3) {
    frSet('rrt-fr-s3', '1');
    const by = {}; for (const st of roster) (by[st.cls || 'No class'] = by[st.cls || 'No class'] || []).push(st);
    const tOpts = sel => [...$(sel).options].map(o => `<option value="${esc(o.value)}"${o.value === $(sel).value ? ' selected' : ''}>${esc(o.textContent)}</option>`).join('');
    body = `<h1>Your first reader</h1>
    <div class="frTwo">
      <section class="frOpt"><h2>Practise the marks first</h2><p>About 5 minutes: each pen mark, tried 3 times on a sample sentence. Recommended before a real child.</p>
        <button class="btn big" data-fr="practise">✎ Practise the marks</button></section>
      <section class="frOpt frRec"><h2>Record a reading</h2>
        <label>Student<select id="frStu"><option value="">Choose a child…</option>${Object.keys(by).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(c => `<optgroup label="${esc(c)}">${by[c].map(st => `<option value="${esc(st.name)}">${esc(st.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <div class="frTW"><label>Term<select id="frTerm">${tOpts('#termSel')}</select></label><label>Week<select id="frWeek">${tOpts('#weekSel')}</select></label></div>
        <label>Passage<select id="frPass">${frPassOpts()}</select></label>
        <p class="note" id="frWhy"></p>
        <button class="btn pri big" data-fr="record" id="frGo" disabled>● Go to Record</button>
        <p class="note">Mark as they read, then press Finish. Their class becomes Today’s list, so the next child is one tap away.</p></section></div>`;
  }
  $('#homeBody').innerHTML = `<div class="frWrap">${frStepper(s)}<div class="card frCard">${body}</div>${skip}</div>`;
  if (s === 2) frCount();
  if (s === 3) frSuggest();
}
const frPassOpts = () => PASSAGES.map((p, i) => `<option value="${i}">${esc(p.title)}${p.num ? ` · ${p.num}` : ''}${passSample ? ' (sample)' : ''}</option>`).join('');
// the folder's passages changed (loaded, or edited outside the app): refresh the list, keeping the child, term and week
function frLibChanged() {
  const sel = $('#frPass'); if (!sel) return;
  const keep = frPicked && sel.selectedOptions[0] ? PASSAGES.findIndex(p => { const t = sel.selectedOptions[0].textContent.replace(/ \(sample\)$/, ''); return t === p.title || t.startsWith(p.title + ' · '); }) : -1;
  sel.innerHTML = frPassOpts();
  if (keep >= 0) sel.value = String(keep); else frSuggest();      // a passage the teacher chose stays chosen
}
let frPicked = false;
document.addEventListener('change', e => { if (e.target.id === 'frPass') frPicked = true; if (e.target.id === 'frStu') frPicked = false; });
// the card on Home after the first reading
function firstDoneHtml() {
  const z = Object.values(allData || {}).flatMap(x => x.reads || []).sort((a, b) => a.when - b.when)[0]; if (!z) return '';
  const first = z.student.split(' ')[0];
  return `<div class="card frDone"><h2>✓ First reading saved</h2>
    <p>${esc(first)}’s recording, marked sheet and results are in <b>${esc(root.name)} › Students › ${esc(z.student)}</b>. From here, Home is your start page.</p>
    <div class="frNext">
      <button class="frBtn" data-fr="next"><b>Next reader</b><small>${queue ? `Carry on with ${esc(queue.label)}` : 'Choose the next child on Record'}</small></button>
      <button class="frBtn" data-fr="sum" data-name="${esc(z.student)}"><b>${esc(first)}’s summary</b><small>See the result and play the recording</small></button>
      <button class="frBtn" data-fr="pass"><b>Later: Passages</b><small>Your own passages, word lists and the difficulty ladder</small></button></div>
    <button class="linkbtn" data-fr="hide">Don’t show set-up tips again</button></div>`;
}
function frCount() {
  const n = parseNames($('#frNames').value).length, c = $('#frClass').value.trim();
  $('#frAdd').disabled = !n || !c;
  $('#frAdd').textContent = n ? `Add ${n} student${n === 1 ? '' : 's'}` : 'Add students';
  $('#frCount').textContent = !n ? 'Paste or type the names on the left.' : !c ? `${n} name${n === 1 ? '' : 's'}. Now type the class.` : !$('#frYear').value ? `${n} name${n === 1 ? '' : 's'} in ${c}. Choose the school year too, so their expected level shows.` : `${n} name${n === 1 ? '' : 's'} in ${c}, ${yearName($('#frYear').value)}.`;
}
function frSuggest() {
  const st = roster.find(x => x.name === $('#frStu').value);
  $('#frGo').disabled = !st;
  if (!st) { $('#frWhy').textContent = 'Choose a child: the passage for their year is suggested.'; return; }
  if (!st.year) { $('#frWhy').textContent = `${st.name} has no school year yet, so no passage can be suggested.`; return; }
  const g = suggestPassage(st.year, +$('#frTerm').value || curTerm());
  $('#frPass').value = String(g.i);
  $('#frWhy').textContent = g.e == null ? 'No expected level for their year and term yet.' : `Suggested: difficulty ${PASSAGES[g.i].num}, the closest to what’s expected for ${yearName(st.year)} Term ${+$('#frTerm').value || curTerm()} (${g.e}).`;
}
// a new folder: the 12 free passages and K–Year 2 ⚑ markers, if it has no passages of its own (called by useFolder in folder.js)
async function addFreeStart() {
  if (!passSample) return false;
  try {
    const dir = await root.getDirectoryHandle(PASS_DIR, { create: true });
    for (const x of SAMPLE_PASSAGES) await writeFile(dir, orcFile(x), passTxt(x));
    await loadExpectations(); let ex = 0;
    for (const [y, t, n] of ORC_EXPECT) if (!expectations.some(e => e.year === y && e.term === t)) { expectations.push({ year: y, term: t, num: n }); ex++; }
    if (ex) await saveExpectations();
    await loadLibrary(); return true;
  } catch (e) { console.warn(e); say('Couldn’t add the free passages. Add them later in Passages › Free passages.'); return false; }
}

$('#homeBody').addEventListener('change', e => {
  if (e.target.id === 'frYear') frCount();
  if (e.target.id === 'frStu' || e.target.id === 'frTerm') frSuggest();
});
$('#homeBody').addEventListener('input', e => { if (e.target.id === 'frNames' || e.target.id === 'frClass') frCount(); });
$('#homeBody').addEventListener('click', async e => {
  const b = e.target.closest('[data-fr]'); if (!b) return; const k = b.dataset.fr;
  if (k === 'skip') { frSet('rrt-fr-skip', '1'); renderHome(); }
  else if (k === 'folder') $('#btnFolder').click();
  else if (k === 'try') openTry();
  else if (k === 'import') openImport();
  else if (k === 'add') {
    b.disabled = true;
    try { const n = await addStudents(parseNames($('#frNames').value), $('#frClass').value.trim(), [], $('#frYear').value); say(`✓ Added ${n} student${n === 1 ? '' : 's'}, each with their own folder.`); allData = null; renderHome(true); }
    catch (err) { console.warn(err); b.disabled = false; $('#frCount').textContent = 'Couldn’t add them. Is Students.csv open in Excel? Close it and try again.'; }
  }
  else if (k === 'practise') openTutorial();
  else if (k === 'record') {
    const st = roster.find(x => x.name === $('#frStu').value); if (!st) return;
    const pi = $('#frPass').value;
    $('#termSel').value = $('#frTerm').value; $('#weekSel').value = $('#frWeek').value;
    if ($('#termSel').value && $('#weekSel').value) termOkDay = today();      // confirmed here, so no pop-up on Record
    startList(st.cls || 'Your class', roster.filter(x => x.cls === st.cls).map(x => x.name), st.name);
    $('#passageSel').value = pi; $('#passageSel').dispatchEvent(new Event('change'));
  }
  else if (k === 'next') showView('record');
  else if (k === 'sum') openStudentSummary(b.dataset.name);
  else if (k === 'pass') openLibrary('p');
  else if (k === 'hide') { frSet('rrt-fr-done', '1'); renderHome(); }
});
if (curView === 'home') renderHome();      // Home may have drawn before this file loaded
