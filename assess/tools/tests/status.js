// Beyond decodables and Not measured (19 Dec 2026): never counted as on track; percentages use measured children only.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
 const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && errs.push(m.text()));
 let n = 0; const ok = (c, m) => { n++; console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
 await p.goto('http://localhost:8800/assess/'); await p.evaluate(() => { localStorage.setItem('rrt-fr-skip', '1'); localStorage.setItem('rrt-term-week', JSON.stringify({ term: '4', week: '9' })); });
 await p.reload(); await p.evaluate(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 });
 const u = await p.evaluate(() => ({ nm: stuStatus({}, [{ diff: 30, acc: 95, exp: null }]), nm2: stuStatus({}, [{ diff: 30, acc: 80, exp: null }]), f: stuStatus({ finished: '01/11/2026' }, [{ diff: 48, acc: 98, exp: 44 }]),
   okF: okOrAbove('f'), okNm: okOrAbove('nm'), m: ['wb', 'b', 'ok', 'a', 'f', 'nm', 'n'].filter(measured).join(','), ok: stuStatus({}, [{ diff: 30, acc: 95, exp: 30 }]) }));
 ok(u.nm === 'nm' && u.nm2 === 'nm', 'a year with no markers is Not measured');
 ok(u.f === 'f' && !u.okF && !u.okNm, 'finished is Beyond decodables, neither counts as on track');
 ok(u.m === 'wb,b,ok,a' && u.ok === 'ok', 'only the four ladder statuses are measured');
 // a Year 4 child reading decodables: Not measured
 await p.evaluate(async () => { await addStudents(['Sam Ortiz'], '4K', [], '4').catch(() => {}); });
 await p.evaluate(() => { sumMode = 'sch'; showView('sum'); }); await p.waitForTimeout(2500);
 const sch = await p.evaluate(() => ({ t: $('#sumBody').innerText.replace(/\s+/g, ' '), strips: $('#schStrips') ? $('#schStrips').querySelectorAll('.snapRow').length : 0, f: !!$('#schStrips .st-f') }));
 ok(/who can be measured are on track|measured · target/.test(sch.t), 'whole school: on track out of those measured');
 ok(sch.strips >= 3 && sch.f, 'whole school: a strip per year, with Beyond decodables counted separately (' + sch.strips + ')');
 ok(/beyond decodables/.test(sch.t) && !/Finished readers count as above/.test(sch.t), 'whole school: wording');
 await p.screenshot({ path: '/tmp/sch.png', fullPage: true });
 // a finished child: top of the ladder and the finish marker
 const fin = await p.evaluate(() => roster.find(s => s.finished)?.name); ok(!!fin, 'demo has a finished child: ' + fin);
 await p.evaluate(n => { wantStudent = n; sumMode = 'one'; openSummaries(true); }, fin); await p.waitForTimeout(2500);
 const one = await p.evaluate(() => ({ ref: $('#chDiff').innerHTML.includes('Top of the ladder'), leg: $('#lgDiff').innerText, chip: $('#sumBody').innerText.includes('Beyond decodables') }));
 ok(one.ref && /Finished decodables/.test(one.leg), 'one student: top of the ladder line and finish marker');
 ok(one.chip, 'one student: Beyond decodables shown');
 await p.$('#chDiff').then(e => e.screenshot({ path: '/tmp/fin.png' }));
 // My class answer
 await p.evaluate(() => { sumMode = 'cls'; localStorage.setItem('rrt-myclass', '2C'); openSummaries(true); }); await p.waitForTimeout(2500);
 const cls = await p.evaluate(() => $('.answer') ? $('.answer').innerText : '');
 ok(/of \d+ (is|are) on track/.test(cls) && /beyond decodables/.test(cls), 'my class: ' + cls.slice(0, 140));
 ok(!errs.length, 'no errors ' + errs.join(' | '));
 console.log(n + ' checks'); await b.close(); })();
