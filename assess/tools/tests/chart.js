// One student's difficulty chart (19 Dec 2026): year levels on the right, group columns, All years / This year; readings save Groups.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
 const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errs = [];  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && errs.push(m.text()));
 let n = 0; const ok = (c, m) => { n++; console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
 await p.goto('http://localhost:8800/assess/'); await p.evaluate(() => { localStorage.setItem('rrt-fr-skip', '1'); localStorage.setItem('rrt-term-week', JSON.stringify({ term: '4', week: '9' })); localStorage.removeItem('rrt-chgroups'); localStorage.removeItem('rrt-chyears'); });
 await p.reload(); await p.evaluate(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 });
 const kid = await p.evaluate(() => roster.find(s => s.groups.some(g => /Intervention/.test(g)) && !s.finished)?.name); ok(!!kid, 'a child in Intervention: ' + kid);
 await p.evaluate(n => { wantStudent = n; sumMode = 'one'; showView('sum'); openSummaries(true); }, kid); await p.waitForFunction(() => $('#chDiff svg'), null, { timeout: 30000 }).catch(async () => console.log('view:', await p.evaluate(() => [sumMode, !!$('#chDiff'), $('#sumBody').innerText.slice(0, 200)]))); await p.waitForTimeout(500);
 const c = await p.evaluate(() => ({ cols: [...$('#chDiff').querySelectorAll('.gcol title')].map(t => t.textContent), bands: [...$('#chDiff').querySelectorAll('text')].map(t => t.textContent).filter(t => / level$|Beyond/.test(t)), note: $('#chGrpNote').textContent, g: sumData.reads.map(x => (x.groups || []).join('+')) }));
 ok(c.cols.length >= 2 && c.cols.some(t => /Intervention/.test(t)), 'group columns: ' + c.cols.join(' | '));
 ok(c.bands.length >= 1, 'year levels on the right: ' + c.bands.join(', '));
 ok(/groups at the time/.test(c.note), 'note: ' + c.note);
 await p.$('#chDiff').then(e => e.screenshot({ path: '/tmp/chart.png' }));
 await p.uncheck('#chGrp'); await p.waitForTimeout(400);
 ok(await p.evaluate(() => !$('#chDiff .gcol')), 'Show their groups off: no columns');
 await p.check('#chGrp'); await p.click('[data-chy="this"]'); await p.waitForTimeout(400);
 ok(await p.evaluate(() => $('[data-chy="this"]').getAttribute('aria-pressed') === 'true' && !!$('#chDiff svg')), 'This year: chart still draws');
 // a new reading saves the child's groups
 const col = await p.evaluate(() => sheetColumns().find(c => c[0] === 'Groups'));
 ok(!!col, 'the reading row has a Groups column');
 ok(!errs.length, 'no errors ' + errs.join(' | '));
 console.log(n + ' checks'); await b.close(); })();
