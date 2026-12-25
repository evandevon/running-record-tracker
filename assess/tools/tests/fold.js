// Fold-away cards (25 Dec 2026): My class and Groups lead with the answer and the reading group ideas; charts fold away and remember.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
 const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
 let n = 0; const ok = (c, m) => { n++; console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
 await p.goto('http://localhost:8800/assess/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rrt-fr-skip', '1'); localStorage.setItem('rrt-term-week', JSON.stringify({ term: '4', week: '9' })); });
 await p.reload(); await p.evaluate(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 });
 // My class
 await p.evaluate(() => { sumMode = 'cls'; localStorage.setItem('rrt-myclass', '2C'); showView('sum'); openSummaries(true); }); await p.waitForTimeout(3000);
 const c = await p.evaluate(() => ({ ans: $('.answer') && $('.answer').innerText, strip: !!$('#gSnap svg, #gSnap .snap, #gSnap *'), next: $('#gNext') && $('#gNext').innerText.length,
   folds: [...document.querySelectorAll('#sumBody details.fold')].map(d => [d.dataset.fold, d.open, d.querySelector('.fHead').textContent]), err: $('#clsErrLine') && $('#clsErrLine').innerText,
   prog: $('#gProgLine') && $('#gProgLine').innerText, cover: $('#gCover') && $('#gCover').innerText, grid: !!$('#gCover table'), why: $('#gWhy') && $('#gWhy').querySelectorAll('tr').length,
   order: [...document.querySelectorAll('#sumBody h3, #sumBody h2')].map(h => h.textContent).slice(0, 8) }));
 ok(/on track/.test(c.ans || ''), 'class answer: ' + (c.ans || '').slice(0, 90));
 ok(c.strip, 'the strip is shown open');
 ok(c.next > 20, 'reading group ideas shown');
 ok(c.folds.length >= 5 && c.folds.every(f => !f[1]), 'folds start closed: ' + c.folds.map(f => f[0]).join(', '));
 ok(c.folds.every(f => f[2] && !/^…|counting…$/.test(f[2])), 'every fold has a headline: ' + c.folds.map(f => f[2]).join(' | '));
 ok(/Most mistakes are/.test(c.err || ''), 'error sentence: ' + c.err);
 ok((c.prog || '').length > 20, 'progress sentence: ' + c.prog);
 ok(/heard in Term 4/.test(c.cover || '') && !c.grid, 'coverage line, no week grid: ' + (c.cover || '').slice(0, 80));
 ok(c.why > 1, 'Why these groups? table has ' + c.why + ' rows');
 await p.screenshot({ path: '/tmp/fold-cls.png', fullPage: true });
 // open a fold: it draws and is remembered
 await p.click('details[data-fold="cls-trend"] > summary'); await p.waitForTimeout(600);
 ok(await p.evaluate(() => !!$('#gTrend svg') && $('#gTrend').clientWidth > 300), 'opened Progress fold draws its chart full width');
 ok(await p.evaluate(() => localStorage.getItem('rrt-fold:cls-trend') === '1'), 'opening is remembered');
 await p.evaluate(() => openSummaries(true)); await p.waitForTimeout(2500);
 ok(await p.evaluate(() => $('details[data-fold="cls-trend"]').open), 'still open after redrawing');
 // PDF opens all folds and then puts them back
 let html = ''; await p.exposeFunction('grab', h => { html = h; });
 await p.evaluate(() => { const orig = window.html2pdf; window.saveSheetPdf = window.saveSheetPdf; });
 const pdf = await p.evaluate(async () => { const r = openAllFolds($('#sumBody')); const all = [...document.querySelectorAll('#sumBody details.fold')].every(d => d.open); r(); await new Promise(x => setTimeout(x, 400));
   return { all, back: [...document.querySelectorAll('#sumBody details.fold')].filter(d => d.open).map(d => d.dataset.fold), saved: localStorage.getItem('rrt-fold:cls-words') }; });
 ok(pdf.all, 'Export PDF opens every fold');
 ok(pdf.back.length === 1 && pdf.back[0] === 'cls-trend' && pdf.saved == null, 'then puts them back without saving: ' + pdf.back.join(','));
 // Groups
 await p.evaluate(() => { sumMode = 'grp'; openSummaries(true); }); await p.waitForTimeout(1500);
 await p.evaluate(() => { if (grpYear === null) { grpYear = '2'; } renderGroups(); }); await p.waitForTimeout(2500);
 const g = await p.evaluate(() => ({ ans: $('#sumBody .answer') && $('#sumBody .answer').innerText, dots: !!$('#gDots'), bars: !!$('details[data-fold="g-bars"]'), next: $('#gNext') && $('#gNext').innerText.length,
   cmp: !!$('#gCmp, [data-sec="cmp"]') }));
 ok(g.ans, 'groups answer: ' + (g.ans || '').slice(0, 90));
 ok(!g.dots, 'the behind-or-ahead dot strip is gone');
 ok(g.bars, 'the book bars fold is there');
 ok(g.next > 20, 'groups: reading group ideas shown');
 await p.screenshot({ path: '/tmp/fold-grp.png', fullPage: true });

 // One student
 const kid = await p.evaluate(() => roster.find(s => !s.finished && s.year === '1')?.name);
 await p.evaluate(n => { wantStudent = n; sumMode = 'one'; openSummaries(true); }, kid); await p.waitForFunction(() => $('#chDiff svg'), null, { timeout: 30000 }); await p.waitForTimeout(800);
 const o = await p.evaluate(() => ({ diffOpen: !!$('#chDiff svg') && !$('#chDiff').closest('details'), folds: [...document.querySelectorAll('#sumBody details.fold')].map(d => [d.dataset.fold, d.open, d.querySelector('.fHead').textContent]),
   lines: [...document.querySelectorAll('#sumBody .gActLine')].map(x => x.innerText) }));
 ok(o.diffOpen, 'one student: difficulty chart open, straight after the tiles');
 ok(['one-terms', 'one-accspeed', 'one-marks'].every(k => o.folds.some(f => f[0] === k && !f[1] && f[2])), 'one student folds: ' + o.folds.map(f => f[0] + ' = ' + f[2]).join(' | '));
 ok(o.lines.some(l => /Latest accuracy/.test(l)) && o.lines.some(l => /Most often|No errors/.test(l)), 'one student sentences: ' + o.lines.join(' / ').slice(0, 220));
 await p.click('details[data-fold="one-accspeed"] > summary'); await p.waitForTimeout(600);
 ok(await p.evaluate(() => $('#chAcc svg') && $('#chAcc').clientWidth > 200), 'opened Accuracy and speed draws its charts');
 await p.screenshot({ path: '/tmp/fold-one.png', fullPage: true });
 // Whole school
 await p.evaluate(() => { sumMode = 'sch'; openSummaries(true); }); await p.waitForTimeout(2500);
 const w = await p.evaluate(() => ({ tbl: !!$('.schTbl'), strips: !!$('#schStrips *'), f: $('details[data-fold="sch-target"]'), head: $('details[data-fold="sch-target"] .fHead')?.textContent }));
 ok(w.tbl && w.strips && w.f && !w.f.open, 'whole school: table and strips open, target charts folded: ' + w.head);
 await p.screenshot({ path: '/tmp/fold-sch.png', fullPage: true });
 // Over the years
 await p.evaluate(() => { sumMode = 'yrs'; yrsSy = ''; openSummaries(true); }); await p.waitForFunction(() => $('.yrsTbl'), null, { timeout: 30000 });
 ok(await p.evaluate(() => !!$('.yrsTbl') && !!$('details[data-fold="yrs-lines"]') && !$('details[data-fold="yrs-lines"]').open), 'over the years: table open, lines folded');
 await p.evaluate(() => { yrsSy = '1'; openSummaries(true); }); await p.waitForFunction(() => $('.yrsTiles'), null, { timeout: 30000 });
 const y = await p.evaluate(() => ({ open: document.querySelectorAll('#sumBody > .card .yrsBarRow:not(.yrsPrev)').length, other: $('details[data-fold="yrs-terms"] .fHead')?.textContent, mid: $('details[data-fold="yrs-mid"] .fHead')?.textContent }));
 ok(y.open === 1 && y.other && y.mid, `Year 1: one term open, others folded (${y.other}); middle child folded (${y.mid})`);
 await p.screenshot({ path: '/tmp/fold-y1.png', fullPage: true });
 ok(!errs.length, 'no errors ' + errs.join(' | '));
 console.log(n + ' checks'); await b.close(); })();
