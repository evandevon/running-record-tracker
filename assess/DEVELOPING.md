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
| `js/recording.js` | Mic (one stream, small meter), Start → Pause/Resume, Finish, student/passage pickers (`roster`, `renderStudents`), `resetReading` | Recording flow |
| `js/results.js` | Result popup after Finish (`openResult`: saved status, tiles, rating, note, Copy summary/row, downloads tucked away), next-student dropdown (`goNext`, `leaveResult` saves first), Start label, marked sheet HTML (`sheetHtml`, print), session list, Redo | After-Finish experience |
| `js/folder.js` | Term/week, connected folder (File System Access API: connect, set up, reconnect), saving each reading (`saveReading`), masters (`rebuildMasters`), CSV helpers, `Students.csv` (+ Students dialog), Open folder dialog | Anything about files on disk |
| `js/mp3.js` | Decode → mono → LAME MP3 + ID3 tags (`../vendor/lame.min.js`) | Audio format |
| `js/keys.js` | Stroke key cards, colour key, Extra marks switch, scrolling (thumb strip, pen-scroll margin), final `render()` | Key/legend, scrolling |
| `js/pdf.js` | Marked sheet as an A4 PDF (`sheetPdf`: html2canvas at 2× then jsPDF, page breaks on blank rows; libraries in `../vendor`, loaded on first use), `downloadSheet` | Sheet PDF |
| `js/session.js` | Term/week check dialog (once per session or new day; `termConfirmed`, `openTermCheck`), no marking before Start (`needStart`), stopping point required after Finish (`awaitEnd`, `needEnd`, `endResolved`), one-minute beep (`oneMinute`, tickbox remembered), status pill (`updateStatus`: Ready / Recording / Paused / show where they stopped / Saving… / ✓ All saved / ⚠ Not saved) | Session guard rails, status |
| `js/summary.js` | **Summaries** view (Record / Summaries switch at the top; `showView`): one student's summary built from their folder — tiles, Difficulty / Accuracy / WCPM line charts (hand SVG, hover + focus tooltips, band-coloured points with icon + label), readings table (play one, open sheet), Play all (date order, highlights the row), marks from every `- words.csv`, word lists known/learning; print via `body.printSum` | Summaries |
| `js/levels.js` | Passages window tabs **Schemes** (`Schemes/<Name>.csv`: Difficulty, Label; paste labels in order, `spread` over a range, drag/▲▼ rows, equal numbers allowed; saving updates matching passages; passage form label → difficulty) and **Difficulty ladder** (rungs 1–100; tap a card then tap a rung, or drag once the pen moves 8px with edge auto-scroll; ▲▼ and arrow keys; after a move the ladder centres on that rung; not-placed tray; `setDifficulty` rewrites the passage file) + compare table from `Master - all readings.csv` with Seems easier/harder flags | Levelling |
| `js/stulists.js` | Each student's own word lists (`Students/<Name>/<Name> - word lists.csv`: List, Colour, Word, Status Learning/Known, Date changed): `loadStuLists`, `saveStuLists`, `applyLists` (the student's own lists, or none; never linked to the library `libLists` or other students), dialog: add from library, tap word = known, edit words, remove, copy to students | Per-student lists |
| `js/library.js` | Passages and word lists as `.txt` files in the folder (`loadLibrary`, `setPassages`, `setLists`), the ＋ Passages dialog (add, edit, rename, remove, add samples); samples show until the folder has its own | Passages, word lists |

Older, separate pieces (leave alone unless asked): `../index.html` (v0.4 recorder app), `../demos/` (stylus and handwriting demos).

## Folder the app writes (connected folder)
```
<chosen folder>/
  READ ME.txt, reading-checks.json (marker), Students.csv (First name, Surname, Class, Groups `;`-separated e.g. `Year 2; Reading group A`, Active Y/N; older files get a Groups column; a `Year group` column from the 3 Dec trial is removed)
  Passages/<Title>.txt        optional `Difficulty: 32` (shared 1–100 scale; passages may share a number), `Scheme: a book series`, `Label: Stage 4-2-3`, blank line, then the text; older `Level: 32` reads as difficulty, a text `Level:` becomes the label. Readings save Level (label), Difficulty (1-100), Scheme
  Schemes/<Name>.csv          a levelling scheme: Difficulty, Label (easiest first)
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
- Term and Week are confirmed in a large dialog at the start of each session (and on a new day); still no term calendar.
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
Staged plan (per-student lists, levelling, summaries) is in the project doc `claude/reading-recorder-roadmap.md`. Stages 1 (data structure), 2 (levelling) and 3 (individual summary) done 3 Dec 2026. Next: stage 4, group summaries.
