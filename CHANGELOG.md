# Changelog

## Reading check 0.14.0 (2026-12-25): tidier Record, Students and Home
- **Record:** the right-hand column is shorter.
  - The **Stroke key** folds away. It starts open the first time, and each computer remembers if you close it.
  - **Collected automatically** is one live line (Words read · Errors · Self-corrected · Accuracy · WCPM). The spreadsheet row and its Copy buttons fold away under it.
  - **⚙ Pen settings** holds Pen only, Extra marks and the handwriting reader.
  - **Rebuild masters** has moved to **Admin › Which folder am I working in?**
- **Students:**
  - A **Showing** picker (classes, school years, groups) replaces the row of buttons.
  - **Progress** is now a number: the change in difficulty since their first reading (for example +12). Tick **Show progress lines** to see the small lines again; each computer remembers.
  - **● Record** stays on each row. Summary, Word lists and Remove are under **⋯**.
- **Home:** a new **This term so far** card ("30 of 33 heard in Term 4 · 33 readings"), with a bar and a button to record the children not heard yet.

## Reading check 0.13.0 (2026-12-25): fold-away charts on One student, Whole school and Over the years
- **One student:** the Difficulty over time chart stays open straight after the tiles, because it explains "Next time". Each other part leads with a sentence, and its charts fold away with a headline:
  - **Terms behind or ahead** ("1 term behind at first → 1½ terms behind now").
  - **Reading:** "Latest accuracy 94.2% (just right for that book). Reads 55 words correct a minute (typical: 60), up from 47 at first." The accuracy and WCPM charts fold away; the same numbers are in Every reading.
  - **Understanding:** "Not yet understanding well: 43% of questions right on average…", with strongest and weakest kinds of question. The two charts fold away.
  - **Marks:** "Most often swaps a word for one that looks or sounds similar (17 times)…", with the marks chart folded. Recordings is now called **Every reading**.
- **Whole school:** the class table and year group strips stay open. "Each year group against the target" folds away, with each year's % in its headline.
- **Over the years:** the table stays open and the per-year line charts fold away. On one school year's page only the chosen term's bars are open; the other terms and the middle child's line fold away, with their figures in the headline.
- Mispronounced now counts as an error in the class and student sentences.

## Reading check 0.12.0 (2026-12-25): fold-away charts on My class and Groups
- **My class** and **Groups** now lead with the answer, the class or group strip, and the **reading group ideas**. Each chart sits in a card that folds away, with a one-line headline that says what it shows (for example "T1 82% · T2 91% · T3 73% · T4 73%"). Open one to see the chart.
  - Folds start closed. Each computer remembers which ones you open.
  - **Export PDF** opens every fold for the PDF, then puts them back as they were.
- **Why these groups?** (a fold under the reading group ideas) shows a table first: for each child, whether they're accurate, fluent and understanding, and the idea that follows. The two charts under it now name their corners after the ideas (Decoding, Fluency, Slow down and self-check, Understanding, Move up).
- **My class:** under the reading order there's a sentence about the most common kind of mistake and the idea that works on it. The error chart folds away beneath it, with counts on each bar.
- **Progress** opens with a sentence ("Fewer on track than in Term 3 (73% → 64%)…") and a **Record the behind** button for children not read for 4 weeks.
- **Coverage** is now one line ("11 of 12 heard in Term 4. Not yet: …") with a button to record the rest. The week-by-week grid has gone, because "Last read" already shows who's due.
- **Groups:** the "behind or ahead" dot strip has gone, because the strip at the top shows the same thing. **Compare groups** only shows once you tick a group. The book bars are sorted from highest to lowest and fold away.

## Reading check 0.11.0 (2026-12-21): Over the years
- **Summaries › Over the years** compares each year group with past years at the same point (choose Term 1, 2, 3 or the end of Term 4). Everything is measured **against expected**: terms ahead or behind, and % on track or above. Book difficulty on its own is never compared across years.
  - **All school years:** an answer sentence first ("Year 1 is well ahead of last year"), then a table with this year and the last two years, the change on last year, and the middle child now and last year. There's a small chart per year level with one line per year.
  - **One school year** (tap its name): tiles against last year, a status bar per term with last year's under it, and the middle child's line for each year.
- **Year figures.csv** in the folder keeps one row per year, school year and term: how many children were read, how many were Well below, Below, On track or Above, the %, and the middle child. It holds counts only, no names.
  - Children who have left still count for the years they were here.
  - Past years stay exactly as saved, so later changes to passages, ⚑ markers or archived children never rewrite them. If the ⚑ markers have changed since, the figure shows a †.
  - The figures are saved when a new school year starts (first, before anyone is archived), or from **Admin › Save this year's figures**.
