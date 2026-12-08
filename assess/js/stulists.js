/* Reading check · stulists.js — each student's own word lists, kept with their other data:
     Students/<Name>/<Name> - word lists.csv   List, Colour, Word, Status, Known since
   A list is copied from the shared library (Word lists/ folder), then changed just for that student. Lists can be
   copied to other students. Whether a word is KNOWN is never ticked by hand: it comes from the student's readings:
   Known if it was read correctly the last time it came up (self-corrections count); Not known if it was read
   wrongly the last time; Not seen yet if it hasn't come up in a passage. LIST_GOAL (80%) is a common guide for a list.
   Status and Known since in the file are refreshed after each saved reading, for anyone reading it in Excel.
   Each student's lists are theirs alone (a copy, never linked to the library or another student). The passage
   colours and per-list split use the chosen student's lists; a student with none gets no list colours. Loaded in order by assess/index.html (after library.js). */
const SL_HEAD = ['List', 'Colour', 'Word', 'Status', 'Known since'], LIST_GOAL = 80;
let stuLists = {}, listSource = 'library';
const slFile = n => `${safeName(n)} - word lists.csv`;
const slDir = async n => (await root.getDirectoryHandle(STUDENTS, { create: true })).getDirectoryHandle(safeName(n), { create: true });

async function loadStuLists(name, force) {
  if (!root || !name) return [];
  if (stuLists[name] && !force) return stuLists[name];
  let rows = [];
  try { rows = parseCsv(await readText(await slDir(name), slFile(name)) || ''); } catch (e) { console.warn(e); }
  const h = (rows[0] || []).map(x => x.trim().toLowerCase()), col = k => h.findIndex(x => x.startsWith(k));
  const [cL, cC, cW, cS, cD] = ['list', 'colour', 'word', 'status', 'date'].map(col), by = new Map();
  for (const r of rows.slice(1)) {
    const ln = (r[cL] || '').trim(), w = (r[cW] || '').trim(); if (!ln) continue;
    if (!by.has(ln)) by.set(ln, { name: ln, colour: isHex(r[cC]) ? r[cC] : LIST_COLOURS[by.size % LIST_COLOURS.length], words: [] });
    if (w && !by.get(ln).words.some(x => x.w.toLowerCase() === w.toLowerCase()))
      by.get(ln).words.push({ w, known: false, status: 'Not seen yet', changed: '' });
  }
  return (stuLists[name] = [...by.values()]);
}
async function saveStuLists(name) {
  const ls = stuLists[name] || [];
  const rows = ls.flatMap(l => l.words.length ? l.words.map(x => [l.name, l.colour, x.w, x.status || 'Not seen yet', x.known ? x.changed : '']) : [[l.name, l.colour, '', '', '']]);
  await writeFile(await slDir(name), slFile(name), csvFile([SL_HEAD, ...rows]));
}
// every list word's history across the student's readings: one entry per reading it appeared in (ok = no error that time)
const wkey = w => String(w || '').toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
async function wordEvidence(name) {
  const ev = {}; if (!root || typeof readStudent !== 'function') return ev;
  const { sDir, reads } = await readStudent(name); if (!sDir) return ev;
  for (const x of reads) {
    if (!x.base) continue;
    const f = await fileIn(sDir, x.base + ' - words.csv'); if (!f) continue;
    const rows = parseCsv(await f.text()), h = rows[0] || [], cW = h.indexOf('Word'), cR = h.indexOf('Result'), seen = {};
    for (const r of rows.slice(1)) { const k = wkey(r[cW]), res = r[cR]; if (!k || res === 'Not read') continue; seen[k] = (seen[k] ?? true) && res !== 'Error'; }
    for (const [k, ok] of Object.entries(seen)) (ev[k] = ev[k] || []).push({ when: x.when, ok });
  }
  return ev;
}
// Known / Not known / Not seen yet for each word of these lists: whatever happened the last time it came up
function applyStatus(lists, ev) {
  for (const l of lists) for (const x of l.words) {
    const hist = (ev[wkey(x.w)] || []).sort((a, b) => a.when - b.when), ok = hist.filter(h => h.ok);
    x.seen = hist.length; x.okN = ok.length; x.errN = hist.length - ok.length;
    x.known = !!hist.length && hist[hist.length - 1].ok;
    x.status = x.known ? 'Known' : hist.length ? 'Not known' : 'Not seen yet';
    let i = hist.length - 1; while (i > 0 && hist[i - 1].ok) i--;            // known since: the start of the latest run of correct readings
    x.changed = x.known ? hist[i].when.toLocaleDateString('en-AU') : '';
  }
  return lists;
}
async function listsWithStatus(name) { const ls = await loadStuLists(name, true); return applyStatus(ls, await wordEvidence(name)); }
// after a reading is saved: bring the file's Status column up to date
async function refreshWordFile(name) { try { const ls = await listsWithStatus(name); if (ls.length) await saveStuLists(name); } catch (e) { console.warn(e); } }
const wordTitle = x => (x.known ? `Known since ${x.changed}: read correctly last time` : x.seen ? 'Not known: read wrongly last time' : 'Not seen yet in a passage')
  + (x.seen ? ` (correct in ${x.okN} of ${x.seen} reading${x.seen === 1 ? '' : 's'})` : '');
