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

const EMAIL = 'mia.hart@example.com'
const PASSWORD = 'Playground1'
const KEY = 'ui-automation-playground:signed-in'

const NO_EMAIL = 'Enter your email.'
const BAD_EMAIL = 'Enter a valid email, like name@example.com.'
const NO_PASSWORD = 'Enter your password.'
const REFUSED = 'The email or the password is wrong.'
const BUSY = 'Signing in…'

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true })
const menuLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name, exact: true })
const colorScheme = (page: Page) => page.getByRole('button', { name: 'Toggle color scheme' })

const form = (page: Page) => page.getByRole('form', { name: 'Sign in' })
const email = (page: Page) => page.getByRole('textbox', { name: 'Email' })
const password = (page: Page) => page.getByRole('textbox', { name: 'Password' })
const toggle = (page: Page) => page.getByRole('button', { name: 'Toggle password visibility' })
const remember = (page: Page) => page.getByRole('checkbox', { name: 'Remember me' })
const signIn = (page: Page) => page.getByRole('button', { name: 'Sign in' })
const status = (page: Page) => form(page).getByRole('status')
const alert = (page: Page) => page.getByRole('main').getByRole('alert')
const forgotLink = (page: Page) => page.getByRole('link', { name: 'Forgot your password?' })
const createLink = (page: Page) => page.getByRole('link', { name: 'Create an account' })

const result = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 })
const signOut = (page: Page) => page.getByRole('button', { name: 'Sign out' })

// The tests' tsconfig has no DOM lib, so browser globals are reached through globalThis.
type Storage = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}
type Browser = {
  localStorage: Storage
  sessionStorage: Storage
  scrollY: number
  document: { documentElement: { scrollWidth: number; clientWidth: number } }
  getSelection: () => object
}

async function open(page: Page) {
  await page.clock.install({ time: T })
  await page.goto('auth/login')
  await page.clock.pauseAt(T + 60_000)
  await expect(heading(page, 'Login')).toBeVisible()
}

async function fillIn(page: Page, values: { email?: string; password?: string } = {}) {
  await email(page).fill(values.email ?? EMAIL)
  await password(page).fill(values.password ?? PASSWORD)
}

// Enter in the last field.
const submit = (page: Page) => password(page).press('Enter')

async function signInAs(page: Page, options: { email?: string; remember?: boolean } = {}) {
  await fillIn(page, { email: options.email })
  if (options.remember) await remember(page).check()
  await submit(page)
  await page.clock.runFor(WAIT)
  await expectSignedIn(page)
}

async function expectSignedIn(page: Page) {
  await expect(result(page)).toHaveText(`Signed in as ${EMAIL}`)
  await expect(signOut(page)).toBeVisible()
  await expect(form(page)).toHaveCount(0)
}

async function expectBusy(page: Page) {
  await expect(status(page)).toHaveText(BUSY)
  await expect(signIn(page)).toHaveAttribute('aria-disabled', 'true')
}

// These two retry, but on the paused clock a running request stays, so they fail on it.
async function expectIdle(page: Page) {
  await expect(status(page)).toBeAttached()
  await expect(status(page)).toHaveText('')
  await expect(signIn(page)).not.toHaveAttribute('aria-disabled', 'true')
}

async function expectError(field: Locator, text: string) {
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveAccessibleDescription(text)
}

async function expectNoError(field: Locator) {
  await expect(field).not.toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveAccessibleDescription('')
}

async function expectEmptyForm(page: Page) {
  await expect(form(page)).toBeVisible()
  await expect(result(page)).toHaveCount(0)
  await expect(email(page)).toHaveValue('')
  await expect(password(page)).toHaveValue('')
  await expect(password(page)).toHaveAttribute('type', 'password')
  await expect(remember(page)).not.toBeChecked()
  await expectNoError(email(page))
  await expectNoError(password(page))
  await expect(alert(page)).toHaveCount(0)
  await expectIdle(page)
}

async function leaveTo(page: Page, name: string) {
  await menuLink(page, name).click()
  await expect(heading(page, name)).toBeVisible()
}

const storedKey = (page: Page) =>
  page.evaluate((key) => (globalThis as unknown as Browser).localStorage.getItem(key), KEY)

