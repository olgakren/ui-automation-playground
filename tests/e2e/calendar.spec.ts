import { expect, test, type Locator, type Page } from '@playwright/test'

// Nothing on this page is timed: a click or a key press takes effect at once. So the clock isn't
// paused; setFixedTime only decides which day is today and leaves timers running.
const TODAY = '2027-05-14T12:00:00'

type SectionName = 'Single date' | 'Date range'
const SECTIONS: SectionName[] = ['Single date', 'Date range']
const EMPTY = 'Nothing selected'
// Status lines shorten the month ("Jun 3, 2027"); headings and day names don't ("3 June 2027").

// Both calendars have the same controls, so everything is looked up inside its own region.
const section = (page: Page, name: SectionName) => page.getByRole('region', { name, exact: true })
const status = (page: Page, name: SectionName) => page.getByRole('status', { name, exact: true })
const clearButton = (page: Page, name: SectionName) =>
  section(page, name).getByRole('button', { name: `Clear ${name.toLowerCase()}`, exact: true })

// Any button of a calendar: "Next month", "Mar", "2027", "14 May 2027". `exact` matters for days:
// "1 May 2027" is also inside "11 May 2027", "21 May 2027" and "31 May 2027".
const button = (calendar: Locator, name: string) =>
  calendar.getByRole('button', { name, exact: true })

// The month in the header is the text of the "Choose month" button.
const monthHeading = (calendar: Locator) => button(calendar, 'Choose month')

// Hidden days of the neighbouring months stay in the DOM and keep their attributes, so checks on
// which days are pressed look at them too.
const pressedDays = (calendar: Locator) =>
  calendar.getByRole('button', { pressed: true, includeHidden: true })

// CSS: getByRole has no filter for aria-current, and this one must also see hidden days.
const todayMarks = (calendar: Locator) => calendar.locator('[aria-current="date"]')

async function expectPressed(calendar: Locator, days: string[]) {
  await expect(pressedDays(calendar)).toHaveCount(days.length)
  for (const day of days) {
    await expect(button(calendar, day)).toHaveAttribute('aria-pressed', 'true')
  }
}

// Reads the attribute: `pressed: false` would also match a button with no aria-pressed at all.
async function expectNotPressed(calendar: Locator, days: string[]) {
  for (const day of days) {
    await expect(button(calendar, day)).toHaveAttribute('aria-pressed', 'false')
  }
}

async function openPage(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now))
  await page.goto('extra/calendar')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Calendar')
}

// Makes a full selection in either section and checks it, so that a later "it is empty" or
// "it is kept" has something to prove.
async function select(page: Page, name: SectionName) {
  const calendar = section(page, name)
  await button(calendar, '10 May 2027').click()
  if (name === 'Single date') {
    await expect(status(page, name)).toHaveText('Selected: May 10, 2027')
    await expectPressed(calendar, ['10 May 2027'])
  } else {
    await button(calendar, '20 May 2027').click()
    await expect(status(page, name)).toHaveText('Selected: May 10, 2027 to May 20, 2027')
    await expectPressed(calendar, ['10 May 2027', '20 May 2027'])
  }
}

test.beforeEach(async ({ page }) => {
  await openPage(page, TODAY)
})

