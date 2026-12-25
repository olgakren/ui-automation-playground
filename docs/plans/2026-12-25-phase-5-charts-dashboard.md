# Phase 5 — Charts + Dashboard Implementation Plan

> **For agentic workers:** each page task runs the CLAUDE.md workflow (page-builder → test-writer → testability round → reviewer → PR → rules-keeper). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Charts and Dashboard placeholders with real playground pages, each with its own e2e spec.

**Architecture:** Each page lives only in its own folder (`src/pages/charts/charts/`, `src/pages/dashboard/dashboard/`, helper files in the same folder) and is tested only in `tests/e2e/charts.spec.ts` or `tests/e2e/dashboard.spec.ts`. Routes already exist. One infra task comes first: the new dependencies.

**Tech Stack:** React, Mantine 9.9 (`Button`, `Switch`, `Slider`, `Tabs`), ECharts 6.1 with `echarts-for-react` 3.1, Playwright.

**Spec:** `docs/specs/2026-12-16-ui-automation-playground-design.md` (section 5 Dashboard and Charts rows, section 6 technology, section 11 phase 5).

**Facts marked "Verified"** were seen on 2026-12-25 and 2026-12-26 in Chromium, on prototypes of both pages in a throwaway copy of the project with the libraries installed. They are not checked in Firefox or Safari.

**Status:** the owner confirmed all 11 points under "Decisions" on 2026-12-26.

## Global Constraints

- One task = one branch = one PR; never commit to `main`.
- A page task changes only its page folder and its own spec (rule 10). `shell.spec.ts` stays as it is, and must pass.
- `h1` equals the menu title: "Charts", "Dashboard" (rule 2).
- No `data-testid` (rule 3); roles, labels, visible text.
- Every intentional difficulty: `// PLAYGROUND-CHALLENGE: <what it trains>` plus, per rule 4, "page design" and why, or (library quirk) why it was not fixed. All are listed in the PR.
- New dependencies in this phase: `echarts` and `echarts-for-react` only (rule 11; design doc section 6 lists them).
- Every enabled control is reachable by keyboard (rule 16). Sample data invented, e-mail addresses at `example.com`, no phone numbers (rule 12). UI text in English (rule 6).
- Pages also run in Node during the build: no `window`, `document` or `location` at module level.
- **Toggle buttons** (the chart buttons, "Pause"): a held Enter counts once (`preventDefault` on a `keydown` with `repeat`), and so does a double-click (ignore a click with `detail > 1`), as on Tree Grid. Focus stays on the button.
- **Clock (rule 8).** "Did nothing" checks run on the paused clock: `install` before `goto`, `pauseAt` after it, `runFor` before the assertion. No test needs the real-timers exception.
- **Images in tests:** no `toHaveScreenshot` and no saved image. Two screenshots taken in the same test are compared, with the pointer moved to 0,0 before each.
- State is React state and resets on leaving the page.
- Done = `lint`, `typecheck`, `check:tests`, `test:e2e` pass locally (rule 9).

## Review Focus

1. The description changes but the drawing doesn't, or a button hides the wrong series → Charts: colours in the SVG, tooltips at coordinates, two screenshots of the pie.
2. A chart file that fails to load takes the whole site down, or "Try again" never asks for it again → Charts: count the requests.
3. A drag or a held key floods the log, or a quick click on the track logs the old temperature → Dashboard: exact number of events and the exact text.
4. "Resume" adds the missed events, or continues the old interval → Dashboard: count at 4,900 ms and 5,000 ms after "Resume".
5. Focus ends up under the site's fixed 60 px header in a low window → Dashboard: compare positions; `toBeInViewport` doesn't notice the header.

---

## Prerequisite (main session makes the change → test-writer only if a testability change is listed → reviewer → PR)

### Task P1: `echarts` and `echarts-for-react` dependencies

**Files:** `package.json`, `package-lock.json`.

- [ ] `npm install echarts@^6.1.0 echarts-for-react@^3.1.0`.
- [ ] Nothing else: no page imports them yet.
- [ ] No testability change → no test-writer step. Verify: all four checks green, and the main bundle in `npm run build` output has the same size as before.

Verified: 6.1.0 and 3.1.0 are the newest versions and install without peer warnings. With no import, the main bundle stays at 837.43 kB.

---

## Page tasks

### Task 1: Charts (`charts`) (needs P1 merged)

**Data** (fixed; colours in this order, see "Colours"):