// Everything in both storages, keys included.
const storages = (page: Page) =>
  page.evaluate(() => {
    const { localStorage, sessionStorage } = globalThis as unknown as Browser
    return JSON.stringify([{ ...localStorage }, { ...sessionStorage }])
  })

const selection = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as Browser).getSelection().toString())

const scrollY = (page: Page) => page.evaluate(() => (globalThis as unknown as Browser).scrollY)

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  expect(box, 'element should be on screen').not.toBeNull()
  return box!
}

async function centreOf(locator: Locator) {
  const { x, y, width, height } = await boxOf(locator)
  return { x: x + width / 2, y: y + height / 2 }
}

const formLabel = (page: Page, text: string) => form(page).getByText(text, { exact: true })

async function isOn(point: { x: number; y: number }, locator: Locator) {
  const { x, y, width, height } = await boxOf(locator)
  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height
}

async function hold(page: Page, key: string, times: number) {
  for (let i = 0; i < times; i++) await page.keyboard.down(key)
  await page.keyboard.up(key)
}

test.describe('form', () => {
  test('the demo account is written on the page', async ({ page }) => {
    await page.goto('auth/login')
    const main = page.getByRole('main')
    await expect(main.getByText('Demo account', { exact: true })).toBeVisible()
    await expect(main.getByText(`Email: ${EMAIL}`, { exact: true })).toBeVisible()
    await expect(main.getByText(`Password: ${PASSWORD}`, { exact: true })).toBeVisible()
  })

  test('autocomplete', async ({ page }) => {
    await page.goto('auth/login')
    await expect(email(page)).toHaveAttribute('autocomplete', 'username')
    await expect(password(page)).toHaveAttribute('autocomplete', 'current-password')
  })

  test('the toggle shows and hides the password', async ({ page }) => {
    await page.goto('auth/login')
    await password(page).fill(PASSWORD)
    await expect(password(page)).toHaveAttribute('type', 'password')
    await toggle(page).click()
    await expect(password(page)).toHaveAttribute('type', 'text')
    await expect(password(page)).toHaveValue(PASSWORD)
    await toggle(page).click()
    await expect(password(page)).toHaveAttribute('type', 'password')
  })

  test('links', async ({ page }) => {
    await page.goto('auth/login')
    // No other link on the page may match a menu title, even as a substring.
    for (const title of ['Login', 'Register', 'Request Password', 'Reset Password']) {
      await expect(page.getByRole('link', { name: title })).toHaveCount(1)
    }

    await forgotLink(page).click()
    await expect(heading(page, 'Request Password')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/request-password$/)

    await page.goto('auth/login')
    await createLink(page).click()
    await expect(heading(page, 'Register')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/register$/)
  })
})