test.describe('Both calendars', () => {
  for (const { now, month, today } of [
    { now: TODAY, month: 'May 2027', today: '14 May 2027' },
    { now: '2031-08-15T12:00:00', month: 'August 2031', today: '15 August 2031' },
  ]) {
    test(`both calendars open on the current month and mark today: ${month}`, async ({ page }) => {
      await openPage(page, now)
      for (const name of SECTIONS) {
        const calendar = section(page, name)
        await expect(monthHeading(calendar)).toHaveText(month)
        await expect(todayMarks(calendar)).toHaveCount(1)
        await expect(button(calendar, today)).toHaveAttribute('aria-current', 'date')
        await expect(status(page, name)).toHaveText(EMPTY)
        await expect(pressedDays(calendar)).toHaveCount(0)
      }
    })
  }

  test('leaving the page resets both calendars', async ({ page }) => {
    for (const name of SECTIONS) {
      await select(page, name)
      await button(section(page, name), 'Next month').click()
      await expect(monthHeading(section(page, name))).toHaveText('June 2027')
    }

    // A page reload would reset everything too, and would wipe this mark.
    // CSS: the mark is on <html>, which has no role of its own.
    const html = page.locator('html')
    await html.evaluate((el) => el.setAttribute('data-same-document', 'yes'))
    const menu = page.getByRole('navigation', { name: 'Main menu' })
    await menu.getByRole('link', { name: 'File Download', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('File Download')
    await menu.getByRole('link', { name: 'Calendar', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Calendar')
    await expect(html).toHaveAttribute('data-same-document', 'yes')

    for (const name of SECTIONS) {
      await expect(status(page, name)).toHaveText(EMPTY)
      await expect(monthHeading(section(page, name))).toHaveText('May 2027')
      await expect(pressedDays(section(page, name))).toHaveCount(0)
    }
  })
})

// What both calendars do in the same way, run once per section.
for (const name of SECTIONS) {
  test.describe(name, () => {
    test('today is not marked in another month', async ({ page }) => {
      const calendar = section(page, name)
      await expect(todayMarks(calendar)).toHaveCount(1)
      await button(calendar, 'Next month').click()
      await expect(monthHeading(calendar)).toHaveText('June 2027')
      await expect(todayMarks(calendar)).toHaveCount(0)
    })

    test('days of neighbouring months are not shown', async ({ page }) => {
      const calendar = section(page, name)
      // Visible days only: the hidden ones are in the DOM on purpose.
      await expect(calendar.getByRole('button', { name: /^\d+ \w+ \d{4}$/ })).toHaveCount(31)
      await expect(button(calendar, '1 May 2027')).toBeVisible()
      await expect(button(calendar, '31 May 2027')).toBeVisible()
    })

    test('month, year and decade navigation', async ({ page }) => {
      const calendar = section(page, name)
      await button(calendar, 'Previous month').click()
      await expect(monthHeading(calendar)).toHaveText('April 2027')
      await button(calendar, 'Next month').click()
      await expect(monthHeading(calendar)).toHaveText('May 2027')

      await monthHeading(calendar).click()
      const yearHeading = button(calendar, 'Choose year')
      await expect(yearHeading).toHaveText('2027')
      await button(calendar, 'Previous year').click()
      await expect(yearHeading).toHaveText('2026')
      await button(calendar, 'Next year').click()
      await expect(yearHeading).toHaveText('2027')

      await yearHeading.click()
      await expect(calendar.getByText('2020 – 2029', { exact: true })).toBeVisible()
      // There is no wider view, so this heading is plain text.
      await expect(
        calendar.getByRole('button', { includeHidden: true }).filter({ hasText: '2020 – 2029' }),
      ).toHaveCount(0)
      await button(calendar, 'Next decade').click()
      await expect(calendar.getByText('2030 – 2039', { exact: true })).toBeVisible()
      await button(calendar, 'Previous decade').click()
      await expect(calendar.getByText('2020 – 2029', { exact: true })).toBeVisible()
      await button(calendar, 'Next decade').click()

      await button(calendar, '2031').click()
      await expect(yearHeading).toHaveText('2031')
      await button(calendar, 'Mar').click()
      await expect(monthHeading(calendar)).toHaveText('March 2031')
      await expect(status(page, name)).toHaveText(EMPTY)

      await button(calendar, '5 March 2031').click()
      await expect(status(page, name)).toHaveText(
        name === 'Single date' ? 'Selected: Mar 5, 2031' : 'Start: Mar 5, 2031, end not selected',
      )
    })

    test('Tab stops at the header buttons and at one day, today', async ({ page }) => {
      const calendar = section(page, name)
      await monthHeading(calendar).focus()
      await page.keyboard.press('Shift+Tab')
      await expect(button(calendar, 'Previous month')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(monthHeading(calendar)).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(button(calendar, 'Next month')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(button(calendar, '14 May 2027')).toBeFocused()
      // One more Tab leaves the grid: the other days are reached with the arrow keys.
      await page.keyboard.press('Tab')
      await expect(clearButton(page, name)).toBeFocused()
    })

    test('arrow keys move by day and by week, also into another month', async ({ page }) => {
      const calendar = section(page, name)
      await button(calendar, '14 May 2027').focus()
      for (const [key, day] of [
        ['ArrowRight', '15 May 2027'],
        ['ArrowDown', '22 May 2027'],
        ['ArrowLeft', '21 May 2027'],
        ['ArrowUp', '14 May 2027'],
      ]) {
        await page.keyboard.press(key)
        await expect(button(calendar, day)).toBeFocused()
      }

      await button(calendar, '31 May 2027').focus()
      await page.keyboard.press('ArrowRight')
      await expect(button(calendar, '1 June 2027')).toBeFocused()
      await expect(monthHeading(calendar)).toHaveText('June 2027')
      await page.keyboard.press('ArrowLeft')
      await expect(button(calendar, '31 May 2027')).toBeFocused()
      await expect(monthHeading(calendar)).toHaveText('May 2027')
      // Moving the focus selects nothing.
      await expect(status(page, name)).toHaveText(EMPTY)
      await expect(pressedDays(calendar)).toHaveCount(0)
    })

    test('focus after switching views with the mouse', async ({ page }) => {
      const calendar = section(page, name)
      await monthHeading(calendar).click()
      await expect(button(calendar, 'Choose year')).toBeFocused()
      await button(calendar, 'Choose year').click()
      await expect(button(calendar, '2027')).toBeFocused()
      await button(calendar, '2028').click()
      await expect(button(calendar, 'Jan')).toBeFocused()
      await button(calendar, 'Mar').click()
      await expect(button(calendar, '1 March 2028')).toBeFocused()
      await expect(monthHeading(calendar)).toHaveText('March 2028')
    })

    test('focus after switching views with the keyboard', async ({ page }) => {
      const calendar = section(page, name)
      await monthHeading(calendar).focus()
      await page.keyboard.press('Enter')
      await expect(button(calendar, 'Choose year')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(button(calendar, '2027')).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect(button(calendar, '2028')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(button(calendar, 'Jan')).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect(button(calendar, 'Feb')).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect(button(calendar, 'Mar')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(button(calendar, '1 March 2028')).toBeFocused()
      await expect(monthHeading(calendar)).toHaveText('March 2028')
    })

    test('there are no hidden keyboard shortcuts', async ({ page }) => {
      const calendar = section(page, name)
      await expect(monthHeading(calendar)).toHaveText('May 2027')
      await button(calendar, '14 May 2027').focus()
      await expect(button(calendar, '14 May 2027')).toBeFocused()

      await page.keyboard.press('y')
      await expect(monthHeading(calendar)).toHaveText('May 2027')
      await expect(button(calendar, '14 May 2027')).toBeFocused()

      // With Control an arrow key does what it does alone: a week down, not another year.
      await page.keyboard.press('Control+ArrowDown')
      await expect(button(calendar, '21 May 2027')).toBeFocused()
      await expect(monthHeading(calendar)).toHaveText('May 2027')
    })

    test('clear keeps the month on screen', async ({ page }) => {
      const calendar = section(page, name)
      await select(page, name)
      await button(calendar, 'Next month').click()
      await expect(monthHeading(calendar)).toHaveText('June 2027')

      await clearButton(page, name).click()
      await expect(status(page, name)).toHaveText(EMPTY)
      await expect(monthHeading(calendar)).toHaveText('June 2027')
      await expect(clearButton(page, name)).toBeFocused()

      await button(calendar, 'Previous month').click()
      await expect(monthHeading(calendar)).toHaveText('May 2027')
      await expect(pressedDays(calendar)).toHaveCount(0)
    })

    test('clear keeps the month list open', async ({ page }) => {
      const calendar = section(page, name)
      await select(page, name)
      await monthHeading(calendar).click()
      await expect(button(calendar, 'Choose year')).toHaveText('2027')

      await clearButton(page, name).click()
      await expect(status(page, name)).toHaveText(EMPTY)
      await expect(button(calendar, 'Choose year')).toHaveText('2027')
      await expect(button(calendar, 'May')).toBeVisible()
      await expect(clearButton(page, name)).toBeFocused()

      await button(calendar, 'May').click()
      await expect(monthHeading(calendar)).toHaveText('May 2027')
      await expect(pressedDays(calendar)).toHaveCount(0)
    })
  })
}

test.describe('Single date', () => {
  const NAME = 'Single date'

  test('picking a day', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, '14 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 14, 2027')
    await expectPressed(calendar, ['14 May 2027'])
    // Each of the other 30 days says that it is not pressed.
    // CSS: `pressed: false` would also match a day with no aria-pressed at all.
    await expect(
      calendar
        .getByRole('button', { name: /^\d+ May 2027$/ })
        .and(page.locator('[aria-pressed="false"]')),
    ).toHaveCount(30)

    await expect(status(page, 'Date range')).toHaveText(EMPTY)
    await expect(pressedDays(section(page, 'Date range'))).toHaveCount(0)
  })

  test('clicking the selected day again keeps it', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, '14 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 14, 2027')
    await button(calendar, '14 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 14, 2027')
    await expectPressed(calendar, ['14 May 2027'])
  })

  test('a new day replaces the selected one', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, '14 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 14, 2027')
    await button(calendar, '20 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 20, 2027')
    await expectPressed(calendar, ['20 May 2027'])
    await expectNotPressed(calendar, ['14 May 2027'])
  })

  test('clear empties the single date', async ({ page }) => {
    const calendar = section(page, NAME)
    await select(page, NAME)
    // The second click has nothing to clear and changes nothing.
    for (let click = 1; click <= 2; click++) {
      await clearButton(page, NAME).click()
      await expect(status(page, NAME)).toHaveText(EMPTY)
      await expect(pressedDays(calendar)).toHaveCount(0)
      await expect(clearButton(page, NAME)).toBeFocused()
      await expect(clearButton(page, NAME)).toBeEnabled()
      await expect(monthHeading(calendar)).toHaveText('May 2027')
    }
  })

  test('clear leaves the date range alone', async ({ page }) => {
    await select(page, NAME)
    await select(page, 'Date range')
    await clearButton(page, NAME).click()
    await expect(status(page, NAME)).toHaveText(EMPTY)
    await expect(status(page, 'Date range')).toHaveText('Selected: May 10, 2027 to May 20, 2027')
  })

  test('Enter and Space select the focused day', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, '14 May 2027').focus()
    await page.keyboard.press('Enter')
    await expect(status(page, NAME)).toHaveText('Selected: May 14, 2027')
    await page.keyboard.press('ArrowRight')
    await expect(button(calendar, '15 May 2027')).toBeFocused()
    await page.keyboard.press('Space')
    await expect(status(page, NAME)).toHaveText('Selected: May 15, 2027')
    await expectPressed(calendar, ['15 May 2027'])
  })
})

test.describe('Date range', () => {
  const NAME = 'Date range'

  test('range', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, '10 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Start: May 10, 2027, end not selected')
    await expectPressed(calendar, ['10 May 2027'])
    await button(calendar, '20 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 10, 2027 to May 20, 2027')
    await expectPressed(calendar, ['10 May 2027', '20 May 2027'])
    await expectNotPressed(calendar, ['9 May 2027', '15 May 2027', '21 May 2027'])

    await expect(status(page, 'Single date')).toHaveText(EMPTY)
    await expect(pressedDays(section(page, 'Single date'))).toHaveCount(0)
  })

  test('range across two months', async ({ page }) => {
    const calendar = section(page, NAME)
    // Visible days only, unlike everywhere else: the hidden 3 June in the May grid is pressed too.
    const visiblePressedDays = calendar.getByRole('button', { pressed: true })

    await button(calendar, '28 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Start: May 28, 2027, end not selected')
    await button(calendar, 'Next month').click()
    await expect(monthHeading(calendar)).toHaveText('June 2027')
    await button(calendar, '3 June 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 28, 2027 to Jun 3, 2027')
    await expect(visiblePressedDays).toHaveCount(1)
    await expect(visiblePressedDays).toHaveAccessibleName('3 June 2027')

    await button(calendar, 'Previous month').click()
    await expect(monthHeading(calendar)).toHaveText('May 2027')
    await expect(visiblePressedDays).toHaveCount(1)
    await expect(visiblePressedDays).toHaveAccessibleName('28 May 2027')
  })

  test('reverse order', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, '20 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Start: May 20, 2027, end not selected')
    await button(calendar, '10 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 10, 2027 to May 20, 2027')
    await expectPressed(calendar, ['10 May 2027', '20 May 2027'])
  })

  test('one-day range', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, '14 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Start: May 14, 2027, end not selected')
    await button(calendar, '14 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Selected: May 14, 2027 to May 14, 2027')
    await expectPressed(calendar, ['14 May 2027'])

    await button(calendar, '20 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Start: May 20, 2027, end not selected')
    await expectPressed(calendar, ['20 May 2027'])
  })

  test('clear on a half-picked range', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, '10 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Start: May 10, 2027, end not selected')
    await expectPressed(calendar, ['10 May 2027'])

    await clearButton(page, NAME).click()
    await expect(status(page, NAME)).toHaveText(EMPTY)
    await expect(pressedDays(calendar)).toHaveCount(0)
    await expect(clearButton(page, NAME)).toBeFocused()

    // The calendar has forgotten 10 May too: this click is a start, not an end.
    await button(calendar, '20 May 2027').click()
    await expect(status(page, NAME)).toHaveText('Start: May 20, 2027, end not selected')
    await expectPressed(calendar, ['20 May 2027'])
  })

  test('clear on a full range', async ({ page }) => {
    const calendar = section(page, NAME)
    await select(page, 'Single date')
    await select(page, NAME)
    // The second click has nothing to clear and changes nothing.
    for (let click = 1; click <= 2; click++) {
      await clearButton(page, NAME).click()
      await expect(status(page, NAME)).toHaveText(EMPTY)
      await expect(pressedDays(calendar)).toHaveCount(0)
      await expect(clearButton(page, NAME)).toBeFocused()
      await expect(clearButton(page, NAME)).toBeEnabled()
      await expect(monthHeading(calendar)).toHaveText('May 2027')
    }
    await expect(status(page, 'Single date')).toHaveText('Selected: May 10, 2027')
  })

  test('a whole range by keyboard, across two months', async ({ page }) => {
    const calendar = section(page, NAME)
    await button(calendar, 'Next month').focus()
    await page.keyboard.press('Tab')
    for (const day of ['14 May 2027', '21 May 2027', '28 May 2027']) {
      await expect(button(calendar, day)).toBeFocused()
      if (day !== '28 May 2027') await page.keyboard.press('ArrowDown')
    }
    await page.keyboard.press('Enter')
    await expect(status(page, NAME)).toHaveText('Start: May 28, 2027, end not selected')
    await page.keyboard.press('ArrowDown')
    await expect(button(calendar, '4 June 2027')).toBeFocused()
    await page.keyboard.press('Space')
    await expect(status(page, NAME)).toHaveText('Selected: May 28, 2027 to Jun 4, 2027')
  })
})
