const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
 const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && errs.push(m.text()));
 await p.goto('http://localhost:8800/assess/'); await p.evaluate(() => { localStorage.setItem('rrt-fr-skip', '1'); localStorage.setItem('rrt-term-week', JSON.stringify({ term: '4', week: '9' })); });
 await p.reload(); await p.evaluate(() => startDemo()); await p.waitForFunction(() => !$('#demoBar').hidden, null, { timeout: 120000 });
 await p.evaluate(() => showView('record')); await p.waitForTimeout(800); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
 const pickStu = async n => { await p.selectOption('#student', n); await p.waitForTimeout(900); return p.evaluate(() => ({ sug: $('#passSug').hidden ? '(hidden)' : $('#passSug').innerText.replace(/\s+/g, ' '), chosen: $('#passageSel').selectedOptions[0]?.textContent })); };
 for (const n of ['Isla Patel', 'Olivia Singh', 'Mason Ward', 'Amelia Chen']) console.log(n, JSON.stringify(await pickStu(n)));
 // teacher picks a different passage: kept, with a Use button
 await p.focus('#passageSel'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(800);
 console.log('manual:', await p.evaluate(() => ({ sug: $('#passSug').innerText.replace(/\s+/g, ' '), chosen: $('#passageSel').selectedOptions[0]?.textContent })));
 await p.click('#passSugUse'); await p.waitForTimeout(600); console.log('after Use:', await p.evaluate(() => $('#passageSel').selectedOptions[0]?.textContent));
 console.log('next child after manual:', JSON.stringify(await pickStu('Amelia Chen')));
 await p.screenshot({ path: '/tmp/sugline.png', clip: { x: 380, y: 130, width: 986, height: 200 } });
 console.log('errors', errs); await b.close(); })();
