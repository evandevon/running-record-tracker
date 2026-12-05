# Reading check: developer map

Live: https://evandevon.github.io/running-record-tracker/assess/  ·  Repo: evandevon/running-record-tracker (branch `main`)

The Reading check is the current focus: a teacher marks a child's reading live with a pen while it records, then
everything saves into a connected folder. **Read this file first, then open only the files you need.**

## Files (loaded in this order; plain scripts sharing one global scope, no build step)
| File | What's in it | Typical reasons to open it |
|---|---|---|
| `index.html` | Markup only: controls, passage area, side panel, dialogs (Students, Folder), CSP | Adding a button, panel or dialog |
| `css/app.css` | All styles, incl. print/sheet styles and `@media print` | Look and layout |
| `js/content.js` | Sample passages, sample classes, word lists, mark TYPES/ERRORS/colours, gesture map (DEFAULT_MAP, HINT), CORE vs extra marks, shared state (`anns`, `ins`, `inks`, `over`, `endIdx`, timing) | Changing marks, defaults, sample content |
| `js/pen.js` | Handwriting recogniser, layout helpers (`tokens`, `words`, `gapAt`), pointer events, stroke classification (`handleStroke`: tap, scribble, gap bars, straight marks by place+direction, handwriting), insertions, tap row (`openRing`) | How strokes are recognised |
| `js/render.js` | Ticks (`frontier`, `wordState`), `render()` and `draw()` (mark lines + arrowheads, ink, stopped bar), eraser and scribble (`eraseAt`, `isScribble`, `scribbleErase`) | What the marked passage looks like; erasing |
| `js/data.js` | `summary()` (scores), `wordTable()`, `sheetColumns()` (the 19-column row), data panel table, Undo/Clear | What data is collected and exported |
| `js/status.js` | **The one status language**: `statusOf(diff, expected)` → `wb` ▼▼ Well below (≤ −8) · `b` ▼ Below (−3 to −7) · `ok` ● On track (within 2) · `a` ▲ Above (≥ +3) · `n` ? Not read; `stChip`, `stLegend`, `stColour` (css `--st-*`), `vsTag`. Used by Home (Needs attention), Students (row stripe, chip, filters), Summaries (bars, snapshot, dots, tables) and PDFs. Never a status hue for a series: `SERIES` avoids red, amber and green | Status colours |
| `js/recording.js` | Mic (one stream, small meter), Start → Pause/Resume, Finish, student/passage pickers (`roster`, `renderStudents`), `resetReading` | Recording flow |
| `js/results.js` | Result popup after Finish (`openResult`: saved status, tiles, rating, note, Copy summary/row, downloads tucked away), next-student dropdown (`goNext`, `leaveResult` saves first), Start label, marked sheet HTML (`sheetHtml`, print), session list, Redo | After-Finish experience |
| `js/folder.js` | Term/week, connected folder (File System Access API: connect, set up, reconnect), saving each reading (`saveReading`), masters (`rebuildMasters`), CSV helpers, `Students.csv` (+ Students dialog), Open folder dialog | Anything about files on disk |
| `js/mp3.js` | Decode → mono → LAME MP3 + ID3 tags (`../vendor/lame.min.js`) | Audio format |
| `js/keys.js` | Stroke key cards, colour key, Extra marks switch, scrolling (thumb strip, pen-scroll margin), final `render()` | Key/legend, scrolling |
| `js/tutorial.js` | **Practise the strokes** (button under the Stroke key, `#dlgTut`; Substituted also asks for their word written in the space above; Sounded out shows d-o-g): one step per active stroke in the key, plus Sounded out (long-press), Stopped here and Rub out; the teacher draws each 3 times on a sample sentence. Reuses pen.js recognisers (`struckWords`, `throughKey`, `isScribble`, `trimEnds`) on its own canvas (`tutRead`, `tutJudge` gives a hint when it's wrong); never touches the reading | Stroke tutorial |
| `js/pdf.js` | Marked sheet as an A4 PDF (`sheetPdf`: html2canvas at 2× then jsPDF, page breaks on blank rows; libraries in `../vendor`, loaded on first use), `downloadSheet` | Sheet PDF |
| `js/session.js` | Term/week check dialog (once per session or new day; `termConfirmed`, `openTermCheck`), no marking before Start (`needStart`), stopping point required after Finish (`awaitEnd`, `needEnd`, `endResolved`), one-minute beep (`oneMinute`, tickbox remembered), status pill (`updateStatus`: Ready / Recording / Paused / show where they stopped / Saving… / ✓ All saved / ⚠ Not saved) | Session guard rails, status |
| `js/home.js` | **App structure** (5 Dec 2026): header nav Home / Record / Students / Summaries / Passages (`showView`); **Home** (big Record button, tiles, setup checklist `setupSteps` that hides when done, Needs attention, recent readings); **Students** class list (grouping chips, filters due / below / never, last read, difficulty, sparkline, vs expected; Record / Summary / Word lists per row; Record this list); **Today's list** in the record view (`queue`, `pickFromQueue`, `renderQueue`) and up-next names in the result window (`upNextHtml`); `refreshPages` after windows close | Navigation, pages, session list |
| `js/import.js` | Import a class list from any CSV (comma, semicolon or tab): guesses then lets the teacher choose which column is First name / Surname / Full name / Class / School year / Groups; preview of new / updated / unchanged; merges into Students.csv by name, never deletes, groups are added | CSV import (3 steps: `#diPick` opens the file picker, check columns, `#diGo` appears once the name columns are set) |
| `js/demo.js` | **Try it first** (Home): a choice of *Explore with sample data* (builds `Reading check demo` in the browser's private storage, `navigator.storage.getDirectory()`, with 36 made-up students in KM/1R/2C (K, Year 1, Year 2) whose abilities follow a seeded bell curve (`z` = terms ahead/behind; reading groups by ability, EAL/D, Intervention, one never-read per class), the Open Reading Checks passages and ⚑ markers, a year of readings, word lists, silent WAV recordings; never remembered; a banner shows) or *Preview with no data* (Record with the in-page samples). Leaving the demo deletes it | Demo |
| `js/summary.js` | **Summaries** view (Record / Summaries switch; `showView`). *One student*: tiles, difficulty / accuracy / WCPM charts with the student, a compare grouping's term average, and the Expected line (from the reading's School year + Term); readings table, Play all, marks, word lists. *Groups*: `classSnapshot` (a status strip per grouping, then every student as a dot on one behind ↔ ahead line in terms, `termStep()` from the ⚑ markers, dotted green line = expected), `barChart` (bars coloured by status vs the current term's expectation, with the status icon), (a bar per student: highest difficulty read at 90%+ accuracy, striped if not at 90% yet, dashed ? box if never read; dotted expected line for the current term `curTerm()`, per-bar ticks when years differ; solid group-average line), then tick up to 6 classes / school years / groups to compare; term averages + dashed expected lines per grouping; sortable student table with vs expected (±2 = on track). Reads every student's readings.csv (`loadEveryone`). **Export PDF** (`exportSummaryPdf` via `boxToPdf` in pdf.js): downloads and saves a copy (student → their folder; groups → `Summaries/`) | Summaries |
| `js/levels.js` | **Difficulty ladder**: rungs 1–100 with passage cards and ⚑ expectation markers (`Expectations.csv`: School year, Term, Difficulty; `expected(year, term)` interpolates between markers). New ⚑ progress markers: choose year and term, then drag the dashed ⚑ card (`data-k="new"`, `expSel`) onto a rung (or tap it, then a rung); the same year+term is moved, never duplicated. Markers sit on numbers, not passages, so removing a passage moves nothing. Tap an item then tap a rung, or drag (starts after 8px; edge auto-scroll), ▲▼, arrow keys; `setDifficulty` rewrites the passage file. Compare table from `Master - all readings.csv` | Ladder, expectations |
| `js/stulists.js` | Each student's own word lists (`Students/<Name>/<Name> - word lists.csv`: List, Colour, Word, Status Learning/Known, Date changed): `loadStuLists`, `saveStuLists`, `applyLists` (the student's own lists, or none; never linked to the library `libLists` or other students), dialog: add from library, edit words, remove, copy to students. **Known is never ticked**: `wordEvidence` reads every `- words.csv`, `applyStatus` marks a word Known if read correctly the last time it came up (self-corrections count), Not known if wrong last time, else Not seen yet; `listPct` = % of a list known (`LIST_GOAL` 80% guide line); `refreshWordFile` rewrites Status / Known since after each saved reading | Per-student lists |
| `js/library.js` | Passages and word lists as `.txt` files in the folder (`loadLibrary`, `setPassages`, `setLists`), the ＋ Passages dialog (add, edit incl. Edition and Graphemes, rename, remove, **Free passages panel** (`orcHtml`/`orcApply`: tick to add, untick to remove each Open Reading Checks passage, matched by file name or title; optional ⚑ markers `ORC_EXPECT`, only missing year/terms added)); samples show until the folder has its own. Header lines read by `parseTxt` (stops at the first line it doesn't know); `passTxt` writes Difficulty, Label, Edition, Graphemes back | Passages, word lists. **Live**: `checkLibrary` compares a signature of both folders (names, sizes, dates) every 10 s and on focus/visibility, and reloads only when it changed (never during a reading, an edit or a ladder drag) |

Sample passages: `PASSAGES` in `js/content.js` are the 12 **Open Reading Checks** (K–Year 2), copied from `../library/open-reading-checks/Passages/` (the source of truth; if a passage changes there, regenerate the array). `js/demo.js` keeps its own `DEMO_PASSAGES`.

Older, separate pieces (leave alone unless asked): `../index.html` (v0.4 recorder app), `../demos/` (stylus and handwriting demos).

## Folder the app writes (connected folder)
```
<chosen folder>/
  READ ME.txt, reading-checks.json (marker), Students.csv (First name, Surname, Class, School year K–6, Groups `;`-separated, Active Y/N; older files get School year and Groups columns; a `Year group` column from the 3 Dec trial is removed). Each reading saves the School year at the time
  Expectations.csv            ⚑ markers from the ladder: School year, Term, Difficulty
  Passages/<Title>.txt        optional `Difficulty: 32` (shared 1–100 scale; passages may share a number), `Label: Stage 4 Book 3`, optional `Edition: 2021` and `Graphemes: oo, le, ow` (shown with the passage), blank line, then the text; older `Level: 32` reads as difficulty, a text `Level:` becomes the label, a `Scheme:` line joins the front of the label. Readings save School year, Level (label), Difficulty (1-100)
  Word lists/<Name>.txt       the shared library; optional `Colour: #1d4ed8` line, blank line, then words (one per line, or spaces/commas); A–Z order sets priority
  Master - all readings.csv, Master - latest per student.csv   (rebuilt from student files; never edited by hand)
  Students/<Name>/<Name> - readings.csv                          (one row per reading; teacher-editable; row matched by Reading ID)
  Students/<Name>/<Name> - word lists.csv   this student's own lists (see stulists.js)
  Students/<Name>/YYYY-MM-DD (T4 W08) - <Passage>/   one folder per reading, holding
      <Name> - YYYY-MM-DD (T4 W08) - <Passage>.mp3 / - sheet.pdf / - words.csv
  (older readings sit loose in the student folder with a sheet.html; both still open in the Folder view)
```
CSVs are written with a UTF-8 BOM. Hand edits and extra columns in a student's readings file are kept.

## Rules to keep
- Privacy: CSP blocks all network requests (`connect-src 'none'`); nothing is uploaded. Student data stays in the chosen folder.
- One file per student; masters are derived, so several devices sharing a OneDrive folder don't conflict.
- Australian dates on screen and in data (`02/12/2026`); year-first only in file names, so files sort.
- Data minimalism: core marks only by default (Substituted, Omitted, Inserted, Told, Self-corrected, Sounded out by long-press); extras are switchable.
- Term and Week are confirmed in a large dialog when the teacher first opens Record each session (and on a new day); still no term calendar.
- **Disconnect** (folder box) forgets the folder (`idbDel('root')`; files stay) and reloads to the first-run state; in the demo it is *Leave demo*.
- Student and Passage pickers start on "Choose…" every session; Start (and marking) only works once both are chosen, in that order (`setStartLabel` shows the step prompt and greys the passage).
- Marking only works after Start (it starts the recording and timer). After Finish the teacher must draw the stop line or press They read it all before the result shows or they can move on; saved as `Stopping point`. Revisit: pen-only stop line vs tapping a word (Ev may drop the pen-only target).
- Fast loop for a class: Finish → popup → choose the next student (popup or top picker); that saves and moves on. Changing passage after Finish does too. The app never picks the student for the teacher. Students done this session show ✓; each name also shows when they last read, in grey italics: (never), (today), (25 Nov) — from `Master - latest per student.csv`. The student pickers use Chrome/Edge customisable select (`appearance: base-select`, `RICH_SELECT`) so that part can be styled. A red box (`.need`) marks the control the teacher must use next.
- Commit messages end with the attribution lines from the session; push only when Ev asks.

## Testing (headless Chrome via Playwright)
- Serve the repo: `python3 -m http.server 8800 -d <repo>` → `http://localhost:8800/assess/`
- Chrome: `/usr/bin/google-chrome`, args `--no-sandbox --use-fake-ui-for-media-stream --use-fake-device-for-media-stream`
- Fake folder: `(await navigator.storage.getDirectory()).getDirectoryHandle('Reading checks',{create:true})` then `window.__useFolder(handle)`
- Test hooks: `window.__demo` (`anns`, `inks`, `ins`, `session`, `summary()`, `tokens()`, `gapAt()`)
- Before Start: choose `#termSel`/`#weekSel`; with a folder connected, add students first (`#btnStudents` → `#btnSampleStudents`).
- Draw with `page.mouse` on the stage; word boxes from `__demo.tokens()` (relative to `#stage`).
- Mouse only: real pen behaviour (pressure, eraser end, palm) still needs testing by Ev.

## Roadmap
Staged plan (per-student lists, levelling, summaries) is in the project doc `claude/reading-recorder-roadmap.md`. Stages 1–4 done (4 Dec 2026): data structure, difficulty ladder with expectation markers, individual and group summaries. Schemes were removed at Ev's request. 5 Dec: app restructured (Home / Students / Record with Today's list / Summaries), CSV import, summary PDF export. 5 Dec (later): Remove a student (Students page › Remove → `openRemove`: *Mark as left* = `setActive(name,false)` keeps files, bring back from Add students › Students who have left (`renderLeft`); *Delete permanently* = `deleteStudent`, asks twice). Expected-progress how-to on the ladder. Next ideas: rollover to a new school year; leaders (for now: export a group summary PDF; later maybe their own view of a shared folder).

## Checking the structure
`node assess/tools/check.js` lists any top-level name declared in two js files (they all share one global scope: a clash stops a script loading or silently replaces a function), any `$('#id')` with no element, and ids used twice. Run it before committing. CSS: each selector is defined once at the top level (duplicates were merged 6 Dec 2026); add to the existing rule rather than appending a second one.
