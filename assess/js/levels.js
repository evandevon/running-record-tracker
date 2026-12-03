/* Reading check · levels.js — putting passages on one shared difficulty scale (1–100).
   Two tabs in the Passages window:
     Schemes            Schemes/<Name>.csv (Difficulty, Label): a levelling scheme's books in order (e.g. Pip and Tim
                        "Stage 1-1" … "Stage 7-5-6"), spread across a chosen range. Equal numbers are allowed.
                        Picking a scheme's label on a passage then fills in its difficulty.
     Difficulty ladder  rungs 1–100 with a card for each passage; drag a card (pen, finger or mouse) to another rung,
                        or use ▲▼. Below it, a table compares passages using the readings so far.
   A passage's difficulty is saved in its own file (Difficulty: 32). Loaded in order by assess/index.html (after library.js). */
const SCHEME_DIR = 'Schemes';
let schemes = [], schEdit = null, ladderDrag = null;

/* ---------- reading and writing ---------- */
async function loadSchemes() {
  schemes = [];
  if (!root) return schemes;
  try {
    const d = await root.getDirectoryHandle(SCHEME_DIR, { create: true });
    for await (const [n, e] of d.entries()) {
      if (e.kind !== 'file' || !/\.csv$/i.test(n) || n.startsWith('~$')) continue;
      const rows = parseCsv(await (await e.getFile()).text()), h = (rows[0] || []).map(x => x.trim().toLowerCase());
      const cd = h.findIndex(x => x.startsWith('difficulty')), cl = h.findIndex(x => x.startsWith('label'));
      const items = rows.slice(1).map(r => ({ label: (r[cl] || '').trim(), num: isDiff(r[cd]) ? +r[cd] : null })).filter(x => x.label);
      schemes.push({ name: n.replace(/\.csv$/i, ''), file: n, items });
    }
  } catch (e) { console.warn(e); }
  schemes.sort((a, b) => a.name.localeCompare(b.name));
  $('#schemeList').innerHTML = [...new Set([...schemes.map(s => s.name), ...PASSAGES.map(p => p.scheme).filter(Boolean)])].map(s => `<option value="${esc(s)}">`).join('');
  return schemes;
}
async function saveScheme(s, oldFile) {
  const d = await root.getDirectoryHandle(SCHEME_DIR, { create: true }), file = safeName(s.name) + '.csv';
  await writeFile(d, file, csvFile([['Difficulty', 'Label'], ...s.items.map(x => [x.num ?? '', x.label])]));
  if (oldFile && oldFile !== file) { try { await d.removeEntry(oldFile); } catch { } }
}
// rewrite one passage's file with a new difficulty (its text, scheme and label unchanged)
async function setDifficulty(p, num) {
  const d = await root.getDirectoryHandle(PASS_DIR, { create: true });
  await writeFile(d, p.file, passTxt({ num, scheme: p.scheme, label: p.label, text: p.text }));
  p.num = num; p.level = levelName(p);
}
const schemeOf = name => schemes.find(s => s.name.toLowerCase() === String(name || '').trim().toLowerCase());
// spread n labels evenly from a to b (rounded; more labels than numbers means some share a number)
const spread = (n, a, b) => Array.from({ length: n }, (_, i) => n === 1 ? a : Math.round(a + i * (b - a) / (n - 1)));

/* ---------- passage form: picking a scheme label fills in the difficulty ---------- */
function labelOptions() {
  const s = schemeOf($('#dlScheme').value);
  $('#labelList').innerHTML = s ? s.items.map(x => `<option value="${esc(x.label)}">${x.num ? 'difficulty ' + x.num : ''}</option>`).join('') : '';
}
$('#dlScheme').addEventListener('input', labelOptions);
$('#dlScheme').addEventListener('focus', labelOptions);
$('#dlLabel').addEventListener('input', () => {
  const s = schemeOf($('#dlScheme').value), it = s && s.items.find(x => x.label.toLowerCase() === $('#dlLabel').value.trim().toLowerCase());
  if (it && it.num) { $('#dlLevel').value = it.num; $('#dlLevelHint').textContent = `from the ${s.name} scheme`; }
  else $('#dlLevelHint').textContent = '';
});

