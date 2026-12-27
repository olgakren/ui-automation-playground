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

// The page doesn't mention it: this value, exactly, shows the expired link.
const EXPIRED = '?link=expired'

const VALID = 'Abcdefg1'

type Field = 'password' | 'repeat'
type Errors = Partial<Record<Field, string>>

const FIELDS: Field[] = ['password', 'repeat']
const LABELS: Record<Field, string> = { password: 'New password', repeat: 'Repeat password' }

const RULES = 'At least 8 characters, with an uppercase letter, a lowercase letter and a number.'
const EMPTY: Record<Field, string> = {
  password: 'Enter a password.',
  repeat: 'Repeat the password.',
}
const TOO_SHORT = 'Use at least 8 characters.'
const NO_UPPERCASE = 'Add an uppercase letter.'
const MISMATCH = 'The passwords do not match.'
const BUSY = 'Saving the password…'

const main = (page: Page) => page.getByRole('main')
const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true })
const menuLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name, exact: true })
const colorScheme = (page: Page) => page.getByRole('button', { name: 'Toggle color scheme' })

const form = (page: Page) => page.getByRole('form', { name: 'Account recovery', exact: true })
const field = (page: Page, key: Field) =>
  page.getByRole('textbox', { name: LABELS[key], exact: true })
const label = (page: Page, key: Field) => form(page).getByText(LABELS[key], { exact: true })
const toggle = (page: Page, key: Field) =>
  page.getByRole('button', {
    name: key === 'password' ? 'Toggle password visibility' : 'Toggle repeat password visibility',
    exact: true,
  })
const save = (page: Page) => page.getByRole('button', { name: 'Save password', exact: true })
const status = (page: Page) => form(page).getByRole('status')

// The h2 of the result or of the expired link. The site's header has an h2 of its own.
const subheading = (page: Page) => main(page).getByRole('heading', { level: 2 })
const signInLink = (page: Page) =>
  main(page).getByRole('link', { name: 'Back to sign in', exact: true })
const newLink = (page: Page) =>
  main(page).getByRole('link', { name: 'Ask for a new link', exact: true })

// The tests' tsconfig has no DOM lib, so browser globals are reached through globalThis.
type Browser = {
  localStorage: object
  sessionStorage: object
  scrollY: number
  document: { documentElement: { scrollWidth: number; clientWidth: number } }
  getSelection: () => object
}

async function open(page: Page, query = '') {
  await page.clock.install({ time: T })
  await page.goto(`auth/reset-password${query}`)
  await page.clock.pauseAt(T + 60_000)
  await expect(heading(page, 'Reset Password')).toBeVisible()
}

async function fillIn(page: Page, password = VALID, repeat = password) {
  await field(page, 'password').fill(password)
  await field(page, 'repeat').fill(repeat)
}

// Enter in the last field.
const submit = (page: Page) => field(page, 'repeat').press('Enter')

async function expectChanged(page: Page) {
  await expect(subheading(page)).toHaveText('Password changed')
  await expect(signInLink(page)).toBeVisible()
  await expect(form(page)).toHaveCount(0)
}

async function expectBusy(page: Page) {
  await expect(status(page)).toHaveText(BUSY)
  await expect(save(page)).toHaveAttribute('aria-disabled', 'true')
}

// These two retry, but on the paused clock a running request stays, so they fail on it.
async function expectIdle(page: Page) {
  await expect(status(page)).toBeAttached()
  await expect(status(page)).toHaveText('')
  await expect(save(page)).not.toHaveAttribute('aria-disabled', 'true')
}

// The errors of the whole form: a field that is not named has none.
async function expectErrors(page: Page, errors: Errors) {
  for (const key of FIELDS) {
    const error = errors[key]
    const description = [error, key === 'password' ? RULES : undefined].filter(Boolean).join(' ')
    await expect(field(page, key)).toHaveAccessibleDescription(description)
    if (error) {
      await expect(field(page, key)).toHaveAttribute('aria-invalid', 'true')
      await expect(form(page).getByText(error, { exact: true })).toBeVisible()
    } else {
      await expect(field(page, key)).not.toHaveAttribute('aria-invalid', 'true')
    }
  }
}

