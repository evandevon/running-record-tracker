/* Reading check · library.js — Passages and word lists kept as plain text files in the connected folder, plus their dialog.
   Loaded in order by assess/index.html (after folder.js); all files share one global scope.
     Passages/<Title>.txt     optional header lines, a blank line, then the passage text. Header:
                                Difficulty: 32          where it sits on one shared 1–100 difficulty scale (what progress graphs use);
                                                        several passages can share a number
                                Label: Stage 4 Book 3   the book's own level, in the teacher's words (optional)
                                Edition: 2021            which edition of the book (optional)
                                Graphemes: oo, le, ow   the letters and sounds the passage practises (optional; shown with the passage)
                              Older files: "Level: 32" (a number) reads as the difficulty; "Level: Year 2–3" (text) becomes the label;
                              a "Scheme:" line is joined onto the front of the label.
     Word lists/<Name>.txt    optional "Colour: #1d4ed8" line, a blank line, then the words (one per line, or spaces/commas)
   With no files of its own the folder shows the made-up samples, marked (sample). */
const PASS_DIR = 'Passages', LIST_DIR = 'Word lists';
const SAMPLE_PASSAGES = PASSAGES.map(p => ({ ...p })), SAMPLE_LISTS = lists.map(l => ({ ...l }));
const LIST_COLOURS = ['#1d4ed8', '#7e22ce', '#b45309', '#0f766e', '#be185d', '#4d7c0f', '#9f1239', '#0369a1'];
let myPass = [], orcPick = null, orcOpen = false;      // passages in the folder; ticks in the free-passage list (null = not changed yet)
// the free Open Reading Checks passages: which are in the folder (same file name or title)
const orcFile = x => safeName(x.title) + '.txt';
const orcName = t => String(t || '').replace(/^L\d+\s*/, '').replace(/[’']/g, '').toLowerCase();
const orcHave = x => myPass.find(p => p.file.toLowerCase() === orcFile(x).toLowerCase() || p.title === x.title || orcName(p.title) === orcName(x.title));
/* Older free-passage copies are replaced by the current ones automatically (9 Dec 2026, Ev: remove the old ones), but
   only when nobody has edited them: the text is today's or a known earlier release's (fingerprints below). An edited
   copy stays, and Passages › Free passages offers Update. Past readings keep the difficulty they were read at. */
const orcNorm = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const orcHash = t => { let x = 5381; for (const c of orcNorm(t)) x = ((x * 33) ^ c.charCodeAt(0)) >>> 0; return x.toString(36); };
const ORC_OLD = { ib4btf: 24, '1m8s7uy': 28, ec3pt9: 32 };      // text fingerprint → difficulty: L06 Nests, L07 Min's Coin, L08 Make a Mud Cake before 9 Dec 2026
async function orcRefresh() {
  let n = 0; const dir = await root.getDirectoryHandle(PASS_DIR, { create: true });
  for (const x of SAMPLE_PASSAGES) { const have = orcHave(x);
    const old = have && ORC_OLD[orcHash(have.text)] === have.num;      // an untouched copy from before the Year 1 re-order (a teacher's own ladder change is left alone)
    const renamed = have && !old && have.file.toLowerCase() !== orcFile(x).toLowerCase() && orcNorm(have.text) === orcNorm(x.text);      // untouched, but numbered before the in-between passages came (9 Dec 2026): new name, their own difficulty kept
    if (!old && !renamed) continue;
    try { await writeFile(dir, orcFile(x), passTxt(old ? x : { ...x, num: have.num })); if (have.file.toLowerCase() !== orcFile(x).toLowerCase()) await dir.removeEntry(have.file); n++; } catch (e) { console.warn(e); return 0; } }
  if (n) say(`Updated ${n} free passage${n === 1 ? '' : 's'} to the latest version (new in-between passages, 9 Dec 2026). Past readings keep their difficulty.`);
  return n;
}
// a free passage in the folder from an older release (re-ordered 9 Dec 2026: different difficulty or file name)
const orcOld = (x, have) => have && ORC_OLD[orcHash(have.text)] === have.num && have.num !== x.num;
const ORC_EXPECT = [['K', 1, 4], ['K', 2, 8], ['K', 3, 12], ['K', 4, 16], ['1', 1, 20], ['1', 2, 24], ['1', 3, 28], ['1', 4, 32], ['2', 1, 36], ['2', 2, 40], ['2', 3, 44], ['2', 4, 48]];
function orcHtml() {
  if (!orcPick) orcPick = new Set(SAMPLE_PASSAGES.filter(orcHave).map(x => x.id));
  const adds = SAMPLE_PASSAGES.filter(x => orcPick.has(x.id) && !orcHave(x)), rems = SAMPLE_PASSAGES.filter(x => !orcPick.has(x.id) && orcHave(x));
  const missingExp = ORC_EXPECT.filter(([y, t]) => !expectations.some(e => e.year === y && e.term === t)).length;
  return `<details class="orc"${passSample || orcOpen ? ' open' : ''}><summary><b>Free passages: Open Reading Checks</b> <span class="note">23 decodable passages, Kindergarten to Year 2 · ${SAMPLE_PASSAGES.filter(orcHave).length} in your folder</span></summary>
    <p class="note">Tick the ones you want in your Passages folder, untick to remove them, then press the button. Each comes with its difficulty (4 per term) and the sounds it uses.</p>
    <div class="orcList">${SAMPLE_PASSAGES.map(x => { const have = orcHave(x), edited = have && have.text !== x.text;
      return `<div class="orcRow${orcPick.has(x.id) !== !!have ? ' chg' : ''}"><input type="checkbox" id="orc_${esc(x.id)}" data-orc="${esc(x.id)}"${orcPick.has(x.id) ? ' checked' : ''}>
        <span><label for="orc_${esc(x.id)}"><b>${esc(x.title.replace(/^L\d+\s*/, ''))}</b> <span class="note">${esc(x.label.replace('Open Reading Checks ', ''))} · difficulty ${x.num} · ${x.text.split(' ').length} words${have ? ' · <b>in your folder</b>' : ''}${edited ? ' (you’ve edited it)' : ''}${orcOld(x, have) ? ` · older version (difficulty ${have.num ?? '–'}) <button class="btn sm" data-orcupd="${esc(x.id)}">Update</button>` : ''}</span></label>
        <details class="orcPrev"><summary>Preview</summary><p>${esc(x.text)}</p><p class="note">Sounds: ${esc(x.graphemes)}</p></details></span></div>`; }).join('')}</div>
    <div class="bar"><button class="btn sm" data-orcall="1">Tick all</button><button class="btn sm" data-orcall="0">Untick all</button><span style="flex:1"></span>
      ${missingExp ? `<label class="tg"><input type="checkbox" id="orcExp"${passSample ? ' checked' : ''}> Also add the ⚑ expected-progress markers for K–Year 2 (${missingExp} missing)</label>` : ''}
      <button class="btn pri" id="orcGo"${adds.length || rems.length ? '' : ' disabled'}>${adds.length || rems.length ? [adds.length ? `Add ${adds.length}` : '', rems.length ? `remove ${rems.length}` : ''].filter(Boolean).join(', ').replace(/^r/, 'R') : 'No changes'}</button></div></details>`;
}
async function orcApply() {
  const dir = await root.getDirectoryHandle(PASS_DIR, { create: true }); let a = 0, r = 0;
  for (const x of SAMPLE_PASSAGES) { const have = orcHave(x);
    if (orcPick.has(x.id) && !have) { await writeFile(dir, orcFile(x), passTxt(x)); a++; }
    else if (!orcPick.has(x.id) && have) { try { await dir.removeEntry(have.file); r++; } catch (e) { console.warn(e); } } }
  let ex = 0; if ($('#orcExp') && $('#orcExp').checked) { await loadExpectations();
    for (const [y, t, n] of ORC_EXPECT) if (!expectations.some(e => e.year === y && e.term === t)) { expectations.push({ year: y, term: t, num: n }); ex++; }
    if (ex) await saveExpectations(); }
  orcPick = null; await loadLibrary(); renderLibrary();
  const said = [a ? `added ${a} passage${a === 1 ? '' : 's'}` : '', r ? `removed ${r} passage${r === 1 ? '' : 's'}` : '', ex ? `added ${ex} ⚑ markers` : ''].filter(Boolean).join(', ') || 'no changes';
  $('#dlMsg').textContent = `✓ ${said[0].toUpperCase() + said.slice(1)}.` + (r ? ' Past readings of removed passages are kept.' : '');
}
let libLists = SAMPLE_LISTS, passSample = true, listSample = true, libTab = 'p', libEdit = null, libSure = null;
const oneLine = s => String(s || '').replace(/\s+/g, ' ').trim();

// "Level: Year 2" / "Colour: #123456" lines at the top, then the body
/* A passage file: details at the top, then a "Text:" heading, then the text, then an optional "Questions:" section.
     Difficulty: 9
     Label: Stage 4 Book 2
     Edition: 2021
     Graphemes: j, u, k, x, w

     Text:
     Mud.
     Dad, Pip and I are on the logs.

     Questions:
     Literal | Where are Dad, Pip and I? | on the logs
   Everything above "Text:" is details, never read aloud. Files without "Text:" (older ones, word lists) still work:
   the details are the "Key: value" lines at the top, blank lines allowed between them. Details stuck to the start of
   the text on one line (e.g. "Edition: 2021 Graphemes: j, u, k, x, w Mud. Dad…", from an older save) are moved back. */
const HEAD_KEY = /^\s*(title|difficulty|level|scheme|label|edition|graphemes|sounds|colour|color)\s*:\s*(.*)$/i;
const putHead = (head, k, v) => { head[k.toLowerCase().replace('color', 'colour').replace('sounds', 'graphemes')] = v.trim(); };
// a details line with more stuck on (e.g. "Edition: 2021 Graphemes: j, u, k, x, w Mud. Dad…") becomes separate lines
function splitJoined(line) {
  const parts = line.split(/\s+(?=(?:difficulty|label|edition|graphemes|sounds)\s*:)/i), out = [];
  for (const p of parts) {
    const m = /^\s*(difficulty|edition)\s*:\s*(\S+)\s+(\S.*)$/i.exec(p) || /^\s*(graphemes|sounds)\s*:\s*((?:[^\s,]+,\s*)*[^\s,]+)\s+(\S.*)$/i.exec(p);
    if (m && /[.!?]/.test(m[3])) out.push(`${m[1]}: ${m[2]}`, m[3]); else out.push(p);      // only when the rest is clearly the story
  }
  return out;
}
function parseTxt(text) {
  const lines = (text || '').replace(/^﻿/, '').split(/\r?\n/).flatMap(l => HEAD_KEY.test(l) ? splitJoined(l) : [l]), head = {};
  const ti = lines.findIndex(l => /^\s*text\s*:\s*$/i.test(l)), qAt = lines.findIndex(l => /^\s*questions\s*:\s*$/i.test(l));
  let k;
  if (ti >= 0 && (qAt < 0 || ti < qAt)) {      // the new layout: everything above "Text:" is details
    for (const l of lines.slice(0, ti)) { const m = HEAD_KEY.exec(l); if (m) putHead(head, m[1], m[2]); }
    k = ti + 1;
  } else {
    let end = 0;
    for (k = 0; k < lines.length; k++) {
      if (!lines[k].trim()) continue;
      const m = HEAD_KEY.exec(lines[k]); if (!m) break;
      putHead(head, m[1], m[2]); end = k + 1;
    }
    k = end;
  }
  const rest = lines.slice(k), qi = rest.findIndex(l => /^\s*questions\s*:\s*$/i.test(l));
  let body = (qi < 0 ? rest : rest.slice(0, qi)).join('\n').trim();
  // repair: details joined onto the start of the text
  for (let m; (m = /^(edition|difficulty|label)\s*:\s*(\S+)\s+|^(graphemes|sounds)\s*:\s*((?:[^\s,]+,\s*)*[^\s,]+)(?:\s+|$)/i.exec(body));) {
    putHead(head, m[1] || m[3], m[2] || m[4]); body = body.slice(m[0].length).trimStart();
  }
  return { head, body, questions: qi < 0 ? [] : parseQs(rest.slice(qi + 1)) };
}
// the text as it should be written in the file: its own line breaks kept, tidy ends
const textLines = s => String(s || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+$/, '')).join('\r\n').replace(/^(\r\n)+|(\r\n)+$/g, '');
const passTxt = p => { const h = [p.num ? `Difficulty: ${p.num}` : '', p.label ? `Label: ${oneLine(p.label)}` : '',
    p.edition ? `Edition: ${oneLine(p.edition)}` : '', p.graphemes ? `Graphemes: ${oneLine(p.graphemes)}` : ''].filter(Boolean);
  return (h.length ? h.join('\r\n') + '\r\n\r\n' : '') + 'Text:\r\n' + textLines(p.raw || p.text) + '\r\n' + qsTxt(p.questions); };      // p.raw keeps the file's line breaks
// difficulty 1–100 (p.num) and label from a passage's header; older files: a numeric "Level:" is the difficulty, a text one the label
const isDiff = v => /^\s*\d{1,3}\s*$/.test(v || '') && +v >= 1 && +v <= 100;
function levelInfo(head) {
  const num = isDiff(head.difficulty) ? +head.difficulty : isDiff(head.level) ? +head.level : null;
  const label = [head.scheme, head.label || (head.level && !isDiff(head.level) ? head.level : '')].filter(Boolean).join(' ');
  return { num, label, edition: head.edition || '', graphemes: head.graphemes || '', level: levelName({ num, label }) };
}
// e.g. "Level 18 · difficulty 40", "Difficulty 32", "Year 2"
const levelName = p => { const lab = p.label || '';
  return lab && p.num ? `${lab} · difficulty ${p.num}` : lab || (p.num ? `Difficulty ${p.num}` : ''); };
const listTxt = l => `Colour: ${l.colour}\r\n\r\n` + listWordArr(l.words).join('\r\n') + '\r\n';
const listWordArr = w => [...new Set(String(w || '').split(/[\s,;]+/).map(x => x.trim()).filter(Boolean))];
const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');

async function txtFiles(dirName) {
  const d = await root.getDirectoryHandle(dirName, { create: true }), out = [], fs = [];
  for await (const [n, e] of d.entries()) if (e.kind === 'file' && /\.txt$/i.test(n) && !n.startsWith('~$')) fs.push([n, e]);
  const job = busyStart(`Loading ${dirName.toLowerCase()}`, fs.length);
  try { for (const [n, e] of fs) { job.step(`${dirName}/${n}`); const text = await readText(d, n); if (text != null) out.push({ file: n, text }); } } finally { job.done(); }
  return out.sort((a, b) => a.file.localeCompare(b.file, 'en', { numeric: true }));
}
async function loadLibrary() {
  if (!root) return;
  librarySig().then(s => { libSig = s; }).catch(() => { });
  let ps, ls;
  try { ps = await txtFiles(PASS_DIR); ls = await txtFiles(LIST_DIR); } catch (e) { console.warn(e); folderMsg('Couldn’t read the Passages or Word lists folder.'); return; }
  const mine = ps.map(f => { const { head, body, questions } = parseTxt(f.text); const stem = f.file.replace(/\.txt$/i, '');
    return { id: 'F:' + f.file, file: f.file, title: head.title || stem, ...levelInfo(head), text: oneLine(body), raw: body, questions }; }).filter(p => p.text);
  myPass = mine; passSample = !mine.length;
  if (!passSample && await orcRefresh()) return loadLibrary();      // older free-passage copies replaced: read again
  setPassages(passSample ? SAMPLE_PASSAGES : mine);
  const myLists = ls.map((f, k) => { const { head, body } = parseTxt(f.text);
    return { file: f.file, name: f.file.replace(/\.txt$/i, ''), colour: isHex(head.colour) ? head.colour : LIST_COLOURS[k % LIST_COLOURS.length], words: listWordArr(body).join(' ') }; });
  listSample = !myLists.length;
  libLists = listSample ? SAMPLE_LISTS : myLists; applyLists();
  if ($('#dlgLibrary').open) renderLibrary();
  // readings take their passage's current difficulty, so a ladder change re-reads everyone (summaries, Home, Students)
  const sig = PASSAGES.map(p => p.title + '=' + p.num).join('|');
  if (libFor === root && sig !== passSig && typeof allData !== 'undefined' && allData) { allData = null; if (curView === 'sum') { if (sumMode === 'one') wantStudent = $('#sumStudent').value; openSummaries(true); } else if (['home', 'students'].includes(curView)) refreshPages(); }
  if (sig !== passSig && !passSample) syncReadingsToLadder();      // passages changed outside the app: readings that follow the ladder catch up
  passSig = sig;
  libFor = root;
  if (typeof frLibChanged === 'function') frLibChanged();      // the first-run passage list follows the folder too
}
let libFor = null, passSig = '';      // the folder the passages were last read from; their titles and difficulties then
function setPassages(arr) {
  const keep = $('#passageSel').value === '' ? null : P && P.title;
  PASSAGES.splice(0, PASSAGES.length, ...arr);
  // easiest first; the difficulty leads each name (passages with no difficulty go last, by title)
  const order = PASSAGES.map((p, k) => k).sort((a, b) => (PASSAGES[a].num || 999) - (PASSAGES[b].num || 999) || PASSAGES[a].title.localeCompare(PASSAGES[b].title, 'en', { numeric: true }));
  $('#passageSel').innerHTML = '<option value="">Choose a passage…</option>' + order.map(k => { const p = PASSAGES[k];
    return `<option value="${k}">${p.num ? p.num + ' · ' : ''}${esc(p.title)}${p.label ? ' · ' + esc(p.label) : ''} · ${p.text.split(' ').length} words${passSample ? ' (sample)' : ''}</option>`; }).join('');
  const k = keep === null ? -1 : PASSAGES.findIndex(p => p.title === keep), np = PASSAGES[k];
  $('#passageSel').value = k < 0 ? '' : k;
  if (typeof setStartLabel === 'function' && t0 === null) setStartLabel();
  if (k < 0) return;
  if (!np || np === P || t0 !== null) return;      // never swap the passage under a reading in progress
  const same = np.text === P.text && np.title === P.title && np.level === P.level;
  const untouched = !Object.keys(anns).length && !Object.keys(ins).length && !inks.length;
  if (same) P = np;
  else if (untouched) { P = np; resetReading(); }
}
function setLists(arr) {
  lists.splice(0, lists.length, ...arr);
  refreshListSets(); renderKey(); render();
}

/* ---------- the dialog ---------- */
function openLibrary(tab) {
  if (tab) libTab = tab;
  libEdit = null; libSure = null; orcPick = null; if (libTab === 'd') libTab = 'p'; if (root && typeof loadExpectations === 'function') loadExpectations().then(() => { if ($('#dlgLibrary').open && libTab === 'p') renderLibrary(); }); renderLibrary(); $('#dlgLibrary').showModal();
}
function renderLibrary() {
  if (libTab === 'd') {       // the Difficulty ladder lives in levels.js
    for (const b of document.querySelectorAll('#dlgLibrary [data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === libTab));
    $('#dlForm').hidden = true; libEdit = null;
    return renderLadder();
  }
  const isP = libTab === 'p', items = isP ? PASSAGES : libLists, sample = isP ? passSample : listSample;
  for (const b of document.querySelectorAll('#dlgLibrary [data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === libTab));
  const where = isP ? PASS_DIR : LIST_DIR;
  $('#dlInfo').innerHTML = !root ? 'Connect a folder first (📁 Connect folder at the top) to add your own. Until then these are made-up samples.'
    : sample ? `Your <b>${where}</b> folder is empty, so these made-up samples are showing. Add your own and the samples disappear.`
    : `${items.length} ${isP ? 'passage' : 'word list'}${items.length === 1 ? '' : 's'} in <b>${esc(root.name)} › ${where}</b>.`;
  const row = (x, k) => {
    const sub = isP ? `${esc(x.level || 'No level')} · ${x.text.split(' ').length} words${x.graphemes ? ` · sounds: ${esc(x.graphemes)}` : ''}` : `${listWordArr(x.words).length} words`;
    const dot = isP ? '' : `<i class="ldot" style="background:${esc(x.colour)}"></i>`;
    const acts = !root || sample ? '' : `<button class="btn" data-edit="${k}">Edit</button><button class="btn${libSure === k ? ' danger' : ''}" data-del="${k}">${libSure === k ? 'Sure? Remove' : 'Remove'}</button>`;
    return `<div class="f">${dot}<span><b>${esc(isP ? x.title : x.name)}</b> <span class="note">${sub}${sample ? ' (sample)' : ''}</span></span>${acts}</div>`;
  };
  $('#dlList').innerHTML = `<div class="ftree">${items.map(row).join('') || '<div class="f note">None yet</div>'}</div>`
    + (root ? `<div class="bar">${libEdit ? '' : `<button class="btn pri" id="dlNew">＋ New ${isP ? 'passage' : 'word list'}</button>`}${sample && !isP ? `<button class="btn" id="dlSamples">Add the sample word lists (to edit them)</button>` : ''}</div>` + (isP && !libEdit ? orcHtml() : '') : '');
  $('#dlForm').hidden = !libEdit;
  $('#dlHelp').innerHTML = isP
    ? 'Each passage is a plain text file in the <b>Passages</b> folder. Its <b>difficulty</b> (1–100) puts every passage on one shared scale for the progress graphs: set it here or on the <b>Difficulty ladder</b>. Passages can share a number. The <b>label</b> is optional: the book’s own level in your words (e.g. Stage 4 Book 3). In Notepad: the file name is the title, then lines like <code>Difficulty: 32</code>, <code>Label: Stage 4 Book 3</code>, <code>Edition: 2021</code> and <code>Graphemes: oo, le, ow</code> (all optional), a blank line, then the text.'
    : 'This is the shared <b>library</b> of word lists: plain text files in the <b>Word lists</b> folder (file name = list name, then the words). Give a student their own copy with <b>Word lists</b> next to the student picker, then change it just for them. Changing the library later doesn’t change anyone’s copy. If a word is in two lists, the first list (A–Z) wins.';
  if (libEdit) fillForm();
}
function fillForm() {
  const isP = libTab === 'p', x = libEdit.item || {};
  $('#dlNameLbl').textContent = isP ? 'Title' : 'List name';
  $('#dlLevelL').hidden = !isP; $('#dlSoundsL').hidden = !isP; $('#dlColourL').hidden = isP; $('#dlQs').hidden = !isP;
  $('#dlTextLbl').textContent = isP ? 'Passage' : 'Words';
  $('#dlTextNote').textContent = isP ? 'type or paste it in; line breaks are kept in the file, and the child sees one flowing passage' : 'one per line, or separated by spaces or commas';
  if (!libEdit.filled) {
    $('#dlName').value = isP ? x.title || '' : x.name || '';
    $('#dlLevel').value = x.num || ''; $('#dlLabel').value = x.label || (x.num ? '' : x.level || '');
    $('#dlEdition').value = x.edition || ''; $('#dlGraphemes').value = x.graphemes || '';
    $('#dlColour').value = isHex(x.colour) ? x.colour : LIST_COLOURS[lists.length % LIST_COLOURS.length];
    $('#dlText').value = isP ? (x.raw || x.text || '').replace(/\r\n?/g, '\n') : listWordArr(x.words).join('\n');
    if (isP) qEditorFill(x.questions);
    libEdit.filled = true;
  }
  previewForm();
}
function previewForm() {
  const isP = libTab === 'p', t = $('#dlText').value, n = isP ? (oneLine(t) ? oneLine(t).split(' ').length : 0) : listWordArr(t).length;
  $('#dlPreview').textContent = n ? `${n} word${n === 1 ? '' : 's'}` : '';
  $('#dlSave').disabled = !n || !safeName($('#dlName').value);
}
async function saveItem() {
  const isP = libTab === 'p', name = safeName($('#dlName').value), dir = await root.getDirectoryHandle(isP ? PASS_DIR : LIST_DIR, { create: true });
  const file = name + '.txt', old = libEdit.item && libEdit.item.file;
  if (file.toLowerCase() !== (old || '').toLowerCase() && await exists(dir, file)) { $('#dlPreview').textContent = `There’s already one called “${name}”. Choose another name.`; return; }
  const lv = parseInt($('#dlLevel').value, 10);
  // a passage with readings whose difficulty changes: the teacher chooses what happens to them (levels.js)
  const was = isP && libEdit.item && libEdit.item.file ? libEdit.item : null, newNum = lv >= 1 && lv <= 100 ? lv : null;
  const choice = was && newNum != null ? await passageMoveChoice(was, newNum) : '';
  if (choice === null) return;
  const data = isP ? passTxt({ num: lv >= 1 && lv <= 100 ? lv : null, label: $('#dlLabel').value.trim(), edition: $('#dlEdition').value.trim(),
      graphemes: $('#dlGraphemes').value.trim(), text: oneLine($('#dlText').value), raw: $('#dlText').value, questions: qEditorValue() }) : listTxt({ colour: $('#dlColour').value, words: $('#dlText').value });
  try {
    if (old && old !== file && old.toLowerCase() === file.toLowerCase()) {
      // only the capitals change: on Windows (and OneDrive) both names are the SAME file, so writing the new name and then
      // removing the old one would delete it. Remove the old name first (its text is in memory), then write; put it back if that fails.
      const before = await readText(dir, old);
      await dir.removeEntry(old);
      try { await writeFile(dir, file, data); } catch (e) { if (before != null) { try { await writeFile(dir, old, before); } catch { } } throw e; }
    } else {
      await writeFile(dir, file, data);
      if (old && old !== file) { try { await dir.removeEntry(old); } catch { } }
    }
  } catch (e) { console.warn(e); $('#dlPreview').textContent = 'Couldn’t save it. Is the file open in another program? Close it and try again.'; return; }
  libEdit = null; await loadLibrary(); renderLibrary();
  let more = '';
  if (was) {
    const now = (myPass || []).find(p => p.file === file);
    if (choice) more += await applyMoveChoice(was.title, newNum, choice);
    if (now && now.title !== was.title) { try { const n = await renameReadingsOf(was.title, now.title); if (n) more += ` ${n} reading${n === 1 ? '' : 's'} renamed to match.`; }
      catch (e) { console.warn(e); more += ' Its readings still use the old name (a readings file may be open in Excel). Close it and save the passage again.'; } }
  }
  $('#dlMsg').textContent = `✓ Saved “${name}” to ${isP ? PASS_DIR : LIST_DIR}.${more}`;
}
// the sample word lists, copied into Word lists so they can be edited (the free passages have their own panel: orcHtml)
async function addSamples() {
  const dir = await root.getDirectoryHandle(LIST_DIR, { create: true });
  for (const x of SAMPLE_LISTS) { const file = safeName(x.name) + '.txt'; if (!(await exists(dir, file))) await writeFile(dir, file, listTxt(x)); }
  await loadLibrary(); renderLibrary();
  $('#dlMsg').textContent = '✓ Added the sample word lists. Edit or remove them as you like.';
}
$('#dlgLibrary').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const isP = libTab === 'p', items = isP ? PASSAGES : libLists;
  if (b.dataset.tab) {
    libTab = b.dataset.tab; libEdit = null; libSure = null; $('#dlMsg').textContent = '';
    if (libTab === 'd') { $('#dlList').innerHTML = '<p class="note">Loading…</p>'; await loadReadingStats(); await loadExpectations(); }
    renderLibrary(); return;
  }
  if (libTab === 'd' && await ladderClick(b)) return;
  else if (b.id === 'dlNew') { libEdit = { item: null }; libSure = null; renderLibrary(); $('#dlName').focus(); }
  else if (b.dataset.edit) { libEdit = { item: items[+b.dataset.edit] }; libSure = null; renderLibrary(); $('#dlName').focus(); }
  else if (b.dataset.del) {
    const k = +b.dataset.del;
    if (libSure !== k) { libSure = k; renderLibrary(); return; }
    const nm = isP ? items[k].title : items[k].name;
    try { await (await root.getDirectoryHandle(isP ? PASS_DIR : LIST_DIR)).removeEntry(items[k].file); }
    catch (err) { if (err.name !== 'NotFoundError') { console.warn(err); libSure = null; renderLibrary(); $('#dlMsg').textContent = `Couldn’t remove “${nm}”. Is the file open in another program? Close it and try again.`; return; } }
    libSure = null; libEdit = null; await loadLibrary(); renderLibrary(); $('#dlMsg').textContent = `Removed “${nm}”.` + (isP ? ' Other passages and ⚑ progress markers keep their numbers; past readings keep the difficulty they were read at.' : '');
  }
  else if (b.id === 'dlSamples') addSamples();
  else if (b.id === 'orcGo') orcApply();
  else if (b.dataset.orcupd) { const x = SAMPLE_PASSAGES.find(q => q.id === b.dataset.orcupd), have = x && orcHave(x); if (!x || !have) return;
    const dir = await root.getDirectoryHandle(PASS_DIR, { create: true });
    await writeFile(dir, orcFile(x), passTxt(x)); if (have.file.toLowerCase() !== orcFile(x).toLowerCase()) { try { await dir.removeEntry(have.file); } catch (e) { console.warn(e); } }
    orcOpen = true; orcPick = null; await loadLibrary(); renderLibrary(); $('#dlMsg').textContent = `✓ Updated ${x.title.replace(/^L\d+\s*/, '')}. Past readings keep the difficulty they were read at.`; }
  else if (b.dataset.orcall) { orcOpen = true; orcPick = new Set(b.dataset.orcall === '1' ? SAMPLE_PASSAGES.map(x => x.id) : []); renderLibrary(); }
  else if (b.id === 'dlSave') saveItem();
  else if (b.id === 'dlCancel') { libEdit = null; renderLibrary(); }
  else if (b.id === 'dlReload') { await loadLibrary(); renderLibrary(); $('#dlMsg').textContent = root ? '✓ Reloaded.' : ''; }
  else if (b.id === 'dlClose') $('#dlgLibrary').close();
});
for (const id of ['#dlName', '#dlText']) $(id).addEventListener('input', previewForm);
$('#btnLibrary').onclick = () => openLibrary();
window.openLibrary = openLibrary;
// Live: the Passages and Word lists folders are checked every 10 seconds (and when you come back to the page),
// so a passage saved from Notepad, OneDrive or another computer shows up without pressing anything.
// Only reloads when something changed, and never during a reading.
let libSig = '';
async function librarySig() {
  let s = '';
  for (const dn of [PASS_DIR, LIST_DIR]) { let d; try { d = await root.getDirectoryHandle(dn); } catch { continue; }
    for await (const [n, e] of d.entries()) if (e.kind === 'file' && /\.txt$/i.test(n)) { const f = await e.getFile(); s += `${dn}/${n}:${f.size}:${f.lastModified};`; } }
  return s;
}
async function checkLibrary() {
  if (!root || (t0 !== null && tEnd === null) || document.hidden || libEdit ||      // paused only while a reading is being recorded (was: until the next reading started)
      (typeof ladderDrag !== 'undefined' && ladderDrag) || (typeof ladderPick !== 'undefined' && ladderPick)) return;
  try { const s = await librarySig(); if (libSig && s !== libSig) { libSig = s; await loadLibrary(); } else libSig = s; } catch { }
}
setInterval(checkLibrary, 10000);
addEventListener('focus', checkLibrary);
$('#dlgLibrary').addEventListener('change', e => { const id = e.target.dataset && e.target.dataset.orc; if (!id || !orcPick) return;
  orcOpen = true; if (e.target.checked) orcPick.add(id); else orcPick.delete(id); const open = [...document.querySelectorAll('.orcPrev[open]')].map(d => d.closest('.orcRow').querySelector('[data-orc]').dataset.orc);
  const y = $('#dlList').scrollTop; renderLibrary(); for (const k of open) { const c = document.querySelector(`[data-orc="${k}"]`); if (c) c.closest('.orcRow').querySelector('.orcPrev').open = true; } $('#dlList').scrollTop = y; }); document.addEventListener('visibilitychange', checkLibrary);
setPassages([...PASSAGES]);   // adds "(sample)" to the starting list
