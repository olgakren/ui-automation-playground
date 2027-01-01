import { expect, test, type Page } from '@playwright/test'

// The page follows the real date: the month each calendar opens on, the days that can be picked
// and the mark on today all come from it. So every test fixes today before the page loads, by
// default to 9 March 2026. Tests about another day load the page again with loadOn.
const TODAY = '2026-03-09T10:00:00'

// Each section is a region named after its h2 and has a status line with the same name.
// The input is a button named after its label; its text is the chosen value.
// `exact: true` matters: "Trip dates" would also match the "Clear trip dates" button.
const input = (page: Page, label: string) => page.getByRole('button', { name: label, exact: true })
const status = (page: Page, section: string) => page.getByRole('status', { name: section })
const sectionOf: Record<string, string> = {
  'Delivery date': 'Single date',
  'Trip dates': 'Date range',
  'Appointment date': 'Date with min/max',
}
// The calendar opens inside its own section, as a dialog named after the input label.
// Scoping to the region means every calendar test relies on that placement.
const calendar = (page: Page, label: string) =>
  page.getByRole('region', { name: sectionOf[label] }).getByRole('dialog', { name: label })
// Day buttons are named like "12 March 2026". Without `exact`, "1 March 2026" would also
// match "11 March 2026", "21 March 2026" and "31 March 2026".
const day = (page: Page, label: string, name: string) =>
  calendar(page, label).getByRole('button', { name, exact: true })

// Everything else in an open calendar: the arrows, "Choose month" (its text is the shown month),
// "Choose year". In the year view the same header buttons are named after years.
const control = day

// CSS: getByRole has no filter for aria-current, and this one must also see hidden days.
const todayMarks = (page: Page, label: string) =>
  calendar(page, label).locator('[aria-current="date"]')
async function expectOnlyTodayMarked(page: Page, label: string, today: string) {
  await expect(day(page, label, today)).toHaveAttribute('aria-current', 'date')
  await expect(todayMarks(page, label)).toHaveCount(1)
}
// For the eye, today has a border and the other days have none.
async function expectTodayBorder(page: Page, label: string, today: string, otherDays: string[]) {
  await expect(day(page, label, today)).toHaveCSS('border-top-style', 'solid')
  for (const name of otherDays) {
    await expect(day(page, label, name)).toHaveCSS('border-top-style', 'none')
  }
}

// The chosen day (or, in the range picker, the start and end days) is announced with
// aria-pressed="true"; every other day button carries aria-pressed="false".
const pressedDays = (page: Page, label: string) =>
  calendar(page, label).getByRole('button', { pressed: true })
// `pressed: false` in getByRole would also match buttons with no aria-pressed at all,
// so the "not pressed" checks read the attribute to prove it is really there.
async function expectNotPressed(page: Page, label: string, name: string) {
  await expect(day(page, label, name)).toHaveAttribute('aria-pressed', 'false')
}

async function open(page: Page, label: string) {
  await input(page, label).click()
  await expect(calendar(page, label)).toBeVisible()
}

// The focus moves into an open calendar a moment after it is shown. A test about a later focus
// move waits for that first, so that the first move can't be taken for the later one.
async function openWithFocusInside(page: Page, label: string) {
  await open(page, label)
  // CSS: any button inside will do; which one gets the focus has its own tests.
  await expect(calendar(page, label).locator(':focus')).toHaveCount(1)
}

// setFixedTime only decides which day is today and leaves timers running.
async function loadOn(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now))
  await page.goto('forms/datepicker')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Datepicker')
}

// Most tests run on real timers. The checks that a calendar stays open, that Escape does
// nothing or that a key is no hidden shortcut run on a paused one (rule 8, "Timed checks" in
// test-writer.md): on real timers, a calendar that is already closing still counts as visible,
// and a month or focus change that is still to come goes unnoticed. They call loadWithPausedClock
// first; those that need the calendar fully open then use openPaused instead of open.
const T = new Date(TODAY).getTime()
// The page shows no delay or duration, so each step advances the rule 8 minimum.
const TRANSITION_WAIT = 1000

// The top-level beforeEach has already loaded the page on real timers. This loads it again with a
// fake clock, paused a minute after `time`, so the calendar's timers and transitions, and the
// date, move only on runFor.
async function loadWithPausedClock(page: Page, time = T) {
  await page.clock.install({ time })
  await page.goto('forms/datepicker')
  await page.clock.pauseAt(time + 60_000)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Datepicker')
}

// Opens a calendar on the paused clock and lets the focus move into it finish, so that no timer
// is left pending for a later step.
async function openPaused(page: Page, label: string) {
  await input(page, label).click()
  await expect(input(page, label)).toHaveAttribute('aria-expanded', 'true')
  await page.clock.runFor(TRANSITION_WAIT)
  await expect(calendar(page, label)).toBeVisible()
  await page.clock.runFor(TRANSITION_WAIT)
  // CSS: which button gets the focus differs between the pickers; any one inside will do.
  await expect(calendar(page, label).locator(':focus')).toHaveCount(1)
}

// Two steps, because a close can start its transition timer only after the page re-renders.
// A calendar that was closing is gone by now.
async function expectStaysOpen(page: Page, label: string) {
  await page.clock.runFor(TRANSITION_WAIT)
  await page.clock.runFor(TRANSITION_WAIT)
  await expect(calendar(page, label)).toBeVisible()
  await expect(input(page, label)).toHaveAttribute('aria-expanded', 'true')
}

