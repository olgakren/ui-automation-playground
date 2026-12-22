import { expect, test, type Locator, type Page } from '@playwright/test'

// The windows open, close, minimize, restore and go full screen instantly: the page starts no
// timer and no transition for them. So the "stays open" and "does nothing" checks below are
// untimed and need no paused clock (rule 8).

const FEEDBACK = 'Send feedback'
const NOTES = 'Notes'
type WindowName = typeof FEEDBACK | typeof NOTES
type Box = { x: number; y: number; width: number; height: number }

// Windows render outside <main> and both have "Minimize" and "Close", so every button is reached
// through its own window.
const win = (page: Page, name: WindowName) => page.getByRole('dialog', { name, exact: true })
// `exact: true`: "Exit full screen" also contains "Full screen".
const button = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true })
const opener = (page: Page, name: WindowName) =>
  button(page, name === FEEDBACK ? 'Open feedback window' : 'Open notes window')
const result = (page: Page) => page.getByRole('status', { name: 'Non-modal windows' })

async function open(page: Page, name: WindowName) {
  await opener(page, name).click()
  await expect(win(page, name)).toBeVisible()
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  expect(box, 'element should be on screen').not.toBeNull()
  return box!
}

async function expectBox(locator: Locator, box: Box) {
  await expect.poll(() => locator.boundingBox()).toEqual(box)
}

