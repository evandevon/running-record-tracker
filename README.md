# Running Record Tracker

A browser tool for teachers to record students reading aloud several times a year and keep the recordings organised, so you can hear whether their reading has improved.

**Status:** v0.4.0. Record students one after another, saved as MP3s that carry the student, date and passage text inside the file. **Recording history** shows every recording a child has had, with a waveform you can scrub through and play/pause/stop on each one. **Term overview** shows who has been recorded each term, with as many recordings per term as you choose. Trimming and marking errors come next.

## Quick start
1. Open the page in **Chrome or Edge** on a laptop. It opens on **Folder & privacy**.
2. Click **Choose folder…** and pick (or make) a dedicated folder inside your OneDrive, e.g. `Reading Samples`.
3. In **Setup**, paste your class list and add a passage (optional).
4. Press **Record** (or the Space bar) for the first student, then press it again to stop. The recording is saved and the next student comes up.
5. In **Recording history**, pick a student to see every recording they've had. Press ▶ on any (it becomes ❚❚ to pause), drag along the waveform to scrub, or tick several and press **Play selected**.
6. **Term overview** shows who still needs recording this term. Use **Recordings per term** to show more than one space per term.

Recordings are saved as `Students/Billy Bob/Billy Bob - 2026 Term4 Week02 P1.mp3`, with a details file for each in `Students/Billy Bob/Recording details/`. MP3s play anywhere; the passage text is stored in the file's lyrics tag. (WebM can be chosen instead in Setup.)

## Credits
MP3 encoding uses [LAME](https://lame.sourceforge.io) via [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0). An unmodified copy is in `vendor/lame.min.js` (licence: `vendor/LAME-LICENSE.txt`) and is embedded in `index.html` as its own clearly marked block. It runs only in the browser.

## How it works
- It runs entirely in your browser (Chrome or Edge on a laptop or desktop).
- You choose **one dedicated folder**, ideally inside your OneDrive, for example `Reading Samples`. The tool can only read and write inside that folder.
- Files are saved straight into that folder, and your OneDrive app backs them up as usual.
- There's no server, no account and no sign-in.

## Privacy and safety
See [PRIVACY.md](PRIVACY.md) for the one-page summary for principals and IT, including how to check every claim yourself.

In short:
- The page has a Content Security Policy that **blocks all network requests**, so it can't upload recordings or student details anywhere. A "Test it" button on the page shows this.
- It uses no third-party code, analytics or tracking. It's a single, readable `index.html`.
- Access is limited to the chosen folder, and you can revoke it from the browser's address bar or site settings.

## Using it
- **Online:** open the GitHub Pages link (once enabled).
- **Offline or locally:** download `index.html` and double-click it. It works the same way.

## Reading check (trial)
[Reading check](https://evandevon.github.io/running-record-tracker/assess/) is a stripped-back page for trying the actual assessment: pick a sample student and passage, press Start, and mark with a pen while the child reads from a printout. Finish gives you the recording (MP3), a marked sheet (save as PDF from the print window) and the data (CSV). Students, passages and word lists are made-up samples for now; nothing is saved unless you download it.

## Free reading passages
[library/open-reading-checks](library/open-reading-checks) has 23 short, original decodable passages from Kindergarten to Year 2: one for the end of each term and a half-step passage halfway between. Each one is about a minute's reading and only uses the letters and sounds taught by then. In the Reading check, open **Passages** and choose **Add the 12 free passages**, or copy the files into your own Passages folder. The folder also has the expected-progress markers (`Expectations.csv`) and the phonics sequence (`Sequence.csv`).

## Demos (not part of the app yet)
Try-outs for marking a reading with a stylus. They run on their own, save nothing, and don't use the recordings folder.
- [Stylus marking demo](https://evandevon.github.io/running-record-tracker/demos/stylus-marking.html): mark a passage live with strokes, taps and long-presses; ticks, word lists, and spreadsheet copy.
- [Handwriting demos](https://evandevon.github.io/running-record-tracker/demos/handwriting.html): three ways of turning pen writing into text.

## Versions
See [CHANGELOG.md](CHANGELOG.md). The version shown in the app matches the GitHub release tag.

_Not an official NSW Department of Education product._
