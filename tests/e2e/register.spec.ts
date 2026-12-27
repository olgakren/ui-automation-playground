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

// The demo account's email is the only one that is taken.
const TAKEN_EMAIL = 'mia.hart@example.com'

const VALID = {
  name: 'Nina Park',
  email: 'nina.park@example.com',
  password: 'Abcdefg1',
  repeat: 'Abcdefg1',
}
type Values = typeof VALID
type TextField = keyof Values
type Field = TextField | 'terms'

const TEXT_FIELDS: TextField[] = ['name', 'email', 'password', 'repeat']
const FIELDS: Field[] = [...TEXT_FIELDS, 'terms']

const RULES = 'At least 8 characters, with an uppercase letter, a lowercase letter and a number.'
const EMPTY: Record<Field, string> = {
  name: 'Enter your full name.',
  email: 'Enter your email.',
  password: 'Enter a password.',
  repeat: 'Repeat the password.',
  terms: 'Accept the terms to continue.',
}
const BAD_EMAIL = 'Enter a valid email, like name@example.com.'
const TOO_SHORT = 'Use at least 8 characters.'
const MISMATCH = 'The passwords do not match.'
const TAKEN = 'This email is already taken.'
const BUSY = 'Creating the account…'
const NOT_SAVED = 'This is a demo: nothing was saved, so you can’t sign in with this account.'

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true })
const menuLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name, exact: true })
const colorScheme = (page: Page) => page.getByRole('button', { name: 'Toggle color scheme' })

const LABELS: Record<Field, string> = {
  name: 'Full name',
  email: 'Email',
  password: 'Password',
  repeat: 'Repeat password',
  terms: 'I accept the terms',
}
const form = (page: Page) => page.getByRole('form', { name: 'Create an account' })
const field = (page: Page, key: Field) =>
  page.getByRole(key === 'terms' ? 'checkbox' : 'textbox', { name: LABELS[key], exact: true })
const label = (page: Page, key: Field) => form(page).getByText(LABELS[key], { exact: true })
const toggle = (page: Page) =>
  page.getByRole('button', { name: 'Toggle password visibility', exact: true })
const repeatToggle = (page: Page) =>
  page.getByRole('button', { name: 'Toggle repeat password visibility', exact: true })
const create = (page: Page) => page.getByRole('button', { name: 'Create account', exact: true })
const status = (page: Page) => form(page).getByRole('status')
const alert = (page: Page) => page.getByRole('main').getByRole('alert')
const signInLink = (page: Page) =>
  page.getByRole('main').getByRole('link', { name: 'Sign in', exact: true })

const result = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 })
const demoLink = (page: Page) =>
  page.getByRole('link', { name: 'Sign in with the demo account', exact: true })

// The tests' tsconfig has no DOM lib, so browser globals are reached through globalThis.
type Browser = {
  localStorage: object
  sessionStorage: object
  scrollY: number
  document: { documentElement: { scrollWidth: number; clientWidth: number } }
  getSelection: () => object
}

async function open(page: Page) {
  await page.clock.install({ time: T })
  await page.goto('auth/register')
  await page.clock.pauseAt(T + 60_000)
  await expect(heading(page, 'Register')).toBeVisible()
}

// Fills the whole form correctly, except for the given values.
async function fillIn(page: Page, values: Partial<Values> = {}) {
  for (const key of TEXT_FIELDS) await field(page, key).fill(values[key] ?? VALID[key])
  await field(page, 'terms').check()
}

// Enter in the last text field.
const submit = (page: Page) => field(page, 'repeat').press('Enter')

async function register(page: Page, values: Partial<Values> = {}) {
  await fillIn(page, values)
  await submit(page)
  await page.clock.runFor(WAIT)
  await expectRegistered(page)
}

async function expectRegistered(page: Page) {
  await expect(result(page)).toHaveText('Registration complete')
  await expect(demoLink(page)).toBeVisible()
  await expect(form(page)).toHaveCount(0)
}

async function expectBusy(page: Page) {
  await expect(status(page)).toHaveText(BUSY)
  await expect(create(page)).toHaveAttribute('aria-disabled', 'true')
}

// These two retry, but on the paused clock a running request stays, so they fail on it.
async function expectIdle(page: Page) {
  await expect(status(page)).toBeAttached()
  await expect(status(page)).toHaveText('')
  await expect(create(page)).not.toHaveAttribute('aria-disabled', 'true')
}