test.describe('validation', () => {
  test('empty and malformed fields', async ({ page }) => {
    await open(page)
    await submit(page)
    await expectError(email(page), NO_EMAIL)
    await expectError(password(page), NO_PASSWORD)
    await expect(email(page)).toBeFocused()

    await page.keyboard.type('mia')
    await expectError(email(page), BAD_EMAIL)
    await expectError(password(page), NO_PASSWORD)

    await email(page).fill(EMAIL)
    await expectNoError(email(page))
    await expectError(password(page), NO_PASSWORD)

    await email(page).press('Enter')
    await expect(password(page)).toBeFocused()
    await expectNoError(email(page))
    await expectError(password(page), NO_PASSWORD)

    await page.keyboard.type('x')
    await expectNoError(password(page))
  })

  test('a corrected field shows an error again only after the next submit', async ({ page }) => {
    await open(page)
    await submit(page)
    await expectError(email(page), NO_EMAIL)
    await fillIn(page)
    await expectNoError(email(page))
    await expectNoError(password(page))

    await email(page).fill('mia')
    await password(page).fill('')
    await page.clock.runFor(WAIT)
    await expectNoError(email(page))
    await expectNoError(password(page))

    await submit(page)
    await expectError(email(page), BAD_EMAIL)
    await expectError(password(page), NO_PASSWORD)
  })

  for (const value of [
    'mia',
    'mia@example',
    '@example.com',
    'mia@.',
    'mia@@example.com',
    'mia hart@example.com',
  ]) {
    test(`a malformed email is refused: ${value}`, async ({ page }) => {
      await open(page)
      await fillIn(page, { email: value })
      await submit(page)
      await expectError(email(page), BAD_EMAIL)
      await expect(email(page)).toBeFocused()
      await expectNoError(password(page))
      await expectIdle(page)
    })
  }

  test('no error before a submit', async ({ page }) => {
    await open(page)
    await email(page).focus()
    await page.keyboard.type('mia')
    await page.keyboard.press('Tab')
    await expect(password(page)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(password(page)).not.toBeFocused()
    await page.clock.runFor(WAIT)
    await expectNoError(email(page))
    await expectNoError(password(page))
  })

  test('an invalid form is not sent', async ({ page }) => {
    await open(page)
    await submit(page)
    await expect(email(page)).toBeFocused()
    await expectIdle(page)

    await page.clock.runFor(WAIT)
    await expect(result(page)).toHaveCount(0)
    await expect(alert(page)).toHaveCount(0)
    await expectError(email(page), NO_EMAIL)
    await expectError(password(page), NO_PASSWORD)
    await expect(email(page)).toBeFocused()
  })

  test('one click submits from an invalid field', async ({ page }) => {
    await open(page)
    await password(page).fill(PASSWORD)
    await email(page).fill('mia')
    await expect(email(page)).toBeFocused()
    // Focus stays in the invalid field until the mouse goes down, near the button's top edge: an
    // error shown on blur would push the button about 20 px down, away from the pointer. click()
    // would hit the middle and could still find the button there.
    const { x, y, width } = await boxOf(signIn(page))
    await page.mouse.move(x + width / 2, y + 6)
    await page.mouse.down()
    await page.mouse.up()
    await expectError(email(page), BAD_EMAIL)
    await expect(email(page)).toBeFocused()
    expect(await scrollY(page)).toBe(0)
  })
})

test.describe('request', () => {
  test('the button keeps focus and is only aria-disabled', async ({ page }) => {
    await open(page)
    await fillIn(page, { password: 'wrong' })
    await signIn(page).click()
    await page.clock.runFor(100)
    await expectBusy(page)
    await expect(signIn(page)).toBeFocused()
    await expect(signIn(page)).not.toHaveAttribute('disabled')

    await page.clock.runFor(REQUEST - 100)
    await expect(alert(page)).toHaveText(REFUSED)
    await expectIdle(page)
  })

  test('the page does not move when the request starts', async ({ page }) => {
    await open(page)
    await fillIn(page)
    const before = await boxOf(forgotLink(page))
    await submit(page)
    await expectBusy(page)
    expect(await boxOf(forgotLink(page))).toEqual(before)
  })

  test('nothing can be changed during the request', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await submit(page)
    await expectBusy(page)

    // The keyboard and page.mouse: fill(), check() and click() would wait for the request to end.
    for (const [field, value] of [
      [email(page), EMAIL],
      [password(page), PASSWORD],
    ] as const) {
      await field.focus()
      await page.keyboard.type('x')
      await expect(field).toHaveValue(value)
      await page.keyboard.press('Backspace')
      await expect(field).toHaveValue(value)
    }
    await remember(page).focus()
    await page.keyboard.press('Space')
    await expect(remember(page)).not.toBeChecked()
    const { x, y } = await centreOf(remember(page))
    await page.mouse.click(x, y)
    await expect(remember(page)).not.toBeChecked()

    await expectBusy(page)
    await page.clock.runFor(REQUEST)
    await expectSignedIn(page)
    await expect(result(page)).toBeFocused()
    expect(await storedKey(page)).toBeNull()
  })

  for (const way of ['Enter', 'a click'] as const) {
    test(`one request at a time: ${way}`, async ({ page }) => {
      await open(page)
      await fillIn(page)
      await submit(page)
      await page.clock.runFor(500)
      await expectBusy(page)

      if (way === 'Enter') {
        await page.keyboard.press('Enter')
      } else {
        const { x, y } = await centreOf(signIn(page))
        await page.mouse.click(x, y)
      }
      await page.clock.runFor(REQUEST - 500 - 1)
      await expectBusy(page)
      await page.clock.runFor(1)
      await expectSignedIn(page)
      await expect(result(page)).toBeFocused()

      // A second request would answer now, and sign in again.
      await signOut(page).click()
      await expectEmptyForm(page)
      await page.clock.runFor(2000)
      await expectEmptyForm(page)
    })
  }

  for (const { answer, value } of [
    { answer: 'signed in', value: PASSWORD },
    { answer: 'wrong password', value: 'wrong' },
  ]) {
    for (const place of ['header', 'menu'] as const) {
      test(`focus elsewhere is not moved: ${answer}, ${place}`, async ({ page }) => {
        const control = place === 'header' ? colorScheme(page) : menuLink(page, 'Register')
        await open(page)
        await fillIn(page, { password: value })
        await submit(page)
        await expectBusy(page)
        await control.focus()
        await page.clock.runFor(WAIT)
        if (value === PASSWORD) await expectSignedIn(page)
        else await expect(alert(page)).toHaveText(REFUSED)
        await page.clock.runFor(WAIT)
        await expect(control).toBeFocused()
      })
    }
  }

  test('focus on nothing moves to the result', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await submit(page)
    await expectBusy(page)
    await heading(page, 'Login').click()
    // CSS: body has no role. It is the active element when nothing has focus.
    await expect(page.locator('body')).toBeFocused()
    await page.clock.runFor(WAIT)
    await expect(result(page)).toBeFocused()
  })

  test('leaving cancels the request', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await remember(page).check()
    await submit(page)
    await page.clock.runFor(400)
    await expectBusy(page)
    await leaveTo(page, 'Register')
    await page.clock.runFor(2000)
    expect(await storedKey(page)).toBeNull()
    await leaveTo(page, 'Login')
    await expectEmptyForm(page)
  })
})

