# Known gaps

What the owner knows about and accepted as it is. **These are not findings for a reviewer or test-writer.** A gap that gets fixed is removed from this list.

## Whole site

- CI runs the tests only in Chromium.
- A tall text area can stay partly below the window's edge when it is reached with Tab ("Message" on Form Layouts at 1280x720).
- No test checks that the first Shift+Tab lands on the page's last control.

## Exercises

- `check:tests` checks the pages, spec files and test names in [`docs/exercises.md`](exercises.md), but not the text that a task or hint quotes from a page. That text can go stale when the page changes.

## Layout

- Focus drops to `body` when a desktop window is narrowed while a menu link has focus.
- Back with the mobile menu open was checked only by hand.
- With a wide font (DejaVu Sans, Verdana) the site name and the description both wrap at about 320 to 387 px, and the text leaves the 60 px header by up to about 5 px.
- The description's dimmed colour has a contrast of 3.32:1 in the light theme and 4.04:1 in the dark one, below the 4.5:1 of WCAG AA. The same dimmed colour is used on other pages too.

## Dashboard

- A screen reader user is not told how many events a search finds, and has to go to the count to read it.
- A background tab gets fewer events: browsers slow its timers down, and the page doesn't catch up.
- Touch is not tested.

## Datepicker

- No test would notice a switch from our own mark on today back to Mantine's `highlightToday`.
- Holding Enter on an arrow that becomes disabled carries on into "Choose month" and further, and could end up picking a day.
- When today is the last day of a month and the next month starts on a Monday (for example 28 February 2027), today is not in the "Appointment date" grid, so it is not marked there.

## Window

- Raising a window by a click on something that takes no focus, such as the disabled "Send", is not tested.
- Reopening a window that was closed from full screen is not tested.
- Tab reaches page buttons hidden behind a full screen window, because focus is not trapped.
- At 375 px wide the two windows overlap, and the feedback window covers its own "Open ..." button.

## Toastr

- Focus is lost when a toast closes by its timer while its "Close toast" has focus.
- Toasts can cover parts of the header (top positions) and of the sidebar (left positions) while they are shown.
- Phone sizes are not tested. At 390x844 two bottom toasts cover "Show toast" and "Clear all" until they close.

## Drag & Drop

- Touch and a mouse drag in the stacked layout are not tested.
- Holding Space drops the task again at once. This is not tested.
- With stacked columns the card can be off-screen during a keyboard drag.
- Resizing the window cancels a keyboard drag.

## File Download

- No test checks that Enter with an invalid value downloads nothing.
- No test covers a 404 on the PDF library, only an aborted request.
- No message appears if jsPDF loads but fails while making the file.

## Charts

- A sighted keyboard user can't read exact values: the tooltip needs a pointer, and the description with the same values is visually hidden.
- A double-click on "Try again" can send two requests, if the first one fails between the clicks.
- The page often loses its scroll position on Back.
- No test covers a 404 on the chart file, only an aborted request.

## Auth

- Login, Register, Reset Password: while the form is shown, the typed password is in the input's `value` attribute, so `page.content()` contains it.
- All four pages: a screen reader user whose focus is in the header or the menu is not told about a result, nor about a taken email on Register.
- Login: in a very low window the "wrong email or password" alert can be out of view, because focus goes to the password.
- Login: two open tabs don't tell each other about signing in or out.

## Agent guards

- The guards catch slips and are not a sandbox. Their known limits are in the comments at the top of [`guard-blind.mjs`](../.claude/hooks/guard-blind.mjs) and [`guard-tests.mjs`](../.claude/hooks/guard-tests.mjs).
