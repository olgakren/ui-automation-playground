import { readFile } from 'node:fs/promises'
import { expect, test, type Download, type Page } from '@playwright/test'

// Real timers (rule 8, "Exception, real timers" in test-writer.md). jsPDF's save clicks its
// download link in a setTimeout, queued only after the library has loaded, at a moment a test can't
// see. So runFor can't be timed to fire it, and the tests that download run on real time.
//
// The checks that a submit did NOT download can't wait for "nothing" either. They download for
// another recipient afterwards and compare the full list of files: a wrong download would have been
// queued earlier, so its file would come before the last one.
//
// Focus checks have no such library timer. They run on a paused clock and advance it first, so that
// a delayed focus move can't slip past them.

const T = new Date('2026-12-24T10:00:00').getTime()
// The page shows no delay, so the minimum of rule 8.
const FOCUS_WAIT = 1000

const HINT = 'Up to 40 characters, plain English text: no other alphabets, accents or emoji'
const EMPTY_ERROR = 'Enter a recipient'
const LENGTH_ERROR = 'Use 40 characters or fewer'
const CHARACTERS_ERROR = 'Use only Latin letters, digits and common symbols'
const LOAD_ERROR = 'Could not load the PDF generator. Try again, or reload the page.'

// The script with the jsPDF library, loaded by the first download.
const LIBRARY = /jspdf/i
const UNREADABLE = 'unreadable'

const recipient = (page: Page) => page.getByRole('textbox', { name: 'Recipient' })
const downloadButton = (page: Page) => page.getByRole('button', { name: 'Download PDF' })
const loadingButton = (page: Page) =>
  page.getByRole('button', { name: 'Preparing PDF…', exact: true })
const loadError = (page: Page) => page.getByRole('alert')

async function openPage(page: Page) {
  await page.goto('extra/file-download')
  await expect(page.getByRole('heading', { level: 1, name: 'File Download' })).toBeVisible()
}

async function openPageWithPausedClock(page: Page) {
  await page.clock.install({ time: T })
  await openPage(page)
  await page.clock.pauseAt(T + 60_000)
}

// PDF text is stored as latin1, uncompressed.
const readPdf = async (download: Download) => readFile(await download.path(), 'latin1')

// Every file counts: one that can't be read stays in the list as "unreadable".
async function readRecipient(download: Download) {
  try {
    const match = /\(Recipient: ((?:\\.|[^\\)])*)\) Tj/s.exec(await readPdf(download))
    return match ? match[1].replace(/\\(.)/gs, '$1') : UNREADABLE
  } catch {
    return UNREADABLE
  }
}

// Collects every download, in the order they start. Call it before the first action of a test.
function collectDownloads(page: Page) {
  const files: Download[] = []
  page.on('download', (download) => files.push(download))
  return {
    files,
    // The full list of downloaded recipients is exactly this one, in this order.
    expectRecipients: (expected: string[]) =>
      expect
        .poll(() => Promise.all(files.map(readRecipient)), { message: 'downloaded recipients' })
        .toEqual(expected),
  }
}

// The library request waits until the returned function is called.
async function holdLibrary(page: Page) {
  let release!: () => void
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(LIBRARY, async (route) => {
    await released
    await route.continue()
  })
  return release
}

async function submit(page: Page, value: string) {
  await recipient(page).fill(value)
  await downloadButton(page).click()
}

test.describe('File Download: the file', () => {
  test('downloads a PDF with the recipient', async ({ page }) => {
    const downloads = collectDownloads(page)
    await openPage(page)
    await submit(page, '  Ann (Ops) \\ Lee  ')
    await downloads.expectRecipients(['Ann (Ops) \\ Lee'])

    const [file] = downloads.files
    expect(file.suggestedFilename()).toBe('delivery-note.pdf')
    const pdf = await readPdf(file)
    expect(pdf.startsWith('%PDF')).toBe(true)
    expect(pdf).toContain('(Delivery note) Tj')
    // jsPDF escapes (, ) and \ with a backslash.
    expect(pdf).toContain(String.raw`(Recipient: Ann \(Ops\) \\ Lee) Tj`)
    expect(pdf).toContain('(Contents: 3 boxes of paper cups, 1 box of napkins) Tj')
  })

  test('Enter in the field downloads too', async ({ page }) => {
    const downloads = collectDownloads(page)
    await openPage(page)
    await recipient(page).fill('Ann')
    await recipient(page).press('Enter')
    await downloads.expectRecipients(['Ann'])
  })

  test('Enter and Space on the button download too', async ({ page }) => {
    const downloads = collectDownloads(page)
    await openPage(page)
    await recipient(page).fill('Ann')
    await downloadButton(page).press('Enter')
    await downloads.expectRecipients(['Ann'])
    await recipient(page).fill('Ben')
    await downloadButton(page).press('Space')
    await downloads.expectRecipients(['Ann', 'Ben'])
  })
})