| Chart (`h2`)          | Kind, renderer | Unit   | Series or slices                                                                                                   |
| --------------------- | -------------- | ------ | ------------------------------------------------------------------------------------------------------------------ |
| Drinks sold per month | line, SVG      | cups   | Jan–Jun. Coffee 420, 390, 360, 310, 280, 240 · Tea 260, 250, 210, 180, 150, 120 · Juice 80, 90, 130, 170, 220, 300 |
| Orders per weekday    | bar, SVG       | orders | Mon–Fri. Eat in 34, 41, 38, 52, 67 · Takeaway 58, 49, 61, 45, 73                                                   |
| Drinks sold in June   | pie, canvas    | cups   | Coffee 240 · Tea 120 · Juice 300 (the June values of the line chart)                                               |

**Controls:**

- One `section` per chart, named by its `h2`.
- In it, above the chart, a `role="group"` named "Show in <chart title>" with one button per series or slice, named like it, `aria-pressed`. All start pressed. A colour square in the button is filled when pressed and only outlined when not, so the state doesn't depend on colour. A button affects only its own chart, also where another chart has a button with the same name.
- The chart: a `div` with `role="img"`, named by the `h2`, 280 px high. ECharts' own legend is off.
- All switched off: the text "Nothing is selected." in the middle of the chart area, in a `role="status"` that is always in the DOM and otherwise empty. The chart keeps its height, so nothing moves.

**Description** of each chart (`aria-describedby`, a visually hidden text), only the shown items, in data order:

- `Line chart, in cups. Coffee: Jan 420, Feb 390, Mar 360, Apr 310, May 280, Jun 240. Tea: …`
- `Bar chart, in orders. Eat in: Mon 34, Tue 41, Wed 38, Thu 52, Fri 67. Takeaway: …`
- `Pie chart, in cups. Coffee: 240. Tea: 120. Juice: 300.`
- all off: `Nothing is selected.`

**Tooltip:** line and bar: the category, and each shown series with its value. Pie: the slice's name and value. After any toggle the tooltip is hidden until the pointer moves again. It needs a pointer; keyboard and screen reader users get the same values from the description.

**Colours** (series / text / grid lines / surface):

| Theme | Series 1, 2, 3                | Text      | Lines     | Surface   |
| ----- | ----------------------------- | --------- | --------- | --------- |
| Light | `#257de0` `#d9480f` `#099268` | `#495057` | `#dee2e6` | `#ffffff` |
| Dark  | `#338ced` `#e76624` `#00a888` | `#c9c9c9` | `#424242` | `#2e2e2e` |

"Surface" is the card's own background; the tooltip and the gaps between pie slices use it. A colour belongs to its series and doesn't move when another one is switched off. The three lines also have different point shapes (circle, square, triangle). A theme change redraws the charts and keeps what is selected.

**Animation:** off. The drawing changes at once.

**Loading:**

| State        | Shown under the `h1`                                                                                                        | Focus                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| First load   | `role="status"`: "Loading charts…"                                                                                          | not moved                                                                |
| Failed       | `role="alert"`: "Could not load the charts. Try again, or reload the page." and the button "Try again"; the status is empty | not moved                                                                |
| Trying again | the alert is gone, "Loading charts…" is back, "Try again" is `aria-disabled` and ignores clicks                             | stays on "Try again"                                                     |
| Loaded       | the three sections                                                                                                          | after "Try again", if it still has focus: the first `h2`. Else not moved |

**Build notes:**

- Put everything that imports `echarts` as a value in one file, `chartLibrary.ts`, and load it with `import('./chartLibrary')` in an effect. Import from `echarts/core`, `/charts`, `/components` and `/renderers` only: `LineChart`, `BarChart`, `PieChart`, `GridComponent`, `LegendComponent`, `TooltipComponent`, `SVGRenderer`, `CanvasRenderer`. The component is `echarts-for-react/lib/core`. Elsewhere use `import type`.
- Not `React.lazy`: see "Verified". Don't keep the promise in a module variable either, or "Try again" gets the old failure.
- `legend: { show: false, selected: { Coffee: true, … } }` switches series and slices.
- Pass `aria-hidden="true"` to the ECharts component inside the `role="img"` element. Otherwise its `<svg>` is a second, nested `img` with all axis labels as its name.
- Pie: `radius: '58%'`, `labelLine: { length: 8, length2: 8 }`, `showEmptyCircle: false`. Tooltip: `transitionDuration: 0`, `confine: true`.
- Hide the tooltip after a toggle with `dispatchAction({ type: 'hideTip' })` on the instance.
- `opts` (the renderer) must be a stable object, and the theme goes into `option`, not into the component's `theme`: a changed `theme` or `opts` destroys the chart and builds a new one.
- Width: `autoResize={false}`, and a `ResizeObserver` of the page's own on the `role="img"` element. When the instance's width differs from the element's, it calls `resize({ width: 'auto', height: 'auto' })`; without the arguments the chart keeps its old width. The library's own resizing misses an early change, see "Verified".

