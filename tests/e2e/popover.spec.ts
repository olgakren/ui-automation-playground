import { expect, test, type Page } from '@playwright/test'

// Every popover is a dialog named after its trigger (aria-labelledby points at the trigger
// button). The click popovers are portalled outside `main`, so tests reach them from `page`,
// never scoped to a section: that is the point of the page's portal challenge.
const trigger = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const popover = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true })

// The hover card shows "opens after 300 ms and closes 200 ms after the pointer leaves".
// Rule 8: a timed open or close, and a stays-open check, advance the paused clock by the
// longest delay shown on the page plus 1000 ms.
const HOVER_WAIT = 300 + 1000
// A user's open or close (click, Escape) with the clock paused: the transition needs 1000 ms.
const USER_WAIT = 1000

const T = new Date('2026-12-21T10:00:00').getTime()

// Installs a fake clock before the page loads and pauses it right after, so timers and
// transitions move only on runFor (rule 8, "Timed checks" in test-writer.md).
async function gotoWithPausedClock(page: Page) {
  await page.clock.install({ time: T })
  await page.goto('overlays/popover')
  await page.clock.pauseAt(T + 60_000)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Popover')
}

test.describe('page', () => {
  test('shows the heading and three sections with their controls', async ({ page }) => {
    await page.goto('overlays/popover')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Popover')

    const placement = page.getByRole('region', { name: 'Placement' })
    await expect(placement.getByRole('heading', { level: 2, name: 'Placement' })).toBeVisible()
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      await expect(placement.getByRole('button', { name: side, exact: true })).toBeVisible()
    }

    const hover = page.getByRole('region', { name: 'On hover' })
    await expect(hover.getByRole('heading', { level: 2, name: 'On hover' })).toBeVisible()
    await expect(hover.getByRole('button', { name: 'Shipping info' })).toBeVisible()
    await expect(hover.getByRole('status', { name: 'On hover' })).toHaveText('Nothing opened yet')

    const form = page.getByRole('region', { name: 'With a form' })
    await expect(form.getByRole('heading', { level: 2, name: 'With a form' })).toBeVisible()
    await expect(form.getByRole('button', { name: 'Edit nickname' })).toBeVisible()
    await expect(form.getByRole('status', { name: 'With a form' })).toHaveText(
      'Nickname: quiet_heron',
    )

    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test.describe('Placement', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('overlays/popover')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Popover')
  })

  const cases = [
    { side: 'Top', text: 'I open above the button.' },
    { side: 'Right', text: 'I open to the right of the button.' },
    { side: 'Bottom', text: 'I open below the button.' },
    { side: 'Left', text: 'I open to the left of the button.' },
  ]

  for (const { side, text } of cases) {
    test(`each placement opens on its side: ${side}`, async ({ page }) => {
      const button = trigger(page, side)
      await expect(button).toHaveAttribute('aria-expanded', 'false')
      await button.click()

      const dropdown = popover(page, side)
      await expect(dropdown).toBeVisible()
      await expect(dropdown).toHaveText(text)
      await expect(button).toHaveAttribute('aria-expanded', 'true')
      // The popover is portalled: it is not inside main, next to its trigger.
      await expect(page.getByRole('main').getByRole('dialog')).toHaveCount(0)

      // floating-ui positions the dropdown after it mounts (it can sit at 0,0 for a frame),
      // so the position check retries until it holds.
      await expect(async () => {
        const t = await button.boundingBox()
        const d = await dropdown.boundingBox()
        if (!t || !d) throw new Error('trigger or dropdown has no bounding box')
        const tCenterX = t.x + t.width / 2
        const tCenterY = t.y + t.height / 2
        const dCenterX = d.x + d.width / 2
        const dCenterY = d.y + d.height / 2
        switch (side) {
          case 'Top':
            expect(d.y + d.height).toBeLessThanOrEqual(t.y)
            expect(Math.abs(dCenterX - tCenterX)).toBeLessThan(2)
            break
          case 'Bottom':
            expect(d.y).toBeGreaterThanOrEqual(t.y + t.height)
            expect(Math.abs(dCenterX - tCenterX)).toBeLessThan(2)
            break
          case 'Right':
            expect(d.x).toBeGreaterThanOrEqual(t.x + t.width)
            expect(Math.abs(dCenterY - tCenterY)).toBeLessThan(2)
            break
          case 'Left':
            expect(d.x + d.width).toBeLessThanOrEqual(t.x)
            expect(Math.abs(dCenterY - tCenterY)).toBeLessThan(2)
            break
        }
      }).toPass()
    })
  }

  test('click popover closes on Escape and outside click', async ({ page }) => {
    await trigger(page, 'Bottom').click()
    await expect(popover(page, 'Bottom')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(popover(page, 'Bottom')).toBeHidden()
    await expect(trigger(page, 'Bottom')).toHaveAttribute('aria-expanded', 'false')

    await trigger(page, 'Bottom').click()
    await expect(popover(page, 'Bottom')).toBeVisible()
    await page.getByRole('heading', { level: 1 }).click()
    await expect(popover(page, 'Bottom')).toBeHidden()
    await expect(trigger(page, 'Bottom')).toHaveAttribute('aria-expanded', 'false')
  })

  // The page adds its own Escape handling: Mantine Popover alone closes on Escape only when
  // focus is inside the dropdown. Focus is asserted first, so this can't pass by focus
  // having moved into the popover.
  test('Escape closes a popover while focus is still on its trigger', async ({ page }) => {
    await trigger(page, 'Left').click()
    await expect(popover(page, 'Left')).toBeVisible()
    await expect(trigger(page, 'Left')).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(popover(page, 'Left')).toBeHidden()
  })

  test('clicking the trigger again closes its popover', async ({ page }) => {
    await trigger(page, 'Right').click()
    await expect(popover(page, 'Right')).toBeVisible()
    await trigger(page, 'Right').click()
    await expect(popover(page, 'Right')).toBeHidden()
  })

  test('opening another placement closes the first one', async ({ page }) => {
    await trigger(page, 'Top').click()
    await expect(popover(page, 'Top')).toBeVisible()
    await trigger(page, 'Bottom').click()
    await expect(popover(page, 'Bottom')).toBeVisible()
    await expect(popover(page, 'Top')).toBeHidden()
    await expect(page.getByRole('dialog')).toHaveCount(1)
  })
})

test.describe('On hover', () => {
  const card = (page: Page) => popover(page, 'Shipping info')
  const link = (page: Page) => trigger(page, 'Shipping info')

  // With the clock paused, the hover card opens or closes in two steps: the delay timer fires
  // during runFor, React then re-renders (aria-expanded flips) outside the fake clock, and only
  // then does the card's transition schedule its own timer. So a timed open or close advances
  // past the delay, waits for aria-expanded, then advances past the transition.
  async function hoverToOpen(page: Page) {
    await link(page).hover()
    await page.clock.runFor(HOVER_WAIT)
    await expect(link(page)).toHaveAttribute('aria-expanded', 'true')
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeVisible()
  }

  test.beforeEach(async ({ page }) => {
    await gotoWithPausedClock(page)
  })

  test('hover card opens only after its delay', async ({ page }) => {
    await link(page).hover()
    // "Not yet" check (rule 8 exception): before the 300 ms open delay ends.
    await page.clock.runFor(200)
    await expect(link(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(card(page)).toBeHidden()

    await page.clock.runFor(HOVER_WAIT)
    await expect(link(page)).toHaveAttribute('aria-expanded', 'true')
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeVisible()
    await expect(card(page)).toContainText('Orders ship within 2 business days')
  })

  test('hover card stays open while the pointer is inside it', async ({ page }) => {
    await hoverToOpen(page)

    const deliveryTerms = card(page).getByRole('button', { name: 'Delivery terms' })
    await deliveryTerms.hover()
    // Stays open: past the 200 ms close delay, then past the transition a close would start
    // (two steps, see hoverToOpen). A closing card would be hidden by now.
    await page.clock.runFor(HOVER_WAIT)
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeVisible()
    await expect(link(page)).toHaveAttribute('aria-expanded', 'true')

    await deliveryTerms.click()
    await expect(page.getByRole('status', { name: 'On hover' })).toHaveText(
      'Opened: Delivery terms',
    )
  })

  test('hover card closes when the pointer leaves', async ({ page }) => {
    await hoverToOpen(page)

    await page.getByRole('heading', { level: 1 }).hover()
    await page.clock.runFor(HOVER_WAIT)
    await expect(link(page)).toHaveAttribute('aria-expanded', 'false')
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeHidden()
    await expect(page.getByRole('status', { name: 'On hover' })).toHaveText('Nothing opened yet')
  })
})

// The hover card also opens on keyboard focus of its trigger, and its "Delivery terms" button
// comes right after "Shipping info" in the Tab order, so a keyboard user can reach it.
test.describe('On hover, by keyboard', () => {
  const card = (page: Page) => popover(page, 'Shipping info')
  const link = (page: Page) => trigger(page, 'Shipping info')
  const deliveryTerms = (page: Page) => card(page).getByRole('button', { name: 'Delivery terms' })
  const status = (page: Page) => page.getByRole('status', { name: 'On hover' })

  // Focus opens the card through the same timed path as hover (see hoverToOpen above).
  async function focusToOpen(page: Page) {
    await link(page).focus()
    await page.clock.runFor(HOVER_WAIT)
    await expect(link(page)).toHaveAttribute('aria-expanded', 'true')
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeVisible()
  }

  // Tab from the trigger into the card.
  async function tabIntoCard(page: Page) {
    await focusToOpen(page)
    await page.keyboard.press('Tab')
    await expect(deliveryTerms(page)).toBeFocused()
  }

  test.beforeEach(async ({ page }) => {
    await gotoWithPausedClock(page)
  })

  test('Tab from the focused trigger moves into the hover card', async ({ page }) => {
    await tabIntoCard(page)
    // Stays open while focus is inside: past the close delay and a close transition.
    await page.clock.runFor(HOVER_WAIT)
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeVisible()
    await expect(link(page)).toHaveAttribute('aria-expanded', 'true')
  })

  test('Shift+Tab from the card goes back to the trigger and the card stays open', async ({
    page,
  }) => {
    await tabIntoCard(page)
    await page.keyboard.press('Shift+Tab')
    await expect(link(page)).toBeFocused()

    await page.clock.runFor(HOVER_WAIT)
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeVisible()
    await expect(link(page)).toHaveAttribute('aria-expanded', 'true')
  })

  test('Tab out of the card moves on to Edit nickname and the card closes', async ({ page }) => {
    await tabIntoCard(page)
    await page.keyboard.press('Tab')
    await expect(trigger(page, 'Edit nickname')).toBeFocused()

    await page.clock.runFor(HOVER_WAIT)
    await expect(link(page)).toHaveAttribute('aria-expanded', 'false')
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeHidden()
  })

  test('Enter on Delivery terms reports it in the status', async ({ page }) => {
    await tabIntoCard(page)
    await expect(status(page)).toHaveText('Nothing opened yet')
    await page.keyboard.press('Enter')
    await expect(status(page)).toHaveText('Opened: Delivery terms')
  })

  test('Escape inside the card closes it and returns focus to the trigger', async ({ page }) => {
    await tabIntoCard(page)
    await page.keyboard.press('Escape')
    await expect(link(page)).toBeFocused()

    await page.clock.runFor(HOVER_WAIT)
    await expect(link(page)).toHaveAttribute('aria-expanded', 'false')
    await page.clock.runFor(USER_WAIT)
    await expect(card(page)).toBeHidden()
    await expect(status(page)).toHaveText('Nothing opened yet')
  })
})

test.describe('With a form', () => {
  const status = (page: Page) => page.getByRole('status', { name: 'With a form' })
  const form = (page: Page) => popover(page, 'Edit nickname')
  const nickname = (page: Page) => form(page).getByRole('textbox', { name: 'Nickname' })

  async function openForm(page: Page) {
    await trigger(page, 'Edit nickname').click()
    await page.clock.runFor(USER_WAIT)
    await expect(form(page)).toBeVisible()
  }

  test.beforeEach(async ({ page }) => {
    await gotoWithPausedClock(page)
  })

  test('nickname form opens with the current nickname, focused', async ({ page }) => {
    await openForm(page)
    await expect(nickname(page)).toHaveValue('quiet_heron')
    await expect(nickname(page)).toBeFocused()
  })

  test('nickname form saves', async ({ page }) => {
    await openForm(page)
    await nickname(page).fill('bold_otter')
    await form(page).getByRole('button', { name: 'Save' }).click()
    await page.clock.runFor(USER_WAIT)
    await expect(form(page)).toBeHidden()
    await expect(status(page)).toHaveText('Nickname: bold_otter')

    await openForm(page)
    await expect(nickname(page)).toHaveValue('bold_otter')
  })

  test('nickname form saves on Enter', async ({ page }) => {
    await openForm(page)
    await nickname(page).fill('calm_lynx')
    await nickname(page).press('Enter')
    await page.clock.runFor(USER_WAIT)
    await expect(form(page)).toBeHidden()
    await expect(status(page)).toHaveText('Nickname: calm_lynx')
  })

  test('nickname draft is discarded on Escape and outside click', async ({ page }) => {
    // Escape
    await openForm(page)
    await nickname(page).fill('draft_one')
    await page.keyboard.press('Escape')
    await page.clock.runFor(USER_WAIT)
    await expect(form(page)).toBeHidden()
    await expect(status(page)).toHaveText('Nickname: quiet_heron')

    await openForm(page)
    await expect(nickname(page)).toHaveValue('quiet_heron')

    // Outside click
    await nickname(page).fill('draft_two')
    await page.getByRole('heading', { level: 2, name: 'With a form' }).click()
    await page.clock.runFor(USER_WAIT)
    await expect(form(page)).toBeHidden()
    await expect(status(page)).toHaveText('Nickname: quiet_heron')

    await openForm(page)
    await expect(nickname(page)).toHaveValue('quiet_heron')
  })
})
