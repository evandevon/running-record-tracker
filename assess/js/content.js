/* Reading check · content.js — Sample passages, classes and word lists; mark types, colours, stroke (gesture) map; shared state.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- sample content (made up for the trial) ---------- */
const PASSAGES = [
  { id: 'P1', title: 'At the creek', level: 'Year 1–2', text: 'On Saturday morning, Mia and her little brother walked down to the creek. The water was cold and clear, and small silver fish darted under the rocks. Mia found a smooth flat stone and skipped it three times across the water.' },
  { id: 'P2', title: 'The lost hat', level: 'Year 2–3', text: 'Sam could not find his blue hat. He looked under his bed and behind the door. He asked his mum, but she had not seen it. Then he went out to the back yard. The dog was lying in the shade of the old gum tree. Sam laughed. The dog was sleeping on his hat, and it was covered in mud.' },
  { id: 'P3', title: 'The school garden', level: 'Year 3–4', text: 'Every Friday, our class works in the school garden. We pull out weeds, water the seedlings and check the worm farm. Last week, Priya found a huge caterpillar eating the cabbage leaves. Our teacher said we should move it carefully to the hedge instead of squashing it. Then we measured the sunflowers. The tallest one was taller than Mr Nguyen, who is nearly two metres tall! Before the bell rang, we picked some cherry tomatoes and shared them with the kitchen. They were warm from the sun and tasted sweeter than the ones from the shop.' }
];
const CLASSES = [
  { name: '2B', students: ['Ava Thompson', 'Lucas Nguyen', 'Mia Patel', 'Noah Wilson', 'Zara Ahmed', "Jack O'Brien", 'Isla Chen', 'Leo Martin'] },
  { name: '3/4K', students: ['Ruby Singh', 'Oliver Brown', 'Chloe Kim', 'Ethan Walker', 'Aisha Hassan', 'Henry Lee', 'Grace Taylor', 'Kai Robinson'] }
];
let P = PASSAGES[0], TEXT = P.text, WORDS = TEXT.split(' '), N = WORDS.length;
const TYPES = ['Omitted', 'Substituted', 'Mispronounced', 'Inserted', 'Told', 'Self-corrected', 'Repeated', 'Hesitated', 'Appealed', 'Sounded out'];
const ERRORS = new Set(['Omitted', 'Substituted', 'Mispronounced', 'Told']);
const VAR = { Omitted: '--omit', Substituted: '--sub', Mispronounced: '--mis', Inserted: '--ins', Told: '--told', 'Self-corrected': '--sc', Repeated: '--rep', Hesitated: '--hes', Appealed: '--app', 'Sounded out': '--snd' };
const ICON = {
  Omitted: '<path d="M5 12h14"/>', Substituted: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  Mispronounced: '<path d="M3 13c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>', Inserted: '<path d="M6 16l6-8 6 8"/>',
  Told: '<path d="M5 5h14M12 5v14"/>', 'Self-corrected': '<path d="M4 5v5h5"/><path d="M5 14a7 7 0 1 0 1.5-7.5L4 9"/>',
  Repeated: '<path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/>',
  Hesitated: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  'Sounded out': '<path d="M3 12h3M10.5 12h3M18 12h3"/><path d="M4.5 8v8M12 8v8M19.5 8v8"/>',
  Appealed: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5M12 17h0"/>'
};
const DIRS = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];
const DVEC = { '→': [1, 0], '↗': [1, -1], '↑': [0, -1], '↖': [-1, -1], '←': [-1, 0], '↙': [-1, 1], '↓': [0, 1], '↘': [1, 1] };
// A gesture = where it's drawn (through / above / below the word, or in a gap) + direction.
// Defaults are chosen so the shape suggests the meaning:
//   through = something happened to the word; above / below = how it was read; gap = a pause.
//   left→right = moved on; right←left = went back.
const GESTURES = [
  ...DIRS.map(d => ({ k: 'through' + d, zone: 'through', d, name: 'Through the word ' + d })),
  { k: 'above←', zone: 'above', d: '←', name: 'Above the word ←' }, { k: 'above→', zone: 'above', d: '→', name: 'Above the word →' },
  { k: 'below→', zone: 'below', d: '→', name: 'Under the word →' }, { k: 'below←', zone: 'below', d: '←', name: 'Under the word ←' },
  { k: 'gap|', zone: 'gap', d: '|', name: 'Short bar in a gap' }
];
const GK = Object.fromEntries(GESTURES.map(g => [g.k, g]));
const DEFAULT_MAP = { 'above→': 'Omitted', 'through←': 'Self-corrected', 'above←': 'Repeated', 'below→': 'Mispronounced',
  'through↘': 'Substituted', 'through↓': 'Told', 'through↑': 'Appealed', 'gap|': 'Hesitated' };
