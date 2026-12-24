# Phase 4 — Tables Implementation Plan

> **For agentic workers:** each page task runs the CLAUDE.md workflow (page-builder → test-writer → testability round → reviewer → PR → rules-keeper). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the two Tables placeholders (Smart Table, Tree Grid) with real playground pages, each with its own e2e spec.

**Architecture:** Each page lives only in `src/pages/tables/<page>/` (helper files in the same folder) and is tested only in `tests/e2e/<page>.spec.ts`. Routes already exist in `src/routes.tsx`, and `shell.spec.ts` checks only h1 and URL, so no page task touches either. One infra task comes first: the new dependency.

**Tech Stack:** React, Mantine 9.9 (`Table`, `Pagination`, `TextInput`), `@tanstack/react-table` 9.3.7, Playwright.

**Spec:** `docs/specs/2026-12-16-ui-automation-playground-design.md` (section 5 Tables rows, section 6 technology, section 11 phase 4).

**Facts marked "Verified"** were checked on 2026-12-24 in Chromium, on prototype pages built in a throwaway copy of the project with `@tanstack/react-table` 9.3.7. They are not checked in Firefox or Safari.

## Global Constraints

- One task = one branch = one PR; never commit to `main`.
- A page task changes only `src/pages/tables/<page>/` and `tests/e2e/<page>.spec.ts` (rule 10).
- `h1` equals the menu title: "Smart Table", "Tree Grid" (rule 2).
- No `data-testid` (rule 3); roles, labels, visible text only.
- Every intentional difficulty: `// PLAYGROUND-CHALLENGE: <what it trains>` plus, per rule 4, "page design" and why, or (library quirk) why it was not fixed. All are listed in the PR.
- New dependency in this phase: `@tanstack/react-table` only (rule 11; design doc section 6 lists it).
- Every enabled control is reachable by keyboard (rule 16). Sample data invented, e-mail addresses at `example.com` (rule 12). UI text in English (rule 6).
- **TanStack Table v9 is a new API.** `useTable`, `tableFeatures`, `create…RowModel` and `sortFn_…` / `filterFn_…` replace the v8 names. Don't write it from memory: read `node_modules/@tanstack/react-table/skills/` and `node_modules/@tanstack/table-core/skills/`. Don't run the `intent` commands they mention.
- **Clock (rule 8).** Nothing on either page is timed: no debounce, no delay, no transition that shows, hides or moves anything. So no test needs the paused clock or the real-timers exception. One test per page uses the paused clock on purpose, to prove that there is no debounce.
- **"Changed nothing" checks** compare the whole visible state (all rows in order, plus the status text), not one row. After a cancelled edit or add, the status holds only its second part: opening the row has removed the first.
- Pages also run in Node during the build: no `window`, `document` or `location` at module level.
- Each page has one `role="status"` element: a visible line, always in the DOM. Tests assert its full text.
- State is React state and resets on leaving the page.
- Done = `lint`, `typecheck`, `check:tests`, `test:e2e` pass locally (rule 9).

## Review Focus

1. A row that vanishes while the user works on it (deleted, filtered out by its own edit, sorted to another page) leaves focus on `body` → both pages: `toBeFocused` after every such action.
2. A page index that no longer exists shows an empty table although there are rows → Smart Table: delete the only row of the last page; filter from page 3.
3. Test data that is already in order passes on a page that doesn't sort → both pages: full lists in order, three steps, with ties.
4. A search that hides a match inside a collapsed folder looks like "no result" → Tree Grid: the match itself is asserted visible, not only its folder.
5. A declined delete passes on a page that never asks → Smart Table: the dialog's type and text are asserted as well as the unchanged rows.

---

## Prerequisite (main session makes the change → test-writer only if a testability change is listed → reviewer → PR)

### Task P1: `@tanstack/react-table` dependency

**Files:** `package.json`, `package-lock.json`.

- [ ] `npm install @tanstack/react-table@9.3.7`; saved as `^9.3.7`. Not `mantine-react-table`: it is for older Mantine.
- [ ] Nothing else: no page imports it yet.
- [ ] No testability change → no test-writer step. Verify: all four checks green, and the main bundle in `npm run build` output has the same size as before.

Verified: it installs five packages (`react-table`, `table-core`, `react-store`, `store`, `use-sync-external-store`), accepts React ≥ 18, and type-checks and builds with this project's React, TypeScript and Vite.

---

## Page tasks

### Task 1: Smart Table (`tables/smart-table`) (needs P1 merged)

