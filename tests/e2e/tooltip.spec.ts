import { expect, test, type Page } from '@playwright/test'

// Tooltips are portalled outside <main>, so they are always read from `page`, by role.
// Only one tooltip is open at a time in these tests, so `getByRole('tooltip')` is unambiguous;
// the tests that care also check the count.
const tooltip = (page: Page) => page.getByRole('tooltip')
const section = (page: Page, name: string) => page.getByRole('region', { name })
const button = (page: Page, sectionName: string, name: string) =>
  section(page, sectionName).getByRole('button', { name, exact: true })

// Paused clock for the timed checks (rule 8). The gap is longer than any page load.
const T = new Date('2026-03-10T10:00:00').getTime()

test.beforeEach(async ({ page }) => {
  await page.goto('overlays/tooltip')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tooltip')
})

test.describe('page', () => {
  test('shows four sections and no tooltip before the user does anything', async ({ page }) => {
    for (const name of ['Placement', 'With icon', 'With delay', 'Disabled']) {
      await expect(section(page, name).getByRole('heading', { level: 2, name })).toBeVisible()
    }
    await expect(tooltip(page)).toHaveCount(0)
  })

  test('the intro tells the user the disabled button works on hover only', async ({ page }) => {
    await expect(
      page
        .getByRole('main')
        .getByText(
          'Hover a control or move keyboard focus to it to see its tooltip ' +
            '(the disabled button works on hover only). Press Escape or move away to hide it.',
          { exact: true },
        ),
    ).toBeVisible()
  })
})

test.describe('Placement', () => {
  const cases = [
    { name: 'Top', text: 'Tooltip on top' },
    { name: 'Right', text: 'Tooltip on the right' },
    { name: 'Bottom', text: 'Tooltip at the bottom' },
    { name: 'Left', text: 'Tooltip on the left' },
  ]

  for (const { name, text } of cases) {
    test(`each placement shows its tooltip on its side: ${name}`, async ({ page }) => {
      const trigger = button(page, 'Placement', name)
      await trigger.hover()
      await expect(tooltip(page)).toHaveCount(1)
      await expect(tooltip(page)).toHaveText(text)
      await expect(trigger).toHaveAccessibleDescription(text)

      const t = await tooltip(page).boundingBox()
      const b = await trigger.boundingBox()
      if (!t || !b) throw new Error('tooltip or trigger has no box')
      const overlapsHorizontally = t.x < b.x + b.width && t.x + t.width > b.x
      const overlapsVertically = t.y < b.y + b.height && t.y + t.height > b.y

      if (name === 'Top') {
        expect(t.y + t.height).toBeLessThanOrEqual(b.y)
        expect(overlapsHorizontally).toBe(true)
      } else if (name === 'Bottom') {
        expect(t.y).toBeGreaterThanOrEqual(b.y + b.height)
        expect(overlapsHorizontally).toBe(true)
      } else if (name === 'Left') {
        expect(t.x + t.width).toBeLessThanOrEqual(b.x)
        expect(overlapsVertically).toBe(true)
      } else {
        expect(t.x).toBeGreaterThanOrEqual(b.x + b.width)
        expect(overlapsVertically).toBe(true)
      }
    })
  }

  test('moving the pointer away hides the tooltip', async ({ page }) => {
    await button(page, 'Placement', 'Top').hover()
    await expect(tooltip(page)).toHaveText('Tooltip on top')
    await page.getByRole('heading', { level: 1 }).hover()
    await expect(tooltip(page)).toHaveCount(0)
  })
})