async function expectClosesPaused(page: Page, label: string) {
  await expect(input(page, label)).toHaveAttribute('aria-expanded', 'false')
  await page.clock.runFor(TRANSITION_WAIT)
  await expect(calendar(page, label)).toBeHidden()
}

test.beforeEach(async ({ page }) => {
  await loadOn(page, TODAY)
})

test.describe('page', () => {
  test('shows three sections, each with a heading, a picker and an empty status line', async ({
    page,
  }) => {
    const sections = [
      ['Single date', 'Delivery date'],
      ['Date range', 'Trip dates'],
      ['Date with min/max', 'Appointment date'],
    ]
    for (const [section, label] of sections) {
      const region = page.getByRole('region', { name: section })
      await expect(region.getByRole('heading', { level: 2, name: section })).toBeVisible()
      await expect(region.getByRole('button', { name: label, exact: true })).toBeVisible()
      await expect(region.getByRole('status', { name: section })).toHaveText('Nothing selected')
    }
    await expect(page.getByRole('status')).toHaveCount(sections.length)
  })

  test('no calendar is open and no clear button is shown before the user picks anything', async ({
    page,
  }) => {
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // Lists every button in the page's main area (not the header or sidebar), hidden and unnamed
    // ones too: only the three inputs, so no clear button in any form. The inputs in the list
    // prove that the locator finds buttons.
    await expect(page.getByRole('main').getByRole('button', { includeHidden: true })).toHaveText([
      'Pick a date',
      'Pick a date range',
      'Pick a date',
    ])
  })

  for (const [label, section] of Object.entries(sectionOf)) {
    test(`${label}: the calendar opens inside the "${section}" section`, async ({ page }) => {
      await open(page, label)
      const region = page.getByRole('region', { name: section })
      await expect(region.getByRole('dialog')).toHaveCount(1)
      await expect(region.getByRole('dialog', { name: label })).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(1)
    })
  }

  // The calendar is taller than its card. At 1280x500 the lower pickers open upward over the
  // card above. Either way, the card must not clip it: the top row (month buttons) and the
  // last row of days must still take clicks.
  //
  // A click alone does not prove that. If the card clips its content, the card itself becomes
  // a scroll container, and before each click Playwright scrolls the card's content to reach
  // the button, so the click still succeeds while a user would see a cut-off calendar. Hence,
  // `expectSectionNotScrolled` checks that the section, and every element inside it, still has
  // scrollTop 0: only the page may scroll, never the card. It must run while the calendar is
  // open, because once the calendar is gone there is nothing left to scroll. The last day closes
  // the calendar, so a trial click (which scrolls like a real one) comes first, then the check,
  // then the real click.
  async function expectSectionNotScrolled(page: Page, section: string) {
    const region = page.getByRole('region', { name: section })
    await expect(region).toHaveJSProperty('scrollTop', 0)
    // The clipping element could also be a wrapper inside the card, which has no role, so
    // walk the section's DOM and take the largest scrollTop found.
    await expect
      .poll(() =>
        region.evaluate((el) =>
          Math.max(
            el.scrollTop,
            ...Array.from(
              el.querySelectorAll('*'),
              (child) => (child as { scrollTop: number }).scrollTop,
            ),
          ),
        ),
      )
      .toBe(0)
  }

  for (const height of [800, 500]) {
    test(`at 1280x${height}, every calendar can be used from its top row to its last row without its card scrolling`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height })

      await open(page, 'Delivery date')
      await calendar(page, 'Delivery date').getByRole('button', { name: 'Next month' }).click()
      await expect(
        calendar(page, 'Delivery date').getByRole('button', { name: 'Choose month' }),
      ).toHaveText('April 2026')
      await expectSectionNotScrolled(page, 'Single date')
      await calendar(page, 'Delivery date').getByRole('button', { name: 'Previous month' }).click()
      await day(page, 'Delivery date', '5 April 2026').click({ trial: true })
      await expectSectionNotScrolled(page, 'Single date')
      await day(page, 'Delivery date', '5 April 2026').click()
      await expect(status(page, 'Single date')).toHaveText('Selected: Apr 5, 2026')

      await open(page, 'Trip dates')
      await calendar(page, 'Trip dates').getByRole('button', { name: 'Next month' }).click()
      await expect(
        calendar(page, 'Trip dates').getByRole('button', { name: 'Choose month' }),
      ).toHaveText('April 2026')
      await expectSectionNotScrolled(page, 'Date range')
      await calendar(page, 'Trip dates').getByRole('button', { name: 'Previous month' }).click()
      await day(page, 'Trip dates', '30 March 2026').click()
      await day(page, 'Trip dates', '5 April 2026').click({ trial: true })
      await expectSectionNotScrolled(page, 'Date range')
      await day(page, 'Trip dates', '5 April 2026').click()
      await expect(status(page, 'Date range')).toHaveText('Selected: Mar 30, 2026 to Apr 5, 2026')

      // Next month and the last row are disabled here. A trial click on the month title
      // checks the top row would receive the click without switching to the month view;
      // the last allowed day (second-to-last row) then takes a real click.
      await open(page, 'Appointment date')
      await calendar(page, 'Appointment date')
        .getByRole('button', { name: 'Choose month' })
        .click({ trial: true })
      await expectSectionNotScrolled(page, 'Date with min/max')
      await day(page, 'Appointment date', '23 March 2026').click({ trial: true })
      await expectSectionNotScrolled(page, 'Date with min/max')
      await day(page, 'Appointment date', '23 March 2026').click()
      await expect(status(page, 'Date with min/max')).toHaveText('Selected: Mar 23, 2026')
    })
  }

  // At 1280x500 the page is taller than the viewport, so the user can scroll an open
  // calendar's input out of view. The calendar must stay shown and usable, not be hidden
  // while the input still says it is open. Delivery date sits at the top of the page, so
  // scroll down. The other two sit below the fold at this height: opening them scrolls the
  // page down to reach the input, and the test asserts that (scrollY > 0) before scrolling
  // back up, so the upward wheel really moves the input out of view.
  const scrollAway: [label: string, deltaY: number][] = [
    ['Delivery date', 600],
    ['Trip dates', -600],
    ['Appointment date', -600],
  ]
  for (const [label, deltaY] of scrollAway) {
    test(`${label}: the calendar stays open and usable after its input scrolls out of view`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 500 })
      await loadWithPausedClock(page)
      await openPaused(page, label)
      if (deltaY < 0) {
        await expect
          .poll(() => page.evaluate(() => (globalThis as unknown as { scrollY: number }).scrollY))
          .toBeGreaterThan(0)
      }

      // Wheel over the empty area right of the cards, so the page itself scrolls.
      await page.mouse.move(1100, 300)
      await page.mouse.wheel(0, deltaY)
      await expect(input(page, label)).not.toBeInViewport()

      await expectStaysOpen(page, label)
      await day(page, label, '17 March 2026').click()
      await expect(status(page, sectionOf[label])).toContainText('Mar 17, 2026')
    })
  }

  // Documented challenge: Escape closes a calendar only once focus is inside it (tested in each
  // picker's own section). Focus can be on the input in two ways, one test each: right after the
  // click, before focus moves in (on the paused clock it stays on the input until runFor), and
  // with the calendar fully open, after focus has moved in and back.
  for (const label of Object.keys(sectionOf)) {
    test(`${label}: Escape does nothing while focus is still on the input`, async ({ page }) => {
      await loadWithPausedClock(page)
      await input(page, label).click()
      await expect(input(page, label)).toHaveAttribute('aria-expanded', 'true')
      await expect(input(page, label)).toBeFocused()

      await page.keyboard.press('Escape')
      await expectStaysOpen(page, label)
    })

    test(`${label}: Escape does nothing after focus moves from the open calendar back to the input`, async ({
      page,
    }) => {
      await loadWithPausedClock(page)
      await openPaused(page, label)
      await input(page, label).focus()
      // Settles the move: nothing takes focus back or closes the calendar before Escape.
      await expectStaysOpen(page, label)
      await expect(input(page, label)).toBeFocused()

      await page.keyboard.press('Escape')
      await expectStaysOpen(page, label)
    })
  }

  // The page mentions no keyboard shortcuts, so an open calendar must have no hidden ones: "y"
  // must not open the month list, and Control+ArrowUp/Down must not change the year or lose focus
  // (ArrowDown is tested). One test per key, so that one shortcut can't hide the other.
  async function openAndFocus12March(page: Page, label: string) {
    await loadWithPausedClock(page)
    await openPaused(page, label)
    await day(page, label, '12 March 2026').focus()
    await page.clock.runFor(TRANSITION_WAIT)
    await expect(day(page, label, '12 March 2026')).toBeFocused()
  }

  for (const label of Object.keys(sectionOf)) {
    test(`${label}: pressing "y" in the open calendar does nothing`, async ({ page }) => {
      await openAndFocus12March(page, label)

      await page.keyboard.press('y')
      await page.clock.runFor(TRANSITION_WAIT)
      await expect(calendar(page, label).getByRole('button', { name: 'Choose month' })).toHaveText(
        'March 2026',
      )
      await expect(day(page, label, '12 March 2026')).toBeFocused()
    })

    test(`${label}: Control+ArrowDown moves focus one week down, like ArrowDown alone`, async ({
      page,
    }) => {
      await openAndFocus12March(page, label)

      await page.keyboard.press('Control+ArrowDown')
      await page.clock.runFor(TRANSITION_WAIT)
      await expect(day(page, label, '19 March 2026')).toBeFocused()
      await expect(calendar(page, label).getByRole('button', { name: 'Choose month' })).toHaveText(
        'March 2026',
      )
    })
  }

  for (const label of Object.keys(sectionOf)) {
    test(`${label}: no day is pressed before a pick`, async ({ page }) => {
      await open(page, label)
      await expect(pressedDays(page, label)).toHaveCount(0)
      await expectNotPressed(page, label, '12 March 2026')
    })
  }
})