**Data:** 25 people, IDs 1–25 in this order. Username is `first.last` in lower case, e-mail `<username>@example.com`; ID 21 is `ann.lee2`, and ID 18 is `snow.alice`, so that sorting by username differs from sorting by first name.

> 1 Mia Hart 34 · 2 Ann Lee 28 · 3 Oscar Brook 45 · 4 Lena Fields 28 · 5 Hugo Marsh 61 · 6 Nora Stone 39 · 7 Felix Wood 22 · 8 Iris Vale 53 · 9 Theo Banks 47 · 10 Clara Moss 31 · 11 Joel Reed 19 · 12 Eva Frost 66 · 13 Liam Glen 42 · 14 Ruby Lane 25 · 15 Max Pond 58 · 16 Sofia Dale 37 · 17 Otto Hill 73 · 18 Alice Snow 30 · 19 Ben Rivers 49 · 20 Zoe Ash 21 · 21 Ann Lee 52 · 22 Paul Meadow 34 · 23 Ida North 99 · 24 Leo Bright 18 · 25 Vera Field 64

**Controls:**

- Button "Add person" above the table.
- Table "People" (`<table>` with that accessible name). First header row: ID, First name, Last name, Username, E-mail, Age, each a `th` with `aria-sort` (`none`, `ascending` or `descending`) and a button of the same name inside; the arrow icon is `aria-hidden`. "Actions" is a plain `th`.
- Second header row: text inputs "Filter by ID", "Filter by first name", "Filter by last name", "Filter by username", "Filter by e-mail", "Filter by age".
- Each person's row: buttons "Edit Ann Lee, ID 2" and "Delete Ann Lee, ID 2" (visible text "Edit" and "Delete").
- `nav` "Table pages" with buttons "Previous page", "Page 1" … "Page 3", "Next page"; the current one has `aria-current="page"`. 10 rows per page. With no matches there is still "Page 1", and both arrow buttons are disabled.

**Filtering:** applied on every keystroke; the value is trimmed and all filters must match. Text columns: "contains", ignoring case. ID and age: the whole text of the number, so "2" finds only ID 2, and "02" finds nothing. Any edit of a filter goes to page 1. No matches: one row "No matching rows".

**Sorting:** one column at a time, ascending → descending → none, the same for text and numbers; another column starts at ascending. Text is lower-cased and compared by character code, not by locale (`sortFn_text`), numbers compare as numbers, ties keep the data order in both directions. Each click goes to page 1.

**Adding and editing:**

- The row turns into inputs named "First name", "Last name", "Username", "E-mail", "Age", and buttons "Save" and "Cancel"; the ID stays text. A new row opens at the top of the table body, on whatever page is shown, with "New" as its ID. If nothing matches the filters, "No matching rows" stays below it.
- Meanwhile all filters, header buttons, page buttons, "Add person" and the other rows' buttons are natively disabled.
- Enter in an input or "Save" saves. Escape anywhere in the row, or "Cancel", cancels and changes nothing.
- A new person goes to the top of the data and gets the next ID (26 first). An ID is taken only on a successful save and is never used again, even after a delete. Saving a new person clears all filters and the sorting and shows page 1.
- Saving an edit keeps filters, sorting and page. The row moves to where it now belongs, which may be another page or nowhere.

**Validation** on save, on trimmed values. All errors show at once, each as its input's own error (`aria-invalid`, in its description); an error goes away on the next edit of its input. Limits are checked on save, not with `maxLength`: that would cut the text, and the "too long" error could never show.

| Field      | Error, in this order                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| First name | empty: "Enter a first name"; over 40: "Use 40 characters or fewer"                                                     |
| Last name  | empty: "Enter a last name"; over 40: "Use 40 characters or fewer"                                                      |
| Username   | empty: "Enter a username"                                                                                              |
|            | not `[A-Za-z0-9._-]{3,20}`: "Use 3 to 20 letters, digits, dots, hyphens or underscores"                                |
|            | used by another person, ignoring case: "This username is already taken"                                                |
| E-mail     | empty: "Enter an e-mail address"; over 60: "Use 60 characters or fewer"                                                |
|            | not `[^\s@]+@[^\s@.]+(\.[^\s@.]+)+`: "Enter an e-mail address like name@example.com"                                   |
| Age        | not a whole number from 18 to 99, written without sign or leading zero, or empty: "Enter a whole number from 18 to 99" |

**Deleting:** native `window.confirm("Delete Ann Lee, ID 2?")`. Accepted: the row goes; filters, sorting and page stay. If the page is now empty, the last page that has rows is shown.

**Focus:**