**PLAYGROUND-CHALLENGEs:**

- The pie is a canvas: there are no elements to locate. Trains reading the accessible description, hovering at coordinates and comparing two screenshots. Page design: many real charts are canvases, and the other two charts cover SVG.
- "Coffee", "Tea" and "Juice" are buttons in two charts: trains scoping to the named group. Page design: both charts show the same drinks.
- The tooltip exists only while the pointer is over the right spot, and `getByRole` doesn't find it: trains `page.mouse` with coordinates from `boundingBox()` and `getByText` inside the chart. Page design: the chart is one image for assistive technology, and its description has the same values.
- The charts come in a separate file: trains waiting for the chart, not for a time, and `page.route` for the failure. Page design: loading a heavy library on demand is common.

**Verified:**

- Build: `chartLibrary` is its own chunk of 592 kB (201 kB gzip). The main bundle grows by 6.5 kB. Typecheck passes with React 19.
- Keyboard: with ECharts' own legend shown, Tab goes from the last button of the line chart straight to the bar chart's first button. The legend is skipped.
- `React.lazy` with a failed chunk: the page's root element is empty, menu included. With the effect: the alert is shown and the menu works. This holds for an aborted request and for a 404. Each "Try again" sends a new request, and works once the file can be loaded. This depends on how a browser treats a failed `import()`, and only Chromium was tried; page-builder also tries Firefox and WebKit if they are installed, and says so in the report. "Or reload the page" in the alert is the way out where it doesn't work. Leaving the page during the load, and switching to and from the page quickly, gives no console errors.
- ECharts' generated description: "the data for Jan is 0, 420".
- `echarts-for-react` first draws a temporary chart, waits for it to finish, and only then builds the real one. On a paused clock **nothing** is drawn until `runFor`. So a test pauses the clock only after the charts are drawn.
- With `animation: false` a toggle is drawn at once, also on a paused clock without `runFor`. With ECharts' default animation, the picture right after the click differs from the final one.
- **Switching a slice off and on again does not give the first image**, unlike in the owner's prototype. In 12 of 12 runs the pie differed from the first picture (about 200 pixels where slices meet, also without gaps between them and in the canvas data itself), but every later "on" picture was the same as the previous "on" picture. The line chart did the same, although its markup was identical. So no test compares "on again" with the first image. Two pictures with nothing done in between were identical in 12 of 12 runs, and "off" always differed.
- SVG: a series' colour is in the `stroke` or `fill` of its paths, and on none of them while the series is off. That is a sharper check than a screenshot, because it also says which series is gone.
- Pie tooltips at 65°, 160° and 280° (from the top, clockwise) are Coffee, Tea and Juice; with Coffee off, 65° is Tea.
- With the pointer resting on the line chart, a toggle by keyboard left the old tooltip with the hidden series' value. `hideTip` fixes it, but not at once: the tooltip was still there right after the key and gone 300 ms later. When the pointer leaves a chart, the tooltip goes between 99 and 199 ms later on the paused clock.
- 390 px: the document is 390 px wide and the charts fit. With a radius of 70% the pie's labels "Coffee" and "Juice" disappeared; with the values above all three are shown. At 320 px they are cut to "C…" and "J…".
- The charts follow the window width and the collapsed sidebar. With the library's own resizing, a timer that starts only after the browser reports the resize applies the new size, so on a paused clock a test repeats `runFor` until the widths match. That also works with the page's own observer.
- `echarts-for-react` ignores the first resize it is told about. When the window went from 1280 to 390 px right after the canvas appeared, the charts stayed 718 px wide in a 308 px container for good. The page's own observer fixed it; calling `resize` in `onChartReady` did not. Without the observer, a test with a single load is not reliable: with 6 parallel workers it wrongly passed 4 of 20 times. With 5 loads in one test, it failed 20 of 20 times with 6 workers and 10 of 10 with 3; in 3 of those 20 the first load looked right and only the second showed the fault. With the observer, the 5-load test passed 20 of 20 times with 6 workers.
- `follows the width` passed 5 of 5 times, with containers of 308, 558 and 718 px, and failed 5 of 5 with each of its faults. Without the wait for a settled width, the first comparison at 390 px often came while the sidebar was still sliding (66 to 275 px).
- Colours: all pairs in both themes pass a colour-blindness and a 3:1 contrast check against the surface. Labels are `#c9c9c9` in the dark theme.
- With 260 px window height, Tab and Shift+Tab never put a chart button under the header.
- Long text: all text on the page is fixed. The longest visible ones, the chart titles and the button names, fit at 390 and 320 px; the descriptions are visually hidden and don't widen the page.
- The owner's other observations: ECharts' default label colour is `#54555a` and doesn't follow the page's theme, so `option` must set it. With the default animation, hiding a bar series changed the drawing for 532 ms (one measurement; the owner saw about 600).
- `dblclick`, a held Enter and a held Space each toggle once; two separate clicks toggle twice.

