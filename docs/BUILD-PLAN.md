# FileBoard — Phase-wise Build Plan

A web app for Kerala Government employees and office clerks to generate official
proceedings and application forms in the standard format. The user fills only the
variable details; the app produces a ready-to-sign PDF and an editable Word file.

## Decisions so far

| Topic | Decision |
| --- | --- |
| Accounts | No login at first. Everything is saved in the browser (IndexedDB). Login and cloud save come in a later phase. |
| Output | PDF + Word (.docx) |
| Language | Each document has an English and a Malayalam version; the user picks per document. App UI stays in English. |
| First document | Annual Increment sanction proceedings — one or many employees in one order |
| Pay calculation | Automatic: user picks scale + present pay, app gives new pay and next increment date (user can still override) |
| Format source | Drafted by us following KSR, KFC, KTC, the Manual of Office Procedure (MOP) and the pay revision orders and circulars |
| Users | Office clerks (proceedings for many employees) and individual employees (their own applications) equally |
| Hosting | Cloudflare **Workers** with static assets (paid plan) — see note below |
| Stack | Existing repo: Vite + React 19 + TypeScript + Tailwind v4 + shadcn (Base UI) + ReUI |

### Pages or Workers?

Workers. Cloudflare now points new projects to Workers with static assets; Pages
still works but new features land in Workers first. Workers serves the built app
the same way Pages would, and later, in the same project, gives us:

- **D1** (database) and auth for accounts (Phase 6)
- **Browser Rendering** (included in the paid plan) for one-click server-made PDFs, if we want them
- R2 for stored documents, Cron for reminders

### Malayalam PDFs (technical note)

Malayalam needs complex text shaping (conjuncts, vowel signs). Browser-side PDF
libraries (jsPDF, pdf-lib, react-pdf) don't shape Malayalam correctly and produce
broken letters. So:

- **PDF:** render the document as an exact A4 HTML page and print it to PDF. The
  browser shapes Malayalam perfectly. Phase 1 uses the browser's "Save as PDF";
  if we want a single "Download PDF" button later, the same HTML goes through
  Cloudflare Browser Rendering on the Worker.
- **Word:** built with the `docx` library. Word/LibreOffice does its own shaping,
  so Malayalam is fine. Font: a Unicode Malayalam font (e.g. Noto Sans/Serif
  Malayalam, Manjari or Rachana), named in the file.

### Core design idea: one document model, two outputs

Each proceeding or form is defined once:

1. **Field schema** (zod) — what the user fills, with validation
2. **Rules/calculations** — e.g. increment: new pay, next increment date
3. **Template** — English and Malayalam text, written as a small block tree
   (heading, paragraph, "Read" list, table, signature, copy-to list)

The same block tree is rendered to the on-screen A4 preview / PDF **and** to
.docx. Adding a new document later = adding one definition folder, without touching
the rest of the app.

---

## Phase 0 — Foundations (no documents yet)

Goal: a clean shell we can build on.

- App layout: sidebar/topbar, home page listing document types (only "Annual Increment" active)
- Routing (React Router)
- Local storage layer: IndexedDB via Dexie (office profile, employees, saved documents)
- Malayalam + English fonts loaded; A4 print stylesheet (margins, page breaks)
- Deploy pipeline: `wrangler` config, Workers static assets, deploy to a preview URL
- Basic tests set up (Vitest) — needed for the pay calculations

**Done when:** the empty app is live on a Cloudflare URL and saves/loads a test record.

## Phase 1 — Strong basic app: Annual Increment Proceedings

Built in small steps, each one usable on its own.

### 1.1 Office profile
Saved once, reused in every order (EN + ML):
office name, address, issuing officer name & designation, file/order number pattern,
place, default "Copy to" list (Treasury/STO, employee, PF, office copy, etc.).

### 1.2 Pay scale data + calculation engine
- Enter the current Kerala pay revision master scale and the list of scales
  (11th Pay Revision, effective 01.07.2019 — **to be confirmed: whether any newer
  pay revision order is in force**)
- Engine: given scale + present basic pay → next stage (new pay); given last
  increment date → next increment date
- Handle: pay at maximum of scale (stagnation increment rules), LWA / non-qualifying
  periods postponing the increment date, probation/test conditions that bar an
  increment (flag + manual decision)
- Unit tests for every rule, cross-checked against the official GO tables

### 1.3 Employee list (optional helper)
Save employees (PEN, name, designation, scale, present pay, increment date) so a
clerk can pick them instead of retyping each month.

