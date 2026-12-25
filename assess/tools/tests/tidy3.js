// Part 3 of the page tidy-up (25 Dec 2026): Record sidebar folds, Rebuild masters on Admin, Students picker / change / ⋯ menu, Home "This term so far".
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
 const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
 let n = 0; const ok = (c, m) => { n++; console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
 await p.goto('http://localhost:8800/assess/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rrt-fr-skip', '1'); localStorage.setItem('rrt-term-week', JSON.stringify({ term: '4', week: '9' })); });
 await p.reload(); await p.evaluate(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 });
 // Home
 await p.evaluate(() => showView('home')); await p.waitForFunction(() => $('.termSoFar'), null, { timeout: 30000 });
 const h = await p.evaluate(() => ({ t: $('.termSoFar').innerText, gaps: termNotHeard().gaps.length }));
 ok(/heard in Term 4/.test(h.t) && (h.gaps ? /Record the \d+ not heard yet/.test(h.t) : true), 'home: ' + h.t.replace(/\n/g, ' / '));
 await p.screenshot({ path: '/tmp/t3-home.png' });
 // Record sidebar
 await p.evaluate(() => showView('record')); await p.waitForTimeout(800);
 const r = await p.evaluate(() => ({ key: $('details[data-fold="rec-key"]').open, row: $('details[data-fold="rec-row"]').open, pen: $('details[data-fold="rec-pen"]').open, live: $('.liveLine').innerText,
   inPen: !!$('details[data-fold="rec-pen"] #penOnly') && !!$('details[data-fold="rec-pen"] #extras'), rebuild: !!$('#recView #btnRebuild, aside #btnRebuild') }));
 ok(r.key && !r.row && !r.pen, 'record: stroke key open the first time, spreadsheet row and pen settings folded');
 ok(/Words read .* · Errors .* · Accuracy/.test(r.live), 'live counts on one line: ' + r.live);
 ok(r.inPen && !r.rebuild, 'pen only and extra marks under ⚙ Pen settings; Rebuild masters gone from Record');
 await p.evaluate(() => { $('#dlgTerm').open && $('#dlgTerm').close(); $('details[data-fold="rec-key"]').open = false; }); await p.waitForTimeout(300); await p.reload(); await p.waitForTimeout(1500);
 ok(await p.evaluate(() => !$('details[data-fold="rec-key"]').open), 'closing the stroke key is remembered after reload');
 await p.evaluate(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 });
 // Admin
 await p.evaluate(() => showView('admin')); await p.waitForFunction(() => $('#btnRebuild'), null, { timeout: 30000 });
 await p.click('#btnRebuild'); await p.waitForTimeout(1500);
 ok(await p.evaluate(() => /rebuilt/.test(document.body.innerText)), 'Admin: Rebuild masters works');
 // Students
 await p.evaluate(() => showView('students')); await p.waitForFunction(() => $('#stuGrpSel'), null, { timeout: 30000 });
 const s = await p.evaluate(() => ({ opts: $('#stuGrpSel').options.length, groups: [...$('#stuGrpSel').querySelectorAll('optgroup')].map(g => g.label), chg: [...document.querySelectorAll('.stuTbl .chgN')].length, spark: !!$('.stuTbl svg'), menus: document.querySelectorAll('.moreMenu').length, rows: document.querySelectorAll('.stuTbl .stRow').length }));
 ok(s.opts > 3 && s.groups.includes('Classes'), 'students: picker with ' + s.opts + ' choices in ' + s.groups.join(', '));
 ok(s.chg > 0 && !s.spark, 'progress shown as a change number, no lines');
 ok(s.menus === s.rows && s.rows > 0, 'a ⋯ menu on every row');
 await p.selectOption('#stuGrpSel', { label: '1R' }); await p.waitForTimeout(800);
 ok(await p.evaluate(() => $('.stuTop h1').textContent === '1R'), 'choosing 1R in the picker shows 1R');
 await p.click('.stuTbl .stRow .moreMenu > summary'); await p.waitForTimeout(200);
 ok(await p.evaluate(() => $('.moreMenu[open] [data-sum]') && $('.moreMenu[open] [data-sum]').offsetWidth > 0), '⋯ opens Summary, Word lists and Remove');
 await p.screenshot({ path: '/tmp/t3-students.png' });
 await p.click('.stuTop h1'); ok(await p.evaluate(() => !$('.moreMenu[open]')), 'a click elsewhere closes it');
 await p.check('#stuSpark'); await p.waitForTimeout(500);
 ok(await p.evaluate(() => !!$('.stuTbl svg') && localStorage.getItem('rrt-stu-spark') === '1'), 'Show progress lines draws them, and is remembered');
 ok(!errs.length, 'no errors ' + errs.join(' | '));
 console.log(n + ' checks'); await b.close(); })();
