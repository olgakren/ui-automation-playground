# Phase 3 — Extra Implementation Plan

> **For agentic workers:** each page task runs the CLAUDE.md workflow (page-builder → test-writer → testability round → reviewer → PR → rules-keeper). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the three Extra placeholders (Calendar, Drag & Drop, File Download) with real playground pages, each with its own e2e spec.

**Architecture:** Each page lives only in `src/pages/extra/<page>/` (helper components in the same folder) and is tested only in `tests/e2e/<page>.spec.ts`. Routes already exist in `src/routes.tsx`, and `shell.spec.ts` checks only h1 and URL, so no page task touches either. Two small tasks come first: a rules task (an exception to rule 8) and an infra task (the two new dependencies).

**Tech Stack:** React, Mantine 9.9 (`DatePicker` from `@mantine/dates`), `@dnd-kit/core` 6.3.1, `jspdf` 4.2.1, Playwright.

**Spec:** `docs/specs/2026-12-16-ui-automation-playground-design.md` (section 5 Extra rows, section 6 technology, section 11 phase 3).

**Facts marked "Verified"** were checked on 2026-12-22 in the package source and in Chromium, on prototype pages built in a throwaway copy of the project. They are not checked in Firefox or Safari.

## Global Constraints

- One task = one branch = one PR; never commit to `main`.
- A page task changes only `src/pages/extra/<page>/` and `tests/e2e/<page>.spec.ts` (rule 10). A helper that Datepicker already has is written again in the page folder; sharing it would be a separate components task.
- `h1` equals the menu title: "Calendar", "Drag & Drop", "File Download" (rule 2).
- No `data-testid` (rule 3); roles, labels, visible text only.
- Every intentional difficulty: `// PLAYGROUND-CHALLENGE: <what it trains>` plus, per rule 4, "page design" and why, or (library quirk) why it was not fixed. All are listed in the PR.
- New dependencies in this phase: `@dnd-kit/core` and `jspdf` only (rule 11; design doc section 6 lists both).
- Every enabled control is reachable by keyboard (rule 16). Sample data invented (rule 12). UI text in English (rule 6).
- **Clock (rule 8).** Calendar has nothing timed. Drag & Drop's keyboard tests use the paused clock and `runFor`; in its mouse drags and its form no timer decides a result. File Download can't use the paused clock: jsPDF's save clicks its download link in a `setTimeout`, queued only after the library has loaded, at a moment a test can't see. So there "nothing happened" is proved by a later action, checking that only its result arrived. Task R1 adds this exception to rule 8.
- Field limits are checked on submit, not with `maxLength`: it would cut the text, and the "too long" error could never show.
- Done = `lint`, `typecheck`, `check:tests`, `test:e2e` pass locally (rule 9).

## Review Focus

1. A test that waits by repeating a key press passes on a page that needs 20 presses → Drag & Drop: one `runFor` after the pick-up, then assert on a single press.
2. A check that a file was not downloaded, made right after the click, passes before the download starts → File Download: "later action" checks.
3. A calendar that opens on a hard-coded month passes if tests fix the date in that same month → Calendar: two different fixed dates.
4. The dragged card overlaps a column while the pointer is outside it → Drag & Drop: the gap test, which first proves the overlap.
5. "Clear" on a half-picked range empties the text but leaves the calendar waiting for an end date → Calendar: one more click after "Clear".

---

## Prerequisites (main session makes the change → test-writer only if a testability change is listed → reviewer → PR)

### Task R1: a narrow exception to rule 8

**Files:** `CLAUDE.md` (rule 8, through rules-keeper), and to match it (rule 15): `.claude/agents/test-writer.md`, `.claude/agents/reviewer.md`, design doc section 8, `.github/pull_request_template.md`.

Why: rule 8 asks for a paused `page.clock` in every "did nothing" check on a page that runs a timer. File Download can't pause it (Global Constraints), so the reviewer would have to block it. Drag & Drop was planned to need the exception too, until a probe showed that it works on the paused clock (Task 3, "Verified").

- [x] The exception applies only when a library needs its own timer for the action under test, or for the wrong effect the check rules out, and the test can't see when that timer is queued. A comment in the spec names the timer. Overlay checks keep the paused clock.
- [x] Instead of the clock, the test must prove the "did nothing" with a later action whose result would arrive after the wrong one, and check the full list of results.
- [x] No testability change → no test-writer step. Verify: all four checks green.

