// End-to-end check of every create / edit / rename / delete in Reading check, against a fresh folder (OPFS).
// After each step it reads the files back and prints PASS / FAIL.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text()); });
  let lastStep = 'start';
  p.on('console', m => { if (m.text().startsWith('SAVEERR')) console.log(m.text(), '· after step:', lastStep); });
  let pass = 0, fail = 0; const ok = (name, cond, extra = '') => { lastStep = name; cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`); };
  await p.goto('http://localhost:8800/assess/'); await p.waitForTimeout(1000);
  await p.evaluate(async () => { const d = await navigator.storage.getDirectory(); try { await d.removeEntry('CRUD', { recursive: true }); } catch { } await window.__useFolder(await d.getDirectoryHandle('CRUD', { create: true })); });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const d = $('#dlgSaveErr'); new MutationObserver(() => { if (d.open) console.log('SAVEERR ' + d.innerText.replace(/\s+/g, ' ').slice(0, 300)); }).observe(d, { attributes: true, attributeFilter: ['open'] }); });
  // helpers in the page: read a file / list a folder by path
  await p.evaluate(() => {
    window.T = {
      dir: async path => { let d = root; for (const x of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(x); return d; },
      ls: async path => { try { const d = await T.dir(path), o = []; for await (const [n] of d.entries()) o.push(n); return o.sort(); } catch { return null; } },
      rd: async path => { const parts = path.split('/'); try { return await readText(await T.dir(parts.slice(0, -1).join('/')), parts.at(-1)); } catch { return null; } },
      csv: async path => parseCsv(await T.rd(path) || ''),
    };
    window.ask = async () => true;      // say yes to every "Are you sure?"
  });
  const ls = path => p.evaluate(x => T.ls(x), path), rd = path => p.evaluate(x => T.rd(x), path), csv = path => p.evaluate(x => T.csv(x), path);
  const stuRow = async name => { const r = await csv('Students.csv'); const h = r[0]; return { h, r: r.slice(1).find(x => `${x[0]} ${x[1]}`.trim() === name) }; };

  // ---------- 1. Students: add (first-run steps) ----------
  await p.fill('#frNames', 'Amelia Chen\nArchie Fox\nDaniel Okafor\nEvie Walsh'); await p.fill('#frClass', '1R'); await p.selectOption('#frYear', '1');
  await p.click('#frAdd'); await p.waitForTimeout(1500);
  ok('Add students: 4 rows in Students.csv', (await csv('Students.csv')).length === 5);
  ok('Add students: a folder each', JSON.stringify(await ls('Students')) === JSON.stringify(['Amelia Chen', 'Archie Fox', 'Daniel Okafor', 'Evie Walsh']));
  ok('New folder: 23 free passages + markers', (await ls('Passages')).length === 23 && !!(await rd('Expectations.csv')));

  // ---------- 2. Readings: save two for Daniel, one with a marked word ----------
  await p.selectOption('#frStu', 'Daniel Okafor'); await p.selectOption('#frTerm', '4'); await p.selectOption('#frWeek', { index: 9 });
  await p.click('#frGo'); await p.waitForTimeout(1200);
  const doReading = async markWord => {
    await p.click('#btnTime'); await p.waitForTimeout(1800);
    if (markWord) { const w = await p.$$('#passage .w'); const bx = await w[3].boundingBox(); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.waitForTimeout(300); const btn = await p.$('.wmb[data-t="Told"]'); if (btn) await btn.click(); await p.waitForTimeout(300); }
    await p.click('#btnFinish'); await p.waitForTimeout(500); await p.click('#btnAll'); await p.waitForTimeout(800);
    if (await p.isVisible('#dqSkip')) { await p.click('#dqSkip'); await p.waitForTimeout(400); }
    await p.waitForTimeout(2500);
  };
  await doReading(true);
  await p.evaluate(() => { $('#dlgResult').open && $('#dlgResult').close(); resetReading && resetReading(); }).catch(() => { });
  await p.evaluate(() => { showView('record'); $('#student').value = 'Daniel Okafor'; $('#student').dispatchEvent(new Event('change')); }); await p.waitForTimeout(500);
  await doReading(false);
  await p.evaluate(() => { $('#dlgResult').open && $('#dlgResult').close(); }).catch(() => { });
  let dan = await ls('Students/Daniel Okafor');
  const readDirs = dan.filter(n => /^\d{4}-\d\d-\d\d/.test(n));
  ok('Save reading: 2 reading folders', readDirs.length === 2, readDirs.join(' | '));
  ok('Save reading: readings.csv has 2 rows', (await csv('Students/Daniel Okafor/Daniel Okafor - readings.csv')).length === 3);
  ok('Save reading: masters rebuilt', ((await csv('Master - all readings.csv')).length) === 3 && ((await csv('Master - latest per student.csv')).length) >= 2);
  const files0 = await ls('Students/Daniel Okafor/' + readDirs[0]);
  ok('Save reading: recording, sheet, words in the folder', files0.some(f => /\.(mp3|webm|wav)$/.test(f)) && files0.some(f => /sheet/.test(f)) && files0.some(f => /words\.csv$/.test(f)), files0.join(', '));

  // ---------- 3. Students: edit year, groups (add, rename, delete), left / back, finished ----------
  await p.evaluate(() => openStudents()); await p.waitForTimeout(800);
  await p.evaluate(() => saveYG('Archie Fox', { year: '2' })); await p.waitForTimeout(600);
  ok('Edit school year', (await stuRow('Archie Fox')).r[3] === '2', JSON.stringify((await stuRow('Archie Fox')).r));
  await p.evaluate(() => editStudents(r => r.name === 'Archie Fox' || r.name === 'Evie Walsh' ? { groups: ['Group A'] } : null)); await p.waitForTimeout(500);
  await p.evaluate(() => loadStudents(true)); await p.evaluate(() => { $('#dlgStudents').close(); openStudents(); }); await p.waitForTimeout(600);
  const gcol = async n => { const { h, r } = await stuRow(n); return r[h.findIndex(x => /group/i.test(x))]; };
  ok('Add a group to 2 students', (await gcol('Archie Fox')) === 'Group A' && (await gcol('Evie Walsh')) === 'Group A');
  await p.evaluate(() => gpRename('yg:Archie Fox', 'Group A', '1 Intervention')); await p.waitForTimeout(800);
  ok('Rename a group everywhere', (await gcol('Archie Fox')) === '1 Intervention' && (await gcol('Evie Walsh')) === '1 Intervention');
  await p.evaluate(() => gpDelete('yg:Archie Fox', '1 Intervention')); await p.waitForTimeout(800);
  ok('Delete a group from everyone', !(await gcol('Archie Fox')) && !(await gcol('Evie Walsh')));
  await p.evaluate(() => setActive('Evie Walsh', false)); await p.waitForTimeout(400);
  const act = async n => { const { h, r } = await stuRow(n); return r[h.findIndex(x => /active/i.test(x))]; };
  ok('Mark as left', (await act('Evie Walsh')) === 'N' && !(await p.evaluate(() => roster.some(x => x.name === 'Evie Walsh'))));
  await p.evaluate(() => setActive('Evie Walsh', true)); await p.waitForTimeout(400);
  ok('Bring back', (await act('Evie Walsh')) === 'Y' && (await p.evaluate(() => roster.some(x => x.name === 'Evie Walsh'))));
  await p.evaluate(() => editStudents(r => r.name === 'Amelia Chen' ? { finished: todayAu() } : null)); await p.waitForTimeout(400);
  const fin = async n => { const { h, r } = await stuRow(n); return r[h.indexOf('Finished')]; };
  ok('Mark as finished', !!(await fin('Amelia Chen')));
  await p.evaluate(() => editStudents(r => r.name === 'Amelia Chen' ? { finished: '' } : null)); await p.waitForTimeout(400);
  ok('Undo finished', (await fin('Amelia Chen')) === '');
  await p.evaluate(() => $('#dlgStudents').close());

  // ---------- 4. Passages: add, edit, rename, change capitals only, delete, ladder, questions ----------
  await p.evaluate(() => openLibrary('p')); await p.waitForTimeout(600);
  const savePassage = async (title, text, num, qs) => p.evaluate(async ([title, text, num, qs]) => {
    $('#dlName').value = title; $('#dlText').value = text; $('#dlLevel').value = num; previewForm();
    if (qs) { const t = $('#dlQs textarea, #qeText'); if (typeof qEditorFill === 'function') qEditorFill(qs); }
    await saveItem();
  }, [title, text, num, qs]);
  await p.evaluate(() => { libEdit = { item: null }; renderLibrary(); }); await savePassage('My Test Story', 'The cat sat on the mat.', 10, [{ type: 'Literal', q: 'Where did the cat sit?', a: 'On the mat' }]); await p.waitForTimeout(500);
  ok('Add passage', ((await rd('Passages/My Test Story.txt')) || '').includes('The cat sat on the mat.'));
  ok('Add passage: questions saved', ((await rd('Passages/My Test Story.txt')) || '').includes('Where did the cat sit?'));
  await p.evaluate(() => { const i = PASSAGES.findIndex(x => x.title === 'My Test Story'); libEdit = { item: PASSAGES[i] }; renderLibrary(); }); await savePassage('My Test Story', 'The cat sat on the big mat.', 12); await p.waitForTimeout(500);
  const t1 = await rd('Passages/My Test Story.txt');
  ok('Edit passage text and difficulty', (t1 || '').includes('big mat') && /Difficulty:\s*12/.test(t1 || ''));
  ok('Edit passage keeps its questions', (t1 || '').includes('Where did the cat sit?'));
  await p.evaluate(() => { const i = PASSAGES.findIndex(x => x.title === 'My Test Story'); libEdit = { item: PASSAGES[i] }; renderLibrary(); }); await savePassage('A Cat Story', 'The cat sat on the big mat.', 12); await p.waitForTimeout(500);
  let pl = await ls('Passages');
  ok('Rename passage: new file, old one gone', pl.includes('A Cat Story.txt') && !pl.includes('My Test Story.txt'));
  await p.evaluate(() => { const i = PASSAGES.findIndex(x => x.title === 'A Cat Story'); libEdit = { item: PASSAGES[i] }; renderLibrary(); }); await savePassage('A cat story', 'The cat sat on the big mat.', 12); await p.waitForTimeout(500);
  pl = await ls('Passages');
  ok('Rename, capitals only: passage still there', pl.some(f => f.toLowerCase() === 'a cat story.txt'), pl.filter(f => /cat/i.test(f)).join(', '));
  await p.evaluate(async () => { const x = PASSAGES.find(x => /^a cat story$/i.test(x.title)); await setDifficulty(x, 30); });
  ok('Move passage on the ladder', /Difficulty:\s*30/.test((await rd('Passages/' + pl.find(f => /cat story/i.test(f)))) || ''));
  await p.evaluate(async () => { const e = expectations.find(e => e.year === '1' && e.term === 2); e.num = 23; await saveExpectations(); });
  ok('Move a ⚑ marker', ((await csv('Expectations.csv')).find(r => r[0] === '1' && r[1] === '2') || [])[2] === '23');
  await p.evaluate(async () => { expectations = expectations.filter(e => !(e.year === '1' && e.term === 2)); await saveExpectations(); });
  ok('Remove a ⚑ marker', !(await csv('Expectations.csv')).some(r => r[0] === '1' && r[1] === '2'));
  await p.evaluate(async () => { await loadLibrary(); libTab = 'p'; libSure = null; renderLibrary(); });
  await p.evaluate(async () => { const k = PASSAGES.findIndex(x => /^a cat story$/i.test(x.title)); const btn = () => document.querySelector(`#dlList [data-del="${k}"]`); btn().click(); await new Promise(r => setTimeout(r, 300)); btn().click(); });
  await p.waitForTimeout(800);
  pl = await ls('Passages');
  ok('Delete passage', !pl.some(f => /cat story/i.test(f)) && pl.length === 23);
  // free passages: remove one, add it back, untouched rename
  await p.evaluate(async () => { orcPick = new Set(SAMPLE_PASSAGES.map(x => x.id).filter(id => id !== 'ORC1')); await orcApply(); }); await p.waitForTimeout(800);
  ok('Free passages: remove one', !(await ls('Passages')).includes('L01 Dot Digs.txt') && (await ls('Passages')).length === 22);
  await p.evaluate(async () => { orcPick = new Set(SAMPLE_PASSAGES.map(x => x.id)); await orcApply(); }); await p.waitForTimeout(800);
  ok('Free passages: add it back', (await ls('Passages')).includes('L01 Dot Digs.txt') && (await ls('Passages')).length === 23);

  // ---------- 5. Word lists: library add / edit / rename / delete ----------
  await p.evaluate(() => { libTab = 'l'; libEdit = { item: null }; renderLibrary(); });
  await p.evaluate(async () => { $('#dlName').value = 'Heart words'; $('#dlText').value = 'the\nsaid\nwas'; previewForm(); await saveItem(); }); await p.waitForTimeout(500);
  ok('Add library word list', ((await rd('Word lists/Heart words.txt')) || '').includes('said'));
  await p.evaluate(async () => { libEdit = { item: libLists.find(l => l.name === 'Heart words') }; renderLibrary(); $('#dlName').value = 'Tricky words'; $('#dlText').value = 'the\nsaid\nwas\nthey'; previewForm(); await saveItem(); }); await p.waitForTimeout(500);
  let wl = await ls('Word lists');
  ok('Edit + rename library list', wl.includes('Tricky words.txt') && !wl.includes('Heart words.txt') && (await rd('Word lists/Tricky words.txt')).includes('they'));

  // ---------- 6. A student's own word lists: add, edit, suggested, remove ----------
  await p.evaluate(() => $('#dlgLibrary').close());
  await p.evaluate(() => openStuLists('Daniel Okafor')); await p.waitForTimeout(800);
  await p.evaluate(async () => { $('#dwLib').value = 'Tricky words'; $('#dwAddList').click(); }); await p.waitForTimeout(800);
  const wlFile = 'Students/Daniel Okafor/Daniel Okafor - word lists.csv';
  ok("Give a child a library list", ((await rd(wlFile)) || '').includes('Tricky words'));
  await p.evaluate(async () => { document.querySelector('#dwBody [data-edit="0"]').click(); await new Promise(r => setTimeout(r, 200)); $('#dwWords').value = 'the\nsaid\nthey\nfrom'; document.querySelector('#dwBody [data-save="0"]').click(); }); await p.waitForTimeout(800);
  let wf = await rd(wlFile) || '';
  ok("Edit a child's list", wf.includes('from') && !/\bwas\b/.test(wf));
  await p.evaluate(async () => { const S = await suggestWords('Daniel Okafor'); await addSuggestedList('Daniel Okafor', S); }); await p.waitForTimeout(800);
  wf = await rd(wlFile) || '';
  ok('Save suggested word lists', /Known words|Trickier words|Very hard words/.test(wf), (wf.match(/^[^,\n]*words[^,\n]*/gim) || []).slice(0, 6).join(' / '));
  await p.evaluate(async () => { $('#dlgStuLists').open || await openStuLists('Daniel Okafor'); renderStuLists(); const btn = () => document.querySelector('#dwBody [data-del="0"]'); btn().click(); await new Promise(r => setTimeout(r, 200)); btn().click(); }); await p.waitForTimeout(800);
  wf = await rd(wlFile) || '';
  ok("Remove a child's list", !wf.includes('Tricky words'));
  await p.evaluate(() => $('#dlgStuLists').close());
  // library list delete
  await p.evaluate(async () => { openLibrary('l'); await new Promise(r => setTimeout(r, 300)); const k = libLists.findIndex(l => l.name === 'Tricky words'); const btn = () => document.querySelector(`#dlList [data-del="${k}"]`); btn().click(); await new Promise(r => setTimeout(r, 200)); btn().click(); }); await p.waitForTimeout(800);
  ok('Delete library word list', !(await ls('Word lists') || []).includes('Tricky words.txt'));
  await p.evaluate(() => $('#dlgLibrary').close());

  // ---------- 7. Delete a reading (from the child's summary) ----------
  await p.evaluate(async () => { allData = null; wantStudent = 'Daniel Okafor'; sumMode = 'one'; showView('sum'); }); await p.waitForTimeout(3000);
  await p.waitForFunction(() => sumData && sumData.name === 'Daniel Okafor' && sumData.reads && sumData.reads.length === 2, null, { timeout: 20000 });
  const before = (await csv('Students/Daniel Okafor/Daniel Okafor - readings.csv')).length - 1;
  await p.evaluate(async () => { const x = sumData.reads[sumData.reads.length - 1]; await deleteReading(x); }); await p.waitForTimeout(2500);
  dan = await ls('Students/Daniel Okafor');
  ok('Delete reading: row removed', (await csv('Students/Daniel Okafor/Daniel Okafor - readings.csv')).length - 1 === before - 1);
  ok('Delete reading: its folder removed', dan.filter(n => /^\d{4}-\d\d-\d\d/.test(n)).length === 1, dan.join(' | '));
  ok('Delete reading: masters rebuilt', (await csv('Master - all readings.csv')).length === 2);

  // ---------- 8. Delete a student permanently ----------
  await p.evaluate(() => deleteStudent('Archie Fox')); await p.waitForTimeout(800);
  ok('Delete student: row gone', !(await stuRow('Archie Fox')).r);
  ok('Delete student: folder gone', !(await ls('Students')).includes('Archie Fox'));
  ok('Delete student: off the list in the app', !(await p.evaluate(() => roster.some(x => x.name === 'Archie Fox'))));

  // ---------- 8b. Redo, and deletes that fail (a file open in another program) ----------
  await p.evaluate(() => { showView('record'); $('#student').value = 'Evie Walsh'; $('#student').dispatchEvent(new Event('change')); }); await p.waitForTimeout(600);
  await p.click('#btnTime'); await p.waitForTimeout(1500); await p.click('#btnFinish'); await p.waitForTimeout(500); await p.click('#btnAll'); await p.waitForTimeout(800);
  if (await p.isVisible('#dqSkip')) { await p.click('#dqSkip'); await p.waitForTimeout(400); }
  await p.waitForTimeout(2500);
  const evBefore = await ls('Students/Evie Walsh');
  await p.evaluate(() => $('#btnRedo').click()); await p.waitForTimeout(2500);
  const evAfter = await ls('Students/Evie Walsh');
  ok('Redo removes the attempt', evBefore.some(n => /^\d{4}-/.test(n)) && !evAfter.some(n => /^\d{4}-/.test(n)) && !evAfter.includes('Evie Walsh - readings.csv'), `${evBefore.join(', ')} → ${evAfter.join(', ')}`);
  await p.evaluate(() => { window.__rm = FileSystemDirectoryHandle.prototype.removeEntry; FileSystemDirectoryHandle.prototype.removeEntry = async function () { const e = new Error('locked'); e.name = 'NoModificationAllowedError'; throw e; }; });
  await p.evaluate(async () => { openLibrary('p'); await new Promise(r => setTimeout(r, 300)); const k = PASSAGES.findIndex(x => /Dot Digs/.test(x.title)); const btn = () => document.querySelector(`#dlList [data-del="${k}"]`); btn().click(); await new Promise(r => setTimeout(r, 200)); btn().click(); await new Promise(r => setTimeout(r, 500)); });
  ok('Passage that can’t be deleted: says so, file kept', (await p.evaluate(() => $('#dlMsg').textContent)).startsWith('Couldn’t remove') && (await ls('Passages')).includes('L01 Dot Digs.txt'), await p.evaluate(() => $('#dlMsg').textContent));
  await p.evaluate(() => $('#dlgLibrary').close());
  const leftOver = await p.evaluate(() => deleteStudent('Evie Walsh'));
  await p.evaluate(() => { FileSystemDirectoryHandle.prototype.removeEntry = window.__rm; });
  ok('Student whose folder can’t be deleted: off the list, folder kept, reported', leftOver === true && !(await stuRow('Evie Walsh')).r && (await ls('Students')).includes('Evie Walsh'));

  // ---------- 9. Changes made outside the app (Excel, File Explorer, another computer) ----------
  await p.evaluate(async () => { const rows = parseCsv(await readText(root, 'Students.csv')); rows.push(['Zoe', 'Outside', '1R', '1', '', 'Y']); await writeFile(root, 'Students.csv', csvFile(rows)); });
  await p.evaluate(() => dispatchEvent(new Event('focus'))); await p.waitForTimeout(2000);
  ok('Student added in Excel shows up', await p.evaluate(() => roster.some(x => x.name === 'Zoe Outside')));
  await p.evaluate(async () => { await writeFile(await root.getDirectoryHandle('Passages'), 'From Notepad.txt', 'Difficulty: 9\r\n\r\nText:\r\nA dog ran.\r\n'); });
  await p.evaluate(async () => { await (await root.getDirectoryHandle('Passages')).removeEntry('L23 Volcanoes.txt'); });
  await p.evaluate(() => checkLibrary()); await p.waitForTimeout(1500);
  ok('Passage added outside shows up', await p.evaluate(() => PASSAGES.some(x => x.title === 'From Notepad')));
  ok('Passage deleted outside disappears', await p.evaluate(() => !PASSAGES.some(x => /Volcanoes/.test(x.title))));

  console.log(`\n${pass} passed, ${fail} failed`); console.log('errors:', errs);
  await b.close();
})();
