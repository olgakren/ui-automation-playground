import { expect, test, type Locator, type Page } from '@playwright/test'

// Every test runs on a paused clock (rule 8, "Timed checks" in test-writer.md): toast timers move
// only on runFor. The CSS part of a toast's animation (opacity, slide) still runs in real time.
//
// A toast closes in two steps: its duration timer (or a click) starts the exit animation, and
// only then does a second timer start, which removes the toast from the page. A toast has no
// aria-expanded to wait on between the two, so the tests read its opacity, the one thing that
// tells the phases apart: 1 = open, 0 = closing. toBeVisible can't tell them, because it ignores
// opacity and passes for a toast that is already closing. See expectOpen, expectCloses and
// expectStaysOpen.

const T = new Date('2026-12-22T10:00:00').getTime()

// The hidden exit transition plus margin (rule 8).
const TRANSITION_WAIT = 1000
// How far past its duration a toast is checked to be closing. It must stay below the exit
// transition (250 ms), so that the toast is still on the page, fading, when it is checked.
const JUST_AFTER = 100

const TITLE = 'Report ready'
const MESSAGE = 'You can download it now.'
const POSITIONS = [
  'Top left',
  'Top center',
  'Top right',
  'Bottom left',
  'Bottom center',
  'Bottom right',
] as const
type Position = (typeof POSITIONS)[number]
type Box = { x: number; y: number; width: number; height: number }

const position = (page: Page) => page.getByRole('combobox', { name: 'Position' })
const options = (page: Page) => page.getByRole('listbox', { name: 'Position' })
const title = (page: Page) => page.getByRole('textbox', { name: 'Title' })
const message = (page: Page) => page.getByRole('textbox', { name: 'Message' })
const duration = (page: Page) => page.getByRole('textbox', { name: 'Duration (ms)' })
const closeOnClick = (page: Page) => page.getByRole('checkbox', { name: 'Close on click' })
const showCloseButton = (page: Page) => page.getByRole('checkbox', { name: 'Show close button' })
const showButton = (page: Page) => page.getByRole('button', { name: 'Show toast' })
const clearAll = (page: Page) => page.getByRole('button', { name: 'Clear all' })
const counter = (page: Page) => page.getByRole('status', { name: 'Toast settings' })

// Toasts render outside <main>, so they are reached from the page.
const toasts = (page: Page) => page.getByRole('alert')
const toast = (page: Page, text: string) => toasts(page).filter({ hasText: text })
const closeToast = (scope: Page | Locator) => scope.getByRole('button', { name: 'Close toast' })

async function choosePosition(page: Page, name: Position) {
  await position(page).click()
  await options(page).getByRole('option', { name, exact: true }).click()
  await expect(position(page)).toHaveValue(name)
  await expect(options(page)).toBeHidden()
}

// On the page and not closing.
async function expectOpen(locator: Locator) {
  await expect(locator).toBeVisible()
  await expect(locator).toHaveCSS('opacity', '1')
}

// Shows a toast that has a free slot. Waiting until it is open also guarantees that its timer
// has started before the test moves the clock.
async function showToast(page: Page, text = TITLE) {
  await title(page).fill(text)
  await showButton(page).click()
  await expectOpen(toast(page, text))
}

// Shows "Toast 1" to "Toast <count>" in the chosen position; only the first three have a slot.
async function showNumbered(page: Page, count: number) {
  for (let i = 1; i <= count; i++) {
    await title(page).fill(`Toast ${i}`)
    await showButton(page).click()
    await expect(counter(page)).toHaveText(`Toasts shown: ${i}`)
  }
  for (let i = 1; i <= Math.min(count, 3); i++) await expectOpen(toast(page, `Toast ${i}`))
}

// The close has started: advance past the exit transition and expect the toast to be gone.
// toHaveCount(0), not toBeHidden: a toast squeezed to zero height would count as hidden.
async function expectClosing(page: Page, locator: Locator) {
  await expect(locator).toHaveCSS('opacity', '0')
  await page.clock.runFor(TRANSITION_WAIT)
  await expect(locator).toHaveCount(0)
}

