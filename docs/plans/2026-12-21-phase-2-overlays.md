# Phase 2 — Overlays Implementation Plan

> **For agentic workers:** each page task runs the CLAUDE.md workflow (page-builder → test-writer → testability round → reviewer → PR → rules-keeper). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the five Overlays placeholders (Dialog, Window, Popover, Toastr, Tooltip) with real playground pages, each with its own e2e spec. Wave 1 ran in parallel worktrees; that proved impractical while agents need manual approvals, so for now we run one session at a time (see Order). _Note, 2026-12-29: parallel work was dropped for good, see section 15 of the design document._

**Architecture:** Each page lives only in `src/pages/overlays/<page>/index.tsx` (helper components in the same folder) and is tested only in `tests/e2e/<page>.spec.ts`. Routes already exist in `src/routes.tsx`, and `shell.spec.ts` checks only h1 and URL, so no page task touches either. Two small infra tasks come first: a per-worktree test port, and the `@mantine/notifications` dependency for Toastr.

**Tech Stack:** React, Mantine 9.9 (`Modal`, `Popover`, `HoverCard`, `Tooltip`, `Paper`, `Portal`; `@mantine/notifications` for Toastr), Playwright.

**Spec:** `docs/specs/2026-12-16-ui-automation-playground-design.md` (section 5 Overlays rows, section 10 parallel work, section 11 phase 2).

## Global Constraints

- One task = one branch = one PR (plus its own worktree in parallel runs); never commit to `main`.
- A page task changes only `src/pages/overlays/<page>/` and `tests/e2e/<page>.spec.ts` (rule 10).
- `h1` equals the menu title: "Dialog", "Window", "Popover", "Toastr", "Tooltip" (rule 2).
- No `data-testid` (rule 3); roles, labels, visible text only. Mantine close buttons (×) have no accessible name by default: every one gets `aria-label` through `closeButtonProps`, and no button name in an overlay contains the name of another button visible there at the same time (case-insensitive), unless marked as a PLAYGROUND-CHALLENGE.
- Every intentional difficulty: `// PLAYGROUND-CHALLENGE: <what it trains>` plus, per rule 4, either "page design" and why, or (library quirk) why it was not fixed. The challenges below are all page design or our own behaviour; a library quirk found while building is fixed if it can be, otherwise marked with its reason and listed in the PR.
- Mantine first (rule 11); the only new dependency in this phase is `@mantine/notifications` (design doc section 6 lists Mantine notifications).
- Sample data invented (rule 12). UI text in English (rule 6).
- Tests: no `waitForTimeout` (rule 8). Every "still open" / "nothing happened" assertion on timed behaviour, and every "not yet" check before a delay ends, follows "Timed checks (rule 8)" in `.claude/agents/test-writer.md`: `install({ time: T })` before `goto`, `pauseAt(T + 60_000)` right after `goto`. Stays-open / stays-closed / did-nothing checks `runFor` the shown value plus 1000 (at least 1000) before the assertion; "not yet" checks follow the exception there (no margin, then advance past the delay and assert the event). With the clock paused, a user's open or close is followed by `runFor(1000)`, a timed one by the shown value plus 1000, before its `toBeVisible` / `toBeHidden`. Where a timed open or close is a chain (delay, re-render, transition), one `runFor` is not enough: "Two-step opens and closes" in the same file wins over any single `runFor` in the tests below.
- Positions are asserted with `boundingBox()` relative to the trigger (or viewport for toasts), at the default 1280×720 viewport; layouts leave room on every side so nothing flips.
- Done = `lint`, `typecheck`, `check:tests`, `test:e2e` pass locally (rule 9).

## Review Focus

1. Parallel sessions sharing port 4173 make one session's tests run against another session's build (`reuseExistingServer` is true locally) → Task P1.
2. A "still open" or "click does nothing" check made during an exit transition passes even when the overlay is closing → fake clock in Dialog, Popover, Toastr, Tooltip tests (Global Constraints).
3. Overlays are portalled outside `main`: tests reach them by role and name from `page`, never scoped to `main`.
4. Several overlays open at once (two windows, several toasts) must each be reachable by name, not only by `nth` → Window and Toastr specs.

---

## Prerequisites (infra, rule 14: main session makes the change → test-writer only if a testability change is listed → reviewer → PR)

### Task P1: Per-worktree test port

