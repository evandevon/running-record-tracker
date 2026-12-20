/* Reading check · folder.js — Term/week, connected folder (set up, reconnect, save each reading, masters), Students.csv, Open folder.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- term and week (typed in by the teacher, remembered) ---------- */
const termOf = () => res && res.term || $('#termSel').value, weekOf = () => res && res.week || $('#weekSel').value;
try { const tw = JSON.parse(localStorage.getItem('rrt-term-week') || 'null'); if (tw) { $('#termSel').value = tw.term || ''; $('#weekSel').value = tw.week || ''; } } catch { }
for (const id of ['#termSel', '#weekSel']) $(id).addEventListener('change', () => {
  try { localStorage.setItem('rrt-term-week', JSON.stringify({ term: $('#termSel').value, week: $('#weekSel').value })); } catch { }
});

/* ---------- connected folder: every reading saves itself ----------
   Reading checks/  (the folder the teacher chooses)
     READ ME.txt, reading-checks.json (marks it as ours)
     Master - all readings.csv, Master - latest per student.csv   (rebuilt from the student files; don't edit)
     Students/<Name>/<Name> - readings.csv                          (one row per reading; teachers can edit)
     Students/<Name>/YYYY-MM-DD (T4 W08) - <Passage>/<Name> - YYYY-MM-DD (T4 W08) - <Passage>.mp3 / - sheet.pdf / - words.csv
     (readings saved before Dec 2026 sit loose in the student folder, with a sheet.html: both kinds still open) */