// After a submit of an invalid form: the errors, focus on the first wrong field and no request,
// neither at once nor later.
async function expectNotSent(page: Page, errors: Errors, focused: Field) {
  const expectOnlyErrors = async () => {
    await expectErrors(page, errors)
    await expect(field(page, focused)).toBeFocused()
    await expectIdle(page)
  }
  await expectOnlyErrors()
  await page.clock.runFor(WAIT)
  await expect(subheading(page)).toHaveCount(0)
  await expect(main(page).getByRole('alert')).toHaveCount(0)
  await expectOnlyErrors()
}

async function expectEmptyForm(page: Page) {
  await expect(form(page)).toBeVisible()
  await expect(subheading(page)).toHaveCount(0)
  for (const key of FIELDS) {
    await expect(field(page, key)).toHaveValue('')
    await expect(field(page, key)).toHaveAttribute('type', 'password')
  }
  await expectErrors(page, {})
  await expectIdle(page)
}

async function expectExpired(page: Page) {
  await expect(heading(page, 'Reset Password')).toBeVisible()
  await expect(subheading(page)).toHaveText('This link has expired')
  await expect(
    main(page).getByText('Links for a new password work only for a short time.', { exact: true }),
  ).toBeVisible()
  await expect(newLink(page)).toBeVisible()
  await expect(form(page)).toHaveCount(0)
}

async function leaveTo(page: Page, name: string) {
  await menuLink(page, name).click()
  await expect(heading(page, name)).toBeVisible()
}

// No link inside the page may match a menu title, even as a substring.
async function expectMenuNamesUnique(page: Page) {
  for (const title of ['Login', 'Register', 'Request Password', 'Reset Password']) {
    await expect(page.getByRole('link', { name: title })).toHaveCount(1)
  }
}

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

type Point = { x: number; y: number }

async function middleOfSave(page: Page): Promise<Point> {
  const { x, y, width, height } = await boxOf(save(page))
  return { x: x + width / 2, y: y + height / 2 }
}

// 6 px below the top edge of "Save password". One error moves the button about 19 px down, so this
// point is then clearly above it, while the middle of the button would be only just above it.
async function nearTopOfSave(page: Page): Promise<Point> {
  const { x, y, width } = await boxOf(save(page))
  return { x: x + width / 2, y: y + 6 }
}

async function isOn(point: Point, locator: Locator) {
  const { x, y, width, height } = await boxOf(locator)
  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height
}

async function hold(page: Page, key: string, times: number) {
  for (let i = 0; i < times; i++) await page.keyboard.down(key)
  await page.keyboard.up(key)
}

test.describe('form', () => {
  test('all fields are required', async ({ page }) => {
    await page.goto('auth/reset-password')
    await expect(heading(page, 'Reset Password')).toBeVisible()
    await expect(main(page).getByText('All fields are required.', { exact: true })).toBeVisible()
    await expect(form(page).getByText(RULES, { exact: true })).toBeVisible()
    for (const key of FIELDS) await expect(field(page, key)).toHaveAttribute('required')
    await expectEmptyForm(page)
    await expectMenuNamesUnique(page)
  })

  test('autocomplete', async ({ page }) => {
    await page.goto('auth/reset-password')
    for (const key of FIELDS) {
      await expect(field(page, key)).toHaveAttribute('autocomplete', 'new-password')
    }
  })

  test('each password has its own toggle', async ({ page }) => {
    await page.goto('auth/reset-password')
    await fillIn(page, 'Abcdefg1', 'Abcdefg2')
    const expectTypes = async (password: string, repeat: string) => {
      await expect(field(page, 'password')).toHaveAttribute('type', password)
      await expect(field(page, 'repeat')).toHaveAttribute('type', repeat)
    }
    await expectTypes('password', 'password')
    await toggle(page, 'password').click()
    await expectTypes('text', 'password')
    await toggle(page, 'password').click()
    await expectTypes('password', 'password')
    await toggle(page, 'repeat').click()
    await expectTypes('password', 'text')
    await toggle(page, 'password').click()
    await expectTypes('text', 'text')
    await expect(field(page, 'password')).toHaveValue('Abcdefg1')
    await expect(field(page, 'repeat')).toHaveValue('Abcdefg2')
  })
})

