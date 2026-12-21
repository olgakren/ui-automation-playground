import { expect, test, type Page } from '@playwright/test'

// Modals render in a portal at the end of <body>, outside <main>, so every dialog is reached
// from `page` by role and name, never scoped to the section whose button opened it.
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name })
// The only status line on the page sits in the "Returning a value" section.
const result = (page: Page) => page.getByRole('status', { name: 'Returning a value' })

// A point near the bottom-left corner of the default 1280x720 viewport: the dialogs are centred
// and about 440 px wide, so this point is on the backdrop. The helper checks that before it clicks.
const backdropPoint = { x: 20, y: 700 }
async function clickBackdrop(page: Page, name: string) {
  const box = await dialog(page, name).boundingBox()
  expect(box, `dialog "${name}" should be on screen`).not.toBeNull()
  const inside =
    backdropPoint.x >= box!.x &&
    backdropPoint.x <= box!.x + box!.width &&
    backdropPoint.y >= box!.y &&
    backdropPoint.y <= box!.y + box!.height
  expect(inside, 'backdrop click point must be outside the dialog box').toBe(false)
  await page.mouse.click(backdropPoint.x, backdropPoint.y)
}

// Rule 8 setup: the clock is installed before the page loads and paused right after, so the
// open and close transitions move only on runFor. The 60 s gap is longer than any page load.
const T = new Date('2026-03-02T10:00:00').getTime()
async function gotoWithPausedClock(page: Page) {
  await page.clock.install({ time: T })
  await page.goto('overlays/dialog')
  await page.clock.pauseAt(T + 60_000)
}

async function open(page: Page, button: string, name: string) {
  await page.getByRole('button', { name: button }).click()
  await expect(dialog(page, name)).toBeVisible()
}

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('overlays/dialog')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dialog')
  })

  test('shows four sections with their open buttons and no dialog open', async ({ page }) => {
    const sections: [string, string[]][] = [
      ['With a component', ['Open contact card']],
      ['With a template', ['Open release notes']],
      ['Returning a value', ['Enter your name']],
      ['Closing rules', ['Open dismissible dialog', 'Open locked dialog']],
    ]
    for (const [section, buttons] of sections) {
      const region = page.getByRole('region', { name: section })
      await expect(region.getByRole('heading', { level: 2, name: section })).toBeVisible()
      for (const button of buttons) {
        await expect(region.getByRole('button', { name: button })).toBeVisible()
      }
    }
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('the result line says no value was returned before any dialog is used', async ({ page }) => {
    await expect(result(page)).toHaveText('No value returned yet')
  })
})

test.describe('With a component', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('overlays/dialog')
  })

  test('contact card dialog shows the component and closes with its "Close" button', async ({
    page,
  }) => {
    await open(page, 'Open contact card', 'Contact card')
    const card = dialog(page, 'Contact card')
    await expect(card.getByRole('heading', { level: 2, name: 'Contact card' })).toBeVisible()
    await expect(card.getByText('Nora Whitfield')).toBeVisible()
    await expect(card.getByText('Customer support lead')).toBeVisible()
    await expect(card.getByText('nora.whitfield@example.com')).toBeVisible()
    // The modal is outside <main>: the section that opened it does not contain it.
    await expect(page.getByRole('main').getByRole('dialog')).toHaveCount(0)

    // `exact: true`: the × button is named "Close dialog", which also contains "Close".
    await card.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(card).toBeHidden()
  })

  test('contact card dialog also closes with its × button', async ({ page }) => {
    await open(page, 'Open contact card', 'Contact card')
    await dialog(page, 'Contact card').getByRole('button', { name: 'Close dialog' }).click()
    await expect(dialog(page, 'Contact card')).toBeHidden()
  })
})

