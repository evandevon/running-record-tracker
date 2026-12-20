// Student ID in the class list import, renames by ID (a job that survives a closed window), ID editing and sorting (20 Dec 2026).
// Needs the server on port 8800 and PLAYWRIGHT=<path to playwright>.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text()); });
  let pass = 0, fail = 0; const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`); };
  const ev = (fn, a) => p.evaluate(fn, a);
  const helpers = () => ev(() => { window.T = {
    dir: async path => { let d = root; for (const x of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(x); return d; },
    ls: async path => { try { const d = await T.dir(path), o = []; for await (const [n] of d.entries()) o.push(n); return o.sort(); } catch { return null; } },
    all: async path => { try { return (await filesIn(await T.dir(path))).map(f => f.path).sort(); } catch { return null; } },
    rd: async path => { const parts = path.split('/'); try { return await readText(await T.dir(parts.slice(0, -1).join('/')), parts.at(-1)); } catch { return null; } },
    stu: async () => { const r = parseCsv(await readText(root, 'Students.csv')); return r; },
    fake: async name => { const sd = await (await root.getDirectoryHandle(STUDENTS, { create: true })).getDirectoryHandle(name, { create: true });
      await writeFile(sd, `${name} - readings.csv`, csvFile([['Reading ID', 'Student', 'Passage', 'Recording'], ['1', name, 'Pip', `2026-02-10 (T1 W01) - Pip/${name} - 2026-02-10 - Pip.mp3`], ['2', name, 'Tim', '']]));
      await writeFile(sd, `${name} - word lists.csv`, csvFile([['List', 'Word'], ['A', 'the']]));
      for (const d of ['2026-02-10', '2026-08-08']) { const rd = await sd.getDirectoryHandle(`${d} (T1 W01) - Pip`, { create: true });
        await writeFile(rd, `${name} - ${d} - Pip.mp3`, new Blob([new Uint8Array(4000)])); await writeFile(rd, `${name} - ${d} - Pip - words.csv`, csvFile([['Date', 'Student', 'Word'], [d, name, 'the']])); } },
  }; window.ask = async () => true; });
  const open = async (fresh) => { await ev(async f => { const d = await navigator.storage.getDirectory(); if (f) try { await d.removeEntry('SID', { recursive: true }); } catch { }
    await window.__useFolder(await d.getDirectoryHandle('SID', { create: true })); }, fresh); await p.waitForTimeout(800); await helpers(); };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-'));
  const importCsv = async (name, text, untick) => {
    const f = path.join(tmp, name); fs.writeFileSync(f, text);
    await ev(() => openStudents('import')); await p.waitForTimeout(300);
    await p.setInputFiles('#diFile', f); await p.waitForTimeout(700);
    if (untick) for (const i of untick) { await p.uncheck(`[data-ren="${i}"]`); await p.waitForTimeout(200); }
    const preview = await p.innerText('#diPreview'), go = await p.innerText('#diGo');
    await p.click('#diGo'); await p.waitForTimeout(2500);
    const msg = await p.innerText('#diMsg'); await ev(() => $('#dlgStudents').close());
    return { preview, go, msg };
  };
  await p.goto('http://localhost:8800/assess/'); await p.waitForTimeout(1000);
  await open(true);
  await ev(() => addStudents([{ first: 'Ava', last: 'Nguyen' }, { first: 'Liam', last: 'Wilson' }], '1R', [], '1')); await p.waitForTimeout(500);
  await ev(() => T.fake('Ava Nguyen'));

  // 1. IDs filled in; new students added with their ID; SRN guessed as Student ID
  const r1 = await importCsv('a.csv', 'Given Name,Family Name,Roll Class,SRN\nAva,Nguyen,1R,44871\nLiam,Wilson,1R,50001\nNew,Kid,2W,50002\n');
  const guess = await ev(() => imp && imp.map.sid);
  ok('Import: SRN guessed as Student ID', guess === 3, String(guess));
  let st = await ev(() => T.stu()); const idc = st[0].indexOf('Student ID');
  ok('Import: Student ID column added; IDs filled for name matches; new student added with ID', idc > 0 && st.find(r => r[0] === 'Ava')[idc] === '44871' && st.find(r => r[0] === 'Liam')[idc] === '50001' && st.find(r => r[0] === 'New')[idc] === '50002', JSON.stringify(st));

  // 2. Same ID, new surname → rename offered and done; same name, different ID → left alone
  const r2 = await importCsv('b.csv', 'Given Name,Family Name,Roll Class,SRN\nAva,Nguyen-Smith,2W,44871\nLiam,Wilson,2W,99999\n');
  ok('Preview: rename offered', /Rename\s+Ava Nguyen\s+to\s+Ava Nguyen-Smith/.test(r2.preview) && /1 to rename/.test(r2.preview), r2.preview.slice(0, 120));
  ok('Preview: name with a different ID flagged', /Liam Wilson is already here with a different Student ID/.test(r2.preview));
  ok('Import button counts the rename', /rename 1/.test(r2.go), r2.go);
  st = await ev(() => T.stu());
  const ava = st.find(r => r[idc] === '44871');
  ok('Rename: Students.csv first name + surname, class updated', ava && ava[0] === 'Ava' && ava[1] === 'Nguyen-Smith' && ava[2] === '2W', JSON.stringify(ava));
  const files = await ev(() => T.all('Students/Ava Nguyen-Smith'));
  ok('Rename: folder renamed, every file starting with the name renamed', files && files.length === 6 && files.every(f => !/Ava Nguyen -/.test(f) && (/Ava Nguyen-Smith -/.test(f))), JSON.stringify(files));
  ok('Rename: old folder gone', !(await ev(() => T.ls('Students'))).includes('Ava Nguyen'));
  ok('Rename: Student column in readings.csv and words.csv updated', /Ava Nguyen-Smith,Pip/.test(await ev(() => T.rd('Students/Ava Nguyen-Smith/Ava Nguyen-Smith - readings.csv'))) && /Ava Nguyen-Smith,the/.test(await ev(() => T.rd('Students/Ava Nguyen-Smith/2026-02-10 (T1 W01) - Pip/Ava Nguyen-Smith - 2026-02-10 - Pip - words.csv'))));
  ok('Rename: Recording column points at the renamed file', /2026-02-10 \(T1 W01\) - Pip\/Ava Nguyen-Smith - 2026-02-10 - Pip\.mp3/.test(await ev(() => T.rd('Students/Ava Nguyen-Smith/Ava Nguyen-Smith - readings.csv'))));
  ok('Rename: on the roster under the new name', await ev(() => roster.some(x => x.name === 'Ava Nguyen-Smith') && !roster.some(x => x.name === 'Ava Nguyen')));
  ok('Clash: Liam unchanged (class 1R, ID 50001)', (r => r[2] === '1R' && r[idc] === '50001')(st.find(r => r[0] === 'Liam')));
  ok('Done message mentions the rename and the one to check', /1 renamed/.test(r2.msg) && /1 left unchanged to check/.test(r2.msg), r2.msg);

  // 3. Unticked rename: other changes saved, name kept
  const r3 = await importCsv('c.csv', 'Given Name,Family Name,Roll Class,SRN\nNew,Kidd,3B,50002\n', [0]);
  st = await ev(() => T.stu());
  ok('Unticked: name kept, class updated', (r => r && r[1] === 'Kid' && r[2] === '3B')(st.find(r => r[idc] === '50002')), r3.go);

  // 4. Rename interrupted by a closed window → finished on reopening
  await ev(() => T.fake('New Kid'));
  await ev(() => { const real = writeFile; window.writeFile = async (...a) => { await new Promise(r => setTimeout(r, 150)); return real(...a); }; renameStudent('New Kid', 'New', 'Kidd'); });
  await p.waitForTimeout(1200);
  ok('Interrupted rename: job file there', ((await ev(() => T.ls('In progress'))) || []).length === 1);
  await p.reload(); await p.waitForTimeout(3500); await helpers();
  const after = await ev(() => T.all('Students/New Kidd'));
  ok('Reopened: rename finished, files renamed, old folder gone', after && after.filter(f => /New Kidd -/.test(f)).length === 6 && !(await ev(() => T.ls('Students'))).includes('New Kid') && (await ev(() => T.ls('In progress'))) === null, JSON.stringify(after));
  ok('Reopened: Students.csv says New Kidd', (await ev(() => T.stu())).some(r => r[0] === 'New' && r[1] === 'Kidd'));

  // 5. ID typed in School years & groups; a duplicate is refused; sort by ID
  await ev(() => openStudents('edit')); await p.waitForTimeout(400);
  await p.fill('tr[data-n="Liam Wilson"] .ygId', '10000'); await p.dispatchEvent('tr[data-n="Liam Wilson"] .ygId', 'change'); await p.waitForFunction(() => /Saved/.test($('#dsEditMsg').textContent)); await p.waitForTimeout(300);
  ok('Typed ID saved', (await ev(() => T.stu())).find(r => r[0] === 'Liam')[idc] === '10000');
  await ev(() => { const i = $('#dsEdit tr[data-n="New Kidd"] .ygId'); i.value = '10000'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(600);
  ok('Duplicate ID refused', /already has Student ID 10000/.test(await p.innerText('#dsEditMsg')) && (await ev(() => T.stu())).find(r => r[0] === 'New')[idc] === '50002');
  await ev(() => { $('#dlgStudents').close(); stuGroup = 'all'; showView('students'); }); await p.waitForTimeout(800);
  await ev(() => { const g = groupings().find(x => x.kind === 'All'); if (g) stuGroup = g.id; renderStudentsPage(); }); await p.waitForTimeout(800);
  await p.click('[data-sort="id"]'); await p.waitForTimeout(800);
  const order = await ev(() => [...document.querySelectorAll('#stuBody .stRow td:first-child b')].map(x => x.textContent));
  ok('Sort by Student ID', JSON.stringify(order) === JSON.stringify(['Liam Wilson', 'Ava Nguyen-Smith', 'New Kidd']), JSON.stringify(order));
  ok('No page errors', !errs.length, errs.join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