async function expectFillsViewport(page: Page, name: WindowName) {
  await expectBox(win(page, name), { x: 0, y: 0, ...page.viewportSize()! })
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

const centreOf = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

// Whether a user sees and would hit this window at the point. toBeVisible ignores covering, and
// no role, label or text locator can tell what is on top, so this asks the browser for the
// element at the point and checks that it belongs to the window.
async function expectOnTop(page: Page, point: { x: number; y: number }, name: WindowName) {
  await expect
    .poll(
      () =>
        win(page, name).evaluate(
          (el, { x, y }) => el.contains(el.ownerDocument.elementFromPoint(x, y)),
          point,
        ),
      { message: `"${name}" should be on top at ${point.x}, ${point.y}` },
    )
    .toBe(true)
}

test.beforeEach(async ({ page }) => {
  await page.goto('overlays/window')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Window')
})

test.describe('page', () => {
  test('shows both open buttons, no window and no feedback result', async ({ page }) => {
    const section = page.getByRole('region', { name: 'Non-modal windows' })
    await expect(button(section, 'Open feedback window')).toBeVisible()
    await expect(button(section, 'Open notes window')).toBeVisible()
    await expect(result(page)).toHaveText('No feedback sent yet')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test.describe('opening windows', () => {
  test('feedback window opens at the bottom right with an empty form and focus in "Subject"', async ({
    page,
  }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    await expect(feedback).toHaveAttribute('aria-modal', 'false')
    await expect(feedback.getByLabel('Subject')).toBeFocused()
    await expect(feedback.getByLabel('Subject')).toHaveValue('')
    await expect(feedback.getByLabel('Message')).toHaveValue('')
    await expect(feedback.getByRole('button')).toHaveCount(4)
    for (const name of ['Minimize', 'Full screen', 'Close', 'Send']) {
      await expect(button(feedback, name)).toBeVisible()
    }

    const box = await boxOf(feedback)
    const { width, height } = page.viewportSize()!
    // Within 40 px of the right and bottom edges, and inside the viewport.
    expect(box.x + box.width).toBeGreaterThan(width - 40)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.y + box.height).toBeGreaterThan(height - 40)
    expect(box.y + box.height).toBeLessThanOrEqual(height)
  })

  test('notes window opens with read-only text and focus on the window itself', async ({
    page,
  }) => {
    await open(page, NOTES)
    const notes = win(page, NOTES)
    await expect(notes).toHaveAttribute('aria-modal', 'false')
    await expect(notes).toBeFocused()
    await expect(notes.getByRole('listitem')).toHaveText([
      'Check the export with an empty table',
      'Update the screenshots in the user guide',
      'Ask the design team about the new icons',
    ])
    // Hidden and unnamed fields too.
    await expect(notes.getByRole('textbox', { includeHidden: true })).toHaveCount(0)
    await expect(notes.getByRole('button')).toHaveCount(3)
    for (const name of ['Minimize', 'Full screen', 'Close']) {
      await expect(button(notes, name)).toBeVisible()
    }
  })

  test('docked windows overlap neither each other nor the open buttons', async ({ page }) => {
    expect(page.viewportSize()).toEqual({ width: 1280, height: 720 })
    await open(page, FEEDBACK)
    await open(page, NOTES)
    const feedback = await boxOf(win(page, FEEDBACK))
    const notes = await boxOf(win(page, NOTES))

    expect(notes.x + notes.width, '"Notes" is left of "Send feedback"').toBeLessThanOrEqual(
      feedback.x,
    )
    for (const name of [FEEDBACK, NOTES] as const) {
      const openButton = await boxOf(opener(page, name))
      expect(overlaps(openButton, feedback), `feedback window over opener of ${name}`).toBe(false)
      expect(overlaps(openButton, notes), `notes window over opener of ${name}`).toBe(false)
    }
  })

  test('opening an already open window changes nothing in it', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    await feedback.getByLabel('Subject').fill('Slow export')
    await feedback.getByLabel('Message').fill('It takes a minute')
    const docked = await boxOf(feedback)

    await opener(page, FEEDBACK).click()
    await expect(opener(page, FEEDBACK)).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await expect(feedback.getByLabel('Subject')).toHaveValue('Slow export')
    await expect(feedback.getByLabel('Message')).toHaveValue('It takes a minute')
    await expectBox(feedback, docked)
  })

  test('opening an already open minimized window does not restore it', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    await feedback.getByLabel('Subject').fill('Slow export')
    await button(feedback, 'Minimize').click()
    await expect(button(feedback, 'Restore')).toBeVisible()
    const minimized = await boxOf(feedback)

    await opener(page, FEEDBACK).click()
    await expect(opener(page, FEEDBACK)).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await expect(button(feedback, 'Restore')).toBeVisible()
    await expect(feedback.getByLabel('Subject')).toBeHidden()
    await expect(feedback.getByLabel('Subject')).toHaveValue('Slow export')
    await expectBox(feedback, minimized)
  })
})

test.describe('using the page while windows are open', () => {
  test('feedback window does not block the page', async ({ page }) => {
    await open(page, FEEDBACK)
    await opener(page, NOTES).click()
    await expect(win(page, NOTES)).toBeVisible()
    await expect(win(page, FEEDBACK)).toBeVisible()

    // The rest of the page takes clicks too, and the windows stay.
    const formsMenu = page.getByRole('navigation').getByRole('button', { name: 'Forms' })
    await expect(formsMenu).toHaveAttribute('aria-expanded', 'false')
    await formsMenu.click()
    await expect(formsMenu).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('dialog')).toHaveCount(2)
  })

  test('keyboard focus can leave a window and use the page', async ({ page }) => {
    await open(page, NOTES)
    await expect(win(page, NOTES)).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(opener(page, NOTES)).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(opener(page, FEEDBACK)).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(win(page, FEEDBACK).getByLabel('Subject')).toBeFocused()
    await expect(win(page, NOTES)).toBeVisible()
  })

  test('Tab past the last field leaves the feedback window', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    // "Send" is disabled, so "Message" is the last stop in the window.
    await feedback.getByLabel('Message').focus()
    await page.keyboard.press('Tab')
    // `:focus` because the check is that nothing inside the window has focus, whatever it is.
    await expect(feedback.locator(':focus')).toHaveCount(0)
    await expect(feedback).not.toBeFocused()
    await expect(feedback).toBeVisible()
  })
})