**Tests** (`tests/e2e/charts.spec.ts`, viewport 1280 × 1500 so that nothing scrolls: the page is about 1410 px high). Helper `open`: `clock.install`, `goto`, wait until the line chart has an `svg path` and the pie a `canvas`, `pauseAt`, `runFor(1000)`. SVG paths, the canvas, the tooltip and the colour square need CSS locators, with a comment why. Look for a tooltip's text only in the tooltip's own `div` (one without an `svg` or `canvas` in it): "Jan" is also an axis label in the SVG, so a search in the whole chart finds it without a tooltip.

- `shows three charts` — the three sections, groups and buttons, all pressed; name and full description of each chart; three empty statuses; no legend text besides the buttons.
- `a button changes the drawing of a line or bar chart` — for each of the five series: its button's square has the colour of at least one path; after a click, no path has it and the other series still have theirs; after a second click, the same number of paths as before.
- `a button changes the pie` — two screenshots are equal; "Tea" off: a third one, taken without `runFor`, differs; after `runFor(1000)` a fourth one equals the third (no animation).
- `pie tooltips` — name and value, 45 px from the centre: 65° Coffee, 160° Tea, 280° Juice. Then each slice off on its own: Coffee off, 65° is Tea; Tea off, 145° is Coffee and 280° still Juice; Juice off, 280° is Tea.
- `line and bar tooltips` — before the pointer moves there, no category name in a tooltip; at the first category: its name and every value; after switching off one series its value is gone, the others stay.
- `the description follows the buttons` — one item off, two off, on again in another order: always in data order, exact text.
- `a button affects only its own chart` — "Coffee" in the line chart: the pie's button, description and screenshot are unchanged, and the other way round.
- `everything can be switched off` — each chart: "Nothing is selected." as status and description, the height of the chart is unchanged, the other charts have no such text; one button on again: the text is gone.
- `double-click and held Enter toggle once` — four repeated `keyboard.down('Enter')`, an even number: a page that counts each ends where it began. Focus stays on the button. By Space too.
- `every button is reachable by keyboard` — Tab from the first button through all eight, in order.
- `a toggle by keyboard hides the tooltip` — pointer resting on the line chart, tooltip visible, Space on "Tea", `runFor(1000)`: hidden. Asserts that the page did not scroll ("Resting pointer").
- `shows that it is loading` — hold the request: "Loading charts…", the `h1`, no alert, no "Try again"; release: charts, status gone, focus not moved. This hold is on the request, not on the clock, so it needs no `install`.
- `a failed load, and trying again` — abort: exact alert text, and the sidebar still opens another page. On the page again, click "Try again" with the request still failing: a second request is sent, the alert is back, focus on "Try again". Then hold the request and press Enter: no alert, `aria-disabled`; release: the charts, focus on the first `h2`.
- `the chart file loads only here` — collect script requests on File Download, then open Charts through the sidebar: exactly one new script.
- `follows the theme` — with "Tea" off, toggle the theme: the axis labels' `fill` and Coffee's colour change, "Tea" is still off, the pie's screenshot differs. Back again: the first label colour.
- `follows the width` — window 390 px, then 900 px, then the sidebar collapsed at 900 px. At each step, in this order: the container's width differs from the step before; it has settled (poll until two reads in a row are equal, because the sidebar slides); each `svg` and `canvas` is as wide as its container (poll with `runFor(100)`). At 390 px the document is not wider than the window (poll). Not at 1280 px: there the content has its full width with and without the sidebar.
- `a resize right after loading` — without the clock, **5 times in this one test**: window 1280 px, load the page; as soon as the pie's `canvas` is there, window 390 px; the container gets narrower, and each `svg` and `canvas` becomes as wide as its container (poll). Check every load before the next one. Don't shorten it to one load: the fault shows only if the resize arrives before the library's first resize callback, and on a busy machine it can arrive later, so a single load sometimes passes on a broken page. With 5 loads a miss is very unlikely, but not impossible. A comment in the test says so.
- `resets after leaving the page` — switch items off, leave through the sidebar, wait for the other `h1`, and back: all pressed.