const safeName = x => (x || '').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
const MARKER = 'reading-checks.json', STUDENTS = 'Students';
let root = null, pendingRoot = null;
function idb() { return new Promise((ok, no) => { const r = indexedDB.open('rrt-assess', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function idbDo(mode, fn) { const db = await idb(); return new Promise((ok, no) => { const tx = db.transaction('kv', mode), q = fn(tx.objectStore('kv')); tx.oncomplete = () => ok(q && q.result); tx.onerror = () => no(tx.error); }); }
const idbGet = k => idbDo('readonly', st => st.get(k)), idbSet = (k, v) => idbDo('readwrite', st => st.put(v, k)), idbDel = k => idbDo('readwrite', st => st.delete(k));
/* Every save goes through writeFile. It reads the file back to check it really saved, and if not, a pop-up says which
   file, the likely cause (e.g. open in Excel) and what to check, with Try again. "Not now" lets the caller carry on
   knowing it wasn't saved (the error is thrown as before). */
// Saves to the same file take turns (11 Dec 2026): Chrome refuses a second save to a file that's still being written,
// which showed as a false "Couldn't save … word lists.csv" when two refreshes overlapped.
const writeQ = new Map();
function writeFile(dir, name, data) {
  const key = `${dir.name}/${name}`.toLowerCase(), prev = writeQ.get(key) || Promise.resolve();
  const next = prev.catch(() => { }).then(() => writeFileNow(dir, name, data));
  writeQ.set(key, next); next.finally(() => { if (writeQ.get(key) === next) writeQ.delete(key); }).catch(() => { });
  return next;
}
// read-change-write of one file (a child's readings.csv): one at a time, so a save, a delete and Redo never work from a stale copy
const rmwQ = new Map();
function oneAtATime(key, fn) {
  const prev = rmwQ.get(key) || Promise.resolve(), next = prev.catch(() => { }).then(fn);
  rmwQ.set(key, next); next.finally(() => { if (rmwQ.get(key) === next) rmwQ.delete(key); }).catch(() => { });
  return next;
}
const deletedReadings = new Set();      // reading IDs deleted (or redone) this session: never saved again
async function writeFileNow(dir, name, data) {
  for (;;) {
    try { await writeOnce(dir, name, data); return; }
    catch (e) { console.warn('Save failed:', name, e); if (!(await saveProblem(dir, name, e))) throw e; }
  }
}
async function writeOnce(dir, name, data) {
  const fh = await dir.getFileHandle(name, { create: true }), w = await fh.createWritable();
  try { await w.write(data); await w.close(); } catch (e) { try { await w.abort(); } catch { } throw e; }
  // read it back: the same bytes for text, the same size for recordings and PDFs
  const f = await fh.getFile(), bad = () => Object.assign(new Error(`${name} didn’t save completely`), { name: 'VerifyError' });
  if (typeof data === 'string') {
    const want = new TextEncoder().encode(data), got = new Uint8Array(await f.arrayBuffer());
    if (got.length !== want.length || got.some((b, i) => b !== want[i])) throw bad();
  } else { const size = data.size ?? data.byteLength; if (size != null && f.size !== size) throw bad(); }
}
// one pop-up for every save that fails, however many at once; resolves true to try again, false for not now
let saveAsk = null, saveSnooze = {};
function saveProblem(dir, name, e) {
  if (typeof demoMode !== 'undefined' && demoMode) return Promise.resolve(false);
  if (saveSnooze[name] > Date.now()) return Promise.resolve(false);      // "Not now" for this file: don't nag again for 2 minutes
  const d = $('#dlgSaveErr'), files = saveAsk ? saveAsk.files : new Set(); files.add(name);
  const excel = /\.csv$/i.test(name), kind = e && e.name;
  const why = kind === 'NotAllowedError' || kind === 'SecurityError'
    ? ['This page no longer has permission to save in the folder.', 'Press <b>Try again</b>, then choose <b>Allow</b> (or <b>Edit files</b>) when Chrome or Edge asks.']
    : kind === 'NotFoundError'
    ? ['The folder (or a folder inside it) can’t be found.', 'Check it hasn’t been moved, renamed or deleted, and that OneDrive is signed in and has finished syncing.', 'If it moved, use <b>Change</b> at the top to choose it again.']
    : kind === 'QuotaExceededError'
    ? ['The disk or OneDrive is full.', 'Free up some space, then press <b>Try again</b>.']
    : [excel ? `Is <b>${esc(name)}</b> open in Excel (or another program)? Excel locks a file while it’s open, so nothing else can save it.` : `Is <b>${esc(name)}</b> open in another program?`,
       excel ? 'Save any changes you want to keep in Excel, <b>close the file</b>, then press <b>Try again</b>.' : 'Close it, then press <b>Try again</b>.',
       'Check OneDrive is signed in and not paused.'];
  $('#dseT').textContent = files.size > 1 ? `Couldn’t save ${files.size} files` : `Couldn’t save ${name}`;
  $('#dseFiles').innerHTML = [...files].map(f => `<li>${esc(f)}</li>`).join('');
  $('#dseWhere').textContent = `In ${root && dir !== root ? `${root.name} › … › ${dir.name}` : (dir && dir.name) || 'your folder'}.`;
  $('#dseWhy').innerHTML = why.map(t => `<li>${t}</li>`).join('');
  $('#dseTech').textContent = `${kind || 'Error'}: ${(e && e.message) || ''}`;
  if (saveAsk) return saveAsk.p;
  let done; const p = new Promise(r => { done = r; });
  saveAsk = { p, files };
  const end = again => { if (!again) for (const f of files) saveSnooze[f] = Date.now() + 120000; saveAsk = null; d.onclose = null; if (d.open) d.close(); done(again); };
  $('#dseRetry').onclick = async () => { if (root && root.requestPermission) { try { await root.requestPermission({ mode: 'readwrite' }); } catch { } } end(true); };
  $('#dseLater').onclick = () => end(false); d.onclose = () => end(false);
  if (!d.open) d.showModal(); $('#dseRetry').focus();
  return p;
}

// A file changed between getFile() and reading it (another save, OneDrive syncing) gives NotReadableError: read it again.
async function readText(dir, name) { for (let i = 0; ; i++) { try { return await (await (await dir.getFileHandle(name)).getFile()).text(); } catch (e) { if (e.name === 'NotFoundError') return null; if (e.name === 'NotReadableError' && i < 4) { await new Promise(r => setTimeout(r, 150 * (i + 1))); continue; } throw e; } } }
async function exists(dir, name) { try { await dir.getFileHandle(name); return true; } catch { return false; } }
function setFolder(state, text) {
  $('#folderBox').dataset.state = state; $('#folderText').textContent = text; $('#btnOpenFolder').hidden = state !== 'ok';
  $('#btnFolder').textContent = state === 'ok' ? 'Change' : state === 'wait' ? 'Reconnect' : '📁 Choose where to auto-save';
  $('#btnFolder').hidden = state === 'demo'; $('#btnDisconnect').hidden = state === 'none';
  $('#btnDisconnect').textContent = state === 'demo' ? 'Leave demo' : 'Disconnect';
}
// Disconnect: forget the folder (its files stay where they are) and go back to the start. In the demo: delete the sample data.
async function disconnect() {
  if (t0 !== null && tEnd === null) { say('Finish the reading first.'); return; }
  const demo = typeof demoMode !== 'undefined' && demoMode, name = root ? root.name : pendingRoot ? pendingRoot.name : '';
  if (!(await ask(demo ? '<b>Leave the demo?</b> The sample data is deleted and the page goes back to the start.'
    : `<b>Disconnect from “${esc(name)}”?</b> Everything already saved stays in that folder. This page forgets it and goes back to the start, until you choose a folder again.`,
    demo ? 'Leave demo' : 'Disconnect', 'Cancel'))) return;
  try { await idbDel('root'); } catch { }
  if (demo) { try { await (await navigator.storage.getDirectory()).removeEntry(DEMO_DIR, { recursive: true }); } catch { } }
  location.reload();
}
function folderMsg(html) { $('#folderMsg').innerHTML = html; }
// a yes/no question in a pop-up, so it's seen wherever the page is scrolled to
function ask(html, yes, no) {
  return new Promise(done => {
    const d = $('#dlgAsk'); $('#daBody').innerHTML = html; $('#fmYes').textContent = yes; $('#fmNo').textContent = no;
    const end = v => { d.onclose = null; if (d.open) d.close(); done(v); };
    $('#fmYes').onclick = () => end(true); $('#fmNo').onclick = () => end(false); d.onclose = () => end(false);
    d.showModal(); $('#fmNo').focus();
  });
}
const PERSONAL = ['desktop', 'documents', 'pictures', 'music', 'videos', 'downloads', 'attachments', 'apps', 'microsoft teams chat files', 'recordings'];
async function chooseFolder() {
  if (!('showDirectoryPicker' in window)) { folderMsg('This browser can’t save into folders. Use <b>Chrome</b> or <b>Edge</b> on a laptop, or use the download buttons.'); return; }
  let h; try { h = await showDirectoryPicker({ id: 'rrt-assess', mode: 'readwrite' }); } catch { return; }
  await useFolder(h, true);
}
async function useFolder(h, fresh, opts = {}) {
  // Is it already a Reading checks folder, an empty folder, or something else?
  let n = 0, personal = 0;
  for await (const [name, e] of h.entries()) { n++; if (e.kind === 'directory' && PERSONAL.includes(name.toLowerCase())) personal++; if (n > 300) break; }
  const ours = await exists(h, MARKER);
  if (!ours && fresh) {
    if (/^onedrive\b/i.test(h.name) || personal >= 2) {
      if (!(await ask(`<b>“${esc(h.name)}” looks like your whole OneDrive.</b> Make or choose one folder just for reading checks, so this page can’t see anything else.`, 'Choose a different folder', 'Use it anyway'))) { }
      else return chooseFolder();
    }
    if (n > 0 && !(await ask(`<b>“${esc(h.name)}” already has other things in it.</b> Set up reading checks here anyway? It adds Students, Passages and Word lists folders, two master spreadsheets and a READ ME.`, 'Set up here', 'Choose another folder'))) return chooseFolder();
  }
  root = h;
  const job = busyStart(opts.demo ? 'Opening the sample data' : `Opening “${h.name}”`);
  let free = false;
  try {
    if (!ours) await setUp(h);
    job.step('Students.csv'); await loadStudents(!fresh);
    if (typeof loadLibrary === 'function') await loadLibrary();
    free = !ours && !opts.demo && typeof addFreeStart === 'function' && await addFreeStart();      // a new folder starts with the free passages (firstrun.js)
  } finally { job.done(); }
  // finish any move that stopped part-way (window closed), then move students marked as left before Archive existed
  let fixMsg = '';
  if (typeof finishJobs === 'function') { try { const r = await finishJobs(); fixMsg = jobsMessage(r);
    if (!r.failed.length && !r.waiting) await archiveOldLeavers(); if (r.done.length) await loadStudents(true); } catch (e) { console.warn(e); } }
  if (typeof refreshPages === 'function') { allData = null; refreshPages(); }
  if (opts.demo) { setFolder('demo', 'Sample data (demo)'); return; }      // the demo is never remembered
  try { await idbSet('root', h); } catch { }
  setFolder('ok', `Saving to “${h.name}”`);
  if (fixMsg) { folderMsg(fixMsg); return; }
  if (/Archive/.test($('#folderMsg').textContent)) return;      // archiveOldLeavers' message stays
  folderMsg(fresh ? (ours ? `✓ Connected to the existing reading checks in “${esc(h.name)}”.` : `✓ Set up “${esc(h.name)}” for reading checks.${free ? ' The 23 free passages are in it.' : ''} Next, add your students.`) : '');
  if (fresh) setTimeout(() => { if (/^✓/.test($('#folderMsg').textContent)) folderMsg(''); }, 6000);
}
async function setUp(h) {
  await writeFile(h, MARKER, JSON.stringify({ app: 'Running Record Tracker · Reading check', version: 1, created: new Date().toISOString() }, null, 2));
  await h.getDirectoryHandle(STUDENTS, { create: true });
  for (const d of ['Passages', 'Word lists']) await h.getDirectoryHandle(d, { create: true });
  if (!(await exists(h, STU_FILE))) await writeFile(h, STU_FILE, csvFile([STU_HEAD]));
  await writeFile(h, 'READ ME.txt', [
    'Reading checks', '==============', '',
    'Made by the Reading check page (Running Record Tracker). Everything stays in this folder.', '',
    'Students.csv   the student list (First name, Surname, Class, School year K-6, Groups, Active Y/N, and Finished = the date a child finished the program; separate several groups with ;). Edit it in Excel or Google Sheets.', '',
    'Passages/<title>.txt     one reading passage per file. Optional first line "Level: Year 2-3", then a blank line, then the text.',
    'Word lists/<name>.txt    one word list per file (e.g. sight words). Optional first line "Colour: #1d4ed8", then the words.',
    '                         Edit these in Notepad or TextEdit, or with "+ Passages" on the page.', '',
    'Students/<name>/', '  <name> - readings.csv          one row per reading. You can edit this in Excel or Google Sheets.',
    '                                 When a passage moves on the difficulty ladder, its readings move too ("Difficulty when read" keeps the',
    '                                 first number), unless you chose to keep them ("Follows ladder" = No).',
    '  <date> (T<term> W<week>) - <passage>/   one folder per reading, holding:',
    '    <name> - <date> (T<term> W<week>) - <passage>.mp3           the recording',
    '    <name> - <date> (T<term> W<week>) - <passage> - sheet.pdf   the marked sheet',
    '  <name> - <date> (T<term> W<week>) - <passage> - words.csv   every word and how it was read', '',
    'Dates in file names are year-month-day so each student\'s files list in order.', '',
    'Master - all readings.csv          every reading of every student (rebuilt by the page: do not edit)',
    'Master - latest per student.csv    one row per student: latest, first and change (rebuilt: do not edit)', '',
    'To fix a reading, edit the student\'s own readings file, then press "Rebuild masters" on the page.',
    'Close a student\'s readings file in Excel before recording them, or the page can\'t add to it.', '',
    'These files contain student recordings and results. Keep this folder in department-approved storage and only share it with staff who need it.'
  ].join('\r\n'));
  await rebuildMasters();
}
async function restoreFolder() {
  if (!('showDirectoryPicker' in window)) return;
  let h; try { h = await idbGet('root'); } catch { return; } if (!h) return;
  const p = await h.queryPermission({ mode: 'readwrite' });
  if (p === 'granted') await useFolder(h, false);
  else { pendingRoot = h; setFolder('wait', `“${h.name}” needs one click to reconnect`); }
}
$('#btnFolder').onclick = async () => {
  if (pendingRoot) { const p = await pendingRoot.requestPermission({ mode: 'readwrite' }); if (p === 'granted') { const h = pendingRoot; pendingRoot = null; await useFolder(h, false); if (res) saveSoon(0); } return; }
  chooseFolder();
};
restoreFolder();
window.__useFolder = h => useFolder(h, true);   // for testing
$('#btnDisconnect').onclick = disconnect;

/* ---------- the student list: Students.csv in the folder ---------- */
// School year: K, 1, 2 … 6 — the year the student is in now (change it any time: repeating, skipping, a new year).
//   Each reading saves the school year at the time, so later changes never alter past readings or their baselines.
// Groups: any number per student, separated by ; (e.g. "Reading group A; EAL/D"). Used for the summaries.
let archivedCount = 0;
const STU_FILE = 'Students.csv', STU_HEAD = ['First name', 'Surname', 'Class', 'School year', 'Groups', 'Active (Y/N)'];
// "Year 2", "yr2", "2" → "2"; "Kindergarten", "Kindy", "K" → "K"; anything else is kept as typed
const normYear = v => { const t = String(v || '').trim(); if (!t) return ''; if (/^(k|kindy|kinder|kindergarten)$/i.test(t)) return 'K';
  const m = /^(?:year|yr|y)?\s*(\d{1,2})$/i.exec(t); return m ? String(+m[1]) : t; };
const yearIndex = v => { const t = normYear(v); return t === 'K' ? 0 : /^\d+$/.test(t) ? +t : null; };
const YEAR_OPTS = ['', 'K', '1', '2', '3', '4', '5', '6'];
const stuCols = head => { const h = head.map(x => x.trim().toLowerCase()), col = k => h.findIndex(x => x.startsWith(k));
  return { f: col('first'), l: col('surname') >= 0 ? col('surname') : col('last'), c: col('class'), y: h.indexOf('year group'), s: h.indexOf('school year'), g: col('group'), a: col('active'), fin: col('finished'), arc: col('archived'), id: h.findIndex(x => x === 'student id' || x === 'id') }; };
const splitGroups = v => String(v || '').split(/[;|]/).map(x => x.trim()).filter(Boolean);
async function readRoster() {
  const rows = parseCsv(await readText(root, STU_FILE) || '');
  if (!rows.length) return [];
  const { f, l, c, s, g, a, fin, arc, id } = stuCols(rows[0]);
  return rows.slice(1).map(x => ({ first: (x[f] || '').trim(), last: (x[l] || '').trim(), cls: (x[c] || '').trim(),
      year: s < 0 ? '' : normYear(x[s]), groups: g < 0 ? [] : splitGroups(x[g]), active: a < 0 || !/^n/i.test((x[a] || '').trim()),
      finished: fin < 0 ? '' : (x[fin] || '').trim(), archived: arc < 0 ? '' : (x[arc] || '').trim(), id: id < 0 ? '' : (x[id] || '').trim() }))      // Archived: the date they were archived (20 Dec 2026)      // Finished: the date a child finished the program (9 Dec 2026), blank = still in it
    .filter(x => x.first || x.last).map(x => ({ ...x, name: safeName(`${x.first} ${x.last}`) }));
}
// older Students.csv files get a Groups column (blank) before Active; every other column is kept.
// A "Year group" column added by an earlier trial version (guessed from the class) is taken out.
async function upgradeRoster() {
  let rows = parseCsv(await readText(root, STU_FILE) || ''); if (!rows.length) return;
  let k = stuCols(rows[0]); if (k.g >= 0 && k.s >= 0 && k.y < 0) return;
  if (k.y >= 0) { const y = k.y; rows = rows.map(r => r.filter((_, i) => i !== y)); k = stuCols(rows[0]); }
  const insert = (name, at) => { rows = rows.map((r, i) => { const x = [...r]; while (x.length < at) x.push(''); x.splice(at, 0, i === 0 ? name : ''); return x; }); k = stuCols(rows[0]); };
  if (k.g < 0) insert('Groups', k.a >= 0 ? k.a : rows[0].length);
  if (k.s < 0) insert('School year', k.g);
  await writeFile(root, STU_FILE, csvFile(rows));
}
async function loadStudents(quiet) {
  if (!root) return;
  if (!(await exists(root, STU_FILE))) await writeFile(root, STU_FILE, csvFile([STU_HEAD]));
  try { await upgradeRoster(); } catch { }
  let all; try { all = await readRoster(); } catch (e) { folderMsg('Couldn’t read Students.csv. Is it open in Excel? Close it and press Reload.'); return; }
  const act = all.filter(x => x.active), seen = {}, dup = new Set(); archivedCount = all.length - act.length;
  for (const x of act) { const k = x.name.toLowerCase(); if (seen[k]) dup.add(x.name); seen[k] = 1; }
  roster = act.filter(x => !dup.has(x.name)); rosterSample = false; if (typeof loadGroupNames === 'function') await loadGroupNames(); await loadLastRead(); renderStudents();
  // a folder for every current student, ready for their recordings
  const sd = await root.getDirectoryHandle(STUDENTS, { create: true });
  for (const x of roster) await sd.getDirectoryHandle(x.name, { create: true });
  if (dup.size) folderMsg(`Two students share the name ${[...dup].map(esc).join(', ')}. Make the names different in Students.csv (e.g. add a middle initial), then press Reload in ＋ Students. They’re left out of the list until then.`);
  else if (!roster.length && !quiet) folderMsg('No students yet. <button class="linkbtn" onclick="openStudents()">Add your students</button> to get started.');
  $('#dsInfo').textContent = `${roster.length} current student${roster.length === 1 ? '' : 's'}${all.length > act.length ? `, ${all.length - act.length} archived` : ''}, in ${new Set(roster.map(x => x.cls)).size} class${new Set(roster.map(x => x.cls)).size === 1 ? '' : 'es'}.`;
}
// last reading date per student, from the master the page rebuilds after every save
async function loadLastRead() {
  lastRead = {};
  try {
    const rows = parseCsv(await readText(root, 'Master - latest per student.csv') || ''); if (rows.length < 2) return;
    const s = rows[0].indexOf('Student'), d = rows[0].indexOf('Latest date');
    for (const x of rows.slice(1)) { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(x[d] || ''); if (m) lastRead[x[s]] = new Date(+m[3], m[2] - 1, +m[1]); }
  } catch { }
}
// "Ava Thompson", "Thompson, Ava", or First ⇥ Surname pasted from a spreadsheet
function parseNames(text) {
  return text.split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(x => {
    let first, last;
    if (x.includes('\t')) { const c = x.split('\t').map(y => y.trim()); [first, last] = c; }
    else if (x.includes(',')) { const c = x.split(',').map(y => y.trim()); [last, first] = c; }
    else { const w = x.split(/\s+/); last = w.length > 1 ? w.pop() : ''; first = w.join(' '); }
    return { first: first || '', last: last || '' };
  }).filter(x => x.first && !/^(first|given)/i.test(x.first));
}
// One Students window with tabs (15 Dec 2026, Ev): Add students · Import a class list · School years & groups · Students who have left
let stuTab = 'add';
function showStuTab(t) {
  stuTab = t;
  for (const b of document.querySelectorAll('#dlgStudents [data-stab]')) b.setAttribute('aria-selected', String(b.dataset.stab === t));
  for (const p of document.querySelectorAll('#dlgStudents [data-spanel]')) p.hidden = p.dataset.spanel !== t;
  if (t === 'add') $('#dsAdd').hidden = !root;
  if (t === 'import' && typeof resetImport === 'function') resetImport();
}
$('#dlgStudents .tabs').addEventListener('click', e => { const b = e.target.closest('[data-stab]'); if (b && !b.hidden) showStuTab(b.dataset.stab); });
function openStudents(tab = 'add') {
  $('#dsAdd').hidden = !root;
  if (!root) $('#dsInfo').innerHTML = 'Connect a folder first (📁 Connect folder at the top). Until then the list holds made-up sample students.';
  $('#classList').innerHTML = [...new Set(roster.map(x => x.cls))].map(c => `<option value="${esc(c)}">`).join('');
  groupPicker($('#newGroups'), 'new', pickerGroups('new'));
  renderYG(); renderLeft();
  for (const b of document.querySelectorAll('#dlgStudents [data-stab="import"], #dlgStudents [data-stab="edit"]')) b.hidden = !root;
  showStuTab(!root ? 'add' : tab);
  if (!$('#dlgStudents').open) $('#dlgStudents').showModal();
}
// mark a student as left (Active N) or back (Y); their files are untouched
async function setActive(name, on) {
  await upgradeRoster();
  const rows = parseCsv(await readText(root, STU_FILE) || ''), k = stuCols(rows[0]); let hit = 0;
  for (const r of rows.slice(1)) if (safeName(`${(r[k.f] || '').trim()} ${(r[k.l] || '').trim()}`) === name) { while (r.length < rows[0].length) r.push(''); if (k.a >= 0) r[k.a] = on ? 'Y' : 'N'; hit++; }
  if (!hit) throw new Error('not found');
  await writeFile(root, STU_FILE, csvFile(rows)); await loadStudents(true);
}
// delete a student completely: their row and their folder (recordings, sheets, readings, word lists)
async function deleteStudent(name) {
  const rows = parseCsv(await readText(root, STU_FILE) || ''), k = stuCols(rows[0]);
  await writeFile(root, STU_FILE, csvFile([rows[0], ...rows.slice(1).filter(r => safeName(`${(r[k.f] || '').trim()} ${(r[k.l] || '').trim()}`) !== name)]));
  let left = false;
  try { await (await root.getDirectoryHandle(STUDENTS)).removeEntry(safeName(name), { recursive: true }); } catch (e) { if (e.name !== 'NotFoundError') { console.warn(e); left = true; } }
  await rebuildMasters(); await loadStudents(true);
  return left;      // true: off the list, but their folder (a file in it open?) is still there
}
async function renderLeft() {
  const n = root ? archivedCount : 0;
  $('#dsLeftT').hidden = !n; $('#dsLeftT').textContent = `Archived (${n})`;
  if (!n && stuTab === 'left') showStuTab('edit');
  if (n) { $('#dsLeft').innerHTML = '<p class="note">Loading…</p>'; try { $('#dsLeft').innerHTML = await archivedHtml(); } catch (e) { console.warn(e); } }
}
const allGroups = () => [...new Set(roster.flatMap(x => x.groups || []))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
// a small table to set each student's school year and groups without opening Excel; each change saves straight away
function renderYG() {
  $('#dsEditMsg').textContent = '';
  const list = [...roster].sort((a, b) => (a.cls || '').localeCompare(b.cls || '', 'en', { numeric: true }) || a.name.localeCompare(b.name));
  const yrSel = (v, nm) => `<select class="ygS" aria-label="School year for ${esc(nm)}">${[...new Set([...YEAR_OPTS, v])].map(o => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${o === '' ? '–' : o === 'K' ? 'K' : 'Year ' + esc(o)}</option>`).join('')}</select>`;
  $('#dsEdit').innerHTML = `<table class="yg"><thead><tr><th>Student</th><th>Class</th><th>School year</th><th>Student ID <span class="note">(optional)</span></th><th>Groups</th></tr></thead><tbody>${list.map(x =>
    `<tr data-n="${esc(x.name)}"><td>${esc(x.name)}</td><td>${esc(x.cls)}</td><td>${yrSel(x.year || '', x.name)}</td><td><input class="ygId" value="${esc(x.id || '')}" inputmode="numeric" aria-label="Student ID for ${esc(x.name)}" size="8"></td><td><div class="ygG"></div></td></tr>`).join('')}</tbody></table>`;
  groupManager($('#dsGroups'));
  for (const tr of document.querySelectorAll('#dsEdit tr[data-n]')) { const nm = tr.dataset.n, st = roster.find(x => x.name === nm);
    groupPicker(tr.querySelector('.ygG'), 'yg:' + nm, st.groups || [], g => saveYG(nm, { groups: g })); }
}
async function saveYG(name, change) {
  $('#dsEditMsg').textContent = 'Saving…';
  try { await editStudents(r => r.name.toLowerCase() === name.toLowerCase() ? change : null); $('#dsEditMsg').textContent = `✓ Saved ${name}`; }
  catch (e) { console.warn(e); await loadStudents(true); renderYG(); $('#dsEditMsg').textContent = `⚠ Not saved: ${name}’s change was undone. Close Students.csv in Excel, then make the change again.`; }
}
$('#dsEdit').addEventListener('change', e => {
  if (e.target.classList.contains('ygS')) saveYG(e.target.closest('tr').dataset.n, { year: e.target.value });
  if (e.target.classList.contains('ygId')) { const nm = e.target.closest('tr').dataset.n, v = e.target.value.trim(), other = v && roster.find(x => x.id === v && x.name !== nm);
    if (other) { $('#dsEditMsg').textContent = `⚠ Not saved: ${other.name} already has Student ID ${v}.`; e.target.value = roster.find(x => x.name === nm).id || ''; return; }
    saveYG(nm, { id: v }); }
});

window.openStudents = openStudents;
$('#btnStudents').onclick = openStudents;
$('#btnCloseStudents').onclick = () => $('#dlgStudents').close();
$('#newNames').addEventListener('input', () => {
  const n = parseNames($('#newNames').value);
  $('#namesPreview').textContent = n.length ? `${n.length} student${n.length === 1 ? '' : 's'}: ${n.slice(0, 6).map(x => `${x.first} ${x.last}`.trim()).join(', ')}${n.length > 6 ? '…' : ''}` : '';
  $('#btnAddStudents').disabled = !n.length;
});
async function addStudents(list, cls, grp = [], yr = '') {
  try { await upgradeRoster(); } catch { }
  const rows = parseCsv(await readText(root, STU_FILE) || ''); const out = rows.length ? rows : [STU_HEAD];
  const k = stuCols(out[0]), w = out[0].length;
  const have = new Set((await readRoster()).map(x => x.name.toLowerCase())); let added = 0;
  for (const x of list) {
    const nm = safeName(`${x.first} ${x.last}`); if (have.has(nm.toLowerCase())) continue; have.add(nm.toLowerCase());
    const row = Array(w).fill(''), c = x.cls || cls;
    row[k.f] = x.first; row[k.l] = x.last; if (k.c >= 0) row[k.c] = c; if (k.s >= 0) row[k.s] = normYear(x.year || yr);
    if (k.g >= 0) row[k.g] = (x.groups || grp || []).join('; '); if (k.a >= 0) row[k.a] = 'Y';
    out.push(row); added++;
  }
  await writeFile(root, STU_FILE, csvFile(out));
  await loadStudents(true);
  return added;
}
$('#btnAddStudents').onclick = async () => {
  const cls = $('#newClass').value.trim();
  if (!cls) { $('#newClass').focus(); $('#namesPreview').textContent = 'Type the class first.'; return; }
  try {
    const n = await addStudents(parseNames($('#newNames').value), cls, pickerGroups('new'), $('#newYear').value);
    $('#newNames').value = ''; $('#btnAddStudents').disabled = true; groupPicker($('#newGroups'), 'new', []); $('#namesPreview').textContent = `✓ Added ${n} student${n === 1 ? '' : 's'} to ${cls}, each with their own folder.`;
  } catch (e) { $('#namesPreview').textContent = 'Couldn’t add them. Is Students.csv open in Excel? Close it and try again.'; }
};
$('#btnSampleStudents').onclick = async () => {
  try { const n = await addStudents(CLASSES.flatMap(c => c.students.map(nm => { const w = nm.split(' '); return { first: w[0], last: w.slice(1).join(' '), cls: c.name }; })), ''); $('#namesPreview').textContent = `✓ Added ${n} sample students.`; }
  catch { $('#namesPreview').textContent = 'Couldn’t add them. Is Students.csv open in Excel?'; }
};
$('#btnReloadStudents').onclick = async () => { await loadStudents(); $('#namesPreview').textContent = '✓ Reloaded.'; };
addEventListener('focus', () => { if (root && (t0 === null || tEnd !== null)) loadStudents(true); });   // picks up edits made in Excel

/* ---------- Open folder: what's in it, with open and play buttons ---------- */
async function openFolder() {
  if (!root) return;
  const kids = []; let sd = null; try { sd = await root.getDirectoryHandle(STUDENTS); } catch { }
  if (sd) for await (const [n, e] of sd.entries()) if (e.kind === 'directory') {
    const files = [];
    for await (const [fn, fe] of e.entries()) {
      if (fe.kind === 'file') files.push(fn);
      else for await (const [gn, ge] of fe.entries()) if (ge.kind === 'file') files.push(fn + '/' + gn);
    }
    kids.push({ n, files: files.sort() });
  }
  kids.sort((a, b) => a.n.localeCompare(b.n));
  const top = []; for await (const [n, e] of root.entries()) if (e.kind === 'file' && n !== MARKER) top.push(n);
  const btn = (path, fn) => /\.(mp3|webm|m4a)$/i.test(fn) ? `<button class="btn" data-play="${esc(path)}">▶ Play</button>`
    : /\.(html|pdf)$/i.test(fn) ? `<button class="btn" data-open="${esc(path)}">Open</button>` : `<button class="btn" data-copy="${esc(path)}">⬇ Copy</button>`;
  $('#dfT').textContent = `Folder: ${root.name}`;
  $('#dfBody').innerHTML = `<div class="ftree">${top.sort().map(f => `<div class="f"><span>${esc(f)}</span>${btn(f, f)}</div>`).join('')}
    <details open><summary>Students (${kids.length})</summary>${kids.map(k => `<details><summary>${esc(k.n)} <span class="note">(${k.files.filter(f => /\.(mp3|webm|m4a)$/i.test(f)).length} recordings)</span></summary>
      ${k.files.length ? k.files.map(f => `<div class="f"><span>${esc(f.includes('/') ? '📂 ' + f.split('/')[0] + ' › ' + fileKind(f) : f)}</span>${btn(STUDENTS + '/' + k.n + '/' + f, f)}</div>`).join('') : '<div class="f note">Nothing yet</div>'}</details>`).join('')}</details></div>`;
  $('#dfPlayer').hidden = true; $('#dlgFolder').showModal();
}
const fileKind = f => /\.(mp3|webm|m4a|wav)$/i.test(f) ? 'Recording' : /sheet\.pdf$/i.test(f) ? 'Marked sheet (PDF)' : /sheet\.html$/i.test(f) ? 'Marked sheet' : /words\.csv$/i.test(f) ? 'Word by word (CSV)' : f.split('/').pop();
async function dirExists(d, n) { try { await d.getDirectoryHandle(n); return true; } catch { return false; } }
async function fileAt(path) { const parts = path.split('/'); let d = root; for (const x of parts.slice(0, -1)) d = await d.getDirectoryHandle(x); return (await d.getFileHandle(parts.at(-1))).getFile(); }
$('#dfBody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const path = b.dataset.play || b.dataset.open || b.dataset.copy, f = await fileAt(path);
  if (b.dataset.play) { const pl = $('#dfPlayer'); pl.hidden = false; pl.src = URL.createObjectURL(f); pl.play(); }
  else if (b.dataset.open) window.open(URL.createObjectURL(/\.pdf$/i.test(path) ? new Blob([f], { type: 'application/pdf' }) : new Blob([await f.text()], { type: 'text/html' })), '_blank');
  else download(f, f.name);
});
$('#btnOpenFolder').onclick = openFolder;
$('#btnCloseFolder').onclick = () => { $('#dfPlayer').pause(); $('#dlgFolder').close(); };

// CSV with a byte-order mark so Excel reads names and dates correctly
const csvFile = rows => '\ufeff' + csv(rows);
function parseCsv(text) {
  text = (text || '').replace(/^\ufeff/, ''); const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c !== ''));
}
async function ensureMp3(r) {
  if (r.mp3 || !r.audio || typeof lamejs === 'undefined') return r.mp3;
  const { samples, rate } = await decodeToMono(r.audio);
  const tags = { TIT2: baseName(r), TPE1: r.student, TALB: 'Reading checks', TYER: String(r.when.getFullYear()),
    COMM: `Recorded ${r.when.toLocaleDateString('en-AU')} (Term ${r.term} Week ${r.week}), ${r.passage.title} (${r.passage.level})`, USLT: r.passage.text };
  r.mp3 = new Blob([id3Tag(tags), ...(await encodeMp3(samples, rate))], { type: 'audio/mpeg' });
  if (r === res) mp3Blob = r.mp3;
  return r.mp3;
}
function sheetPage(r) {
  const css = [...document.styleSheets].map(sh => { try { return [...sh.cssRules].map(r => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
  return `<!DOCTYPE html><html lang="en-AU"><head><meta charset="utf-8"><title>${esc(baseName(r))}</title><style>${css}
:root{color-scheme:light}body{background:#fff;margin:20px}#sheetPrint{display:block!important}</style></head>
<body><div id="sheetPrint" style="zoom:${Math.min(1, 760 / (r.sheetW || 800))}">${r.sheet}</div></body></html>`;
}
let saving = null, saveTimer = 0, saveNext = null;
function saveSoon(ms = 1200) { if (!root || !res) return; const r = res; r.dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(() => saveReading(r), ms); }
// The saving window: shown for the first save after Finish (the slow one: MP3 and PDF); later saves show in the result popup.
const SAVE_STEPS = ['The recording (MP3)', 'The marked sheet (PDF)', 'The word file', 'The readings spreadsheet', 'The master spreadsheets'];
function saveProgress(r, k, show) {
  if (show && !$('#dlgSaving').open) {
    $('#dsvT').textContent = `Saving ${r.student}’s reading`; $('#dsvErr').innerHTML = ''; $('#dsvClose').hidden = true;
    $('#dsvSteps').innerHTML = SAVE_STEPS.map(t => `<li>${t}</li>`).join(''); $('#dlgSaving').showModal();
  }
  if ($('#dlgSaving').open) {
    [...$('#dsvSteps').children].forEach((li, j) => li.className = j < k ? 'ok' : j === k ? 'on' : '');
    $('#dsvBar').value = k / SAVE_STEPS.length;
  }
  if (r === res && k < SAVE_STEPS.length) { $('#savedMsg').className = 'saved'; $('#savedMsg').textContent = `Saving… ${SAVE_STEPS[k].toLowerCase()}`; }
}
async function saveReading(r, opts = {}) {
  if (!root || !r || deletedReadings.has(r.id)) return;
  if (saving) { r.dirty = true; if (saving !== r || !saveNext) saveNext = r; return; }     // save it again straight after this one
  const t0s = performance.now(); let step = '';
  saving = r; r.dirty = false;      // a change made while this runs marks it dirty again
  try {
    if (r === res) syncRes();
    saveProgress(r, 0, opts.show);
    step = 'the student folder';
    const sDir = await (await root.getDirectoryHandle(STUDENTS, { create: true })).getDirectoryHandle(safeName(r.student), { create: true });
    if (!r.base) {      // a folder for this reading, named once; (2), (3)… if that day already has one for this passage
      const stem = stemName(r), folder = stem.slice(safeName(r.student).length + 3);
      let b = stem, f = folder, k = 2;
      while (await dirExists(sDir, f) || await exists(sDir, b + '.mp3')) { b = `${stem} (${k})`; f = `${folder} (${k})`; k++; }
      r.base = b; r.dir = f;
    }
    const rDir = r.dir ? await sDir.getDirectoryHandle(r.dir, { create: true }) : sDir;
    const rel = f => (r.dir ? r.dir + '/' : '') + f;
    if (r.audio && r.mp3Saved !== (r.audioRev || 1)) { step = 'the recording'; const rev = r.audioRev || 1, mp3 = await ensureMp3(r); r.audioFile = r.base + (mp3 ? '.mp3' : r.audio.type.includes('mp4') ? '.m4a' : '.webm'); await writeFile(rDir, r.audioFile, mp3 || r.audio); r.mp3Saved = rev; }      // audioRev goes up when the recording is trimmed
    saveProgress(r, 1, false);
    step = 'the marked sheet';
    let pdf = null; try { pdf = await sheetPdf(r); } catch (e) { console.warn('PDF', e); }
    if (pdf) await writeFile(rDir, r.base + ' - sheet.pdf', pdf);
    else await writeFile(rDir, r.base + ' - sheet.html', sheetPage(r));      // fallback if the PDF tools can't load
    saveProgress(r, 2, false);
    step = 'the word file'; await writeFile(rDir, r.base + ' - words.csv', csvFile([r.words.head, ...r.words.rows]));
    if (r.q && r.q.skipped) { try { await rDir.removeEntry(r.base + ' - questions.csv'); } catch { } }      // skipped after all: no stale answers
    if (r.q && r.q.items) { step = 'the questions file'; await writeFile(rDir, r.base + ' - questions.csv', csvFile([['Type', 'Question', 'Expected answer', 'Result', 'Score'],
      ...r.q.items.map(x => [x.type, x.q, x.a, x.score === 1 ? 'Correct' : x.score === 0.5 ? 'Half' : 'Incorrect', x.score])])); }
    saveProgress(r, 3, false);
    step = `${r.student} - readings.csv`;
    const fname = `${safeName(r.student)} - readings.csv`;
    await oneAtATime('readings:' + safeName(r.student).toLowerCase(), async () => {
    if (deletedReadings.has(r.id)) return;      // deleted while this save was waiting
    const old = parseCsv(await readText(sDir, fname) || '');
    const head = ['Reading ID', ...r.columns.map(c => c[0]), 'Recording'];
    const mine = [r.id, ...r.columns.map(c => c[1]), r.audio ? rel(r.audioFile || r.base + '.mp3') : ''];
    let rows;
    if (old.length) {   // keep the teacher's own edits and column order; replace just this reading's row
      const oh = old[0], body = old.slice(1).filter(x => x[0] !== r.id), prev = old.slice(1).find(x => x[0] === r.id);
      // columns the app doesn't write (the teacher's own, Follows ladder, Difficulty when read) keep their values;
      // a reading kept at its own difficulty when its passage moved keeps that number (Ev, 11 Dec 2026)
      // once saved, the passage columns belong to the file: a move on the ladder or a rename may have changed them since
      const fromFile = /^(Passage|Level|Difficulty \(1-100\)|Level number)$/;
      const aligned = oh.map((hc, j) => { const k = head.indexOf(hc); return prev && (k < 0 || fromFile.test(hc)) ? prev[j] ?? '' : k >= 0 ? mine[k] : ''; });
      const extra = head.filter(hc => !oh.includes(hc));
      rows = [[...oh, ...extra], ...body.map(x => [...x, ...extra.map(() => '')]), [...aligned, ...extra.map(hc => mine[head.indexOf(hc)])]];
    } else rows = [head, mine];
    await writeFile(sDir, fname, csvFile(rows));
    });
    saveProgress(r, 4, false);
    step = 'the master spreadsheets'; await rebuildMasters();
    saveProgress(r, 5, false);
    const secs = ((performance.now() - t0s) / 1000).toFixed(1);
    $('#savedMsg').className = 'saved';
    if (r === res) $('#savedMsg').textContent = `✓ Saved to ${root.name} › Students › ${safeName(r.student)} › ${r.dir || ''} (${secs} s)`;
    r.savedOk = true; r.saveErr = false; lastSavedAt = new Date(); renderSession();
    if (typeof refreshWordFile === 'function') refreshWordFile(r.student);      // known words come from the readings
    if ($('#dlgSaving').open) { $('#dsvT').textContent = `✓ Saved ${r.student}’s reading`; setTimeout(() => $('#dlgSaving').open && $('#dlgSaving').close(), 700); }
  } catch (e) {
    console.warn(e);
    r.saveErr = true; $('#savedMsg').className = 'saved err';
    $('#savedMsg').innerHTML = `Couldn’t save ${esc(step)}${/readings\.csv|master/.test(step) ? ' — is it open in Excel? Close it and' : '.'} <button class="linkbtn" id="btnRetrySave">try again</button>. The reading is safe on this page until you close it.`;
    $('#btnRetrySave').onclick = () => saveReading(r);
    if ($('#dlgSaving').open) {
      $('#dsvT').textContent = 'Not saved yet'; $('#dsvClose').hidden = false;
      $('#dsvErr').innerHTML = `Couldn’t save ${esc(step)}${/readings\.csv|master/.test(step) ? '. Is it open in Excel? Close it.' : '.'} It will try again in a few seconds, and the reading is safe on this page until you close it.`;
    }
    clearTimeout(saveTimer); saveTimer = setTimeout(() => saveReading(r), 8000);
  } finally {
    saving = null;
    if (saveNext) { const n = saveNext; saveNext = null; clearTimeout(saveTimer); saveTimer = setTimeout(() => saveReading(n), 300); }
  }
}
// The masters are rebuilt from every student's readings file, so they never lose anything.
async function rebuildMasters() {
  if (!root) return;
  let sd; try { sd = await root.getDirectoryHandle(STUDENTS); } catch { return; }
  const all = [], ds = []; let head = null;
  for await (const [name, e] of sd.entries()) if (e.kind === 'directory') ds.push([name, e]);
  const job = busyStart('Updating the master spreadsheets', ds.length);
  try { for (const [name, e] of ds) {
    job.step(`${name} - readings.csv`);
    const rows = parseCsv(await readText(e, `${name} - readings.csv`) || ''); if (rows.length < 2) continue;
    if (!head) head = rows[0];
    for (const x of rows.slice(1)) { const o = {}; rows[0].forEach((h, k) => o[h] = x[k] ?? ''); all.push(o); }
  } } finally { job.done(); }
  if (!head) {      // no readings left anywhere (e.g. the only reading was redone or deleted): the latest file must empty too (15 Dec 2026)
    await writeFile(root, 'Master - all readings.csv', csvFile([['(No readings yet)']]));
    await writeFile(root, 'Master - latest per student.csv', csvFile([['Student', 'Class (latest)', 'Readings', 'Latest date']]));
    await loadLastRead(); renderStudents(); return;
  }
  const cols = [...new Set([...head, ...all.flatMap(o => Object.keys(o))])];
  const dkey = o => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(o.Date || ''); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : (o.Date || ''); };
  all.sort((a, b) => dkey(a).localeCompare(dkey(b)) || (a.Student || '').localeCompare(b.Student || ''));
  await writeFile(root, 'Master - all readings.csv', csvFile([cols, ...all.map(o => cols.map(c => o[c] ?? ''))]));
  const by = {}; for (const o of all) (by[o.Student] = by[o.Student] || []).push(o);
  const num = v => { const f = parseFloat(v); return isFinite(f) ? f : null; };
  const diff = (a, b) => a == null || b == null ? '' : Math.round((a - b) * 10) / 10;
  const lh = ['Student', 'Class (latest)', 'Readings', 'Latest date', 'Latest term', 'Latest week', 'Latest passage', 'Latest level', 'Latest difficulty (1-100)', 'Latest accuracy %', 'Latest band', 'Latest WCPM', 'Latest expression (1-4)',
    'First date', 'First accuracy %', 'First WCPM', 'Accuracy change', 'WCPM change'];
  const latest = Object.keys(by).sort().map(n => {
    const l = by[n], f = l[0], z = l[l.length - 1];
    return [n, z.Class, l.length, z.Date, z.Term, z.Week, z.Passage, z.Level, z['Difficulty (1-100)'] || z['Level number'] || '', z['Accuracy %'], z.Band, z.WCPM, z['Expression (1-4)'],
      f.Date, f['Accuracy %'], f.WCPM, diff(num(z['Accuracy %']), num(f['Accuracy %'])), diff(num(z.WCPM), num(f.WCPM))];
  });
  await writeFile(root, 'Master - latest per student.csv', csvFile([lh, ...latest]));
  // the student list's "(25 Nov)" dates come from this file: read them again (15 Dec 2026: the demo builds its masters
  // after the student list has loaded, so every child showed "never"; deleting a reading also changes a child's date)
  await loadLastRead(); renderStudents();
}