// A timed close, `ms` before its duration ends: past the duration, wait for the exit to start,
// then past the exit.
async function expectCloses(page: Page, locator: Locator, ms: number) {
  await page.clock.runFor(ms + JUST_AFTER)
  await expectClosing(page, locator)
}

// Stays open: past `ms`, then past the exit that a close would have started. A toast that was
// closing is gone by now, and one that has only just begun to close has opacity below 1.
async function expectStaysOpen(page: Page, locator: Locator, ms = 1000) {
  await page.clock.runFor(ms)
  await page.clock.runFor(TRANSITION_WAIT)
  await expectOpen(locator)
}

// The tests' tsconfig has no DOM lib, so window is reached through globalThis.
const scrollY = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { scrollY: number }).scrollY)

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  expect(box, 'element should be on screen').not.toBeNull()
  return box!
}

// Waits until the toasts have finished sliding in, in real time, so a box measured next is final.
const settle = (locator: Locator) =>
  locator.evaluateAll((els) =>
    Promise.all(
      els.flatMap((el) =>
        el.getAnimations().map((animation: { finished: Promise<unknown> }) => animation.finished),
      ),
    ),
  )

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

// Polls, because toasts slide in over a CSS transition that runs in real time.
async function expectInPosition(page: Page, locator: Locator, name: Position) {
  const { width, height } = page.viewportSize()!
  const [vertical, horizontal] = name.split(' ')
  await expect(async () => {
    const box = await boxOf(locator)
    const top = box.y
    const bottom = height - (box.y + box.height)
    const left = box.x
    const right = width - (box.x + box.width)
    const near = vertical === 'Top' ? top : bottom
    expect(near).toBeGreaterThanOrEqual(0)
    expect(near).toBeLessThan(40)
    if (horizontal === 'center') {
      expect(Math.abs(left - right)).toBeLessThan(4)
    } else {
      const edge = horizontal === 'left' ? left : right
      expect(edge).toBeGreaterThanOrEqual(0)
      expect(edge).toBeLessThan(40)
      expect(horizontal === 'left' ? right : left).toBeGreaterThan(width / 2)
    }
  }).toPass({ timeout: 5_000 })
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: T })
  await page.goto('overlays/toastr')
  await page.clock.pauseAt(T + 60_000)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Toastr')
})

test.describe('Toast settings', () => {
  test('starts with the default settings and no toast', async ({ page }) => {
    const section = page.getByRole('region', { name: 'Toast settings' })
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Toast settings')
    await expect(position(page)).toHaveValue('Top right')
    await expect(title(page)).toHaveValue(TITLE)
    await expect(message(page)).toHaveValue(MESSAGE)
    await expect(duration(page)).toHaveValue('3000')
    const types = page.getByRole('radiogroup', { name: 'Type' })
    await expect(types.getByRole('radio')).toHaveCount(4)
    await expect(types.getByRole('radio', { name: 'Info' })).toBeChecked()
    await expect(closeOnClick(page)).not.toBeChecked()
    await expect(showCloseButton(page)).toBeChecked()
    await expect(showButton(page)).toBeEnabled()
    await expect(clearAll(page)).toBeEnabled()
    await expect(counter(page)).toHaveText('Toasts shown: 0')
    await expect(toasts(page)).toHaveCount(0)

    await position(page).click()
    await expect(options(page).getByRole('option')).toHaveText([...POSITIONS])
  })

  test('"Show toast" is disabled while "Title" is empty or only spaces', async ({ page }) => {
    for (const blank of ['', '   ']) {
      await title(page).fill(blank)
      await expect(showButton(page)).toBeDisabled()
      // Enter in the field must not get around the disabled button.
      await title(page).press('Enter')
      await page.clock.runFor(1000)
      await expect(counter(page)).toHaveText('Toasts shown: 0')
      await expect(toasts(page)).toHaveCount(0)

      await title(page).fill('Backup finished')
      await expect(showButton(page)).toBeEnabled()
    }
  })

  test('"Message" is optional', async ({ page }) => {
    await message(page).fill('')
    await expect(showButton(page)).toBeEnabled()
    await showToast(page)
    await expect(toasts(page)).toHaveText(TITLE)
  })

  test('counter counts every shown toast and survives Clear all', async ({ page }) => {
    await duration(page).fill('0')
    // Five toasts, two of them queued: queued ones count too.
    await showNumbered(page, 5)
    await expect(counter(page)).toHaveText('Toasts shown: 5')

    await clearAll(page).click()
    await page.clock.runFor(TRANSITION_WAIT)
    await expect(toasts(page)).toHaveCount(0)
    await expect(counter(page)).toHaveText('Toasts shown: 5')

    await showToast(page)
    await expect(counter(page)).toHaveText('Toasts shown: 6')
  })
})