/* ---------- Schemes tab ---------- */
function renderSchemes() {
  if (schEdit) return renderSchemeEdit();
  $('#dlInfo').innerHTML = !root ? 'Connect a folder first.' : schemes.length
    ? `${schemes.length} scheme${schemes.length === 1 ? '' : 's'} in <b>${esc(root.name)} › ${SCHEME_DIR}</b>.` : 'No schemes yet.';
  $('#dlList').innerHTML = `<div class="ftree">${schemes.map((s, i) => {
    const ns = s.items.map(x => x.num).filter(x => x != null), used = PASSAGES.filter(p => (p.scheme || '').toLowerCase() === s.name.toLowerCase()).length;
    return `<div class="f"><span><b>${esc(s.name)}</b> <span class="note">${s.items.length} levels${ns.length ? ` · difficulty ${Math.min(...ns)}–${Math.max(...ns)}` : ''} · ${used} passage${used === 1 ? '' : 's'}</span></span><button class="btn" data-sch="${i}">Edit</button></div>`;
  }).join('') || '<div class="f note">None yet</div>'}</div>` + (root ? '<div class="bar"><button class="btn pri" id="schNew">＋ New scheme</button></div>' : '');
  $('#dlHelp').innerHTML = 'A <b>scheme</b> is a levelling system’s books or levels in order, easiest first (e.g. Pip and Tim: Stage 1-1, Stage 1-2 … Stage 7-5-6). Choose which part of the 1–100 difficulty scale it covers and the app spreads them evenly. Different schemes can overlap, and levels can share a number. Saved as a spreadsheet in <b>Schemes</b>.';
}
function renderSchemeEdit() {
  const e = schEdit;
  $('#dlInfo').innerHTML = e.file ? `Editing <b>${esc(e.name)}</b>.` : 'New scheme.';
  $('#dlList').innerHTML = `
    <label class="fl">Scheme name<input id="schName" value="${esc(e.name)}" placeholder="e.g. Pip and Tim" autocomplete="off"></label>
    <label class="fl">Its levels or books, in order, easiest first <span class="note">one per line (paste from a spreadsheet or list). Changing this keeps the numbers of labels you leave in.</span>
      <textarea id="schLabels" rows="6" placeholder="Stage 1-1&#10;Stage 1-2&#10;…&#10;Stage 7-5-6">${esc(e.items.map(x => x.label).join('\n'))}</textarea></label>
    <div class="bar schSpread"><span>Spread across difficulty</span><input id="schFrom" type="number" min="1" max="100" value="${e.from}" aria-label="From"><span>to</span><input id="schTo" type="number" min="1" max="100" value="${e.to}" aria-label="To">
      <button class="btn" id="schDoSpread">Spread evenly</button></div>
    <p class="note">Then fine-tune: drag a row (or use ▲▼) to change the order, then press <b>Spread evenly</b> again to renumber; or type any number. Levels can share a number.</p>
    <div class="schTable" id="schRows">${e.items.map((x, i) => `<div class="schRow" data-i="${i}"><span class="grip" title="Drag to reorder" aria-hidden="true">⠿</span><span class="lab">${esc(x.label)}</span>
      <input type="number" min="1" max="100" value="${x.num ?? ''}" data-num="${i}" aria-label="Difficulty for ${esc(x.label)}">
      <button class="btn sm" data-mv="${i}" data-d="-1" aria-label="Move up">▲</button><button class="btn sm" data-mv="${i}" data-d="1" aria-label="Move down">▼</button></div>`).join('') || '<div class="note">Paste the levels above, then press Spread evenly.</div>'}</div>
    <div class="bar"><button class="btn pri" id="schSave">Save scheme</button><button class="btn" id="schCancel">Cancel</button><span style="flex:1"></span>${e.file ? '<button class="btn" id="schDel">Remove scheme</button>' : ''}</div>`;
  $('#dlHelp').innerHTML = '';
}
// labels typed above → rows (numbers kept for labels that stay)
function syncSchemeLabels() {
  const old = new Map(schEdit.items.map(x => [x.label.toLowerCase(), x.num]));
  schEdit.items = $('#schLabels').value.split(/\r?\n/).map(x => x.split('\t')[0].trim()).filter(Boolean).map(label => ({ label, num: old.get(label.toLowerCase()) ?? null }));
}
function readSchemeNums() { for (const inp of document.querySelectorAll('#schRows [data-num]')) { const v = inp.value; schEdit.items[+inp.dataset.num].num = isDiff(v) ? +v : null; } }
async function schemeClick(b) {
  if (b.id === 'schNew') { schEdit = { name: '', file: null, items: [], from: 1, to: 100 }; renderSchemes(); $('#schName').focus(); return true; }
  if (b.dataset.sch) {
    const s = schemes[+b.dataset.sch], ns = s.items.map(x => x.num).filter(x => x != null);
    schEdit = { name: s.name, file: s.file, items: s.items.map(x => ({ ...x })), from: ns.length ? Math.min(...ns) : 1, to: ns.length ? Math.max(...ns) : 100 };
    renderSchemes(); return true;
  }
  if (!schEdit) return false;
  if (b.id === 'schDoSpread') {
    schEdit.name = $('#schName').value; syncSchemeLabels();
    let a = +$('#schFrom').value || 1, z = +$('#schTo').value || 100; a = Math.max(1, Math.min(100, a)); z = Math.max(1, Math.min(100, z));
    schEdit.from = a; schEdit.to = z; spread(schEdit.items.length, a, z).forEach((n, i) => schEdit.items[i].num = n);
    renderSchemes(); return true;
  }
  if (b.dataset.mv) {
    schEdit.name = $('#schName').value; readSchemeNums();
    const i = +b.dataset.mv, j = i + +b.dataset.d; if (j < 0 || j >= schEdit.items.length) return true;
    [schEdit.items[i], schEdit.items[j]] = [schEdit.items[j], schEdit.items[i]]; renderSchemes(); return true;
  }
  if (b.id === 'schCancel') { schEdit = null; renderSchemes(); return true; }
  if (b.id === 'schDel') {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Remove'; b.classList.add('danger'); return true; }
    try { await (await root.getDirectoryHandle(SCHEME_DIR)).removeEntry(schEdit.file); } catch { }
    schEdit = null; await loadSchemes(); renderSchemes(); $('#dlMsg').textContent = 'Removed the scheme (passages keep their difficulty).'; return true;
  }
  if (b.id === 'schSave') {
    schEdit.name = $('#schName').value.trim(); readSchemeNums();
    if (!safeName(schEdit.name)) { $('#dlMsg').textContent = 'Give the scheme a name.'; $('#schName').focus(); return true; }
    if (!schEdit.items.length) { $('#dlMsg').textContent = 'Add its levels first.'; return true; }
    const clash = schemes.find(s => s.name.toLowerCase() === schEdit.name.toLowerCase() && s.file !== schEdit.file);
    if (clash) { $('#dlMsg').textContent = `There’s already a scheme called “${schEdit.name}”.`; return true; }
    try { await saveScheme(schEdit, schEdit.file); } catch (e) { console.warn(e); $('#dlMsg').textContent = 'Couldn’t save. Is the scheme open in Excel?'; return true; }
    // passages from this scheme whose label is listed take its number
    const s = schEdit, map = new Map(s.items.filter(x => x.num).map(x => [x.label.toLowerCase(), x.num])); let n = 0;
    for (const p of PASSAGES) if (p.file && (p.scheme || '').toLowerCase() === s.name.toLowerCase() && map.has((p.label || '').toLowerCase()) && p.num !== map.get(p.label.toLowerCase())) { await setDifficulty(p, map.get(p.label.toLowerCase())); n++; }
    schEdit = null; await loadSchemes(); if (n) await loadLibrary(); renderSchemes();
    $('#dlMsg').textContent = `✓ Saved ${s.name}${n ? `, and updated ${n} passage${n === 1 ? '' : 's'} to match` : ''}.`; return true;
  }
  return false;
}
// typing or pasting labels updates the rows when you leave the box
document.addEventListener('change', e => { if (e.target.id === 'schLabels' && schEdit) { schEdit.name = $('#schName').value; readSchemeNums(); syncSchemeLabels(); renderSchemes(); } });