test.describe('validation', () => {
  test('rules and repeat: empty fields', async ({ page }) => {
    await open(page)
    // Before a submit the only description is the password rules.
    await expectErrors(page, {})
    await submit(page)
    await expectErrors(page, EMPTY)
    await expect(field(page, 'password')).toBeFocused()

    // Each error follows what is typed, and goes when its own field is right.
    await page.keyboard.type('abc')
    await expectErrors(page, { ...EMPTY, password: TOO_SHORT })
    await field(page, 'password').fill(VALID)
    await expectErrors(page, { repeat: EMPTY.repeat })
    await field(page, 'repeat').fill('Abc')
    await expectErrors(page, { repeat: MISMATCH })
    await field(page, 'repeat').fill(VALID)
    await expectErrors(page, {})

    // They come back only with the next submit.
    await fillIn(page, 'abc', 'x')
    await page.clock.runFor(WAIT)
    await expectErrors(page, {})
    await submit(page)
    await expectNotSent(page, { password: TOO_SHORT, repeat: MISMATCH }, 'password')
  })

  for (const { value, error } of [
    { value: 'Abcdef1', error: TOO_SHORT },
    { value: 'abc', error: TOO_SHORT },
    { value: 'abcdefg1', error: NO_UPPERCASE },
    { value: 'abcdefgh', error: NO_UPPERCASE },
    { value: 'ABCDEFG1', error: 'Add a lowercase letter.' },
    { value: 'ABCDEFGH', error: 'Add a lowercase letter.' },
    { value: 'Abcdefgh', error: 'Add a number.' },
  ]) {
    test(`rules and repeat: ${value}`, async ({ page }) => {
      await open(page)
      await fillIn(page, value)
      await submit(page)
      await expectNotSent(page, { password: error }, 'password')

      await fillIn(page)
      await expectErrors(page, {})
    })
  }

  for (const { name, value } of [
    { name: 'the shortest right one', value: 'Abcdefg1' },
    { name: 'letters outside A-Z', value: 'ÜÜÜÜÜÜß1' },
    { name: 'spaces count', value: ' Abcde1 ' },
  ]) {
    test(`rules and repeat: accepted, ${name}`, async ({ page }) => {
      await open(page)
      await fillIn(page, value)
      await submit(page)
      await expectBusy(page)
      await page.clock.runFor(WAIT)
      await expectChanged(page)
    })
  }

  test('rules and repeat: an empty repeat', async ({ page }) => {
    await open(page)
    await fillIn(page, VALID, '')
    await save(page).click()
    await expectNotSent(page, { repeat: EMPTY.repeat }, 'repeat')
  })

  test('rules and repeat: a space after the password is a difference', async ({ page }) => {
    await open(page)
    await fillIn(page, VALID, `${VALID} `)
    await submit(page)
    await expectNotSent(page, { repeat: MISMATCH }, 'repeat')
  })

  test('rules and repeat: letter case is a difference', async ({ page }) => {
    await open(page)
    await fillIn(page, VALID, VALID.toLowerCase())
    await submit(page)
    await expectNotSent(page, { repeat: MISMATCH }, 'repeat')
  })

  test('rules and repeat: a mismatch corrected in the first field', async ({ page }) => {
    await open(page)
    await fillIn(page, 'Abcdefg2', 'Abcdefg1')
    await submit(page)
    await expectNotSent(page, { repeat: MISMATCH }, 'repeat')

    await field(page, 'password').press('End')
    await page.keyboard.press('Backspace')
    await expectErrors(page, { repeat: MISMATCH })
    await page.keyboard.type('1')
    await expect(field(page, 'password')).toHaveValue('Abcdefg1')
    await expect(field(page, 'repeat')).toHaveValue('Abcdefg1')
    await expectErrors(page, {})

    await submit(page)
    await expectBusy(page)
    await page.clock.runFor(WAIT)
    await expectChanged(page)
  })

  test('an invalid form is not sent', async ({ page }) => {
    await open(page)
    await submit(page)
    await expectNotSent(page, EMPTY, 'password')
  })

  test('no error before a submit', async ({ page }) => {
    await open(page)
    await field(page, 'password').focus()
    await page.keyboard.type('abc')
    await page.keyboard.press('Tab')
    await expect(toggle(page, 'password')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(field(page, 'repeat')).toBeFocused()
    await page.keyboard.type('x')
    await page.keyboard.press('Tab')
    await expect(toggle(page, 'repeat')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(save(page)).toBeFocused()
    await page.clock.runFor(WAIT)
    await expect(field(page, 'password')).toHaveValue('abc')
    await expect(field(page, 'repeat')).toHaveValue('x')
    await expectErrors(page, {})
  })

  test('one click submits from an invalid field', async ({ page }) => {
    await open(page)
    // "Repeat password" stays empty: only a missing value could make the browser itself stop the
    // submit, and hide the page's errors.
    await field(page, 'password').fill('abc')
    await expect(field(page, 'password')).toBeFocused()
    // Focus stays in the invalid field until the mouse goes down, near the button's top edge: an
    // error shown on blur would push the button away from the pointer. click() would hit the middle
    // and could still find the button there.
    const { x, y } = await nearTopOfSave(page)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.up()
    await expectErrors(page, { password: TOO_SHORT, repeat: EMPTY.repeat })
    await expect(field(page, 'password')).toBeFocused()
    expect(await scrollY(page)).toBe(0)
  })
})

test.describe('request', () => {
  test('the button keeps focus and is only aria-disabled', async ({ page }) => {
    await open(page)
    await expectIdle(page)
    await fillIn(page)
    await save(page).click()
    await page.clock.runFor(100)
    await expectBusy(page)
    await expect(save(page)).toBeFocused()
    await expect(save(page)).not.toHaveAttribute('disabled')
  })

  test('the page does not move when the request starts', async ({ page }) => {
    await open(page)
    await fillIn(page)
    const before = await boxOf(form(page))
    await submit(page)
    await expectBusy(page)
    expect(await boxOf(form(page))).toEqual(before)
  })

  test('nothing can be changed during the request', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await submit(page)
    await expectBusy(page)

    // The keyboard, because fill() would wait for the request to end.
    for (const key of FIELDS) {
      await field(page, key).focus()
      await page.keyboard.type('x')
      await expect(field(page, key)).toHaveValue(VALID)
      await page.keyboard.press('Backspace')
      await expect(field(page, key)).toHaveValue(VALID)
    }

    await expectBusy(page)
    await page.clock.runFor(REQUEST)
    await expectChanged(page)
    await expect(subheading(page)).toBeFocused()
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
        // page.mouse, because click() would wait for the button to be enabled.
        const { x, y } = await middleOfSave(page)
        await page.mouse.click(x, y)
        await expect(save(page)).toBeFocused()
      }
      // Still the first request: a restarted one would need 500 ms more.
      await page.clock.runFor(REQUEST - 500 - 1)
      await expectBusy(page)
      await page.clock.runFor(1)
      await expectChanged(page)
      await expect(subheading(page)).toBeFocused()
    })
  }

  for (const place of ['header', 'menu'] as const) {
    test(`focus elsewhere is not moved: ${place}`, async ({ page }) => {
      const control = place === 'header' ? colorScheme(page) : menuLink(page, 'Login')
      await open(page)
      await fillIn(page)
      await submit(page)
      await expectBusy(page)
      await control.focus()
      await page.clock.runFor(WAIT)
      await expectChanged(page)
      await page.clock.runFor(WAIT)
      await expect(control).toBeFocused()
    })
  }

  test('focus on nothing moves to the result', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await submit(page)
    await expectBusy(page)
    await heading(page, 'Reset Password').click()
    // CSS: body has no role. It is the active element when nothing has focus.
    await expect(page.locator('body')).toBeFocused()
    await page.clock.runFor(WAIT)
    await expectChanged(page)
    await expect(subheading(page)).toBeFocused()
  })
})