test.describe('Duration (ms)', () => {
  test('hint gives the range and says that 0 keeps the toast open', async ({ page }) => {
    await expect(page.getByText('Whole number, 0–60000. 0 keeps the toast open.')).toBeVisible()
    // The hint belongs to the field, so a screen reader reads it there.
    await expect(duration(page)).toHaveAccessibleDescription(/0–60000.*0 keeps the toast open/)
  })

  test('"Show toast" is disabled while the duration is empty', async ({ page }) => {
    await duration(page).fill('')
    await expect(showButton(page)).toBeDisabled()
    await duration(page).press('Enter')
    await page.clock.runFor(1000)
    await expect(counter(page)).toHaveText('Toasts shown: 0')
    await expect(toasts(page)).toHaveCount(0)
    // Leaving the field does not fill in a value.
    await duration(page).blur()
    await expect(duration(page)).toHaveValue('')
    await expect(showButton(page)).toBeDisabled()

    await duration(page).fill('0')
    await expect(showButton(page)).toBeEnabled()
  })

  test('takes digits only', async ({ page }) => {
    for (const typed of ['-5', '1.5', '2e3', 'abc7']) {
      await duration(page).fill('')
      await duration(page).pressSequentially(typed)
      await expect(duration(page)).toHaveValue(/^\d+$/)
    }
  })

  // Mantine's up/down buttons are aria-hidden and out of the Tab order, so a plain getByRole would
  // not see them. The section's own two buttons are listed too: that proves the locator finds buttons.
  test('has no up and down buttons, which a keyboard could not reach', async ({ page }) => {
    const section = page.getByRole('region', { name: 'Toast settings' })
    await expect(section.getByRole('button', { includeHidden: true })).toHaveText([
      'Show toast',
      'Clear all',
    ])
  })

  test('arrow keys change the value and stop at both ends of the range', async ({ page }) => {
    await duration(page).press('ArrowUp')
    await expect(duration(page)).toHaveValue('3001')
    await duration(page).press('ArrowDown')
    await expect(duration(page)).toHaveValue('3000')

    // At each end, a step outwards does nothing and a step back inwards proves the keys work.
    await duration(page).fill('60000')
    await duration(page).press('ArrowUp')
    await expect(duration(page)).toHaveValue('60000')
    await duration(page).press('ArrowDown')
    await expect(duration(page)).toHaveValue('59999')

    await duration(page).fill('0')
    await duration(page).press('ArrowDown')
    await expect(duration(page)).toHaveValue('0')
    await duration(page).press('ArrowUp')
    await expect(duration(page)).toHaveValue('1')
  })

  test('a value above 60000 is corrected on blur, 60000 itself is kept', async ({ page }) => {
    for (const typed of ['60001', '99999', '60000']) {
      await duration(page).fill(typed)
      await expect(duration(page)).toHaveValue(typed)
      await duration(page).blur()
      await expect(duration(page)).toHaveValue('60000')
    }
  })

  const submits = [
    { name: 'Enter, without a blur', submit: (page: Page) => duration(page).press('Enter') },
    { name: 'a click on "Show toast"', submit: (page: Page) => showButton(page).click() },
  ]
  for (const { name, submit } of submits) {
    test(`a toast shown with 99999 closes after 60000: ${name}`, async ({ page }) => {
      await duration(page).fill('99999')
      await submit(page)
      await expect(duration(page)).toHaveValue('60000')
      await expectOpen(toasts(page))

      // "Not yet" check (rule 8 exception): just before the 60000 ms limit.
      await page.clock.runFor(59_900)
      await expectOpen(toasts(page))
      await expectCloses(page, toasts(page), 100)
    })
  }
})