- The **demo** has two past years of figures, so Over the years has something to show.

## Reading check 0.10.0 (2026-12-21): start a new school year
- **Admin › Is it time for a new school year? › Start a new school year** opens a help page (what to get ready, what the guide does, the three kinds of student), then a guide in six steps. Nothing changes until the last step.
  1. **Back up:** one .zip file in **Backups**, either everything or everything except recordings (suggested over 1 GB). You can't go on until it's made.
  2. **Move up a year:** everyone is already moved up. Change only the few who repeat or skip; filter by class, "changed by me" or "leaving". **Year 6 are set to Leaving.**
  3. **Class lists:** choose one or more CSV files. Each row is matched by Student ID, then by name. Only the unsure ones need you: same ID with a new name (rename or a different child), a similar name (e.g. Matt / Matteo), or a different ID. Students not in the lists: left the school, or still here. You can skip this step and import later.
  4. **Who's leaving:** everyone archived at once, with a choice for their recordings (keep all, the default; first and last of each year; or delete, keep results). Finished readers can be brought back to reading checks.
  5. **Groups:** every group needs an answer: **Keep**, **Rename**, **Empty** (the name is kept with nobody in it, in a new **Groups.csv**) or **Delete**. "Set every group to Empty" is there for a fresh start.
  6. **Review and finish:** everything that will change, plus an option to keep only the first and last recording of each past year. **Start 2027** does it all.
- Start runs as one job. If the window closes part-way, it carries on from where it stopped the next time the folder opens, and nobody moves up twice. Afterwards the term and week are Term 1, Week 1, and **New school year 2027.txt** in the folder lists every change.
- **Backups** on Admin lists every backup with **Restore**, which puts every file in it back. **Make a backup now** is there too.

## Reading check 0.9.10 (2026-12-20): the Admin page
- **Admin** in the top bar: one place to look after the folder.
  - **Which folder am I working in?** The folder's name, with Change folder and Disconnect. **Unfinished work** lists any move, rename or tidy-up that stopped part-way, with **Finish them now**.
  - **How big is the folder?** The total size, how much of it is recordings, and a bar for each year's recordings, archived students, results and sheets, and backups.
  - **Tidy up recordings:** keep only the first and last recording of each past year · delete recordings older than 2 years · delete archived students' recordings. Each shows how many recordings and how much space. The button shows the size before and after, and asks first. Results, reading sheets and word lists are never deleted. Like Archive, a tidy-up finishes by itself if the window closes.
  - **Who has left?** The archived students, with Restore.
- Archive and delete are still on the Students page too.
- **Fixed:** renaming a student from the import (0.9.9) now also updates the recording paths in their readings file, so their recordings, sheets and word-by-word results still open.
- A reading whose recording was tidied away says so when you press play.

## Reading check 0.9.9 (2026-12-20): optional Student ID
- **Import a class list** has a new column choice, **Student ID (optional)**. It is guessed from headings like ID, SRN or Student number.
- IDs are saved in a **Student ID** column in Students.csv. The import matches each row by Student ID first, then by name, and fills in the ID for students it matched by name.
- **Same ID, new name** (e.g. Ava Nguyen → Ava Nguyen-Smith): the import offers to rename, ticked by default. Renaming changes the student's folder, every file that starts with their name, and their name inside their readings. Like Archive, it finishes by itself if the window closes part-way.
- **Same name, different ID:** left unchanged and flagged, in case they're two different children.
- **School years & groups** has a Student ID box for each child. An ID another child already has is refused.
- The Students page shows each child's ID, with **Sort: Name · Student ID** once any IDs are in.

