import { expect, test, type Locator, type Page } from '@playwright/test'

// Timed checks run on a paused clock (rule 8, "Timed checks" in test-writer.md): the simulated
// request takes 800 ms and moves only on runFor.
//
// A check that no request was sent is made twice: at once, while a wrong request would still be
// running, and again after runFor(WAIT). The second check alone would pass on a broken page,
// because the wrong request would have answered by then.

const T = new Date('2026-12-26T10:00:00').getTime()
const REQUEST = 800
// Longer than the request, plus a margin (rule 8).
const WAIT = 1000

const DEMO_EMAIL = 'mia.hart@example.com'
const OTHER_EMAIL = 'nina.park@example.com'

const EMPTY = 'Enter your email.'
const BAD_EMAIL = 'Enter a valid email, like name@example.com.'
const BUSY = 'Sending the request…'
const ANSWER =
  'If an account with this email exists, a real site would now send it a link. This is a demo: no email is sent.'

const main = (page: Page) => page.getByRole('main')
const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true })
const menuLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name, exact: true })
const colorScheme = (page: Page) => page.getByRole('button', { name: 'Toggle color scheme' })

const form = (page: Page) => page.getByRole('form', { name: 'Get a link', exact: true })
const email = (page: Page) => page.getByRole('textbox', { name: 'Email', exact: true })
const send = (page: Page) => page.getByRole('button', { name: 'Send link', exact: true })
const status = (page: Page) => form(page).getByRole('status')
const backLink = (page: Page) =>
  main(page).getByRole('link', { name: 'Back to sign in', exact: true })

// The site's header has an h2 of its own.
const result = (page: Page) => main(page).getByRole('heading', { level: 2 })
const chooseLink = (page: Page) =>
  main(page).getByRole('link', { name: 'Choose a new password', exact: true })

// The tests' tsconfig has no DOM lib, so browser globals are reached through globalThis.
type Browser = {
  scrollY: number
  document: { documentElement: { scrollWidth: number; clientWidth: number } }
}

async function open(page: Page) {
  await page.clock.install({ time: T })
  await page.goto('auth/request-password')
  await page.clock.pauseAt(T + 60_000)
  await expect(heading(page, 'Request Password')).toBeVisible()
}

const submit = (page: Page) => email(page).press('Enter')

async function expectAnswered(page: Page) {
  await expect(result(page)).toHaveText('Request received')
  await expect(chooseLink(page)).toBeVisible()
  await expect(form(page)).toHaveCount(0)
}

async function expectBusy(page: Page) {
  await expect(status(page)).toHaveText(BUSY)
  await expect(send(page)).toHaveAttribute('aria-disabled', 'true')
}

// These two retry, but on the paused clock a running request stays, so they fail on it.
async function expectIdle(page: Page) {
  await expect(status(page)).toBeAttached()
  await expect(status(page)).toHaveText('')
  await expect(send(page)).not.toHaveAttribute('aria-disabled', 'true')
}