test.describe('success', () => {
  test('success says that nothing was saved', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await submit(page)
    await page.clock.runFor(REQUEST - 1)
    await expectBusy(page)
    await expect(subheading(page)).toHaveCount(0)
    await page.clock.runFor(1)
    await expectChanged(page)
    await expect(subheading(page)).toBeFocused()
    await expect(heading(page, 'Reset Password')).toBeVisible()
    await expect(
      main(page).getByText(
        'This is a demo: nothing was saved. The demo account keeps its password.',
        { exact: true },
      ),
    ).toBeVisible()
    await expectMenuNamesUnique(page)

    await signInLink(page).click()
    await expect(heading(page, 'Login')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/login$/)

    // It is true: the new password is refused, the old one works.
    const signIn = async (password: string) => {
      await page.getByRole('textbox', { name: 'Email' }).fill('mia.hart@example.com')
      await page.getByRole('textbox', { name: 'Password' }).fill(password)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await page.clock.runFor(WAIT)
    }
    await signIn(VALID)
    await expect(main(page).getByRole('alert')).toHaveText('The email or the password is wrong.')
    await signIn('Playground1')
    await expect(subheading(page)).toHaveText('Signed in as mia.hart@example.com')
  })

  test('starts again after leaving the page', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await submit(page)
    await page.clock.runFor(WAIT)
    await expectChanged(page)
    await leaveTo(page, 'Login')
    await leaveTo(page, 'Reset Password')
    await expectEmptyForm(page)
  })
})