test.describe('closing windows', () => {
  for (const name of [FEEDBACK, NOTES] as const) {
    test(`"Close" closes "${name}" and returns focus to its open button`, async ({ page }) => {
      // The other window is opened last, so its button is the wrong one to return to.
      const other = name === FEEDBACK ? NOTES : FEEDBACK
      await open(page, name)
      await open(page, other)
      await button(win(page, name), 'Close').click()
      await expect(win(page, name)).toHaveCount(0)
      await expect(opener(page, name)).toBeFocused()
      await expect(win(page, other)).toBeVisible()
    })
  }

  test('a minimized window can be closed, and opens docked and empty again', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    const docked = await boxOf(feedback)
    await feedback.getByLabel('Subject').fill('Slow export')
    await button(feedback, 'Minimize').click()
    await button(feedback, 'Close').click()
    await expect(feedback).toHaveCount(0)
    await expect(opener(page, FEEDBACK)).toBeFocused()

    await open(page, FEEDBACK)
    await expectBox(feedback, docked)
    await expect(feedback.getByLabel('Subject')).toHaveValue('')
  })

  test('Escape does nothing to a docked, minimized or full-screen window', async ({ page }) => {
    await open(page, NOTES)
    const notes = win(page, NOTES)
    const notesDocked = await boxOf(notes)
    await expect(notes).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(notes).toBeFocused()
    await expectBox(notes, notesDocked)

    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    const subject = feedback.getByLabel('Subject')
    const docked = await boxOf(feedback)
    await subject.fill('Slow export')
    await page.keyboard.press('Escape')
    await expect(subject).toBeFocused()
    await expect(subject).toHaveValue('Slow export')
    await expectBox(feedback, docked)

    await button(feedback, 'Minimize').click()
    await expect(button(feedback, 'Restore')).toBeFocused()
    const minimized = await boxOf(feedback)
    await page.keyboard.press('Escape')
    await expect(button(feedback, 'Restore')).toBeFocused()
    await expectBox(feedback, minimized)

    await button(feedback, 'Restore').click()
    await button(feedback, 'Full screen').click()
    await expect(button(feedback, 'Exit full screen')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(button(feedback, 'Exit full screen')).toBeFocused()
    await expectFillsViewport(page, FEEDBACK)

    // Escape on the page itself, outside the windows.
    await button(feedback, 'Exit full screen').click()
    await opener(page, NOTES).focus()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(2)
    await expectBox(feedback, docked)
    await expectBox(notes, notesDocked)
    await expect(subject).toHaveValue('Slow export')
  })
})

test.describe('sending feedback', () => {
  test('send closes the window and reports the subject', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    await feedback.getByLabel('Subject').fill('  Slow export  ')
    await feedback.getByLabel('Message').fill('It takes a minute')
    await expect(result(page)).toHaveText('No feedback sent yet')
    await button(feedback, 'Send').click()

    await expect(feedback).toHaveCount(0)
    await expect(opener(page, FEEDBACK)).toBeFocused()
    // toHaveText ignores outer spaces, so the raw text is compared to prove they were trimmed.
    await expect(result(page)).toHaveText('Feedback sent: Slow export')
    expect(await result(page).textContent()).toBe('Feedback sent: Slow export')
  })

  test('"Send" is disabled while "Subject" is empty or only spaces', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    const subject = feedback.getByLabel('Subject')
    const send = button(feedback, 'Send')
    await expect(send).toBeDisabled()
    // "Message" alone is not enough.
    await feedback.getByLabel('Message').fill('It takes a minute')
    await expect(send).toBeDisabled()
    await subject.fill('S')
    await expect(send).toBeEnabled()
    await subject.fill('   ')
    await expect(send).toBeDisabled()
    await subject.fill('Slow export')
    await expect(send).toBeEnabled()
    await subject.fill('')
    await expect(send).toBeDisabled()
  })

  test('Enter in "Subject" sends without a message', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    await feedback.getByLabel('Subject').fill('Slow export')
    await expect(feedback.getByLabel('Message')).toHaveValue('')
    await feedback.getByLabel('Subject').press('Enter')
    await expect(feedback).toHaveCount(0)
    await expect(result(page)).toHaveText('Feedback sent: Slow export')
    await expect(opener(page, FEEDBACK)).toBeFocused()
  })

  for (const [what, value] of [
    ['empty', ''],
    ['only spaces', '   '],
  ]) {
    test(`Enter does nothing while "Subject" is ${what}`, async ({ page }) => {
      await open(page, FEEDBACK)
      const feedback = win(page, FEEDBACK)
      const subject = feedback.getByLabel('Subject')
      await subject.fill(value)
      await feedback.getByLabel('Message').fill('It takes a minute')
      await subject.press('Enter')
      await expect(feedback).toBeVisible()
      await expect(subject).toBeFocused()
      await expect(subject).toHaveValue(value)
      await expect(feedback.getByLabel('Message')).toHaveValue('It takes a minute')
      await expect(result(page)).toHaveText('No feedback sent yet')
    })
  }

  for (const how of ['Close', 'Send']) {
    test(`"${how}" discards the typed text`, async ({ page }) => {
      await open(page, FEEDBACK)
      const feedback = win(page, FEEDBACK)
      await feedback.getByLabel('Subject').fill('Slow export')
      await feedback.getByLabel('Message').fill('It takes a minute')
      await button(feedback, how).click()
      await expect(feedback).toHaveCount(0)

      await open(page, FEEDBACK)
      await expect(feedback.getByLabel('Subject')).toHaveValue('')
      await expect(feedback.getByLabel('Message')).toHaveValue('')
      await expect(button(feedback, 'Send')).toBeDisabled()
    })
  }

  test('"Close" leaves the feedback result unchanged', async ({ page }) => {
    const feedback = win(page, FEEDBACK)
    await open(page, FEEDBACK)
    await feedback.getByLabel('Subject').fill('Never sent')
    await button(feedback, 'Close').click()
    await expect(feedback).toHaveCount(0)
    await expect(result(page)).toHaveText('No feedback sent yet')

    await open(page, FEEDBACK)
    await feedback.getByLabel('Subject').fill('Slow export')
    await button(feedback, 'Send').click()
    await expect(result(page)).toHaveText('Feedback sent: Slow export')

    await open(page, FEEDBACK)
    await feedback.getByLabel('Subject').fill('Never sent')
    await button(feedback, 'Close').click()
    await expect(feedback).toHaveCount(0)
    await expect(result(page)).toHaveText('Feedback sent: Slow export')
  })
})

