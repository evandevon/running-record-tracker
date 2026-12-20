// The new school year guide (21 Dec 2026): backup zip, the six steps through the page, Start, restore, and an interrupted Start.
// Needs the server on port 8800 and PLAYWRIGHT=<path to playwright>.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text()); });
  let pass = 0, fail = 0; const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`); };
  const ev = (fn, a) => p.evaluate(fn, a);
  const helpers = () => ev(() => { window.T = {
    dir: async path => { let d = root; for (const x of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(x); return d; },
    ls: async path => { try { const d = await T.dir(path), o = []; for await (const [n] of d.entries()) o.push(n); return o.sort(); } catch { return null; } },
    count: async (path, re) => { try { return (await filesIn(await T.dir(path))).filter(f => re.test(f.name)).length; } catch { return -1; } },
    rd: async path => { const parts = path.split('/'); try { return await readText(await T.dir(parts.slice(0, -1).join('/')), parts.at(-1)); } catch { return null; } },
    rows: async () => { const r = parseCsv(await readText(root, 'Students.csv')), k = stuCols(r[0]); return Object.fromEntries(r.slice(1).map(x => [`${x[k.f]} ${x[k.l]}`, { cls: x[k.c], year: x[k.s], groups: x[k.g], active: x[k.a], fin: k.fin < 0 ? '' : x[k.fin], id: k.id < 0 ? '' : x[k.id] }])); },
    fake: async (name, dates) => { const sd = await (await root.getDirectoryHandle(STUDENTS, { create: true })).getDirectoryHandle(name, { create: true });
      await writeFile(sd, `${name} - readings.csv`, csvFile([['Reading ID', 'Student', 'Recording'], ...dates.map((d, i) => [String(i), name, `${d} (T1 W01) - Pip/${name} - ${d} - Pip.mp3`])]));
      for (const d of dates) { const rd = await sd.getDirectoryHandle(`${d} (T1 W01) - Pip`, { create: true }); await writeFile(rd, `${name} - ${d} - Pip.mp3`, new Blob([new Uint8Array(20000)])); await writeFile(rd, `${name} - ${d} - Pip - sheet.pdf`, new Blob(['pdf'])); } },
  }; window.ask = async () => true; });
  const open = async (name, fresh) => { await ev(async ([n, f]) => { const d = await navigator.storage.getDirectory(); if (f) try { await d.removeEntry(n, { recursive: true }); } catch { }
    await window.__useFolder(await d.getDirectoryHandle(n, { create: true })); }, [name, fresh]); await p.waitForTimeout(800); await helpers(); };
  const setup = async () => {
    await ev(async () => {
      await addStudents([{ first: 'Kim', last: 'Lee' }, { first: 'Noah', last: 'Brown' }], 'KM', ['K Reading A'], 'K');
      await addStudents([{ first: 'Ava', last: 'Nguyen' }, { first: 'Matteo', last: 'Rossi' }, { first: 'George', last: 'Pap' }], '1R', ['Yr1 Int'], '1');
      await addStudents([{ first: 'Sam', last: 'Six' }, { first: 'Tia', last: 'Six' }], '6S', ['Y6 Lit'], '6');
      await addStudents([{ first: 'Finn', last: 'Walker' }], '2C', [], '2');
      await editStudents(r => r.name === 'Ava Nguyen' ? { id: '44871' } : r.name === 'Finn Walker' ? { finished: '12/11/2026' } : null);
      await T.fake('Ava Nguyen', ['2025-03-01', '2025-06-01', '2025-09-01', '2026-03-01']); await T.fake('Sam Six', ['2026-02-01', '2026-05-01', '2026-08-01']);
    });
  };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ny-')), csvFile = path.join(tmp, 'Class lists 2027.csv');
  fs.writeFileSync(csvFile, 'Given Name,Family Name,Roll Class,SRN\nAva,Nguyen-Smith,2W,44871\nKim,Lee,1K,\nMatt,Rossi,1K,\nNoah,Brown,1K,\nFinn,Walker,3F,\nNew,Kid,KN,50002\nSam,Six,7Z,\nTia,Six,7Z,\n');
  const click = async sel => { await p.click(sel); await p.waitForTimeout(500); };
  await p.goto('http://localhost:8800/assess/'); await p.waitForTimeout(1000);
  await open('NY', true); await setup();

  // help page and step 1
  await ev(() => showView('admin')); await p.waitForTimeout(1500);
  ok('Admin: new school year section and no backups yet', /Is it time for a new school year\?/.test(await p.innerText('#adminBody')) && /No backups yet/.test(await p.innerText('#adBk')));
  await click('[data-ny="help"]');
  ok('Help page', /Starting a new school year/.test(await p.innerText('#adminBody')) && /Start 2027/.test(await p.innerText('#adminBody')));
  await click('[data-ny="go"]'); await p.waitForTimeout(800);
  ok('Step 1: Next locked until backed up; 2 leaving in Year 6', await p.isDisabled('[data-ny="next"]') && /2 students in Year 6/.test(await p.innerText('.nyBody')));
  await click('[data-ny="dobackup"]'); await p.waitForTimeout(1500);
  const bk = await ev(() => T.ls('Backups'));
  ok('Step 1: backup zip made', bk && bk.length === 1 && /^Before new school year .*\.zip$/.test(bk[0]), JSON.stringify(bk));
  const zipInfo = await ev(async n => { const f = await (await (await root.getDirectoryHandle('Backups')).getFileHandle(n)).getFile(); const z = await readZip(f);
    return { n: z.length, csv: await z.find(x => x.path === 'Students.csv').blob.text(), mp3: z.filter(x => x.path.endsWith('.mp3')).length, b64: await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(f); }) }; }, bk[0]);
  ok('Backup: readable, holds Students.csv and the 7 recordings', zipInfo.n > 20 && /Ava,Nguyen/.test(zipInfo.csv) && zipInfo.mp3 === 7, `${zipInfo.n} files`);
  fs.writeFileSync(path.join(tmp, 'b.zip'), Buffer.from(zipInfo.b64, 'base64'));
  const { execSync } = require('child_process');
  let pyOk = false; try { pyOk = /OK/.test(execSync(`python3 -c "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print('OK' if z.testzip() is None and 'Students.csv' in z.namelist() else 'BAD')" "${path.join(tmp, 'b.zip')}"`).toString()); } catch (e) { console.log(String(e.stdout || e)); }
  ok('Backup: a standard zip (Python opens it and checks every CRC)', pyOk);

  // step 2
  await click('[data-ny="next"]');
  ok('Step 2: defaults K→1, 6→Leaving', await ev(() => $('[data-nyy="Kim Lee"]').value === '1' && $('[data-nyy="Sam Six"]').value === 'Leave'));
  await p.selectOption('[data-nyy="Matteo Rossi"]', '1'); await p.waitForTimeout(400);
  ok('Step 2: repeat noted', /Repeating Year 1/.test(await p.innerText('.nyBody')));
  await click('[data-ny="next"]');

  // step 3
  await p.setInputFiles('#nyFiles', csvFile); await p.waitForTimeout(800);
  const s3 = await p.innerText('.nyBody');
  ok('Step 3: matched / new / check / missing', /Matched 5/.test(s3) && /New to the school 1/.test(s3) && /Check these 2/.test(s3) && /Not in these lists 1/.test(s3), s3.slice(0, 600));
  ok('Step 3: Next locked until checks answered', await p.isDisabled('[data-ny="next"]'));
  const ckAva = await ev(() => [...document.querySelectorAll('[data-nyck]')].findIndex(s => /Nguyen-Smith/.test(s.closest('tr').textContent)));
  await p.selectOption(`[data-nyck="${ckAva}"]`, 'rename'); await p.waitForTimeout(300);
  await p.selectOption(`[data-nyck="${1 - ckAva}"]`, 'same'); await p.waitForTimeout(300);
  await p.check('[data-nymiss="George Pap"][value="leave"]');
  await click('[data-ny="next"]');

  // step 4
  const s4 = await p.innerText('.nyBody');
  ok('Step 4: 3 leaving (2 Year 6 + George), Keep all default', /Archive 3 students/.test(s4) && await ev(() => document.querySelector('input[name="nyRec"]:checked').value === 'all'), s4.slice(0, 300));
  await p.check('input[name="nyRec"][value="firstlast"]'); await p.check('[data-nyback="Finn Walker"]');
  await click('[data-ny="next"]');

  // step 5
  ok('Step 5: every group needs an answer', await p.isDisabled('[data-ny="next"]') && /3 groups still need an answer/.test(await p.innerText('.nyBody')));
  await p.selectOption('[data-nyg="K Reading A"]', 'rename'); await p.waitForTimeout(300);
  await p.fill('[data-nygto="K Reading A"]', '1 Reading A'); await p.dispatchEvent('[data-nygto="K Reading A"]', 'change'); await p.waitForTimeout(300);
  await p.selectOption('[data-nyg="Yr1 Int"]', 'empty'); await p.waitForTimeout(300);
  await p.selectOption('[data-nyg="Y6 Lit"]', 'delete'); await p.waitForTimeout(300);
  ok('Step 5: all answered', !(await p.isDisabled('[data-ny="next"]')));
  await click('[data-ny="next"]');

  // step 6 and Start
  const s6 = await p.innerText('.nyBody');
  ok('Step 6: review', /Ready to start 2027/.test(s6) && /1 renamed/.test(s6) && /3 archived/.test(s6) && /0 kept, 1 renamed, 1 emptied, 1 deleted/.test(s6), s6.slice(0, 700));
  await click('[data-ny="start"]'); await p.waitForTimeout(5000);
  const R = await ev(() => T.rows());
  ok('Start: Kim to Year 1, class 1K; Matteo repeats Year 1 in 1K (kept his name)', R['Kim Lee'].year === '1' && R['Kim Lee'].cls === '1K' && R['Matteo Rossi'].year === '1' && R['Matteo Rossi'].cls === '1K', JSON.stringify(R['Matteo Rossi']));
  ok('Start: Ava renamed to Nguyen-Smith, Year 2, 2W, ID kept', R['Ava Nguyen-Smith'] && R['Ava Nguyen-Smith'].year === '2' && R['Ava Nguyen-Smith'].cls === '2W' && R['Ava Nguyen-Smith'].id === '44871' && !R['Ava Nguyen']);
  ok('Start: Ava’s folder renamed with her recordings', (await ev(() => T.count('Students/Ava Nguyen-Smith', /Nguyen-Smith - .*\.mp3$/))) === 4);
  ok('Start: New Kid added in KN with ID', R['New Kid'] && R['New Kid'].cls === 'KN' && R['New Kid'].id === '50002' && R['New Kid'].active === 'Y');
  ok('Start: Sam, Tia, George archived', ['Sam Six', 'Tia Six', 'George Pap'].every(n => R[n].active === 'N') && JSON.stringify(await ev(() => T.ls('Archive/2026'))) === JSON.stringify(['George Pap', 'Sam Six', 'Tia Six']));
  ok('Start: Sam keeps first and last of 2026 (2 of 3)', (await ev(() => T.count('Archive/2026/Sam Six', /\.mp3$/))) === 2);
  ok('Start: Finn brought back, Year 3, 3F', R['Finn Walker'].fin === '' && R['Finn Walker'].year === '3' && R['Finn Walker'].cls === '3F');
  ok('Start: groups renamed / emptied / deleted', R['Noah Brown'].groups === '1 Reading A' && R['Kim Lee'].groups === '1 Reading A' && R['Matteo Rossi'].groups === '' && /Yr1 Int/.test(await ev(() => T.rd('Groups.csv'))) && await ev(() => gpAll().includes('Yr1 Int')));
  ok('Start: note saved, Term 1 Week 1, nothing unfinished', /Ava Nguyen → Ava Nguyen-Smith/.test(await ev(() => T.rd('New school year 2027.txt')) || '') && await ev(() => $('#termSel').value === '1' && $('#weekSel').value === '1') && (await ev(() => T.ls('In progress'))) === null);
  ok('Start: back on Admin with a message', /has started/.test(await p.innerText('#toast').catch(() => '')) || /Is it time for a new school year/.test(await p.innerText('#adminBody')));

  // restore the backup
  await click('[data-restorebk]'); await p.waitForTimeout(3000);
  const R2 = await ev(() => T.rows());
  ok('Restore: student list back as it was', R2['Ava Nguyen'] && R2['Ava Nguyen'].year === '1' && R2['Sam Six'].active === 'Y' && R2['Kim Lee'].year === 'K', JSON.stringify(R2['Ava Nguyen']));
  ok('Restore: Ava’s old folder back', (await ev(() => T.count('Students/Ava Nguyen', /\.mp3$/))) === 4);

  // an interrupted Start finishes on reopening
  await open('NY2', true); await setup();
  await ev(async () => { await startGuide(); ny.backup = { name: 'x' }; ny.groups = { 'K Reading A': { act: 'keep' }, 'Yr1 Int': { act: 'keep' }, 'Y6 Lit': { act: 'delete' } };
    const plan = await nyBuildPlan(); const real = writeFile; window.writeFile = async (...a) => { await new Promise(r => setTimeout(r, 120)); return real(...a); }; runJob('rollover', plan); });
  await p.waitForTimeout(1500);
  ok('Interrupted Start: job file there', ((await ev(() => T.ls('In progress'))) || []).length >= 1);
  await p.reload(); await p.waitForTimeout(6000); await helpers();
  const R3 = await ev(() => T.rows());
  ok('Reopened: Start finished (Kim Year 1, Sam archived, note saved)', R3['Kim Lee'].year === '1' && R3['Sam Six'].active === 'N' && !!(await ev(() => T.rd('New school year 2027.txt'))) && (await ev(() => T.ls('In progress'))) === null, JSON.stringify(R3['Kim Lee']));
  ok('Reopened: nobody moved up twice', R3['Ava Nguyen'].year === '2' && R3['Noah Brown'].year === '1');
  ok('No page errors', !errs.length, errs.join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
