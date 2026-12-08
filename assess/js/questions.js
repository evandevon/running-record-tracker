/* Reading check · questions.js — comprehension questions on passages (optional).
   A passage file can end with a "Questions:" section, one question per line:
       Questions:
       Literal | What is Dot? | A dog
       Inferential | Why did Dot have a nap? | Tired from digging
       Vocabulary | What does "digs" mean? | Makes a hole in the ground
   (type | question | expected answer, the answer being a guide for the teacher only). Any number of questions;
   the editor nudges towards Q_MIX. After Finish, if the passage has questions, the Questions dialog asks each one
   (no recording) and the teacher marks ✓ correct, ½ half or ✗ incorrect, or skips them all.
   res.q = { skipped: true } or { items: [{ type, q, a, score: 1 | 0.5 | 0 }] }; saved as readings.csv columns
   (Questions, Comprehension %, Literal, Inferential, Vocabulary) and "<reading> - questions.csv".
   Loaded after content.js and before library.js (which copies PASSAGES). */
const Q_TYPES = ['Literal', 'Inferential', 'Vocabulary'];
const Q_HINT = { Literal: 'right there: the answer is in the text', Inferential: 'think and search: reading between the lines', Vocabulary: 'what a word means here' };
const Q_MIX = { Literal: 2, Inferential: 2, Vocabulary: 1 };
const qType = t => Q_TYPES.find(x => x.toLowerCase() === String(t || '').trim().toLowerCase().replace(/\s*\(.*$/, '')) || null;
// "Literal | question | answer" lines → [{ type, q, a }]
const parseQs = lines => lines.map(l => l.split('|').map(x => x.trim())).filter(x => qType(x[0]) && x[1]).map(x => ({ type: qType(x[0]), q: x[1], a: x.slice(2).join(' | ') }));
const qsTxt = qs => qs && qs.length ? '\r\nQuestions:\r\n' + qs.map(x => `${x.type} | ${oneLineQ(x.q)} | ${oneLineQ(x.a)}`).join('\r\n') + '\r\n' : '';
const oneLineQ = s => String(s || '').replace(/[|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
// how many of each type a passage has, and what the nudge says
const qCount = qs => Object.fromEntries(Q_TYPES.map(t => [t, (qs || []).filter(x => x.type === t).length]));
function qNudge(qs) {
  if (!qs || !qs.length) return 'No questions: this passage is fluency only. A good mix is 2 literal, 2 inferential and 1 vocabulary.';
  const c = qCount(qs), short = Q_TYPES.filter(t => c[t] < Q_MIX[t]).map(t => `${Q_MIX[t] - c[t]} more ${t.toLowerCase()}`);
  return `${qs.length} question${qs.length === 1 ? '' : 's'}: ${Q_TYPES.map(t => `${c[t]} ${t.toLowerCase()}`).join(', ')}.` + (short.length ? ` Suggested: ${short.join(' and ')}, so results compare across passages.` : ' ✓ A good mix.');
}
// scores for a set of answered questions: overall % and "got/of" per type
function qScore(q) {
  if (!q || q.skipped || !q.items || !q.items.length) return null;
  const got = a => a.reduce((t, x) => t + (x.score || 0), 0), by = {};
  for (const t of Q_TYPES) { const a = q.items.filter(x => x.type === t); if (a.length) by[t] = `${got(a)}/${a.length}`; }
  return { pct: Math.round(got(q.items) / q.items.length * 100), got: got(q.items), of: q.items.length, by };
}
// the readings.csv columns (added to sheetColumns)
function qColumns(q, hasQs) {
  const s = qScore(q);
  return [['Questions', q ? (q.skipped ? 'Skipped' : 'Asked') : hasQs ? 'Not asked' : ''], ['Comprehension %', s ? s.pct : ''],
    ...Q_TYPES.map(t => [t, s && s.by[t] ? s.by[t] : ''])];
}

/* ---------- the free passages: drafted questions (2 literal, 2 inferential, 1 vocabulary each) ---------- */
const ORC_Q = {
  ORC1: [['Literal', 'What is Dot?', 'A dog'], ['Literal', 'What did Dot find when she dug?', 'A pot (Nan’s pot)'], ['Inferential', 'How did Nan feel when Dot found the pot? How do you know?', 'Happy: she patted Dot'], ['Inferential', 'Why do you think Dot had a nap at the end?', 'She was tired from digging'], ['Vocabulary', 'What does “digs” mean?', 'Makes a hole in the ground']],
  ORC13: [['Literal', 'What did Min sit on?', 'A mat'], ['Literal', 'What did Min tip into the pan?', 'Sand'], ['Inferential', 'Was Dot happy? How do you know?', 'Yes: Dot was not sad, and Tad patted Dot'], ['Inferential', 'Where do you think Min and Tad are?', 'At the beach / in a sandpit'], ['Vocabulary', 'What does “tips” mean here?', 'Pours it out']],
  ORC2: [['Literal', 'What colour was the hat?', 'Red'], ['Literal', 'What got on the hat?', 'Mud'], ['Inferential', 'Why didn’t the hat fit Tad?', 'It was too big for him'], ['Inferential', 'Why do you think Mum said “It is Dot’s hat”?', 'It fits Dot / it is muddy now / Dot likes it'], ['Vocabulary', 'What does “fits” mean?', 'Is the right size']],
  ORC14: [['Literal', 'What is the name of Nan’s hen?', 'Pip'], ['Literal', 'How many eggs were there?', 'Ten'], ['Inferential', 'Why did Nan tell Dot to get up?', 'Dot was too close to the eggs / might hurt the eggs'], ['Inferential', 'Why did Nan hug Dot?', 'Dot was sad, so she made Dot feel better'], ['Vocabulary', 'What is a “hut” in this story?', 'A little shed for the hen']],
  ORC3: [['Literal', 'Where did they go?', 'To the pond'], ['Literal', 'What did Nan get from the van?', 'A rug'], ['Inferential', 'Why did Dot fall in the pond?', 'She was chasing the ducks'], ['Inferential', 'How did everyone get wet?', 'Dot shook (spun) the water off near them'], ['Vocabulary', 'What does “zigzag” mean?', 'Side to side, in a wiggly line']],
  ORC15: [['Literal', 'Where do frogs put their eggs?', 'In the pond'], ['Literal', 'What comes out of the eggs?', 'Tadpoles'], ['Inferential', 'Why do you think a frog has big back legs?', 'To jump and swim'], ['Inferential', 'What does “Zap!” tell us about how a frog gets a bug?', 'It is very quick'], ['Vocabulary', 'What does “dusk” mean?', 'The time when it gets dark, after sunset']],
  ORC4: [['Literal', 'What can a crab do?', 'Pinch / dash into a gap in the rocks'], ['Literal', 'What does a whelk have on its back?', 'A thick shell'], ['Inferential', 'Why should you put the rock back?', 'So the animals keep their home and stay safe'], ['Inferential', 'Is this a story or does it give facts? How do you know?', 'Facts: it tells about real sea animals'], ['Vocabulary', 'What does “cling” mean?', 'Hold on tightly']],
  ORC16: [['Literal', 'What did Jess want?', 'Fish and chips'], ['Literal', 'Where did Dad and Jess go to eat?', 'To the rocks'], ['Inferential', 'Why did Jess call the gull a pest?', 'It took her chip'], ['Inferential', 'How did Dad and Jess feel at the end? How do you know?', 'Happy / it was funny: they grinned'], ['Vocabulary', 'What does “crisp” mean?', 'Crunchy']],
  ORC5: [['Literal', 'Why did Min and Tad stay inside?', 'It was raining'], ['Literal', 'What did Tad paint?', 'A green tree'], ['Inferential', 'How did Dot paint a sheet?', 'She stepped in the paint and walked on it'], ['Inferential', 'Why do you think Nan picked Dot’s sheet?', 'It was bright / funny / special'], ['Vocabulary', 'What does “bright” mean?', 'Strong colour, easy to see']],
  ORC17: [['Literal', 'What is the name of Ben’s dog?', 'Meg'], ['Literal', 'Where was the lamb stuck?', 'In the deep creek'], ['Inferential', 'How did Meg find the lamb?', 'She sniffed and heard it bleat'], ['Inferential', 'Why did Ben give Meg a treat?', 'She helped save the lamb'], ['Vocabulary', 'What does “bleat” mean?', 'The sound a sheep or lamb makes']],
  ORC6: [['Literal', 'What do you put the mud in?', 'An old cake tin'], ['Literal', 'What goes on top of the mud cake?', 'Five white stones, a pine cone and a leaf flag'], ['Inferential', 'Why do you put the tin in the sun?', 'So the mud dries out and gets hard'], ['Inferential', 'Why does it say “do not eat them”?', 'They are made of mud, not real cake'], ['Vocabulary', 'What is a “spade”?', 'A small shovel for digging']],
  ORC18: [['Literal', 'Who made the kite with Jake?', 'His mum'], ['Literal', 'Where did the kite get stuck?', 'On the top of a tree'], ['Inferential', 'Why did the kite fall?', 'The wind stopped'], ['Inferential', 'How did Jake feel at the end? How do you know?', 'Happy again: he smiled and wants to fly it'], ['Vocabulary', 'What is a “pole”?', 'A long stick']],
  ORC7: [['Literal', 'Where does a magpie put its nest?', 'High up in a tree'], ['Literal', 'Who sits on the emu eggs?', 'The emu dad'], ['Inferential', 'Why are lapwing eggs spotted?', 'So they are hard to see (hidden)'], ['Inferential', 'Why does a lapwing squawk and flap if you come by?', 'To protect its eggs / scare you away'], ['Vocabulary', 'What does “snug” mean?', 'Warm and cosy']],
  ORC19: [['Literal', 'What was Mia’s first stop?', 'The chicks'], ['Literal', 'What did Mia and Dad eat?', 'Corn on a stick'], ['Inferential', 'Why did the farmer say “Hold on firm”?', 'So Mia would not fall off the horse'], ['Inferential', 'Did Mia like the fair? How do you know?', 'Yes: her smile was huge and she wants to come back'], ['Vocabulary', 'What does “clipping” mean here?', 'Cutting the sheep’s wool (coat) off']],
  ORC8: [['Literal', 'What did Min want to get with the coin?', 'A toy boat'], ['Literal', 'Where did Min put the coin?', 'On the stool by her bed'], ['Inferential', 'Who took the coin? How do you know?', 'Dot: she had a lump in her cheek and spat it out'], ['Inferential', 'Why did Min hold out a dog treat?', 'To swap it so Dot would give back the coin'], ['Vocabulary', 'What does “swap” mean?', 'Give one thing for another']],
  ORC20: [['Literal', 'What is Lou?', 'Roy’s toy koala'], ['Literal', 'Where did they find Lou?', 'On a shelf in the shoe shop, next to the boots'], ['Inferential', 'How did Lou get lost?', 'Roy left him at the shoe shop'], ['Inferential', 'How did Roy feel when Lou was found? How do you know?', 'Very happy: he jumped for joy'], ['Vocabulary', 'What is a “counter” in a shop?', 'The long table where you pay']],
  ORC9: [['Literal', 'What was the first event?', 'The sack jump'], ['Literal', 'Which team was Tad on?', 'The blue team'], ['Inferential', 'How did Tad feel when his lip went wobbly?', 'Sad / upset / about to cry'], ['Inferential', 'Why did Jess say “That is the best bit”?', 'Getting back up matters more than winning'], ['Vocabulary', 'What does “toppled” mean?', 'Fell over']],
  ORC21: [['Literal', 'Where did they make the treehouse?', 'In the old gum tree'], ['Literal', 'What colour did Kate paint the roof?', 'Bright yellow'], ['Inferential', 'Why did Kate check each plank?', 'So it was the right length and fits'], ['Inferential', 'Why did they take a torch?', 'It was getting dark (after sunset)'], ['Vocabulary', 'What does “sunset” mean?', 'When the sun goes down in the evening']],
  ORC10: [['Literal', 'What is a flying fox?', 'A big bat'], ['Literal', 'What do flying foxes eat?', 'Nectar, fruit and blossom'], ['Inferential', 'How do flying foxes help new trees grow?', 'They carry pollen from flower to flower'], ['Inferential', 'Why should you never touch a flying fox?', 'They can bite and scratch: it is unsafe'], ['Vocabulary', 'What does “dusk” mean?', 'Evening, when it starts to get dark']],
  ORC22: [['Literal', 'What do wombats eat?', 'Grass and roots'], ['Literal', 'How long does a baby stay in the pouch?', 'About six months'], ['Inferential', 'Why is it good that the pouch opens at the back?', 'No dirt gets in when the mother digs'], ['Inferential', 'How does a wombat stay safe from a fox?', 'It dives into a burrow and blocks the hole with its hard back'], ['Vocabulary', 'What is a “burrow”?', 'A tunnel or hole an animal digs to live in']],
  ORC11: [['Literal', 'Where was Nan’s pumpkin patch?', 'At the edge of her garden'], ['Literal', 'What did Nan win?', 'A gold medal (first place)'], ['Inferential', 'Why did Nan wink when she said it was a magic seed?', 'She was joking / teasing'], ['Inferential', 'How do we know the pumpkin was very heavy?', 'Even strong Uncle Ken couldn’t lift it; they had to roll it'], ['Vocabulary', 'What does “enormous” mean?', 'Very big, huge']],
  ORC23: [['Literal', 'What did Grace and George make?', 'A volcano'], ['Literal', 'What made the car go?', 'A balloon'], ['Inferential', 'Why did the car crash?', 'The knot came undone'], ['Inferential', 'Why do you think Mrs Knight liked their invention?', 'It was exciting / it zoomed and made everyone laugh'], ['Vocabulary', 'What is an “invention”?', 'Something new that someone has made or thought up']],
  ORC12: [['Literal', 'What is melted rock under the ground called?', 'Magma'], ['Literal', 'What happens to lava when it cools?', 'It turns into new rock'], ['Inferential', 'Why do scientists watch volcanoes?', 'To warn people so they can stay safe'], ['Inferential', 'Should people in Australia worry much about volcanoes? Why?', 'Not much: most have been quiet for thousands of years'], ['Vocabulary', 'What does “ooze” mean?', 'Flow out slowly']]
};
for (const p of PASSAGES) if (ORC_Q[p.id]) p.questions = ORC_Q[p.id].map(([type, q, a]) => ({ type, q, a }));

/* ---------- the passage editor's Questions section (library.js calls these) ---------- */
let edQs = [];
function qEditorFill(qs) { edQs = (qs || []).map(x => ({ ...x })); qEditorRender(); }
function qEditorRender() {
  $('#dlQs').innerHTML = `<div class="qEdHead"><b>Comprehension questions</b> <span class="note">optional · asked after Finish</span></div>
    ${edQs.map((x, i) => `<div class="qEdRow"><select data-qi="${i}" data-qf="type" aria-label="Question ${i + 1} type">${Q_TYPES.map(t => `<option${t === x.type ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <input data-qi="${i}" data-qf="q" value="${esc(x.q)}" placeholder="Question" aria-label="Question ${i + 1}">
      <input data-qi="${i}" data-qf="a" value="${esc(x.a)}" placeholder="Expected answer (for you)" aria-label="Question ${i + 1} expected answer">
      <button class="btn sm quiet" data-qdel="${i}" aria-label="Remove question ${i + 1}" title="Remove">✕</button></div>`).join('')}
    <div class="bar">${Q_TYPES.map(t => `<button class="btn sm" data-qadd="${t}" title="${esc(Q_HINT[t])}">＋ ${t}</button>`).join('')}</div>
    <p class="note" id="qNudge">${esc(qNudge(edQs.filter(x => x.q.trim())))}</p>`;
}
$('#dlQs').addEventListener('input', e => { const i = e.target.dataset.qi; if (i == null) return; edQs[+i][e.target.dataset.qf] = e.target.value; $('#qNudge').textContent = qNudge(edQs.filter(x => x.q.trim())); });
$('#dlQs').addEventListener('change', e => { const i = e.target.dataset.qi; if (i == null) return; edQs[+i][e.target.dataset.qf] = e.target.value; $('#qNudge').textContent = qNudge(edQs.filter(x => x.q.trim())); });
$('#dlQs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; e.preventDefault();
  if (b.dataset.qadd) { edQs.push({ type: b.dataset.qadd, q: '', a: '' }); qEditorRender(); const ins = $('#dlQs').querySelectorAll('input[data-qf="q"]'); ins[ins.length - 1].focus(); }
  else if (b.dataset.qdel != null) { edQs.splice(+b.dataset.qdel, 1); qEditorRender(); }
});
const qEditorValue = () => edQs.filter(x => x.q.trim()).map(x => ({ type: x.type, q: x.q.trim(), a: x.a.trim() }));

/* ---------- after Finish: ask the questions (or skip), then carry on ---------- */
let qThen = null;
function askQuestions(then) {
  const qs = (P && P.questions) || [];
  if (!res || res.q || !qs.length) { then(); return; }
  qThen = then; res.qDraft = qs.map(x => ({ ...x, score: null }));
  renderQuestions(); $('#dlgQs').showModal();
}
function renderQuestions() {
  const d = res.qDraft, first = res.student.split(' ')[0], done = d.filter(x => x.score != null).length;
  $('#dqT').textContent = `Questions for ${first}`;
  $('#dqList').innerHTML = d.map((x, i) => `<div class="dqRow"><div><span class="qTag q-${x.type.toLowerCase()}">${x.type}</span><p class="dqQ">${esc(x.q)}</p>${x.a ? `<p class="note">Expected: ${esc(x.a)}</p>` : ''}</div>
    <div class="dqBtns" role="group" aria-label="Mark question ${i + 1}">${[[1, '✓', 'Correct'], [0.5, '½', 'Half'], [0, '✗', 'Incorrect']].map(([v, s, t]) => `<button class="btn dqB${x.score === v ? ' on' : ''}" data-qa="${i}" data-v="${v}" aria-pressed="${x.score === v}" title="${t}">${s} <span>${t}</span></button>`).join('')}</div></div>`).join('');
  const s = qScore({ items: d.filter(x => x.score != null) });
  $('#dqSum').textContent = done ? `${done} of ${d.length} marked${s ? ` · ${s.got}/${s.of} so far` : ''}` : 'Ask each question and mark the answer. Nothing is recorded during questions.';
  $('#dqDone').disabled = done < d.length; $('#dqDone').textContent = done < d.length ? `Mark all ${d.length} to finish` : 'Done';
}
function closeQuestions(q) {
  if (q) { res.q = q; delete res.qDraft; syncRes(); }
  $('#dlgQs').close(); const t = qThen; qThen = null; if (t) t();
}
$('#dlgQs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.qa != null) { res.qDraft[+b.dataset.qa].score = +b.dataset.v; renderQuestions(); }
  else if (b.id === 'dqDone') closeQuestions({ items: res.qDraft.map(({ type, q, a, score }) => ({ type, q, a, score })) });
  else if (b.id === 'dqSkip') closeQuestions({ skipped: true });
});
$('#dlgQs').addEventListener('cancel', e => e.preventDefault());       // Esc doesn't lose the answers: choose Done or Skip
// change the answers later, from the result
function editQuestions() {
  const qs = (P && P.questions) || []; if (!res || !qs.length) return;
  const old = res.q && res.q.items ? res.q.items : [];
  res.qDraft = qs.map(x => { const o = old.find(y => y.q === x.q); return { ...x, score: o ? o.score : null }; });
  res.q = null; qThen = () => { renderResultQs(); if (root) saveSoon(300); }; renderQuestions(); $('#dlgQs').showModal();
}
// the line in the result dialog
function renderResultQs() {
  const el = $('#resQs'), has = P && P.questions && P.questions.length; if (!el) return;
  el.hidden = !has; if (!has || !res) return;
  const s = qScore(res.q);
  el.innerHTML = `<b>Comprehension:</b> ${res.q && res.q.skipped ? 'skipped this time' : s ? `${s.pct}% (${s.got}/${s.of}) · ${Object.entries(s.by).map(([t, v]) => `${t} ${v}`).join(' · ')}` : 'not asked'} <button class="btn sm" id="btnResQs">${s ? 'Change answers' : 'Ask now'}</button>`;
}
document.addEventListener('click', e => { if (e.target.id === 'btnResQs') editQuestions(); });