test.describe('expired link', () => {
  test('only ?link=expired shows the expired link', async ({ page }) => {
    for (const query of [
      '',
      '?link=',
      '?link=EXPIRED',
      '?link=other',
      '?link=expired1',
      '?other=expired',
    ]) {
      await test.step(`the form: "${query}"`, async () => {
        await page.goto(`auth/reset-password${query}`)
        await expectEmptyForm(page)
      })
    }

    await page.goto(`auth/reset-password${EXPIRED}`)
    await expectExpired(page)
    await expectMenuNamesUnique(page)

    await menuLink(page, 'Reset Password').click()
    await expectEmptyForm(page)
    await expect(page).toHaveURL(/\/auth\/reset-password$/)

    await page.goBack()
    await expectExpired(page)
    await newLink(page).click()
    await expect(heading(page, 'Request Password')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/request-password$/)
  })

  test('focus is not moved to the expired link', async ({ page }) => {
    await open(page, EXPIRED)
    await expectExpired(page)
    await page.clock.runFor(WAIT)
    // CSS: body has no role. It is the active element when nothing has focus.
    await expect(page.locator('body')).toBeFocused()
  })

  // From the expired link to the form, through the menu.
  async function openForm(page: Page) {
    await open(page, EXPIRED)
    await expectExpired(page)
    await menuLink(page, 'Reset Password').click()
    await expect(page).toHaveURL(/\/auth\/reset-password$/)
    await expectEmptyForm(page)
  }

  async function back(page: Page) {
    await page.goBack()
    await expect(page).toHaveURL(/\/auth\/reset-password\?link=expired$/)
    await expectExpired(page)
  }

  async function forwardToEmptyForm(page: Page) {
    await page.goForward()
    await expect(page).toHaveURL(/\/auth\/reset-password$/)
    await expectEmptyForm(page)
    // Nor does a request that is still running show itself later.
    await page.clock.runFor(WAIT)
    await expectEmptyForm(page)
  }

  test('Back and Forward start again: errors and a typed password', async ({ page }) => {
    await openForm(page)
    await field(page, 'password').fill('abc')
    await submit(page)
    await expectNotSent(page, { password: TOO_SHORT, repeat: EMPTY.repeat }, 'password')
    await expect(field(page, 'password')).toHaveValue('abc')

    await back(page)
    await forwardToEmptyForm(page)
  })

  test('Back and Forward start again: a running request', async ({ page }) => {
    await openForm(page)
    await fillIn(page)
    await submit(page)
    await page.clock.runFor(400)
    await expectBusy(page)

    await back(page)
    // Past the moment when the request would have answered: a page that keeps it has the result now,
    // and shows it after Forward.
    await page.clock.runFor(WAIT)
    await expectExpired(page)
    await forwardToEmptyForm(page)
  })

  test('Back and Forward start again: a finished result', async ({ page }) => {
    await openForm(page)
    await fillIn(page)
    await submit(page)
    await page.clock.runFor(WAIT)
    await expectChanged(page)

    await back(page)
    await forwardToEmptyForm(page)
  })
})

