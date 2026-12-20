// The Admin page (20 Dec 2026): folder sizes, tidy-ups (a job that survives a closed window), unfinished jobs, archived students.
// Needs the server on port 8800 and PLAYWRIGHT=<path to playwright>.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text()); });
  let pass = 0, fail = 0; const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`); };
  const ev = (fn, a) => p.evaluate(fn, a);
  const helpers = () => ev(() => { window.T = {
    dir: async path => { let d = root; for (const x of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(x); return d; },
    count: async (path, re) => { try { return (await filesIn(await T.dir(path))).filter(f => re.test(f.name)).length; } catch { return -1; } },
    ls: async path => { try { const d = await T.dir(path), o = []; for await (const [n] of d.entries()) o.push(n); return o.sort(); } catch { return null; } },
    fake: async (name, dates) => { const sd = await (await root.getDirectoryHandle(STUDENTS, { create: true })).getDirectoryHandle(name, { create: true });
      for (const d of dates) { const rd = await sd.getDirectoryHandle(`${d} (T1 W01) - Pip`, { create: true });
        await writeFile(rd, `${name} - ${d} - Pip.mp3`, new Blob([new Uint8Array(500000)])); await writeFile(rd, `${name} - ${d} - Pip - sheet.pdf`, new Blob([new Uint8Array(2000)])); } },
  }; window.ask = async () => true; });
  await p.goto('http://localhost:8800/assess/'); await p.waitForTimeout(1000);
  await ev(async () => { const d = await navigator.storage.getDirectory(); try { await d.removeEntry('ADM', { recursive: true }); } catch { } await window.__useFolder(await d.getDirectoryHandle('ADM', { create: true })); });
  await p.waitForTimeout(1000); await helpers();
  const Y = new Date().getFullYear();
  await ev(() => addStudents([{ first: 'Amy', last: 'Ross' }, { first: 'Ben', last: 'Tan' }, { first: 'Cal', last: 'Day' }], '2C', [], '2')); await p.waitForTimeout(400);
  // Amy: 4 last year + 2 this year; Ben: 2 from three years ago + 1 this year; Cal: archived with 3
  await ev(y => T.fake('Amy Ross', [`${y - 1}-02-01`, `${y - 1}-05-01`, `${y - 1}-08-01`, `${y - 1}-11-01`, `${y}-02-01`, `${y}-06-01`]), Y);
  await ev(y => T.fake('Ben Tan', [`${y - 3}-03-01`, `${y - 3}-09-01`, `${y}-03-01`]), Y);
  await ev(y => T.fake('Cal Day', [`${y}-02-02`, `${y}-05-05`, `${y}-08-08`]), Y);
  await ev(() => archiveStudent('Cal Day')); await p.waitForTimeout(300);
  await ev(() => showView('admin')); await p.waitForTimeout(2000);
  const txt = await p.innerText('#adminBody');
  ok('Admin: folder named', /Saving to “ADM”/.test(txt));
  ok('Admin: nothing unfinished', /Nothing unfinished/.test(txt));
  ok('Admin: total and recordings share', /The folder is \d+(\.\d)? MB, and recordings are \d+% of it/.test(txt), txt.slice(0, 400));
  ok('Admin: rows by year and archived', txt.includes(`${Y} recordings`) && txt.includes(`${Y - 1} recordings`) && txt.includes(`${Y - 3} recordings`) && /Archived students’ recordings/.test(txt));
  ok('Admin: tidy counts (first/last 2, older 2, archived 3)', /Past years[\s\S]*?2 recordings/.test(txt) && /older than 2 years[\s\S]*?2 recordings/.test(txt) && /Archived students: delete[\s\S]*?3 recordings/.test(txt));
  ok('Admin: archived list shows Cal', /Cal Day/.test(await p.innerText('#adArch')));
  // tick first/last + archived and tidy
  await p.check('[data-tidy="firstlast"]'); await p.check('[data-tidy="arch"]'); await p.waitForTimeout(200);
  ok('Tidy button shows before → after', /Tidy up: \d+ MB → \d+ MB/.test(await p.innerText('#adTidyGo')), await p.innerText('#adTidyGo'));
  await p.click('#adTidyGo'); await p.waitForTimeout(2500);
  ok('Tidy: Amy keeps first and last of last year + all of this year (4)', (await ev(() => T.count('Students/Amy Ross', /\.mp3$/))) === 4);
  ok('Tidy: Ben untouched (3)', (await ev(() => T.count('Students/Ben Tan', /\.mp3$/))) === 3);
  ok('Tidy: archived recordings gone, sheets kept', (await ev(y => T.count(`Archive/${y}/Cal Day`, /\.mp3$/), Y)) === 0 && (await ev(y => T.count(`Archive/${y}/Cal Day`, /sheet\.pdf$/), Y)) === 3);
  ok('Tidy: sheets all kept for Amy', (await ev(() => T.count('Students/Amy Ross', /sheet\.pdf$/))) === 6);
  ok('Tidy: no job left', (await ev(() => T.ls('In progress'))) === null);
  // interrupted tidy (older than 2 years) → listed as unfinished, Finish now completes it
  await ev(() => { const real = window.removeEntryDelay; });
  await ev(async () => { const paths = [...(await scanFolder()).tidy.old.paths]; const dir = await jobsDir(true);
    await writeFile(dir, '9-x.json', JSON.stringify({ id: '9-x', kind: 'tidy', device: 'elsewhere', beat: Date.now() - 20 * 60000, started: new Date().toISOString(), data: { paths } })); });
  await ev(() => renderAdmin(true)); await p.waitForTimeout(1500);
  ok('Unfinished job listed', /1 job didn’t finish/.test(await p.innerText('#adJobs')) && /tidying up 2 recordings/.test(await p.innerText('#adJobs')), await p.innerText('#adJobs'));
  await p.click('#adJobsGo'); await p.waitForTimeout(2500);
  ok('Finish now: Ben’s old recordings removed, job gone', (await ev(() => T.count('Students/Ben Tan', /\.mp3$/))) === 1 && (await ev(() => T.ls('In progress'))) === null);
  ok('Restore from Admin', await (async () => { await p.click('[data-restore="Cal Day"]'); await p.waitForTimeout(1500); return (await ev(() => T.ls('Students'))).includes('Cal Day'); })());
  await p.screenshot({ path: 'admin.png', fullPage: true });
  ok('No page errors', !errs.length, errs.join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