test.describe('Single date', () => {
  test('the calendar opens on March 2026', async ({ page }) => {
    await open(page, 'Delivery date')
    await expect(
      calendar(page, 'Delivery date').getByRole('button', { name: 'Choose month' }),
    ).toHaveText('March 2026')
    await expect(input(page, 'Delivery date')).toHaveAttribute('aria-expanded', 'true')
  })

  test('picking a day closes the calendar and shows the date in the input and the status', async ({
    page,
  }) => {
    await open(page, 'Delivery date')
    await day(page, 'Delivery date', '12 March 2026').click()

    await expect(calendar(page, 'Delivery date')).toBeHidden()
    await expect(input(page, 'Delivery date')).toHaveText('Mar 12, 2026')
    await expect(status(page, 'Single date')).toHaveText('Selected: Mar 12, 2026')
  })

  test('reopening the calendar shows only the chosen day as pressed', async ({ page }) => {
    await open(page, 'Delivery date')
    await day(page, 'Delivery date', '12 March 2026').click()
    await open(page, 'Delivery date')

    await expect(
      calendar(page, 'Delivery date').getByRole('button', {
        name: '12 March 2026',
        exact: true,
        pressed: true,
      }),
    ).toBeVisible()
    await expect(pressedDays(page, 'Delivery date')).toHaveCount(1)
    await expectNotPressed(page, 'Delivery date', '13 March 2026')
  })

  test('picking a day from the next month shown in the grid selects that date', async ({
    page,
  }) => {
    await open(page, 'Delivery date')
    await day(page, 'Delivery date', '1 April 2026').click()
    await expect(status(page, 'Single date')).toHaveText('Selected: Apr 1, 2026')
  })

  test('picking a new day replaces the previous one', async ({ page }) => {
    await open(page, 'Delivery date')
    await day(page, 'Delivery date', '12 March 2026').click()
    await open(page, 'Delivery date')
    await day(page, 'Delivery date', '18 March 2026').click()
    await expect(status(page, 'Single date')).toHaveText('Selected: Mar 18, 2026')

    await open(page, 'Delivery date')
    await expect(pressedDays(page, 'Delivery date')).toHaveText(['18'])
    await expectNotPressed(page, 'Delivery date', '12 March 2026')
  })

  test('the clear button empties the input and the status', async ({ page }) => {
    await open(page, 'Delivery date')
    await day(page, 'Delivery date', '12 March 2026').click()

    await page.getByRole('button', { name: 'Clear delivery date' }).click()

    await expect(status(page, 'Single date')).toHaveText('Nothing selected')
    await expect(input(page, 'Delivery date')).toHaveText('Pick a date')
    // Once the calendar and its own buttons are gone, the input is the only button left in the
    // section, hidden and unnamed ones included, so the clear button is gone too.
    const section = page.getByRole('region', { name: 'Single date' })
    await expect(section.getByRole('dialog', { includeHidden: true })).toHaveCount(0)
    await expect(section.getByRole('button', { includeHidden: true })).toHaveText(['Pick a date'])

    await open(page, 'Delivery date')
    await expect(pressedDays(page, 'Delivery date')).toHaveCount(0)
    await expectNotPressed(page, 'Delivery date', '12 March 2026')
  })

  test('Escape closes the calendar once focus has moved into it, without picking a date', async ({
    page,
  }) => {
    await open(page, 'Delivery date')
    // Documented challenge: Escape closes the calendar only once focus is inside it. Pressed
    // while focus is still on the input, it does nothing. Wait for the focus trap first. It
    // lands on the month title, because "Previous month" is disabled in the current month.
    await expect(
      calendar(page, 'Delivery date').getByRole('button', { name: 'Choose month' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')

    await expect(calendar(page, 'Delivery date')).toBeHidden()
    await expect(input(page, 'Delivery date')).toHaveAttribute('aria-expanded', 'false')
    await expect(status(page, 'Single date')).toHaveText('Nothing selected')
  })

  test('next and previous month buttons change the shown month', async ({ page }) => {
    await open(page, 'Delivery date')
    const dialog = calendar(page, 'Delivery date')
    const month = dialog.getByRole('button', { name: 'Choose month' })

    await dialog.getByRole('button', { name: 'Next month' }).click()
    await expect(month).toHaveText('April 2026')
    await dialog.getByRole('button', { name: 'Next month' }).click()
    await expect(month).toHaveText('May 2026')
    await dialog.getByRole('button', { name: 'Previous month' }).click()
    await expect(month).toHaveText('April 2026')
    await dialog.getByRole('button', { name: 'Previous month' }).click()
    await expect(month).toHaveText('March 2026')
  })

  test('an arrow that stays enabled after its click keeps focus', async ({ page }) => {
    // Paused clock: a focus move that is still to come would go unnoticed on real timers.
    // Each click is checked on its own. After the last one alone, a page that always moves focus
    // to the first enabled button would pass: in April that button is "Previous month".
    const label = 'Delivery date'
    await loadWithPausedClock(page)
    await openPaused(page, label)
    for (const name of ['Next month', 'Next month', 'Previous month']) {
      await control(page, label, name).click()
      await page.clock.runFor(TRANSITION_WAIT)
      await expect(control(page, label, name)).toBeFocused()
    }
    await expect(control(page, label, 'Choose month')).toHaveText('April 2026')
  })

  test('after "Previous year" disables itself, focus is on "Choose year" and Escape closes the calendar', async ({
    page,
  }) => {
    const label = 'Delivery date'
    await openWithFocusInside(page, label)
    await control(page, label, 'Choose month').click()
    await control(page, label, 'Next year').click()
    await expect(control(page, label, 'Choose year')).toHaveText('2027')
    await control(page, label, 'Previous year').click()

    await expect(control(page, label, 'Choose year')).toHaveText('2026')
    await expect(control(page, label, 'Choose year')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(calendar(page, label)).toBeHidden()
  })

  test('after "Previous decade" disables itself, focus is on "Next decade" and Escape closes the calendar', async ({
    page,
  }) => {
    const label = 'Delivery date'
    await openWithFocusInside(page, label)
    await control(page, label, 'Choose month').click()
    await control(page, label, 'Choose year').click()
    await control(page, label, 'Next decade').click()
    await expect(control(page, label, '2031')).toBeVisible()
    await control(page, label, 'Previous decade').click()

    await expect(control(page, label, '2026')).toBeVisible()
    await expect(control(page, label, 'Next decade')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(calendar(page, label)).toBeHidden()
  })

  test('picking a date in one section does not change the others', async ({ page }) => {
    await open(page, 'Delivery date')
    await day(page, 'Delivery date', '12 March 2026').click()
    await expect(status(page, 'Single date')).toHaveText('Selected: Mar 12, 2026')
    await expect(status(page, 'Date range')).toHaveText('Nothing selected')
    await expect(status(page, 'Date with min/max')).toHaveText('Nothing selected')
  })
})

test.describe('Date range', () => {
  test('the calendar stays open after the first click and closes after the second', async ({
    page,
  }) => {
    await loadWithPausedClock(page)
    await openPaused(page, 'Trip dates')
    await day(page, 'Trip dates', '12 March 2026').click()

    await expectStaysOpen(page, 'Trip dates')
    await expect(status(page, 'Date range')).toHaveText('Start: Mar 12, 2026, end not selected')
    await expect(pressedDays(page, 'Trip dates')).toHaveText(['12'])

    await day(page, 'Trip dates', '20 March 2026').click()

    await expectClosesPaused(page, 'Trip dates')
    await expect(status(page, 'Date range')).toHaveText('Selected: Mar 12, 2026 to Mar 20, 2026')
    await expect(input(page, 'Trip dates')).toHaveText('Mar 12, 2026 – Mar 20, 2026')
  })

  test('clicking the later day first still gives start before end', async ({ page }) => {
    await open(page, 'Trip dates')
    await day(page, 'Trip dates', '20 March 2026').click()
    await expect(status(page, 'Date range')).toHaveText('Start: Mar 20, 2026, end not selected')
    await day(page, 'Trip dates', '12 March 2026').click()

    await expect(status(page, 'Date range')).toHaveText('Selected: Mar 12, 2026 to Mar 20, 2026')
    await expect(input(page, 'Trip dates')).toHaveText('Mar 12, 2026 – Mar 20, 2026')
  })

  test('reopening the calendar shows the start and end days as pressed, not the days between', async ({
    page,
  }) => {
    await open(page, 'Trip dates')
    await day(page, 'Trip dates', '20 March 2026').click()
    await day(page, 'Trip dates', '12 March 2026').click()
    await expect(calendar(page, 'Trip dates')).toBeHidden()
    await open(page, 'Trip dates')

    const dialog = calendar(page, 'Trip dates')
    for (const name of ['12 March 2026', '20 March 2026']) {
      await expect(dialog.getByRole('button', { name, exact: true, pressed: true })).toBeVisible()
    }
    await expect(pressedDays(page, 'Trip dates')).toHaveCount(2)
    for (const name of ['11 March 2026', '15 March 2026', '21 March 2026']) {
      await expectNotPressed(page, 'Trip dates', name)
    }
  })

  test('clicking the same day twice selects a one-day range and closes the calendar', async ({
    page,
  }) => {
    await open(page, 'Trip dates')
    await day(page, 'Trip dates', '15 March 2026').click()
    await expect(status(page, 'Date range')).toHaveText('Start: Mar 15, 2026, end not selected')
    await day(page, 'Trip dates', '15 March 2026').click()

    await expect(calendar(page, 'Trip dates')).toBeHidden()
    await expect(status(page, 'Date range')).toHaveText('Selected: Mar 15, 2026 to Mar 15, 2026')
    await expect(input(page, 'Trip dates')).toHaveText('Mar 15, 2026 – Mar 15, 2026')
    await expect(page.getByRole('button', { name: 'Clear trip dates' })).toBeVisible()

    // Start and end are the same day, so exactly one day button is pressed.
    await open(page, 'Trip dates')
    await expect(pressedDays(page, 'Trip dates')).toHaveCount(1)
    await expect(
      calendar(page, 'Trip dates').getByRole('button', {
        name: '15 March 2026',
        exact: true,
        pressed: true,
      }),
    ).toBeVisible()
    await expectNotPressed(page, 'Trip dates', '14 March 2026')
    await expectNotPressed(page, 'Trip dates', '16 March 2026')
  })

  test('after a one-day range, the next click starts a new range', async ({ page }) => {
    await loadWithPausedClock(page)
    await openPaused(page, 'Trip dates')
    await day(page, 'Trip dates', '15 March 2026').click()
    await day(page, 'Trip dates', '15 March 2026').click()
    await expect(status(page, 'Date range')).toHaveText('Selected: Mar 15, 2026 to Mar 15, 2026')
    await expectClosesPaused(page, 'Trip dates')

    await openPaused(page, 'Trip dates')
    await day(page, 'Trip dates', '20 March 2026').click()
    await expectStaysOpen(page, 'Trip dates')
    await expect(status(page, 'Date range')).toHaveText('Start: Mar 20, 2026, end not selected')
  })

  test('the clear button empties a chosen range', async ({ page }) => {
    await open(page, 'Trip dates')
    await day(page, 'Trip dates', '12 March 2026').click()
    await day(page, 'Trip dates', '20 March 2026').click()

    await page.getByRole('button', { name: 'Clear trip dates' }).click()

    await expect(status(page, 'Date range')).toHaveText('Nothing selected')
    await expect(input(page, 'Trip dates')).toHaveText('Pick a date range')
  })

  test('Escape closes the calendar once focus has moved into it', async ({ page }) => {
    await open(page, 'Trip dates')
    // Documented challenge: Escape closes the calendar only once focus is inside it.
    // Wait for the focus trap first. It lands on the month title, because "Previous month" is
    // disabled in the current month.
    await expect(
      calendar(page, 'Trip dates').getByRole('button', { name: 'Choose month' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(calendar(page, 'Trip dates')).toBeHidden()
  })
})

test.describe('Date with min/max', () => {
  test('only the 14 days from tomorrow can be picked', async ({ page }) => {
    await open(page, 'Appointment date')
    const label = 'Appointment date'

    for (const name of ['28 February 2026', '1 March 2026', '9 March 2026']) {
      await expect(day(page, label, name)).toBeDisabled()
    }
    for (const name of ['10 March 2026', '17 March 2026', '23 March 2026']) {
      await expect(day(page, label, name)).toBeEnabled()
    }
    for (const name of ['24 March 2026', '31 March 2026', '1 April 2026']) {
      await expect(day(page, label, name)).toBeDisabled()
    }
  })

  test('previous and next month buttons are disabled', async ({ page }) => {
    await open(page, 'Appointment date')
    const dialog = calendar(page, 'Appointment date')
    await expect(dialog.getByRole('button', { name: 'Choose month' })).toHaveText('March 2026')
    await expect(dialog.getByRole('button', { name: 'Previous month' })).toBeDisabled()
    await expect(dialog.getByRole('button', { name: 'Next month' })).toBeDisabled()
  })

  test('in the month view only March 2026 can be chosen', async ({ page }) => {
    await open(page, 'Appointment date')
    const dialog = calendar(page, 'Appointment date')
    await dialog.getByRole('button', { name: 'Choose month' }).click()

    await expect(dialog.getByRole('button', { name: 'Mar', exact: true })).toBeEnabled()
    await expect(dialog.getByRole('button', { name: 'Feb', exact: true })).toBeDisabled()
    await expect(dialog.getByRole('button', { name: 'Apr', exact: true })).toBeDisabled()
    await expect(dialog.getByRole('button', { name: 'Previous year' })).toBeDisabled()
    await expect(dialog.getByRole('button', { name: 'Next year' })).toBeDisabled()
  })

  test('at 1280x500, choosing March in the month view returns to the days of March 2026', async ({
    page,
  }) => {
    // Usability check at a short viewport: the month view is shorter than the day view, so
    // the calendar moves and the page may scroll to reach "Mar". The scroll-away tests in
    // "page" are the ones that cover the calendar staying shown when its input leaves view.
    await page.setViewportSize({ width: 1280, height: 500 })
    await open(page, 'Appointment date')
    const dialog = calendar(page, 'Appointment date')
    await dialog.getByRole('button', { name: 'Choose month' }).click()
    await dialog.getByRole('button', { name: 'Mar', exact: true }).click()

    await expect(dialog.getByRole('button', { name: 'Choose month' })).toHaveText('March 2026')
    await day(page, 'Appointment date', '23 March 2026').click()
    await expect(status(page, 'Date with min/max')).toHaveText('Selected: Mar 23, 2026')
  })

  test('picking the first and the last allowed day works', async ({ page }) => {
    await open(page, 'Appointment date')
    await day(page, 'Appointment date', '10 March 2026').click()
    await expect(status(page, 'Date with min/max')).toHaveText('Selected: Mar 10, 2026')

    await open(page, 'Appointment date')
    await day(page, 'Appointment date', '23 March 2026').click()
    await expect(status(page, 'Date with min/max')).toHaveText('Selected: Mar 23, 2026')
    await expect(input(page, 'Appointment date')).toHaveText('Mar 23, 2026')
  })

  test('the clear button empties the chosen appointment', async ({ page }) => {
    await open(page, 'Appointment date')
    await day(page, 'Appointment date', '17 March 2026').click()
    await expect(status(page, 'Date with min/max')).toHaveText('Selected: Mar 17, 2026')

    await page.getByRole('button', { name: 'Clear appointment date' }).click()
    await expect(status(page, 'Date with min/max')).toHaveText('Nothing selected')
  })

  test('reopening the calendar shows only the chosen day as pressed; disabled days are not', async ({
    page,
  }) => {
    await open(page, 'Appointment date')
    await day(page, 'Appointment date', '17 March 2026').click()
    await open(page, 'Appointment date')

    await expect(
      calendar(page, 'Appointment date').getByRole('button', {
        name: '17 March 2026',
        exact: true,
        pressed: true,
      }),
    ).toBeVisible()
    await expect(pressedDays(page, 'Appointment date')).toHaveCount(1)
    await expectNotPressed(page, 'Appointment date', '16 March 2026')
    await expectNotPressed(page, 'Appointment date', '9 March 2026')
    await expectNotPressed(page, 'Appointment date', '24 March 2026')
  })

  test('Escape closes the calendar once focus has moved into it', async ({ page }) => {
    await open(page, 'Appointment date')
    // Documented challenge: Escape closes the calendar only once focus is inside it.
    // Previous month is disabled here, so the focus trap lands on the month title instead.
    await expect(
      calendar(page, 'Appointment date').getByRole('button', { name: 'Choose month' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(calendar(page, 'Appointment date')).toBeHidden()
  })

  // Every limit comes from today, so the days around the end of a month and of a year matter.
  for (const c of [
    {
      name: 'the window ends on the last day of the month',
      now: '2026-03-17T10:00:00',
      text: 'Appointments are available from Mar 18, 2026 to Mar 31, 2026.',
      month: 'March 2026',
      allowed: ['18 March 2026', '31 March 2026'],
      notAllowed: ['17 March 2026', '1 April 2026'],
      nextMonth: false,
    },
    {
      name: 'the window ends on the first day of the next month',
      now: '2026-03-18T10:00:00',
      text: 'Appointments are available from Mar 19, 2026 to Apr 1, 2026.',
      month: 'March 2026',
      allowed: ['19 March 2026', '1 April 2026'],
      notAllowed: ['18 March 2026', '2 April 2026'],
      nextMonth: true,
    },
    {
      name: 'on the last day of a year the calendar opens on January',
      now: '2026-12-31T10:00:00',
      text: 'Appointments are available from Jan 1, 2027 to Jan 14, 2027.',
      month: 'January 2027',
      allowed: ['1 January 2027', '14 January 2027'],
      notAllowed: ['31 December 2026', '15 January 2027'],
      nextMonth: false,
    },
  ]) {
    test(`today is ${c.now.slice(0, 10)}: ${c.name}`, async ({ page }) => {
      const label = 'Appointment date'
      await loadOn(page, c.now)
      await expect(page.getByText(c.text, { exact: true })).toBeVisible()

      await open(page, label)
      await expect(control(page, label, 'Choose month')).toHaveText(c.month)
      for (const name of c.allowed) await expect(day(page, label, name)).toBeEnabled()
      for (const name of c.notAllowed) await expect(day(page, label, name)).toBeDisabled()
      await expect(control(page, label, 'Previous month')).toBeDisabled()
      await expect(control(page, label, 'Next month')).toBeEnabled({ enabled: c.nextMonth })
    })
  }

  test('a window that crosses into the next month lets the user go there and no further', async ({
    page,
  }) => {
    const label = 'Appointment date'
    await loadOn(page, '2026-03-25T10:00:00')
    await openWithFocusInside(page, label)
    await control(page, label, 'Next month').click()

    await expect(control(page, label, 'Choose month')).toHaveText('April 2026')
    await expect(control(page, label, 'Next month')).toBeDisabled()
    await expect(control(page, label, 'Previous month')).toBeFocused()
    await expect(day(page, label, '9 April 2026')).toBeDisabled()
    await day(page, label, '8 April 2026').click()
    await expect(status(page, 'Date with min/max')).toHaveText('Selected: Apr 8, 2026')
  })

  test('the user can go back from the next month to the first one and no further', async ({
    page,
  }) => {
    const label = 'Appointment date'
    await loadOn(page, '2026-03-25T10:00:00')
    await openWithFocusInside(page, label)
    await control(page, label, 'Next month').click()
    await expect(control(page, label, 'Choose month')).toHaveText('April 2026')
    await control(page, label, 'Previous month').click()

    await expect(control(page, label, 'Choose month')).toHaveText('March 2026')
    await expect(control(page, label, 'Previous month')).toBeDisabled()
    await expect(control(page, label, 'Choose month')).toBeFocused()
  })
})

test.describe('today', () => {
  for (const label of ['Delivery date', 'Trip dates']) {
    for (const { now, month, yesterday, today } of [
      { now: TODAY, month: 'March 2026', yesterday: '8 March 2026', today: '9 March 2026' },
      {
        now: '2031-08-15T10:00:00',
        month: 'August 2031',
        yesterday: '14 August 2031',
        today: '15 August 2031',
      },
    ]) {
      test(`${label}: opens on the current month and allows no past days: ${month}`, async ({
        page,
      }) => {
        await loadOn(page, now)
        await open(page, label)
        await expect(control(page, label, 'Choose month')).toHaveText(month)
        await expect(day(page, label, yesterday)).toBeDisabled()
        await expect(day(page, label, today)).toBeEnabled()
        await expect(control(page, label, 'Previous month')).toBeDisabled()
        await expect(control(page, label, 'Next month')).toBeEnabled()
      })
    }

    test(`${label}: after "Previous month" disables itself, focus is on "Choose month" and Escape closes the calendar`, async ({
      page,
    }) => {
      await openWithFocusInside(page, label)
      await control(page, label, 'Next month').click()
      await expect(control(page, label, 'Choose month')).toHaveText('April 2026')
      await control(page, label, 'Previous month').click()

      await expect(control(page, label, 'Choose month')).toHaveText('March 2026')
      await expect(control(page, label, 'Choose month')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(calendar(page, label)).toBeHidden()
    })
  }

  for (const label of Object.keys(sectionOf)) {
    test(`${label}: today, and no other day, is marked as the current date`, async ({ page }) => {
      await open(page, label)
      await expectOnlyTodayMarked(page, label, '9 March 2026')
    })

    test(`${label}: today has a visible border and the days next to it have none`, async ({
      page,
    }) => {
      await open(page, label)
      await expectTodayBorder(page, label, '9 March 2026', ['8 March 2026', '10 March 2026'])
    })

    test(`${label}: reopening the calendar puts focus on the chosen day`, async ({ page }) => {
      await open(page, label)
      await day(page, label, '12 March 2026').click()
      // A range needs a second day; the calendar closes after it.
      if (label === 'Trip dates') await day(page, label, '20 March 2026').click()
      await expect(calendar(page, label)).toBeHidden()

      await open(page, label)
      await expect(day(page, label, '12 March 2026')).toBeFocused()
    })
  }

  test('Appointment date: today is marked also when it shows in the grid of the next month', async ({
    page,
  }) => {
    const label = 'Appointment date'
    await loadOn(page, '2026-03-30T10:00:00')
    await open(page, label)
    await control(page, label, 'Next month').click()
    await expect(control(page, label, 'Choose month')).toHaveText('April 2026')
    await expect(day(page, label, '30 March 2026')).toBeDisabled()
    await expectOnlyTodayMarked(page, label, '30 March 2026')
  })
})

// The page reads the date again when an input is clicked, not by itself.
test.describe('page left open past midnight', () => {
  const beforeMidnight = '2026-03-09T23:59:00'
  const afterMidnight = '2026-03-10T00:01:00'

  for (const { label, allowed, notAllowed } of [
    { label: 'Delivery date', allowed: ['10 March 2026'], notAllowed: ['9 March 2026'] },
    { label: 'Trip dates', allowed: ['10 March 2026'], notAllowed: ['9 March 2026'] },
    {
      label: 'Appointment date',
      allowed: ['11 March 2026', '24 March 2026'],
      notAllowed: ['10 March 2026', '25 March 2026'],
    },
  ]) {
    test(`${label}: a click on the input moves the limits, the mark and the appointment text to the new day`, async ({
      page,
    }) => {
      await loadOn(page, beforeMidnight)
      await expect(
        page.getByText('Appointments are available from Mar 10, 2026 to Mar 23, 2026.'),
      ).toBeVisible()
      await page.clock.setFixedTime(new Date(afterMidnight))

      await open(page, label)
      for (const name of allowed) await expect(day(page, label, name)).toBeEnabled()
      for (const name of notAllowed) await expect(day(page, label, name)).toBeDisabled()
      await expectOnlyTodayMarked(page, label, '10 March 2026')
      await expectTodayBorder(page, label, '10 March 2026', ['9 March 2026'])
      await expect(
        page.getByText('Appointments are available from Mar 11, 2026 to Mar 24, 2026.'),
      ).toBeVisible()
    })

    test(`${label}: a calendar that is already open does not change`, async ({ page }) => {
      // Paused clock, so that midnight passes on the page's own timers too. The page is loaded
      // at 23:58 and paused at 23:59.
      await loadWithPausedClock(page, new Date('2026-03-09T23:58:00').getTime())
      await openPaused(page, label)
      await expectOnlyTodayMarked(page, label, '9 March 2026')
      await page.clock.runFor(120_000)
      // Proves that for the page it is the next day now.
      expect(await page.evaluate(() => new Date().getDate())).toBe(10)

      await expectStaysOpen(page, label)
      await expectOnlyTodayMarked(page, label, '9 March 2026')
      await expectTodayBorder(page, label, '9 March 2026', ['10 March 2026'])
      // The first allowed day is still the old one.
      const first = label === 'Appointment date' ? '10 March 2026' : '9 March 2026'
      await expect(day(page, label, first)).toBeEnabled()
    })
  }

  test('a chosen appointment stays chosen when its day is no longer allowed', async ({ page }) => {
    const label = 'Appointment date'
    await loadOn(page, '2026-03-30T10:00:00')
    await open(page, label)
    await day(page, label, '31 March 2026').click()
    await expect(status(page, 'Date with min/max')).toHaveText('Selected: Mar 31, 2026')
    await expect(calendar(page, label)).toBeHidden()
    await page.clock.setFixedTime(new Date('2026-03-31T00:01:00'))

    await open(page, label)
    await expect(day(page, label, '31 March 2026')).toBeDisabled()
    await expect(day(page, label, '31 March 2026')).toHaveAttribute('aria-pressed', 'true')
    await expect(status(page, 'Date with min/max')).toHaveText('Selected: Mar 31, 2026')
  })

  // A disabled day can't take the focus, and without focus inside, Escape would not close the
  // calendar.
  for (const { label, now, next, picks } of [
    {
      label: 'Delivery date',
      now: beforeMidnight,
      next: afterMidnight,
      picks: ['9 March 2026'],
    },
    {
      label: 'Trip dates',
      now: beforeMidnight,
      next: afterMidnight,
      picks: ['9 March 2026', '12 March 2026'],
    },
    {
      label: 'Appointment date',
      now: '2026-03-30T23:59:00',
      next: '2026-03-31T00:01:00',
      picks: ['31 March 2026'],
    },
  ]) {
    test(`${label}: when the chosen day is no longer allowed, focus goes to "Choose month" and Escape closes the calendar`, async ({
      page,
    }) => {
      await loadOn(page, now)
      await open(page, label)
      for (const name of picks) await day(page, label, name).click()
      await expect(calendar(page, label)).toBeHidden()
      await page.clock.setFixedTime(new Date(next))

      await open(page, label)
      await expect(day(page, label, picks[0])).toBeDisabled()
      await expect(control(page, label, 'Choose month')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(calendar(page, label)).toBeHidden()
    })
  }
})