| After                                                | Focus is on                                                                                                                       |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| "Add person", "Edit"                                 | "First name"                                                                                                                      |
| Failed save                                          | the first invalid input                                                                                                           |
| Save (new or edited), row visible                    | that row's "Edit"                                                                                                                 |
| Save, row moved to another page or no longer matches | "Edit" of the row now at its old position in the filtered and sorted list, else the last row's, else "Add person" if none is left |
| Cancel                                               | the row's "Edit", or "Add person" after adding                                                                                    |
| Delete accepted                                      | "Delete" of the row now at its old position, else the last row's, else "Add person"                                               |
| Delete declined                                      | the same "Delete"                                                                                                                 |
| Page button                                          | stays on it; if that disables it ("Next page" on the last page), the current page's button                                        |
| Sort, filter                                         | stays                                                                                                                             |

**Status line** = what was done, if anything, then the rows shown. The first part stays until the next filter edit, page change, "Add person" or "Edit" removes it, or a sort, save or delete replaces it. A cancel, a declined delete and a failed save don't change the line.

| Moment                     | First part                                                    |
| -------------------------- | ------------------------------------------------------------- |
| Start, filter, page change | none                                                          |
| Sort                       | `Sorted by Age, ascending.` / `… descending.` / `Not sorted.` |
| Added                      | `Added Amy Kay, ID 26.`                                       |
| Saved                      | `Saved Ann Lee, ID 2.`                                        |
| Saved, now on another page | `Saved Zed Snow, ID 18. It is now on page 3.`                 |
| Saved, filtered out        | `Saved Ann Zed, ID 2. It does not match the filters.`         |
| Deleted                    | `Deleted Ann Lee, ID 2.`                                      |

Second part: `Rows 11–20 of 25.` (en dash), `Row 21 of 21.` for a single row, or `No matching rows.` An unsaved new row is not counted.

**Narrow screen:** the table scrolls sideways in its own container and the page itself does not (`Table.ScrollContainer`, `type="native"`). No columns are hidden.

**Build notes:**