/* ---------- Difficulty ladder tab ---------- */
let readingStats = null;
async function loadReadingStats() {        // per passage: readings, mean accuracy, mean WCPM (from the master)
  readingStats = {};
  if (!root) return;
  try {
    const rows = parseCsv(await readText(root, 'Master - all readings.csv') || ''); if (rows.length < 2) return;
    const h = rows[0], cP = h.indexOf('Passage'), cA = h.indexOf('Accuracy %'), cW = h.indexOf('WCPM');
    for (const r of rows.slice(1)) {
      const k = r[cP]; if (!k) continue; const s = readingStats[k] || (readingStats[k] = { n: 0, acc: [], wcpm: [] }); s.n++;
      const a = parseFloat(r[cA]), w = parseFloat(r[cW]); if (isFinite(a)) s.acc.push(a); if (isFinite(w)) s.wcpm.push(w);
    }
  } catch (e) { console.warn(e); }
}
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
function renderLadder() {
  const editable = !!root && !passSample, placed = PASSAGES.filter(p => p.num), loose = PASSAGES.filter(p => !p.num);
  $('#dlInfo').innerHTML = !editable ? 'Connect a folder and add your own passages to arrange them.'
    : `${placed.length} of ${PASSAGES.length} passages placed. Drag a card to another number (or use ▲▼). Passages can share a number.`;
  const card = p => `<div class="lcard" data-pi="${PASSAGES.indexOf(p)}" ${editable ? 'tabindex="0"' : ''}><b>${esc(p.title)}</b>${p.scheme || p.label ? `<span class="note">${esc([p.scheme, p.label].filter(Boolean).join(' '))}</span>` : ''}`
    + (editable && p.num ? `<button class="btn sm" data-lmv="${PASSAGES.indexOf(p)}" data-d="1" aria-label="Harder">▲</button><button class="btn sm" data-lmv="${PASSAGES.indexOf(p)}" data-d="-1" aria-label="Easier">▼</button>` : '') + '</div>';
  const by = {}; for (const p of placed) (by[p.num] = by[p.num] || []).push(p);
  let rungs = ''; for (let n = 100; n >= 1; n--) rungs += `<div class="rung${by[n] ? ' has' : ''}" data-n="${n}"><span class="rn">${n}</span><div class="rc">${(by[n] || []).map(card).join('')}</div></div>`;
  $('#dlList').innerHTML = (loose.length ? `<div class="tray" data-n="0"><span class="note">Not placed yet: drag onto a number</span><div class="rc">${loose.map(card).join('')}</div></div>` : '')
    + `<div class="ladder" id="ladder"><div class="lend">Harder ↑</div>${rungs}<div class="lend">Easier ↓</div></div>` + compareTable();
  $('#dlHelp').innerHTML = 'Each number is a step on one shared difficulty scale. Put passages that are about as hard as each other on the same number, even from different schemes. Saved in each passage’s file.';
  const first = $('#ladder .rung.has'); if (first) first.scrollIntoView({ block: 'center' });
}
function compareTable() {
  const list = [...PASSAGES].sort((a, b) => (a.num ?? 999) - (b.num ?? 999) || a.title.localeCompare(b.title));
  const st = p => readingStats && readingStats[p.title] || { n: 0, acc: [], wcpm: [] };
  // flag a passage (3+ readings) whose average accuracy is 5+ points off its neighbours (within 10 either side)
  const flag = p => {
    const s = st(p), a = mean(s.acc); if (!p.num || s.acc.length < 3 || a == null) return '';
    const nb = PASSAGES.filter(q => q !== p && q.num && Math.abs(q.num - p.num) <= 10 && st(q).acc.length >= 3); if (!nb.length) return '';
    const exp = mean(nb.map(q => mean(st(q).acc) - (p.num - q.num) * 0.3));   // a little lower accuracy expected per step up
    return a - exp >= 5 ? '<span class="flag easy" title="Readers do better on this than on passages near its number">Seems easier</span>'
      : exp - a >= 5 ? '<span class="flag hard" title="Readers do worse on this than on passages near its number">Seems harder</span>' : '';
  };
  return `<details class="cmp" open><summary>Compare passages (from the readings so far)</summary><div class="cmpWrap"><table class="yg"><thead><tr><th>Difficulty</th><th>Passage</th><th>Scheme level</th><th>Words</th><th>Readings</th><th>Avg accuracy</th><th>Avg WCPM</th><th></th></tr></thead><tbody>${list.map(p => {
    const s = st(p), a = mean(s.acc), w = mean(s.wcpm);
    return `<tr><td>${p.num ?? '–'}</td><td>${esc(p.title)}</td><td>${esc([p.scheme, p.label].filter(Boolean).join(' ') || '–')}</td><td>${p.text.split(' ').length}</td><td>${s.n}</td><td>${a == null ? '–' : a.toFixed(0) + '%'}</td><td>${w == null ? '–' : w.toFixed(0)}</td><td>${flag(p)}</td></tr>`;
  }).join('')}</tbody></table></div><p class="note">“Seems easier/harder” appears once a passage has 3+ readings and its average accuracy is well above or below passages near its number. Worth a look; you decide.</p></details>`;
}
async function moveTo(p, n) {
  n = Math.max(1, Math.min(100, n)); if (p.num === n) return;
  try { await setDifficulty(p, n); $('#dlMsg').textContent = `✓ ${p.title}: difficulty ${n}`; }
  catch (e) { console.warn(e); $('#dlMsg').textContent = 'Couldn’t save. Is the passage file open in another program?'; }
  const top = $('#ladder') ? $('#ladder').scrollTop : 0;
  setPassages([...PASSAGES]); renderLadder(); if ($('#ladder')) $('#ladder').scrollTop = top;
}
async function ladderClick(b) {
  if (!b.dataset.lmv) return false;
  const p = PASSAGES[+b.dataset.lmv]; await moveTo(p, p.num + +b.dataset.d); return true;
}
// drag a card with pen, finger or mouse; the ladder scrolls when you drag near its top or bottom
$('#dlgLibrary').addEventListener('pointerdown', e => {
  const c = e.target.closest('.lcard'); if (!c || e.target.closest('button') || libTab !== 'd' || !root || passSample) return;
  e.preventDefault();
  const r = c.getBoundingClientRect(), ghost = c.cloneNode(true);
  ghost.classList.add('ghost'); ghost.style.width = r.width + 'px';
  ladderDrag = { p: PASSAGES[+c.dataset.pi], c, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId, over: null };
  c.classList.add('dragging'); moveGhost(e);
  // the ghost sits outside the dialog: show it in the dialog's top layer
  $('#dlgLibrary').append(ghost);
});
function moveGhost(e) {
  const d = ladderDrag; if (!d) return;
  d.ghost.style.left = (e.clientX - d.dx) + 'px'; d.ghost.style.top = (e.clientY - d.dy) + 'px';
  d.ghost.hidden = true; const el = document.elementFromPoint(e.clientX, e.clientY); d.ghost.hidden = false;
  const rung = el && el.closest('.rung,.tray');
  if (d.over && d.over !== rung) d.over.classList.remove('over');
  d.over = rung; if (rung) rung.classList.add('over');
  // scroll the ladder while the pointer rests near its top or bottom (after a short pause, so passing through doesn't scroll)
  const lad = $('#ladder'); if (!lad) return; const lr = lad.getBoundingClientRect();
  const dir = e.clientX >= lr.left && e.clientX <= lr.right ? (e.clientY < lr.top + 36 && e.clientY > lr.top - 20 ? -1 : e.clientY > lr.bottom - 36 && e.clientY < lr.bottom + 20 ? 1 : 0) : 0;
  if (dir !== d.dir) { d.dir = dir; d.since = performance.now(); }
  d.last = e;
  if (dir && !d.raf) { const tick = () => { if (!ladderDrag || !ladderDrag.dir) { if (ladderDrag) ladderDrag.raf = 0; return; }
      if (performance.now() - ladderDrag.since > 350) { lad.scrollTop += ladderDrag.dir * 8; moveGhostOver(ladderDrag.last); }
      ladderDrag.raf = requestAnimationFrame(tick); }; d.raf = requestAnimationFrame(tick); }
}
// which rung is under the pointer (also used while auto-scrolling)
function moveGhostOver(e) {
  const d = ladderDrag; if (!d) return;
  d.ghost.hidden = true; const el = document.elementFromPoint(e.clientX, e.clientY); d.ghost.hidden = false;
  const rung = el && el.closest('.rung,.tray');
  if (d.over && d.over !== rung) d.over.classList.remove('over');
  d.over = rung; if (rung) rung.classList.add('over');
}
addEventListener('pointermove', e => { if (ladderDrag && e.pointerId === ladderDrag.id) { e.preventDefault(); moveGhost(e); } }, { passive: false });
addEventListener('pointerup', async e => {
  const d = ladderDrag; if (!d || e.pointerId !== d.id) return;
  ladderDrag = null; d.ghost.remove(); d.c.classList.remove('dragging'); if (d.over) d.over.classList.remove('over');
  const n = d.over && +d.over.dataset.n; if (n) await moveTo(d.p, n);
});
addEventListener('pointercancel', () => { const d = ladderDrag; if (!d) return; ladderDrag = null; d.ghost.remove(); d.c.classList.remove('dragging'); if (d.over) d.over.classList.remove('over'); });
// keyboard: a focused card moves with the arrow keys
$('#dlgLibrary').addEventListener('keydown', async e => {
  const c = e.target.closest && e.target.closest('.lcard'); if (!c || libTab !== 'd' || !root || passSample) return;
  const p = PASSAGES[+c.dataset.pi];
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); await moveTo(p, (p.num || 50) + (e.key === 'ArrowUp' ? 1 : -1));
    const again = document.querySelector(`.lcard[data-pi="${PASSAGES.indexOf(p)}"]`); if (again) again.focus(); }
});
// scheme rows: drag the row (by its grip or label) to reorder
let schDrag = null;
$('#dlgLibrary').addEventListener('pointerdown', e => {
  const row = e.target.closest('.schRow'); if (!row || !schEdit || e.target.closest('button,input')) return;
  e.preventDefault(); readSchemeNums(); schEdit.name = $('#schName').value;
  schDrag = { i: +row.dataset.i, id: e.pointerId }; row.classList.add('dragging');
});
addEventListener('pointermove', e => {
  if (!schDrag || e.pointerId !== schDrag.id) return; e.preventDefault();
  const el = document.elementFromPoint(e.clientX, e.clientY), row = el && el.closest('.schRow'); if (!row) return;
  const j = +row.dataset.i; if (j === schDrag.i) return;
  const [it] = schEdit.items.splice(schDrag.i, 1); schEdit.items.splice(j, 0, it); schDrag.i = j;
  const top = $('#schRows').scrollTop; renderSchemes(); $('#schRows').scrollTop = top;
  const now = document.querySelector(`.schRow[data-i="${j}"]`); if (now) now.classList.add('dragging');
}, { passive: false });
addEventListener('pointerup', e => { if (schDrag && e.pointerId === schDrag.id) { schDrag = null; for (const r of document.querySelectorAll('.schRow.dragging')) r.classList.remove('dragging'); } });