test.describe('Showing a toast', () => {
  test('shows a toast with the chosen type, title and message', async ({ page }) => {
    await duration(page).fill('0')
    const colors = new Set<string>()
    for (const type of ['Info', 'Success', 'Warning', 'Error']) {
      await page.getByRole('radio', { name: type }).check()
      await message(page).fill(`Details for ${type}`)
      await showToast(page, `Import ${type}`)

      const shown = toasts(page)
      await expect(shown).toHaveCount(1)
      await expect(shown.getByText(`Import ${type}`, { exact: true })).toBeVisible()
      await expect(shown.getByText(`Details for ${type}`, { exact: true })).toBeVisible()
      const icon = shown.getByRole('img', { name: type, exact: true })
      await expect(icon).toBeVisible()
      // The color sits on the icon's wrapper, which has no role, label or text of its own.
      colors.add(
        await icon.evaluate(
          (el) => el.ownerDocument.defaultView!.getComputedStyle(el.parentElement!).backgroundColor,
        ),
      )

      await clearAll(page).click()
      await expectClosing(page, shown)
    }
    expect(colors.size, 'each type has its own color').toBe(4)
  })

  test('spaces around the title are not shown in the toast', async ({ page }) => {
    await title(page).fill('  Backup finished  ')
    await showButton(page).click()
    const shown = toasts(page).getByText('Backup finished')
    await expect(shown).toBeVisible()
    // The raw text: toHaveText and getByText ignore spaces at the ends, so they pass either way.
    expect(await shown.evaluate((el) => el.textContent)).toBe('Backup finished')
  })

  for (const name of POSITIONS) {
    test(`toast appears in the chosen position: ${name}`, async ({ page }) => {
      await duration(page).fill('0')
      await choosePosition(page, name)
      await showToast(page)
      await expectInPosition(page, toasts(page), name)
    })
  }
})

test.describe('Closing by itself', () => {
  test('toast closes after its duration', async ({ page }) => {
    await duration(page).fill('1000')
    await showToast(page)

    // "Not yet" check (rule 8 exception): before the 1000 ms duration ends.
    await page.clock.runFor(900)
    await expectOpen(toasts(page))
    await expectCloses(page, toasts(page), 100)
  })

  test('duration 0 keeps the toast', async ({ page }) => {
    await duration(page).fill('0')
    await showToast(page)
    // Longer than the 60000 ms limit: 0 is neither the default nor the maximum.
    await expectStaysOpen(page, toasts(page), 61_000)
  })

  test('hovering one toast pauses all, and leaving restarts the full duration', async ({
    page,
  }) => {
    await duration(page).fill('1000')
    await choosePosition(page, 'Top left')
    await showToast(page, 'First toast')
    await choosePosition(page, 'Bottom right')
    await showToast(page, 'Second toast')
    const first = toast(page, 'First toast')
    const second = toast(page, 'Second toast')

    // Use up most of the duration, so a timer that resumes instead of restarting shows below.
    await page.clock.runFor(800)
    await expectOpen(first)
    await expectOpen(second)

    await first.hover()
    // Settle the pointer move before the original timers could end.
    await page.clock.runFor(100)
    await expectStaysOpen(page, first, 2000)
    await expectOpen(second)

    await page.getByRole('heading', { level: 1 }).hover()
    // Settle the pointer move, then a "not yet" check before the restarted 1000 ms end.
    await page.clock.runFor(100)
    await page.clock.runFor(800)
    await expectOpen(first)
    await expectOpen(second)

    await page.clock.runFor(100 + JUST_AFTER)
    await expect(first).toHaveCSS('opacity', '0')
    await expect(second).toHaveCSS('opacity', '0')
    await page.clock.runFor(TRANSITION_WAIT)
    await expect(toasts(page)).toHaveCount(0)
    // The pointer rested where the test put it: nothing scrolled under it.
    expect(await scrollY(page)).toBe(0)
  })
})