**Faults** — each was built into the prototype, and a short version of the test named here failed on it, while all of them passed without it:

| Test                                      | Fault                                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `a button changes the drawing …`          | the option ignores the buttons; only the description changes                                                           |
| `pie tooltips`                            | each button switches the next slice; Tea and Juice swapped (one by one). Testing only Coffee does not catch the second |
| `line and bar tooltips`                   | the option ignores the buttons                                                                                         |
| `the description follows the buttons`     | items in the order of the clicks                                                                                       |
| `everything can be switched off`          | no "Nothing is selected." in the chart area                                                                            |
| `shows that it is loading`                | the status is empty                                                                                                    |
| `a button changes the pie`                | animation left on                                                                                                      |
| `a button affects only its own chart`     | charts share the state of equally named buttons                                                                        |
| `double-click and held Enter toggle once` | no `repeat` check; no `detail` check (tried one by one)                                                                |
| `a failed load, and trying again`         | the import promise is cached; focus is not moved (one by one)                                                          |
| `follows the theme`                       | light colours in both themes                                                                                           |
| `follows the width`                       | the charts are never resized; resizing stops working just before the sidebar step (one by one)                         |
| `a resize right after loading`            | the library's `autoResize` instead of the page's own observer                                                          |
| `a toggle by keyboard hides the tooltip`  | no `hideTip`                                                                                                           |

The other tests are not risky: a wrong page fails their plain assertions, and none of them is a "did nothing" check.

**Deliberately without a test;** page-builder checks them by hand and says so in the report:

- the pie's outside labels at 390 px, in both themes: not testable without a saved image;
- a low window: no chart button came under the header in the prototype, without any style for it, so there is no change a test could protect.

### Task 2: Dashboard (home page) (needs Charts merged)

**Data:**

- Devices, in this order: Ceiling light (on), Fan (off), Coffee maker (off), Garden sprinkler (on).
- Temperature: 16 to 28 °C, step 1, 21 at first.
- Contacts (name, role, e-mail): Mia Hart, Neighbour, `mia.hart@example.com` · Oscar Brook, Electrician, `oscar.brook@example.com` · Clara Moss, Plumber, `clara.moss@example.com` · Theo Banks, Gardener, `theo.banks@example.com` · Iris Vale, Cleaner, `iris.vale@example.com`.
- Automatic events, repeated in this order: Motion in the hallway · Front door opened · Front door closed · Washing machine finished · Doorbell rang · Window in the kitchen opened · Window in the kitchen closed.

**Controls:**

- Section "Devices" (`h2`): a list (`ul`) named "Devices" with one item, a card, per device. In it a `Switch` named like the device, and under it the visible text "On" or "Off". The list item ties that text to its device.
- Section "Temperature" (`h2`): the visible value "21 °C" and a slider named "Temperature", `aria-valuetext` "21 °C". Arrow keys change it by 1, Page Up and Page Down by 3, Home and End go to the limits. The value on the page follows during a drag.
- Tabs "Contacts" (selected at first) and "Event log".
- "Contacts" panel: a list named "Contacts", five items. Plain text, no links.
- "Event log" panel:
  - the text "A new event every 5 seconds. The log keeps the last 50.", while paused "Paused: no automatic events. The log keeps the last 50.";
  - text input "Search events";
  - button "Pause" / "Resume", same width in both states, so that nothing moves;
  - the count: "12 events", "1 event", during a search "3 of 12 events", "0 of 1 event" (the noun follows the second number);
  - a list (`ol`) named "Events", newest first; each item is a `<time>` and the text. Instead of an empty list: "No events yet" while the log itself is empty, also during a search ("0 of 0 events"); otherwise "No matching events".

**Event log:**