test.describe('privacy', () => {
  // Written nowhere else in the app.
  const SECRET = 'Quokka-Lantern-73'

  test('the password is kept nowhere', async ({ page, context }) => {
    const output: Promise<string>[] = []
    page.on('console', (message) => {
      // The arguments too: text() doesn't always show what is inside an object.
      const values = message.args().map((arg) => arg.jsonValue().catch(() => ''))
      output.push(Promise.all(values).then((v) => message.text() + JSON.stringify(v)))
    })
    const urls: string[] = []
    page.on('request', (request) => urls.push(request.url() + (request.postData() ?? '')))
    const expectNotKept = async () => {
      await expect(main(page)).not.toContainText(SECRET)
      expect(await storages(page)).not.toContain(SECRET)
      expect(JSON.stringify(await context.cookies())).not.toContain(SECRET)
      expect(page.url()).not.toContain(SECRET)
      expect(urls.join('\n')).not.toContain(SECRET)
      expect((await Promise.all(output)).join('\n')).not.toContain(SECRET)
    }

    await open(page)
    await fillIn(page, SECRET, 'x')
    await submit(page)
    await expectErrors(page, { repeat: MISMATCH })
    await expectNotKept()

    await fillIn(page, SECRET)
    await submit(page)
    await expectBusy(page)
    await expectNotKept()

    await page.clock.runFor(WAIT)
    await expectChanged(page)
    await expectNotKept()
    // Only now: while the form is shown, the typed password is in the input's value attribute.
    expect(await page.content()).not.toContain(SECRET)
  })
})

test.describe('held keys', () => {
  for (const key of FIELDS) {
    test(`a held key switches a toggle once: ${LABELS[key]}`, async ({ page }) => {
      await open(page)
      await field(page, key).fill(VALID)
      await toggle(page, key).focus()
      // An even number: a page that counts each press would end where it began.
      await hold(page, 'Enter', 4)
      await expect(field(page, key)).toHaveAttribute('type', 'text')
      await hold(page, 'Space', 4)
      await expect(field(page, key)).toHaveAttribute('type', 'password')
      await expect(toggle(page, key)).toBeFocused()
    })
  }

  test('a held key still types in a text field', async ({ page }) => {
    await open(page)
    for (const key of FIELDS) {
      await field(page, key).focus()
      await hold(page, 'Space', 3)
      await expect(field(page, key)).toHaveValue('   ')
      await hold(page, 'a', 3)
      await expect(field(page, key)).toHaveValue('   aaa')
    }
  })
})