// The errors of the whole form: every field that is not named has none.
async function expectErrors(page: Page, errors: Partial<Record<Field, string>>) {
  for (const key of FIELDS) {
    const error = errors[key]
    const description = [error, key === 'password' ? RULES : undefined].filter(Boolean).join(' ')
    await expect(field(page, key)).toHaveAccessibleDescription(description)
    if (error) await expect(field(page, key)).toHaveAttribute('aria-invalid', 'true')
    else await expect(field(page, key)).not.toHaveAttribute('aria-invalid', 'true')
  }
}

// After a submit of an invalid form: the errors, focus on the first wrong field and no request,
// neither at once nor later.
async function expectNotSent(page: Page, errors: Partial<Record<Field, string>>, focused: Field) {
  const expectOnlyErrors = async () => {
    await expectErrors(page, errors)
    await expect(field(page, focused)).toBeFocused()
    await expectIdle(page)
  }
  await expectOnlyErrors()
  await page.clock.runFor(WAIT)
  await expect(result(page)).toHaveCount(0)
  await expect(alert(page)).toHaveCount(0)
  await expectOnlyErrors()
}

async function expectEmptyForm(page: Page) {
  await expect(form(page)).toBeVisible()
  await expect(result(page)).toHaveCount(0)
  for (const key of TEXT_FIELDS) await expect(field(page, key)).toHaveValue('')
  await expect(field(page, 'password')).toHaveAttribute('type', 'password')
  await expect(field(page, 'repeat')).toHaveAttribute('type', 'password')
  await expect(field(page, 'terms')).not.toBeChecked()
  await expectErrors(page, {})
  await expectIdle(page)
}