test.describe('signing in and out', () => {
  test('signs in and out', async ({ page }) => {
    await open(page)
    await fillIn(page, { email: 'MIA.Hart@Example.com' })
    await submit(page)
    await page.clock.runFor(REQUEST - 1)
    await expectBusy(page)
    await expect(result(page)).toHaveCount(0)

    await page.clock.runFor(1)
    await expectSignedIn(page)
    await expect(result(page)).toBeFocused()
    await expect(heading(page, 'Login')).toBeVisible()
    await expect(forgotLink(page)).toHaveCount(0)
    await expect(createLink(page)).toHaveCount(0)
    expect(await storages(page)).not.toMatch(/mia\.hart/i)
    expect(await storedKey(page)).toBeNull()

    await signOut(page).click()
    await page.clock.runFor(WAIT)
    await expectEmptyForm(page)
    await expect(email(page)).toBeFocused()
    await expect(forgotLink(page)).toBeVisible()
    await expect(createLink(page)).toBeVisible()
  })

  for (const { name, values } of [
    { name: 'the password in another case', values: { password: 'playground1' } },
    { name: 'a space after the password', values: { password: `${PASSWORD} ` } },
    { name: 'a space before the password', values: { password: ` ${PASSWORD}` } },
    { name: 'an unknown email', values: { email: 'noah.reed@example.com' } },
  ]) {
    test(`refuses: ${name}`, async ({ page }) => {
      await open(page)
      await fillIn(page, values)
      await remember(page).check()
      await submit(page)
      await page.clock.runFor(REQUEST)
      await expect(alert(page)).toHaveText(REFUSED)
      await expect(result(page)).toHaveCount(0)
      await expect(email(page)).toHaveValue(values.email ?? EMAIL)
      await expect(remember(page)).toBeChecked()
      await expect(password(page)).toHaveValue('')
      await expect(password(page)).toBeFocused()
      await expectNoError(email(page))
      await expectNoError(password(page))
      expect(await storedKey(page)).toBeNull()

      await page.keyboard.type('P')
      await expect(alert(page)).toHaveCount(0)
    })
  }

  test('refuses: a change of the email removes the alert too', async ({ page }) => {
    await open(page)
    await fillIn(page, { password: 'wrong' })
    await submit(page)
    await page.clock.runFor(REQUEST)
    await expect(alert(page)).toHaveText(REFUSED)
    await email(page).press('End')
    await page.keyboard.type('x')
    await expect(alert(page)).toHaveCount(0)
  })

  test('starts again after leaving the page', async ({ page }) => {
    await open(page)
    await signInAs(page)
    await leaveTo(page, 'Register')
    await leaveTo(page, 'Login')
    await expectEmptyForm(page)
  })
})

