// Archive, Restore, old leavers, and finishing interrupted jobs (20 Dec 2026). Fresh folders in OPFS; prints PASS / FAIL.
// Needs the server on port 8800 and PLAYWRIGHT=<path to playwright>.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1400, height: 950 } }), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text()); });
  let pass = 0, fail = 0; const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`); };
  const helpers = () => p.evaluate(() => {
    window.T = {
      dir: async path => { let d = root; for (const x of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(x); return d; },
      ls: async path => { try { const d = await T.dir(path), o = []; for await (const [n] of d.entries()) o.push(n); return o.sort(); } catch { return null; } },
      count: async (path, re) => { try { return (await filesIn(await T.dir(path))).filter(f => re.test(f.name)).length; } catch { return -1; } },
      row: async name => { const r = parseCsv(await readText(root, 'Students.csv')), k = stuCols(r[0]); const x = r.slice(1).find(x => `${x[k.f]} ${x[k.l]}` === name); return x ? { active: x[k.a], archived: k.arc < 0 ? '' : x[k.arc] } : null; },
      // a child's folder with readings in two years: 2025 × 3, 2026 × 4 (each with an mp3, a sheet and words)
      fake: async (name, dates = ['2025-03-01', '2025-06-01', '2025-11-20', '2026-02-10', '2026-05-05', '2026-08-08', '2026-11-11']) => {
        const sd = await (await root.getDirectoryHandle(STUDENTS, { create: true })).getDirectoryHandle(name, { create: true });
        await writeFile(sd, `${name} - readings.csv`, 'Reading ID,Student\n1,' + name + '\n');
        for (const d of dates) { const rd = await sd.getDirectoryHandle(`${d} (T1 W01) - Pip`, { create: true });
          await writeFile(rd, `${name} - ${d} - Pip.mp3`, new Blob([new Uint8Array(3000)])); await writeFile(rd, `${name} - ${d} - Pip - sheet.pdf`, new Blob(['pdf'])); await writeFile(rd, `${name} - ${d} - Pip - words.csv`, 'w\n'); }
      },
    };
    window.ask = async () => true;
  });
  const open = async (name, fresh) => { await p.evaluate(async ([n, f]) => { const d = await navigator.storage.getDirectory(); if (f) try { await d.removeEntry(n, { recursive: true }); } catch { }
    await window.__useFolder(await d.getDirectoryHandle(n, { create: true })); }, [name, fresh]); await p.waitForTimeout(800); await helpers(); };
  const ev = (fn, arg) => p.evaluate(fn, arg);
  await p.goto('http://localhost:8800/assess/'); await p.waitForTimeout(1000);

  // ---------- 1. Archive with "first and last of each year" ----------
  await open('ARCH', true);
  await ev(() => addStudents([{ first: 'Isla', last: 'Patel' }, { first: 'Lucas', last: 'Martin' }, { first: 'Noah', last: 'Brown' }], '2C', [], '2')); await p.waitForTimeout(500);
  await ev(() => T.fake('Isla Patel'));
  const r1 = await ev(() => archiveStudent('Isla Patel', 'firstlast'));
  const yr = String(new Date().getFullYear());
  ok('Archive: folder moved to Archive › year', (await ev(y => T.ls('Archive/' + y), yr) || []).includes('Isla Patel') && !(await ev(() => T.ls('Students'))).includes('Isla Patel'));
  ok('Archive: first and last of each year kept (4 of 7)', (await ev(y => T.count(`Archive/${y}/Isla Patel`, /\.mp3$/), yr)) === 4, JSON.stringify(r1));
  ok('Archive: sheets and words all kept', (await ev(y => T.count(`Archive/${y}/Isla Patel`, /sheet\.pdf$|words\.csv$/), yr)) === 14);
  const row1 = await ev(() => T.row('Isla Patel'));
  ok('Archive: Students.csv Active N + Archived date', row1.active === 'N' && /\d\d\/\d\d\/\d{4}/.test(row1.archived), JSON.stringify(row1));
  ok('Archive: off the roster', !(await ev(() => roster.some(x => x.name === 'Isla Patel'))));
  ok('Archive: no job file left', (await ev(() => T.ls('In progress'))) === null);

  // ---------- 2. Students page tabs and Restore ----------
  await ev(() => { stuKind = 'arch'; showView('students'); }); await p.waitForTimeout(1200);
  ok('Students page: Archived tab lists her', /Isla Patel/.test(await p.innerText('#stuArch')) && /Archived \(1\)/.test(await p.innerText('#stuBody')));
  await p.click('[data-restore="Isla Patel"]'); await p.waitForTimeout(1500);
  ok('Restore: folder back in Students, Archive year tidied', (await ev(() => T.ls('Students'))).includes('Isla Patel') && (await ev(() => T.ls('Archive'))).length === 0);
  ok('Restore: Active Y, on the roster', (await ev(() => T.row('Isla Patel'))).active === 'Y' && await ev(() => roster.some(x => x.name === 'Isla Patel')));
  ok('Restore: the 4 kept recordings came back', (await ev(() => T.count('Students/Isla Patel', /\.mp3$/))) === 4);

  // ---------- 3. Archive via the Remove dialog, default Keep them all ----------
  await ev(() => T.fake('Lucas Martin', ['2026-03-01', '2026-06-01', '2026-09-01']));
  await ev(() => { stuKind = 'school'; showView('students'); }); await p.waitForTimeout(800);
  await ev(() => openRemove('Lucas Martin')); await p.waitForTimeout(600);
  ok('Remove dialog: Keep them all is the default, count shown', await ev(() => document.querySelector('#drRec input:checked').value === 'all' && /\(3\)/.test($('#drRecN').textContent)));
  await p.click('#drLeft'); await p.waitForTimeout(2000);
  ok('Remove dialog › Archive: all 3 recordings kept', (await ev(y => T.count(`Archive/${y}/Lucas Martin`, /\.mp3$/), yr)) === 3);

  // ---------- 4. Window closed part-way through a move: finished on reopening ----------
  await ev(() => T.fake('Noah Brown'));
  await ev(() => { const real = writeFile; window.writeFile = async (...a) => { await new Promise(r => setTimeout(r, 150)); return real(...a); }; archiveStudent('Noah Brown', 'all'); });
  await p.waitForTimeout(1500);
  const mid = await ev(y => Promise.all([T.ls('In progress'), T.count(`Archive/${y}/Noah Brown`, /./), T.count('Students/Noah Brown', /./)]), yr);
  ok('Interrupted: job file written, move part-way', mid[0] && mid[0].length === 1 && mid[1] > 0 && mid[2] > 0, JSON.stringify(mid));
  await p.reload(); await p.waitForTimeout(3000);      // the page reconnects to the remembered folder by itself
  const toldMsg = await p.innerText('#folderMsg'); await helpers();
  ok('Reopened: move finished, all 7 recordings, nothing left in Students', (await ev(y => T.count(`Archive/${y}/Noah Brown`, /\.mp3$/), yr)) === 7 && !(await ev(() => T.ls('Students'))).includes('Noah Brown'));
  ok('Reopened: Students.csv says archived, job file gone', (await ev(() => T.row('Noah Brown'))).active === 'N' && (await ev(() => T.ls('In progress'))) === null);
  ok('Reopened: teacher told', /Finished archiving Noah Brown/.test(toldMsg), toldMsg);

  // ---------- 5. Students marked as left before Archive: moved automatically ----------
  await ev(() => addStudents([{ first: 'Old', last: 'Leaver' }], '1R', [], '1')); await p.waitForTimeout(400);
  await ev(() => T.fake('Old Leaver', ['2025-04-01', '2025-09-01']));
  await ev(() => setActive('Old Leaver', false));
  await open('ARCH', false); await p.waitForTimeout(800);
  ok('Old leaver: moved to Archive › 2025 (year of last reading)', (await ev(() => T.ls('Archive/2025')) || []).includes('Old Leaver') && (await ev(() => T.count('Archive/2025/Old Leaver', /\.mp3$/))) === 2);
  ok('Old leaver: Archived date set, message shown', /\d{4}/.test((await ev(() => T.row('Old Leaver'))).archived) && /Moved 1 student who left earlier/.test(await p.innerText('#folderMsg')));

  // ---------- 6. Another computer's job: left alone while recent, taken over when stale ----------
  const plant = (folder, name, beat, device = 'other-computer') => ev(async ([f, n, bt, dv]) => {
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle(f), j = await d.getDirectoryHandle('In progress', { create: true });
    const job = { id: `1-${n.replace(/\W/g, '')}`, kind: 'archive', device: dv, beat: bt, data: { name: n, keep: 'all', year: '2026', date: '19/12/2026', drop: [], quiet: true } };
    await writeFile(j, job.id + '.json', JSON.stringify(job));
  }, [folder, name, beat, device]);
  await ev(() => addStudents([{ first: 'Zoe', last: 'Fraser' }], '2C', [], '2')); await p.waitForTimeout(400); await ev(() => T.fake('Zoe Fraser', ['2026-03-03']));
  await plant('ARCH', 'Zoe Fraser', Date.now());
  await open('ARCH', false);
  ok('Recent job from another computer: left alone, teacher told', (await ev(() => T.ls('Students'))).includes('Zoe Fraser') && /another computer/.test(await p.innerText('#folderMsg')));
  await plant('ARCH', 'Zoe Fraser', Date.now() - 11 * 60 * 1000);
  await open('ARCH', false);
  ok('Stale job from another computer: taken over and finished', (await ev(() => T.ls('Archive/2026')) || []).includes('Zoe Fraser') && (await ev(() => T.ls('In progress'))) === null);

  // ---------- 7. Two schools' folders: each finishes its own jobs only ----------
  for (const s of ['SchoolA', 'SchoolB']) { await open(s, true); await ev(() => addStudents([{ first: 'Sam', last: 'Lee' }], '1A', [], '1')); await p.waitForTimeout(300); await ev(() => T.fake('Sam Lee', ['2026-04-04'])); await plant(s, 'Sam Lee', 0, await ev(() => DEVICE)); }
  await open('SchoolA', false);
  const aDone = (await ev(() => T.ls('Archive/2026')) || []).includes('Sam Lee');
  const bStill = await ev(async () => { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('SchoolB'); try { await d.getDirectoryHandle('In progress'); return true; } catch { return false; } });
  ok('School A opened: its job finished, School B’s left for when B opens', aDone && bStill);
  await open('SchoolB', false);
  ok('School B opened: its job finished too', (await ev(() => T.ls('Archive/2026')) || []).includes('Sam Lee') && (await ev(() => T.ls('In progress'))) === null);

  // ---------- 8. A job this browser is running in another window is never run twice ----------
  await ev(() => addStudents([{ first: 'Ivy', last: 'Ng' }], '1A', [], '1')); await p.waitForTimeout(300); await ev(() => T.fake('Ivy Ng', ['2026-05-05']));
  await plant('SchoolB', 'Ivy Ng', 0, await ev(() => DEVICE));
  await ev(() => { window.__hold = new Promise(r => { window.__release = r; }); navigator.locks.request('rrt-job-1-IvyNg', () => window.__hold); });      // as if another window were running it
  await open('SchoolB', false);
  ok('Locked by another window: skipped', (await ev(() => T.ls('Students'))).includes('Ivy Ng') && (await ev(() => T.ls('In progress'))).length === 1);
  await ev(() => window.__release()); await p.waitForTimeout(200);
  await open('SchoolB', false);
  ok('Lock released: finished on next open', !(await ev(() => T.ls('Students'))).includes('Ivy Ng'));

  ok('No page errors', !errs.length, errs.join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
