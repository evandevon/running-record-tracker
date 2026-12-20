/* Reading check · groups.js — picking groups for students without typing exact names (8 Dec 2026).
   A group picker shows a student's groups as chips, plus a dropdown: every group already in use, then "New group…".
   A new group joins every dropdown straight away. Tap a chip to show ✎ (rename everywhere, after a warning), ✕ (remove
   from this student) and a bin (delete the group for everyone, after a warning). Used by the Students dialog: the School year and groups table (changes save straight away)
   and Add students. Students.csv stays the only place groups live.
   Loaded by index.html after folder.js. */
const gpState = new Map();      // picker key → { el, groups, open, newing, renaming, onChange }
let gpExtra = [];               // groups made with "New group…" that no student has yet
// Groups.csv (21 Dec 2026): group names kept with nobody in them (the new school year guide's "Empty"). Read on load.
const GROUPS_FILE = 'Groups.csv';
async function loadGroupNames() { try { for (const r of parseCsv(await readText(root, GROUPS_FILE) || '').slice(1)) { const n = (r[0] || '').trim(); if (n && !gpExtra.includes(n)) gpExtra.push(n); } } catch { } }
async function editGroupNames(fn) {      // only once the file exists
  if (!root || !(await exists(root, GROUPS_FILE))) return;
  const names = parseCsv(await readText(root, GROUPS_FILE) || '').slice(1).map(r => (r[0] || '').trim()).filter(Boolean);
  await writeFile(root, GROUPS_FILE, csvFile([['Group (kept with no children)'], ...[...new Set(fn(names))].map(n => [n])]));
}
const gpAll = () => [...new Set([...allGroups(), ...gpExtra, ...[...gpState.values()].flatMap(s => s.groups)])].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const gpSame = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// show a picker in el; onChange(groups) runs after each add or remove
function groupPicker(el, key, groups, onChange) {
  gpState.set(key, { el, groups: [...groups], open: null, newing: false, renaming: null, onChange });
  el.classList.add('gpk'); el.dataset.gpk = key; gpRender(key);
}
const pickerGroups = key => gpState.has(key) ? [...gpState.get(key).groups] : [];
// every group in one place, above the table: tap one for rename and delete; ＋ New group adds one to every dropdown
function groupManager(el) { gpState.set('all', { el, groups: [], open: null, newing: false, renaming: null, manager: true }); el.classList.add('gpk', 'gpMgr'); el.dataset.gpk = 'all'; gpRender('all'); }
function gpRenderMgr(key, s) {
  const all = gpAll(), count = g => roster.filter(x => (x.groups || []).includes(g)).length;
  s.el.innerHTML = (all.length ? '' : '<span class="note">No groups yet.</span>') + all.map(g => s.renaming === g
    ? `<span class="gtag edit"><input class="gpkRen" value="${esc(g)}" aria-label="New name for ${esc(g)}"><button class="btn sm pri" data-gp="ren-ok" type="button">Rename</button><button class="btn sm" data-gp="ren-no" type="button">Cancel</button></span>`
    : `<span class="gtag${s.open === g ? ' open' : ''}"><button class="gtagB" type="button" data-gp="open" data-g="${esc(g)}" aria-expanded="${s.open === g}" title="Tap to rename or delete">${esc(g)} <span class="gcount">${count(g)}</span></button>${s.open === g
      ? `<button class="gtagI" type="button" data-gp="ren" data-g="${esc(g)}" aria-label="Rename ${esc(g)} everywhere" title="Rename everywhere">✎</button><button class="gtagI del" type="button" data-gp="del" data-g="${esc(g)}" aria-label="Delete the group ${esc(g)} for everyone" title="Delete this group for everyone"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>` : ''}</span>`).join('')
    + (s.newing ? `<span class="gtag edit"><input class="gpkNew" placeholder="New group name" aria-label="New group name"><button class="btn sm pri" data-gp="new-ok" type="button">Add</button><button class="btn sm" data-gp="new-no" type="button">Cancel</button></span>`
      : `<button type="button" class="btn sm gpNewB" data-gp="new">＋ New group</button>`);
  const f = s.el.querySelector('.gpkNew, .gpkRen'); if (f) { f.focus(); f.select(); }
}
function gpRender(key) {
  const s = gpState.get(key); if (!s || !s.el.isConnected) { gpState.delete(key); return; }
  if (s.manager) { gpRenderMgr(key, s); return; }
  const left = gpAll().filter(g => !s.groups.some(x => gpSame(x, g)));
  s.el.innerHTML = s.groups.map(g => s.renaming === g
    ? `<span class="gtag edit"><input class="gpkRen" value="${esc(g)}" aria-label="New name for ${esc(g)}"><button class="btn sm pri" data-gp="ren-ok" type="button">Rename</button><button class="btn sm" data-gp="ren-no" type="button">Cancel</button></span>`
    : `<span class="gtag${s.open === g ? ' open' : ''}"><button class="gtagB" type="button" data-gp="open" data-g="${esc(g)}" aria-expanded="${s.open === g}" title="Tap for rename and remove">${esc(g)}</button>${s.open === g
      ? `<button class="gtagI" type="button" data-gp="ren" data-g="${esc(g)}" aria-label="Rename ${esc(g)} everywhere" title="Rename everywhere">✎</button><button class="gtagI" type="button" data-gp="rm" data-g="${esc(g)}" aria-label="Remove ${esc(g)} from this student" title="Remove from this student">✕</button><button class="gtagI del" type="button" data-gp="del" data-g="${esc(g)}" aria-label="Delete the group ${esc(g)} for everyone" title="Delete this group for everyone"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>` : ''}</span>`).join('')
    + (s.newing ? `<span class="gtag edit"><input class="gpkNew" placeholder="New group name" aria-label="New group name"><button class="btn sm pri" data-gp="new-ok" type="button">Add</button><button class="btn sm" data-gp="new-no" type="button">Cancel</button></span>`
      : `<select class="gpkAdd" aria-label="Add to a group"><option value="">＋ Add to group</option>${left.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}<option value="__new">New group…</option></select>`);
  const f = s.el.querySelector('.gpkNew, .gpkRen'); if (f) { f.focus(); f.select(); }
}
function gpSet(key, groups) {
  const s = gpState.get(key); s.groups = groups; s.open = null;
  gpRender(key); if (s.onChange) s.onChange([...groups]);
  for (const k of [...gpState.keys()]) if (k !== key) gpRender(k);      // a new group shows in every dropdown
}
function gpAdd(key, name) {
  const s = gpState.get(key), n = name.trim().replace(/[;|]/g, ' ').replace(/\s+/g, ' '); if (!n) return;
  const known = gpAll().find(g => gpSame(g, n)) || n;      // "reading group a" → the existing "Reading group A"
  if (!gpAll().some(g => gpSame(g, n))) gpExtra.push(known);
  s.newing = false;
  if (s.manager) { for (const k of [...gpState.keys()]) gpRender(k); say(`✓ “${known}” added: pick it from ＋ Add to group for each student.`); return; }
  if (s.groups.some(g => gpSame(g, known))) { gpRender(key); return; }
  gpSet(key, [...s.groups, known]);
}
// rename a group for every student who has it, after a warning; saves Students.csv straight away
async function gpRename(key, from, to) {
  to = to.trim().replace(/[;|]/g, ' ').replace(/\s+/g, ' ');
  const s = gpState.get(key);
  if (!to || to === from) { s.renaming = null; gpRender(key); return; }
  const n = roster.filter(x => (x.groups || []).includes(from)).length, merge = gpAll().find(g => g !== from && gpSame(g, to));
  if (!(await ask(`<b>Rename “${esc(from)}” to “${esc(merge || to)}” everywhere?</b> It changes for ${n === 1 ? 'the 1 student' : `all ${n} students`} in this group, in Students.csv and in every summary.${merge ? ` “${esc(merge)}” already exists, so the two groups become one.` : ''}`, 'Rename everywhere', 'Cancel'))) { gpRender(key); return; }
  to = merge || to;
  try {
    await editStudents(r => { const g = r.groups.map(x => x === from ? to : x); return { groups: [...new Set(g)] }; });
    gpExtra = gpExtra.map(x => x === from ? to : x); editGroupNames(l => l.map(x => x === from ? to : x)).catch(() => { });
    for (const st of gpState.values()) { st.groups = [...new Set(st.groups.map(x => x === from ? to : x))]; st.renaming = st.open = null; }
    for (const k of [...gpState.keys()]) gpRender(k);      // after every picker is updated, so no dropdown still lists the old name
    if (typeof grpSel !== 'undefined') grpSel = grpSel.map(id => id === 'g:' + from ? 'g:' + to : id);      // keep it ticked in Summaries
    say(`✓ Renamed “${from}” to “${to}” for ${n} student${n === 1 ? '' : 's'}.`);
  } catch (e) { console.warn(e); say('Not renamed: nothing was changed. Close Students.csv in Excel, then try again.'); s.renaming = null; gpRender(key); }
}
// delete a group: off every student who has it, after a warning; saves Students.csv straight away
async function gpDelete(key, g) {
  const n = roster.filter(x => (x.groups || []).includes(g)).length;
  if (!(await ask(`<b>Delete the group “${esc(g)}”?</b> It’s removed from ${n === 1 ? 'the 1 student' : `all ${n} students`} who ${n === 1 ? 'has' : 'have'} it, and from the group lists and Summaries. Their readings are kept.`, 'Delete group', 'Cancel'))) { gpRender(key); return; }
  try {
    if (n) await editStudents(r => r.groups.includes(g) ? { groups: r.groups.filter(x => x !== g) } : null);
    gpExtra = gpExtra.filter(x => x !== g); editGroupNames(l => l.filter(x => x !== g)).catch(() => { });
    for (const st of gpState.values()) { st.groups = st.groups.filter(x => x !== g); st.open = null; }
    for (const k of [...gpState.keys()]) gpRender(k);
    if (typeof grpSel !== 'undefined') grpSel = grpSel.filter(id => id !== 'g:' + g);
    say(`✓ Deleted the group “${g}”${n ? ` from ${n} student${n === 1 ? '' : 's'}` : ''}.`);
  } catch (e) { console.warn(e); say('Not deleted: nothing was changed. Close Students.csv in Excel, then try again.'); gpRender(key); }
}
// change rows of Students.csv: fn({ name, year, groups }) returns the fields to change (or nothing); one save at a time
let stuEdits = Promise.resolve();
function editStudents(fn) {
  stuEdits = stuEdits.catch(() => { }).then(async () => {
    await upgradeRoster();
    const rows = parseCsv(await readText(root, STU_FILE) || ''); let k = stuCols(rows[0]); let n = 0;
    for (const r of rows.slice(1)) {
      if (!r.some(Boolean)) continue;
      while (r.length < rows[0].length) r.push('');
      const c = fn({ name: safeName(`${(r[k.f] || '').trim()} ${(r[k.l] || '').trim()}`), year: r[k.s] || '', groups: splitGroups(r[k.g]), id: k.id < 0 ? '' : (r[k.id] || '').trim() }); if (!c) continue;
      if (c.groups && k.g >= 0) r[k.g] = c.groups.join('; ');
      if (c.year !== undefined && k.s >= 0) r[k.s] = c.year;
      const addCol = (key, title) => { if (k[key] < 0) { rows[0].push(title); for (const x of rows.slice(1)) while (x.length < rows[0].length) x.push(''); k = stuCols(rows[0]); } };
      if (c.finished !== undefined) { addCol('fin', 'Finished'); r[k.fin] = c.finished; }
      if (c.active !== undefined) { addCol('a', 'Active (Y/N)'); r[k.a] = c.active; }
      if (c.archived !== undefined) { addCol('arc', 'Archived'); r[k.arc] = c.archived; }
      if (c.id !== undefined) { addCol('id', 'Student ID'); r[k.id] = c.id; }
      if (c.cls !== undefined && k.c >= 0) r[k.c] = c.cls;
      if (c.first !== undefined) r[k.f] = c.first;
      if (c.last !== undefined && k.l >= 0) r[k.l] = c.last;
      n++;
    }
    await writeFile(root, STU_FILE, csvFile(rows)); await loadStudents(true);
    return n;
  });
  return stuEdits;
}