### 1.4 Increment proceedings form
- Order details: order/file number, date, subject, "Read" references, language (EN/ML)
- Add one or many employees (pick from list or type): PEN, name, designation, scale,
  present pay, increment date, non-qualifying days → app fills new pay and next
  increment date; user can override any value
- Validation (PEN format, dates, pay is a valid stage of the scale)

### 1.5 Live A4 preview
Side-by-side preview in the official format (MOP style):
office heading → "Proceedings of the …" → Present → Sub → Read → Order No./date →
preamble → ORDER with employee table → signature block → To / Copy to.

### 1.6 Export
- PDF (print-to-PDF of the exact preview)
- Word (.docx) built from the same block tree

### 1.7 Saved documents
History of generated orders, open/edit/duplicate ("same as last month, change employees").

**Done when:** a clerk can, in under 2 minutes, make a correct multi-employee increment
order in English or Malayalam and download PDF + Word.

## Phase 2 — Tune the increment proceeding

Built in small steps, like Phase 1.

### 2.1 One-time users (done)
- Employee PEN and name are type-or-pick in the row popup; picking a saved
  employee fills the row
- Optional ticks, off by default: "Add to the employee list" for a typed-in
  employee, "Save this office / officer to the office profile" for a typed one
- No "leave without saving?" warning once the order is downloaded (PDF or Word)
- "Start over": a blank order that keeps the office, officer, language and Copy to

### 2.2 Edge cases (done)
- Part-time contingent employees: Categories I–III of the 11th Pay Revision
  (para 32, Annexures VII–VIII), with 3 stagnation increments (the third biennial)
- "Year counted from": last increment, joining, promotion (Rule 28A) or
  re-fixation of pay (Rule 28A option); the order notes it under the name and
  cites the order that fixed the pay in the Read list
- On leave on the date of increment: leave with leave salary is drawn in the
  leave salary (Rules 33(b), 93); LWA draws the increased pay from rejoining
- Part-time additional increment on completing 8, 15, 22 and 27 years of
  qualifying service (para 32(4), Annexure VII item xii): a row can be an
  "Additional increment" on a part-time scale. It is drawn from the day the
  years are complete, keeps the annual increment date, and at the maximum is
  at the last increment's rate without being one of the 3 stagnation
  increments ("additional increments in the pay above the maximum" keeps
  count). The order's preamble and ORDER say "annual or additional increment"
- Time Bound Higher Grade (Annexure VI para 14): "Year counted from" can be
  the higher grade. The row takes the grade scale, the pay fixed in it, the
  date of the grade and the last increment in the lower scale; the
  increment keeps its date in the lower scale. If the fixation gave more
  than two increments (a tick), it comes one year after the grade instead.
  The grade must fall after the last lower-scale increment and before the
  next one. The order notes "Time Bound Higher Grade from …; increment
  date unchanged" and cites the order granting the grade in the Read list