const wordChip = x => `<span class="wchip ${x.known ? 'known' : x.seen ? 'learning' : 'unseen'}" title="${esc(wordTitle(x))}">${x.known ? '✓ ' : x.seen ? '✗ ' : ''}${esc(x.w)}</span>`;
// a list's progress: known out of all its words, against the 80% guide
const listPct = l => l.words.length ? Math.round(l.words.filter(x => x.known).length / l.words.length * 100) : 0;

// the lists in use: the chosen student's own, or none
function applyLists() {
  if (t0 !== null && tEnd === null) return;          // never change colours mid-reading
  const n = res ? res.student : $('#student').value, own = n && stuLists[n] && stuLists[n].length ? stuLists[n] : null;
  listSource = own ? 'student' : 'none';
  setLists(own ? own.map(l => ({ name: l.name, colour: l.colour, words: l.words.map(x => x.w).join(' ') })) : []);
  const b = $('#btnStuLists'); if (b) b.textContent = own ? `Word lists (${own.length})` : 'Word lists';
}
$('#student').addEventListener('change', async () => { const n = $('#student').value; if (n && root) await loadStuLists(n); applyLists(); });

/* ---------- the dialog ---------- */
let slName = '', slEdit = -1, slSure = -1;
async function openStuLists(who) {
  const n = typeof who === 'string' && who ? who : res ? res.student : $('#student').value;
  if (!n) { say('Choose a student first, then press Word lists.'); nudge($('#student')); return; }
  if (!root) { say('Connect a folder first: each student’s word lists are saved in their folder.'); return; }
  slName = n; slEdit = -1; slSure = -1; await listsWithStatus(n); renderStuLists(); $('#dlgStuLists').showModal();
}
function renderStuLists() {
  const ls = stuLists[slName] || [], first = slName.split(' ')[0];
  $('#dwT').textContent = `${slName}’s word lists`;
  $('#dwInfo').innerHTML = ls.length ? `Words are marked from ${esc(first)}’s readings, not by hand: <b>✓ known</b> if read correctly the last time it came up (self-corrections count), <b>✗ not known</b> if read wrongly last time, and <i>not seen yet</i> until it appears in a passage. Hover over a word to see why. ${LIST_GOAL}% of a list known is a common goal. Saved in <b>Students › ${esc(slName)}</b>.`
    : `${esc(first)} has no word lists yet. Add one from the library below: ${esc(first)} gets their own copy, which you can then change just for them.`;
  $('#dwBody').innerHTML = ls.map((l, i) => {
    const k = l.words.filter(x => x.known).length, lr = l.words.filter(x => !x.known && x.seen).length;
    const head = `<div class="dwHead"><i class="ldot" style="background:${esc(l.colour)}"></i><b>${esc(l.name)}</b> <span class="note">${l.words.length} words · <b>${listPct(l)}% known</b> (${k}) · ${lr} not known · ${l.words.length - k - lr} not seen yet</span><span style="flex:1"></span>`
      + (slEdit === i ? '' : `<button class="btn" data-edit="${i}">Edit words</button><button class="btn${slSure === i ? ' danger' : ''}" data-del="${i}">${slSure === i ? 'Sure? Remove' : 'Remove list'}</button>`) + '</div>';
    const body = slEdit === i
      ? `<label class="fl">Words <span class="note">one per line, or separated by spaces or commas; ticks are kept for words you leave in</span><textarea id="dwWords" rows="7">${esc(l.words.map(x => x.w).join('\n'))}</textarea></label>
         <div class="bar"><button class="btn pri" data-save="${i}">Save words</button><button class="btn" data-cancel="1">Cancel</button></div>`
      : `<div class="chips">${l.words.map(wordChip).join('') || '<span class="note">No words yet. Press Edit words.</span>'}</div>`;
    return `<div class="dwList">${head}${body}</div>`;
  }).join('');
  const have = new Set(ls.map(l => l.name.toLowerCase()));
  const opts = libLists.filter(l => !have.has(l.name.toLowerCase()));
  $('#dwLib').innerHTML = opts.length ? opts.map(l => `<option value="${esc(l.name)}">${esc(l.name)} (${listWordArr(l.words).length} words)${listSample ? ' (sample)' : ''}</option>`).join('') : '<option value="">All library lists added</option>';
  $('#dwLib').disabled = $('#dwAddList').disabled = !opts.length;
  // copy to other students, by class
  const others = roster.filter(x => x.name !== slName), by = {};
  for (const x of others) (by[x.cls || 'No class'] = by[x.cls || 'No class'] || []).push(x);
  $('#dwCopyWrap').hidden = !ls.length || !others.length;
  $('#dwCopy').innerHTML = Object.keys(by).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(c =>
    `<fieldset><legend><label><input type="checkbox" data-cls="${esc(c)}"> ${esc(c)}</label></legend>${by[c].map(x => `<label class="ck"><input type="checkbox" value="${esc(x.name)}"> ${esc(x.name)}</label>`).join('')}</fieldset>`).join('');
}
async function slSave(msg) {
  try { await saveStuLists(slName); $('#dwMsg').textContent = msg ? '✓ ' + msg : '✓ Saved'; }
  catch (e) { console.warn(e); $('#dwMsg').textContent = 'Couldn’t save. Is the word lists file open in Excel? Close it and try again.'; }
  renderStuLists(); if (!res || res.student === slName) applyLists();
}
$('#dlgStuLists').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const ls = stuLists[slName] || (stuLists[slName] = []);
  if (b.dataset.edit) { slEdit = +b.dataset.edit; slSure = -1; renderStuLists(); $('#dwWords').focus(); }
  else if (b.dataset.cancel) { slEdit = -1; renderStuLists(); }
  else if (b.dataset.save) {
    const l = ls[+b.dataset.save], old = new Map(l.words.map(x => [x.w.toLowerCase(), x]));
    l.words = listWordArr($('#dwWords').value).map(w => old.get(w.toLowerCase()) || { w, known: false, status: 'Not seen yet', changed: '' });
    applyStatus([l], await wordEvidence(slName)); slEdit = -1; await slSave(`Saved ${l.name}`);
  }
  else if (b.dataset.del) {
    const i = +b.dataset.del; if (slSure !== i) { slSure = i; renderStuLists(); return; }
    const nm = ls[i].name; ls.splice(i, 1); slSure = -1; await slSave(`Removed ${nm} from ${slName}`);
  }
  else if (b.id === 'dwAddList') {
    const src = libLists.find(l => l.name === $('#dwLib').value); if (!src) return;
    ls.push({ name: src.name, colour: src.colour, words: listWordArr(src.words).map(w => ({ w, known: false, status: 'Not seen yet', changed: '' })) });
    applyStatus([ls[ls.length - 1]], await wordEvidence(slName));
    await slSave(`Added ${src.name}`);
  }
  else if (b.id === 'dwCopyGo') {
    const to = [...document.querySelectorAll('#dwCopy input[value]:checked')].map(x => x.value); if (!to.length) { $('#dwMsg').textContent = 'Tick the students to copy to.'; return; }
    try {
      for (const n of to) {      // same-named lists get any missing words (as learning); their ticks are kept
        const theirs = await loadStuLists(n, true);
        for (const l of ls) {
          let t = theirs.find(x => x.name.toLowerCase() === l.name.toLowerCase());
          if (!t) theirs.push(t = { name: l.name, colour: l.colour, words: [] });
          const have = new Set(t.words.map(x => x.w.toLowerCase()));
          for (const x of l.words) if (!have.has(x.w.toLowerCase())) t.words.push({ w: x.w, known: false, status: 'Not seen yet', changed: '' });
        }
        applyStatus(theirs, await wordEvidence(n)); await saveStuLists(n);
      }
      for (const x of document.querySelectorAll('#dwCopy input:checked')) x.checked = false;
      $('#dwMsg').textContent = `✓ Copied ${ls.length} list${ls.length === 1 ? '' : 's'} to ${to.length} student${to.length === 1 ? '' : 's'} (each student’s known words come from their own readings).`;
    } catch (err) { console.warn(err); $('#dwMsg').textContent = 'Couldn’t copy to every student. Is a word lists file open in Excel?'; }
  }
  else if (b.id === 'dwClose') $('#dlgStuLists').close();
});
$('#dwCopy').addEventListener('change', e => { const c = e.target.dataset.cls; if (c !== undefined) for (const x of e.target.closest('fieldset').querySelectorAll('input[value]')) x.checked = e.target.checked; });
$('#btnStuLists').onclick = () => openStuLists();
applyLists();      // no student chosen yet: no list colours
/* ---------- a suggested word list for one child, from their readings (9 Dec 2026, Ev) ----------
   Every word they've read, with what happened each time: clean (correct, no marks), shaky (correct but self-corrected,
   hesitated, sounded out, repeated or appealed), error, or told. Words only ever seen with a capital (names) are left out.
     Known       read cleanly at least twice, including the last two times: a few, for confidence (longer words first)
     Trickier    shaky or wrong at some point but not stuck: worth practising
     Very hard   wrong the last time and wrong more than once, or told the last time: a small stretch set */