test.describe('Closing by pointer', () => {
  test('close on click, on: a click anywhere on the toast closes it', async ({ page }) => {
    await duration(page).fill('0')
    await closeOnClick(page).check()
    await showToast(page)
    await toasts(page).getByText(MESSAGE).click()
    await expectClosing(page, toasts(page))
  })

  test('close on click, off: a click on the toast does nothing', async ({ page }) => {
    await duration(page).fill('0')
    await showToast(page)
    await toasts(page).getByText(MESSAGE).click()
    await expectStaysOpen(page, toasts(page))
  })

  test('close button: "Close toast" closes only its own toast', async ({ page }) => {
    await duration(page).fill('0')
    await showNumbered(page, 2)
    await closeToast(toast(page, 'Toast 1')).click()
    await expectClosing(page, toast(page, 'Toast 1'))
    await expectOpen(toast(page, 'Toast 2'))
  })

  test('close button, off: the toast has no "Close toast"', async ({ page }) => {
    await showCloseButton(page).uncheck()
    await showToast(page)
    // Every button in the toast, hidden and unnamed ones too.
    await expect(toasts(page).getByRole('button', { includeHidden: true })).toHaveCount(0)
  })

  // Both gestures are bigger than what dismisses a toast by the library's default: more than
  // 35% of its width.
  test('dragging a toast sideways does not dismiss it', async ({ page }) => {
    await duration(page).fill('0')
    await showToast(page)
    await settle(toasts(page))
    const box = await boxOf(toasts(page))
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2

    await page.mouse.move(x, y)
    await page.clock.runFor(100)
    await page.mouse.down()
    await page.mouse.move(x + box.width * 0.45, y, { steps: 10 })
    await page.clock.runFor(500)
    // The toast does not follow the pointer either.
    expect(await toasts(page).boundingBox()).toEqual(box)
    await page.mouse.up()
    await expectStaysOpen(page, toasts(page))
    // The pointer rested where the test put it: nothing scrolled under it.
    expect(await scrollY(page)).toBe(0)
  })

  test('a horizontal wheel scroll over a toast does not dismiss it', async ({ page }) => {
    await duration(page).fill('0')
    await showToast(page)
    await settle(toasts(page))
    const box = await boxOf(toasts(page))

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.clock.runFor(100)
    for (let i = 0; i < 4; i++) await page.mouse.wheel(box.width * 0.25, 0)
    await expectStaysOpen(page, toasts(page))
    // The pointer rested where the test put it: nothing scrolled under it.
    expect(await scrollY(page)).toBe(0)
  })
})

test.describe('Closing by keyboard', () => {
  test('Tab goes to each "Close toast" and never to the toast itself', async ({ page }) => {
    await duration(page).fill('0')
    // With "Close on click" on, the toast is clickable, but still not a keyboard control.
    await closeOnClick(page).check()
    await showNumbered(page, 2)

    await clearAll(page).focus()
    await page.keyboard.press('Tab')
    await expect(closeToast(toast(page, 'Toast 1'))).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(closeToast(toast(page, 'Toast 2'))).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(closeToast(toast(page, 'Toast 1'))).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(clearAll(page)).toBeFocused()
  })

  for (const key of ['Enter', 'Space']) {
    test(`"Close toast" works with ${key}`, async ({ page }) => {
      await duration(page).fill('0')
      await showToast(page)
      await clearAll(page).focus()
      await page.keyboard.press('Tab')
      await expect(closeToast(page)).toBeFocused()
      await page.keyboard.press(key)
      await expectClosing(page, toasts(page))
      await expect(showButton(page)).toBeFocused()
    })

    test(`"Clear all" works with ${key}`, async ({ page }) => {
      await duration(page).fill('0')
      await showNumbered(page, 2)
      await showButton(page).focus()
      await page.keyboard.press('Tab')
      await expect(clearAll(page)).toBeFocused()
      await page.keyboard.press(key)
      await page.clock.runFor(TRANSITION_WAIT)
      await expect(toasts(page)).toHaveCount(0)
    })
  }
})