test.describe('double-click', () => {
  // The errors of the first click push "Save password" down, so the second click lands on something
  // else. Where it lands decides what the test proves, and it depends on the layout: on the button it
  // would submit again, and on the field that should have focus, or its label, focus would end up
  // right by itself. So each test checks that place first, and says so if it has moved.
  async function expectCountsOnce(page: Page, point: Point, errors: Errors, focused: Field) {
    const scrolled = await scrollY(page)
    await page.mouse.dblclick(point.x, point.y)
    // The button has moved only when the errors are there.
    await expectErrors(page, errors)
    expect(await scrollY(page), 'the page has scrolled, so the point is wrong').toBe(scrolled)
    for (const { name, locator } of [
      { name: '"Save password"', locator: save(page) },
      { name: `the "${LABELS[focused]}" input`, locator: field(page, focused) },
      { name: `the label "${LABELS[focused]}"`, locator: label(page, focused) },
    ]) {
      expect(
        await isOn(point, locator),
        `the layout has changed: the second click lands on ${name}, so this test proves nothing`,
      ).toBe(false)
    }

    await expectNotSent(page, errors, focused)
    expect(await scrollY(page)).toBe(scrolled)
  }

  for (const width of [1280, 320]) {
    test.describe(`${width} px wide`, () => {
      test.use({ viewport: { width, height: 720 } })

      test(`a double-click on the submit button counts once: empty form, ${width} px`, async ({
        page,
      }) => {
        await open(page)
        await expectCountsOnce(page, await middleOfSave(page), EMPTY, 'password')
      })

      test(`a double-click on the submit button counts once: only "Repeat password" is empty, ${width} px`, async ({
        page,
      }) => {
        await open(page)
        await field(page, 'password').fill(VALID)
        const errors = { repeat: EMPTY.repeat }
        await expectCountsOnce(page, await nearTopOfSave(page), errors, 'repeat')
      })
    })
  }

  test('a double-click selects a word in "New password"', async ({ page }) => {
    const password = field(page, 'password')
    const expectSelects = async () => {
      await password.fill('Nina Park')
      await expect(password).toHaveAttribute('type', 'text')
      expect(await selection(page)).toBe('')
      await password.dblclick({ position: { x: 20, y: 17 } })
      await expect.poll(() => selection(page)).toBe('Nina')
    }
    await open(page)
    await toggle(page, 'password').click()
    await expectSelects()

    // Also after a double-click that the page has stopped.
    await password.fill('')
    const { x, y } = await middleOfSave(page)
    await page.mouse.dblclick(x, y)
    await expectErrors(page, EMPTY)
    await expect(password).toBeFocused()
    await expectSelects()
  })
})

