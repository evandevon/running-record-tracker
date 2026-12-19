// One student's summary file (20 Dec 2026): one HTML file with the chart, every reading and the recordings inside it.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
 const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 900 } }); const p = await ctx.newPage(); const errs = [];
 p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && errs.push(m.text()));
 let n = 0; const ok = (c, m) => { n++; console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
 await p.goto('http://localhost:8800/assess/'); await p.evaluate(() => { localStorage.setItem('rrt-fr-skip', '1'); localStorage.setItem('rrt-term-week', JSON.stringify({ term: '4', week: '9' })); });
 await p.reload(); await p.evaluate(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 });
 const kid = await p.evaluate(() => roster.find(s => s.groups.some(g => /Intervention/.test(g)) && !s.finished)?.name);
 await p.evaluate(n => { wantStudent = n; sumMode = 'one'; showView('sum'); openSummaries(true); }, kid); await p.waitForFunction(() => $('#chDiff svg'), null, { timeout: 30000 });
 const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#btnSumHtml')]);
 const path = '/tmp/' + dl.suggestedFilename(); await dl.saveAs(path);
 ok(/ - reading summary \d{4}-\d\d-\d\d\.html$/.test(dl.suggestedFilename()), 'file name: ' + dl.suggestedFilename());
 await p.waitForTimeout(800);
 ok(await p.evaluate(n => sumData.sDir.getFileHandle(n).then(() => true, () => false), dl.suggestedFilename()), 'a copy saved in the student’s folder');
 const size = require('fs').statSync(path).size; console.log('size', (size / 1e6).toFixed(1), 'MB');
 // open it on its own, offline
 const q = await ctx.newPage(); await q.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
 await q.goto('file://' + path); await q.waitForTimeout(500);
 const f = await q.evaluate(() => ({ svg: !!document.querySelector('svg'), cols: [...document.querySelectorAll('svg title')].map(t => t.textContent), audio: [...document.querySelectorAll('audio')].map(a => a.src.slice(0, 20)), rows: document.querySelectorAll('tbody tr').length, h1: document.querySelector('h1').textContent }));
 ok(f.h1 === kid && f.svg, 'opens on its own with the chart');
 ok(f.cols.some(t => /Intervention/.test(t)), 'chart keeps the group columns');
 ok(f.audio.length > 0 && f.audio.every(s => s.startsWith('data:audio/')), `${f.audio.length} recordings inside the file, of ${f.rows} readings`);
 const dur = await q.evaluate(() => new Promise(r => { const a = document.querySelector('audio'); a.preload = 'metadata'; a.onloadedmetadata = () => r(a.duration); a.onerror = () => r(-1); a.load(); setTimeout(() => r(-2), 5000); }));
 ok(dur > 1, 'a recording plays (duration ' + dur + ' s)');
 await q.screenshot({ path: '/tmp/export.png', fullPage: true });
 ok(!errs.length, 'no errors ' + errs.join(' | '));
 console.log(n + ' checks'); await b.close(); })();