test.describe('Focus after "Close toast"', () => {
  test('goes to "Show toast"', async ({ page }) => {
    await duration(page).fill('0')
    await showToast(page)
    // Focus is elsewhere first, so it can't pass by having stayed on "Show toast".
    await message(page).focus()
    await closeToast(page).click()
    await expectClosing(page, toasts(page))
    await expect(showButton(page)).toBeFocused()
  })

  // The toasts are shown while the form is valid; the form becomes invalid before the close.
  const invalid = [
    { name: '"Title" was emptied', make: (page: Page) => title(page).fill('') },
    { name: '"Duration (ms)" was emptied', make: (page: Page) => duration(page).fill('') },
  ]
  for (const { name, make } of invalid) {
    test(`goes to "Clear all" when ${name} after the toast was shown`, async ({ page }) => {
      await duration(page).fill('0')
      await showToast(page)
      await make(page)
      await expect(showButton(page)).toBeDisabled()
      await closeToast(page).click()
      await expectClosing(page, toasts(page))
      await expect(clearAll(page)).toBeFocused()
    })
  }
})

test.describe('Limit and queue', () => {
  test('only 3 toasts at once per position, the rest queue', async ({ page }) => {
    await duration(page).fill('0')
    await showNumbered(page, 5)
    await page.clock.runFor(1000)
    await expect(toasts(page)).toHaveCount(3)
    await expect(toast(page, 'Toast 4')).toHaveCount(0)
    await expect(toast(page, 'Toast 5')).toHaveCount(0)

    await closeToast(toast(page, 'Toast 1')).click()
    await expectClosing(page, toast(page, 'Toast 1'))
    await expectOpen(toast(page, 'Toast 4'))
    await expect(toast(page, 'Toast 5')).toHaveCount(0)
    await expect(toasts(page)).toHaveCount(3)
  })

  test('the limit counts each position on its own', async ({ page }) => {
    await duration(page).fill('0')
    await showNumbered(page, 3)
    await choosePosition(page, 'Bottom left')
    await showToast(page, 'Elsewhere')
    await page.clock.runFor(1000)
    await expect(toasts(page)).toHaveCount(4)
    await expectInPosition(page, toast(page, 'Elsewhere'), 'Bottom left')
  })

  test('"Clear all" removes queued toasts too', async ({ page }) => {
    await duration(page).fill('0')
    await showNumbered(page, 5)
    // More than one position, so it is not only the current one that is cleared.
    await choosePosition(page, 'Bottom left')
    await showToast(page, 'Elsewhere')

    await clearAll(page).click()
    // Queued toasts would move into the free slots in this time.
    await page.clock.runFor(TRANSITION_WAIT)
    await page.clock.runFor(TRANSITION_WAIT)
    await expect(toasts(page)).toHaveCount(0)

    // The next toast comes alone, so nothing was left in the queue of its position either.
    await choosePosition(page, 'Top right')
    await showToast(page, 'After clearing')
    await page.clock.runFor(1000)
    await expect(toasts(page)).toHaveCount(1)
  })
})