- Table options: `getRowId` (the person's ID), `enableMultiSort: false`, `sortDescFirst: false`. Give each column its `filterFn` and `sortFn` directly: `filterFn_includesString` / `filterFn_equalsString`, `sortFn_text` / `sortFn_basic`.
- Don't register the pagination feature. The page keeps its own page number, limits it to the last page that has rows **while rendering**, and slices the filtered and sorted rows. Then no render ever shows an empty page, and there is nothing to switch off.
- A form can't wrap a `tr`. Put an empty `<form noValidate>` outside the table and link the inputs and "Save" to it with the `form` attribute. Enter then saves natively, and Enter on "Cancel" still cancels; a key handler on the row would save there. Escape is a `keydown` handler on the row that ignores `isComposing`.
- The next ID lives in the component, not in the module: a module counter would survive leaving the page.
- Focus is moved in an effect after the render: at the moment of the click the target is still disabled or not there.
- `minWidth` 940 with narrow ID and Age columns. At 1000, "Cancel" was cut off at a 1280 px viewport.

**PLAYGROUND-CHALLENGEs:**

- Delete asks in a native `window.confirm`: trains `page.on('dialog')`. Playwright dismisses dialogs by default, so without a handler the delete silently doesn't happen. Page design: many real sites still use it, and Dialog covers the custom kind.
- Two people are called Ann Lee, and "Edit Ann Lee, ID 2" is inside "Edit Ann Lee, ID 21": trains `exact: true` and telling rows apart by ID. Page design: people do share names, and only the ID is unique.
- "First name" is inside "Filter by first name", so a non-exact label finds two inputs during an edit: trains `exact: true` or scoping to the row. Page design: a filter's label has to name its column.
- Short header names are inside other buttons' names: "ID" in every "Edit …, ID 2", "Age" in "Page 1" and "Next page". Trains `exact: true` or scoping to the column header. Page design: the header button is named like its column.
- During an edit everything else is disabled: trains `toBeDisabled` and finishing one step before the next; `click()` on a disabled button waits until its timeout. Page design: only one row is edited at a time.

**Verified:**

- Library defaults: numbers sort descending first. Shift+click sorts by a second column too. Row ids come from the row index. Any data change goes back to page 1; with `autoResetPageIndex: false`, deleting the only row of page 3 leaves an empty page 3, and filtering from page 2 shows no rows although one matches.
- Mantine's Pagination gives the previous and next buttons no name; `getControlProps` and `getItemProps` add them.
- Without the page's own focus step, focus is on `body` after edit, save, cancel and delete, and after "Next page" onto the last page (the focused button becomes disabled). After "Add person" it is on that disabled button. With the step, every row of the focus table holds.
- Enter and Space on "Edit" and "Add person" open the row without saving it or typing into it. Enter on "Save" saves once and doesn't press the "Edit" button that gets focus. Enter on "Cancel" cancels.
- Every value listed for `rejects invalid values` and `accepts the limits` below gives the error or acceptance stated.
- Every status text in the tables above, and IDs 26, then 27 after deleting 26.
- After load, a run of filter, page, sort, edit, failed save, cancel and delete starts no `setTimeout`, `setInterval` or `requestAnimationFrame`. The only CSS transitions are the look of a button's content and an input's border colour. Filtering works on a paused clock.
- At 390 px the document is 390 px wide and the container scrolls (350 of 940 px), also with the mouse wheel; "Edit" there scrolls "First name" into view. At 1280 px the table fits, also during an edit.
- `window` at module level fails the build in the `route-pages` step.

**Tests** (`tests/e2e/smart-table.spec.ts`). Helpers: `ids()`, the ID column of the table body in order, and the status text. "Rows" below means the full list of IDs:

- `shows the first page` — rows 1–10, all six cells of ID 2, "Rows 1–10 of 25."; the "Age" button is inside the "Age" column header; all six `aria-sort` are `none`.
- `pages` — Next, Next, "Page 1", "Page 2", Previous: rows, status and `aria-current` each time; Previous disabled on page 1, Next on page 3.
- `focus after a page change` — stays on "Next page" on page 2; on page 3 it is on "Page 3"; Previous back to page 1 → "Page 1"; the same by keyboard.
- `filters each column` — "ANN" in first name → 2, 21; "HA" in last name → 1; "ANN.LEE" in username → 2, 21, and "EXAMPLE" there → no rows; "LEE@" in e-mail → only 2; ID "2" → only 2; age "34" → 1, 22; age "3" and ID "02" → no rows.
- `filters combine and ignore outer spaces` — age 34 plus last name "ha" → 1; " ann " → 2, 21. Clearing them brings all rows back.
- `a filter goes to page 1` — from page 3, first name "ann" → 2, 21 and "Page 1" current. Then clear it: rows 1–10.
- `no matches` — the row "No matching rows", the status, only "Page 1", both arrow buttons disabled.
- `filters without a delay` — paused clock, no `runFor`: type, then the rows. A debounced page never gets there.
- `sorts in three steps` — for Age, ID and First name. Age: first page `24,11,20,7,14,2,4,18,10,1`, then `23,17,12,25,5,15,8,21,19,9`, then 1–10; `aria-sort` of all six headers and the status each time; focus stays on the header button. 2 comes before 4, a tie, in the ascending list; with the filter "28" also in the descending one.
- `sorts the other text columns` — ascending, first page: last name `20,9,24,3,16,25,4,12,13,1`; username `2,21,19,10,12,7,5,23,8,11`; e-mail `21,2,19,10,12,7,5,23,8,11` (21 first, because "2" sorts before "@"). First name starts with 18 instead.
- `the status forgets the sort` — sort by age, "Next page": "Rows 11–20 of 25."; sort again, then last name filter "e": "Rows 1–10 of 12." In both cases no "Sorted by" is left, and `aria-sort` still shows the sort.
- `sorting goes to page 1`; `only one column is sorted` — with a plain click and with Shift+click: the first header is `none` again.
- `sorting applies to filtered rows on all pages` — sort by age from page 2: the first page holds the lowest ages of all 25.
- `edits a row` — by "Save", by Enter in the first input and by Enter in the last; spaces trimmed; all cells, the button names and the status changed; other rows unchanged; focus on the row's "Edit".
- `starts an edit with the row's values` — every input's value; no input for the ID; focus on "First name".
- `disables everything else` — while editing and while adding: each filter, header button, page button, "Add person" and every other row's buttons are disabled; after Cancel all are enabled again (the arrow buttons as before).
- `cancel changes nothing` — change every input, then Escape, Escape on "Save", "Cancel", Enter on "Cancel": rows and all cells as before; the next "Edit" shows the saved values, not the cancelled ones.
- `rejects invalid values` — each against its exact error, focus on the first invalid input, and still in edit mode. Names: empty, spaces, 41 characters. Username: empty, "ab", 21 characters, "a b", "é12", "ANN.LEE2" on ID 2. E-mail: empty, "a", "a@b", "a@b.", "a@.c", "a@b..c", "a b@c.de", "a@b@c.de", 61 characters. Age: empty, 17, 100, 30.5, 030, 1e1, -20, "abc". Then Cancel: nothing was saved.
- `shows all errors at once, and each goes away on its own` — while editing, empty all five: five errors; edit one: four are left.
- `validates a new person too` — "Add person", Save at once: five errors, focus on "First name". Fill in valid values, but the username "ANN.LEE": only "This username is already taken", focus on "Username", still open. Cancel: rows 1–10 of 25.
- `accepts the limits` — names of 1 and 40 characters; usernames of 3 and 20, "A-b_c.1"; e-mail of 60; ages 18, 99 and " 30 ". Each is saved and shown.
- `keeps its own username` — saving ID 2 unchanged, and with "ANN.LEE", gives no "already taken".
- `an edit that moves the row to another page` — sort by first name, rename ID 18 "Alice" to "Zed": first page `2,21,19,10,12,7,5,23,8,11`, the status with "It is now on page 3.", focus on "Edit Ann Lee, ID 2"; ID 18 is on page 3.
- `an edit keeps page 2 and moves the row within it` — sort by age, page 2 (`22,16,6,13,3,9,19,21,8,15`), set ID 13's age to 50: `22,16,6,3,9,19,13,21,8,15`, "Page 2" current, Age still `ascending`, "Saved Liam Glen, ID 13. Rows 11–20 of 25.", focus on "Edit Liam Glen, ID 13". A page that goes to page 1 on every data change fails here.
- `an edit that no longer matches` — last name filter "lee": rename ID 2, then ID 21. Status and focus: first "Edit Ann Lee, ID 21", then "Add person". Clear the filter: both have the new name.
- `adds a person` — with a filter, a sort and page 2 active: the draft row is first and the page's rows are still below it; Enter saves: rows `26,1,…,9`, all filters empty, all `aria-sort` `none`, "Page 1", status, focus. Again with a filter that matches nothing: "No matching rows" stands below the draft row.
- `cancelling a new row` — by Escape and by "Cancel", with a sort active: filters, sorting, page and rows as before, the status only "Rows …"; focus on "Add person"; the next saved person still gets ID 26.
- `an ID is never used again` — add 26, delete it, add → 27. A page that uses "highest + 1" gives 26.
- `deletes a row` — accept: dialog type `confirm` and its exact text; rows, "of 24", status; focus on "Delete" of the next row, now at the same place. With a filter and a sort: both stay.
- `a declined delete changes nothing` — with a handler that records the type and text, then dismisses: one dialog, rows and status unchanged, focus on the same "Delete"; by mouse and by keyboard.
- `focus after deleting` — the last row of page 1 → the row that moves up into its place; the last row of all → the one before it; the only match of a filter → "Add person", "No matching rows."
- `deleting the only row of the last page` — delete IDs 22–25, then 21: rows 11–20, "Page 2" current, no "Page 3", focus on "Delete Zoe Ash, ID 20".
- `narrow screen` — 390 px: the document is not wider than the window; "Delete Mia Hart, ID 1" is not in the viewport; with the pointer on the table, `page.mouse.wheel(700, 0)` brings it in (`toBeInViewport`), and `scrollY` is still 0 ("Resting pointer" in `test-writer.md`). `scrollIntoViewIfNeeded` would also work in a container the user can't scroll. Then edit and save ID 1.
- `resets after leaving the page` — in this order, because adding clears filters and sorting: add a person (26), delete ID 1, e-mail filter "a", sort by age, page 2. Assert this state ("Rows 11–20 of 25.", the filter's value, Age `ascending`, "Page 2"). Go to Tree Grid through the sidebar, wait for its `h1`, and back: rows 1–10, so with ID 1 and without 26, empty filters, all `aria-sort` `none`, "Page 1"; a new person gets ID 26 again.

### Task 2: Tree Grid (`tables/tree-grid`) (needs P1 merged)

**Data** (18 items, in this order; a folder's "Items" is the number of its direct children):

```
Pictures/                 Garden.jpg (Image, 850 KB)
  Holidays/               Mountains.jpg (Image, 3.1 MB), Beach.jpg (Image, 1.2 MB)
Documents/
  Reports/                Spring report.pdf (PDF, 2.4 MB), Budget.xlsx (Spreadsheet, 96 KB), Autumn report.pdf (PDF, 980 KB)
  Drafts/                 (empty)
  Letters/                Thank-you letter.txt (Text, 4 KB)
  Packing list.txt        (Text, 12 KB)
Notes.txt                 (Text, 3 KB)
Music/                    Rain sounds.mp3 (Audio, 5.4 MB)
Annual report.pdf         (PDF, 1.5 MB)
```

In "Pictures", Garden.jpg comes before Holidays.

**Controls:**

- Text input "Search by name".
- Table "Files", `role="treegrid"` on the `<table>`. Headers Name, Size, Kind, Items, with `aria-sort` and buttons as on Smart Table. Folders have Kind "Folder" and Size "—"; files have Items "—"; the empty folder has "0".
- Rows: `aria-level` (from 1), `aria-posinset` and `aria-setsize` among the siblings shown now, `aria-expanded` only on folders that can expand. Not on files, not on "Drafts".
- Each folder that can expand has a button "Expand Reports" / "Collapse Reports" in its Name cell. "Drafts" and files have none.
- All folders start collapsed. Rows inside a collapsed folder are not in the DOM. A folder inside a collapsed folder keeps its own state.

**Keyboard** (APG treegrid, rows only: cells don't take focus). The same keys do the same on the row and on its button:

| Key          | Effect                                                                             |
| ------------ | ---------------------------------------------------------------------------------- |
| Down, Up     | focus on the next / previous visible row; nothing at the ends                      |
| Home, End    | first / last visible row; also with Ctrl                                           |
| Right        | expands a collapsed folder, focus stays; otherwise nothing                         |
| Left         | collapses an expanded folder, focus stays; otherwise nothing                       |
| Tab          | one stop on the current row, one on its button if it has one; then out of the grid |
| Enter, Space | on the button: toggle, focus stays. On a row: no toggle                            |

- The arrow keys, Home and End, on a row or its button, never scroll the page, also when they do nothing. Space on a row is left to the browser, which scrolls. Any other combination with Ctrl, Alt, Shift or Meta is left to the browser: Alt+Left and Cmd+Left mean "back".
- The current row is the one last focused or toggled, "Pictures" at first. If it is no longer visible, its nearest visible ancestor is current, else the first row.
- Clicking a row focuses it and doesn't toggle it. Clicking a folder's button toggles it and keeps focus on the button, also when that removes the row that had focus.

**Search:** applied on every keystroke, trimmed, "contains", ignoring case, on names only.

- Shown: every match, all its ancestors, and everything inside a matching folder. Every ancestor of a match is expanded. A matching folder with no match inside is shown collapsed and can be expanded.
- The user can expand and collapse during a search. A changed search text sets the expansion anew; outer spaces don't count as a change.
- Clearing the search brings back the expansion from before it.
- No matches: one row "No matching items", without a level and not focusable.

**Sorting:** among siblings; children stay under their parent. Same three steps as Smart Table. Size sorts by the number, not the text. "—" comes last in both directions; ties keep the data order. Expansion, search and the current row stay; focus stays on the header button.

**Status line:** after a sort, `Sorted by Size, ascending.` / `… descending.` / `Not sorted.`, until the search text is next edited. Then `18 items in total.`, or during a search `1 matching item.` / `4 matching items.` / `No matching items.`, counting matches only, not their ancestors or contents. Expanding changes nothing here: `aria-expanded` tells it.

**Narrow screen:** as Smart Table, `minWidth` 560.

**Build notes:**

- Table options: `getRowId`, `getSubRows`, `enableMultiSort: false`, `sortDescFirst: false`, and `sortUndefined: 'last'` on Size and Items, which are `undefined`, not 0 or "—", where there is nothing.
- Search: `filterFromLeafRows: true` with a custom `filterFn` on the name that also accepts a row if any of `row.getParentRows()` matches. This gives matches, ancestors and the contents of matching folders in one pass. The filter doesn't expand anything: the page works out which folders contain a match.
- Two expansion states, normal and search; the table gets the one in use. Nothing then has to be saved or restored.
- `data` must be one constant array. If the search built a new `data` array instead, the library's default would reset the expansion.
- `aria-posinset` and `aria-setsize` come from the filtered and sorted siblings, not from the original data.

**PLAYGROUND-CHALLENGEs:**

- Rows in a collapsed folder are not in the DOM: trains expanding first and checking absence with `toHaveCount(0)`. Page design: usual for large trees.
- Structure is only in `aria-level` and `aria-expanded`, not in nested elements: trains `getByRole('row', { level, expanded })`. Page design: this is how a treegrid is built.
- Cells are "gridcell", not "cell": trains reading the accessibility tree. Page design: it follows from the role.
- A folder's Name cell and row are named with the button too ("Expand Pictures Pictures"), and that changes on expanding: trains re-locating after a state change and filtering by text. Page design: the button belongs in the Name cell, and its name has to say what it does now.
- Only one row is in the Tab order: trains arrow-key navigation. Page design: the APG pattern.

**Verified:**

- Default filter: "beach" finds nothing, because its folder doesn't match. With `filterFromLeafRows` its ancestors are kept but stay collapsed, and "reports" shows the folder without its children even with everything expanded. The custom `filterFn` above fixes both.
- A new `data` array with the same content empties the expansion state. A second column sorts with Shift+click by default.
- `getByRole('row', { level })` and `{ expanded }` find the rows; cells are found as "gridcell", 0 as "cell". A folder's Name cell is "Expand Pictures Pictures", a file's is "Garden.jpg".
- All keys in the table as described, with all six folders opened by keyboard only. `defaultPrevented` is `true` for each arrow, Home and End, also at the ends, and `false` for Cmd+Down, Alt+Left, Page Down and letters.
- Tab from the "Items" header button: current row, its button, out of the grid. Shift+Tab from the button goes to the row.
- Collapsing "Documents" by mouse while a file inside "Reports" has focus: focus on "Expand Documents", which is the current row; expanding it again shows "Reports" still expanded.
- With "Drafts" current, searching "beach" and clearing it makes "Drafts" current again. With "Spring report.pdf" current in a search, clearing it with "Reports" collapsed makes "Reports" current.
- All orders and search results listed under "Tests".
- After load, search, expand, arrow keys and sort start no timer. Search works on a paused clock. At 390 px the document is not wider than the window and the container scrolls (350 of 560 px).

**Tests** (`tests/e2e/tree-grid.spec.ts`). Helper `expectTree([...])`: every body row in order, each with its name, `aria-level`, `aria-posinset`, `aria-setsize` and `aria-expanded` (or that it has none). Names are read from the Name cell's text without the button:

- `starts collapsed` — the five top-level rows with all cells; "Garden.jpg" has count 0; 18 items.
- `expands and collapses with the button` — all three levels; the button's name changes and it keeps focus; collapsed rows have count 0, also in a CSS or `includeHidden` count.
- `a nested folder keeps its state` — expand Documents and Reports, collapse and expand Documents: Reports is still open.
- `the empty folder and files can't expand` — no `aria-expanded`, no button (`includeHidden`), "0" and "—" in Items; Right on "Drafts" changes nothing.
- `Tab order` — from the "Items" header button: "Pictures" row, "Expand Pictures", then out of the grid; exactly one row has `tabindex="0"`. After End ("Annual report.pdf"): one stop only. Shift+Tab from the button → its row.
- `Down, Up, Home, End` — walk all visible rows of a partly expanded tree with Down, asserting focus on each row, then Up; at both ends focus stays; Control+Home and Control+End.
- `Right and Left` — on a collapsed folder, an expanded one and a file: expansion as described, focus stays on the row every time.
- `keys work on the button` — Down and Up go from the button to the next and previous row; Right and Left toggle and the button keeps focus; Enter and Space toggle.
- `every folder can be opened by keyboard only` — from the search field, open all six folders that can expand; all 18 rows are shown.
- `Enter and Space on a row don't toggle it`.
- `keys don't scroll the page` — a `keydown` listener on `window` records `defaultPrevented`: `true` for each arrow, Home and End, on a row and on a button, also where the key does nothing (Up on the first row, Down on the last, Right and Left on a file); `false` for Alt+ArrowLeft. Dispatch that last one with `dispatchEvent`: a real press may go back.
- `clicking a row` — focuses it, it is the one with `tabindex="0"`, and nothing expands.
- `collapsing removes the focused row` — focus on "Spring report.pdf" by keyboard, click "Collapse Documents": focus on "Expand Documents", and that row has `tabindex="0"`.
- `search finds a nested file` — "beach": Pictures (1 of 1) › Holidays (1 of 1) › Beach.jpg, both expanded; no Garden.jpg or Mountains.jpg; "1 matching item."
- `search finds a folder` — "holidays": Pictures expanded, Holidays collapsed; expand it: both files, 1 and 2 of 2.
- `a matching folder keeps its other children` — "report" and "REPORT": Documents › Reports › Spring report.pdf, Budget.xlsx, Autumn report.pdf; then Annual report.pdf; "4 matching items."
- `search does not look at other columns` — "folder", "MB" and "Spreadsheet" → no matching items.
- `expand and collapse during a search` — collapse Pictures in "beach": only Pictures is left; add an outer space: still collapsed; change the text to "beach.": expanded again.
- `clearing the search restores the expansion` — before: Documents open, Pictures closed; search "beach", collapse Pictures, clear: exactly the tree from before. Only spaces count as cleared.
- `the current row after a search` — both cases from "Verified", checked by pressing Tab into the grid. During the search, Tab goes to the first row.
- `no matches` — the row "No matching items", no row with `tabindex="0"`, status; Tab from "Items" leaves the grid. Clearing brings the tree back.
- `searches without a delay` — paused clock, no `runFor`.
- `sorts siblings in three steps` — with Documents and Reports open, full tree, `aria-sort` of all four headers and status each time:
  - Name ascending: Annual report.pdf, Documents (Drafts, Letters, Packing list.txt, Reports (Autumn, Budget, Spring)), Music, Notes.txt, Pictures; descending: the reverse at every level; then the data order.
  - Size ascending: Notes.txt, Annual report.pdf, Pictures, Documents (Packing list.txt, Reports (Budget, Autumn, Spring), Drafts, Letters), Music; descending: Annual report.pdf, Notes.txt, Pictures, Documents (Packing list.txt, Reports (Spring, Autumn, Budget), Drafts, Letters), Music. Sorted as text, "96 KB" would come after "2.4 MB".
  - Items ascending: Music, Pictures, Documents (Drafts, Letters, Reports, Packing list.txt), Notes.txt, Annual report.pdf; descending: Documents (Reports, Letters, Drafts, Packing list.txt), Pictures, Music, then the same two files. Inside Reports both ways: Spring, Budget, Autumn.
  - Kind ascending: Pictures, Documents (Reports (Spring, Autumn, Budget), Drafts, Letters, Packing list.txt), Music, Annual report.pdf, Notes.txt; descending: Notes.txt, Annual report.pdf, Pictures, Documents (Packing list.txt, Reports (Budget, Spring, Autumn), Drafts, Letters), Music.
- `only one column is sorted` — also with Shift+click.
- `sorting keeps the expansion, the current row and the search` — with Documents and Reports open, search "report", click the row "Budget.xlsx", sort by name ascending: Annual report.pdf, Documents › Reports › Autumn, Budget, Spring; "Budget.xlsx" is the row with `tabindex="0"`; "Sorted by Name, ascending. 4 matching items." Change the search to "repor": only "4 matching items." Clear it: still sorted, expansion from before, "18 items in total.", and "Budget.xlsx" is still the current row.
- `narrow screen` — as Smart Table, with the "Items" header brought in by the wheel and the same `scrollY` check; expand a folder there.
- `resets after leaving the page` — expand, sort, search; leave through the sidebar, wait for the other `h1`, and back: the start state.

---

## Order

One session at a time (design doc section 10): **P1 → Smart Table → Tree Grid.** Each starts from the latest `main` after the previous PR is merged.

Smart Table goes first: it proves the library in the real build, and Tree Grid reuses its header buttons, three-step sorting and status line, written again in its own folder (rule 10).

Rules-keeper does not edit `CLAUDE.md` inside page branches: proposed rules go in each PR's "Proposed new rules", and one rules task after the phase applies them.

## Decisions

The owner's proposals of 2026-12-24 are all kept; no prototype showed one to be wrong. Open points, written into the tasks as recommended, for the owner to confirm:

1. **Usernames must be unique, ignoring case; e-mail addresses need not be.** Recommended: it gives testers one check that depends on other rows. Alternative: no uniqueness.
2. **An edited row that leaves the view:** the page stays, focus goes to the row now in its place, and the status says where the row went. Recommended: it follows from "saving keeps the page". Alternative: go to the row's new page, which isn't possible when it no longer matches.
3. **Tree Grid focuses rows, not cells.** The APG pattern also moves focus into cells: there, Right on an expanded row goes to its first cell. Here it does nothing. Recommended: the only control in a row is its button, which Tab reaches. Cost: narrower than the full pattern, so the code comment must say so.
4. **Left on a file or a collapsed folder does nothing**, as in the APG treegrid. Recommended. Alternative: go to the parent folder, as in the APG tree view; handier, but a different pattern.
5. **Changing the search text resets what the user expanded or collapsed during the search.** Recommended: a new match is then never hidden. Alternative: keep it, and a match can be hidden in a folder collapsed earlier.
6. **"—" sorts last in both directions** (folders by size, files by items). Recommended: blanks never push values away. Alternative: exact reverse order.
7. **Smart Table slices its pages itself** instead of using the library's pagination. Recommended: fewer moving parts, see "Build notes". Filtering and sorting still come from the library.

## Done when

- [ ] P1 and two page PRs merged, CI green, both pages live on the site.
- [ ] No Tables page still renders "Coming soon".
- [ ] Phase 4 is marked done in design doc section 11.