test.describe('With icon', () => {
  test('icon button tooltip: hovering "Help" explains what it does', async ({ page }) => {
    const help = button(page, 'With icon', 'Help')
    await help.hover()
    await expect(tooltip(page)).toHaveText('Opens the help center')
    await expect(help).toHaveAccessibleDescription('Opens the help center')
  })

  test('the autosave tooltip shows an icon and "Saved automatically"', async ({ page }) => {
    const trigger = button(page, 'With icon', 'Autosave status')
    await trigger.hover()
    await expect(tooltip(page)).toHaveText('Saved automatically')
    await expect(trigger).toHaveAccessibleDescription('Saved automatically')
    // The icon is decorative (aria-hidden), so no role reaches it; CSS is the only way to
    // check it is there.
    await expect(tooltip(page).locator('svg')).toHaveCount(1)
  })

  test('tooltip also opens on keyboard focus: Tab to "Help"', async ({ page }) => {
    // Start from the control just before "Help" in tab order, then Tab like a keyboard user.
    await button(page, 'Placement', 'Bottom').focus()
    await expect(tooltip(page)).toHaveText('Tooltip at the bottom')
    await page.keyboard.press('Tab')
    const help = button(page, 'With icon', 'Help')
    await expect(help).toBeFocused()
    await expect(tooltip(page).filter({ hasText: 'Opens the help center' })).toBeVisible()
    // The "Bottom" tooltip that focus left closes, leaving only the "Help" one.
    await expect(tooltip(page)).toHaveCount(1)
  })

  test('Escape hides a tooltip opened by focus and keeps focus on the button', async ({ page }) => {
    const help = button(page, 'With icon', 'Help')
    await help.focus()
    await expect(tooltip(page)).toHaveText('Opens the help center')
    await page.keyboard.press('Escape')
    await expect(tooltip(page)).toHaveCount(0)
    await expect(help).toBeFocused()
  })
})

test.describe('With delay', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: T })
    await page.goto('overlays/tooltip')
    await page.clock.pauseAt(T + 60_000)
    await expect(section(page, 'With delay').getByText('Opens after 1 s')).toBeVisible()
  })

  test('delayed tooltip appears after a delay', async ({ page }) => {
    await button(page, 'With delay', 'Slow tooltip').hover()
    // "Not yet" check: half of the shown 1 s delay has passed.
    await page.clock.runFor(500)
    await expect(tooltip(page)).toHaveCount(0)
    // Past the delay plus margin (500 + 1500 = 1 s delay + 1000).
    await page.clock.runFor(1500)
    await expect(tooltip(page)).toHaveText('Thanks for waiting')
  })

  test('keyboard focus opens the slow tooltip without the hover delay', async ({ page }) => {
    await button(page, 'With delay', 'Slow tooltip').focus()
    // Well before the 1 s hover delay ends: the tooltip must already be there.
    await page.clock.runFor(500)
    await expect(tooltip(page)).toHaveText('Thanks for waiting')
  })
})

test.describe('Disabled', () => {
  test('disabled button still explains itself', async ({ page }) => {
    const del = button(page, 'Disabled', 'Delete')
    await expect(del).toBeDisabled()
    // The disabled button takes no pointer events, so the pointer lands on its wrapper,
    // which owns the tooltip. `force` skips the actionability check that a disabled
    // element would otherwise fail.
    await del.hover({ force: true })
    await expect(tooltip(page)).toHaveText('You need edit rights')
  })

  test('the hint says hover only, and Tab skips the disabled button without opening its tooltip', async ({
    page,
  }) => {
    // Paused clock (rule 8): the check that no tooltip opens must not pass while one is
    // still closing or about to open.
    await page.clock.install({ time: T })
    await page.goto('overlays/tooltip')
    await page.clock.pauseAt(T + 60_000)

    const disabled = section(page, 'Disabled')
    // Substring match: the sentence is the second one in the section's description.
    await expect(
      disabled.getByText("Hover only: a disabled button can't take keyboard focus."),
    ).toBeVisible()
    const del = button(page, 'Disabled', 'Delete')
    await expect(del).toBeDisabled()

    // "Slow tooltip" is the control just before "Delete" in the page.
    const slow = button(page, 'With delay', 'Slow tooltip')
    await slow.focus()
    await page.clock.runFor(1000)
    await expect(tooltip(page)).toHaveText('Thanks for waiting')

    await page.keyboard.press('Tab')
    await expect(slow).not.toBeFocused()
    // The page shows no delay for this tooltip: at least 1000 ms lets the "Slow tooltip"
    // one finish closing and gives a wrongly opening "Delete" tooltip time to appear.
    await page.clock.runFor(1000)
    await expect(tooltip(page)).toHaveCount(0)
  })
})