### Task P1: `@dnd-kit/core` and `jspdf` dependencies

**Files:** `package.json`, `package-lock.json`.

- [ ] `npm install @dnd-kit/core@6.3.1 jspdf@4.2.1`; saved as `^6.3.1` and `^4.2.1`, like the others. Not `@dnd-kit/react`: it is still 0.x.
- [ ] Nothing else: no page imports them yet.
- [ ] No testability change → no test-writer step. Verify: all four checks green, and the main bundle in `npm run build` output has the same size as before.

Verified: `@dnd-kit/core` accepts React ≥ 16.8. `jspdf` also installs its optional dependencies (`html2canvas`, `dompurify`, `canvg`, `core-js`); see Task 1 for what they add to the build.

---

## Page tasks

### Task 1: File Download (`extra/file-download`) — jsPDF (needs P1 merged)

**Controls** (one form, so Enter in the field submits too):

- Text input "Recipient", with the visible hint "Up to 40 characters, plain English text: no other alphabets, accents or emoji".
- Button "Download PDF". It saves `delivery-note.pdf`: heading "Delivery note", the line "Recipient: <recipient>", and two or three lines of fixed invented text. No current date in the visible text.
- Validation on submit, on the trimmed value: empty → "Enter a recipient"; over 40 characters → "Use 40 characters or fewer"; anything outside printable ASCII (space to `~`) → "Use only Latin letters, digits and common symbols". The error is the input's own error (`aria-invalid`, in its description) and goes away on the next edit. The PDF gets the trimmed value.
- While jsPDF loads, the button reads "Preparing PDF…" and has `aria-disabled="true"`; focus stays on it. A guard in the submit handler (a ref, not state) ignores any second submit: click, Enter on the button, Enter in the field.
- If loading fails: a `role="alert"` text "Could not load the PDF generator. Try again, or reload the page.", and the button is "Download PDF" again. The next try removes the alert.

**Build notes:**