async function leaveTo(page: Page, name: string) {
  await menuLink(page, name).click()
  await expect(heading(page, name)).toBeVisible()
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

async function centreOf(locator: Locator) {
  const { x, y, width, height } = await boxOf(locator)
  return { x: x + width / 2, y: y + height / 2 }
}

async function isOn(point: { x: number; y: number }, locator: Locator) {
  const { x, y, width, height } = await boxOf(locator)
  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height
}

async function hold(page: Page, key: string, times: number) {
  for (let i = 0; i < times; i++) await page.keyboard.down(key)
  await page.keyboard.up(key)
}

test.describe('form', () => {
  test('all fields are required', async ({ page }) => {
    await page.goto('auth/register')
    await expect(page.getByText('All fields are required.', { exact: true })).toBeVisible()
    for (const key of FIELDS) await expect(field(page, key)).toHaveAttribute('required')
  })

  test('autocomplete', async ({ page }) => {
    await page.goto('auth/register')
    await expect(field(page, 'name')).toHaveAttribute('autocomplete', 'name')
    await expect(field(page, 'email')).toHaveAttribute('autocomplete', 'username')
    await expect(field(page, 'email')).toHaveAttribute('type', 'email')
    await expect(field(page, 'password')).toHaveAttribute('autocomplete', 'new-password')
    await expect(field(page, 'repeat')).toHaveAttribute('autocomplete', 'new-password')
  })

  test('each password has its own toggle', async ({ page }) => {
    await page.goto('auth/register')
    const password = field(page, 'password')
    const repeat = field(page, 'repeat')
    await password.fill('Abcdefg1')
    await repeat.fill('Abcdefg2')
    const expectTypes = async (first: string, second: string) => {
      await expect(password).toHaveAttribute('type', first)
      await expect(repeat).toHaveAttribute('type', second)
    }
    await expectTypes('password', 'password')
    await toggle(page).click()
    await expectTypes('text', 'password')
    await toggle(page).click()
    await expectTypes('password', 'password')
    await repeatToggle(page).click()
    await expectTypes('password', 'text')
    await toggle(page).click()
    await expectTypes('text', 'text')
    await expect(password).toHaveValue('Abcdefg1')
    await expect(repeat).toHaveValue('Abcdefg2')
  })

  test('the link under the form opens Login', async ({ page }) => {
    await page.goto('auth/register')
    // No other link on the page may match a menu title, even as a substring.
    for (const title of ['Login', 'Register', 'Request Password', 'Reset Password']) {
      await expect(page.getByRole('link', { name: title })).toHaveCount(1)
    }
    await expect(page.getByText('Already have an account?')).toBeVisible()
    await signInLink(page).click()
    await expect(heading(page, 'Login')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/login$/)
  })
})

test.describe('validation', () => {
  test('every empty field has its error', async ({ page }) => {
    await open(page)
    // Before a submit the only description is the password rules.
    await expectErrors(page, {})
    await expect(page.getByText(RULES, { exact: true })).toBeVisible()

    await submit(page)
    await expectErrors(page, EMPTY)
    await expect(field(page, 'name')).toBeFocused()
    for (const text of Object.values(EMPTY)) {
      await expect(form(page).getByText(text, { exact: true })).toBeVisible()
    }

    // Spaces are not a name, neither while typing nor for the next submit.
    await page.keyboard.type('   ')
    await expect(field(page, 'name')).toHaveValue('   ')
    await expectErrors(page, EMPTY)
    await field(page, 'name').press('Enter')
    await expectErrors(page, EMPTY)
    await expect(field(page, 'name')).toBeFocused()

    // Each error goes when its own field is right, and only that one.
    const left: Partial<Record<Field, string>> = { ...EMPTY }
    await field(page, 'name').fill(VALID.name)
    delete left.name
    await expectErrors(page, left)

    await field(page, 'email').fill('nina')
    await expectErrors(page, { ...left, email: BAD_EMAIL })
    await field(page, 'email').fill(VALID.email)
    delete left.email
    await expectErrors(page, left)

    await field(page, 'password').fill('Abc')
    await expectErrors(page, { ...left, password: TOO_SHORT })
    await field(page, 'password').fill(VALID.password)
    delete left.password
    await expectErrors(page, left)

    await field(page, 'repeat').fill('Abc')
    await expectErrors(page, { ...left, repeat: MISMATCH })
    await field(page, 'repeat').fill(VALID.repeat)
    delete left.repeat
    await expectErrors(page, left)

    await field(page, 'terms').check()
    await expectErrors(page, {})
  })

  // The first invalid field gets the focus, whichever it is.
  for (const { key, value, error } of [
    { key: 'name', value: '  ', error: EMPTY.name },
    { key: 'email', value: 'nina@example', error: BAD_EMAIL },
    { key: 'email', value: 'nina park@example.com', error: BAD_EMAIL },
    { key: 'repeat', value: '', error: EMPTY.repeat },
  ] as const) {
    test(`one wrong field: ${LABELS[key]} "${value}"`, async ({ page }) => {
      await open(page)
      await fillIn(page, { [key]: value })
      await field(page, 'terms').focus()
      await create(page).click()
      await expectNotSent(page, { [key]: error }, key)
    })
  }

  test('one wrong field: the terms', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await field(page, 'terms').uncheck()
    await submit(page)
    await expectNotSent(page, { terms: EMPTY.terms }, 'terms')
    await page.keyboard.press('Space')
    await expect(field(page, 'terms')).toBeChecked()
    await expectErrors(page, {})
  })

  for (const { value, error } of [
    { value: 'Abcdef1', error: TOO_SHORT },
    { value: 'abc', error: TOO_SHORT },
    { value: 'abcdefg1', error: 'Add an uppercase letter.' },
    { value: 'abcdefgh', error: 'Add an uppercase letter.' },
    { value: 'ABCDEFG1', error: 'Add a lowercase letter.' },
    { value: 'ABCDEFGH', error: 'Add a lowercase letter.' },
    { value: 'Abcdefgh', error: 'Add a number.' },
  ]) {
    test(`password rules: ${value}`, async ({ page }) => {
      await open(page)
      await fillIn(page, { password: value, repeat: value })
      await submit(page)
      await expectNotSent(page, { password: error }, 'password')

      await field(page, 'repeat').fill(VALID.password)
      await field(page, 'password').fill(VALID.password)
      await expectErrors(page, {})
    })
  }

  for (const { name, value } of [
    { name: 'the shortest right one', value: 'Abcdefg1' },
    { name: 'letters outside A-Z', value: 'ÜÜÜÜÜÜß1' },
    { name: 'spaces count', value: ' Abcde1 ' },
  ]) {
    test(`password rules: accepted, ${name}`, async ({ page }) => {
      await open(page)
      await register(page, { password: value, repeat: value })
    })
  }

  test('the repeat follows the password', async ({ page }) => {
    await open(page)
    await fillIn(page, { password: 'Abcdefg2', repeat: 'Abcdefg1' })
    await submit(page)
    await expectNotSent(page, { repeat: MISMATCH }, 'repeat')

    // Corrected in the first password only.
    await field(page, 'password').press('End')
    await page.keyboard.press('Backspace')
    await expectErrors(page, { repeat: MISMATCH })
    await page.keyboard.type('1')
    await expect(field(page, 'password')).toHaveValue('Abcdefg1')
    await expectErrors(page, {})
    await expect(field(page, 'repeat')).toHaveValue('Abcdefg1')

    await submit(page)
    await page.clock.runFor(WAIT)
    await expectRegistered(page)
  })

  test('a space after the password is a difference', async ({ page }) => {
    await open(page)
    await fillIn(page, { repeat: `${VALID.password} ` })
    await submit(page)
    await expectNotSent(page, { repeat: MISMATCH }, 'repeat')
  })

  test('letter case is a difference', async ({ page }) => {
    await open(page)
    await fillIn(page, { repeat: VALID.password.toLowerCase() })
    await submit(page)
    await expectNotSent(page, { repeat: MISMATCH }, 'repeat')
  })

  test('a corrected field shows an error again only after the next submit', async ({ page }) => {
    await open(page)
    await submit(page)
    await expectErrors(page, EMPTY)
    await fillIn(page)
    await expectErrors(page, {})

    await field(page, 'name').fill('')
    await field(page, 'email').fill('nina')
    await field(page, 'password').fill('abc')
    await field(page, 'terms').uncheck()
    await page.clock.runFor(WAIT)
    await expectErrors(page, {})

    await submit(page)
    await expectErrors(page, {
      name: EMPTY.name,
      email: BAD_EMAIL,
      password: TOO_SHORT,
      repeat: MISMATCH,
      terms: EMPTY.terms,
    })
  })

  test('no error before a submit', async ({ page }) => {
    await open(page)
    await field(page, 'name').focus()
    await page.keyboard.type(' ')
    await page.keyboard.press('Tab')
    await expect(field(page, 'email')).toBeFocused()
    await page.keyboard.type('nina')
    await page.keyboard.press('Tab')
    await expect(field(page, 'password')).toBeFocused()
    await page.keyboard.type('abc')
    await page.keyboard.press('Tab')
    await expect(toggle(page)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(field(page, 'repeat')).toBeFocused()
    await page.keyboard.type('x')
    await page.keyboard.press('Tab')
    await expect(repeatToggle(page)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(field(page, 'terms')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(create(page)).toBeFocused()
    await page.clock.runFor(WAIT)
    await expectErrors(page, {})
  })

  test('an invalid form is not sent', async ({ page }) => {
    await open(page)
    await submit(page)
    await expectNotSent(page, EMPTY, 'name')
  })

  test('one click submits from an invalid field', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await field(page, 'email').fill('nina')
    await expect(field(page, 'email')).toBeFocused()
    // Focus stays in the invalid field until the mouse goes down, near the button's top edge: an
    // error shown on blur would push the button about 20 px down, away from the pointer. click()
    // would hit the middle and could still find the button there.
    const { x, y, width } = await boxOf(create(page))
    await page.mouse.move(x + width / 2, y + 6)
    await page.mouse.down()
    await page.mouse.up()
    await expectErrors(page, { email: BAD_EMAIL })
    await expect(field(page, 'email')).toBeFocused()
    expect(await scrollY(page)).toBe(0)
  })
})

test.describe('request', () => {
  test('the button keeps focus and is only aria-disabled', async ({ page }) => {
    await open(page)
    await fillIn(page, { email: TAKEN_EMAIL })
    await create(page).click()
    await page.clock.runFor(100)
    await expectBusy(page)
    await expect(create(page)).toBeFocused()
    await expect(create(page)).not.toHaveAttribute('disabled')

    await page.clock.runFor(REQUEST - 100)
    await expectErrors(page, { email: TAKEN })
    await expectIdle(page)
  })

  test('the page does not move when the request starts', async ({ page }) => {
    await open(page)
    await fillIn(page)
    const before = await boxOf(signInLink(page))
    await submit(page)
    await expectBusy(page)
    expect(await boxOf(signInLink(page))).toEqual(before)
  })

  test('nothing can be changed during the request', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await submit(page)
    await expectBusy(page)

    // The keyboard and page.mouse: fill(), check() and click() would wait for the request to end.
    for (const key of TEXT_FIELDS) {
      await field(page, key).focus()
      await page.keyboard.type('x')
      await expect(field(page, key)).toHaveValue(VALID[key])
      await page.keyboard.press('Backspace')
      await expect(field(page, key)).toHaveValue(VALID[key])
    }
    await field(page, 'terms').focus()
    await page.keyboard.press('Space')
    await expect(field(page, 'terms')).toBeChecked()
    const { x, y } = await centreOf(field(page, 'terms'))
    await page.mouse.click(x, y)
    await expect(field(page, 'terms')).toBeChecked()

    await expectBusy(page)
    await page.clock.runFor(REQUEST)
    await expectRegistered(page)
    await expect(result(page)).toBeFocused()
  })

  for (const way of ['Enter', 'a click'] as const) {
    // Submits again at 500 ms and stops at 799 ms, still busy.
    const submitTwice = async (page: Page) => {
      await submit(page)
      await page.clock.runFor(500)
      await expectBusy(page)
      if (way === 'Enter') {
        await page.keyboard.press('Enter')
      } else {
        const { x, y } = await centreOf(create(page))
        await page.mouse.click(x, y)
      }
      await page.clock.runFor(REQUEST - 500 - 1)
      await expectBusy(page)
    }

    test(`one request at a time: ${way}`, async ({ page }) => {
      await open(page)
      await fillIn(page)
      await submitTwice(page)
      await page.clock.runFor(1)
      await expectRegistered(page)
      await expect(result(page)).toBeFocused()
    })

    test(`one request at a time: ${way}, taken email`, async ({ page }) => {
      await open(page)
      await fillIn(page, { email: TAKEN_EMAIL })
      await submitTwice(page)
      await page.clock.runFor(1)
      await expectErrors(page, { email: TAKEN })
      await expect(field(page, 'email')).toBeFocused()
      await expectIdle(page)

      // A second request would answer now, and take focus back to "Email".
      await page.keyboard.press('Tab')
      await expect(field(page, 'password')).toBeFocused()
      await page.clock.runFor(2000)
      await expect(field(page, 'password')).toBeFocused()
      await expectErrors(page, { email: TAKEN })
    })
  }

  for (const { answer, email } of [
    { answer: 'registered', email: VALID.email },
    { answer: 'taken email', email: TAKEN_EMAIL },
  ]) {
    const expectAnswer = async (page: Page) => {
      if (email === TAKEN_EMAIL) await expectErrors(page, { email: TAKEN })
      else await expectRegistered(page)
    }

    for (const place of ['header', 'menu'] as const) {
      test(`focus elsewhere is not moved: ${answer}, ${place}`, async ({ page }) => {
        const control = place === 'header' ? colorScheme(page) : menuLink(page, 'Login')
        await open(page)
        await fillIn(page, { email })
        await submit(page)
        await expectBusy(page)
        await control.focus()
        await page.clock.runFor(WAIT)
        await expectAnswer(page)
        await page.clock.runFor(WAIT)
        await expect(control).toBeFocused()
      })
    }

    test(`focus on nothing moves to the answer: ${answer}`, async ({ page }) => {
      await open(page)
      await fillIn(page, { email })
      await submit(page)
      await expectBusy(page)
      await heading(page, 'Register').click()
      // CSS: body has no role. It is the active element when nothing has focus.
      await expect(page.locator('body')).toBeFocused()
      await page.clock.runFor(WAIT)
      await expectAnswer(page)
      await expect(email === TAKEN_EMAIL ? field(page, 'email') : result(page)).toBeFocused()
    })
  }
})

test.describe('taken email', () => {
  // Leaves the form with the error of a taken email.
  async function openTaken(page: Page) {
    await open(page)
    await fillIn(page, { email: TAKEN_EMAIL })
    await submit(page)
    await page.clock.runFor(REQUEST)
    await expectErrors(page, { email: TAKEN })
    await expectIdle(page)
  }

  test('a taken email is found only by the request', async ({ page }) => {
    const typed = 'MIA.Hart@Example.com'
    await open(page)
    await fillIn(page, { email: typed })
    await submit(page)
    await page.clock.runFor(REQUEST - 1)
    await expectBusy(page)
    await expectErrors(page, {})

    const expectTaken = async () => {
      await expectErrors(page, { email: TAKEN })
      await expect(field(page, 'email')).toBeFocused()
      await expectIdle(page)
      await expect(result(page)).toHaveCount(0)
    }
    await page.clock.runFor(1)
    await expectTaken()
    for (const key of TEXT_FIELDS) {
      await expect(field(page, key)).toHaveValue(key === 'email' ? typed : VALID[key])
    }
    await expect(field(page, 'terms')).toBeChecked()

    // The same email again: no request.
    await submit(page)
    await expectTaken()
    await page.clock.runFor(WAIT)
    await expectTaken()

    await field(page, 'email').fill(VALID.email)
    await expectErrors(page, {})
    await submit(page)
    await expectBusy(page)
    await page.clock.runFor(WAIT)
    await expectRegistered(page)
  })

  test('a taken email typed again is sent again', async ({ page }) => {
    await openTaken(page)
    await field(page, 'email').press('End')
    await page.keyboard.type('x')
    await expectErrors(page, {})
    await page.keyboard.press('Backspace')
    await expect(field(page, 'email')).toHaveValue(TAKEN_EMAIL)
    await expectErrors(page, {})

    await submit(page)
    await expectBusy(page)
    await page.clock.runFor(REQUEST)
    await expectErrors(page, { email: TAKEN })
    await expect(field(page, 'email')).toBeFocused()
  })

  for (const { key, first } of [
    { key: 'name', first: 'name' },
    { key: 'repeat', first: 'email' },
  ] as const) {
    test(`a taken email and an empty "${LABELS[key]}"`, async ({ page }) => {
      await openTaken(page)
      await field(page, key).fill('')
      await field(page, key).press('Enter')
      await expectErrors(page, { email: TAKEN, [key]: EMPTY[key] })
      await expect(field(page, first)).toBeFocused()
      await expectIdle(page)

      await page.clock.runFor(WAIT)
      await expectErrors(page, { email: TAKEN, [key]: EMPTY[key] })
      await expect(field(page, first)).toBeFocused()

      await field(page, key).fill(VALID[key])
      await expectErrors(page, { email: TAKEN })
    })
  }
})

test.describe('success', () => {
  test('success says that nothing was saved', async ({ page }) => {
    await open(page)
    await fillIn(page)
    await submit(page)
    await page.clock.runFor(REQUEST - 1)
    await expectBusy(page)
    await expect(result(page)).toHaveCount(0)
    await page.clock.runFor(1)
    await expectRegistered(page)
    await expect(result(page)).toBeFocused()
    await expect(heading(page, 'Register')).toBeVisible()
    await expect(page.getByRole('main').getByText(NOT_SAVED, { exact: true })).toBeVisible()
    await expect(signInLink(page)).toHaveCount(0)
    expect(await storages(page)).not.toContain(VALID.email)
    await expect(page.getByRole('link', { name: 'Login' })).toHaveCount(1)

    await demoLink(page).click()
    await expect(heading(page, 'Login')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/login$/)
    await page.getByRole('textbox', { name: 'Email' }).fill(VALID.email)
    await page.getByRole('textbox', { name: 'Password' }).fill(VALID.password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.clock.runFor(WAIT)
    await expect(alert(page)).toHaveText('The email or the password is wrong.')
  })

  test('starts again after leaving the page', async ({ page }) => {
    await open(page)
    await register(page)
    await leaveTo(page, 'Login')
    await leaveTo(page, 'Register')
    await expectEmptyForm(page)
  })
})

test.describe('privacy', () => {
  // Written nowhere else in the app.
  const SECRET = 'Quokka-Lantern-73'

  for (const { answer, email } of [
    { answer: 'registered', email: VALID.email },
    { answer: 'taken email', email: TAKEN_EMAIL },
  ]) {
    test(`the password is kept nowhere: ${answer}`, async ({ page, context }) => {
      const output: Promise<string>[] = []
      page.on('console', (message) => {
        // The arguments too: text() doesn't always show what is inside an object.
        const values = message.args().map((arg) => arg.jsonValue().catch(() => ''))
        output.push(Promise.all(values).then((v) => message.text() + JSON.stringify(v)))
      })
      const urls: string[] = []
      page.on('request', (request) => urls.push(request.url() + (request.postData() ?? '')))

      await open(page)
      await fillIn(page, { email, password: SECRET, repeat: SECRET })
      await submit(page)
      await expectBusy(page)
      expect(await storages(page)).not.toContain(SECRET)

      await page.clock.runFor(WAIT)
      if (email === TAKEN_EMAIL) {
        await expectErrors(page, { email: TAKEN })
        await expect(page.getByRole('main')).not.toContainText(SECRET)
      } else {
        await expectRegistered(page)
        expect(await page.content()).not.toContain(SECRET)
      }
      expect(await storages(page)).not.toContain(SECRET)
      expect(JSON.stringify(await context.cookies())).not.toContain(SECRET)
      expect(page.url()).not.toContain(SECRET)
      expect(urls.join('\n')).not.toContain(SECRET)
      expect((await Promise.all(output)).join('\n')).not.toContain(SECRET)
    })
  }
})

test.describe('held keys', () => {
  test('a held key switches a toggle once', async ({ page }) => {
    await open(page)
    for (const [key, button] of [
      ['password', toggle(page)],
      ['repeat', repeatToggle(page)],
    ] as const) {
      await field(page, key).fill(VALID.password)
      await button.focus()
      // An even number: a page that counts each press would end where it began.
      await hold(page, 'Enter', 4)
      await expect(field(page, key)).toHaveAttribute('type', 'text')
      await hold(page, 'Space', 4)
      await expect(field(page, key)).toHaveAttribute('type', 'password')
      await expect(button).toBeFocused()
    }
  })

  test('a held key still types in a text field', async ({ page }) => {
    await open(page)
    await field(page, 'name').focus()
    await hold(page, 'Space', 3)
    await expect(field(page, 'name')).toHaveValue('   ')
    await hold(page, 'a', 3)
    await expect(field(page, 'name')).toHaveValue('   aaa')
  })
})

// The errors of the first click push "Create account" down, so the second click lands on something
// else. Where it lands decides what the test proves, and it depends on the layout: on the button it
// would submit again, and on the field that should have focus, or its label, focus would end up
// right by itself. So each test checks that place before the focus, and says so if it has moved.
test.describe('double-click', () => {
  // Returns the point of both clicks.
  async function doubleClickMiddle(page: Page, focused: Field) {
    const point = await centreOf(create(page))
    await create(page).dblclick()
    // The button has moved only when the errors are there.
    await expect(field(page, focused)).toHaveAttribute('aria-invalid', 'true')
    await expectIdle(page)
    await page.clock.runFor(WAIT)
    expect(await scrollY(page)).toBe(0)
    return point
  }

  async function doubleClickCreate(page: Page, focused: Field) {
    const point = await doubleClickMiddle(page, focused)
    for (const { name, locator } of [
      { name: '"Create account"', locator: create(page) },
      { name: `the "${LABELS[focused]}" input`, locator: field(page, focused) },
      { name: `the label "${LABELS[focused]}"`, locator: label(page, focused) },
    ]) {
      expect(
        await isOn(point, locator),
        `the layout has changed: the second click lands on ${name}, so this test proves nothing`,
      ).toBe(false)
    }
  }

  for (const width of [1280, 390, 320]) {
    test.describe(`${width} px wide`, () => {
      test.use({ viewport: { width, height: 720 } })

      test(`a double-click on the submit button counts once: empty form, ${width} px`, async ({
        page,
      }) => {
        await open(page)
        await doubleClickCreate(page, 'name')
        await expectErrors(page, EMPTY)
        await expect(field(page, 'name')).toBeFocused()
        await expect(field(page, 'terms')).not.toBeChecked()
        await expectIdle(page)
      })
    })
  }

  test('a double-click on the submit button counts once: only "Repeat password" is wrong', async ({
    page,
  }) => {
    await open(page)
    await fillIn(page, { repeat: '' })
    await doubleClickCreate(page, 'repeat')
    await expectErrors(page, { repeat: EMPTY.repeat })
    await expect(field(page, 'repeat')).toBeFocused()
    await expect(field(page, 'terms')).toBeChecked()
    await expectIdle(page)
  })

  // With only some errors, the terms are under the pointer at the second click. A page that stops
  // only the second press, and not the second click, switches them.
  for (const { width, accepted } of [
    { width: 390, accepted: false },
    { width: 320, accepted: true },
  ]) {
    test.describe(`${width} px wide, on the terms`, () => {
      test.use({ viewport: { width, height: 720 } })

      const state = accepted ? 'accepted' : 'not accepted'
      test(`a double-click on the submit button counts once: terms stay ${state}, ${width} px`, async ({
        page,
      }) => {
        await open(page)
        await fillIn(page, { name: '', email: '' })
        await field(page, 'terms').setChecked(accepted)
        const point = await doubleClickMiddle(page, 'name')

        // Before the check of the place: switching the terms removes their error, and with it a part
        // of the label's width.
        await expect(field(page, 'terms')).toBeChecked({ checked: accepted })
        expect(
          (await isOn(point, field(page, 'terms'))) || (await isOn(point, label(page, 'terms'))),
          'the layout has changed: the second click misses the terms and their label, so this test proves nothing',
        ).toBe(true)

        await expectErrors(page, {
          name: EMPTY.name,
          email: EMPTY.email,
          ...(accepted ? {} : { terms: EMPTY.terms }),
        })
        await expect(field(page, 'name')).toBeFocused()
        await expectIdle(page)
      })
    })
  }

  test('a double-click selects a word in "Full name"', async ({ page }) => {
    const expectSelects = async () => {
      await field(page, 'name').fill('Nina Park')
      expect(await selection(page)).toBe('')
      await field(page, 'name').dblclick({ position: { x: 20, y: 18 } })
      await expect.poll(() => selection(page)).toBe('Nina')
    }
    await open(page)
    await expectSelects()

    // Also after a double-click that the page has stopped.
    await field(page, 'name').fill('')
    await create(page).dblclick()
    await expectErrors(page, EMPTY)
    await expectSelects()
  })
})

test.describe('repeated clicks', () => {
  // Only in a low window does the result's link appear where a part of "Create account" was, so that
  // a user who keeps clicking there would open it.
  test.use({ viewport: { width: 1280, height: 370 } })

  // Returns the place of "Create account", ready to be clicked. The keyboard brings it into view, so
  // the page is scrolled while the form is shown.
  async function fillAndReachCreate(page: Page) {
    await fillIn(page)
    await expect(field(page, 'terms')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(create(page)).toBeFocused()
    await expect(create(page)).toBeInViewport({ ratio: 1 })
    return boxOf(create(page))
  }

  test('repeated clicks on "Create account" don\'t open the link of the result', async ({
    page,
  }) => {
    // First pass: where the button is, and where the result's link comes. It depends on the font, so
    // no fixed point suits all.
    await open(page)
    const button = await fillAndReachCreate(page)
    await page.keyboard.press('Enter')
    await expectBusy(page)
    await page.clock.runFor(WAIT)
    await expectRegistered(page)
    await expect(result(page)).toBeFocused()
    const link = await boxOf(demoLink(page))
    expect(await scrollY(page), 'scrollY after the result, first pass').toBe(0)

    const left = Math.max(button.x, link.x)
    const right = Math.min(button.x + button.width, link.x + link.width)
    const top = Math.max(button.y, link.y)
    const bottom = Math.min(button.y + button.height, link.y + link.height)
    // At least 4 px each way, so that the middle is 2 px or more inside both boxes and rounding of
    // the positions can't put the click beside one of them.
    expect(
      Math.min(right - left, bottom - top),
      `the layout has changed: "Create account" ${JSON.stringify(button)} and "Sign in with the demo account" ${JSON.stringify(link)} share no usable area, so this test proves nothing`,
    ).toBeGreaterThanOrEqual(4)
    const point = { x: (left + right) / 2, y: (top + bottom) / 2 }

    // Second pass, on a new form.
    await page.reload()
    await page.clock.pauseAt(T + 120_000)
    await expectEmptyForm(page)
    expect(
      await fillAndReachCreate(page),
      '"Create account" is not where it was before the reload, so the point is wrong',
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
    await expectRegistered(page)
    await expect(result(page)).toBeFocused()

    const linkNow = await boxOf(demoLink(page))
    const scrolled = await scrollY(page)
    expect(
      (await isOn(point, demoLink(page))) && scrolled === 0,
      `the layout has changed: the next click at ${JSON.stringify(point)} misses "Sign in with the demo account" ${JSON.stringify(linkNow)}, or the page has scrolled (scrollY ${scrolled}), so this test proves nothing`,
    ).toBe(true)

    await click(4)
    await page.clock.runFor(WAIT)
    await expect(page).toHaveURL(/\/auth\/register$/)
    await expect(heading(page, 'Register')).toBeVisible()
    await expectRegistered(page)
    await expect(result(page)).toBeFocused()

    // A new click at the same point does open the link.
    await click(1)
    await expect(heading(page, 'Login')).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/login$/)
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
      field(page, 'name'),
      field(page, 'email'),
      field(page, 'password'),
      toggle(page),
      field(page, 'repeat'),
      repeatToggle(page),
      field(page, 'terms'),
      create(page),
      signInLink(page),
    ]
    await beforePage.focus()
    await walk('Tab', controls)
    await walk('Shift+Tab', controls.toReversed().slice(1))
    await page.keyboard.press('Shift+Tab')
    await expect(beforePage).toBeFocused()

    await register(page)
    await expect(result(page)).toBeFocused()
    await walk('Tab', [demoLink(page)])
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
      await expectErrors(page, EMPTY)
      await expectFits()

      await fillIn(page, {
        name: 'n'.repeat(300),
        email: 'm'.repeat(300),
        password: 'p'.repeat(300),
        repeat: 'r'.repeat(300),
      })
      await submit(page)
      await expectErrors(page, {
        email: BAD_EMAIL,
        password: 'Add an uppercase letter.',
        repeat: MISMATCH,
      })
      await expectFits()

      await register(page)
      await expectFits()
    })
  })
}