document.addEventListener('change', e => {
  const sel = e.target.closest('.gpkAdd'); if (!sel) return;
  const key = sel.closest('[data-gpk]').dataset.gpk, s = gpState.get(key), v = sel.value;
  if (v === '__new') { s.newing = true; gpRender(key); } else if (v) gpAdd(key, v);
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-gp]'); if (!b) return;
  const key = b.closest('[data-gpk]').dataset.gpk, s = gpState.get(key), g = b.dataset.g, a = b.dataset.gp; if (!s) return;
  if (a === 'open') { s.open = s.open === g ? null : g; gpRender(key); }
  else if (a === 'rm') gpSet(key, s.groups.filter(x => x !== g));
  else if (a === 'del') gpDelete(key, g);
  else if (a === 'ren') { s.renaming = g; s.open = null; gpRender(key); }
  else if (a === 'ren-no') { s.renaming = null; gpRender(key); }
  else if (a === 'ren-ok') gpRename(key, s.renaming, s.el.querySelector('.gpkRen').value);
  else if (a === 'new-ok') gpAdd(key, s.el.querySelector('.gpkNew').value);
  else if (a === 'new-no') { s.newing = false; gpRender(key); }
  else if (a === 'new') { s.newing = true; gpRender(key); }
});
document.addEventListener('keydown', e => {
  const f = e.target.closest('.gpkNew, .gpkRen'); if (!f) return;
  const key = f.closest('[data-gpk]').dataset.gpk, s = gpState.get(key);
  if (e.key === 'Enter') { e.preventDefault(); f.classList.contains('gpkNew') ? gpAdd(key, f.value) : gpRename(key, s.renaming, f.value); }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); s.newing = false; s.renaming = null; gpRender(key); }
});
