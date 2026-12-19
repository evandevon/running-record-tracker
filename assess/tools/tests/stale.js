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


  // ---------- does every screen show the change straight away? ----------
  const rowText = async (view, name, setup) => {
    await p.evaluate(([v, setup]) => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (setup) eval(setup); showView(v); }, [view, setup || '']); await p.waitForTimeout(2500);
    return p.evaluate(n => { const els = [...document.querySelectorAll('tr, li, .row, .card, .ns, div')].filter(e => e.offsetParent && e.innerText && e.innerText.includes(n) && e.innerText.length < 400);
      els.sort((a, b) => a.innerText.length - b.innerText.length); const e = els.find(e => /\d|never|today|yest|wk|Today|Never/i.test(e.innerText.replace(n, ''))) || els[0]; return e ? e.innerText.replace(/\s+/g, ' ').slice(0, 160) : '(not shown)'; }, name);
  };
  const pick = n => p.evaluate(n => [...$('#student').options].find(o => o.value === n)?.textContent || '(not in list)', n);
  const look = async (label, n) => {
    const out = { picker: await pick(n), home: await rowText('home', n), students: await rowText('students', n), myclass: await rowText('sum', n, "sumMode='cls'") };
    console.log(`\n[${label}] ${n}`); for (const k in out) console.log('   ', k.padEnd(9), out[k]); return out;
  };
  let o = await look('after 2 readings today', 'Daniel Okafor');
  ok('After reading: picker shows today', /today/i.test(o.picker), o.picker);
  ok('After reading: home lists the reading', new RegExp(new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) + '|today', 'i').test(o.home) || /Today/.test(o.home), o.home);
  ok('After reading: students shows today', /today|this week/i.test(o.students) || !/never/i.test(o.students), o.students);
  ok('After reading: my class not "never"', !/never/i.test(o.myclass), o.myclass);
  // delete both readings
  for (let i = 0; i < 2; i++) {
    await p.evaluate(() => { allData = null; wantStudent = 'Daniel Okafor'; sumMode = 'one'; showView('sum'); }); await p.waitForTimeout(2500);
    await p.waitForFunction(() => sumData && sumData.name === 'Daniel Okafor' && sumData.reads, null, { timeout: 20000 });
    await p.evaluate(async () => { const x = sumData.reads[sumData.reads.length - 1]; await deleteReading(x); }); await p.waitForTimeout(2500);
  }
  o = await look('after deleting both readings', 'Daniel Okafor');
  ok('After delete: picker shows never', /never/i.test(o.picker), o.picker);
  ok('After delete: home no longer lists it', !/Daniel Okafor.*Dec/.test(o.home), o.home);
  ok('After delete: my class shows never', /never|not read/i.test(o.myclass), o.myclass);
  // redo
  await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); showView('record'); $('#student').value = 'Evie Walsh'; $('#student').dispatchEvent(new Event('change')); }); await p.waitForTimeout(600);
  await p.click('#btnTime'); await p.waitForTimeout(1500); await p.click('#btnFinish'); await p.waitForTimeout(500); await p.click('#btnAll'); await p.waitForTimeout(800);
  if (await p.isVisible('#dqSkip')) { await p.click('#dqSkip'); await p.waitForTimeout(400); }
  await p.waitForTimeout(2500);
  ok('Reading: picker shows today', /today/i.test(await pick('Evie Walsh')), await pick('Evie Walsh'));
  console.log('PRE', await p.evaluate(() => ({ base: res && res.base, dir: res && res.dir, id: res && res.id, saving: !!saving, stu: res && res.student, inSess: session.indexOf(res) })), await ls('Students/Evie Walsh'));
  await p.evaluate(() => $('#btnRedo').click()); await p.waitForTimeout(2500);
  console.log('POST', await ls('Students/Evie Walsh'), await p.evaluate(() => $('#folderMsg') ? $('#folderMsg').innerText : '?'), await ls('Students'));
  console.log('MASTER-ALL', (await rd('Master - all readings.csv') || '').split('\n').filter(l => /Evie/.test(l)).length);
  console.log('DEBUG', await p.evaluate(async () => ({ lr: lastRead['Evie Walsh'] ? String(lastRead['Evie Walsh']) : null, sess: session.map(r => r.student), latest: (await readText(root, 'Master - latest per student.csv') || '').split('\n').filter(l => /Evie/.test(l)) })));
  o = await look('after Redo', 'Evie Walsh');
  ok('After Redo: picker shows never', /never/i.test(o.picker), o.picker);
  ok('After Redo: home no longer lists it', !/Evie Walsh.*Dec/.test(o.home), o.home);
  ok('After Redo: my class shows never', /never|not read/i.test(o.myclass), o.myclass);
  // delete a student, add a student
  await p.evaluate(() => { window.ask = async () => true; }); await p.evaluate(() => deleteStudent('Archie Fox')); await p.waitForTimeout(1500);
  o = await look('after deleting', 'Archie Fox');
  ok('Deleted student: gone from picker, home, students, my class', Object.values(o).every(v => /not (in list|shown)/.test(v)), JSON.stringify(o));
  await p.evaluate(() => addStudents(parseNames('Zara Quinn'), '1R', [], '1')); await p.waitForTimeout(1500);
  o = await look('after adding', 'Zara Quinn');
  ok('Added student: in picker, students, my class', [o.picker, o.students, o.myclass].every(v => !/not (in list|shown)/.test(v)), JSON.stringify(o));

  console.log(`\n${pass} passed, ${fail} failed`); console.log('errors:', errs);
  await b.close();
})();