const SHAKY = new Set(['Self-corrected', 'Hesitated', 'Sounded out', 'Repeated', 'Appealed']);
async function suggestWords(name, n = { known: 4, tricky: 6, hard: 3 }) {
  const words = {}; if (!root || typeof readStudent !== 'function') return null;
  const { sDir, reads } = await readStudent(name); if (!sDir) return null;
  for (const x of reads) {
    if (!x.base) continue;
    const f = await fileIn(sDir, x.base + ' - words.csv'); if (!f) continue;
    const rows = parseCsv(await f.text()), h = rows[0] || [], cW = h.indexOf('Word'), cR = h.indexOf('Result'), cM = h.indexOf('Marks'), once = {};
    const rank = { clean: 0, shaky: 1, err: 2, told: 3 };
    for (const r of rows.slice(1)) {
      const raw = String(r[cW] || '').replace(/[^\p{L}\p{N}'’-]/gu, ''), k = wkey(raw), res = r[cR]; if (!k || res === 'Not read' || res === 'Inserted') continue;
      const m = String(r[cM] || '').split(';').map(s => s.trim()), o = res === 'Error' ? (m.includes('Told') ? 'told' : 'err') : m.some(t => SHAKY.has(t)) ? 'shaky' : 'clean';
      if (!once[k] || rank[o] > rank[once[k].o]) once[k] = { o, raw };
    }
    for (const [k, { o, raw }] of Object.entries(once)) { const w = words[k] = words[k] || { w: k, lower: false, hist: [], top: 0 };
      if (raw[0] === raw[0].toLowerCase()) w.lower = true; w.hist.push({ when: x.when, o }); if (x.diff != null) w.top = Math.max(w.top, x.diff); }
  }
  const all = Object.values(words).filter(w => w.lower && w.w.length > 1).map(w => { const H = w.hist.sort((a, b) => a.when - b.when), last = H[H.length - 1].o;
    return { ...w, n: H.length, last, bad: H.filter(h => h.o === 'err' || h.o === 'told').length, told: H.filter(h => h.o === 'told').length, shaky: H.filter(h => h.o === 'shaky').length,
      clean2: H.length >= 2 && H.slice(-2).every(h => h.o === 'clean'), lastWhen: +H[H.length - 1].when }; });
  const hard = all.filter(w => (w.last === 'err' && w.bad >= 2) || w.last === 'told').sort((a, b) => (b.bad + b.told) - (a.bad + a.told) || b.lastWhen - a.lastWhen).slice(0, n.hard);
  const tricky = all.filter(w => !hard.includes(w) && !w.clean2 && (w.bad || w.shaky)).sort((a, b) => (b.last !== 'clean') - (a.last !== 'clean') || (b.bad * 2 + b.shaky) - (a.bad * 2 + a.shaky) || b.lastWhen - a.lastWhen).slice(0, n.tricky);
  const known = all.filter(w => w.clean2).sort((a, b) => (b.w.length + b.top / 8) - (a.w.length + a.top / 8)).slice(0, n.known);
  return { known, tricky, hard, seen: all.length };
}
// the three kinds of suggested word, each saved as its own colour-coded list ("Known words · 9 Dec" and so on)
const SUG_KINDS = [{ k: 'known', t: 'Known words', c: '#0f766e', why: 'read with no marks the last two times: for confidence' },
  { k: 'tricky', t: 'Trickier words', c: '#257de0', why: 'self-corrected, hesitated, sounded out or wrong at some point: practise these' },
  { k: 'hard', t: 'Very hard words', c: '#7c3aed', why: 'wrong more than once, or told last time: a small stretch' }];
const sugKindOf = listName => SUG_KINDS.find(x => String(listName).startsWith(x.t + ' · '));
async function addSuggestedList(name, S) {
  const ls = await loadStuLists(name, true), day = new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }), made = [];
  for (const K of SUG_KINDS) { const W = (S[K.k] || []).map(w => w.w); if (!W.length) continue;
    let ln = `${K.t} · ${day}`, i = 2; while (ls.some(l => l.name === ln)) ln = `${K.t} · ${day} (${i++})`;
    ls.push({ name: ln, colour: K.c, words: W.map(w => ({ w, known: false, status: 'Not seen yet', changed: '' })) }); made.push(ln); }
  stuLists[name] = ls; await saveStuLists(name); return made;
}
