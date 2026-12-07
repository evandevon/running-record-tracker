/* Reading check · import.js — import a class list from any CSV (Sentral, Compass, Excel…).
   The teacher chooses which column is which; the app guesses from the headings first.
   Merging never deletes: a student already in Students.csv (same name) gets the new class, school year
   and any new groups; everyone else is added as active. Loaded in order by assess/index.html (after summary.js). */
const IMP_FIELDS = [
  ['first', 'First name', /^(first|given|preferred|forename)/],
  ['last', 'Surname', /^(surname|last|family)/],
  ['full', 'Full name (if one column)', /^(name|student|student name|full name|fullname)$/],
  ['cls', 'Class', /(class|roll|form|home ?group|homeroom)/],
  ['year', 'School year', /(year|grade|level|cohort)/],
  ['groups', 'Groups', /group/],
];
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
function openImport() {
  if (!root) { say('Connect a folder first: the class list is saved in it.'); return; }
  imp = null; $('#diName').textContent = 'Nothing chosen yet.'; $('#diGo').hidden = $('#diStep3').hidden = true; $('#diMap').innerHTML = ''; $('#diPreview').innerHTML = ''; $('#diMsg').textContent = ''; $('#diGo').disabled = true; $('#diFile').value = ''; $('#diClose').textContent = 'Close'; $('#diClose').classList.remove('pri');
  $('#dlgImport').showModal();
}
$('#diPick').onclick = () => $('#diFile').click();
$('#diFile').addEventListener('change', async () => {
  const f = $('#diFile').files[0]; if (!f) return;
  const rows = parseAnyCsv(await f.text());
  if (rows.length < 2) { $('#diMsg').textContent = 'That file has no rows to import. Is it a CSV with a heading row?'; return; }
  const head = rows[0], used = new Set(), map = {};
  for (const [k, , re] of IMP_FIELDS) { const i = head.findIndex((h, j) => !used.has(j) && re.test(h.trim().toLowerCase())); if (i >= 0) { map[k] = i; used.add(i); } }
  if (map.full != null && map.first != null && map.last != null) delete map.full;
  imp = { name: f.name, head, rows: rows.slice(1), map };
  $('#diName').textContent = `${f.name} · ${imp.rows.length} rows`;
  renderImport();
});
function renderImport() {
  const { head, rows, map } = imp, eg = i => rows.find(r => r[i]) ? rows.find(r => r[i])[i] : '';
  $('#diMap').innerHTML = `<div class="step"><i>2</i><b>Check which column is which</b> <span class="note">(guessed from the headings)</span></div><div class="impGrid">${IMP_FIELDS.map(([k, label]) =>
    `<label class="fl">${label}<select data-f="${k}"><option value="">— not in this file —</option>${head.map((h, i) => `<option value="${i}"${map[k] === i ? ' selected' : ''}>${esc(h || 'Column ' + (i + 1))}${eg(i) ? ` (e.g. ${esc(eg(i).slice(0, 24))})` : ''}</option>`).join('')}</select></label>`).join('')}</div>`;
  previewImport();
}
$('#diMap').addEventListener('change', e => { const k = e.target.dataset.f; if (!k) return; if (e.target.value === '') delete imp.map[k]; else imp.map[k] = +e.target.value; previewImport(); });
// one import row → { first, last, cls, year, groups }
function impRow(r) {
  const m = imp.map, v = k => m[k] == null ? '' : (r[m[k]] || '').trim();
  let first = v('first'), last = v('last');
  if ((!first || !last) && v('full')) {
    const f = v('full');
    if (f.includes(',')) { last = f.split(',')[0].trim(); first = f.split(',').slice(1).join(',').trim(); }
    else { const w = f.split(/\s+/); last = w.length > 1 ? w.pop() : ''; first = w.join(' '); }
  }
  return { first, last, cls: v('cls'), year: m.year == null ? null : normYear(v('year')), groups: m.groups == null ? null : splitGroups(v('groups')) };
}
function planImport() {
  const have = new Map(roster.map(x => [x.name.toLowerCase(), x])), plan = { add: [], upd: [], same: 0, skip: 0, seen: new Set() };
  // include inactive students too (they're in the file but not the roster): read later when applying
  for (const r of imp.rows) {
    const x = impRow(r); if (!x.first && !x.last) { plan.skip++; continue; }
    const key = safeName(`${x.first} ${x.last}`).toLowerCase(); if (plan.seen.has(key)) { plan.skip++; continue; } plan.seen.add(key);
    const cur = have.get(key);
    if (!cur) { plan.add.push(x); continue; }
    const ch = [];
    if (x.cls && x.cls !== cur.cls) ch.push(`class ${cur.cls || '–'} → ${x.cls}`);
    if (x.year && x.year !== cur.year) ch.push(`year ${cur.year || '–'} → ${x.year}`);
    const newG = (x.groups || []).filter(g => !(cur.groups || []).includes(g)); if (newG.length) ch.push(`+ ${newG.join(', ')}`);
    if (ch.length) plan.upd.push({ x, name: cur.name, ch }); else plan.same++;
  }
  return plan;
}
function previewImport() {
  const m = imp.map, ok = (m.first != null && m.last != null) || m.full != null;
  $('#diGo').disabled = !ok; $('#diGo').hidden = $('#diStep3').hidden = !ok;
  if (!ok) { $('#diPreview').innerHTML = '<p class="note warnTxt">Choose the name columns: First name and Surname, or one Full name column.</p>'; return; }
  const p = planImport();
  $('#diPreview').innerHTML = `<div class="impSum"><span class="add">＋ ${p.add.length} new</span><span class="upd">↻ ${p.upd.length} updated</span><span>${p.same} already here, unchanged</span>${p.skip ? `<span>${p.skip} skipped (no name or a repeat)</span>` : ''}</div>`
    + `<div class="tblWrap" style="max-height:220px"><table class="yg"><thead><tr><th></th><th>Student</th><th>Class</th><th>School year</th><th>Groups</th></tr></thead><tbody>`
    + [...p.add.slice(0, 40).map(x => `<tr><td class="add">new</td><td>${esc(x.first)} ${esc(x.last)}</td><td>${esc(x.cls)}</td><td>${esc(x.year ?? '')}</td><td>${esc((x.groups || []).join('; '))}</td></tr>`),
       ...p.upd.slice(0, 40).map(u => `<tr><td class="upd">update</td><td>${esc(u.name)}</td><td colspan="3">${esc(u.ch.join(' · '))}</td></tr>`)].join('')
    + `</tbody></table></div>`;
  $('#diGo').textContent = p.add.length || p.upd.length ? `Import: add ${p.add.length}, update ${p.upd.length}` : 'Nothing to change: all already here';
  $('#diGo').disabled = !(p.add.length || p.upd.length);
}
$('#diGo').onclick = async () => {
  const p = planImport();
  try {
    await upgradeRoster();
    const rows = parseCsv(await readText(root, STU_FILE) || ''), out = rows.length ? rows : [STU_HEAD], k = stuCols(out[0]), w = out[0].length;
    const byName = new Map(out.slice(1).map(r => [safeName(`${(r[k.f] || '').trim()} ${(r[k.l] || '').trim()}`).toLowerCase(), r]));
    let added = 0, updated = 0;
    for (const r of imp.rows) {
      const x = impRow(r); if (!x.first && !x.last) continue;
      const key = safeName(`${x.first} ${x.last}`).toLowerCase(); let row = byName.get(key);
      if (!row) { row = Array(w).fill(''); row[k.f] = x.first; row[k.l] = x.last; if (k.a >= 0) row[k.a] = 'Y'; out.push(row); byName.set(key, row); added++; }
      else updated += p.upd.some(u => u.name.toLowerCase() === key) ? 1 : 0;
      while (row.length < w) row.push('');
      if (x.cls && k.c >= 0) row[k.c] = x.cls;
      if (x.year && k.s >= 0) row[k.s] = x.year;
      if (x.groups && x.groups.length && k.g >= 0) row[k.g] = [...new Set([...splitGroups(row[k.g]), ...x.groups])].join('; ');
    }
    await writeFile(root, STU_FILE, csvFile(out)); await loadStudents(true);
    // done: the Import button goes, so nothing looks like it still needs pressing
    $('#diGo').hidden = $('#diStep3').hidden = true; $('#diGo').disabled = true; $('#diMap').innerHTML = ''; $('#diPreview').innerHTML = '';
    $('#diMsg').innerHTML = `<div class="diDone"><b>✓ Import finished</b><span>${[added ? `${added} new student${added === 1 ? '' : 's'} added, each with their own folder` : '', updated ? `${updated} updated` : ''].filter(Boolean).join(' · ') || 'No changes'}. Saved in Students.csv.</span><button class="btn" id="diSeeStu" type="button">See them on the Students page</button></div>`;
    $('#diClose').textContent = 'Done'; $('#diClose').classList.add('pri'); $('#diClose').focus();
    if (typeof refreshPages === 'function') refreshPages();
  } catch (e) { console.warn(e); $('#diMsg').textContent = 'Couldn’t save. Is Students.csv open in Excel? Close it and try again.'; }
};
$('#diClose').onclick = () => $('#dlgImport').close();
$('#diMsg').addEventListener('click', e => { if (e.target.id === 'diSeeStu') { $('#dlgImport').close(); showView('students'); } });
$('#btnImportCsv').onclick = () => { $('#dlgStudents').close(); openImport(); };