test.describe('File Download: validation', () => {
  test('accepts 1 and 40 characters', async ({ page }) => {
    const downloads = collectDownloads(page)
    const forty = 'Front desk, building 7, floor 2, room 21'
    expect(forty).toHaveLength(40)
    const otherForty = 'x'.repeat(40)
    await openPage(page)

    // ~ is also the last allowed character.
    await submit(page, '~')
    await downloads.expectRecipients(['~'])
    await submit(page, forty)
    await downloads.expectRecipients(['~', forty])
    // Spaces around the value don't count.
    await submit(page, `   ${otherForty}   `)
    await downloads.expectRecipients(['~', forty, otherForty])
  })

  const invalid = [
    { name: 'empty', value: '', error: EMPTY_ERROR },
    { name: 'only spaces', value: '   ', error: EMPTY_ERROR },
    { name: '41 characters', value: 'x'.repeat(41), error: LENGTH_ERROR },
    { name: 'Cyrillic', value: 'Анна', error: CHARACTERS_ERROR },
    { name: 'an accent', value: 'é', error: CHARACTERS_ERROR },
    { name: 'an emoji', value: '😀', error: CHARACTERS_ERROR },
  ]
  for (const { name, value, error } of invalid) {
    test(`rejects an invalid recipient: ${name}`, async ({ page }) => {
      const downloads = collectDownloads(page)
      await openPage(page)
      await submit(page, value)
      // The description also holds the hint, so the error is matched as a part of it.
      await expect(recipient(page)).toHaveAccessibleDescription(new RegExp(error))
      await expect(recipient(page)).toHaveAttribute('aria-invalid', 'true')

      // Real timers: jsPDF's save clicks its download link in a setTimeout, queued only after the
      // library has loaded. The invalid submit came first, so a file from it would be first here.
      await submit(page, 'Valid')
      await downloads.expectRecipients(['Valid'])
    })
  }

  test('the error goes away on the next edit', async ({ page }) => {
    await openPage(page)
    await submit(page, 'x'.repeat(41))
    await expect(recipient(page)).toHaveAccessibleDescription(new RegExp(LENGTH_ERROR))

    // Still too long: the edit itself removes the error, not a valid value.
    await recipient(page).press('End')
    await recipient(page).press('x')
    await expect(recipient(page)).toHaveValue('x'.repeat(42))
    await expect(recipient(page)).toHaveAccessibleDescription(HINT)
    await expect(recipient(page)).not.toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByText(LENGTH_ERROR)).toHaveCount(0)
  })

  test('Enter in the field with an invalid recipient keeps focus in the field', async ({
    page,
  }) => {
    await openPageWithPausedClock(page)
    await recipient(page).focus()
    await recipient(page).press('Enter')
    await expect(recipient(page)).toHaveAccessibleDescription(new RegExp(EMPTY_ERROR))
    await page.clock.runFor(FOCUS_WAIT)
    await expect(recipient(page)).toBeFocused()
  })

  test('a click on the button with an invalid recipient keeps focus on the button', async ({
    page,
  }) => {
    await openPageWithPausedClock(page)
    await downloadButton(page).click()
    await expect(recipient(page)).toHaveAccessibleDescription(new RegExp(EMPTY_ERROR))
    await page.clock.runFor(FOCUS_WAIT)
    await expect(downloadButton(page)).toBeFocused()
  })
})