test.describe('A toast keeps the settings it was shown with', () => {
  // Changes every setting that a toast could still pick up later.
  async function changeForm(
    page: Page,
    to: { duration: string; closeOnClick: boolean; closeButton: boolean; position: Position },
  ) {
    await title(page).fill('Changed title')
    await message(page).fill('Changed message')
    await page.getByRole('radio', { name: 'Error' }).check()
    await duration(page).fill(to.duration)
    await closeOnClick(page).setChecked(to.closeOnClick)
    await showCloseButton(page).setChecked(to.closeButton)
    await choosePosition(page, to.position)
  }

  async function expectUnchanged(page: Page, shown: Locator, closeButtons: number) {
    await expect(shown.getByText(MESSAGE, { exact: true })).toBeVisible()
    await expect(shown.getByRole('img', { name: 'Info', exact: true })).toBeVisible()
    await expect(closeToast(shown)).toHaveCount(closeButtons)
    await expect(toast(page, 'Changed title')).toHaveCount(0)
  }

  test('shown toast: no duration, no close on click, with a close button', async ({ page }) => {
    await duration(page).fill('0')
    await showToast(page)
    await changeForm(page, {
      duration: '1000',
      closeOnClick: true,
      closeButton: false,
      position: 'Bottom left',
    })

    const shown = toast(page, TITLE)
    await expectStaysOpen(page, shown, 2000)
    await expectUnchanged(page, shown, 1)
    await expectInPosition(page, shown, 'Top right')
    await shown.getByText(MESSAGE).click()
    await expectStaysOpen(page, shown)
  })

  test('shown toast: with a duration, close on click, no close button', async ({ page }) => {
    await duration(page).fill('2000')
    await closeOnClick(page).check()
    await showCloseButton(page).uncheck()
    await showToast(page, 'Closes by click')
    await showToast(page, 'Closes by itself')
    await changeForm(page, {
      duration: '0',
      closeOnClick: false,
      closeButton: true,
      position: 'Bottom left',
    })

    const byClick = toast(page, 'Closes by click')
    const byItself = toast(page, 'Closes by itself')
    await expectUnchanged(page, byClick, 0)
    await expectUnchanged(page, byItself, 0)
    await expectInPosition(page, byClick, 'Top right')

    // The pointer pauses the timers while it is on the toast, so the timed close is first.
    await page.clock.runFor(1900)
    await expectOpen(byItself)
    await expectOpen(byClick)
    await byClick.getByText(MESSAGE).click()
    await expect(byClick).toHaveCSS('opacity', '0')
    await page.getByRole('heading', { level: 1 }).hover()
    // Settle the pointer move: leaving the toast restarts the 2000 ms of the other one.
    await page.clock.runFor(100)
    await page.clock.runFor(TRANSITION_WAIT)
    await expect(byClick).toHaveCount(0)

    // 1100 of the restarted 2000 ms have passed.
    await expectOpen(byItself)
    await expectCloses(page, byItself, 900)
    // The pointer rested where the test put it: nothing scrolled under it.
    expect(await scrollY(page)).toBe(0)
  })

  test('queued toasts', async ({ page }) => {
    // Three toasts take the slots; the next two wait in the queue with other settings.
    await duration(page).fill('0')
    await showNumbered(page, 3)
    await duration(page).fill('2000')
    await closeOnClick(page).check()
    await showCloseButton(page).uncheck()
    for (const text of ['Queued one', 'Queued two']) {
      await title(page).fill(text)
      await showButton(page).click()
    }
    await expect(counter(page)).toHaveText('Toasts shown: 5')
    await changeForm(page, {
      duration: '0',
      closeOnClick: false,
      closeButton: true,
      position: 'Bottom left',
    })
    // Longer than the queued toasts' own duration: it must not run out in the queue.
    await page.clock.runFor(3000)
    await expect(toasts(page)).toHaveCount(3)

    // Still top right: in one column with "Toast 3", which was shown there and stays.
    const expectSameColumn = async (queued: Locator) => {
      await settle(toasts(page))
      const box = await boxOf(queued)
      const neighbour = await boxOf(toast(page, 'Toast 3'))
      expect(box.x).toBe(neighbour.x)
      expect(box.y).toBeLessThan(page.viewportSize()!.height / 2)
    }

    // First queued toast: closes by click, which is no longer set in the form.
    const one = toast(page, 'Queued one')
    await closeToast(toast(page, 'Toast 1')).click()
    await expect(toast(page, 'Toast 1')).toHaveCSS('opacity', '0')
    await expectOpen(one)
    await page.clock.runFor(TRANSITION_WAIT)
    await expect(toast(page, 'Toast 1')).toHaveCount(0)
    await expectOpen(one)
    await expectUnchanged(page, one, 0)
    await expectSameColumn(one)
    await one.getByText(MESSAGE).click()
    await expect(one).toHaveCSS('opacity', '0')

    // Second queued toast: closes by itself after its own 2000 ms, not the form's 0.
    const two = toast(page, 'Queued two')
    await expectOpen(two)
    await page.getByRole('heading', { level: 1 }).hover()
    // Settle the pointer move: leaving the toast restarts the 2000 ms of the other one.
    await page.clock.runFor(100)
    await page.clock.runFor(TRANSITION_WAIT)
    await expect(one).toHaveCount(0)
    await expectOpen(two)
    await expectUnchanged(page, two, 0)
    await expectSameColumn(two)
    await expectCloses(page, two, 900)
    await expect(toasts(page)).toHaveCount(2)
    // The pointer rested where the test put it: nothing scrolled under it.
    expect(await scrollY(page)).toBe(0)
  })
})

