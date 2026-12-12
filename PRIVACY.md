# Reading check: privacy and data note for schools

_For principals, IT staff and anyone approving the tool. Updated 12 December 2026. Covers the Reading check tool at `/assess/` on the live site._

**In one line:** Reading check runs in the teacher's browser and saves everything into one folder the teacher chooses, ideally in the school's OneDrive. It has no server, no accounts and no sign-in, and the page is set up so it can't send data over the internet.

This tool is not made, endorsed or assessed by the NSW Department of Education. It is not in the Department's software marketplaces.

---

## 1. What information it handles

| Information | Example | Where it's kept |
|---|---|---|
| Student names, class, school year | Amelia Chen, 1R, Year 1 | `Students.csv` in the chosen folder |
| Groups the teacher adds | "1 Intervention", "EAL/D" | `Students.csv` |
| Audio recordings of students reading aloud | about 1 minute each | MP3 files in each student's folder. The student's name, the date and the passage are stored inside the file's details (tags). |
| Reading results | accuracy, words correct per minute, the marks on each word, comprehension answers | CSV files (spreadsheets) and PDF reading sheets in each student's folder |
| Word lists and passages | "Sight words", "The Kite" | text and CSV files in the chosen folder |

**Sensitive information to be aware of:** voice recordings of children, and group names that may show support needs (for example "Intervention" or "EAL/D"). Treat the folder like any other folder of student assessment records.

It does **not** collect teacher details, student dates of birth, addresses, photos, or any information from other school systems.

## 2. Where it's stored

- **In one folder the teacher chooses**, for example `Reading checks` inside the school OneDrive. Every file is plain and readable: CSV (opens in Excel), MP3, PDF and TXT.
- **Nothing is stored by the tool's makers or website.** There is no copy anywhere else.
- **In the browser, only settings are kept:**
  - which folder was chosen (the browser remembers the permission, not the folder's contents);
  - preferences such as text size, the beep at one minute, the term and week, the "my class" choice (a class name such as "1R") and the school target percentage.
- **The sample data ("Try the demo")** uses made-up students and is kept in the browser's own private storage, never in a school folder. Leaving the demo deletes it.

**Who can see the data:** anyone who can open the chosen folder. If the folder is shared in OneDrive or SharePoint, everyone it's shared with can open the recordings and results. Share it only with staff who need it.

## 3. What it can and can't access

| It can | It can't |
|---|---|
| Read and write inside the one folder the teacher picks, and its subfolders | See any other folder or file on the computer or in OneDrive |
| Use the microphone, after the teacher allows it in the browser, and only while recording | Record when the teacher hasn't started a reading |
| Remember the chosen folder, in that browser only | Access the teacher's Microsoft account, email or sign-in |
| | Send data over the internet |

The browser enforces these limits, not just the tool:
- The teacher has to approve access to the folder and to the microphone.
- The browser shows an icon in the address bar while either is in use.
- Either permission can be removed at any time in the browser's site settings.

## 4. No uploads: how this is enforced

The page carries a **Content Security Policy**, a standard browser security rule that the browser itself enforces:

```
default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src data: blob:; media-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'
```

- `connect-src 'none'` blocks every network request the page might try to make, including uploads, tracking and analytics.
- `script-src 'self'` means the page can only run code from its own website: no outside code, fonts or trackers.
- All libraries are copies kept with the tool:
  - LAME, which makes the MP3s;
  - jsPDF and html2canvas, which make the PDF reading sheets.

  None of them make network requests.
- There is **no AI** in the tool, and no data is used to train anything.

## 5. How IT can check this

1. **Network check:** open the tool, press F12, choose the Network tab, then record and save a reading. You won't see any requests carrying student information. The only requests are the page loading its own files from its own address.
2. **Offline check:** load the page, then turn off Wi-Fi. Recording, marking and saving still work. (Making the first PDF reading sheet loads two libraries from the tool's own address, so do that once while online.)
3. **Source check:** the full source is public at https://github.com/evandevon/running-record-tracker. It's plain, readable files with no build step. Every change is listed in the history and in `CHANGELOG.md`.

## 6. Keeping and deleting information

- **Delete one reading:** the bin button on that reading in the student's summary removes its row, recording and files.
- **Delete a student:** "Delete permanently" on the Students screen removes them from the list and deletes their folder. It asks twice first.
- **Mark as left:** hides a student but keeps their files, for example when they've moved schools.
- **Delete everything:** delete the folder.
- The school's own records retention rules apply to the folder, as they do to any other student assessment records. The tool doesn't delete anything on its own.

## 7. Honest limits

- **The website could change.** When the tool is used from its web address (GitHub Pages), what runs is whatever is published there. Every change is public, but a school that wants a fixed, reviewed version can keep its own copy of the files and open that instead.
- **The website host sees visits.** GitHub, which hosts the page, can see that a device loaded it, as any website host can. It never receives recordings, names or any folder contents.
- **The security rule stops requests, not links.** The browser rule blocks the page from sending data. It can't stop someone clicking a link to another website.
- **Protection depends on where the folder is.** A school-managed OneDrive or SharePoint folder is protected and backed up under the school's normal controls. A personal account, USB stick or laptop desktop is not, and shouldn't be used.

## 8. Before a school uses it

Student voice recordings and assessment results are personal information. Before using the tool, a school should:

1. Get the principal's approval, following the school's process for online tools that handle student information.
2. Tell parents and carers what is recorded, why, where it's kept and who can see it. Ask for consent where the school's processes require it.
3. Use a dedicated folder in the school's OneDrive or SharePoint, shared only with the staff who need it.
4. Decide how long recordings are kept, and when they're deleted (for example, when a student leaves the school).

Questions about this note can be raised as an issue at https://github.com/evandevon/running-record-tracker/issues.