test.describe('minimizing and full screen', () => {
  test('minimize hides the body and keeps typed text', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    const subject = feedback.getByLabel('Subject')
    const message = feedback.getByLabel('Message')
    await subject.fill('Slow export')
    await message.fill('It takes a minute')

    await button(feedback, 'Minimize').click()
    await expect(subject).toBeHidden()
    await expect(subject).toBeAttached()
    await expect(message).toBeHidden()
    await expect(message).toBeAttached()
    await expect(button(feedback, 'Restore')).toBeVisible()

    await button(feedback, 'Restore').click()
    await expect(subject).toBeVisible()
    await expect(subject).toHaveValue('Slow export')
    await expect(message).toHaveValue('It takes a minute')
  })

  for (const name of [FEEDBACK, NOTES] as const) {
    test(`minimized "${name}" is only a title bar at the bottom of its docked place`, async ({
      page,
    }) => {
      await open(page, name)
      const target = win(page, name)
      const docked = await boxOf(target)

      await button(target, 'Minimize').click()
      await expect(button(target, 'Restore')).toBeFocused()
      await expect(target.getByRole('heading', { name })).toBeVisible()
      // Only visible buttons have a role, so this also proves that "Send" and the full screen
      // button are gone.
      await expect(target.getByRole('button')).toHaveCount(2)
      await expect(button(target, 'Close')).toBeVisible()
      const minimized = await boxOf(target)
      expect(minimized.x).toBeCloseTo(docked.x, 0)
      expect(minimized.width).toBeCloseTo(docked.width, 0)
      expect(minimized.y + minimized.height).toBeCloseTo(docked.y + docked.height, 0)
      const title = await boxOf(target.getByRole('heading', { name }))
      expect(minimized.height, 'no more than a title bar').toBeLessThan(title.height * 3)

      await button(target, 'Restore').click()
      await expect(button(target, 'Minimize')).toBeFocused()
      await expectBox(target, docked)
      await expect(button(target, 'Full screen')).toBeVisible()
    })
  }

  test('full screen fills the viewport and exits', async ({ page }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    const docked = await boxOf(feedback)
    const toggleSidebar = await boxOf(page.getByRole('button', { name: 'Toggle sidebar' }))
    const menuLink = await boxOf(page.getByRole('link', { name: 'Dashboard' }))

    await button(feedback, 'Full screen').click()
    // Exactly these four buttons, so "Full screen" is gone. The count includes hidden and unnamed
    // buttons; the names are checked one by one, because the icon buttons have no text to list.
    for (const name of ['Minimize', 'Exit full screen', 'Close', 'Send']) {
      await expect(button(feedback, name)).toBeVisible()
    }
    await expect(feedback.getByRole('button', { includeHidden: true })).toHaveCount(4)
    await expectFillsViewport(page, FEEDBACK)
    // Filling the viewport is not enough: the window is also in front of the header and sidebar.
    await expectOnTop(page, centreOf(toggleSidebar), FEEDBACK)
    await expectOnTop(page, centreOf(menuLink), FEEDBACK)

    await button(feedback, 'Exit full screen').click()
    await expect(button(feedback, 'Full screen')).toBeVisible()
    await expectBox(feedback, docked)
  })

  test('minimizing from full screen docks the title bar, and "Restore" brings full screen back', async ({
    page,
  }) => {
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    const docked = await boxOf(feedback)
    await feedback.getByLabel('Subject').fill('Slow export')
    await button(feedback, 'Full screen').click()
    await expectFillsViewport(page, FEEDBACK)

    await button(feedback, 'Minimize').click()
    await expect(button(feedback, 'Restore')).toBeFocused()
    await expect(feedback.getByRole('button')).toHaveCount(2)
    await expect(feedback.getByLabel('Subject')).toBeHidden()
    const minimized = await boxOf(feedback)
    expect(minimized.x).toBeCloseTo(docked.x, 0)
    expect(minimized.width).toBeCloseTo(docked.width, 0)
    expect(minimized.y + minimized.height).toBeCloseTo(docked.y + docked.height, 0)
    expect(minimized.height).toBeLessThan(docked.height)

    await button(feedback, 'Restore').click()
    await expect(button(feedback, 'Minimize')).toBeFocused()
    await expectFillsViewport(page, FEEDBACK)
    await expect(feedback.getByLabel('Subject')).toHaveValue('Slow export')

    // The docked size is still remembered underneath.
    await button(feedback, 'Exit full screen').click()
    await expectBox(feedback, docked)
  })
})