**Files:** `playwright.config.ts`, `.claude/agents/test-writer.md`, `.claude/agents/reviewer.md`, `CLAUDE.md` (Commands table only, not Rules).

- [x] `playwright.config.ts`: port from `E2E_PORT`; unset or empty → 4173; set but not an integer 1024–65535 → throws (owner-approved, so a typo can't silently fall back to another worktree's 4173). `serve-pages` already takes `--port`.
- [x] test-writer: step 0 reads `$E2E_PORT` (default 4173) in Bash; the serve command (step 1) and the browser URL (step 2) use that number, since the browser tools don't expand variables; it stops its background server when done.
- [x] reviewer: run the throwaway rule-13 copy with `CI=1 E2E_PORT=<session port + 100>`, so it never collides with the session's own server.
- [x] Each parallel session uses its own port (4173, 4174, 4175), set at launch: `E2E_PORT=4174 claude` in that worktree; the agents it starts inherit it. The CLAUDE.md Commands row for `test:e2e` says so.
- [x] No testability change → no test-writer step. Verify: `E2E_PORT=4174 npm run test:e2e` passes while another server is up on 4173.

### Task P2: `@mantine/notifications` dependency

**Files:** `package.json`, `package-lock.json`.

- [x] `npm install @mantine/notifications@9.9.1` (its peer dependency requires exactly `@mantine/core` 9.9.1); saved as `^9.9.1`, like core.
- [x] Nothing else: the Toastr page imports the styles and renders its own `<Notifications />` (Task 4), so `main.tsx` stays untouched. Corrected in Task 4 (PR #21): this alone does not clear toasts on navigation. The store is global and nothing clears it on unmount, so shown and queued toasts would come back on return; the page calls `notifications.clean()` when it unmounts.
- [x] No testability change → no test-writer step. Verify: all four checks green.
- [x] The three open Toastr points are verified (see Task 4, "Verified in P2").

---

## Page tasks

### Task 1: Dialog (`overlays/dialog`) — Mantine `Modal`

**Controls** (one `Card` per section, each with an `h2`):

- "With a component": button "Open contact card" → modal "Contact card" renders a `ContactCard` component (invented name, role, email); footer button "Close".
- "With a template": button "Open release notes" → the same modal shell with JSX children passed in (version heading, 3-item list); button "Got it".
- "Returning a value": button "Enter your name" → modal "Your name" with text input "Name" (autofocused), buttons "Save" and "Cancel". Page shows "Returned: <name>" or "Dialog was cancelled"; Escape and backdrop also count as cancel.
- "Closing rules": "Open dismissible dialog" (Escape, backdrop and × "Close dialog" close it) and "Open locked dialog" (no ×, Escape and backdrop do nothing; only "I understand" closes it).
- Every × that is shown is named "Close dialog". It does collide with a footer "Close" by substring: a non-exact `name: 'Close'` matches both. The Dialog page marks this as a PLAYGROUND-CHALLENGE (trains `{ exact: true }`).

**PLAYGROUND-CHALLENGEs:**

- The locked dialog ignores Escape and backdrop clicks: trains asserting that something stays open. Page design: a must-acknowledge dialog is a common real pattern.
- Modals render in a portal at the end of `body`, outside `main`: trains `getByRole('dialog', { name })` from `page` instead of scoping to the page section. Page design: Mantine default, kept because real apps do the same.
- Opening and closing animate (default transition): trains web-first `toBeVisible` / `toBeHidden` instead of instant checks. Page design: kept because real modals animate.
- The backdrop covers the page: clicking a page button while a dialog is open is intercepted; closing by backdrop needs a click outside the dialog box (`page.mouse.click` on a corner). Page design.

**Tests** (`tests/e2e/dialog.spec.ts`):

- `contact card dialog shows the component and closes` — dialog "Contact card" visible with its fields; "Close" → hidden.
- `release notes dialog shows the template content` — heading and 3 list items; "Got it" → hidden.
- `name dialog returns the typed value` — "Name" is focused on open; type, "Save" → "Returned: <name>".
- `name dialog reports cancel` — for each of "Cancel", Escape, backdrop click → "Dialog was cancelled".
- `dismissible dialog closes by Escape, backdrop and "Close dialog"` — three cases.
- `locked dialog stays open on Escape and backdrop` — paused clock; open, `runFor(1000)`; Escape, `runFor(1000)` → still visible; same for backdrop; "I understand", `runFor(1000)` → hidden.

### Task 2: Window (`overlays/window`) — built from Mantine `Paper` + `Portal` (Mantine has no window component)

**Controls:**

- Button "Open feedback window" → non-modal window "Send feedback" (`role="dialog"`, `aria-modal="false"`, `aria-labelledby` its title) fixed bottom-right, with inputs "Subject", "Message" and button "Send".
- Button "Open notes window" → second window "Notes" with read-only text, placed left of the first.
- Title bar of each window: icon buttons "Minimize" (becomes "Restore"), "Full screen" (becomes "Exit full screen"), "Close".
- Windows open, close, minimize and restore with no transitions (instant), so Window checks are untimed under rule 8.
- "Send" closes the window and the page shows "Feedback sent: <subject>". Opening an already open window does nothing.

**PLAYGROUND-CHALLENGEs:**

- Non-modal: the page stays clickable while windows are open, and two windows can be open at once, each with "Minimize" and "Close": trains scoping to `getByRole('dialog', { name: 'Send feedback' })`. Page design.
- A minimized window keeps its body in the DOM, hidden, and keeps what was typed: trains `toBeHidden` vs `not.toBeAttached`, and checking input values after restore. Page design.
- Title-bar buttons change their accessible name after a click ("Minimize" → "Restore"): trains re-locating after a state change. Page design.

**Tests** (`tests/e2e/window.spec.ts`):

- `feedback window does not block the page` — with "Send feedback" open, click "Open notes window" → "Notes" visible.
- `minimize hides the body and keeps typed text` — type subject, "Minimize" → "Subject" hidden but attached, "Restore" visible; "Restore" → subject value kept.
- `full screen fills the viewport and exits` — boundingBox ≈ viewport; "Exit full screen" → back to bottom-right size.
- `send closes the window and reports the subject`.
- `two windows are controlled independently` — minimize "Notes" only; "Send feedback" body still visible; close each by its own "Close".

### Task 3: Popover (`overlays/popover`) — Mantine `Popover` and `HoverCard`

**Controls:**

- "Placement": four buttons "Top", "Right", "Bottom", "Left", each opening a click popover on that side with a short text.
- "On hover": a button-styled anchor "Shipping info" (`Anchor component="button"`, so it is focusable) with a `HoverCard` (open delay 300 ms, close delay 200 ms) containing a button "Delivery terms"; clicking it shows "Opened: Delivery terms" on the page.
- "With a form": button "Edit nickname" → popover with input "Nickname" and button "Save"; the page shows "Nickname: <value>". Outside click or Escape closes without saving.

**PLAYGROUND-CHALLENGEs:**

- Popovers render in a portal, not next to their trigger: trains locating by role and name (`dialog`, named by its trigger) rather than DOM nesting. Page design: Mantine default, kept because real apps do the same.
- The hover card opens after a delay and stays open while the pointer moves from trigger into it: trains `hover()` + web-first assertions, and clicking inside a hover-only overlay. Page design.
- Closing the form popover by outside click or Escape discards the draft: trains asserting that nothing was saved. Page design.

**Tests** (`tests/e2e/popover.spec.ts`):

- `each placement opens on its side` — 4 cases; dropdown boundingBox above / right of / below / left of the trigger.
- `click popover closes on Escape and outside click`.
- `hover card stays open while the pointer is inside it` — paused clock; hover "Shipping info", `runFor(1000)` → visible; hover "Delivery terms", `runFor(1000)` → still visible; click it → "Opened: Delivery terms".
- `hover card closes when the pointer leaves` — paused clock; hover "Shipping info", `runFor(1000)` → visible; move away, `runFor(1000)` → hidden.
- `nickname form saves`.
- `nickname draft is discarded on Escape and outside click` — page text keeps the old value; reopen → input shows the saved value, not the draft.

### Task 4: Toastr (`overlays/toastr`) — `@mantine/notifications` (needs P2 merged)

**Controls** (configurator form + result):

- The page imports `@mantine/notifications/styles.css` and renders its own `<Notifications limit={3} />`.
- Select "Position" (Top left, Top center, Top right, Bottom left, Bottom center, Bottom right; default Top right).
- Radio group "Type" (Info, Success, Warning, Error); each toast's icon has `role="img"` and `aria-label="<type>"`, plus the type's color.
- Inputs "Title", "Message" (prefilled with invented text); number input "Duration (ms)" (default 3000; the page maps 0 to `autoClose: false`, so the toast stays until closed). It sets `hideControls`: Mantine's up/down buttons can't be reached by keyboard, which breaks rule 16; typing and the arrow keys still work.
- Checkboxes "Close on click" and "Show close button" (× named "Close toast").
- Buttons "Show toast" and "Clear all"; text "Toasts shown: N" (counts every "Show toast", not reset by "Clear all").

**PLAYGROUND-CHALLENGEs:**

- Toasts close by themselves after the duration. Hovering any toast pauses all toasts in every position, and leaving restarts each timer at its full duration: trains a fake clock instead of waits, and that `hover()` changes behaviour beyond the hovered element. Page design: Mantine default `pauseResetOnHover="all"`, kept because it is the library's standard behaviour and a less obvious one to test.
- At most 3 toasts are visible per position (`limit` counts each position on its own); the rest queue and appear as others in that position close: trains `toHaveCount` and queue behaviour. Page design.
- Toasts with the same text stack: trains `filter` / `nth` on `getByRole('alert')`. Page design.
- With "Close on click" off, clicking a toast does nothing: trains asserting a non-event. Our own behaviour (Mantine has no click-to-close; `onClick` → `notifications.hide(id)`).

Verified in P2 (`@mantine/notifications` 9.9.1, 2026-12-21; source lines below, and a throwaway browser probe for points 1–3):

- **Position per toast: yes** (`node_modules/@mantine/notifications/esm/notifications.store.mjs`, `getDistributedNotifications`: `item.position || defaultPosition`). `notifications.show({ position })` puts the toast in that position's container; without it, the `<Notifications position>` default applies. The "Position" select sets `position` on each toast.
- **`limit`: per position** (same function: groups by position, then `index < limit` per group). With `limit={2}` and 3 toasts in each of two positions, 4 were visible (2 per position) and 1 per position queued. The queue test keeps all its toasts in one position.
- **Hover pause: all toasts, by default** (`node_modules/@mantine/notifications/esm/Notifications.mjs`: default `pauseResetOnHover: "all"` → `paused: hoveredCount > 0` for every toast; `NotificationContainer.mjs` `handleAutoClose` sets a new full `setTimeout`): hovering one toast paused a toast in another position too. `"notification"` pauses only the hovered one. Leaving restarts the timer at the full duration (a reset, not a resume). Focus does **not** pause in the default layout: the focus/blur handlers exist only when `layout="stacked"` (`NotificationContainer.mjs`, `handleFocusCapture = isStackedLayout ? …`). The page keeps the default layout, so keyboard-only users cannot pause a toast; page-builder may note that as page design.
- Other defaults page-builder should know: exit/enter transition 250 ms (hidden, within rule 8's 1000 ms cap); `autoClose` default 4000 ms (the page always sets its own); `allowDragDismiss` and `allowScrollDismiss` default `true` (a pointer drag, mouse or touch, of more than about 35% of the toast's width or a fast flick, or a horizontal wheel scroll over a toast, dismisses it). page-builder decides whether to keep them; if kept, it is page design per rule 4.
- Layout (corrected in PR #21: with the default 440 px container the three columns span the whole width at 1280×720, so the form can't stay out of all six toast areas): "Position", "Title", "Show toast" and "Clear all" are never covered by up to 3 toasts with the default texts in any one position, and the open "Position" list shows above toasts. Other fields may be covered while toasts are shown. The page uses a 360 px container. The reason to keep these controls clear: a toast that appears under a resting pointer can get `mouseenter` and, with `"all"`, pause every toast, which would break the timing tests.

**Tests** (`tests/e2e/toastr.spec.ts`), paused clock (install before `goto`, `pauseAt` after) in every timing test:

- `shows a toast with the chosen type, title and message`.
- `toast appears in the chosen position` — for each of the 6, poll the toast's boundingBox (`expect.poll` or `toPass`) until it sits in the chosen viewport corner/edge: toasts slide in over a 250 ms CSS transition that runs in real time, not on the fake clock.
- `toast closes after its duration` — duration 1000, paused clock: `runFor(900)` → still visible ("not yet" exception); `runFor(1100)` → hidden.
- `duration 0 keeps the toast` — `runFor(10000)` → still visible.
- `hovering one toast pauses all` — duration 1000, two toasts in different positions (Top left, Bottom right): hover one, `runFor(2000)` → both still visible; move the pointer away, `runFor(2000)` → both hidden.
- `close on click` — on: click, `runFor(1000)` → hidden; off (duration 0): click, `runFor(1000)` → still visible.
- `close button` — shown → "Close toast" closes it; off → no "Close toast" button.
- `only 3 toasts at once per position, the rest queue` — duration 0, all Top right, titles "Toast 1"–"Toast 5": show 5, `runFor(1000)` → count 3, "Toast 4" not visible; close "Toast 1", `runFor(1000)` → "Toast 1" hidden, "Toast 4" visible, count 3.
- `the limit counts each position on its own` — duration 0: 3 toasts Top right and 1 Bottom left → 4 visible.
- `counter counts every shown toast and survives Clear all`.

**Open point, resolved (PR #21):** a toast's timed close is a two-step chain: the duration timer starts the exit, then a second 250 ms timer removes the toast. It has no `aria-expanded`, so the tests wait on its opacity between the steps; see "Two-step opens and closes" in `.claude/agents/test-writer.md`.

### Task 5: Tooltip (`overlays/tooltip`) — Mantine `Tooltip`

**Controls:**

- "Placement": buttons "Top", "Right", "Bottom", "Left" with tooltips on that side.
- "With icon": icon-only button "Help" (`aria-label`) with tooltip "Opens the help center"; a tooltip whose label has an icon plus text "Saved automatically".
- "With delay": button "Slow tooltip" with `openDelay={1000}`, and the visible hint "Opens after 1 s" next to it, so the blind test-writer knows the boundary.
- "Disabled": a disabled button "Delete" wrapped so its tooltip "You need edit rights" still shows on hover.
- All tooltips open on hover and on keyboard focus (`events={{ hover: true, focus: true, touch: false }}`; Mantine's default is hover only, changed for keyboard users).

**PLAYGROUND-CHALLENGEs:**

- Tooltip opens 1 s after hover: trains web-first assertions over waits. Page design.
- Disabled buttons get no pointer events, so the tooltip lives on a wrapper: trains hovering the wrapper (or `hover({ force: true })`) and asserting `toBeDisabled`. Page design.
- An icon-only trigger: trains locating by `aria-label` and reading the tooltip by `getByRole('tooltip')`. Page design.

**Tests** (`tests/e2e/tooltip.spec.ts`):

- `each placement shows its tooltip on its side` — 4 cases with boundingBox.
- `icon button tooltip` — hover "Help" → tooltip text.
- `tooltip also opens on keyboard focus` — Tab to "Help" → tooltip visible.
- `delayed tooltip appears after a delay` — paused clock; hover; `runFor(500)` → not visible ("not yet" exception); `runFor(1500)` → visible.
- `disabled button still explains itself` — button disabled; hover wrapper → tooltip text.

---

## Order and parallel worktrees

**One session at a time for now.** Parallel sessions proved impractical while agents need manual approvals. The worktree and port instructions below stay for later. _Note, 2026-12-29: parallel work was dropped for good, see section 15 of the design document._

All five page tasks touch disjoint files, so they cannot conflict with each other. Constraints: P1 before any parallel run; P2 before Toastr; at most 3 sessions at once (design doc sections 10–11).

1. **Wave 0 — done (main session, sequential, small):** P1, then P2. Both merged.
2. **Wave 1 — done (3 worktrees, `E2E_PORT` 4173/4174/4175):** Dialog, Popover, Tooltip. These use Mantine's own overlay components with no custom code, so they are the safest first parallel run.
3. **Wave 2 — done (one at a time):** Window, then Toastr. Window is custom-built and benefits from Dialog's review findings; Toastr is the only page on the new dependency.

For parallel runs, each worktree starts from the latest `main` and runs `npm ci` first (`node_modules` is per folder).

rules-keeper does not edit `CLAUDE.md` inside page branches during a wave, Wave 2 included (in parallel runs, two branches would both add the same new rule number and conflict): proposed rules go in each PR's "Proposed new rules", and one rules task after the wave applies them.

## Done when

- [x] P1, P2 and five page PRs merged, CI green, the five pages live on the site.
- [x] No Overlays page still renders "Coming soon".
