// End-to-end check of every create / edit / rename / delete in Reading check, against a fresh folder (OPFS).
// After each step it reads the files back and prints PASS / FAIL.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log('CONSOLE-ERROR after', lastStep, JSON.stringify(m.location()), m.args().length); } }); p.on('pageerror', e => console.log('PAGEERROR after', lastStep, e.stack));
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
  const pi0 = await p.evaluate(() => $('#passageSel').value);
  await doReading(true);
  await p.evaluate(() => { $('#dlgResult').open && $('#dlgResult').close(); resetReading && resetReading(); }).catch(() => { });
  await p.evaluate(() => { showView('record'); $('#student').value = 'Daniel Okafor'; $('#student').dispatchEvent(new Event('change')); }); await p.waitForTimeout(500);
  await p.waitForTimeout(1200); await p.evaluate(pi => { $('#passageSel').value = pi; $('#passageSel').dispatchEvent(new Event('change')); }, pi0); await p.waitForTimeout(300);      // the same passage again (the app now suggests a new one)
  await doReading(false);
  await p.evaluate(() => { $('#dlgResult').open && $('#dlgResult').close(); }).catch(() => { });
  let dan = await ls('Students/Daniel Okafor');
  const readDirs = dan.filter(n => /^\d{4}-\d\d-\d\d/.test(n));
  ok('Save reading: 2 reading folders', readDirs.length === 2, readDirs.join(' | '));
  ok('Save reading: readings.csv has 2 rows', (await csv('Students/Daniel Okafor/Daniel Okafor - readings.csv')).length === 3);
  ok('Save reading: masters rebuilt', ((await csv('Master - all readings.csv')).length) === 3 && ((await csv('Master - latest per student.csv')).length) >= 2);
  const files0 = await ls('Students/Daniel Okafor/' + readDirs[0]);
  ok('Save reading: recording, sheet, words in the folder', files0.some(f => /\.(mp3|webm|wav)$/.test(f)) && files0.some(f => /sheet/.test(f)) && files0.some(f => /words\.csv$/.test(f)), files0.join(', '));


  // ---------- passage moves with readings (Ev, 11 Dec 2026) ----------
  const DAN = 'Students/Daniel Okafor/Daniel Okafor - readings.csv';
  const title = (await csv(DAN))[1][(await csv(DAN))[0].indexOf('Passage')];
  const rows = async () => { const r = await csv(DAN), h = r[0]; return r.slice(1).map(x => ({ d: x[h.indexOf('Difficulty (1-100)')], w: h.includes('Difficulty when read') ? x[h.indexOf('Difficulty when read')] : '', f: h.includes('Follows ladder') ? x[h.indexOf('Follows ladder')] : '', p: x[h.indexOf('Passage')] })); };
  const master = async () => { const r = await csv('Master - all readings.csv'), h = r[0]; return r.slice(1).map(x => x[h.indexOf('Difficulty (1-100)')]); };
  const pnum = t => p.evaluate(t => PASSAGES.find(x => x.title === t)?.num, t);
  const start = (await rows())[0].d; console.log('passage:', title, 'difficulty', start, 'readings', (await rows()).length);
  await p.evaluate(() => { $('#navPassages').click(); }); await p.waitForTimeout(800);
  const move = async (t, n, button) => {
    await p.evaluate(([t, n]) => { window.__mv = moveItem('p:' + PASSAGES.findIndex(x => x.title === t), n); }, [t, n]);
    await p.waitForTimeout(1200); const open = await p.evaluate(() => $('#dlgMove').open);
    const text = open ? await p.evaluate(() => $('#dlgMove').innerText) : '';
    if (open && button) await p.click('#' + button);
    await p.evaluate(() => window.__mv); await p.waitForTimeout(800);
    return { open, text, msg: await p.evaluate(() => $('#dlMsg').textContent) };
  };
  let m = await move(title, +start + 2, 'dmvCancel');
  ok('Move: asks when the passage has readings', m.open && /2 readings by 1 child/.test(m.text), m.text.replace(/\s+/g, ' ').slice(0, 120));
  ok('Move cancelled: passage and readings unchanged', await pnum(title) == start && (await rows()).every(r => r.d == start) && /Difficulty:\s*/.test(await rd('Passages/' + title + '.txt') || 'Difficulty: ') );
  m = await move(title, +start + 2, 'dmvUpdate');
  let R = await rows();
  ok('Move → Update: readings take the new number', R.every(r => r.d == +start + 2), JSON.stringify(R));
  ok('Move → Update: number when read kept', R.every(r => r.w == start));
  ok('Move → Update: masters match', (await master()).every(d => d == +start + 2));
  ok('Move → Update: message says so', /2 readings updated/.test(m.msg), m.msg);
  m = await move(title, +start + 3);
  R = await rows();
  ok('Second move (▲): no second question, readings follow', !m.open && R.every(r => r.d == +start + 3 && r.w == start), JSON.stringify(R));
  // edit form: rename + new difficulty
  await p.evaluate(() => $('#dlgLibrary').close()); await p.waitForTimeout(300);
  await p.evaluate(() => $('#navPassages').click()); await p.waitForTimeout(800);
  const k = await p.evaluate(t => [...document.querySelectorAll('[data-edit]')].findIndex(b => b.closest('tr,li,div')?.textContent.includes(t)), title);
  const btns = await p.$$('[data-edit]'); await btns[k].click(); await p.waitForTimeout(400);
  const newTitle = title + ' renamed';
  await p.fill('#dlName', newTitle); await p.fill('#dlLevel', String(+start + 5));
  await p.evaluate(() => { window.__sv = saveItem(); }); await p.waitForTimeout(1200);
  const askedEdit = await p.evaluate(() => $('#dlgMove').open); if (askedEdit) await p.click('#dmvUpdate');
  await p.evaluate(() => window.__sv); await p.waitForTimeout(1500);
  R = await rows();
  ok('Edit form: asks when the difficulty changes', askedEdit);
  ok('Edit form: readings renamed and updated', R.every(r => r.p === newTitle && r.d == +start + 5 && r.w == start), JSON.stringify(R) + ' · ' + await p.evaluate(() => $('#dlMsg').textContent));
  ok('Edit form: masters match', (await master()).every(d => d == +start + 5));
  // keep
  await p.evaluate(() => $('#dlgLibrary').close()); await p.waitForTimeout(300);
  await p.evaluate(() => $('#navPassages').click()); await p.waitForTimeout(800);
  m = await move(newTitle, +start + 8, 'dmvKeep');
  R = await rows();
  ok('Move → Keep: readings stay, marked', R.every(r => r.d == +start + 5 && /^no$/i.test(r.f)), JSON.stringify(R) + ' · ' + m.msg);
  ok('Move → Keep: passage moved', await pnum(newTitle) == +start + 8);
  m = await move(newTitle, +start + 9);
  ok('Kept readings: later moves don’t ask', !m.open && (await rows()).every(r => r.d == +start + 5));
  // summary shows the kept number
  await p.evaluate(() => $('#dlgLibrary').close());
  await p.evaluate(() => { allData = null; wantStudent = 'Daniel Okafor'; sumMode = 'one'; showView('sum'); openSummaries(true); });
  await p.waitForFunction(() => typeof sumData !== 'undefined' && sumData && sumData.name === 'Daniel Okafor', null, { timeout: 15000 }).catch(() => { });
  await p.waitForTimeout(1200);
  const sum = await p.evaluate(() => sumData.reads.map(x => [x.diff, x.kept]));
  ok('Summary: kept readings use their own number', sum.every(([d, k]) => d == +start + 5 && k), JSON.stringify(sum));
  ok('Summary table shows (kept)', await p.evaluate(() => document.body.innerText.includes('(kept)')));
  // outside the app: one reading set back to follow, passage file edited by hand
  await p.evaluate(async t => { const r = await T.csv(t), h = r[0], i = h.indexOf('Follows ladder'); r[1][i] = ''; await writeFile(await T.dir('Students/Daniel Okafor'), 'Daniel Okafor - readings.csv', csvFile(r)); }, DAN);
  await p.evaluate(async ([t, n]) => { const d = await T.dir('Passages'), f = t + '.txt', x = await readText(d, f); await writeFile(d, f, x.replace(/Difficulty:\s*\d+/, 'Difficulty: ' + n)); await loadLibrary(); }, [newTitle, +start + 12]);
  await p.waitForTimeout(3000);
  R = await rows();
  ok('Passage changed outside the app: following reading catches up, kept one stays', R[0].d == +start + 12 && R[1].d == +start + 5 && /^no$/i.test(R[1].f), JSON.stringify(R));
  ok('… masters match', JSON.stringify((await master()).sort()) === JSON.stringify([String(+start + 12), String(+start + 5)].sort()), JSON.stringify(await master()));
  // a passage with no readings moves without asking
  const other = await p.evaluate(t => PASSAGES.find(x => x.title !== t && x.num > 5).title, newTitle);
  await p.evaluate(() => $('#navPassages').click()); await p.waitForTimeout(800);
  m = await move(other, (await pnum(other)) + 1);
  ok('No readings: moves without asking', !m.open && /difficulty/.test(m.msg), m.msg);

  console.log(`\n${pass} passed, ${fail} failed`); console.log('errors:', errs);
  await b.close();
})();