async function expectError(page: Page, error: string) {
  await expect(email(page)).toHaveAccessibleDescription(error)
  await expect(email(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(form(page).getByText(error, { exact: true })).toBeVisible()
}

async function expectNoError(page: Page) {
  await expect(email(page)).toHaveAccessibleDescription('')
  await expect(email(page)).not.toHaveAttribute('aria-invalid', 'true')
  await expect(form(page).getByText(/^Enter /)).toHaveCount(0)
}

// After a submit of an invalid form: the error, focus on "Email" and no request, neither at once
// nor later.
async function expectNotSent(page: Page, error: string) {
  const expectOnlyError = async () => {
    await expectError(page, error)
    await expect(email(page)).toBeFocused()
    await expectIdle(page)
  }
  await expectOnlyError()
  await page.clock.runFor(WAIT)
  await expect(result(page)).toHaveCount(0)
  await expect(main(page).getByRole('alert')).toHaveCount(0)
  await expectOnlyError()
}

async function leaveTo(page: Page, name: string) {
  await menuLink(page, name).click()
  await expect(heading(page, name)).toBeVisible()
}

const scrollY = (page: Page) => page.evaluate(() => (globalThis as unknown as Browser).scrollY)

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  expect(box, 'element should be on screen').not.toBeNull()
  return box!
}

type Point = { x: number; y: number }

// 6 px below the top edge of "Send link". An error moves the button about 19 px down, so this point
// is then clearly above it, while the middle of the button would be only just above it.
async function nearTopOfSend(page: Page): Promise<Point> {
  const { x, y, width } = await boxOf(send(page))
  return { x: x + width / 2, y: y + 6 }
}

async function isOn(point: Point, locator: Locator) {
  const { x, y, width, height } = await boxOf(locator)
  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height
}

test.describe('form', () => {
  test('asks for an email', async ({ page }) => {
    await page.goto('auth/request-password')
    await expect(heading(page, 'Request Password')).toBeVisible()
    await expect(
      main(page).getByText('Enter your email to get a link for a new password.', { exact: true }),
    ).toBeVisible()
    await expect(email(page)).toHaveValue('')
    await expect(email(page)).toHaveAttribute('required')
    await expect(result(page)).toHaveCount(0)
  })

  test('autocomplete', async ({ page }) => {
    await page.goto('auth/request-password')
    await expect(email(page)).toHaveAttribute('autocomplete', 'username')
    await expect(email(page)).toHaveAttribute('type', 'email')
  })

  test('the link under the form opens Login', async ({ page }) => {
    await page.goto('auth/request-password')
    await expect(backLink(page)).toBeVisible()
    // No other link on the page may match a menu title, even as a substring.
    for (const title of ['Login', 'Register', 'Request Password', 'Reset Password']) {
      await expect(page.getByRole('link', { name: title })).toHaveCount(1)
    }
    await backLink(page).click()
    await expect(heading(page, 'Login')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/login$/)
  })

  test('a held key still types in "Email"', async ({ page }) => {
    await open(page)
    await email(page).focus()
    for (const key of ['a', 'Space', 'b']) {
      for (let i = 0; i < 3; i++) await page.keyboard.down(key)
      await page.keyboard.up(key)
    }
    await expect(email(page)).toHaveValue('aaa   bbb')
  })
})

test.describe('validation', () => {
  test('email is checked', async ({ page }) => {
    await open(page)
    await expectNoError(page)
    await submit(page)
    await expectError(page, EMPTY)
    await expect(email(page)).toBeFocused()

    // The error follows what is typed, and goes as soon as the email is right.
    await page.keyboard.type('a@b')
    await expectError(page, BAD_EMAIL)
    await page.keyboard.type('.c')
    await expect(email(page)).toHaveValue('a@b.c')
    await expectNoError(page)

    // It comes back only with the next submit. From the button, so that focus has to move.
    await email(page).fill('a@b')
    await page.clock.runFor(WAIT)
    await expectNoError(page)
    await send(page).focus()
    await page.keyboard.press('Enter')
    await expectError(page, BAD_EMAIL)
    await expect(email(page)).toBeFocused()

    await email(page).fill('')
    await expectError(page, EMPTY)
    await email(page).fill(OTHER_EMAIL)
    await expectNoError(page)
    await submit(page)
    await expectBusy(page)
    await page.clock.runFor(WAIT)
    await expectAnswered(page)
  })

  for (const { value, error } of [
    { value: '', error: EMPTY },
    { value: 'nina', error: BAD_EMAIL },
    { value: 'a@b', error: BAD_EMAIL },
    { value: 'nina park@example.com', error: BAD_EMAIL },
  ]) {
    test(`an invalid form is not sent: "${value}"`, async ({ page }) => {
      await open(page)
      await email(page).fill(value)
      await submit(page)
      await expectNotSent(page, error)
    })
  }

  test('no error before a submit', async ({ page }) => {
    await open(page)
    await email(page).focus()
    await page.keyboard.type('nina')
    await page.keyboard.press('Tab')
    await expect(send(page)).toBeFocused()
    await page.clock.runFor(WAIT)
    await expect(email(page)).toHaveValue('nina')
    await expectNoError(page)
  })

  test('one click submits from an invalid field', async ({ page }) => {
    await open(page)
    await email(page).fill('nina')
    await expect(email(page)).toBeFocused()
    // Focus stays in the invalid field until the mouse goes down, near the button's top edge: an
    // error shown on blur would push the button away from the pointer. click() would hit the middle
    // and could still find the button there.
    const { x, y } = await nearTopOfSend(page)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.up()
    await expectError(page, BAD_EMAIL)
    await expect(email(page)).toBeFocused()
    expect(await scrollY(page)).toBe(0)
  })
})

test.describe('request', () => {
  test('the button keeps focus and is only aria-disabled', async ({ page }) => {
    await open(page)
    await expectIdle(page)
    await email(page).fill(OTHER_EMAIL)
    await send(page).click()
    await page.clock.runFor(100)
    await expectBusy(page)
    await expect(send(page)).toBeFocused()
    await expect(send(page)).not.toHaveAttribute('disabled')
  })

  test('the page does not move when the request starts', async ({ page }) => {
    await open(page)
    await email(page).fill(OTHER_EMAIL)
    const before = await boxOf(backLink(page))
    await submit(page)
    await expectBusy(page)
    expect(await boxOf(backLink(page))).toEqual(before)
  })

  test('nothing can be changed during the request', async ({ page }) => {
    await open(page)
    await email(page).fill(OTHER_EMAIL)
    await submit(page)
    await expectBusy(page)

    // The keyboard, because fill() would wait for the request to end.
    await expect(email(page)).toBeFocused()
    await page.keyboard.type('x')
    await expect(email(page)).toHaveValue(OTHER_EMAIL)
    await page.keyboard.press('Backspace')
    await expect(email(page)).toHaveValue(OTHER_EMAIL)

    await expectBusy(page)
    await page.clock.runFor(REQUEST)
    await expectAnswered(page)
    await expect(result(page)).toBeFocused()
  })

  for (const way of ['Enter', 'a click'] as const) {
    test(`one request at a time: ${way}`, async ({ page }) => {
      await open(page)
      await email(page).fill(OTHER_EMAIL)
      await submit(page)
      await page.clock.runFor(500)
      await expectBusy(page)
      if (way === 'Enter') {
        await page.keyboard.press('Enter')
      } else {
        // page.mouse, because click() would wait for the button to be enabled.
        const { x, y } = await nearTopOfSend(page)
        await page.mouse.click(x, y)
        await expect(send(page)).toBeFocused()
      }
      // Still the first request: a restarted one would need 500 ms more.
      await page.clock.runFor(REQUEST - 500 - 1)
      await expectBusy(page)
      await page.clock.runFor(1)
      await expectAnswered(page)
      await expect(result(page)).toBeFocused()
    })
  }

  for (const place of ['header', 'menu'] as const) {
    test(`focus elsewhere is not moved: ${place}`, async ({ page }) => {
      const control = place === 'header' ? colorScheme(page) : menuLink(page, 'Login')
      await open(page)
      await email(page).fill(OTHER_EMAIL)
      await submit(page)
      await expectBusy(page)
      await control.focus()
      await page.clock.runFor(WAIT)
      await expectAnswered(page)
      await page.clock.runFor(WAIT)
      await expect(control).toBeFocused()
    })
  }

  test('focus on nothing moves to the answer', async ({ page }) => {
    await open(page)
    await email(page).fill(OTHER_EMAIL)
    await submit(page)
    await expectBusy(page)
    await heading(page, 'Request Password').click()
    // CSS: body has no role. It is the active element when nothing has focus.
    await expect(page.locator('body')).toBeFocused()
    await page.clock.runFor(WAIT)
    await expectAnswered(page)
    await expect(result(page)).toBeFocused()
  })
})

test.describe('answer', () => {
  test('the same answer for every email', async ({ page }) => {
    // Returns the whole text of the page's content after the answer.
    const answerFor = async (value: string) => {
      await email(page).fill(value)
      await submit(page)
      await page.clock.runFor(REQUEST - 1)
      await expectBusy(page)
      await expect(result(page)).toHaveCount(0)
      await expect(main(page)).not.toContainText('no email is sent')

      await page.clock.runFor(1)
      await expectAnswered(page)
      await expect(main(page)).toContainText('no email is sent')
      await expect(main(page)).not.toContainText(value, { ignoreCase: true })
      return main(page).innerText()
    }

    await open(page)
    const demo = await answerFor(DEMO_EMAIL)
    // The clock stays paused after a reload.
    await page.reload()
    const other = await answerFor(OTHER_EMAIL)
    expect(other).toBe(demo)

    await expect(heading(page, 'Request Password')).toBeVisible()
    await expect(main(page).getByText(ANSWER, { exact: true })).toBeVisible()
    await expect(backLink(page)).toHaveCount(0)
    // Its name doesn't match the menu title, even as a substring.
    await expect(page.getByRole('link', { name: 'Reset Password' })).toHaveCount(1)

    await chooseLink(page).click()
    await expect(heading(page, 'Reset Password')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/reset-password$/)
  })

  test('starts again after leaving the page', async ({ page }) => {
    await open(page)
    await email(page).fill(OTHER_EMAIL)
    await submit(page)
    await page.clock.runFor(WAIT)
    await expectAnswered(page)

    await leaveTo(page, 'Login')
    await leaveTo(page, 'Request Password')
    await expect(form(page)).toBeVisible()
    await expect(result(page)).toHaveCount(0)
    await expect(email(page)).toHaveValue('')
    await expectNoError(page)
    await expectIdle(page)
  })
})

test.describe('double-click', () => {
  // What a further click on "Send link" hits depends on the layout, so the two tests in this loop
  // check that place first, and say so if it has moved.
  //
  // Empty form: the error of the first click pushes "Send link" down, so the second click lands on
  // something else. On the button it would submit again, and on "Email" or its label focus would end
  // up right by itself.
  //
  // Valid email: the answer's link appears where a part of "Send link" was, so a user who keeps
  // clicking there would open it.
  for (const width of [1280, 320]) {
    test.describe(`${width} px wide`, () => {
      test.use({ viewport: { width, height: 720 } })

      test(`a double-click on the submit button counts once: ${width} px`, async ({ page }) => {
        await open(page)
        const point = await nearTopOfSend(page)
        await page.mouse.dblclick(point.x, point.y)
        // The button has moved only when the error is there.
        await expectError(page, EMPTY)
        expect(await scrollY(page)).toBe(0)
        for (const { name, locator } of [
          { name: '"Send link"', locator: send(page) },
          { name: 'the "Email" input', locator: email(page) },
          { name: 'the label "Email"', locator: form(page).getByText('Email', { exact: true }) },
        ]) {
          expect(
            await isOn(point, locator),
            `the layout has changed: the second click lands on ${name}, so this test proves nothing`,
          ).toBe(false)
        }

        await expectNotSent(page, EMPTY)
        expect(await scrollY(page)).toBe(0)
      })

      test(`repeated clicks on "Send link" don't open the link of the answer: ${width} px`, async ({
        page,
      }) => {
        // First pass: where the button is, and where the answer's link comes. It depends on the font:
        // in a wide one the text above the link takes one line more, so no fixed point suits all.
        await open(page)
        const button = await boxOf(send(page))
        await email(page).fill(OTHER_EMAIL)
        await submit(page)
        await page.clock.runFor(WAIT)
        await expectAnswered(page)
        await expect(result(page)).toBeFocused()
        const link = await boxOf(chooseLink(page))
        expect(await scrollY(page), 'scrollY after the answer, first pass').toBe(0)

        const left = Math.max(button.x, link.x)
        const right = Math.min(button.x + button.width, link.x + link.width)
        const top = Math.max(button.y, link.y)
        const bottom = Math.min(button.y + button.height, link.y + link.height)
        // At least 4 px each way, so that the middle is 2 px or more inside both boxes and rounding
        // of the positions can't put the click beside one of them.
        expect(
          Math.min(right - left, bottom - top),
          `the layout has changed: "Send link" ${JSON.stringify(button)} and "Choose a new password" ${JSON.stringify(link)} share no usable area, so this test proves nothing`,
        ).toBeGreaterThanOrEqual(4)
        const point = { x: (left + right) / 2, y: (top + bottom) / 2 }

        // Second pass, on a new form.
        await page.reload()
        await page.clock.pauseAt(T + 120_000)
        await expect(form(page)).toBeVisible()
        await expect(result(page)).toHaveCount(0)
        expect(
          await boxOf(send(page)),
          '"Send link" is not where it was before the reload, so the point is wrong',
        ).toEqual(button)
        await email(page).fill(OTHER_EMAIL)
        await page.mouse.move(point.x, point.y)
        // One series of clicks has a growing count; 1 starts a new series.
        const click = async (clickCount: number) => {
          await page.mouse.down({ clickCount })
          await page.mouse.up({ clickCount })
        }

        await click(1)
        await expectBusy(page)
        for (const count of [2, 3]) {
          await page.clock.runFor(300)
          await click(count)
          await expectBusy(page)
        }
        // Still the first request: the answer comes 800 ms after the first click.
        await page.clock.runFor(REQUEST - 600 - 1)
        await expectBusy(page)
        await page.clock.runFor(1)
        await expectAnswered(page)
        await expect(result(page)).toBeFocused()

        const linkNow = await boxOf(chooseLink(page))
        const scrolled = await scrollY(page)
        expect(
          (await isOn(point, chooseLink(page))) && scrolled === 0,
          `the layout has changed: the next click at ${JSON.stringify(point)} misses "Choose a new password" ${JSON.stringify(linkNow)}, or the page has scrolled (scrollY ${scrolled}), so this test proves nothing`,
        ).toBe(true)

        await click(4)
        await page.clock.runFor(WAIT)
        await expect(page).toHaveURL(/\/auth\/request-password$/)
        await expect(heading(page, 'Request Password')).toBeVisible()
        await expectAnswered(page)
        await expect(result(page)).toBeFocused()

        // A new click at the same point does open the link.
        await click(1)
        await expect(heading(page, 'Reset Password')).toBeVisible()
        await expect(page).toHaveURL(/\/auth\/reset-password$/)
      })
    })
  }

  test('a double-click on a word in "Email" selects it', async ({ page }) => {
    // An email input doesn't expose its selection (selectionStart is null). Typing proves it: the
    // text replaces a selected word, but without a selection it lands inside or beside the word.
    const expectSelects = async () => {
      await email(page).fill('nina@example.com')
      await email(page).dblclick({ position: { x: 20, y: 18 } })
      await page.keyboard.type('mia')
      await expect(email(page)).toHaveValue('mia@example.com')
    }
    await open(page)
    await expectSelects()

    // Also after a double-click that the page has stopped.
    await email(page).fill('')
    const { x, y } = await nearTopOfSend(page)
    await page.mouse.dblclick(x, y)
    await expectError(page, EMPTY)
    await expectSelects()
  })
})

test.describe('low window', () => {
  // At this height, "Email" (with Shift+Tab) and the answer's heading end up under the header if
  // the page doesn't keep them clear of it. In a higher window everything fits by itself.
  const HEIGHT = 200
  test.use({ viewport: { width: 1280, height: HEIGHT } })

  async function expectClearOfHeader(page: Page, locator: Locator) {
    const header = await boxOf(page.getByRole('banner'))
    const headerBottom = header.y + header.height
    expect(headerBottom).toBeGreaterThanOrEqual(60)
    const { y, height } = await boxOf(locator)
    expect(y, `top of ${locator}`).toBeGreaterThanOrEqual(headerBottom)
    expect(y + height, `bottom of ${locator}`).toBeLessThanOrEqual(HEIGHT)
  }

  async function walk(page: Page, key: string, controls: Locator[]) {
    for (const control of controls) {
      await page.keyboard.press(key)
      await page.clock.runFor(WAIT)
      await expect(control).toBeFocused()
      await expectClearOfHeader(page, control)
    }
  }

  // The last link of the menu, right before the page's own controls.
  const beforePage = (page: Page) => menuLink(page, 'Reset Password')

  test('every control by keyboard, none under the header: form', async ({ page }) => {
    await open(page)
    await beforePage(page).focus()
    await walk(page, 'Tab', [email(page), send(page), backLink(page)])
    await walk(page, 'Shift+Tab', [send(page), email(page)])
    await page.keyboard.press('Shift+Tab')
    await expect(beforePage(page)).toBeFocused()
  })

  test('every control by keyboard, none under the header: answer', async ({ page }) => {
    await open(page)
    await email(page).fill(OTHER_EMAIL)
    // Sent from the button: the page is then scrolled down, past the place of the answer's heading.
    await page.keyboard.press('Tab')
    await expect(send(page)).toBeFocused()
    await page.keyboard.press('Enter')
    await expectBusy(page)
    await page.clock.runFor(WAIT)
    await expectAnswered(page)
    await expect(result(page)).toBeFocused()
    await expectClearOfHeader(page, result(page))

    await walk(page, 'Tab', [chooseLink(page)])
    await page.keyboard.press('Shift+Tab')
    await expect(beforePage(page)).toBeFocused()
  })
})

for (const width of [390, 320]) {
  test.describe(`${width} px wide`, () => {
    test.use({ viewport: { width, height: 720 } })

    test(`narrow screen: ${width} px`, async ({ page }) => {
      const expectFits = () =>
        expect
          .poll(() =>
            page.evaluate(() => {
              const root = (globalThis as unknown as Browser).document.documentElement
              return root.scrollWidth - root.clientWidth
            }),
          )
          .toBeLessThanOrEqual(0)

      await open(page)
      await submit(page)
      await expectError(page, EMPTY)
      await expectFits()

      await email(page).fill('m'.repeat(300))
      await submit(page)
      await expectError(page, BAD_EMAIL)
      await expectFits()

      await email(page).fill(OTHER_EMAIL)
      await submit(page)
      await page.clock.runFor(WAIT)
      await expectAnswered(page)
      await expectFits()
    })
  })
}