test.describe('Leaving the page', () => {
  test('shown and queued toasts are gone after leaving and coming back', async ({ page }) => {
    await duration(page).fill('0')
    await showNumbered(page, 5)
    await expect(toasts(page)).toHaveCount(3)

    // Sidebar links keep the app running; page.goto or a reload would clear the toasts anyway.
    const sidebar = page.getByRole('navigation')
    await sidebar.getByRole('link', { name: 'Dialog' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dialog')
    await expect(toasts(page)).toHaveCount(0)

    await sidebar.getByRole('link', { name: 'Toastr' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Toastr')
    await page.clock.runFor(1000)
    await page.clock.runFor(1000)
    await expect(toasts(page)).toHaveCount(0)

    // A new toast in the same position comes alone: nothing was waiting in the queue.
    await duration(page).fill('0')
    await showToast(page, 'After coming back')
    await page.clock.runFor(1000)
    await expect(toasts(page)).toHaveCount(1)
  })
})

test.describe('Layout with toasts at 1280x720', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  // Whether a user sees and would hit this element at the point. toBeVisible ignores covering,
  // and no role, label or text locator can tell what is on top.
  const isOnTop = (locator: Locator, point: { x: number; y: number }) =>
    locator.evaluate((el, { x, y }) => el.contains(el.ownerDocument.elementFromPoint(x, y)), point)

  for (const name of POSITIONS) {
    test(`3 toasts do not cover the main controls: ${name}`, async ({ page }) => {
      await duration(page).fill('0')
      await choosePosition(page, name)
      for (let i = 0; i < 3; i++) {
        await showButton(page).click()
        await expect(toasts(page)).toHaveCount(i + 1)
        await expectOpen(toasts(page).nth(i))
      }
      await settle(toasts(page))
      // The toast nearest the edge is where it should be, so the boxes below are the real ones.
      const nearest = name.startsWith('Top') ? toasts(page).first() : toasts(page).last()
      await expectInPosition(page, nearest, name)

      const controls = {
        Position: position(page),
        Title: title(page),
        'Show toast': showButton(page),
        'Clear all': clearAll(page),
      }
      for (const [label, control] of Object.entries(controls)) {
        const box = await boxOf(control)
        for (let i = 0; i < 3; i++) {
          const covered = overlaps(box, await boxOf(toasts(page).nth(i)))
          expect(covered, `toast ${i + 1} covers "${label}"`).toBe(false)
        }
        // Nothing else of the toast area, such as its empty container, is in the way either.
        const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        expect(await isOnTop(control, centre), `"${label}" can be clicked`).toBe(true)
      }
      expect(await scrollY(page)).toBe(0)
    })
  }

  test('the open "Position" list shows above toasts', async ({ page }) => {
    await duration(page).fill('0')
    await choosePosition(page, 'Bottom left')
    await showNumbered(page, 3)
    await expectInPosition(page, toast(page, 'Toast 3'), 'Bottom left')

    await position(page).click()
    const option = options(page).getByRole('option', { name: 'Bottom right' })
    await expect(option).toBeVisible()

    // The list and the top toast really overlap; check what is on top in the shared area.
    // Polls, because the list and the toasts can still be moving into place.
    await expect(async () => {
      const a = await boxOf(option)
      const b = await boxOf(toast(page, 'Toast 1'))
      expect(overlaps(a, b), 'the option and the toast overlap').toBe(true)
      const left = Math.max(a.x, b.x)
      const right = Math.min(a.x + a.width, b.x + b.width)
      const top = Math.max(a.y, b.y)
      const bottom = Math.min(a.y + a.height, b.y + b.height)
      const shared = { x: (left + right) / 2, y: (top + bottom) / 2 }
      expect(await isOnTop(option, shared), 'the option is above the toast').toBe(true)
    }).toPass({ timeout: 5_000 })
    expect(await scrollY(page)).toBe(0)
  })
})
