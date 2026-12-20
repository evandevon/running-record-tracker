/* Reading check · import.js — import a class list from any CSV.
   The teacher chooses which column is which; the app guesses from the headings first.
   Merging never deletes: a student already in Students.csv gets the new class, school year and any new groups;
   everyone else is added as active. Optional Student ID (20 Dec 2026): matched by ID first, then by name; a student
   matched by name gets their ID filled in; same ID with a different name is offered as a rename (renameStudent, a job);
   same name with a different ID is left alone for the teacher to check. Loaded in order by assess/index.html (after summary.js). */
const IMP_FIELDS = [
  ['first', 'First name', /^(first|given|preferred|forename)/],
  ['last', 'Surname', /^(surname|last|family)/],
  ['full', 'Full name (if one column)', /^(name|student|student name|full name|fullname)$/],
  ['cls', 'Class', /(class|roll|form|home ?group|homeroom)/],
  ['year', 'School year', /(year|grade|level|cohort)/],
  ['groups', 'Groups', /group/],
  ['sid', 'Student ID (optional)', /^(student ?id|id|srn|student ?(no\.?|number|num|#|code)|stu ?id|enrol\w* ?(no|number|id)?)$/],
];
// which column is which, from the headings (also used by the new school year guide)
function guessColumns(head) {
  const used = new Set(), map = {};
  for (const [k, , re] of IMP_FIELDS) { const i = head.findIndex((h, j) => !used.has(j) && re.test(h.trim().toLowerCase())); if (i >= 0) { map[k] = i; used.add(i); } }
  if (map.full != null && map.first != null && map.last != null) delete map.full;
  return map;
}
let imp = null;      // { name, head:[], rows:[[]], map:{field: colIndex} }

// CSV with commas, semicolons or tabs (whichever the first line uses most); quotes as in Excel
function parseAnyCsv(text) {
  text = String(text || '').replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] || '', d = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === d) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean));
}
// the Import tab of the Students window (15 Dec 2026: no longer a window of its own)
function openImport() {
  if (!root) { say('Connect a folder first: the class list is saved in it.'); return; }
  openStudents('import');
}
function resetImport() {
  imp = null; $('#diName').textContent = 'Nothing chosen yet.'; $('#diGo').hidden = $('#diStep3').hidden = true; $('#diMap').innerHTML = ''; $('#diPreview').innerHTML = ''; $('#diMsg').textContent = ''; $('#diGo').disabled = true; $('#diFile').value = '';
}
$('#diPick').onclick = () => $('#diFile').click();
$('#diFile').addEventListener('change', async () => {
  const f = $('#diFile').files[0]; if (!f) return;
  const rows = parseAnyCsv(await f.text());
  if (rows.length < 2) { $('#diMsg').textContent = 'That file has no rows to import. Is it a CSV with a heading row?'; return; }
  const head = rows[0], map = guessColumns(head);
  imp = { name: f.name, head, rows: rows.slice(1), map }; renOff = new Set();
  $('#diName').textContent = `${f.name} · ${imp.rows.length} rows`;
  renderImport();
});
function renderImport() {
  const { head, rows, map } = imp, eg = i => rows.find(r => r[i]) ? rows.find(r => r[i])[i] : '';
  $('#diMap').innerHTML = `<div class="step"><i>2</i><b>Check which column is which</b> <span class="note">(guessed from the headings)</span></div><div class="impGrid">${IMP_FIELDS.map(([k, label]) =>
    `<label class="fl">${label}<select data-f="${k}"><option value="">— not in this file —</option>${head.map((h, i) => `<option value="${i}"${map[k] === i ? ' selected' : ''}>${esc(h || 'Column ' + (i + 1))}${eg(i) ? ` (e.g. ${esc(eg(i).slice(0, 24))})` : ''}</option>`).join('')}</select></label>`).join('')}</div>`;
  previewImport();
}
let renOff = new Set();      // renames the teacher unticked
const renKeep = i => !renOff.has(i);
$('#diPreview').addEventListener('change', e => { const i = e.target.dataset.ren; if (i == null) return; e.target.checked ? renOff.delete(+i) : renOff.add(+i); const sc = $('#diPreview .tblWrap').scrollTop; previewImport(); $('#diPreview .tblWrap').scrollTop = sc; });
$('#diMap').addEventListener('change', e => { const k = e.target.dataset.f; if (!k) return; if (e.target.value === '') delete imp.map[k]; else imp.map[k] = +e.target.value; previewImport(); });
// one import row → { first, last, cls, year, groups }
function impRow(r, m = imp.map) {
  const v = k => m[k] == null ? '' : (r[m[k]] || '').trim();
  let first = v('first'), last = v('last');
  if ((!first || !last) && v('full')) {
    const f = v('full');
    if (f.includes(',')) { last = f.split(',')[0].trim(); first = f.split(',').slice(1).join(',').trim(); }
    else { const w = f.split(/\s+/); last = w.length > 1 ? w.pop() : ''; first = w.join(' '); }
  }
  return { first, last, cls: v('cls'), year: m.year == null ? null : normYear(v('year')), groups: m.groups == null ? null : splitGroups(v('groups')), sid: v('sid') };
}
function planImport() {
  const have = new Map(roster.map(x => [x.name.toLowerCase(), x])), byId = new Map(roster.filter(x => x.id).map(x => [x.id, x]));
  const plan = { add: [], upd: [], ren: [], clash: [], same: 0, skip: 0, seen: new Set() };
  for (const r of imp.rows) {
    const x = impRow(r); if (!x.first && !x.last) { plan.skip++; continue; }
    const key = safeName(`${x.first} ${x.last}`).toLowerCase(), idKey = x.sid ? 'id:' + x.sid : '';
    if (plan.seen.has(key) || (idKey && plan.seen.has(idKey))) { plan.skip++; continue; } plan.seen.add(key); if (idKey) plan.seen.add(idKey);
    let cur = x.sid && byId.get(x.sid), how = 'id';
    if (!cur) { cur = have.get(key); how = 'name'; }
    if (!cur) { plan.add.push(x); continue; }
    if (how === 'name' && x.sid && cur.id && cur.id !== x.sid) { plan.clash.push({ x, name: cur.name }); continue; }      // two children, one name?
    const ch = [];
    if (x.cls && x.cls !== cur.cls) ch.push(`class ${cur.cls || '–'} → ${x.cls}`);
    if (x.year && x.year !== cur.year) ch.push(`year ${cur.year || '–'} → ${x.year}`);
    const newG = (x.groups || []).filter(g => !(cur.groups || []).includes(g)); if (newG.length) ch.push(`+ ${newG.join(', ')}`);
    if (x.sid && !cur.id) ch.push(`ID ${x.sid}`);
    const to = safeName(`${x.first} ${x.last}`);
    if (how === 'id' && to !== cur.name) {
      const taken = to.toLowerCase() !== cur.name.toLowerCase() && have.has(to.toLowerCase());
      plan.ren.push({ x, name: cur.name, to, ch, taken });
    } else if (ch.length) plan.upd.push({ x, name: cur.name, ch }); else plan.same++;
  }
  return plan;
}
function previewImport() {
  const m = imp.map, ok = (m.first != null && m.last != null) || m.full != null;
  $('#diGo').disabled = !ok; $('#diGo').hidden = $('#diStep3').hidden = !ok;
  if (!ok) { $('#diPreview').innerHTML = '<p class="note warnTxt">Choose the name columns: First name and Surname, or one Full name column.</p>'; return; }
  const p = planImport();
  $('#diPreview').innerHTML = `<div class="impSum"><span class="add">＋ ${p.add.length} new</span><span class="upd">↻ ${p.upd.length} updated</span>${p.ren.length ? `<span class="upd">✎ ${p.ren.filter(u => !u.taken).length} to rename</span>` : ''}${p.clash.length ? `<span class="warnTxt">⚠ ${p.clash.length} to check</span>` : ''}<span>${p.same} already here, unchanged</span>${p.skip ? `<span>${p.skip} skipped (no name or a repeat)</span>` : ''}</div>`
    + `<div class="tblWrap" style="max-height:220px"><table class="yg"><thead><tr><th></th><th>Student</th><th>Class</th><th>School year</th><th>Groups</th></tr></thead><tbody>`
    + [...p.ren.map((u, i) => `<tr><td class="upd impKind">same ID</td><td colspan="4">${u.taken ? `⚠ ${esc(u.name)} has ID ${esc(u.x.sid)}, but this list calls them ${esc(u.to)}, and there’s already a student with that name. Left unchanged: check it.`
         : `<label class="impRen"><input type="checkbox" data-ren="${i}"${renKeep(i) ? ' checked' : ''}> Rename <b>${esc(u.name)}</b> to <b>${esc(u.to)}</b></label><div class="note">Same Student ID (${esc(u.x.sid)}). Their folder, files and readings are renamed too.${u.ch.length ? ' Also: ' + esc(u.ch.join(' · ')) : ''}</div>`}</td></tr>`),
       ...p.clash.map(u => `<tr><td class="warnTxt">check</td><td colspan="4">⚠ ${esc(u.name)} is already here with a different Student ID than ${esc(u.x.sid)}. Two children with one name? Left unchanged: rename one of them first.</td></tr>`),
       ...p.add.slice(0, 40).map(x => `<tr><td class="add">new</td><td>${esc(x.first)} ${esc(x.last)}</td><td>${esc(x.cls)}</td><td>${esc(x.year ?? '')}</td><td>${esc((x.groups || []).join('; '))}</td></tr>`),
       ...p.upd.slice(0, 40).map(u => `<tr><td class="upd">update</td><td>${esc(u.name)}</td><td colspan="3">${esc(u.ch.join(' · '))}</td></tr>`)].join('')
    + `</tbody></table></div>`;
  const nRen = p.ren.filter((u, i) => !u.taken && renKeep(i)).length, any = p.add.length || p.upd.length || p.ren.some(u => !u.taken);
  $('#diGo').textContent = any ? `Import: add ${p.add.length}, update ${p.upd.length + p.ren.filter(u => !u.taken).length}${nRen ? `, rename ${nRen}` : ''}` : 'Nothing to change: all already here';
  $('#diGo').disabled = !any;
}
$('#diGo').onclick = async () => {
  const p = planImport();
  try {
    await upgradeRoster();
    const rows = parseCsv(await readText(root, STU_FILE) || ''), out = rows.length ? rows : [STU_HEAD];
    let k = stuCols(out[0]);
    if (k.id < 0 && imp.map.sid != null) { out[0].push('Student ID'); k = stuCols(out[0]); }
    const w = out[0].length, nameOf = r => safeName(`${(r[k.f] || '').trim()} ${(r[k.l] || '').trim()}`).toLowerCase();
    const byName = new Map(out.slice(1).map(r => [nameOf(r), r]));
    const put = (row, x, withId) => { while (row.length < w) row.push('');
      if (x.cls && k.c >= 0) row[k.c] = x.cls;
      if (x.year && k.s >= 0) row[k.s] = x.year;
      if (x.groups && x.groups.length && k.g >= 0) row[k.g] = [...new Set([...splitGroups(row[k.g]), ...x.groups])].join('; ');
      if (withId && x.sid && k.id >= 0 && !row[k.id]) row[k.id] = x.sid; };
    let added = 0, updated = 0; const renames = [];
    for (const x of p.add) { const key = safeName(`${x.first} ${x.last}`).toLowerCase(); let row = byName.get(key);
      if (!row) { row = Array(w).fill(''); row[k.f] = x.first; row[k.l] = x.last; if (k.a >= 0) row[k.a] = 'Y'; out.push(row); byName.set(key, row); added++; }
      put(row, x, true); }
    for (const u of p.upd) { const row = byName.get(u.name.toLowerCase()); if (row) { put(row, u.x, true); updated++; } }
    p.ren.forEach((u, i) => { if (u.taken) return; const row = byName.get(u.name.toLowerCase()); if (!row) return; put(row, u.x, true); updated++;
      if (renKeep(i)) renames.push(u); });
    await writeFile(root, STU_FILE, csvFile(out)); await loadStudents(true);
    let renamed = 0; const renFail = [];
    for (const u of renames) { try { await renameStudent(u.name, u.x.first, u.x.last); renamed++; } catch (e) { console.warn(e); renFail.push(u.name); } }
    // done: the Import button goes, so nothing looks like it still needs pressing
    $('#diGo').hidden = $('#diStep3').hidden = true; $('#diGo').disabled = true; $('#diMap').innerHTML = ''; $('#diPreview').innerHTML = '';
    $('#diMsg').innerHTML = `<div class="diDone"><b>✓ Import finished</b><span>${[added ? `${added} new student${added === 1 ? '' : 's'} added, each with their own folder` : '', updated ? `${updated} updated` : '', renamed ? `${renamed} renamed` : ''].filter(Boolean).join(' · ') || 'No changes'}. Saved in Students.csv.${renFail.length ? ` ⚠ Couldn’t finish renaming ${renFail.map(esc).join(', ')} (is one of their files open?). It will finish next time this folder opens.` : ''}${p.clash.length ? ` ${p.clash.length} left unchanged to check (a name with a different Student ID).` : ''}</span><button class="btn" id="diSeeStu" type="button">See them on the Students page</button></div>`;
    $('#btnCloseStudents').focus();
    if (typeof refreshPages === 'function') refreshPages();
  } catch (e) { console.warn(e); $('#diMsg').textContent = 'Couldn’t save. Is Students.csv open in Excel? Close it and try again.'; }
};
$('#diMsg').addEventListener('click', e => { if (e.target.id === 'diSeeStu') { $('#dlgStudents').close(); showView('students'); } });