test.describe('privacy', () => {
  for (const { name, value, answer } of [
    { name: 'signed in', value: PASSWORD, answer: 'result' },
    // Written nowhere on the page, unlike the demo password, so the whole page can be checked.
    { name: 'a refused password', value: 'Quokka-Lantern-73', answer: 'alert' },
  ] as const) {
    test(`the password is kept nowhere: ${name}`, async ({ page, context }) => {
      const output: Promise<string>[] = []
      page.on('console', (message) => {
        // The arguments too: text() doesn't always show what is inside an object.
        const values = message.args().map((arg) => arg.jsonValue().catch(() => ''))
        output.push(Promise.all(values).then((v) => message.text() + JSON.stringify(v)))
      })
      const urls: string[] = []
      page.on('request', (request) => urls.push(request.url() + (request.postData() ?? '')))

      await open(page)
      await fillIn(page, { password: value })
      await remember(page).check()
      await submit(page)
      await expectBusy(page)
      expect(await storages(page)).not.toContain(value)

      await page.clock.runFor(WAIT)
      if (answer === 'result') {
        await expectSignedIn(page)
      } else {
        await expect(alert(page)).toHaveText(REFUSED)
        await expect(password(page)).toHaveValue('')
        expect(await page.content()).not.toContain(value)
      }
      expect(await storages(page)).not.toContain(value)
      expect(JSON.stringify(await context.cookies())).not.toContain(value)
      expect(page.url()).not.toContain(value)
      expect(urls.join('\n')).not.toContain(value)
      expect((await Promise.all(output)).join('\n')).not.toContain(value)
    })
  }
})

test.describe('remember me', () => {
  test('without "Remember me" it ends on leaving', async ({ page }) => {
    await open(page)
    await signInAs(page)
    expect(await storedKey(page)).toBeNull()
    await leaveTo(page, 'Request Password')
    await leaveTo(page, 'Login')
    await expectEmptyForm(page)
  })

  test('without "Remember me" it ends on reload', async ({ page }) => {
    await open(page)
    await signInAs(page)
    await page.reload()
    await expectEmptyForm(page)
  })

  test('"Remember me" keeps only the email, until "Sign out"', async ({ page }) => {
    await open(page)
    await signInAs(page, { email: 'MIA.HART@EXAMPLE.COM', remember: true })
    expect(await storedKey(page)).toBe(EMAIL)

    await page.reload()
    await expectSignedIn(page)
    await page.clock.runFor(WAIT)
    // CSS: body has no role. It is the active element when nothing has focus.
    await expect(page.locator('body')).toBeFocused()

    await leaveTo(page, 'Register')
    await leaveTo(page, 'Login')
    await expectSignedIn(page)

    await signOut(page).click()
    await expectEmptyForm(page)
    expect(await storedKey(page)).toBeNull()
    await page.reload()
    await expectEmptyForm(page)
  })

  for (const { name, value } of [
    { name: 'empty', value: '' },
    { name: 'another email', value: 'noah.reed@example.com' },
    { name: 'broken JSON', value: '{"a":' },
    { name: 'the email in capitals', value: 'MIA.HART@EXAMPLE.COM' },
  ]) {
    test(`other stored values are ignored: ${name}`, async ({ page }) => {
      await open(page)
      await page.evaluate(
        ([key, text]) => (globalThis as unknown as Browser).localStorage.setItem(key, text),
        [KEY, value] as const,
      )
      await page.reload()
      await expectEmptyForm(page)
      await page.clock.runFor(WAIT)
      await expectEmptyForm(page)
      expect(await storedKey(page)).toBe(value)
    })
  }

  test('works without localStorage', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript(() => {
      Object.defineProperty(globalThis, 'localStorage', {
        get() {
          throw new Error('localStorage is blocked')
        },
      })
    })
    await open(page)
    await expectEmptyForm(page)
    await signInAs(page, { remember: true })
    await expect(result(page)).toBeFocused()
    await signOut(page).click()
    await expectEmptyForm(page)
    await expect(email(page)).toBeFocused()
    expect(errors).toEqual([])
  })

  test('storageState signs a new context in', async ({ page, browser, baseURL }) => {
    await open(page)
    await signInAs(page, { remember: true })
    const storageState = await page.context().storageState()
    expect(storageState.origins.flatMap((origin) => origin.localStorage)).toContainEqual({
      name: KEY,
      value: EMAIL,
    })

    const context = await browser.newContext({ storageState, baseURL })
    try {
      const other = await context.newPage()
      await other.goto('auth/login')
      await expectSignedIn(other)
    } finally {
      await context.close()
    }
  })
})

