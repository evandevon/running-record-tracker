/* Reading check · demo.js — "Try it first": explore with sample data, or preview with none.
   The sample data lives in the browser's own private storage (navigator.storage.getDirectory()), never on the
   computer's disk where the teacher can see it, and is rebuilt fresh each time. The app runs on it exactly as on
   a real folder. Leaving the demo (or Disconnect) deletes it and returns to the start.
   10 made-up students in 2B / 3C, school years 2 and 3, a few groups; readings across four terms with different
   kinds of progress; passages on the difficulty ladder; expected-progress markers; word lists; short silent
   recordings so Play all works. Loaded in order by assess/index.html (after home.js). */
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
const DEMO_STUDENTS = [
  // first, last, class, school year, groups, start difficulty, gain per term, accuracy base, profile note
  ['Ava', 'Nguyen', '2B', '2', 'Reading group A', 14, 4, 95],
  ['Ben', 'Carter', '2B', '2', 'Reading group B', 10, 3, 92],
  ['Chloe', 'Smith', '2B', '2', 'Reading group A; EAL/D', 12, 5, 93],
  ['Daniel', 'Okafor', '2B', '2', 'Reading group B; Intervention', 6, 1.5, 88],
  ['Ella', 'Martin', '2B', '2', 'Reading group A', 18, 5, 97],
  ['Finn', 'Walker', '3C', '3', 'Reading group B', 25, 4, 94],
  ['Grace', 'Lee', '3C', '3', 'Reading group A; EAL/D', 27, 3, 92],
  ['Harry', 'Brown', '3C', '3', 'Intervention', 14, 1, 87],
  ['Isla', 'Patel', '3C', '3', 'Reading group A', 28, 4, 96],
  ['Jack', 'Wilson', '3C', '3', '', 0, 0, 0],      // new: never read yet
];
const DEMO_PASSAGES = [
  ['The red hat', 6, 'Level 3', 'Sam has a red hat. The hat is big. Sam can see the cat. The cat sat on the hat.'],
  ['At the shop', 10, 'Level 6', 'Mum and I went to the shop. We got milk and bread. I saw a big dog at the door. The dog had a red ball.'],
  ['The lost kite', 15, 'Level 9', 'Tom had a green kite. The wind took it up and over the trees. Tom ran fast to find it. It was stuck on a branch, so Dad got the ladder.'],
  ['Rain at the beach', 20, 'Level 12', 'We went to the beach on Saturday. The sky was grey and the waves were loud. Then it started to rain, so we ran under the trees and ate our lunch there.'],
  ['The class garden', 26, 'Level 15', 'Our class planted a garden near the library. We dug the soil and watered the seeds every morning. After three weeks, small green shoots pushed up through the dirt.'],
  ['A visit to the farm', 32, 'Level 18', 'On Tuesday our class visited a farm outside town. The farmer showed us how she milks the cows and feeds the chickens. We were allowed to hold a baby lamb, which was soft and warm.'],
  ['The midnight storm', 38, 'Level 21', 'Lightning flashed across the sky and thunder rumbled through the valley. Mia pulled the blanket over her head, but curiosity won, and she crept to the window to watch the storm light up the hills.'],
  ['Saving the turtles', 44, 'Level 24', 'Every summer, volunteers patrol the beach at night to protect turtle nests. When the hatchlings finally emerge, the volunteers guide them safely towards the water, keeping torches dimmed so the tiny turtles are not confused.'],
];
const DEMO_EXPECT = [['2', 1, 12], ['2', 4, 22], ['3', 1, 24], ['3', 4, 34]];
// a short silent WAV (about a second), so the recordings can be played
function silentWav(sec = 1.2, rate = 8000) {
  const n = Math.round(sec * rate), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  return new Blob([b], { type: 'audio/wav' });
}
async function buildDemo() {
  const store = await navigator.storage.getDirectory();
  try { await store.removeEntry(DEMO_DIR, { recursive: true }); } catch { }
  const h = await store.getDirectoryHandle(DEMO_DIR, { create: true });
  await writeFile(h, MARKER, JSON.stringify({ app: 'Running Record Tracker · Reading check', demo: true, created: new Date().toISOString() }));
  await writeFile(h, STU_FILE, csvFile([STU_HEAD, ...DEMO_STUDENTS.map(s => [s[0], s[1], s[2], s[3], s[4], 'Y'])]));
  const pd = await h.getDirectoryHandle('Passages', { create: true });
  for (const [t, d, l, x] of DEMO_PASSAGES) await writeFile(pd, t + '.txt', `Difficulty: ${d}\r\nLabel: ${l}\r\n\r\n${x}\r\n`);
  await writeFile(h, 'Expectations.csv', csvFile([['School year', 'Term', 'Difficulty'], ...DEMO_EXPECT]));
  const wl = await h.getDirectoryHandle('Word lists', { create: true });
  for (const l of SAMPLE_LISTS) await writeFile(wl, l.name + '.txt', `Colour: ${l.colour}\r\n\r\n${listWordArr(l.words).join('\r\n')}\r\n`);
  // readings: one or two a term this year, up to last week; the passage nearest each student's level at the time
  const sd = await h.getDirectoryHandle(STUDENTS, { create: true }), now = new Date(), Y = now.getFullYear(), wav = silentWav();
  const TERM_STARTS = [[1, 30], [4, 27], [6, 20], [9, 13]];       // roughly NSW: month (0-based), day
  const head = ['Reading ID', 'Date', 'Year', 'Term', 'Week', 'Student', 'Class', 'School year', 'Passage', 'Level', 'Difficulty (1-100)', 'Words read', 'Stopping point', 'Total words in passage', 'Errors', 'Self-corrections', 'Accuracy %', 'Band', 'WCPM', 'SC rate', 'Expression (1-4)', 'Note', 'Recording'];
  const rnd = (() => { let s = 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })();     // same data every time
  const MARKS = ['Substituted', 'Omitted', 'Self-corrected', 'Told', 'Sounded out', 'Substituted', 'Self-corrected'];
  for (const [first, last, cls, yr, , d0, gain, acc0] of DEMO_STUDENTS) {
    const name = `${first} ${last}`, dir = await sd.getDirectoryHandle(name, { create: true }), rows = [head];
    const lists = SAMPLE_LISTS.slice(0, first === 'Daniel' || first === 'Harry' ? 2 : 1);
    await writeFile(dir, `${name} - word lists.csv`, csvFile([['List', 'Colour', 'Word', 'Status', 'Date changed'],
      ...lists.flatMap(l => listWordArr(l.words).map(w => [l.name, l.colour, w, '', '']))]));      // known words are worked out from the readings
    if (!d0) continue;     // Jack has never read
    let k = 0;
    for (let t = 0; t < 4; t++) for (const extra of first === 'Harry' && t === 3 ? [] : t === 3 ? [0] : [0, 5]) {
      const [m, dd] = TERM_STARTS[t], day = new Date(Y, m, dd + 14 + extra * 7 + Math.floor(rnd() * 5), 9 + Math.floor(rnd() * 5), Math.floor(rnd() * 60));
      if (day > now) continue;
      const lvl = d0 + gain * (t + extra / 10) + (rnd() - 0.5) * 2, pas = DEMO_PASSAGES.reduce((a, p) => Math.abs(p[1] - lvl) < Math.abs(a[1] - lvl) ? p : a);
      const words = pas[3].split(' ').length, acc = Math.max(78, Math.min(100, Math.round((acc0 + (lvl - pas[1]) * 0.8 + (rnd() - 0.4) * 4) * 10) / 10));
      const err = Math.round(words * (100 - acc) / 100), sc = Math.max(0, Math.round(err * (0.2 + rnd() * 0.5))), secs = Math.round(words / ((35 + d0 + gain * t * 4 + rnd() * 10) / 60));
      const wcpm = Math.round((words - err) / secs * 60), week = 3 + extra + Math.floor(rnd() * 2);
      const stem = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')} (T${t + 1} W${String(week).padStart(2, '0')}) - ${pas[0]}`;
      const rdir = await dir.getDirectoryHandle(stem, { create: true }), base = `${name} - ${stem}`;
      await writeFile(rdir, base + '.wav', wav);
      const ws = pas[3].split(' '), marked = new Set(); while (marked.size < Math.min(ws.length, err + sc)) marked.add(Math.floor(rnd() * ws.length));
      await writeFile(rdir, base + ' - words.csv', csvFile([['Word', 'List', 'Result', 'Marks'], ...ws.map((w, i) => { const mk = marked.has(i) ? MARKS[Math.floor(rnd() * MARKS.length)] : '';
        return [w, '', mk && !['Self-corrected', 'Sounded out'].includes(mk) ? 'Error' : 'Correct', mk]; })]));
      rows.push([`R${day.getTime().toString(36).toUpperCase()}`, day.toLocaleDateString('en-AU'), day.getFullYear(), t + 1, week, name, cls, yr, pas[0], pas[2], pas[1], words, words, words, err, sc, acc, band(acc), wcpm,
        sc ? `1:${Math.max(1, Math.round((err + sc) / sc))}` : '–', String(2 + Math.floor(rnd() * 3)), k++ === 0 ? 'Sample data' : '', `${stem}/${base}.wav`]);
    }
    await writeFile(dir, `${name} - readings.csv`, csvFile(rows));
  }
  return h;
}
async function startDemo() {
  if (!navigator.storage || !navigator.storage.getDirectory) { say('This browser can’t make the sample data. Try Chrome or Edge.'); return; }
  say('Setting up the sample data…');
  try {
    const h = await buildDemo();
    demoMode = true; document.body.classList.add('demo');
    await useFolder(h, false, { demo: true });
    await rebuildMasters();
    for (const st of roster) await refreshWordFile(st.name);      // fill in the known words from the sample readings
    $('#demoBar').hidden = false;
    allData = null; showView('home');
    say('You’re exploring sample data: 10 made-up students. Nothing is saved to your computer.');
  } catch (e) { console.warn(e); say('Couldn’t set up the sample data.'); }
}
$('#demoLeave').onclick = () => disconnect();