test.describe('File Download: loading the PDF library', () => {
  test('the PDF library loads only on click', async ({ page }) => {
    const downloads = collectDownloads(page)
    const requests: string[] = []
    const scripts: string[] = []
    page.on('request', (request) => {
      requests.push(request.url())
      if (request.resourceType() === 'script') scripts.push(request.url())
    })
    await openPage(page)
    const initialScripts = scripts.length
    expect(initialScripts).toBeGreaterThan(0)

    // Filling, focusing and hovering don't load it either.
    await recipient(page).fill('Ann')
    await downloadButton(page).focus()
    await downloadButton(page).hover()
    expect(scripts).toHaveLength(initialScripts)
    expect(requests.filter((url) => LIBRARY.test(url))).toEqual([])

    await downloadButton(page).click()
    await downloads.expectRecipients(['Ann'])
    // Fails if jsPDF is in the main bundle: then the click requests nothing.
    expect(scripts.slice(initialScripts)).toEqual([expect.stringMatching(LIBRARY)])

    await submit(page, 'Ben')
    await downloads.expectRecipients(['Ann', 'Ben'])
    expect(scripts).toHaveLength(initialScripts + 1)
  })

  test('shows that it is loading and ignores a second click', async ({ page }) => {
    const downloads = collectDownloads(page)
    const release = await holdLibrary(page)
    await openPage(page)
    await submit(page, 'First')
    await expect(loadingButton(page)).toBeFocused()
    await expect(loadingButton(page)).toHaveAttribute('aria-disabled', 'true')

    // force: Playwright doesn't click an aria-disabled button otherwise, but a user can.
    await loadingButton(page).click({ force: true })
    await loadingButton(page).press('Enter')
    await recipient(page).press('Enter')
    await expect(loadingButton(page)).toHaveAttribute('aria-disabled', 'true')

    release()
    await expect(downloadButton(page)).toBeVisible()
    await expect(downloadButton(page)).not.toHaveAttribute('aria-disabled', 'true')

    // Real timers: jsPDF's save clicks its download link in a setTimeout, queued only after the
    // library has loaded. A file from an ignored submit would come before the one for "Second",
    // which starts only after that load.
    await submit(page, 'Second')
    await downloads.expectRecipients(['First', 'Second'])
  })

  test('focus stays on the button', async ({ page }) => {
    const downloads = collectDownloads(page)
    const release = await holdLibrary(page)
    await openPageWithPausedClock(page)
    await submit(page, 'Ann')
    await expect(loadingButton(page)).toBeVisible()
    await page.clock.runFor(FOCUS_WAIT)
    await expect(loadingButton(page)).toBeFocused()

    // Time has to run again here: jsPDF's save clicks its download link in a setTimeout, queued
    // only after the library has loaded, so runFor can't be timed to fire it.
    await page.clock.resume()
    release()
    await downloads.expectRecipients(['Ann'])
    await expect(downloadButton(page)).toBeVisible()
    // The file has arrived. Now move past any delayed focus move.
    await page.clock.runFor(FOCUS_WAIT)
    await expect(downloadButton(page)).toBeFocused()
  })

  test('typing while the library loads does not change the running download', async ({ page }) => {
    const downloads = collectDownloads(page)
    const release = await holdLibrary(page)
    await openPage(page)
    await submit(page, 'First')
    await expect(loadingButton(page)).toBeVisible()
    await recipient(page).fill('Changed')
    await expect(recipient(page)).toHaveValue('Changed')
    await expect(loadingButton(page)).toBeVisible()

    release()
    await downloads.expectRecipients(['First'])
    // The new value stays in the field, for the next download.
    await expect(recipient(page)).toHaveValue('Changed')
    await downloadButton(page).click()
    await downloads.expectRecipients(['First', 'Changed'])
  })

  test('leaving the page while the library loads does not cancel the download', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`)
    })
    page.on('pageerror', (error) => errors.push(`page: ${error.message}`))
    const downloads = collectDownloads(page)
    const release = await holdLibrary(page)
    await openPage(page)
    await submit(page, 'Ann')
    await expect(loadingButton(page)).toBeVisible()

    await page
      .getByRole('navigation', { name: 'Main menu' })
      .getByRole('link', { name: 'Calendar' })
      .click()
    await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible()
    await expect(recipient(page)).toHaveCount(0)

    release()
    await downloads.expectRecipients(['Ann'])
    // The page's work ends before the file arrives, so its errors are in the list by now.
    await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible()
    expect(errors).toEqual([])
  })
})

test.describe('File Download: a failed load', () => {
  test('a failed load shows an error, and the next try works', async ({ page }) => {
    const downloads = collectDownloads(page)
    await page.route(LIBRARY, (route) => route.abort())
    await openPageWithPausedClock(page)
    await submit(page, 'First')
    await expect(loadError(page)).toHaveText(LOAD_ERROR)
    await expect(downloadButton(page)).not.toHaveAttribute('aria-disabled', 'true')
    await page.clock.runFor(FOCUS_WAIT)
    await expect(downloadButton(page)).toBeFocused()

    // Time has to run again for jsPDF: its save clicks the download link in a setTimeout.
    await page.clock.resume()
    await page.unroute(LIBRARY)
    // Another recipient, so that a late file from the failed try would show up in the list.
    await submit(page, 'Second')
    await downloads.expectRecipients(['Second'])
    await expect(loadError(page)).toHaveCount(0)
    await expect(downloadButton(page)).toBeVisible()
  })

  test('the next try removes the error as soon as it starts', async ({ page }) => {
    await page.route(LIBRARY, (route) => route.abort())
    await openPage(page)
    await submit(page, 'Ann')
    await expect(loadError(page)).toHaveText(LOAD_ERROR)

    await page.unroute(LIBRARY)
    const release = await holdLibrary(page)
    await downloadButton(page).click()
    await expect(loadingButton(page)).toBeVisible()
    await expect(loadError(page)).toHaveCount(0)
    release()
  })

  test('a submit that fails validation removes the load error too', async ({ page }) => {
    await page.route(LIBRARY, (route) => route.abort())
    await openPage(page)
    await submit(page, 'Ann')
    await expect(loadError(page)).toHaveText(LOAD_ERROR)

    await recipient(page).fill('')
    // Clearing the field is not a submit: the alert is still there.
    await expect(loadError(page)).toBeVisible()
    await downloadButton(page).click()
    await expect(recipient(page)).toHaveAccessibleDescription(new RegExp(EMPTY_ERROR))
    await expect(recipient(page)).toHaveAttribute('aria-invalid', 'true')
    await expect(loadError(page)).toHaveCount(0)
  })
})
