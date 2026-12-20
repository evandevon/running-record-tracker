// Over the years (21 Dec 2026): figures against expected, Year figures.csv (frozen rows, archived children counted), the demo's past years.
// Needs the server on port 8800 and PLAYWRIGHT=<path to playwright>.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text()); });
  let pass = 0, fail = 0; const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`); };
  const ev = (fn, a) => p.evaluate(fn, a);
  await p.goto('http://localhost:8800/assess/'); await p.waitForTimeout(1000);
  // ---- the demo: past years already there
  await ev(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 }); await p.waitForTimeout(1000);
  await ev(() => { sumMode = 'yrs'; showView('sum'); }); await p.waitForFunction(() => /How does this year compare/.test($('#sumBody').textContent), null, { timeout: 60000 });
  const Y = new Date().getFullYear(), t1 = await p.innerText('#sumBody');
  ok('Demo: Over the years shows three years', t1.includes(String(Y)) && t1.includes(String(Y - 1)) && t1.includes(String(Y - 2)), t1.slice(0, 300));
  ok('Demo: answer sentence and change column', /on track or above/.test(t1) && /points/.test(t1));
  ok('Demo: a chart per year level', (await p.$$('.yrsGrid svg')).length === 3);
  await p.screenshot({ path: 'years-school.png', fullPage: true });
  await p.click('[data-ysy="1"]'); await p.waitForTimeout(500);
  const t2 = await p.innerText('#sumBody');
  ok('Demo: Year 1 page', /Is Year 1 doing better than last year’s Year 1\?/.test(t2) && (await p.$$('.yrsBarRow')).length >= 6, t2.slice(0, 300));
  await p.screenshot({ path: 'years-y1.png', fullPage: true });
  await p.click('[data-yterm="2"]'); await p.waitForTimeout(400);
  ok('Compare at Term 2', /in Term 2/.test(await p.innerText('.yrsAns')));
  await p.click('[data-ysy=""]'); await p.waitForTimeout(400);
  ok('Back to all years', /How does this year compare/.test(await p.innerText('#sumBody')));
  // the live figures agree with the Whole school tab's rule (on track or above of those measured)
  const chk = await ev(async () => { const F = await figuresNow(), r = F.get(`${new Date().getFullYear()}|1|4`); return r; });
  ok('Live Year 1 Term 4 row', chk && chk.Read > 0 && chk['On track or above %'] !== '', JSON.stringify(chk));
  await ev(() => { $('#demoLeave').click(); }); await p.waitForTimeout(1500);
  // ---- a fresh folder: save, archive, frozen rows
  await ev(async () => { window.ask = async () => true; const d = await navigator.storage.getDirectory(); try { await d.removeEntry('YRS', { recursive: true }); } catch { } await window.__useFolder(await d.getDirectoryHandle('YRS', { create: true })); });
  await p.waitForTimeout(1200);
  await ev(async () => {
    await addStudents([{ first: 'Ann', last: 'A' }, { first: 'Ben', last: 'B' }, { first: 'Cat', last: 'C' }], '1R', [], '1');
    const Y = new Date().getFullYear(), mk = async (name, rows) => { const sd = await (await root.getDirectoryHandle(STUDENTS)).getDirectoryHandle(name, { create: true });
      await writeFile(sd, `${name} - readings.csv`, csvFile([['Reading ID', 'Date', 'Term', 'Week', 'Student', 'School year', 'Passage', 'Difficulty (1-100)', 'Accuracy %'], ...rows.map(([t, d, a], i) => [`X${i}`, `0${2 + t}/0${t + 2}/${Y}`.replace(/^0(\d\d)/, '$1'), t, 3, name, '1', 'P', d, a])])); };
    // Year 1 expected: T1 20, T2 24 (free markers). Ann on track T1 (20), above T2 (28); Ben below (14, 18); Cat on track, but T2 read at 85% → counts her T1 book only
    await mk('Ann A', [[1, 20, 95], [2, 28, 94]]); await mk('Ben B', [[1, 14, 96], [2, 18, 92]]); await mk('Cat C', [[1, 20, 95], [2, 26, 85]]);
    allData = null;
  });
  const F1 = await ev(async () => { const F = await figuresNow(), Y = new Date().getFullYear(); return [F.get(`${Y}|1|1`), F.get(`${Y}|1|2`)]; });
  ok('Figures T1: 3 read, 2 on track, 1 below, 67%', F1[0] && F1[0].Read === 3 && F1[0]['On track'] === 2 && F1[0].Below === 1 && F1[0]['On track or above %'] === 67, JSON.stringify(F1[0]));
  ok('Figures T2: book under 90% doesn’t count (Cat below); Ann above', F1[1] && F1[1].Above === 1 && F1[1]['On track or above %'] === 33, JSON.stringify(F1[1]));
  ok('Middle child in terms', F1[0]['Middle child (terms)'] === 0 && F1[1]['Middle child (terms)'] === 0, `${F1[0]['Middle child (terms)']} / ${F1[1]['Middle child (terms)']}`);
  await ev(() => archiveStudent('Ben B')); await ev(() => { allData = null; });
  const F2 = await ev(async () => { const F = await figuresNow(); return F.get(`${new Date().getFullYear()}|1|1`); });
  ok('Archived children still counted', F2.Read === 3, JSON.stringify(F2));
  await ev(() => saveFigures(true));
  const saved = await ev(async () => parseCsv(await readText(root, FIG_FILE)));
  ok('Year figures.csv saved with Final rows', saved.length === 3 && saved[0].join(',').startsWith('Year,School year,Term,Read') && saved[1][13] === 'Yes', JSON.stringify(saved[1]));
  // a Final row never changes: delete Ann's readings and save again
  await ev(async () => { await (await (await root.getDirectoryHandle(STUDENTS)).getDirectoryHandle('Ann A')).removeEntry('Ann A - readings.csv'); allData = null; await saveFigures(false); });
  const saved2 = await ev(async () => parseCsv(await readText(root, FIG_FILE)));
  ok('Final rows kept as saved', JSON.stringify(saved2) === JSON.stringify(saved));
  // markers changed → †
  await ev(async () => { await writeFile(root, 'Expectations.csv', csvFile([['School year', 'Term', 'Difficulty'], ['1', 1, 22], ['1', 2, 26]])); allData = null; sumMode = 'yrs'; showView('sum'); });
  await p.waitForTimeout(2500);
  ok('Different ⚑ markers shown with †', /†/.test(await p.innerText('#sumBody')));
  // Admin button
  await ev(() => showView('admin')); await p.waitForTimeout(2000);
  ok('Admin: figures note and button', /Year figures\.csv: \d{4}/.test(await p.innerText('#adNy')) && !!(await p.$('[data-ny="figures"]')));
  ok('No page errors', !errs.length, errs.join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