const HINT = { 'above→': 'Over the top: passed over it', 'through←': 'Back through it: fixed it', 'above←': 'Back over the top: read it again',
  'below→': 'Underline it: sounded wrong', 'through↘': 'Slash it, write their word above', 'through↓': 'Down from you: you told them',
  'through↑': 'Up to you: asked for help', 'gap|': 'Short bar: a pause' };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = w => w.replace(/[^A-Za-zÀ-ÿ'’-]/g, '');
// Word lists: words in a list are shown in the list's colour, and the spreadsheet splits every mark by list.
// Sample lists. Sight words: common words that sound out regularly. Tricky words: common words with irregular spellings.
const lists = [
  { name: 'Sight words', colour: '#1d4ed8', words: 'a an and as at be big but by can did down for from get got had has he her him his if in is it just look looked not now on out ran red saw see she so that then them this three up us we went when will with yes back bed best last tree day way play found time times like made came take flat stone shop sun hat mum dog mud yard little under' },
  { name: 'Tricky words', colour: '#7e22ce', words: 'the was said were they there their one could would should some come done of to do you your who what where water people friend because again any many laughed through mother brother other two once are our all school put pull full move every' }
];
const listWords = l => new Set(l.words.split(/[\s,;]+/).map(w => clean(w).toLowerCase()).filter(Boolean));
let listSets = [];
const refreshListSets = () => { listSets = lists.map(listWords); };
refreshListSets();
// the first list a word appears in (lists higher up win), or -1
const listOf = i => { const w = clean(WORDS[i] || '').toLowerCase(); return listSets.findIndex(set => set.has(w)); };
const icon = t => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[t]}</svg>`;
let dirMap = { ...DEFAULT_MAP };
// The marks most worth recording live. The rest are extras a teacher can switch on.
const CORE = ['Substituted', 'Omitted', 'Inserted', 'Told', 'Self-corrected', 'Sounded out'];
let extrasOn = false;
try { extrasOn = localStorage.getItem('rrt-extra-marks') === '1'; } catch { }
const isActive = t => extrasOn || CORE.includes(t);


/* ---------- state ----------
   anns[wordIndex] = [{id, type, said, alts, how, dir, t, inkId}]      (stacked marks on a word)
   ins[gap]        = [{id, said, alts, how, t, inkId}]                 (inserted words; gap g = before word g, N = at the end)
   inks            = [{id, strokes (relative to the anchor's text box), anchor: {kind:'w'|'g', idx, k}, status}] */
let anns = {}, ins = {}, inks = [], undoStack = [];
let over = {}, endIdx = null, progress = [];   // tick overrides (i -> 'nr'), last word read, pace log [{word, t}]
let seq = 1, pending = null, cur = null, inkTimer = 0, lpTimer = 0, penSeen = false, selAnn = null;
let t0 = null, tEnd = null, clockTimer = 0, pausedAt = null, pausedTotal = 0;
const snapshot = () => undoStack.push(JSON.stringify({ anns, ins, inks, over, endIdx, progress }));
const elapsed = () => t0 === null ? null : ((tEnd ?? pausedAt ?? performance.now()) - t0 - pausedTotal) / 1000;   // paused time doesn't count
const stamp = () => (t0 !== null && tEnd === null) ? Math.round(elapsed() * 10) / 10 : null;
