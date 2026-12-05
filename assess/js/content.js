/* Reading check · content.js — Sample passages, classes and word lists; mark types, colours, stroke (gesture) map; shared state.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- sample content: the free Open Reading Checks passages; classes and word lists made up for the trial ---------- */
const PASSAGES = [   // Open Reading Checks: 12 original decodable passages, Kindergarten to Year 2 (source: ../library/open-reading-checks)
  {"id": "ORC1", "title": "L01 Dot Digs", "num": 4, "label": "Open Reading Checks K T1", "edition": "2026", "graphemes": "s, a, t, p, i, n, m, d, g, o", "level": "Open Reading Checks K T1 · difficulty 4", "text": "Dot Digs Min and Tad sit on the mat. Dot is a dog. Dot digs and digs. Dot got a pot. Is it Nan's pot? It is! Nan pats Dot. Dot naps on the mat."},
  {"id": "ORC2", "title": "L02 The Red Hat", "num": 8, "label": "Open Reading Checks K T2", "edition": "2026", "graphemes": "c, k, e, u, r, h, b, f, l", "level": "Open Reading Checks K T2 · difficulty 8", "text": "The Red Hat Mum got a red hat. Tad put the hat on. \"It is big on him,\" said Min. Min put the hat on Dot. \"It fits Dot!\" said Tad. Dot ran up to the log. The hat got mud on it. Dot kept the hat on. Mum was not mad. \"It is Dot's hat,\" said Mum. Dot can nap in it."},
  {"id": "ORC3", "title": "L03 The Big Splash", "num": 12, "label": "Open Reading Checks K T3", "edition": "2026", "graphemes": "j, v, w, x, y, z, qu, ff, ll, ss, zz, ck, adjacent consonants", "level": "Open Reading Checks K T3 · difficulty 12", "text": "The Big Splash Min, Tad, Jess and Nan went to the pond. Six ducks sat on the pond. Quack, quack! A bug went buzz. Dot ran zigzag at the ducks. \"Stop, Dot!\" said Tad. But Dot was quick. Splat! Dot fell in the pond. The ducks swam off. \"Yuck!\" said Jess. Dot swam back to Nan. Dot spun and spun. Nan's dress got wet. Min, Tad and Jess got wet. \"We are all wet,\" said Nan. Nan got a rug from the van. Dot had a nap in it."},
  {"id": "ORC4", "title": "L04 At the Rocks", "num": 16, "label": "Open Reading Checks K T4", "edition": "2026", "graphemes": "sh, ch, th, ng, nk, wh", "level": "Open Reading Checks K T4 · difficulty 16", "text": "At the Rocks There is a lot to spot at the rocks. This is a crab. It can pinch! It can dash into a gap in the rocks. This is a whelk. It has a thick shell on its back. Lift a rock. Think! What can you spot? Ten black limpets cling to the rock. Then put the rock back. Let them be, and they will all be there when we come back."},
  {"id": "ORC5", "title": "L05 A Wet Day", "num": 20, "label": "Open Reading Checks Y1 T1", "edition": "2026", "graphemes": "ai, ay, ee, ea, igh, ie, oa, y (my), y (happy), -ed, -ing", "level": "Open Reading Checks Y1 T1 · difficulty 20", "text": "A Wet Day It kept raining all day. Min and Tad had to stay in. \"We can paint,\" said Min. Min got a tray of paint and three big sheets. Tad painted a green tree. Min painted a boat on the sea. Then Dot stepped in the tray! Green feet! \"Dot painted a sheet as well!\" said Min. Nan hung the sheets up to dry. \"Dot's sheet is my pick,\" said Nan. \"It is so bright!\" Nan got hot pies to eat. What a happy dog!"},
  {"id": "ORC6", "title": "L06 Nests", "num": 24, "label": "Open Reading Checks Y1 T2", "edition": "2026", "graphemes": "ar, or, ir, ur, er, aw, air", "level": "Open Reading Checks Y1 T2 · difficulty 24", "text": "Nests Birds can turn twigs and grass into a snug nest. A magpie lays its eggs in a nest high up in a tree. The nest has soft hair and fur in the cup. A lapwing lays its eggs on the dirt in a park. The eggs are spotted, so they are hard to see. A lapwing will squawk and flap if you come by. An emu dad sits on the eggs for weeks and weeks. He does not eat or drink. Next spring, sit under a tree. Can you spot a bird with a twig in its beak? It might be starting a nest!"},
  {"id": "ORC7", "title": "L07 Mins Coin", "num": 28, "label": "Open Reading Checks Y1 T3", "edition": "2026", "graphemes": "oo (moon), oo (book), ow (cow), ou, oi, oy, le", "level": "Open Reading Checks Y1 T3 · difficulty 28", "text": "Min's Coin Min had a big round coin. \"I can get a toy boat with it!\" she said. She put the coin on the stool by her bed. The next morning, the coin was not on the stool. \"My coin! Who took it?\" said Min. Tad looked under the couch. Dad looked down the back of the chair. No coin. Then Tad spotted Dot in her bed. Her cheek had a little lump in it. \"Swap?\" said Min. She held out a crunchy dog treat. Dot spat out the coin. Plink! \"Good girl, Dot,\" said Min. \"Now Dot gets a treat and I get a toy boat!\""},
  {"id": "ORC8", "title": "L08 Make a Mud Cake", "num": 32, "label": "Open Reading Checks Y1 T4", "edition": "2026", "graphemes": "a-e, e-e, i-e, o-e, u-e, open vowels (go, me, hi), ew, oe, ow (snow), ue, ui", "level": "Open Reading Checks Y1 T4 · difficulty 32", "text": "Make a Mud Cake You will need: a bucket of dirt a jug of water an old cake tin What to do: Tip the dirt into a tub. Add water a little at a time. Stir it with a stick until it is smooth, like cake mix. Scoop the mud into the old tin and press it down. Leave it in the sun so it can bake. When it is firm, tip it out onto a flat stone. Add a bit of fruit on top. These mud cakes are cute, but do not eat them! A few ants might come to look. If mud lands on your toe, use the hose to rinse it. Leftover mud helps plants grow. True!"},
  {"id": "ORC9", "title": "L09 Sports Day", "num": 36, "label": "Open Reading Checks Y2 T1", "edition": "2026", "graphemes": "review of all graphemes, two-syllable words, -er, -est, -es", "level": "Open Reading Checks Y2 T1 · difficulty 36", "text": "Sports Day It was sports day at Tad's school. Kids from all the classes lined up. The first event was the sack jump. Tad hopped and hopped. He was in the lead! Then he tripped on a bump and landed flat on his tummy. The other kids zoomed by him. Tad's lip went wobbly. Jess ran up to him. \"You were the quickest hopper!\" she said. \"You got back up. That is the best bit.\" The final event was the tug of war. The red team tugged and tugged. Tad's blue team tugged harder. The red team toppled onto the grass in a heap. \"We did it!\" yelled Tad."},
  {"id": "ORC10", "title": "L10 Flying Foxes", "num": 40, "label": "Open Reading Checks Y2 T2", "edition": "2026", "graphemes": "ea (head), ear, are, ore, ure, ph, -ly, -ful, un-", "level": "Open Reading Checks Y2 T2 · difficulty 40", "text": "Flying Foxes A flying fox is not a fox at all. It is a big bat with a head like a little dog. They have big eyes and sharp ears to help them at night. In the daytime, flying foxes hang upside down in tall trees. They wrap their wings around themselves like a coat. There can be more than a thousand bats in one camp. It is really noisy and smelly! At dusk, they fly off to feed on nectar, fruit and blossom. As they feed, they carry pollen from flower to flower. This helps new trees grow, so flying foxes take care of nature. Take a photo, but be careful. Never touch a flying fox. It is unsafe, as they can bite and scratch. Be sure to tell an adult if you find a hurt one."},
  {"id": "ORC11", "title": "L11 The Giant Pumpkin", "num": 44, "label": "Open Reading Checks Y2 T3", "edition": "2026", "graphemes": "soft c (ce, ci), soft g (ge, gi, dge), kn, wr, mb, -tion, -ous, -ture, au", "level": "Open Reading Checks Y2 T3 · difficulty 44", "text": "The Giant Pumpkin Nan had a pumpkin patch at the edge of her garden. Nan planted a seed. \"This is a magic seed,\" she said with a wink. \"It will win first place at the Spring Show.\" The vine crept along the fence and wrapped itself around the gate. By autumn, the pumpkin was huge! Tad could almost climb onto it. They could not lift it. Even Uncle Ken could not lift it, and he is very strong! Nan decided to roll it. \"Gently now!\" she said. They knelt down and rolled the pumpkin up a plank into Dad's trailer. At the show, it was the main attraction. A judge measured it. \"This pumpkin is enormous!\" she said. Nan got a gold medal, and a man from the newspaper took her picture. That night, there was enough pumpkin pie to feed the whole street."},
  {"id": "ORC12", "title": "L12 Volcanoes", "num": 48, "label": "Open Reading Checks Y2 T4", "edition": "2026", "graphemes": "-sion, -tion, ey, ough, multi-syllable words, mixed alternative spellings", "level": "Open Reading Checks Y2 T4 · difficulty 48", "text": "Volcanoes A volcano is an opening in the surface of the Earth. Deep under the ground, it is so hot that rock melts. This melted rock is called magma. When pressure builds up, the magma pushes up through cracks. When it bursts out of a volcano, we call it lava. Some volcanoes ooze lava slowly. Others blow apart in a huge explosion and blast ash high into the sky. When lava cools, it turns into new rock. Over thousands of years, layers of rock can build a mountain. Australia has volcanoes too, but most have been quiet for thousands of years. Scientists who study volcanoes watch for signs that an eruption is coming. Their key job is to warn people so they can stay safe."}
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
