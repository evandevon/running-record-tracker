# Open Reading Checks

23 short, original decodable passages (each about a minute's reading for a strong reader at that level) for checking how accurately and fluently children in Kindergarten to Year 2 read: one for the end of each school term, and a practice passage halfway between each pair. They're written for the [Running Record Tracker](https://github.com/evandevon/running-record-tracker), but any teacher can print and use them.

Each end-of-term passage brings in that term's new sounds. The in-between (practice) passages add no new sounds: they give more reading with the sounds taught so far, so a child can show progress before the next term's passage. Every passage only uses letters and sounds that a typical synthetic phonics program has taught by the end of that term, plus a small, listed set of irregular ("heart") words. The texts are a mix of stories, built around one family and their dog, and short factual texts.

## The levels

| Level | Expected by | Difficulty | Passage | Words | New letters and sounds |
|---|---|---|---|---|---|
| 1 | Kindergarten T1 | 4 | Dot Digs | 35 | s, a, t, p, i, n, m, d, g, o |
| 2 | Kindergarten T2 (middle) | 6 | Min and Tad *(practice)* | 42 | – |
| 3 | Kindergarten T2 | 8 | The Red Hat | 63 | c, k, e, u, r, h, b, f, l |
| 4 | Kindergarten T3 (middle) | 10 | Nan's Hen *(practice)* | 70 | – |
| 5 | Kindergarten T3 | 12 | The Big Splash | 89 | j, v, w, x, y, z, qu, ff, ll, ss, zz, ck, adjacent consonants |
| 6 | Kindergarten T4 (middle) | 14 | Frogs *(practice)* | 89 | – |
| 7 | Kindergarten T4 | 16 | At the Rocks | 73 | sh, ch, th, ng, nk, wh |
| 8 | Year 1 T1 (middle) | 18 | Fish and Chips *(practice)* | 104 | – |
| 9 | Year 1 T1 | 20 | A Wet Day | 86 | ai, ay, ee, ea, igh, ie, oa, y (my), y (happy), -ed, -ing |
| 10 | Year 1 T2 (middle) | 22 | The Sheep Dog *(practice)* | 112 | – |
| 11 | Year 1 T2 | 24 | Make a Mud Cake | 121 | a-e, e-e, i-e, o-e, u-e, open vowels (go, me, hi), ew, oe, ow (snow), ue, ui |
| 12 | Year 1 T3 (middle) | 26 | The Kite *(practice)* | 126 | – |
| 13 | Year 1 T3 | 28 | Nests | 105 | ar, or, ir, ur, er, aw, air |
| 14 | Year 1 T4 (middle) | 30 | The Farm Fair *(practice)* | 122 | – |
| 15 | Year 1 T4 | 32 | Min's Coin | 107 | oo (moon), oo (book), ow (cow), ou, oi, oy, le |
| 16 | Year 2 T1 (middle) | 34 | The Lost Toy *(practice)* | 131 | – |
| 17 | Year 2 T1 | 36 | Sports Day | 109 | review of all graphemes, two-syllable words, -er, -est, -es |
| 18 | Year 2 T2 (middle) | 38 | The Treehouse *(practice)* | 128 | – |
| 19 | Year 2 T2 | 40 | Flying Foxes | 138 | ea (head), ear, are, ore, ure, ph, -ly, -ful, un- |
| 20 | Year 2 T3 (middle) | 42 | Wombats *(practice)* | 137 | – |
| 21 | Year 2 T3 | 44 | The Giant Pumpkin | 144 | soft c (ce, ci), soft g (ge, gi, dge), kn, wr, mb, -tion, -ous, -ture, au |
| 22 | Year 2 T4 (middle) | 46 | The Science Fair *(practice)* | 136 | – |
| 23 | Year 2 T4 | 48 | Volcanoes | 125 | -sion, -tion, ey, ough, multi-syllable words, mixed alternative spellings |

Sequence.csv gives the same information along with the irregular words introduced at each level.

## How the difficulty numbers work

Difficulty goes up by **4 points every school term**. An end-of-term passage's number is the end of the term by which a typical child should be able to read it; a practice passage sits 2 points lower, about the middle of that term. On this scale, a child 4 points below the expected line is about one term behind, at any age. Expectations.csv holds those end-of-term targets as markers for the tracker. Numbers 50–100 are left free for later years.

## Using the passages

- In the Reading check app: open **Passages** and open **Free passages: Open Reading Checks**, tick the ones you want and press **Add**. They're added to your Passages folder with their difficulties.
- Or copy the files from Passages/ into the Passages folder of your Reading checks folder yourself. Each file starts with Difficulty, Label, Edition and Graphemes lines, then a `Text:` heading with the text under it (everything above `Text:` is details, never read aloud). Each file ends with a `Questions:` section: 5 comprehension questions (2 literal, 2 inferential, 1 vocabulary), one per line as `Type | Question | Expected answer`. They are drafts: check and edit them for your students.
- For the ⚑ expected-progress line, copy Expectations.csv into your Reading checks folder, or place the markers on the Difficulty ladder.
- The first line of each text is its title. Children read it as part of the passage.
- To print a passage, open its .txt file. The tracker also produces a marked sheet after each reading.
- A passage checks **fluency and accuracy on taught code**, not a "reading level". Pair it with your school's phonics and comprehension assessments.

## Phonics sequence

The order follows the NSW English K–10 Syllabus (2022): Kindergarten (Early Stage 1) covers single letters, consonant digraphs and adjacent consonants; vowel digraphs, split digraphs and the extended code come in Years 1 and 2 (Stage 1). It also matches the pacing of widely used Australian programs, which teach long vowels and alternative spellings in Year 1.

**Changed on 9 Dec 2026:** split digraphs (Make a Mud Cake) now come in Year 1 Term 2, before r-controlled vowels (Nests, Term 3) and oo / ou / oi (Min's Coin, Term 4). That way vowel digraphs and split digraphs are both covered before the Year 1 Phonics Screening Check (Term 3, Weeks 4–6), which includes them. Make a Mud Cake was rewritten to use only sounds taught by then.

The NSW Department of Education's optional suggested sequence moves faster: it brings in split digraphs and the main vowel digraphs during Kindergarten. If your school follows that sequence, or your program teaches some sounds earlier or later, check Sequence.csv and change the Difficulty lines to match (the app's Difficulty ladder does this by dragging).

## Copyright and licence

The passages, characters, sequence groupings and notes in this repository were written for this project. They don't reproduce text, characters, names, artwork or branding from any published reading scheme.

Licence: _to be chosen_ (CC BY 4.0 suggested for the passages).

## Checking the texts

Every passage was checked word by word against the letters and sounds taught up to its level. The 11 practice passages (added 9 Dec 2026) were checked automatically and then by hand. Levels 1–3 were checked automatically and Levels 4–12 by hand; on 9 Dec 2026 Levels 1–8 were checked again automatically after the Year 1 re-order. If you spot a word that uses a sound before it's taught, please open an issue.