test.describe('repeated clicks', () => {
  // Only in a low window does the result's link appear where a part of "Save password" was, so that
  // a user who keeps clicking there would open it.
  test.use({ viewport: { width: 1280, height: 340 } })

  // Returns the place of "Save password", ready to be clicked. The keyboard brings it into view, so
  // the page is scrolled while the form is shown.
  async function fillAndReachSave(page: Page) {
    await fillIn(page)
    await page.keyboard.press('Tab')
    await expect(toggle(page, 'repeat')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(save(page)).toBeFocused()
    await expect(save(page)).toBeInViewport({ ratio: 1 })
    return boxOf(save(page))
  }

  test('repeated clicks on "Save password" don\'t open the link of the result', async ({
    page,
  }) => {
    // First pass: where the button is, and where the result's link comes. It depends on the font, so
    // no fixed point suits all.
    await open(page)
    const button = await fillAndReachSave(page)
    await page.keyboard.press('Enter')
    await expectBusy(page)
    await page.clock.runFor(WAIT)
    await expectChanged(page)
    await expect(subheading(page)).toBeFocused()
    const link = await boxOf(signInLink(page))
    expect(await scrollY(page), 'scrollY after the result, first pass').toBe(0)

    const left = Math.max(button.x, link.x)
    const right = Math.min(button.x + button.width, link.x + link.width)
    const top = Math.max(button.y, link.y)
    const bottom = Math.min(button.y + button.height, link.y + link.height)
    // At least 4 px each way, so that the middle is 2 px or more inside both boxes and rounding of
    // the positions can't put the click beside one of them.
    expect(
      Math.min(right - left, bottom - top),
      `the layout has changed: "Save password" ${JSON.stringify(button)} and "Back to sign in" ${JSON.stringify(link)} share no usable area, so this test proves nothing`,
    ).toBeGreaterThanOrEqual(4)
    const point = { x: (left + right) / 2, y: (top + bottom) / 2 }

    // Second pass, on a new form.
    await page.reload()
    await page.clock.pauseAt(T + 120_000)
    await expectEmptyForm(page)
    expect(
      await fillAndReachSave(page),
      '"Save password" is not where it was before the reload, so the point is wrong',
    ).toEqual(button)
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
    // Still the first request: the result comes 800 ms after the first click.
    await page.clock.runFor(REQUEST - 600 - 1)
    await expectBusy(page)
    await page.clock.runFor(1)
    await expectChanged(page)
    await expect(subheading(page)).toBeFocused()

    const linkNow = await boxOf(signInLink(page))
    const scrolled = await scrollY(page)
    expect(
      (await isOn(point, signInLink(page))) && scrolled === 0,
      `the layout has changed: the next click at ${JSON.stringify(point)} misses "Back to sign in" ${JSON.stringify(linkNow)}, or the page has scrolled (scrollY ${scrolled}), so this test proves nothing`,
    ).toBe(true)

    await click(4)
    await page.clock.runFor(WAIT)
    await expect(page).toHaveURL(/\/auth\/reset-password$/)
    await expect(heading(page, 'Reset Password')).toBeVisible()
    await expectChanged(page)
    await expect(subheading(page)).toBeFocused()

    // A new click at the same point does open the link.
    await click(1)
    await expect(heading(page, 'Login')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/login$/)
  })
})

test.describe('low window', () => {
  async function expectClearOfHeader(page: Page, locator: Locator) {
    const header = await boxOf(page.getByRole('banner'))
    const headerBottom = header.y + header.height
    expect(headerBottom).toBeGreaterThanOrEqual(60)
    const { y, height } = await boxOf(locator)
    expect(y, `top of ${locator}`).toBeGreaterThanOrEqual(headerBottom)
    expect(y + height, `bottom of ${locator}`).toBeLessThanOrEqual(page.viewportSize()!.height)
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

  test.describe('260 px high', () => {
    test.use({ viewport: { width: 1280, height: 260 } })

    test('every control by keyboard, none under the header: form', async ({ page }) => {
      await open(page)
      const controls = [
        field(page, 'password'),
        toggle(page, 'password'),
        field(page, 'repeat'),
        toggle(page, 'repeat'),
        save(page),
      ]
      await beforePage(page).focus()
      await walk(page, 'Tab', controls)
      await walk(page, 'Shift+Tab', controls.toReversed().slice(1))
      await page.keyboard.press('Shift+Tab')
      await expect(beforePage(page)).toBeFocused()
    })

    test('every control by keyboard, none under the header: expired link', async ({ page }) => {
      await open(page, EXPIRED)
      await beforePage(page).focus()
      await walk(page, 'Tab', [newLink(page)])
      await page.keyboard.press('Shift+Tab')
      await expect(beforePage(page)).toBeFocused()
    })
  })

  test.describe('200 px high', () => {
    // In a higher window the result is too short to end up under the header.
    test.use({ viewport: { width: 1280, height: 200 } })

    test('every control by keyboard, none under the header: result', async ({ page }) => {
      await open(page)
      await fillIn(page)
      // Sent from the button: the page is then scrolled down, past the place of the heading.
      await save(page).focus()
      await page.keyboard.press('Enter')
      await expectBusy(page)
      await page.clock.runFor(WAIT)
      await expectChanged(page)
      await expect(subheading(page)).toBeFocused()
      await expectClearOfHeader(page, subheading(page))

      await walk(page, 'Tab', [signInLink(page)])
      await page.keyboard.press('Shift+Tab')
      await expect(beforePage(page)).toBeFocused()
    })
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
      await expectErrors(page, EMPTY)
      await expectFits()

      await fillIn(page, 'm'.repeat(300), 'w'.repeat(300))
      for (const key of FIELDS) await toggle(page, key).click()
      await submit(page)
      await expectErrors(page, { password: NO_UPPERCASE, repeat: MISMATCH })
      await expectFits()

      await fillIn(page)
      await submit(page)
      await page.clock.runFor(WAIT)
      await expectChanged(page)
      await expectFits()

      await page.goto(`auth/reset-password${EXPIRED}`)
      await expectExpired(page)
      await expectFits()
    })
  })
}
