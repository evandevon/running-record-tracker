/* Reading check · demo.js — "Try it first": explore with sample data, or preview with none.
   The sample data lives in the browser's own private storage (navigator.storage.getDirectory()), never on the
   computer's disk where the teacher can see it, and is rebuilt fresh each time. The app runs on it exactly as on
   a real folder. Leaving the demo (or Disconnect) deletes it and returns to the start.
   36 made-up students in KM / 1R / 2C (K, Year 1, Year 2) with a bell curve of abilities; reading groups, EAL/D,
   Intervention; readings across the year; the free Open Reading Checks passages and ⚑ markers; word lists; short
   silent recordings so Play all works. Loaded in order by assess/index.html (after home.js). */
const DEMO_DIR = 'Reading check demo';
let demoMode = false;

/* ---------- the choice ---------- */
function openTry() { $('#dlgTry').showModal(); }
$('#dlgTry').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'tryDemo') { $('#dlgTry').close(); await startDemo(); }
  else if (b.id === 'tryEmpty') { $('#dlgTry').close(); showView('record'); say('Previewing with no data: nothing is saved. Choose a sample student and passage to try marking.'); }
  else if (b.id === 'tryCancel') $('#dlgTry').close();
});

/* ---------- making the sample folder ---------- */
// 36 made-up students in three classes (KM, 1R, 2C). Abilities follow a bell curve: each child's "z" is how many
// terms ahead (+) or behind (−) of expected they are, drawn from a normal distribution (seeded, so the same every time).
// Reading groups follow ability within each class, named with the year ("Yr 1 Reading group A"); a few are EAL/D; the lowest are in their year's Intervention; one per class has
// never read. The three strongest in 2C are beyond decodables (Finished = the date of their last reading). Passages, difficulties and the ⚑ expectations are the free Open Reading Checks (4 points per term).
const DEMO_NAMES = {
  KM: ['Aria Kaur', 'Billy Tran', 'Charlotte Reid', 'Eli Morgan', 'Freya Nguyen', 'Henry Clarke', 'Isabella Rossi', 'Kai Taufa', 'Leo Ahmed', 'Mila Brooks', 'Noah Jensen', 'Ruby Ellis'],
  '1R': ['Amelia Chen', 'Archie Fox', 'Daniel Okafor', 'Evie Walsh', 'George Papadopoulos', 'Hannah Kim', 'Jasper Hall', 'Layla Haddad', 'Mason Ward', 'Olivia Singh', 'Sienna Park', 'Thomas Byrne'],
  '2C': ['Ava Nguyen', 'Ben Carter', 'Chloe Smith', 'Ella Martin', 'Finn Walker', 'Grace Lee', 'Harry Brown', 'Isla Patel', 'Jack Wilson', 'Lucas Romero', 'Maya Hassan', 'Zoe Fraser']
};
const DEMO_CLASSES = [['KM', 'K'], ['1R', '1'], ['2C', '2']];
// a child's groups in term t (0–3), so the group columns on their chart change during the year (19 Dec 2026):
// Intervention started in Term 3, and about a third moved to a neighbouring reading group after Term 2
function demoGroupsAt(kid, t) {
  if (t >= 2) return kid.groups;
  const moved = demoRnd(kid.name + ' group')() < 0.35;
  return kid.groups.filter(g => !/Intervention$/.test(g)).map(g => moved ? g.replace(/Reading group ([A-C])$/, (m, L) => 'Reading group ' + (L === 'A' ? 'B' : L === 'C' ? 'B' : 'C')) : g);
}
const DEMO_NEVER = ['Kai Taufa', 'Mason Ward', 'Jack Wilson'];       // new to the school: no readings yet
const DEMO_FIXED_Z = { 'Daniel Okafor': -2.1, 'Harry Brown': -1.9, 'Isla Patel': 1.9, 'Charlotte Reid': 1.7, 'Olivia Singh': 1.6 };
function demoStudents() {
  let s = 23; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const normal = () => { const u = Math.max(1e-6, rnd()), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const out = [];
  for (const [cls, yr] of DEMO_CLASSES) {
    const kids = DEMO_NAMES[cls].map(n => ({ name: n, cls, yr, z: DEMO_FIXED_Z[n] ?? Math.max(-2.4, Math.min(2.4, normal())), eal: rnd() < 0.17 }));
    const ranked = [...kids].sort((a, b) => b.z - a.z);
    // sub-groups carry the year first (Ev, 15 Dec 2026): "Yr 1 Reading group C", "K Intervention". EAL/D stays school-wide.
    const yp = yr === 'K' ? 'K' : `Yr ${yr}`;
    ranked.forEach((k, i) => { const g = `${yp} Reading group ${'ABC'[Math.min(2, Math.floor(i / (kids.length / 3)))]}`;
      k.groups = [g, ...(k.eal ? ['EAL/D'] : []), ...(k.z <= -1.4 ? [`${yp} Intervention`] : [])]; k.never = DEMO_NEVER.includes(k.name); });
    if (cls === '2C') ranked.filter(k => !k.never).slice(0, 3).forEach(k => { k.fin = true; });      // beyond decodables (Ev, 11 Dec 2026)
    out.push(...kids);
  }
  return out;
}
const DEMO_STUDENTS = demoStudents();
/* ---------- realistic sample marks and something to hear (Ev, 15 Dec 2026) ----------
   Errors fall mostly on harder words: long words, vowel teams, -ed and -ing, split digraphs, and the irregular "heart" words
   early readers trip on. Little words like "the" and "a" are rarely wrong, and when they are they're usually left out or
   swapped. Each reading uses its own seeded random numbers, so the rest of the sample data stays the same. */
const demoRnd = key => { let s = 0; for (const c of key) s = (s * 31 + c.charCodeAt(0)) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
const DEMO_EASY = new Set('a the and to is in it on at i was he she we me my you of for be go no so do up as his her has can see look like this that with an am if not got get had did big red run sat sit mum dad dog cat'.split(' '));
const DEMO_HEART = new Set('said they are one there where could would should come some what who two does were your their once because people friend'.split(' '));
function demoWordHard(w) {
  const x = w.toLowerCase().replace(/[^a-z']/g, ''); if (!x) return 0;
  if (DEMO_EASY.has(x)) return 0.3;
  let d = 0.45 * x.length + (DEMO_HEART.has(x) ? 1 : 0);
  d += (x.match(/ai|ay|ee|ea|igh|oa|ow|ou|oi|oy|ar|or|ir|ur|er|aw|ew|ue|oo|ph|wh|tch|dge|kn|wr/g) || []).length * 0.9;
  if (/[aeiou][^aeiou]e$|[aeiou][^aeiou]es$|[aeiou][^aeiou]ed$/.test(x)) d += 1;      // split digraph: smile, smiled
  if (/(ed|ing|tion|ly|er|est|ful)$/.test(x) && x.length > 4) d += 0.8;
  if (/^[^aeiou]{2,}/.test(x) || /[^aeiou]{3,}/.test(x)) d += 0.5;      // clusters: str, spl, nds
  return d;
}
// '' or a mark for each word: exactly err errors and sc self-corrections, plus a few sounded out for those still building
function demoMarks(ws, err, sc, z, R) {
  const hard = ws.map(demoWordHard), out = ws.map(() => ''), free = ws.map((w, i) => i).filter(i => hard[i] > 0);
  const pick = (n, weight) => { const got = []; for (let k = 0; k < n; k++) {
    const pool = free.filter(i => !out[i] && !got.includes(i)); if (!pool.length) break;
    const wts = pool.map(i => weight(hard[i])), tot = wts.reduce((a, b) => a + b, 0); let u = R() * tot, j = 0; while (j < pool.length - 1 && (u -= wts[j]) > 0) j++;
    got.push(pool[j]); } return got; };
  for (const i of pick(err, h => h < 0.5 ? 0.25 : Math.exp(0.6 * h))) { const h = hard[i], u = R();
    out[i] = h < 1 ? (u < 0.45 ? 'Omitted' : 'Substituted') : h > 4 ? (u < 0.35 ? 'Told' : u < 0.9 ? 'Substituted' : 'Omitted') : (u < 0.7 ? 'Substituted' : u < 0.85 ? 'Told' : 'Omitted'); }
  for (const i of pick(sc, h => h < 0.5 ? 0.25 : Math.exp(0.5 * h))) out[i] = 'Self-corrected';
  for (const i of pick(z < 0 ? 1 + Math.floor(R() * 2) : 0, h => h > 2.5 ? Math.exp(h) : 0.001)) out[i] = 'Sounded out';
  return out;
}
// Not a real child: a soft hum for each word at the child's pace, so there's something to hear and a waveform to scrub.
// Pauses before mistakes, little repeated bursts when sounding out, a lower "teacher" hum when a word is told. First 25 seconds.
function demoVoice(ws, marks, wcpm, R, rate = 8000) {
  const per = 60 / Math.max(15, wcpm), parts = []; let t = 0.4;
  const syl = w => Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) || []).length - (/[^aeiou]e$/.test(w.toLowerCase()) ? 1 : 0));
  ws.forEach((w, i) => { if (t > 25) return; const m = marks[i], n = syl(w), f = 215 + R() * 45, d = per * 0.8 / n;
    if (m && m !== 'Self-corrected') t += 0.5 + R() * 0.6;      // hesitation before a hard word
    if (m === 'Omitted') { t += 0.2; return; }
    if (m === 'Sounded out') { for (let k = 0; k < 3; k++) { parts.push([t, 0.18, f + 20]); t += 0.32; } t += 0.15; }
    if (m === 'Told') { parts.push([t, 0.45, 125]); t += 0.65; }
    for (let k = 0; k < n; k++) { parts.push([t, d, f - k * 12]); t += d + 0.04; }
    if (m === 'Self-corrected') { t += 0.25; for (let k = 0; k < n; k++) { parts.push([t, d, f]); t += d + 0.04; } }
    t += per * 0.2 + (/[.!?]$/.test(w) ? 0.45 : /,$/.test(w) ? 0.2 : 0); });
  const len = Math.round(Math.min(t + 0.4, 26) * rate), pcm = new Uint8Array(len).fill(128);
  for (const [s, d, f] of parts) { const a = Math.round(s * rate), b = Math.min(len, a + Math.round(d * rate)), loud = 0.6 + 0.4 * R();
    for (let k = a; k < b; k++) { const x = (k - a) / rate, e = loud * Math.min(1, x / 0.02) * Math.min(1, (b - k) / rate / 0.05) * (0.55 + 0.45 * Math.exp(-x * 4)), ph = 2 * Math.PI * f * x;
      const v = (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph) + (x < 0.03 ? (R() - 0.5) * 0.6 : 0)) * 0.33 * e;
      pcm[k] = Math.max(0, Math.min(255, Math.round(128 + v * 100))); } }
  const b = new ArrayBuffer(44), v = new DataView(b), wr = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  wr(0, 'RIFF'); v.setUint32(4, 36 + len, true); wr(8, 'WAVE'); wr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); wr(36, 'data'); v.setUint32(40, len, true);
  return new Blob([b, pcm], { type: 'audio/wav' });
}
async function buildDemo() {
  const store = await navigator.storage.getDirectory();
  try { await store.removeEntry(DEMO_DIR, { recursive: true }); } catch { }
  const h = await store.getDirectoryHandle(DEMO_DIR, { create: true });
  await writeFile(h, MARKER, JSON.stringify({ app: 'Running Record Tracker · Reading check', demo: true, created: new Date().toISOString() }));
  await writeFile(h, STU_FILE, csvFile([STU_HEAD, ...DEMO_STUDENTS.map(k => [...k.name.split(' '), k.cls, k.yr, k.groups.join('; '), 'Y'])]));
  const pd = await h.getDirectoryHandle('Passages', { create: true });
  for (const x of SAMPLE_PASSAGES) await writeFile(pd, orcFile(x), passTxt(x));
  await writeFile(h, 'Expectations.csv', csvFile([['School year', 'Term', 'Difficulty'], ...ORC_EXPECT]));
  const wl = await h.getDirectoryHandle('Word lists', { create: true });
  for (const l of SAMPLE_LISTS) await writeFile(wl, l.name + '.txt', `Colour: ${l.colour}\r\n\r\n${listWordArr(l.words).join('\r\n')}\r\n`);
  // readings: one or two a term this year, up to last week; the passage nearest each student's level at the time
  const sd = await h.getDirectoryHandle(STUDENTS, { create: true }), now = new Date(), Y = now.getFullYear();
  const TERM_STARTS = [[1, 30], [4, 27], [6, 20], [9, 13]];       // roughly NSW: month (0-based), day
  const head = ['Reading ID', 'Date', 'Year', 'Term', 'Week', 'Student', 'Class', 'School year', 'Groups', 'Passage', 'Level', 'Difficulty (1-100)', 'Words read', 'Stopping point', 'Total words in passage', 'Errors', 'Self-corrections', 'Accuracy %', 'Band', 'WCPM', 'SC rate', 'Expression (1-4)', 'Note', 'Questions', 'Comprehension %', 'Literal', 'Inferential', 'Vocabulary', 'Recording'];
  const rnd = (() => { let s = 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })();     // same data every time
  const PS = SAMPLE_PASSAGES.map(p => ({ t: p.title, d: p.num, l: p.label, words: p.text.split(' '), qs: p.questions || [] }));
  // comprehension follows reading ability loosely, with a few clear profiles: fluent but not understanding, slow but understanding
  const DEMO_ZC = { 'Archie Fox': -2.2, 'Isla Patel': -2, 'Charlotte Reid': -1.8, 'Harry Brown': 2, 'Layla Haddad': 1.8, 'Leo Ahmed': 1.6 };
  const qProb = (zc, type) => 1 / (1 + Math.exp(-(1.3 + zc * 1.4 - (type === 'Inferential' ? 0.8 : type === 'Vocabulary' ? 0.4 : 0))));
  const job = busyStart('Making the sample data', DEMO_STUDENTS.length);
  try { for (const kid of DEMO_STUDENTS) { job.step(`${kid.name}’s readings`, 'Making');
    const name = kid.name, cls = kid.cls, yr = kid.yr, z = kid.z, dir = await sd.getDirectoryHandle(name, { create: true }), rows = [head];
    const lists = SAMPLE_LISTS.slice(0, z < -1 ? 2 : 1);
    await writeFile(dir, `${name} - word lists.csv`, csvFile([['List', 'Colour', 'Word', 'Status', 'Date changed'],
      ...lists.flatMap(l => listWordArr(l.words).map(w => [l.name, l.colour, w, '', '']))]));      // known words are worked out from the readings
    if (kid.never) continue;
    let k = 0;
    for (let t = yr === 'K' ? 1 : 0; t < 4; t++) for (const extra of z < -1.3 && t < 3 ? [0, 5] : [0]) {      // one a term (two for those who need watching); Kindergarten from Term 2
      const [m, dd] = TERM_STARTS[t], day = new Date(Y, m, dd + 14 + extra * 7 + Math.floor(rnd() * 10), 9 + Math.floor(rnd() * 5), Math.floor(rnd() * 60));
      if (day > now) continue;
      // where they are: what's expected by the end of this term, give or take z terms (4 points each), plus a little noise
      const lvl = Math.max(1, (yearIndex(yr) * 16 + (t + 0.95 + extra / 10) * 4) + z * 4 * (0.7 + 0.3 * t / 3) + (rnd() - 0.5) * 2);
      const pas = PS.reduce((a, p) => Math.abs(p.d - lvl) < Math.abs(a.d - lvl) ? p : a);      // the teacher picks the passage nearest their level
      const words = pas.words.length, acc = Math.max(80, Math.min(100, Math.round((94 + (lvl - pas.d) * 1.3 + (rnd() - 0.5) * 4) * 10) / 10));
      const err = Math.round(words * (100 - acc) / 100), sc = Math.max(0, Math.round(err * (0.2 + rnd() * 0.5)));
      const wcpm = Math.max(8, Math.round(25 + lvl * 1.6 + z * 6 + (rnd() - 0.5) * 10)), week = 3 + extra + Math.floor(rnd() * 3);
      const stem = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')} (T${t + 1} W${String(week).padStart(2, '0')}) - ${pas.t}`;
      const rdir = await dir.getDirectoryHandle(stem, { create: true }), base = `${name} - ${stem}`;
      const ws = pas.words, R = demoRnd(name + stem), marks = demoMarks(ws, err, sc, z, R);
      await writeFile(rdir, base + '.wav', demoVoice(ws, marks, wcpm, R));
      await writeFile(rdir, base + ' - words.csv', csvFile([['Word', 'List', 'Result', 'Marks'], ...ws.map((w, i) => { const mk = marks[i];
        return [w, '', mk && !['Self-corrected', 'Sounded out'].includes(mk) ? 'Error' : 'Correct', mk]; })]));
      // questions: about 1 in 5 skipped; otherwise each marked correct, half or incorrect
      const zc = DEMO_ZC[name] ?? (0.6 * z + 0.8 * (rnd() - 0.5) * 2), skipQ = rnd() < 0.2;
      const qi = skipQ || !pas.qs.length ? null : pas.qs.map(q => { const p = qProb(zc, q.type), u = rnd(); return { ...q, score: u < p ? 1 : u < p + 0.15 ? 0.5 : 0 }; });
      const qc = qColumns(qi ? { items: qi } : skipQ ? { skipped: true } : null, pas.qs.length > 0).map(c => c[1]);
      if (qi) await writeFile(rdir, base + ' - questions.csv', csvFile([['Type', 'Question', 'Expected answer', 'Result', 'Score'], ...qi.map(x => [x.type, x.q, x.a, x.score === 1 ? 'Correct' : x.score === 0.5 ? 'Half' : 'Incorrect', x.score])]));
      if (kid.fin) kid.finDate = day.toLocaleDateString('en-AU');
      rows.push([`R${day.getTime().toString(36).toUpperCase()}`, day.toLocaleDateString('en-AU'), day.getFullYear(), t + 1, week, name, cls, yr, demoGroupsAt(kid, t).join('; '), pas.t, pas.l, pas.d, words, words, words, err, sc, acc, band(acc), wcpm,
        sc ? `1:${Math.max(1, Math.round((err + sc) / sc))}` : '–', String(2 + Math.floor(rnd() * 3)), k++ === 0 ? 'Sample data' : '', ...qc, `${stem}/${base}.wav`]);
    }
    await writeFile(dir, `${name} - readings.csv`, csvFile(rows));
  } } finally { job.done(); }
  // two past years of saved figures (21 Dec 2026), so Summaries › Over the years has something to compare with.
  // 12 children a year level; Year 1 was weaker in past years, so this year's Year 1 shows as ahead.
  const PAST = { K: [[0, 2, 6, 2, 0], [1, 2, 7, 2, 0], [1, 3, 6, 2, 0], [1, 3, 6, 2, -.5]], 1: [[1, 4, 6, 1, -.5], [1, 4, 6, 1, -.5], [2, 4, 5, 1, -.5], [1, 5, 5, 1, -.5]], 2: [[1, 3, 6, 2, -.5], [1, 3, 6, 2, -.5], [1, 3, 7, 1, 0], [1, 2, 7, 2, 0]] };
  const sig = sigOf(ORC_EXPECT.map(([y, t, n]) => [normYear(y), t, n])), fig = [FIG_HEAD];
  for (const [ago, nudge] of [[2, 1], [1, 0]]) for (const sy of ['K', '1', '2']) PAST[sy].forEach(([wb, b, ok, a, mid], i) => {
    const b2 = sy === 'K' ? b : b + nudge - (sy === '1' ? 0 : nudge), ok2 = ok - (sy === '1' ? nudge : 0) + (sy === '1' ? 0 : 0), n = wb + b2 + ok2 + a;
    fig.push([Y - ago, sy, i + 1, n, wb, b2, ok2, a, 0, Math.round((ok2 + a) / n * 100), mid, sig, `${i === 3 ? 10 : 1}/12/${Y - ago}`, i === 3 ? 'Yes' : '']); });
  await writeFile(h, FIG_FILE, csvFile(fig));
  // the student list again, now that the finished readers' last reading dates are known
  await writeFile(h, STU_FILE, csvFile([[...STU_HEAD, 'Finished'], ...DEMO_STUDENTS.map(k => [...k.name.split(' '), k.cls, k.yr, k.groups.join('; '), 'Y', k.fin ? k.finDate || '' : ''])]));
  return h;
}
async function startDemo() {
  if (!navigator.storage || !navigator.storage.getDirectory) { say('This browser can’t make the sample data. Try Chrome or Edge.'); return; }
  say('Setting up the sample data…');
  const outer = busyStart('Setting up the sample data');      // one card for every step below
  try {
    const h = await buildDemo();
    demoMode = true; document.body.classList.add('demo');
    await useFolder(h, false, { demo: true });
    await rebuildMasters();
    const wj = busyStart('Working out known words', roster.length);      // fill in the known words from the sample readings
    try { for (const st of roster) { wj.step(`${st.name} - word lists.csv`); await refreshWordFile(st.name); } } finally { wj.done(); }
    $('#demoBar').hidden = false;
    allData = null; showView('home');
    say(`You’re exploring sample data: ${DEMO_STUDENTS.length} made-up students. Nothing is saved to your computer.`);
  } catch (e) { console.warn(e); say('Couldn’t set up the sample data.'); } finally { outer.done(); }
}
$('#demoLeave').onclick = () => disconnect();