test.describe('held keys', () => {
  test('a held key switches a toggle once', async ({ page }) => {
    await open(page)
    await password(page).fill(PASSWORD)
    await toggle(page).focus()
    // An even number: a page that counts each press would end where it began.
    await hold(page, 'Enter', 4)
    await expect(password(page)).toHaveAttribute('type', 'text')
    await hold(page, 'Space', 4)
    await expect(password(page)).toHaveAttribute('type', 'password')
    await expect(toggle(page)).toBeFocused()
  })

  test('a held key still types in a text field', async ({ page }) => {
    await open(page)
    await password(page).focus()
    await hold(page, 'Space', 3)
    await expect(password(page)).toHaveValue('   ')
    await hold(page, 'a', 3)
    await expect(password(page)).toHaveValue('   aaa')
  })

  test('a held Enter sends the form once', async ({ page }) => {
    await open(page)
    await fillIn(page, { password: 'wrong' })
    await password(page).focus()
    await page.keyboard.down('Enter')
    await page.keyboard.down('Enter')
    await expectBusy(page)
    await page.clock.runFor(REQUEST)
    await expect(alert(page)).toHaveText(REFUSED)
    await expect(password(page)).toBeFocused()

    // Still held: it must not submit the form with the cleared password.
    await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    await expectIdle(page)
    await page.clock.runFor(WAIT)
    await expect(alert(page)).toHaveText(REFUSED)
    await expectNoError(password(page))
  })

  test('a held Enter on "Sign out"', async ({ page }) => {
    await open(page)
    await signInAs(page)
    await signOut(page).focus()
    await hold(page, 'Enter', 3)
    await page.clock.runFor(WAIT)
    await expectEmptyForm(page)
    await expect(email(page)).toBeFocused()
  })
})