test.describe('With a template', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('overlays/dialog')
  })

  test('release notes dialog shows the passed-in content and closes with "Got it"', async ({
    page,
  }) => {
    await open(page, 'Open release notes', 'Release notes')
    const notes = dialog(page, 'Release notes')
    await expect(notes.getByRole('heading', { level: 3, name: 'Version 2.4.0' })).toBeVisible()
    await expect(notes.getByRole('listitem')).toHaveText([
      'Dark mode for the settings screen',
      'Faster search in the contact list',
      'Fixed: exported reports skipped the last row',
    ])

    await notes.getByRole('button', { name: 'Got it' }).click()
    await expect(notes).toBeHidden()
  })
})

test.describe('Returning a value', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('overlays/dialog')
  })

  test('name dialog focuses "Name" and returns the typed value on "Save"', async ({ page }) => {
    await open(page, 'Enter your name', 'Your name')
    const nameDialog = dialog(page, 'Your name')
    await expect(nameDialog.getByLabel('Name')).toBeFocused()

    await nameDialog.getByLabel('Name').fill('Avery Quill')
    await nameDialog.getByRole('button', { name: 'Save' }).click()
    await expect(nameDialog).toBeHidden()
    await expect(result(page)).toHaveText('Returned: Avery Quill')
  })

  test('"Save" stays disabled while the name is empty or only spaces', async ({ page }) => {
    await open(page, 'Enter your name', 'Your name')
    const nameDialog = dialog(page, 'Your name')
    const save = nameDialog.getByRole('button', { name: 'Save' })
    await expect(save).toBeDisabled()
    await nameDialog.getByLabel('Name').fill('   ')
    await expect(save).toBeDisabled()
    await nameDialog.getByLabel('Name').fill('Avery')
    await expect(save).toBeEnabled()
  })

  test('Enter in the field saves the name without the surrounding spaces', async ({ page }) => {
    await open(page, 'Enter your name', 'Your name')
    const nameDialog = dialog(page, 'Your name')
    await nameDialog.getByLabel('Name').fill('  Avery Quill  ')
    await nameDialog.getByLabel('Name').press('Enter')
    await expect(nameDialog).toBeHidden()
    await expect(result(page)).toHaveText('Returned: Avery Quill')
  })

  test('the name field is empty again when the dialog is reopened', async ({ page }) => {
    await open(page, 'Enter your name', 'Your name')
    await dialog(page, 'Your name').getByLabel('Name').fill('Avery Quill')
    await dialog(page, 'Your name').getByRole('button', { name: 'Save' }).click()
    await expect(dialog(page, 'Your name')).toBeHidden()

    await open(page, 'Enter your name', 'Your name')
    await expect(dialog(page, 'Your name').getByLabel('Name')).toHaveValue('')
  })

  // Each case first saves a name, so the cancel has to replace "Returned: ..." to pass,
  // and the text typed before cancelling must not be returned.
  const cancels: [string, (page: Page) => Promise<void>][] = [
    [
      '"Cancel"',
      (page) => dialog(page, 'Your name').getByRole('button', { name: 'Cancel' }).click(),
    ],
    ['Escape', (page) => page.keyboard.press('Escape')],
    ['a backdrop click', (page) => clickBackdrop(page, 'Your name')],
    [
      'the × button',
      (page) => dialog(page, 'Your name').getByRole('button', { name: 'Close dialog' }).click(),
    ],
  ]
  for (const [how, cancel] of cancels) {
    test(`name dialog reports cancel after ${how}`, async ({ page }) => {
      const nameDialog = dialog(page, 'Your name')
      await open(page, 'Enter your name', 'Your name')
      await nameDialog.getByLabel('Name').fill('Avery Quill')
      await nameDialog.getByRole('button', { name: 'Save' }).click()
      await expect(result(page)).toHaveText('Returned: Avery Quill')

      await open(page, 'Enter your name', 'Your name')
      await nameDialog.getByLabel('Name').fill('Rowan Vale')
      await cancel(page)
      await expect(nameDialog).toBeHidden()
      await expect(result(page)).toHaveText('Dialog was cancelled')
    })
  }

  test('Enter with only spaces in the field neither saves nor closes the dialog', async ({
    page,
  }) => {
    // "Stays open" check (rule 8): reload with a paused clock, so a dialog that had started
    // closing could not pass as "still visible".
    await gotoWithPausedClock(page)
    await page.getByRole('button', { name: 'Enter your name' }).click()
    await page.clock.runFor(1000)
    const nameDialog = dialog(page, 'Your name')
    await expect(nameDialog).toBeVisible()

    await nameDialog.getByLabel('Name').fill('   ')
    await nameDialog.getByLabel('Name').press('Enter')
    await page.clock.runFor(1000)
    await expect(nameDialog).toBeVisible()
    await expect(result(page)).toHaveText('No value returned yet')
  })
})

