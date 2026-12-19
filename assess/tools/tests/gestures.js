// Long press in a gap = Hesitated (19 Dec 2026); the stroke key and Practise the strokes list every gesture.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
 const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && errs.push(m.text()));
 let n = 0; const ok = (c, m) => { n++; console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
 await p.goto('http://localhost:8800/assess/'); await p.evaluate(() => { localStorage.setItem('rrt-fr-skip', '1'); localStorage.setItem('rrt-term-week', JSON.stringify({ term: '4', week: '9' })); });
 await p.reload(); await p.evaluate(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 });
 await p.evaluate(() => showView('record')); await p.waitForTimeout(800); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
 const key = await p.evaluate(() => [...$('#legend').querySelectorAll('svg')].map(s => s.getAttribute('aria-label')));
 ok(key.some(l => /gap before a word: Hesitated/.test(l)), 'key: hold in a gap = Hesitated');
 ok(key.some(l => /tick: not read/.test(l)), 'key: tap a tick');
 ok(key.some(l => /mouse, write their word above/.test(l)), 'key: mouse writing');
 await p.selectOption('#student', 'Amelia Chen'); await p.waitForTimeout(900);
 for (let k = 0; k < 3 && await p.evaluate(() => !/Pause/.test($('#btnTime').textContent)); k++) { await p.evaluate(() => $('#dlgTerm').open && $('#dtOk').click()); await p.waitForTimeout(300); await p.click('#btnTime'); await p.waitForTimeout(1500); await p.evaluate(() => $('#dlgTerm').open && $('#dtOk').click()); await p.waitForTimeout(800); }
 // the gap before word 2: halfway between word 1's right edge and word 2's left edge
 const pt = await p.evaluate(() => { const ws = words(), a = ws.find(w => w.idx === 1), c = ws.find(w => w.idx === 2), r = stage.getBoundingClientRect();
   return { x: r.left + (a.x + a.w + c.x) / 2, y: r.top + c.y + c.h / 2, g: gapAt({ x: (a.x + a.w + c.x) / 2, y: c.y + c.h / 2 }) }; });
 ok(pt.g === 2, 'the point is in the gap before word 2');
 await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(300);
 const st = await p.evaluate(() => ({ marks: (anns[2] || []).map(m => m.type + '/' + m.how), ins: Object.keys(ins || {}).length }));
 ok(st.marks.includes('Hesitated/long-press'), 'long press in the gap marked Hesitated on the next word: ' + st.marks);
 ok(st.ins === 0, 'and inserted nothing');
 // long press on a word is still Sounded out
 const wp = await p.evaluate(() => { const w = words().find(w => w.idx === 4), r = stage.getBoundingClientRect(); return { x: r.left + w.x + w.w / 2, y: r.top + w.y + w.h / 2 }; });
 await p.mouse.move(wp.x, wp.y); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(300);
 ok(await p.evaluate(() => (anns[4] || []).some(m => m.type === 'Sounded out')), 'long press on a word is still Sounded out');
 // Practise the strokes
 await p.evaluate(() => openTutorial()); await p.waitForTimeout(500);
 const steps = await p.evaluate(() => tut.steps.map(s => s.kind + ':' + s.type));
 ok(steps[0] === 'tap:Word menu', 'practice starts with tapping a word');
 ok(steps.includes('gaplong:Hesitated'), 'practice has hold in a gap: ' + steps.join(', '));
 // do the tap step
 const tp = await p.evaluate(() => { const w = tutBoxes()[3], r = tutStage().getBoundingClientRect(); return { x: r.left + w.x + w.w / 2, y: r.top + w.y + w.h / 2 }; });
 await p.mouse.click(tp.x, tp.y); await p.waitForTimeout(300);
 ok(await p.evaluate(() => tut.done === 1), 'tap on “big” counts');
 // jump to the gap step and hold in the gap before “ran”
 await p.evaluate(() => { tut.i = tut.steps.findIndex(s => s.kind === 'gaplong'); tutShow(); }); await p.waitForTimeout(300);
 const gp = await p.evaluate(() => { const ws = tutBoxes(), a = ws[4], c = ws[5], r = tutStage().getBoundingClientRect(); return { x: r.left + (a.x + a.w + c.x) / 2, y: r.top + c.y + c.h / 2 }; });
 await p.mouse.move(gp.x, gp.y); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(300);
 ok(await p.evaluate(() => tut.done === 1 && /Hesitated/.test($('#tutMsg').textContent)), 'hold in the gap before “ran” counts');
 await p.screenshot({ path: '/tmp/tutgap.png' });
 ok(!errs.length, 'no errors ' + errs.join(' | '));
 console.log(n + ' checks'); await b.close(); })();