- `const { jsPDF } = await import('jspdf')` inside the handler.
- Do not use Mantine's `loading` prop: it sets the native `disabled` attribute, so the button stops taking keys while it is focused. Use `aria-disabled` and `data-disabled` for the look.
- Keep `compress` off (jsPDF's default), with a comment: tests read the text straight from the file.
- Draw the recipient with one `doc.text` call at 12 pt from the left margin. At jsPDF's default 16 pt, 40 wide letters ("W") run off an A4 page.

**PLAYGROUND-CHALLENGEs:**

- The file is made in the browser, so there is no response to intercept: trains `page.waitForEvent('download')` and reading the saved file. Page design.
- The first download loads a separate script, so it takes longer than the next ones: trains waiting for the event, not for a time. Page design: loading a heavy library on demand is common.
- While loading, the button is `aria-disabled`, not `disabled`: Playwright's `click()` waits for it to be enabled, so a second click needs `click({ force: true })`. Trains the difference between the two. Page design: a natively disabled button would lose keyboard focus.

**Verified:**

- Text is stored as `(Recipient: Ann \(Ops\) \\ Lee) Tj`: jsPDF escapes `(`, `)` and `\`. The file starts with `%PDF-1.3`.
- The build gains four chunks: `jspdf.es.min` (398 kB, 129 kB gzip), `html2canvas` (199 kB), `index.es` (this is canvg, 160 kB) and `purify.es` (32 kB). A download requests only the first; the others serve jsPDF's HTML and SVG features, which the page doesn't use.
- After a failed load (aborted request or 404), a second click requests the chunk again and works without a reload, in Chromium. Other browsers may remember the failure, so the error text also mentions a reload.
- Two downloads in a row arrive in the order they were started.

**Tests** (`tests/e2e/file-download.spec.ts`). A helper collects every `download` event from the start of the test and reads the recipient from each file. Every file counts: one whose recipient can't be read stays in the list as "unreadable", so a leaked invalid download is never skipped:

- `downloads a PDF with the recipient` — recipient with spaces around it and with `(`, `)`, `\` inside; file name `delivery-note.pdf`; the file starts with `%PDF`; it contains the exact escaped, trimmed text inside `(…) Tj`, plus `(Delivery note) Tj` and one line of the fixed text.
- `Enter in the field downloads too`.
- `accepts 1 and 40 characters`; 40 characters plus spaces around them is also accepted.
- `rejects an invalid recipient` — for each of: empty, only spaces, 41 characters, Cyrillic, "é", an emoji. The full error sentence is shown (`toHaveAccessibleDescription` with a regex: the description also holds the hint), and the field is invalid. Then enter a valid recipient and download: the list of downloaded recipients is exactly that one. An invalid click that had started a download would be first in the list.
- `the error goes away on the next edit` — the description is only the hint again.
- `the PDF library loads only on click` — collect script requests once the page has loaded: none before the click, exactly one after the download. Fails if jsPDF is in the main bundle.
- `shows that it is loading and ignores a second click` — hold the script request with `page.route`; click; button "Preparing PDF…" is focused and has `aria-disabled="true"`; click it with `force`, press Enter on it, press Enter in the field; release the request; wait for "Download PDF"; then download for a second recipient. The list is exactly [first, second].
- `focus stays on the button` — with the request held and after the download.
- `a failed load shows an error, and the next try works` — abort the script request; the alert is shown, the button is back and focused; stop aborting, click → the file arrives, the alert is gone. The list has one file.

### Task 2: Calendar (`extra/calendar`) — Mantine `DatePicker`, inline

**Controls** (one `Card` section per calendar, named by its `h2`, with a status line named the same way, as on Datepicker):

- "Single date": inline calendar, status "Nothing selected" / "Selected: May 14, 2027", button "Clear single date".
- "Date range": inline calendar with `type="range"`, status "Nothing selected" / "Start: May 14, 2027, end not selected" / "Selected: May 14, 2027 to May 20, 2027", button "Clear date range".
- Both "Clear" buttons are always enabled, so focus is not lost after a click.
- Both calendars open on the real current month: no `defaultDate`.
- Clicking the selected single date again keeps it (`allowDeselect` stays off, Mantine's default). `allowSingleDateInRange` is on, as on Datepicker.
- `getDayProps` adds `aria-pressed` (true on the single date, or on both ends of the range; false on every other day, days between the ends included) and `aria-current="date"` on today. `highlightToday` is on, so today is also visible: Mantine's default shows nothing.
- `ariaLabels` as on Datepicker: "Previous month", "Next month", "Choose month", and the year and decade ones. In the decade view the heading ("2020 – 2029") is plain text, not a button.
- `hideOutsideDates` is on. Mantine's default shows days of the neighbouring months, and then an arrow key from May 31 goes to June 1 inside the May grid while the heading still says May. With it on, the calendar turns to June. It also means a range across two months needs real navigation. The code comment says "page design" and gives this reason. Datepicker stays as it is, with those days shown.

**PLAYGROUND-CHALLENGEs:**

- The calendars open on the real current month: trains controlling the date with `page.clock.setFixedTime` before `goto`. Page design: Datepicker covers the fixed-month case.
- Two calendars with the same day names on one page: trains scoping to `getByRole('region', { name })`. Page design.
- "1 May 2027" is also inside "11 May 2027", "21 May 2027" and "31 May 2027": trains `exact: true`. Page design.
- One button changes its name with the view ("Choose month" → "Choose year" → none): trains re-locating after a state change. Page design.

**Verified** (`@mantine/dates` 9.9.1):

- "Clear" on a half-picked range also resets the calendar's own half-picked state (`use-dates-state`), so the next click starts a new range.
- Focus after a view change (`use-focus-after-level-change`), same for mouse and keyboard: "Choose month" → "Choose year"; "Choose year" → a year in the grid (the selected one, else the current one, else the first); a year → a month by the same order; a month → a day by the same order. Example with today in 2027 and nothing selected: "Choose month", "Choose year" → 2027; pick 2028 → Jan; pick Mar → 1 March 2028.
- Hidden days stay in the DOM with `display: none` and keep their attributes. `getByRole` skips them; a CSS locator does not. With a mid-month date, today is never among them.

**Tests** (`tests/e2e/calendar.spec.ts`). `beforeEach`: `page.clock.setFixedTime(new Date('2027-05-14T12:00:00'))`, then `goto`. It fixes the date and leaves timers running; noon in mid-month keeps the day the same in any time zone:

- `both calendars open on the current month and mark today` — heading "May 2027"; in each section exactly one day has `aria-current="date"`, "14 May 2027". Repeat with 2031-08-15 → "August 2031".
- `today is not marked in another month` — next month, heading "June 2027", then no `aria-current`.
- `picking a day` — status and `aria-pressed`: only that day; the other section stays "Nothing selected".
- `clicking the selected day again keeps it`; `a new day replaces it`.
- `clear empties the single date` — status, no pressed day, focus on "Clear single date"; clicking it again changes nothing.
- `month, year and decade navigation` — previous/next month; "Choose month" → "2027", previous/next year; "Choose year" → "2020 – 2029", next decade "2030 – 2039"; pick 2031, then Mar → "March 2031"; pick a day → status.
- `range` — May 10 then May 20: both ends pressed, 9, 15 and 21 `aria-pressed="false"`.
- `range across two months` — May 28, next month, June 3: status; in June only 3 is pressed; back in May only 28. Use `getByRole('button', { pressed: true })` without `includeHidden`: the hidden June 3 in the May grid is pressed too (see Verified).
- `reverse order` — May 20 then May 10 → "Selected: May 10, 2027 to May 20, 2027".
- `one-day range` — same day twice: one pressed day; the next click starts a new range.
- `clear on a half-picked range` — May 10, "Clear date range" → "Nothing selected", no pressed day; then May 20 → "Start: May 20, 2027, end not selected". A calendar that still remembered May 10 would show a full range.
- `clear on a full range`.
- `keyboard` — Tab reaches the previous, heading and next buttons, then one day (today); arrows move by day and week; Enter and Space select; ArrowRight from May 31 → June 1 is focused and the heading is "June 2027"; a whole range by keyboard.
- `focus after switching views` — the chain from "Verified", with the keyboard and with the mouse, asserting `toBeFocused` at each step.

### Task 3: Drag & Drop (`extra/drag-drop`) — `@dnd-kit/core` (needs P1 merged)

**Controls:**

- Two columns side by side, regions named "To do" and "Done" by their `h2`, each with a list. They have a minimum height, so an empty one still takes drops, and a gap of at least 40 px between them.
- Starting tasks, "To do": "Water the plants", "Water the plants on the balcony", "Book a table"; "Done": "Buy stamps".
- Each task: button "Move <task>" at the left edge of the card (the drag handle), its text, button "Delete <task>". The handle gets the drag listeners (`setActivatorNodeRef`), the card does not, so no button sits inside another. The handle has `touch-action: none`.
- Text input "New task" and button "Add task" in a form; Enter works too. The trimmed name must have 1–60 characters: "Enter a task name", "Use 60 characters or fewer"; a name that exists in either column, ignoring case: "This task already exists". Shown as the input's own error, gone on the next edit. A new task goes to the end of "To do", the field is emptied, and focus is in the field, whichever way it was added.
- Tasks move between columns only and land at the end. A drop on the task's own column, or outside both, changes nothing.
- After a drop into the other column, by mouse or by keyboard, focus is on the moved task's handle.
- After a delete, focus goes to the next task's "Delete" button in that column, else the previous one, else "New task".
- State is React state and resets on leaving the page.
- Visible hint: "Drag a task by its handle, or focus the handle and press Space, then use the left and right arrow keys."

**Build notes:**

- No activation delay on the pointer sensor: with one, dnd-kit starts a mouse drag in a `setTimeout`, and the mouse tests count on no timer there.
- Collision check: `pointerWithin` when `pointerCoordinates` is set, else `rectIntersection`. They are null for a keyboard drag.
- Coordinate getter for the keyboard: Right → a point inside "Done", Left → inside "To do" (from `context.droppableRects`), up/down → the current coordinates. If the task is already over that column, also return the current coordinates. The getter calls `event.preventDefault()` itself for all four arrows: on a page that can scroll, the sensor may return before its own `preventDefault`, and the page scrolls under the dragged card.
- No `DragOverlay`: the card itself moves with `transform`. An overlay would put a second "Move <task>" button on the page during a drag. The columns need `overflow: visible`, or they clip the card. No transition on the card, so there is no drop animation.
- dnd-kit restores focus only after keyboard drags, so the page focuses the moved task's handle itself after a mouse drop, in an effect that runs once the task is in its new list.
- Task ids are generated, never the name. The announcements read names from the drag `data`.
- **dnd-kit's "picked up" message is never heard by default:** right after `onDragStart` it calls `onDragOver` for the task's own column, and that text replaces the first at once. `onDragOver` returns `undefined` for the own column until the task has left it once.

**Announcements** (dnd-kit's live region, `role="status"`; the page has no other status element). `accessibility.announcements`:

| Moment               | Text                                           |
| -------------------- | ---------------------------------------------- |
| Pick up              | `Picked up "<task>" from <column>.`            |
| Over a column        | `"<task>" is over <column>.`                   |
| Over no column       | `"<task>" is not over a column.`               |
| Dropped in the other | `"<task>" was moved to <column>.`              |
| Dropped in its own   | `"<task>" stays in <column>.`                  |
| Dropped outside      | `Dropped outside. "<task>" stays in <column>.` |
| Cancelled            | `Move cancelled. "<task>" stays in <column>.`  |

`accessibility.screenReaderInstructions` (the handle's description): "Press Space or Enter to pick up the task. Use the left and right arrow keys to choose a column. Press Space, Enter or Tab to drop it, or Escape to cancel."

**PLAYGROUND-CHALLENGEs:**

- Only the handle starts a drag: trains finding the drag source. Page design.
- Where the pointer is decides the drop, not where the card is: trains `page.mouse` with real coordinates. Page design.
- After a keyboard pick-up the page listens for the next key only a moment later: trains synchronizing before pressing it. Not fixed (rule 4): dnd-kit adds the listener in a `setTimeout` inside `KeyboardSensor.attach`, with no option to change it; replacing the sensor would mean owning a copy of library code.
- "Water the plants" is inside "Water the plants on the balcony": trains `exact: true`. Page design.
- Results are announced in a visually hidden live region: trains asserting on `getByRole('status')`. Page design: it is how screen-reader users follow a drag.

**Verified:**

- The lost key is real: with `aria-pressed="true"` already on the handle, an arrow pressed at once worked in 10 of 30 runs. On a paused clock it never worked without `runFor` (0 of 30).
- With the clock paused and `runFor(1000)` after the "Picked up" text, a probe in Chromium passed 30 of 30 runs each: ArrowRight and Space move the task; Escape right after the pick-up cancels; ArrowRight, ArrowLeft and Space leave it in its own column. After each, one more `runFor(1000)`, and focus is on the task's handle.
- With dnd-kit's default 25 px step, one ArrowRight after `pickUp` does not reach "Done", so the single-press test fails on such a page, as it should (measured on the real clock).
- With the pointer in the gap and the card over "Done", `pointerWithin` leaves the task where it was, and the default `rectIntersection` moves it.
- dnd-kit itself returns focus to the moved task's handle after a keyboard drop, in a `requestAnimationFrame`: on the paused clock focus stays on `body` until `runFor` (30 of 30). After a mouse drop it does not: focus is lost to `body`, because the card is removed from one list and created in the other. With an effect that focuses the handle after the move, it is focused.
- Without the getter's `preventDefault`, the page scrolled during a drag (ArrowDown at 330 px height: 0 → 40; ArrowUp at 250 px: 194 → 154), and the `defaultPrevented` check in the tests below read `false` for both keys. With it, no scroll and `true` for both.
- Tab also drops during a keyboard drag (dnd-kit's default end keys: Space, Enter, Tab), and focus stays on the handle. Kept as page design; without it, Tab would move focus away in the middle of a drag.

**Tests** (`tests/e2e/drag-drop.spec.ts`). Keyboard tests run on the paused clock ("Timed checks (rule 8)" in `test-writer.md`), all others on the real one. None uses rule 8's exception: in mouse drags and in the "New task" form no timer decides the result.

`pickUp(task)` for keyboard tests: focus the handle, `runFor(1000)`, expect it focused, press Space, expect `aria-pressed="true"` and the "Picked up" text, then `runFor(1000)`: it fires the zero-delay `setTimeout` in which dnd-kit starts listening for keys.

Then each key is pressed **once** and its announcement asserted. Never repeat a key until it works.

Mouse tests press on the handle, move in steps, and wait for the "is over" / "is not over" text before releasing. dnd-kit scrolls the page when the pointer nears its edge, so these tests use a viewport tall enough for the whole page (such as 1280x1000), take bounding boxes right before the release, and assert that `scrollX` and `scrollY` are still 0 ("Resting pointer" in `test-writer.md`).

Every "changes nothing" check first waits for the text that ends the drag, then compares both lists in full, in order; the text and the lists change in the same render. Where the action announces nothing, it waits for the text of a later drag instead.

In keyboard tests, `runFor(1000)` comes between the text that ends the drag and any check of the lists or of focus: dnd-kit restores focus in a `requestAnimationFrame`, which the paused clock holds.

- `shows both columns with their tasks`.
- `mouse: moves a task to Done and back` — it lands at the end of the list both times.
- `mouse: focus is on the moved task's handle after the drop` — wait for "was moved to", then `toBeFocused`; in both directions. Fails without the page's own focus step: focus is then on `body`.
- `mouse: a drop on its own column changes nothing` — the first of three tasks: out to the gap ("is not over a column"), back below the last task ("is over To do"), release: "stays in To do", same order. Without the way out there is no text to wait for, because the first "is over" for its own column is suppressed.
- `mouse: only the handle starts a drag` — press on the task's text, move over "Done", release; then drag another task by its handle and wait for its "was moved to" text. Only that second task has moved.
- `mouse: a drop with the pointer between the columns changes nothing` — pointer in the middle of the gap; first assert with `boundingBox()` that the card overlaps "Done" and the pointer is outside both; "is not over a column"; release; both lists unchanged.
- `mouse: Escape cancels` — while over "Done": "Move cancelled", both lists unchanged. Then release the button, which announces nothing, so drag another task to "Done" and wait for its "was moved to" text: only that second task has moved. A wrong move on release would put the first task in "Done" before it.
- `an empty column takes a drop` — delete "Buy stamps", then move a task to "Done".
- `keyboard: Space picks up, one arrow moves, Space drops` — also with Enter for both; the moved task is last in "Done" and its handle is focused. Then back with ArrowLeft.
- `keyboard: back to its own column changes nothing` — right, left, Space: "stays in", same order.
- `keyboard: Escape cancels` — after ArrowRight, and directly after the pick-up; focus stays on the handle.
- `keyboard: Tab drops` — after ArrowRight; the moved task's handle is focused.
- `keyboard: up and down do not scroll the page` — two cases, one key each, in a viewport shorter than the page: ArrowDown with the card in the lower half and room to scroll down, ArrowUp with the card in the upper half and the page already scrolled. After `pickUp`, a `keydown` listener on `window` records `event.defaultPrevented`: it must be `true` for the arrow. After `pickUp` this needs no further `runFor`: the recorded value is final once the key is handled. A `scrollY` check alone could run before the page scrolls.
- `announcements` — every row of the table, exact text; the handle's description is the instructions text.
- `adds a task` — by button and by Enter; spaces trimmed; last in "To do"; field empty and focused; 1 and 60 characters accepted, also 60 with spaces around them.
- `rejects a bad name` — empty, only spaces, 61 characters, a duplicate in each column in different case, and one with spaces around it: error text, both lists unchanged. The error goes away on the next edit.
- `deleting moves focus` — a middle task → the next "Delete"; the last one → the previous; the only one → "New task". Both lists checked.
- `a deleted name can be used again`; `a moved task still counts as a duplicate`.
- `the lists reset after leaving the page` — change them by adding a task and deleting one, not by dragging; go to another page through the sidebar and back. For 50 ms after a mouse drop dnd-kit stops clicks from reaching React, so a quick sidebar click could reload the whole page, and the lists would reset even on a page that wrongly keeps them.

---

## Order

One session at a time (design doc section 10): **R1 → P1 → File Download → Calendar → Drag & Drop.** Each starts from the latest `main` after the previous PR is merged.

R1 goes first, so File Download, the page that needs the exception, is reviewed against the new rule. File Download is the smallest page and proves the dynamic import in the real build. Calendar needs no new dependency and reuses Datepicker's patterns. Drag & Drop has the most custom behaviour, so it goes last.

After R1, rules-keeper does not edit `CLAUDE.md` inside page branches: proposed rules go in each PR's "Proposed new rules", and one rules task after the phase applies them.

## Decisions (owner, 2026-12-22)

1. **Rule 8 and the clock:** a narrow exception, as its own rules task before everything else → Task R1. For jsPDF only, after the dnd-kit probe.
2. **Neighbouring days in Calendar:** hidden, page design; Datepicker keeps showing them → Task 2.
3. **Focus after a mouse drop** into the other column: on the moved task's handle, as after a keyboard drop → Task 3.

## Done when

- [ ] R1, P1 and three page PRs merged, CI green, the three pages live on the site.
- [ ] No Extra page still renders "Coming soon".
- [ ] Phase 3 is marked done in design doc section 11.