## Reading check 0.9.8 (2026-12-20): Archived students, and moves that finish themselves
- **Students page: three tabs.** At school · Beyond decodables · Archived.
- **Archive** replaces "Mark as left" (✕ on a student's row). The child comes off every list, summary and master spreadsheet, and their folder moves to **Archive › year**. Their readings, reading sheets and word lists are always kept. For their recordings you choose: **Keep them all** (the default), **Keep the first and last of each year**, or **Delete them, keep results**.
- **Restore** on the Archived tab moves the folder back and puts the child back on the list, in their old class and school year.
- Students marked as left in earlier versions are moved into **Archive › the year of their last reading** the first time the folder opens. All their recordings are kept, and a progress card shows while it works.
- **Moves that stop part-way finish themselves.** If the window closes while a folder is being moved, the next time that folder opens (on any computer) the app finishes the move and tells you. Each school's folder keeps its own list of unfinished work, in a folder called "In progress", so every school's folder is fixed when it's opened. A move another computer is still working on is left alone; if it has been silent for 10 minutes, it's taken over. Closing the window while files are moving asks first.
- Students.csv gets an **Archived** column (the date).

## Reading check 0.9.7 (2026-12-20): Parent view for interviews
- **Teacher view / Parent view** switch on One student. The Parent view is a calm screen to show a family:
  - one plain sentence on how their child is going (e.g. "Daniel reads most words correctly, and is building up speed. Daniel has moved up to harder books this year (difficulty 12 to 24).");
  - their book level over time, with year levels on the right. The expected line only shows if you tick **Show the expected line**;
  - every recording to play, plus **Play the first and latest, one after the other**;
  - what we're working on, and how to help at home;
  - all their words: words they can read, words to practise and challenge words.
- It never shows other children, group names or the word "below".
- **Print for home:** a one-page take-home summary.
- **Print word cards:** up to 7 words a card, 4 cards a page, as many pages as needed, plus a "How to use the cards" card.
- The Parent view stays on as you move from child to child, ready for back-to-back interviews.

## Reading check 0.9.6 (2026-12-20): a summary file for one student
- **⬇ Summary file** on One student makes **one HTML file** to email, share or put on a USB stick. It opens in any browser, offline, with nothing else needed. It holds:
  - the difficulty chart, with year levels and their groups;
  - every reading, newest first: passage, difficulty against expected, accuracy, words correct a minute, status, groups and note;
  - **a player for each recording**, stored inside the file (about 0.5 MB a recording).
- The file is downloaded, and a copy is saved in the student's folder. A line at the bottom reminds the reader that it holds recordings of a child.

## Reading check 0.9.5 (2026-12-20): a clearer difficulty chart for one student
- **Year levels on the right** of One student's *Difficulty over time*: Kinder level, Year 1 level, Year 2 level and Beyond decodables, worked out from your ⚑ markers, with a dotted line where each ends. You can see which year's level a child reads at, not just a number.
- **Their groups as coloured columns**, showing which groups they were in at each reading (for example *Yr 1 Reading group B*, then *Yr 1 Reading group C + Yr 1 Intervention*). Groups they're always in, like EAL/D, are left out of the labels. Untick **Show their groups** to hide the columns.
- **All years / This year** switch on that chart. Both settings are remembered on this computer.
- **Each reading now saves the child's groups at the time** (a new *Groups* column in their readings file). Readings saved before this have no group columns. The demo's children change groups during the year, so you can see how it looks.

## Reading check 0.9.4 (2026-12-19): Beyond decodables and Not measured
- **Two new statuses, never counted as on track or behind:**
  - **◆ Beyond decodables** (teal): a child marked as finished. It used to show as "Finished" and count as above.
  - **— Not measured for Year N**: a child who has readings, but whose school year has no ⚑ markers (for example Years 3–6), so there's nothing to compare with.
- **Percentages use only children who can be measured**: "20 of 30 measured are on track", in My class, Groups, Whole school and the term-by-term charts.
- **Whole school** has a new section, *How is each year group going?*, with one bar per year that shows every status separately.
- **One student's difficulty chart** shows the top of the ladder as a line, and a large finish marker on the day a child finished.
- Whole school's *Now* list no longer overlaps "Kindergarten" with its count.

## Reading check 0.9.3 (2026-12-19): every way to mark, in the key
- **Holding the pen in the gap before a word now marks Hesitated** on that word. It used to add an inserted word, which nothing on screen explained. Inserted is still the caret ∧ in the gap, or the word menu.
- **The stroke key shows every way to mark**, adding: hold in a gap (Hesitated), tap a word's tick (not read, tap again to count it) and, with a mouse, write their word above a word (Substituted).
- **Practise the strokes** now starts with tapping a word to open the menu of marks, and practises holding in a gap for Hesitated.
- The stroke practice window had two close buttons; it now has one.

## Reading check 0.9.2 (2026-12-15): a suggested passage for each child
- **Choosing a child on the Record screen now suggests a passage and chooses it**, with a one-line reason under the controls:
  - after a reading: from how that reading went, e.g. "Last read The Kite (difficulty 26) at 94% on 28 Oct: just right, so stay at about this difficulty" (too easy → move up; too hard → step down; one they haven't read if there is one);
  - with no readings yet: the passage nearest what's expected for their school year this term, from the ⚑ markers on the Difficulty ladder;
  - finished readers: no suggestion (Beyond decodables).
- The teacher can choose any other passage. A passage they picked themselves isn't replaced: the line offers **Use the suggestion** instead. The line goes while the child reads.
- **Summaries tabs** run from smallest to largest: **One student · My class · Groups · Whole school**.

## Reading check 0.9.1 (2026-12-15)
- **A ✕ close button at the top right of every larger pop-up window** (Students, Word lists, Passages, the result after a reading, the stroke practice, the folder and try-it windows). It stays in view however far the window scrolls. It works like Esc, so each window closes as it did before. Short yes/no questions, the saving progress and the windows that need an answer first don't have one.
- Groups: **＋ Add group** is now **＋ Add to group**, since it adds the student to a group.

## Reading check 0.9.0 (2026-12-15)
- **Version number** beside the name at the top (v0.9.0), so problems can be matched to a version. Raise it with each push to the live site.

## Reading check (2026-12-15, late afternoon): one Students window with tabs
- **"Manage students"** replaces three buttons (Import CSV, ＋ Add students, School years & groups), which all opened the same window or a second one.
- The Students window has tabs: **＋ Add students · Import a class list (CSV) · School years & groups · Students who have left** (the last only when someone has left). The window stays the same size, so the tabs don't jump.
- Importing a class list is now a tab in that window, not a separate window.
- The import help no longer names commercial school systems.

## Reading check (2026-12-15, afternoon): more realistic sample data
- **Sample errors follow word difficulty.** Mistakes now fall mostly on harder words: long words, vowel teams, -ed and -ing, split digraphs, and tricky words like "said" and "there". Little words like "the" and "a" are rarely wrong (about 1 time in 250) and are usually left out or swapped. Told is used for the hardest words, and children still building sometimes sound out a long word.
- So suggested word lists look right: "Known" holds words such as stick and with; "Very hard" holds words such as said, painted and clipping.
- **Sample groups carry their year:** "K Reading group A", "Yr 1 Reading group C", "Yr 2 Intervention". Only the sample data: teachers still name their own groups however they like. EAL/D stays one school-wide group.
- **Sample recordings make a sound.** Each one is a soft hum for every word at the child's pace (the first 25 seconds), with a pause before a mistake, short bursts when sounding out, and a lower hum when the teacher tells a word. It isn't a real voice, and the demo bar says so.

## Reading check (2026-12-15): last-read dates in the student list
- **Fixed:** in the demo, every child showed "(never)" in the Record screen's student list, though they had readings. The dates are now read again each time the master files are rebuilt, which also keeps them right after a reading is deleted.
- **Fixed:** deleting a reading made earlier the same session left the child ticked "✓ (today)" in the student list and Today's list. It's now taken off the session too.
- **Fixed:** when the last reading in a folder was deleted or redone (common on a first try), the student list kept showing "(today)", because the latest-reading file wasn't emptied.
- New test `tools/tests/stale.js` checks that the student list, Students, My class and Home all show a reading, a delete, a Redo, a removed student and a new student straight away (20 checks).

## Reading check (2026-12-11, late): Record screen gives the passage more room
- **Two rows of controls instead of five.** Row 1: student, word lists, passage, term, week, then the mic, clock and Start. Row 2: who's reading and what, then beep, text size, key, Undo, Clear all and Eraser. The passage starts about 170px higher.
- The dashed "1. Choose the student…" box and the "Term 4, Week 9…" line are gone: the line above the passage says what to do next, and the red ring still marks the control to fill in.
- **◂ Hide key** hides the stroke key and side panel so the passage takes the whole width. Remembered on this computer.
- **Stroke key:** two new cards, Tap a word (pick the mark from a menu) and Hold on a word (Sounded out), so every way of marking is shown.
- Term and week menus now read "Term 4" and "Week 9", so they need no labels above them.

## Reading check (2026-12-11, night): group ideas
- **Group ideas** keep their headings, each with a short phrase saying what it means: Decoding · Words first, Fluency · Build speed, Slow down and self-check · Check it makes sense, Understanding · Ask “why” as they read.
- **Stretch is now Move up · Ready for harder books**, with a reminder to teach any new sounds in the next passage first. A child already at the hardest passage gets a note suggesting Beyond decodables.
- **New: Beyond decodables · Reading wider texts.** Children marked as finished go here, and no longer in Stretch.
- **New: Read again first · Not enough readings yet.** Children with no readings or only one go here, and in no other group.
- **Sample data:** the three strongest readers in 2C are now marked as finished, so Beyond decodables has children in it.

## Reading check (2026-12-11, afternoon): moving a passage that has readings
- **Moving a passage that children have already read now asks what to do** (on the Difficulty ladder, with ▲▼, or by changing its difficulty in Edit):
  - **Update their readings** (recommended): their readings files and the master spreadsheets change too, so the app and Excel match. The number when they read it stays in a new "Difficulty when read" column.
  - **Keep their readings**: they stay at the old number everywhere (marked "(kept)" in the child's summary), and only new readings use the new one.
  - It asks once per passage while the Passages window is open, so moving step by step with ▲▼ doesn't keep asking.
- **Renaming a passage** renames it in every reading of it, so they stay linked.
- **A passage whose difficulty is changed outside the app** (in Notepad) updates its readings next time the passages are read, except readings you chose to keep.
- Reading a file that changed at that moment (another save, or OneDrive syncing) now tries again instead of failing.

## Reading check (2026-12-11, afternoon): editing and deleting checked everywhere
- **Every add, edit, rename and delete was checked** against the files in the folder: students, groups, readings, passages, the difficulty ladder, word lists and Redo (46 checks).
- **A passage or word list that can't be deleted** (for example, it's open in another program) now says so and keeps the file, instead of saying "Removed".
- **Renaming a passage by changing only capitals** (on Windows and OneDrive) no longer risks losing the file.
- **A student whose folder can't be deleted** still comes off the list, and the message tells you to delete their folder by hand.
- **Redo** now also removes that attempt's questions file and updates the child's word lists.
- **Deleting a reading straight after it finishes** no longer lets a late save put it back.
- **No more false "Couldn't save … word lists.csv"** when two saves to the same file overlapped.
- **Passages and word lists changed outside the app** (in File Explorer or Excel) keep showing up after the first reading of the session, not just before it.
- **Readability:** the Start button before a child is chosen, words marked not read, and the green tick in the Record help now meet contrast in light and dark.

## Reading check (2026-12-11): easier to read and act on
- **What to do next:** after Finish, and at the top of each child's summary, a line names the next passage: move up, stay at about this difficulty, or step down, picking one they haven't read.
- **Numbers with a comparison:** accuracy shows its book fit (Too easy / Just right / Too hard); words correct per minute shows what's typical for their year and term, on the result, the child's summary and the tables.
- **Same words everywhere:** "Difficulty" (the 1–100 number), "Book level" (the book's own label), book fit words instead of Easy / Instructional / Hard, and no abbreviations ("Self-corrected", "Comprehension").
- **Answer first:** "How it's worked out" notes are closed until tapped (they print open).
- **Empty charts explain themselves:** what will appear and when, plus a note when only a few children have been read.
- **Busy teachers:** A− / A+ text size on Summaries (remembered), a clear focus outline for keyboards, and bigger buttons, boxes and ticks on touchscreens.
- **Readability:** in dark mode, the purple buttons now have dark text (white on lavender was hard to read). Coloured list names and small dates are darker. Children's names in lists are bigger. Font sizes, spacing and corner rounding use fewer, consistent steps.

## Reading check (2026-12-09, evening): word lists for a whole class or group
- **My class and Groups have a new Word lists section**: every child's suggested words (Known, Trickier, Very hard) on one screen, colour-coded as on each child's own summary. Untick a list to hide it.
- **Print word cards** prints four children to an A4 page, with dashed lines to cut along, ready to hand out. On the printout the lists are called "Words I can read", "Words to practise" and "Challenge words"; children who share a first name get their surname's initial.

## Reading check (2026-12-09, afternoon): Omitted is a line through the word
- **Omitted is now a line through the word, left to right**, anywhere from the tops of the tall letters down to the baseline, and it can slope a little. A line over the top of a word no longer marks anything (back over the top, right to left, is still Repeated).
- **Substituted is a slash from top left to bottom right at about 30–60°**, drawn anywhere along the word: it doesn't need to cross the whole word. Flatter than about 25° is Omitted; steeper than about 65° is Told.

## Reading check (2026-12-09, afternoon): slanted strokes
- A stroke from top right to bottom left is never Substituted any more. Only a slash from top left to bottom right is. A slanted Told line is now read as Told, whichever way it leans; a nearly flat one is left unmarked.

## Reading check (2026-12-09, before lunch): loading card
- When reading the folder takes more than a moment, a card in the bottom right shows what's happening ("Opening “Reading checks”", "Loading your data"), with a moving progress bar and the file being read, e.g. "Reading Ava Smith - readings.csv · 12 of 36". Quick loads don't show it. It moves more gently for people who turn down motion.

## Open Reading Checks (2026-12-09, late morning): 11 half-step passages
- One new passage in each gap between the 12 end-of-term passages, so there are now 23 (difficulties 4, 6, 8 … 48). Each half-step passage brings in the first half of the next term's new sounds (what's usually taught by the middle of the term) and sits between its neighbours in length, so it's a real step between them, not the same level again. For example, Min and Tad (6) adds c, k, e, u; The Sheep Dog (22) adds a-e, i-e, o-e.
  - Kindergarten: Min and Tad (6), Nan's Hen (10), Frogs (14)
  - Year 1: Fish and Chips (18), The Sheep Dog (22), The Kite (26), The Farm Fair (30)
  - Year 2: The Lost Toy (34), The Treehouse (38), Wombats (42), The Science Fair (46)
- Each has 5 drafted questions (2 literal, 2 inferential, 1 vocabulary), checked word by word for decodability.
- The files are renumbered L01–L23. Free passages already in a folder are renamed to match if nobody has edited them, and keep whatever difficulty the teacher gave them. Readings and the ladder's reading counts follow the story, not the number.

## Reading check (2026-12-09, mid-morning): sturdier stroke marks, caret for inserted words
- **Omitted (a line over the top of a word) works much better.** The old rule only counted a line drawn above the very tops of tall letters. A line just over the lowercase letters read as "through the word", which had no mark, so nothing happened. That got worse with the bigger 48 px text and taller writing space. Now:
  - anything over the tops of the lowercase letters, or anywhere in the writing space above the word, counts as over the top;
  - a line between two lines of text goes to the line it's nearer to;
  - small pen wobble on short words no longer spoils a straight line;
  - a straight mouse line over a word is Omitted, not writing.
- **New stroke: a caret ∧ in a gap (or just under it) marks an inserted word**, as on a paper running record. Long press in a gap still works. It's in the stroke key and in Practise the strokes.
- Practise the strokes now reads strokes with exactly the same code as the real passage, so practice and marking always agree.

## Reading check (2026-12-09, morning): readings follow the ladder, colour-coded suggested lists
- **Moving a passage on the Difficulty ladder now moves every reading of it.** Levels, statuses, charts and summaries all use the passage's current difficulty. A reading of a moved passage shows "(was 12)" in the child's reading table. readings.csv still holds the difficulty at the time, which is used if the passage is no longer in the folder.
- **Suggested words save as three colour-coded lists:** Known words (teal), Trickier words (blue) and Very hard words (purple), each dated, with a line explaining what it means.
- Fixed: the automatic update of older free passages no longer undoes a teacher's own ladder change.

## Reading check (2026-12-09, later): suggested word lists, old free passages replaced
- **Suggested word list** on each child's summary, from every word they've read. It has three groups: a few **known** words (read with no marks the last two times), **trickier** words (self-corrected, hesitated, sounded out or wrong at some point) and a small set of **very hard** words (wrong more than once, or told last time). One button adds them as one of the child's own word lists.
- Unedited copies of the older free passages in a folder (before the Year 1 re-order) are replaced automatically when the folder opens. Edited copies stay, and Passages › Free passages offers Update.

## Reading check (2026-12-09): summaries for each kind of user, finished readers, fluency guide, Year 1 passage order
- **Summaries has four tabs.**
  - **My class:** a teacher's own class, remembered on that computer. It shows the class in reading order (with weeks since last read, how well they read their last book, and where they are for their age), what the class gets wrong, reading group ideas (ideas only, nothing is saved), and how the class has moved. That chart shows the middle half of the class and the expected line; tap names to add children's own lines. Today's sections follow.
  - **Groups:** pick one year, then only that year's classes and groups. You get a prioritised list (never read, then most behind), ticked groups against "the rest of the year", then today's group summary.
  - **Whole school:** whether readings are happening in each class (read this term; children behind read in the last 4 weeks), exact numbers on track or above per year, and each year against the school target. Tap a class to open it.
  - **One student:** as before.
- **On track now counts only books read at 90% accuracy or better.** A hard book read badly no longer makes a child look ahead. This applies everywhere: Home, Students, every summary and the PDFs.
- **Finished readers:** "Mark as finished" on a child's summary (saved as a Finished date in Students.csv; undo any time). They count as on track or above as of that date, and drop out of lists, flags and "read this term" counts. Their readings stay.
- **Fluency guide:** dashed "typical for their year" lines on the words-per-minute charts, from Hasbrouck & Tindal (2017), middle reader. When a group is all one year, the accuracy × fluency chart uses it as its fluency line. There is no guide for Kindergarten.
- Charts and lists have a short "How it's worked out" note.
- **Free passages:** split digraphs (Make a Mud Cake, rewritten) now come in Year 1 Term 2, before r-controlled vowels (Nests, Term 3) and oo/ou/oi (Min's Coin, Term 4). Vowel and split digraphs are now both taught before the Year 1 Phonics Screening Check. A folder with the older copies shows "older version · Update" in Passages › Free passages.

## Reading check (2026-12-08): easier marking, recordings you can see and trim
- Tap a word: its marks float around it as buttons with their full names. Tap one; tap anywhere else to close. Sounded out is in the menu too (long press still works).
- With a mouse, anything written above a word marks it Substituted and keeps the writing.
- Hesitated (read right, but slowly or unsure) is now a standard mark.
- Recordings show a waveform with a playhead; click or drag to move through them. After a reading, drag the handles and press Trim to cut the ends; the saved MP3 is replaced, and the reading time (and so WCPM) shrinks by what was cut.
- The tall "stopped here" bar asks whether to finish the reading, and finishes the recording if you say yes.
- The passage list shows the difficulty first, easiest to hardest.
- Scrolling: a finger scrolls the passage once a pen has been used; checked with mouse, finger, stylus and keys. The Record panel no longer runs off the right edge while recording.
- Students: an "All groups" list above the table to add, rename and delete groups.
- Summaries: a group's average is a line across each term (not a dot); a day's readings show times on the axis.

## Reading check (2026-12-08): passage files get a Text: heading
- Passage files now have a `Text:` heading: everything above it (Difficulty, Label, Edition, Graphemes) is details, never part of the text to mark. Line breaks in the text are kept when the app saves a passage (moving it on the ladder used to join it into one line).
- Older files still read, including ones with a blank line before Edition/Graphemes, and ones where an older save joined `Edition: … Graphemes: …` onto the story. The 12 free passages use the new layout.

## Reading check (2026-12-05): free passages, Edition and Graphemes
- **Open Reading Checks** in `library/open-reading-checks/`: 12 original decodable passages (Kindergarten Term 1 to Year 2 Term 4, about a minute each, difficulty 4–48), with `Expectations.csv`, `Sequence.csv` and a README. They are now the app's sample passages: **Passages › Add the 12 free passages** writes them to the folder with their difficulties.
- Passage files can have `Edition:` and `Graphemes:` header lines. They used to be read as part of the passage text; now they're read, kept when a passage is edited or moved on the ladder, editable in the Passages dialog, and the sounds show in the passage list and next to the passage on Record.

## 0.4.0 (2026-11-13): full-width layout, waveform player, recordings per term
- **New full-width layout** with a sidebar: Record, Recording history, Term overview, Setup, and Folder & privacy. Each part has its own colour (red for recording, indigo for listening, teal for the term overview, amber for setup, green for privacy), used in its heading, its sidebar item and its accents. The current folder is shown at the bottom of the sidebar with a green dot when connected.
- Opens on **Folder & privacy** until a folder is connected, then on **Record**. After first choosing a folder, it goes to Setup if there's no class list yet.
- **Waveform player.** Playing a recording opens a waveform under it with a playhead. Click or drag anywhere on the waveform to jump there; with the waveform selected, ← and → skip 2 s (Shift for 10 s), and Home/End jump to the start or end.
- **Play/pause and stop on every recording.** The ▶ on the playing recording becomes ❚❚ (pause). There's also a Stop button (back to the start) on the recording and in the player bar at the top, which shows the time and what's playing.
- **Recordings per term** in Term overview (− / + or type 1–8). Each term gets that many columns; extra recordings show as +N. "Still to record" now counts, e.g. "Noah Tran (1/2)". The setting is saved in `config.json`.
- Term overview cells show the date and passage in the passage's colour.
- Keyboard shortcuts now depend on the page: Space records only on the Record page, and plays/pauses on Recording history. Other pages ignore it.

## 0.3.0 (2026-11-12): MP3 and full recording history
- **MP3 by default.** Recordings are converted to MP3 (mono, 64 kbps, about 0.5 MB a minute) in the browser by the built-in LAME encoder, so nothing is uploaded. WebM is still available in Setup → Audio format.
- **Details inside the MP3.** Each MP3 carries the student, title, date, term/week and passage ID, and the passage text is stored as the file's "lyrics". If the conversion ever fails, the recording is saved as WebM instead and the teacher is told.
- **Convert WebM to MP3.** A one-click button in the Library converts older WebM recordings. Each MP3 is saved and checked before the WebM is removed, and the details file is updated.
- **New Library layout ("Recording history").** Pick a student on the left to see every recording they've ever had as a timeline grouped by year. Press ▶ to play any one, or tick several and press **Play selected** to hear them back to back, oldest first. A note says whether the ticked recordings use the same passage. Passages are colour-coded.
- Previous/next student buttons, search, and "This class only".
- Delete any recording from its history (it goes to the OneDrive recycle bin).
- **Term overview** (formerly Term grid): click a name to open that student's history, or ▶ to jump there and play.
- Space plays/pauses in the Library, and starts/stops recording elsewhere, so a stray Space press while listening doesn't start a recording.
- The README written into the folder now describes MP3s.

## 0.2.0 (2026-11-12): library
- New **Library** section that reads every recording in the folder.
- **By student:** each child's recordings in date order, with date, term/week, passage, length and file name, and a ▶ button for each.
- **Then vs now:** pick any two of a child's recordings (first and latest by default) and play them back to back. Shows how far apart they are, and warns when the passages differ.
- **Term grid:** students down the side, Terms 1–4 across, for any year. Click a cell to hear that term's latest recording. Shows how many are recorded per term and who is still to record this term.
- A player that stays visible while scrolling; search; "This class only" toggle (untick to see every student folder, including past students).
- Audio files without a details file (e.g. copied in from elsewhere) still appear, flagged.
- "✓ this term" badges on the Record screen now come from the same scan.

## 0.1.1 (2026-11-11): simpler names and tidier folders
- New default naming: `Students/Billy Bob/Billy Bob - 2026 Term4 Week02 P1.webm`. Week numbers are padded so they sort correctly everywhere.
- A second recording in the same week gets ` (2)`, ` (3)`.
- Folders are named first name first, and real names are kept (apostrophes, accents). Only characters Windows/OneDrive forbid are removed.
- Details files now go in a `Recording details` folder inside each child's folder, so the child's folder shows just the audio.
- Each student gets a hidden ID, saved in `config.json` and each details file, to help with name changes later.
- Warns about two students with the same name, and won't record until one has an initial added.
- README.txt in the folder is updated with the new layout and advice on shared or personal storage. Older app-written READMEs are replaced automatically.
- Settings from 0.1.0 are upgraded automatically (Date-first naming switches to the new default, and per-student passages carry over).

## 0.1.0 (2026-11-11): batch recorder
- Class list (one per line, "First Surname" or "Surname, First"), class name, term and term start date (week numbers worked out automatically).
- Batch recording queue: one big Record/Stop button, auto-advance to the next student, Back / Skip / Absent, and keyboard shortcuts (Space, ←, →, A).
- Passage library (ID, level, text, word count). Choose "everyone reads the same passage" or "each student can have their own"; each student's passage is remembered.
- Five file-naming styles plus a custom pattern, with a live example.
- Saves WebM audio plus a details file (.json) to `Students/<Surname First>/`. Repeats get `_2`, `_3`.
- "✓ this term" badges built from the files already in the folder.
- Play back or delete the last recording straight away.
- Microphone choice (remembered on this computer) and a live level meter.
- Setup saved to `config.json` in the folder, so other computers share it. A `README.txt` organisation guide is written to the folder.
- Safety panel folds away once connected; the folder name is shown in the header.

## 0.0.2 (2026-11-11): safety foundation
- "What this tool does and doesn't do" panel, with a how-to-verify guide.
- Content Security Policy blocking all network requests, plus a "Test it" button that demonstrates the block.
- A warning when the chosen folder looks like a whole OneDrive.
- Folder remembered between visits, with a Disconnect option.
- Diagnostics: browser checks, write/read tests, folder watcher, log.
- Version number shown in the app.

## 0.0.1 (2026-11-11): OneDrive folder sync test
- A standalone test page confirming a browser can save straight into a OneDrive-synced folder.