### 2.3 Mobile, keyboard, states (done)
- Phones: tables show their main column alone, with the key details under
  it (the order's employees show status and new pay); the rest is in the row
  popup. All columns come back while a new row is typed in
- Phones: Save order and Download stay at the bottom of the screen; less
  page padding; popups fit the screen height
- Tablets: the sidebar starts as icons (it then remembers how it was left)
- Keyboard: every table row opens with Tab then Enter, and focus returns to
  the row; Ctrl+S saves the order; focus goes back to "New …" after adding
- Empty lists show an icon, a title and what to do, without the empty
  search, filters and pagination
- Errors: a save or delete the browser refuses (storage full, private
  window, site data blocked) says so in plain words instead of spinning; a
  page that fails to download says to check the connection and reload;
  closing the tab with an unsaved order asks first

### 2.4 Wording and layout
Real-world review: you and a few clerks use it on real cases; fix wording,
layout, spacing, numbering.

First pass (done), from a sample order of five cases in both languages:
- Employee table: each column is as wide as its longest word in either
  language, so headers no longer break mid-word ("increme/nt") and a scale
  such as 14800-22970 stays on one line
- Malayalam body text is left-aligned (justified lines left wide gaps)
- Malayalam stagnation increments are written in words (ഒന്നാം …), since
  "1-ാം" prints a dotted circle; the leave note uses shorter words
- With more than one paper read, the preamble names the pay revision order
  by number: "read as paper 1 above" / "സൂചന (1)-ലെ"
- Promotion and re-fixation notes cite the order that fixed the pay:
  "…, vide paper 2 read above" / "സൂചന (2) പ്രകാരം …"

Second pass (done), from a sample order with a higher grade, a promotion
and leave, in both languages:
- The higher grade note is kept short, like the additional increment's
  ("increment date unchanged" / "ഇൻക്രിമെന്റ് തീയതിക്ക് മാറ്റമില്ല"), so the
  name column stays compact

Next: notes from real cases.

### 2.5 Performance + accessibility pass (done)
- Typing in a long order: each row's pay is worked out once per change,
  the employee table is not redrawn when other fields change, and the A4
  preview is drawn just after the keystroke instead of before it. With 60
  employees, a keystroke went from about 60 ms to about 22 ms (dev build)
- Pages were already loaded only when opened, and the Word library only on
  download; the first visit loads about 240 KB of scripts (compressed)
- "Skip to content" link as the first Tab stop; after a link opens another
  page, the keyboard starts on that page
- Each page names the browser tab ("Employees · FileBoard")
- Section titles (Order, Employees, Preview, …) are headings, so screen
  readers can jump between them
- Field hints and errors are read out with their input
  (`aria-describedby`)

**Done when:** you are happy to hand it to other offices.

## Phase 3 — Template system ready for many documents

Built in small steps, like Phase 2.

### 3.1 Document kit (done)
- Each kind of document is one definition (`src/lib/documents/`): how a
  saved one is read back into its form, the text it prints with, the name
  of its PDF and Word files, and what the Saved documents list and sidebar
  search show of it (file number, date, people, words to search by)
- `registry.ts` lists the definitions; the annual increment order is the
  first. Saved documents, the sidebar search, Edit text and the document
  page look a document up there instead of naming it
- A new document adds its definition to the registry, its form page in
  `document-page.tsx`, and sets `available` in `document-types.ts`; a test
  checks the registry and `available` agree
- Nothing changes on screen

### 3.2 Shared order parts (done)
- `src/lib/proceedings.ts`: the part of the form every proceeding has
  (language, office, officer, file number and year, date, subject, Read,
  Copy to) and what goes with it: a new order, a saved one read back,
  switching language, Start over (keeps office, officer, Copy to), the
  checks, the file number, and saving (trims, adds a ticked office or
  officer to the office profile, keeps hand-edited text)
- `src/lib/proceedings-text.ts`: the office heading, Sub, Read, No. /
  Dated, ORDER, body paragraphs, signature and Copy to in English and
  Malayalam. The increment order adds only its preamble, order sentence
  and employee table
- `src/components/proceedings/`: the Order section, the A4 preview and the
  editor screen around a form (Save, Ctrl+S, leave warning, Start over,
  Download, Edit text, Rebuild from form, the alerts, the phone bar).
  `useProceedingsSource` opens a new, saved or copied order of any type.
  The increment page gives the editor its own parts: the employees
  section, the copy note and the save notice
- One fix: an employee with no designation shows "[designation]" in the
  preview instead of "[officer's designation]"
- Nothing else changes on screen

### 3.3 Helpers (done)
- `src/lib/number-words.ts`: whole numbers in words in the Indian system
  (thousand, lakh, crore) in English and Malayalam, ordinals ("first" /
  "ഒന്നാം") and amounts ("Rupees Twenty Six Thousand Five Hundred only" /
  "ഇരുപത്തിയാറായിരത്തി അഞ്ഞൂറ് രൂപ മാത്രം"). The increment order's
  Malayalam stagnation ordinals now come from here
- `src/lib/periods.ts`: days in a period with both days counted; years,
  months and days worked out as on paper (the day after the end less the
  start, borrowing the days of the month before); months and days only;
  "from 01.06.2025 to 30.06.2025" / "01.06.2025 മുതൽ 30.06.2025 വരെ"; "1
  year, 2 months and 5 days" / "1 വർഷം 2 മാസം 5 ദിവസം". `dates.ts` gains
  `addMonths` and `daysBetween`
- Employee picker: `DocumentEmployee` in `src/lib/employees.ts` is who a
  document names (PEN, name, designation, gender, the saved employee, the
  add-to-list tick), with its checks, the fill-only-what-is-missing write
  back, and the search. `src/components/employee-picker/` has the Pick
  employees dialog (a document passes its own badge and quick-pick button,
  as the increment order does for "Due …" and "Pick N due by …") and the
  PEN / gender / name / designation fields with type-or-pick. The increment
  order uses both
- Nothing changes on screen

### 3.4 Proceedings builder with presets (done)
- One Proceedings builder for every proceeding. A Preset picker at the top
  of the Order section: Annual Increment, General, and Leave Sanction, EL
  Surrender and Probation Declaration shown as coming soon
- Picking another preset changes only the content (subject, Read, the
  preset's own sections, the body); the office, officer, language, file
  number, date, To and Copy to stay. It asks first when something would be
  lost; from a saved order it starts a new order and the saved one stays
- `src/lib/proceedings-preset.ts`: a preset gives its defaults, own fields,
  checks, body text and extras (subject written from the form, copy, what
  saving writes back); `definePreset` does new, read back, Start over,
  language, switching presets, the text around the body, file name, saving
  and the Saved documents entry. Presets live in `src/lib/presets/`
- Screen side: `components/proceedings/proceedings-builder.tsx` and a
  `PresetScreen` per preset (its sections, copy note, hints), listed in
  `components/proceedings/presets.tsx`
- New General preset: the clerk types the subject, Read and body (each
  line a paragraph)
- Sidebar and home: "Proceedings Builder" (opens on the preset used last,
  General at first) plus a shortcut per finished preset
- Adding a proceeding = one preset in `lib/presets/`, its screen, its line
  in `documents/registry.ts` and `presets.tsx`, `available` in
  `document-types.ts`

### 3.5 Bill certificate builder, step 1 (done)
- "Bill Certificate" in the Certificates folder: the certificates a DDO
  attaches to a salary or claim bill. English only
- Prints the office name, DDO code, "CERTIFICATES", the ticked statements
  numbered, Place, Date and the officer who signs. PDF, Word, Save, Edit
  text, copy from Saved documents
- Presets are kinds of bill (27, in 5 groups: Salary, Arrears, Allowances
  and advances, Insurance, Other bills), each a list of statements, some
  ticked at the start and some offered as alternatives. Wording gathered
  from a public bill-certificate list and cleaned up:
  `src/lib/certificates/bill-certificate-presets.ts`
- The clerk ticks, edits, drags, removes or adds statements; picking
  another kind of bill asks first if the statements were changed
- `src/lib/certificates/bill-certificate.ts` (form, text, save, the
  document kind) and `components/certificates/`
- Step 2 (done): each "......" of a ticked statement is a blank with its
  own box under the statement, labelled by the preset ("From (date)",
  "Order No.") or "Blank 1" in the clerk's own statements (any run of 4+
  dots). What is typed prints in its place; an empty blank prints as a
  dotted line, highlighted in the preview and counted as a gap
- Next step of the certificate: a saved "My statements" library (opt-in).
  No signature or seal images: decided against

### Next steps
- 3.6 Document catalogue page: search and category chips on the home page
- Phase 4.1: Leave Sanction as the next preset

### Original outline
- Turn what we learned into a clean "document definition" kit
- Document catalogue page (search, categories: Proceedings / Applications / Forms)
- Shared parts: Read-references list, signature block, copy-to list, employee picker,
  date/period helpers, number-to-words (EN + ML)

## Phase 4 — Add documents one by one

Each is its own small release (build → test with real cases → tune → next).
Suggested order:

1. Leave Sanction Order (EL / HPL / commuted leave / LWA)
2. Earned Leave Surrender sanction
3. Probation Declaration
4. Employee application forms (leave application, EL surrender application, etc.)
5. Further proceedings and forms as you choose

## Phase 5 — Polish for wider use

- One-click PDF via Cloudflare Browser Rendering (if wanted)
- Import/export of local data (backup file) — protects users before accounts exist
- Help text with rule references inside the forms

## Phase 6 — Accounts and cloud save

- Sign-in (email/Google), office workspaces shared by several clerks
- D1 database, sync from local data, document history across devices
- Privacy: employee data (PEN, pay) handled carefully; clear data policy

## Phase 7 — SaaS

- Plans (free tier + paid), payments (e.g. Razorpay), usage limits
- Admin panel, analytics, support channel

---

## Open items to confirm before Phase 1.2

- Which pay revision is currently in force for the scale tables, and the exact GO
  numbers to cite in the "Read" section
- Whether increment orders in your department cite any standing circulars by default
- Malayalam terminology preferences (e.g. ഉത്തരവ് / നടപടിക്രമം wording) — I'll draft,
  you correct