test.describe('two windows', () => {
  test('two windows are controlled independently', async ({ page }) => {
    await open(page, FEEDBACK)
    await open(page, NOTES)
    const feedback = win(page, FEEDBACK)
    const notes = win(page, NOTES)
    const feedbackDocked = await boxOf(feedback)

    await button(notes, 'Minimize').click()
    await expect(notes.getByText('Before the next release:')).toBeHidden()
    await expect(button(notes, 'Restore')).toBeVisible()
    await expect(feedback.getByLabel('Subject')).toBeVisible()
    await expect(button(feedback, 'Minimize')).toBeVisible()
    await expectBox(feedback, feedbackDocked)

    await button(notes, 'Close').click()
    await expect(notes).toHaveCount(0)
    await expect(feedback).toBeVisible()
    await button(feedback, 'Close').click()
    await expect(feedback).toHaveCount(0)
  })

  // Docked windows don't overlap, so stacking shows only when one of them is full screen: the
  // checks look at the centre of the other window's docked place.

  test('the window that gets keyboard focus comes on top', async ({ page }) => {
    await open(page, NOTES)
    const notes = win(page, NOTES)
    const notesCentre = centreOf(await boxOf(notes))
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    await button(feedback, 'Full screen').click()
    await expectOnTop(page, notesCentre, FEEDBACK)

    await button(feedback, 'Minimize').focus()
    await page.keyboard.press('Shift+Tab')
    await expect(button(notes, 'Close')).toBeFocused()
    await expectOnTop(page, notesCentre, NOTES)

    await page.keyboard.press('Tab')
    await expect(button(feedback, 'Minimize')).toBeFocused()
    await expectOnTop(page, notesCentre, FEEDBACK)
  })

  test('the window clicked last comes on top', async ({ page }) => {
    await open(page, NOTES)
    const notes = win(page, NOTES)
    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    const feedbackCentre = centreOf(await boxOf(feedback))

    // "Full screen" is clicked in the window that was not on top, and covers the other one.
    await button(notes, 'Full screen').click()
    await expectOnTop(page, feedbackCentre, NOTES)

    // Bring feedback back over the full-screen window, then click plain text in "Notes".
    await button(feedback, 'Minimize').focus()
    await expectOnTop(page, feedbackCentre, FEEDBACK)
    await notes.getByText('Before the next release:').click()
    await expectOnTop(page, feedbackCentre, NOTES)
  })

  test('a window opened last comes on top of a full-screen window', async ({ page }) => {
    await open(page, NOTES)
    const notes = win(page, NOTES)
    const notesCentre = centreOf(await boxOf(notes))
    await button(notes, 'Close').click()

    await open(page, FEEDBACK)
    const feedback = win(page, FEEDBACK)
    await button(feedback, 'Full screen').click()
    // The open button is covered by the full-screen window, so it is used by keyboard.
    await opener(page, NOTES).press('Enter')
    await expect(notes).toBeFocused()
    await expectOnTop(page, notesCentre, NOTES)
    // Really usable there: an ordinary click reaches its button.
    await button(notes, 'Minimize').click()
    await expect(button(notes, 'Restore')).toBeVisible()
  })

  test('opening an already open window does not bring it on top', async ({ page }) => {
    await open(page, NOTES)
    const notesCentre = centreOf(await boxOf(win(page, NOTES)))
    await open(page, FEEDBACK)
    await button(win(page, FEEDBACK), 'Full screen').click()
    await expectOnTop(page, notesCentre, FEEDBACK)

    await opener(page, NOTES).press('Enter')
    await expect(opener(page, NOTES)).toBeFocused()
    await expect(win(page, NOTES)).toHaveCount(1)
    await expectOnTop(page, notesCentre, FEEDBACK)
  })
})