test.describe('Closing rules', () => {
  test.describe('dismissible dialog', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('overlays/dialog')
    })

    const closes: [string, (page: Page) => Promise<void>][] = [
      ['Escape', (page) => page.keyboard.press('Escape')],
      ['a backdrop click', (page) => clickBackdrop(page, 'Dismissible dialog')],
      [
        '"Close dialog"',
        (page) =>
          dialog(page, 'Dismissible dialog').getByRole('button', { name: 'Close dialog' }).click(),
      ],
    ]
    for (const [how, close] of closes) {
      test(`dismissible dialog closes by ${how}`, async ({ page }) => {
        await open(page, 'Open dismissible dialog', 'Dismissible dialog')
        await close(page)
        await expect(dialog(page, 'Dismissible dialog')).toBeHidden()
      })
    }
  })

  // "Stays open" checks run on a paused clock (rule 8): the open and close transitions move only
  // on runFor, so a dialog that had started closing could not pass as "still visible".
  test.describe('locked dialog', () => {
    test.beforeEach(async ({ page }) => {
      await gotoWithPausedClock(page)
    })

    async function openLocked(page: Page) {
      await page.getByRole('button', { name: 'Open locked dialog' }).click()
      await page.clock.runFor(1000)
      await expect(dialog(page, 'Locked dialog')).toBeVisible()
    }

    test('locked dialog has no × button', async ({ page }) => {
      await openLocked(page)
      await expect(dialog(page, 'Locked dialog').getByRole('button')).toHaveText(['I understand'])
    })

    test('locked dialog stays open on Escape and backdrop, and closes with "I understand"', async ({
      page,
    }) => {
      await openLocked(page)
      const locked = dialog(page, 'Locked dialog')

      await page.keyboard.press('Escape')
      await page.clock.runFor(1000)
      await expect(locked).toBeVisible()

      await clickBackdrop(page, 'Locked dialog')
      await page.clock.runFor(1000)
      await expect(locked).toBeVisible()

      await locked.getByRole('button', { name: 'I understand' }).click()
      await page.clock.runFor(1000)
      await expect(locked).toBeHidden()
    })

    test('a click on a page button behind the dialog hits the backdrop and does nothing', async ({
      page,
    }) => {
      const behind = page.getByRole('button', { name: 'Open dismissible dialog' })
      await behind.scrollIntoViewIfNeeded()
      await openLocked(page)

      // The real check that the backdrop covers the page: a trial click runs Playwright's
      // actionability checks without clicking, and fails because the backdrop is on top.
      await expect(behind.click({ trial: true, timeout: 1000 })).rejects.toThrow(
        /intercepts pointer events/,
      )

      // A real click where the page button is on screen. That point is outside the dialog box,
      // so it lands on the backdrop; without a backdrop it would open the dismissible dialog.
      const target = await behind.boundingBox()
      const box = await dialog(page, 'Locked dialog').boundingBox()
      expect(target, 'page button should be on screen').not.toBeNull()
      expect(box, 'locked dialog should be on screen').not.toBeNull()
      const x = target!.x + target!.width / 2
      const y = target!.y + target!.height / 2
      const insideDialog =
        x >= box!.x && x <= box!.x + box!.width && y >= box!.y && y <= box!.y + box!.height
      expect(insideDialog, 'click point must be outside the dialog box').toBe(false)
      await page.mouse.click(x, y)
      await page.clock.runFor(1000)
      await expect(dialog(page, 'Locked dialog')).toBeVisible()
      await expect(dialog(page, 'Dismissible dialog')).toHaveCount(0)
    })
  })
})