- Starts empty. The first automatic event comes 5 seconds after the page opens. It runs whichever tab is open.
- "Pause" stops the timer. "Resume" starts a full 5 seconds; nothing is added for the time in between, and the sequence goes on where it stopped.
- At most 50 events, the user's own included; the oldest go first.
- Search: applied on every keystroke, trimmed, "contains", ignoring case, on the event's text only, not on its time. It also applies to every new event. The search text stays when the tab is changed.
- Time: the browser's local time as `HH:MM:SS`, 24 hours, built from `getHours()` and so on. The `datetime` attribute holds the ISO time in UTC.
- No live region at all: no `role="log"` (it implies `aria-live="polite"`), no `aria-live`, no `role="status"` on the list, the count or anything around them. A comment says why.

**Events of the user**, also while paused; they don't move the automatic timer:

- `Fan turned on` / `Fan turned off`.
- `Temperature set to 24 °C`: once for each finished change, with the final value, and only if it differs from the last logged value (21 at first). A change is finished when the key or the mouse button is released, a touch ends, or focus leaves the slider while a key is held.

**Focus:** stays on the switch, tab, search field and "Pause" / "Resume". After a mouse drag or a click on the track: on the slider's thumb, so the arrow keys go on from there. No focused control is hidden under the site's fixed header.

**Double-click and held keys:** on "Pause" once, as in the global constraints. The switches are native checkboxes and stay so: a double-click switches twice and adds two events, a held Space switches once, Enter does nothing.

**Leaving the page** stops the timer and resets everything: devices, temperature, tab, log, pause and search.

**Build notes:**

- The timer lives in the page component, not in the panel. Mantine wraps a hidden panel in React's `Activity` (read in its source), which stops the effects inside it.
- Name the slider with `thumbLabel`, and use `thumbValueText`. `label={null}` removes the bubble: the value is already visible. An `aria-label` in `thumbProps` is lost: in Mantine's source, `thumbLabel` is set after it, also when it is undefined. Give `largeStep={3}`, because Mantine's default is ten steps.
- Don't trust the slider's `onChangeEnd` value or count. Keep the latest value from `onChange` and the last logged one in refs, and log only if they differ:
  - `keydown` (capture, on a wrapper) sets "a key is down"; `keyup`, or `blur` while a key is down, clears it and logs;
  - `onChangeEnd` with no key down: wait for one `requestAnimationFrame`, then focus the thumb (`preventScroll: true`) and log. Mantine moves the slider in an animation frame of its own, which may still be waiting.
- `scroll-margin-top: 76px` and `scroll-margin-bottom: 16px` on the page's focusable elements, as on Tree Grid.
- Event ids come from a counter in the component. Two events can have the same time and text.

**PLAYGROUND-CHALLENGEs:**

- The log changes by itself every 5 seconds: trains `page.clock`, or pausing before counting. Page design: a real log does this, the interval is written on the page, and "Pause" stops it.
- Event times are local: trains `timezoneId`, `page.clock` and the `datetime` attribute. Page design: people read local time.
- The slider is not an `<input>`, so `fill()` throws: trains arrow keys and dragging with `page.mouse`. Page design: Mantine's slider is built this way, and it follows the ARIA slider pattern.
- The log is in the DOM but hidden while "Contacts" is open: `getByRole` doesn't find it. Trains opening the tab first. Page design: usual for tabs.

**Verified:**

- Mantine's `onChangeEnd` fires for every repeat of a held arrow key and when the value didn't change. **On a click on the track it can also report the old value:** on the paused clock it gave 24 when the slider went to 20. The animation-frame step above logs 20. In ten real-time clicks it was right each time, so this is a race that would only rarely show up.
- After a drag, focus is on the slider's outer `div`, which has no role. With the build note it is on the thumb, and Arrow Left goes on from the dragged value.
- One drag, one held key, a drag there and back, a click on the thumb, End twice, Tab while Home is held, a last move in the same frame as the release, and a tap on a touch screen: each gives one event with the final value, or none if the value is the same.
- `thumbLabel` names the slider. `check()` works on the switches, and Enter does nothing there.
- Pause, Resume, search, the limit of 50 and the reset, as described above.
- With `timezoneId: 'Asia/Kolkata'` and the clock at 10:01:00 UTC, an event shows 15:31:00 and `datetime="2026-12-24T10:01:00.000Z"`.
- In a window 260 px high, Shift+Tab from "Pause" left the "Event log" tab under the header (21 to 57 px from the top; the header is 60 px high). With `scroll-margin-top` every stop is below it.
- At 390 and 320 px the document is as wide as the window, with a full sequence of events, with all contacts, and with 300 letters without a space in the search field, the only place for text of any length. Right after a resize it is too wide for a moment (454 px, gone within 100 ms), so a test polls the width.
- Both themes looked right.
- `shell.spec.ts`, unchanged: 26 of 26 passed on a build with both prototypes.
- The prototypes' 34 short specs of both pages (two of them only measure widths), each repeated 6 times: 204 of 204 passed. The two resize tests of Charts are not in this count; their results are under Charts.