// The first click of a double-click on "Sign in" or "Sign out" can change what is under the pointer:
// errors push "Sign in" down, and the form replaces "Sign out". Where the second click lands decides
// what the test proves, and it depends on the layout. So each test on these two buttons that relies
// on that place checks it before the result it is about, and says so if it has moved.
test.describe('double-click', () => {
  test('a double-click near the left edge of "Sign in" on an empty form', async ({ page }) => {
    await open(page)
    const { x, y, height } = await boxOf(signIn(page))
    const point = { x: x + 8, y: y + height / 2 }
    await page.mouse.dblclick(point.x, point.y)
    await page.clock.runFor(WAIT)
    await expectError(email(page), NO_EMAIL)
    await expectError(password(page), NO_PASSWORD)
    expect(await scrollY(page)).toBe(0)

    // Only there would the second click tick the checkbox.
    expect(
      (await isOn(point, remember(page))) || (await isOn(point, formLabel(page, 'Remember me'))),
      'the layout has changed: the second click misses "Remember me" and its label, so this test proves nothing',
    ).toBe(true)
    await expect(remember(page)).not.toBeChecked()
    await expect(email(page)).toBeFocused()
  })

  test('a double-click on "Sign in" without a password', async ({ page }) => {
    await open(page)
    await email(page).fill(EMAIL)
    const point = await centreOf(signIn(page))
    await signIn(page).dblclick()
    await page.clock.runFor(WAIT)
    await expectNoError(email(page))
    await expectError(password(page), NO_PASSWORD)
    expect(await scrollY(page)).toBe(0)

    // On "Password" or its label the second click would leave focus on "Password" by itself. On the
    // button it would submit again, which moves focus there too.
    for (const { name, locator } of [
      { name: 'the "Password" input', locator: password(page) },
      { name: 'the label "Password"', locator: formLabel(page, 'Password') },
      { name: '"Sign in"', locator: signIn(page) },
    ]) {
      expect(
        await isOn(point, locator),
        `the layout has changed: the second click lands on ${name}, so this test proves nothing`,
      ).toBe(false)
    }
    await expect(password(page)).toBeFocused()
  })

  test('a double-click on "Sign out"', async ({ page }) => {
    await open(page)
    await signInAs(page)
    const point = await centreOf(signOut(page))
    await signOut(page).dblclick()
    await page.clock.runFor(WAIT)
    await expectEmptyForm(page)
    expect(await scrollY(page)).toBe(0)

    // On "Email" or its label the second click would leave focus on "Email" by itself. On the label
    // "Password" a page that doesn't stop the second press passes too.
    for (const { name, locator } of [
      { name: 'the "Email" input', locator: email(page) },
      { name: 'the label "Email"', locator: formLabel(page, 'Email') },
      { name: 'the label "Password"', locator: formLabel(page, 'Password') },
    ]) {
      expect(
        await isOn(point, locator),
        `the layout has changed: the second click lands on ${name}, so this test proves nothing`,
      ).toBe(false)
    }
    await expect(email(page)).toBeFocused()
  })

  test.describe('narrow window', () => {
    test.use({ viewport: { width: 320, height: 720 } })

    test('a double-click on "Sign out" at 320 px', async ({ page }) => {
      await open(page)
      await signInAs(page)
      const point = await centreOf(signOut(page))
      await signOut(page).dblclick()
      await page.clock.runFor(WAIT)
      // Also checks that the password is hidden and "Remember me" is unchecked.
      await expectEmptyForm(page)
      expect(await scrollY(page)).toBe(0)

      // Only on the label "Password" would the second click move focus, to that field.
      expect(
        await isOn(point, formLabel(page, 'Password')),
        'the layout has changed: the second click misses the label "Password", so this test proves nothing',
      ).toBe(true)
      await expect(email(page)).toBeFocused()
    })
  })

  test('a double-click selects a word in "Email"', async ({ page }) => {
    const expectSelects = async () => {
      await email(page).fill('mia hart')
      expect(await selection(page)).toBe('')
      await email(page).dblclick({ position: { x: 20, y: 18 } })
      await expect.poll(() => selection(page)).toBe('mia')
    }
    await open(page)
    await expectSelects()

    await signInAs(page)
    await signOut(page).dblclick()
    await page.clock.runFor(WAIT)
    await expectEmptyForm(page)
    await expectSelects()
  })
})

test.describe('low window', () => {
  test.use({ viewport: { width: 1280, height: 260 } })

  test('every control by keyboard, none under the header', async ({ page }) => {
    await open(page)
    const header = await boxOf(page.getByRole('banner'))
    const headerBottom = header.y + header.height
    expect(headerBottom).toBeGreaterThanOrEqual(60)

    const walk = async (key: string, controls: Locator[]) => {
      for (const control of controls) {
        await page.keyboard.press(key)
        await page.clock.runFor(WAIT)
        await expect(control).toBeFocused()
        const { y, height } = await boxOf(control)
        expect(y, `top of ${control}`).toBeGreaterThanOrEqual(headerBottom)
        expect(y + height, `bottom of ${control}`).toBeLessThanOrEqual(260)
      }
    }
    // The last link of the menu, right before the page's own controls.
    const beforePage = menuLink(page, 'Reset Password')

    const controls = [
      email(page),
      password(page),
      toggle(page),
      remember(page),
      signIn(page),
      forgotLink(page),
      createLink(page),
    ]
    await beforePage.focus()
    await walk('Tab', controls)
    await walk('Shift+Tab', controls.toReversed().slice(1))
    await page.keyboard.press('Shift+Tab')
    await expect(beforePage).toBeFocused()

    await signInAs(page)
    await expect(result(page)).toBeFocused()
    await walk('Tab', [signOut(page)])
    await page.keyboard.press('Shift+Tab')
    await expect(beforePage).toBeFocused()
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
      await expectError(email(page), NO_EMAIL)
      await expectError(password(page), NO_PASSWORD)
      await expectFits()

      await fillIn(page, { email: 'm'.repeat(300), password: 'p'.repeat(300) })
      await submit(page)
      await expectError(email(page), BAD_EMAIL)
      await expectFits()

      await fillIn(page, { password: 'wrong' })
      await submit(page)
      await page.clock.runFor(WAIT)
      await expect(alert(page)).toHaveText(REFUSED)
      await expectFits()

      await signInAs(page)
      await expectFits()
    })
  })
}