**Tests** (`tests/e2e/dashboard.spec.ts`, `timezoneId: 'Asia/Kolkata'`, viewport 1280 × 1000). `pauseAt` jumps over the first event, and its phase is unknown. So helper `openPaused` opens the log and clicks "Pause"; tests count from there. After "Resume" a full interval starts at a known moment. The clock is installed at 2026-12-24T10:00:00Z and paused at 10:01:00Z, so every event shows 15:3x:

- `starts` — `h1`, the devices with their switch and "On" / "Off", "21 °C", "Contacts" selected with all five contacts in full. The empty log is checked in `resets after leaving the page`, on the paused clock; here the clock still runs, and the first event could come before the check.
- `switches a device` — each of the four, both ways: switch and text in its list item, and the event; the other three items unchanged. By Space too; focus stays.
- `a double-click on a switch` — two events, the state as before; a held Space: one. Enter, then `runFor(1000)`: state and number of events unchanged.
- `slider by keyboard` — Right, Left, Page Up, Page Down, Home, End: value on the page, `aria-valuenow`, `aria-valuetext`, one event each; at the limits, no event.
- `a held key adds one event` — four repeated downs, no event before `keyup`, then exactly one with the final value.
- `leaving the slider with a key held` — `keyboard.down('Home')`, Tab: one event.
- `one drag adds one event` — three moves with `runFor(20)` each: the visible value follows, no event yet; release, `runFor(1000)`: one event with the last value, focus on the slider; Arrow Left then adds one more.
- `a click on the track` — mouse down and up with no `runFor` in between, then `runFor(1000)`: one event with the new value.
- `no event for the same value` — drag there and back, click on the thumb, End twice: with `runFor(1000)`, only the first End adds one.
- `the interval` — the exact text for each state, before and after "Pause" and "Resume", and the other one gone. Paused: nothing in 12 seconds, nor in 23. "Resume": nothing after 4,900 ms, one event after 100 ms more, the next after another 5,000 ms, in the sequence's order.
- `events while paused` — a switch and the slider both add events; exact time, text and `datetime` of the switch's.
- `newest first, at most 50` — 55 intervals: 50 events, "50 events"; a switch: its event is first, still 50, the oldest is gone.
- `search` — " DOOR " finds the front door and doorbell events only; an event shows 15:3x, but "15:3" finds nothing: "No matching events", "0 of … events"; cleared: all are back.
- `search applies to new events` — 35 more seconds (one full sequence): exactly three more, all with "door"; the second number of the count grows by seven.
- `the log runs behind the Contacts tab` — four intervals there: four more events. Search text and pause also survive a change of tab.
- `tabs by keyboard` — arrow keys move and select; only the open panel is visible.
- `automatic events are not announced` — no `aria-live` (except `off`), `role="log"`, `"status"` or `"alert"` on the list, the count or their ancestors; CSS locator with a comment why.
- `double-click and held Enter on "Pause"` — by coordinates; each counts once; focus stays.
- `focus is not under the header` — window 260 px high: Shift+Tab from "Pause" back to the first switch. Each focused element's top is at least 60. For a switch, measure its visible track, not the hidden input.
- `narrow screen` — 390 px: the document is not wider than the window (poll), also with 300 letters in the search field and a full sequence in the log; a switch, a drag and the log work.
- `resets after leaving the page` — switch, slider, pause, search; leave through the sidebar, wait for the other `h1`, `runFor(20_000)`, and back: the start state and an empty log, "0 events" and "No events yet". Search "door": "0 of 0 events" and still "No events yet"; cleared. After 4,900 ms still nothing, after 100 ms more exactly one event, the first of the sequence, and "1 event". Search "door": "0 of 1 event", "No matching events".

**Faults** — tried in the prototype in the same way as for Charts:

| Test                                     | Fault                                                                                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `switches a device`                      | "On" / "Off" shows the next device's state                                                                                                 |
| `a double-click on a switch`             | Enter switches                                                                                                                             |
| `a held key adds one event`              | an event for every `onChangeEnd`                                                                                                           |
| `leaving the slider with a key held`     | no `blur` handler                                                                                                                          |
| `a click on the track`                   | logging the value that `onChangeEnd` gives                                                                                                 |
| `one drag adds one event`                | focus not moved to the thumb                                                                                                               |
| `no event for the same value`            | no comparison with the last logged value                                                                                                   |
| `the interval`                           | missed events added on "Resume"; the timer runs on while paused and only skips its events; the text doesn't change on "Pause" (one by one) |
| `events while paused`                    | the user's events are dropped while paused; UTC shown instead of local time (one by one)                                                   |
| `newest first, at most 50`               | no limit; oldest first (one by one)                                                                                                        |
| `search applies to new events`           | the filter is applied only when the search text changes                                                                                    |
| `the log runs behind the Contacts tab`   | the timer stops there                                                                                                                      |
| `automatic events are not announced`     | `aria-live="polite"` on the list                                                                                                           |
| `double-click and held Enter on "Pause"` | no `repeat` check; no `detail` check (one by one)                                                                                          |
| `focus is not under the header`          | no `scroll-margin-top`                                                                                                                     |
| `resets after leaving the page`          | the events are kept in a module variable; "0 of 1 events" (one by one)                                                                     |

The other tests are not risky: a wrong page fails their plain assertions.

**Deliberately without a test:** the dark theme. The page has no colours of its own, only Mantine's, and `shell.spec.ts` covers the theme button. page-builder checks both themes by eye and says so in the report.

---

## Order

One session at a time (design doc section 10): **P1 → Charts → Dashboard.** Each starts from the latest `main` after the previous PR is merged.

Dashboard goes last: it is the home page, which every menu test in `shell.spec.ts` opens first.

Rules-keeper does not edit `CLAUDE.md` inside page branches: proposed rules go in each PR's "Proposed new rules", and one rules task after the phase applies them.

## Where the prototypes changed the owner's proposals

- **Screenshots:** "switching it on again gives the first image" did not hold here (see Charts, "Verified"). Tests compare only "off" with "on", and which slice is where is proved by tooltips at coordinates.
- **Line and bar** are checked by the colours in their SVG, not by screenshots.
- **The slider's end event** can carry the old value, not only fire too often. The page doesn't use its value.

All other proposals are kept.

## Decisions (owner, 2026-12-26)

All confirmed as recommended:

1. **Chart animation:** off. The drawing changes at once, so a careless screenshot is not flaky by accident. Overlays and Toastr already train waiting for transitions.
2. **Chart description:** visually hidden, with no visible data table; Tables already covers tables. See "Accepted known gaps".
3. **Same button names in two charts** (Coffee, Tea, Juice): yes, as a challenge. It trains scoping, and makes "affects only its own chart" worth testing.
4. **Double-click on a toggle button** (the chart buttons, "Pause"): counts once, as on Tree Grid, because an accidental double-click would otherwise seem to do nothing. The device switches stay native (twice).
5. **Focus after a successful "Try again":** the first chart's heading. The button disappears, and the new content starts there.
6. **The log runs while "Contacts" is open.** "Pause" stays the only way to stop it, and it shows that a hidden panel can change.
7. **Time shown for each event:** local time, with the UTC time in `datetime`. Real logs show it, and a test controls it with `timezoneId` and `page.clock`.
8. **The log** keeps at most 50 events and starts empty. Events from before the page opened would need invented times.
9. **Focus after a mouse drag:** the slider's thumb, as with a native slider, not Mantine's `div` without a role.
10. **After leaving the Dashboard** nothing is kept. All other pages reset too, and every test starts from a known state.
11. **Search results are not announced:** no live region at all, because the count also changes with every automatic event. See "Accepted known gaps".

## Accepted known gaps

The owner accepted these on 2026-12-26. They are not findings for a reviewer or test-writer.

- **Charts (decision 2):** a sighted keyboard user can't read exact values. The tooltip needs a pointer, and the description with the same values is visually hidden.
- **Dashboard (decision 11):** a screen reader user is not told how many events a search finds, and has to go to the count to read it.

## Done when

- [x] The owner has decided the open points, and this plan records it (2026-12-26).
- [ ] P1 and two page PRs merged, CI green, both pages live on the site.
- [ ] Neither page renders "Coming soon".
- [ ] Phase 5 is marked done in design doc section 11.
