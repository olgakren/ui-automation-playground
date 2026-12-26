import { expect, test, type Locator, type Page } from '@playwright/test'

const DEVICES = [
  { name: 'Ceiling light', on: true },
  { name: 'Fan', on: false },
  { name: 'Coffee maker', on: false },
  { name: 'Garden sprinkler', on: true },
]
const CONTACTS = [
  ['Mia Hart', 'Neighbour', 'mia.hart@example.com'],
  ['Oscar Brook', 'Electrician', 'oscar.brook@example.com'],
  ['Clara Moss', 'Plumber', 'clara.moss@example.com'],
  ['Theo Banks', 'Gardener', 'theo.banks@example.com'],
  ['Iris Vale', 'Cleaner', 'iris.vale@example.com'],
]
// The automatic events, in the order in which the page repeats them.
const SEQUENCE = [
  'Motion in the hallway',
  'Front door opened',
  'Front door closed',
  'Washing machine finished',
  'Doorbell rang',
  'Window in the kitchen opened',
  'Window in the kitchen closed',
]
const RUNNING = 'A new event every 5 seconds. The log keeps the last 50.'
const PAUSED = 'Paused: no automatic events. The log keeps the last 50.'
const NO_EVENTS = 'No events yet'
const NO_MATCH = 'No matching events'

const T = Date.parse('2026-12-24T10:00:00Z')
// The interval written on the page, and the margin for everything without a written time (rule 8).
const INTERVAL = 5000
const WAIT = 1000
const MIN = 16
const MAX = 28

const main = (page: Page) => page.getByRole('main')
const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' })
const devices = (page: Page) => page.getByRole('list', { name: 'Devices', exact: true })
const deviceSwitch = (page: Page, name: string) =>
  devices(page).getByRole('switch', { name, exact: true })
const device = (page: Page, name: string) =>
  devices(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('switch', { name, exact: true }) })
const slider = (page: Page) => page.getByRole('slider', { name: 'Temperature', exact: true })
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true })
const panel = (page: Page, name: string) => page.getByRole('tabpanel', { name, exact: true })
const search = (page: Page) => page.getByRole('textbox', { name: 'Search events', exact: true })
const pauseButton = (page: Page, name: 'Pause' | 'Resume') =>
  page.getByRole('button', { name, exact: true })
const eventList = (page: Page) => page.getByRole('list', { name: 'Events', exact: true })
const events = (page: Page) => eventList(page).getByRole('listitem')
const count = (page: Page) => panel(page, 'Event log').getByText(/^\d+( of \d+)? events?$/)

const eventsText = (n: number) => `${n} ${n === 1 ? 'event' : 'events'}`
const automatic = (index: number) => SEQUENCE[index % SEQUENCE.length]
// The next automatic events after `done` earlier ones, newest first, as the log shows them.
const nextAutomatic = (done: number, amount: number) =>
  Array.from({ length: amount }, (_, i) => automatic(done + i)).reverse()

async function box(locator: Locator) {
  const result = await locator.boundingBox()
  if (!result) throw new Error('the element has no bounding box')
  return result
}

// The whole log, newest first. Every event of these tests happens from 10:01 to 10:09 UTC, which is
// 15:31 to 15:39 in Asia/Kolkata.
async function expectEvents(page: Page, texts: string[]) {
  await expect(events(page)).toHaveText(
    texts.map((text) => new RegExp(`^15:3\\d:\\d\\d\\s*${text}$`)),
  )
}

// Without a search: the list and the count.
async function expectLog(page: Page, texts: string[]) {
  await expectEvents(page, texts)
  await expect(count(page)).toHaveText(eventsText(texts.length))
}

async function openOnPausedClock(page: Page) {
  await page.clock.install({ time: T })
  await page.goto('./')
  await expect(h1(page)).toHaveText('Dashboard')
  await page.clock.pauseAt(T + 60_000)
}

// Opens the log and stops the automatic events. The jump of `pauseAt` can fire the page's timer, so
// the log may already hold events: they are returned, newest first, and the tests count from there.
// All of them are automatic, so their number is also the place in the sequence.
async function openPaused(page: Page) {
  await openOnPausedClock(page)
  await tab(page, 'Event log').click()
  await pauseButton(page, 'Pause').click()
  await expect(pauseButton(page, 'Resume')).toBeVisible()
  const before = (await events(page).allTextContents()).map((text) =>
    text.replace(/^\d\d:\d\d:\d\d\s*/, ''),
  )
  expect(before).toEqual(nextAutomatic(0, before.length))
  await expectLog(page, before)
  return before
}

async function resume(page: Page) {
  await pauseButton(page, 'Resume').click()
  await expect(pauseButton(page, 'Pause')).toBeVisible()
}

async function pause(page: Page) {
  await pauseButton(page, 'Pause').click()
  await expect(pauseButton(page, 'Resume')).toBeVisible()
}

// Every device at once, so a change of the wrong one is noticed.
async function expectDevices(page: Page, changed: Record<string, boolean> = {}) {
  await expect(devices(page).getByRole('listitem')).toHaveCount(DEVICES.length)
  for (const { name, on } of DEVICES) {
    const checked = changed[name] ?? on
    await expect(deviceSwitch(page, name)).toBeChecked({ checked })
    await expect(device(page, name).getByText(/^(On|Off)$/)).toHaveText(checked ? 'On' : 'Off')
  }
}

async function expectTemperature(page: Page, value: number) {
  // Exact: "Temperature set to 24 °C" in the log contains the value too.
  await expect(main(page).getByText(/^\d+ °C$/)).toHaveText(`${value} °C`)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(value))
  await expect(slider(page)).toHaveAttribute('aria-valuetext', `${value} °C`)
}

const temperatureEvent = (value: number) => `Temperature set to ${value} °C`

// XPath: the track has no role, label or text. It is the parent of the thumb, and as wide as the
// way of the thumb's centre.
const track = (page: Page) => slider(page).locator('xpath=..')

async function pointOnTrack(page: Page, value: number) {
  const { x, y, width, height } = await box(track(page))
  return { x: x + (width * (value - MIN)) / (MAX - MIN), y: y + height / 2 }
}

async function movePointerTo(page: Page, value: number) {
  const { x, y } = await pointOnTrack(page, value)
  await page.mouse.move(x, y)
  // Mantine moves the slider in an animation frame, which the paused clock runs only here.
  await page.clock.runFor(20)
}

async function release(page: Page) {
  await page.mouse.up()
  await page.clock.runFor(WAIT)
}

async function drag(page: Page, from: number, to: number[]) {
  await movePointerTo(page, from)
  await page.mouse.down()
  for (const value of to) {
    await movePointerTo(page, value)
    await expectTemperature(page, value)
  }
  await release(page)
}

// The tests are compiled without the DOM types.
type El = { scrollWidth: number; closest: (selector: string) => { outerHTML: string } | null }

const documentWidth = (page: Page) =>
  page.evaluate(
    () =>
      (globalThis as unknown as { document: { documentElement: El } }).document.documentElement
        .scrollWidth,
  )

test.use({ timezoneId: 'Asia/Kolkata', viewport: { width: 1280, height: 1000 } })

test.describe('page', () => {
  // On the running clock: the empty log is checked in "resets after leaving the page".
  test('starts', async ({ page }) => {
    await page.goto('./')
    await expect(h1(page)).toHaveText('Dashboard')
    await expect(main(page).getByRole('heading', { level: 2 })).toHaveText([
      'Devices',
      'Temperature',
    ])
    await expect(devices(page).getByRole('listitem')).toContainText(DEVICES.map((d) => d.name))
    await expectDevices(page)
    await expectTemperature(page, 21)
    await expect(slider(page)).toHaveAttribute('aria-valuemin', String(MIN))
    await expect(slider(page)).toHaveAttribute('aria-valuemax', String(MAX))

    await expect(page.getByRole('tab')).toHaveText(['Contacts', 'Event log'])
    await expect(tab(page, 'Contacts')).toHaveAttribute('aria-selected', 'true')
    await expect(tab(page, 'Event log')).toHaveAttribute('aria-selected', 'false')
    const contacts = panel(page, 'Contacts').getByRole('list', { name: 'Contacts', exact: true })
    await expect(contacts.getByRole('listitem')).toHaveCount(CONTACTS.length)
    for (const [i, contact] of CONTACTS.entries()) {
      await expect(contacts.getByRole('listitem').nth(i).getByRole('paragraph')).toHaveText(contact)
    }
    await expect(panel(page, 'Contacts').getByRole('link', { includeHidden: true })).toHaveCount(0)
  })

  test('narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 1000 })
    const before = await openPaused(page)
    const expectFits = () => expect.poll(() => documentWidth(page)).toBeLessThanOrEqual(390)
    await expectFits()

    await deviceSwitch(page, 'Fan').click()
    await expectDevices(page, { Fan: true })
    await drag(page, 21, [24, 26])
    const own = [temperatureEvent(26), 'Fan turned on', ...before]
    await expectLog(page, own)

    await resume(page)
    await page.clock.runFor(SEQUENCE.length * INTERVAL)
    const all = [...nextAutomatic(before.length, SEQUENCE.length), ...own]
    await expectLog(page, all)
    await expectFits()

    await search(page).fill('w'.repeat(300))
    await expect(count(page)).toHaveText(`0 of ${eventsText(all.length)}`)
    await expectFits()

    await tab(page, 'Contacts').click()
    await expect(panel(page, 'Contacts')).toBeVisible()
    await expectFits()
  })

  test('resets after leaving the page', async ({ page }) => {
    const before = await openPaused(page)
    await deviceSwitch(page, 'Fan').click()
    await slider(page).press('ArrowRight')
    await expectTemperature(page, 22)
    await expectLog(page, [temperatureEvent(22), 'Fan turned on', ...before])
    await search(page).fill('fan')
    await expect(count(page)).toHaveText(`1 of ${eventsText(before.length + 2)}`)

    await menu(page).getByRole('button', { name: 'Forms', exact: true }).click()
    await page.clock.runFor(WAIT)
    await menu(page).getByRole('link', { name: 'Form Layouts', exact: true }).click()
    await expect(h1(page)).toHaveText('Form Layouts')
    await page.clock.runFor(20_000)
    await menu(page).getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(h1(page)).toHaveText('Dashboard')

    await expectDevices(page)
    await expectTemperature(page, 21)
    await expect(tab(page, 'Contacts')).toHaveAttribute('aria-selected', 'true')
    await expect(panel(page, 'Contacts')).toBeVisible()
    await tab(page, 'Event log').click()
    await expect(search(page)).toHaveValue('')
    await expect(pauseButton(page, 'Pause')).toBeVisible()
    const log = panel(page, 'Event log')
    await expect(log.getByText(RUNNING, { exact: true })).toBeVisible()
    await expect(count(page)).toHaveText('0 events')
    await expect(log.getByText(NO_EVENTS, { exact: true })).toBeVisible()
    await expect(events(page)).toHaveCount(0)

    // An empty log says so also during a search.
    await search(page).fill('door')
    await expect(count(page)).toHaveText('0 of 0 events')
    await expect(log.getByText(NO_EVENTS, { exact: true })).toBeVisible()
    await expect(log.getByText(NO_MATCH, { exact: true })).toHaveCount(0)
    await search(page).fill('')
    await expect(count(page)).toHaveText('0 events')

    // No clock has run since the page opened again, so its first interval is measured from zero.
    await page.clock.runFor(INTERVAL - 100)
    await expect(count(page)).toHaveText('0 events')
    await expect(events(page)).toHaveCount(0)
    await page.clock.runFor(100)
    await expect(count(page)).toHaveText('1 event')
    await expectEvents(page, [SEQUENCE[0]])
    await expect(log.getByText(NO_EVENTS, { exact: true })).toHaveCount(0)

    await search(page).fill('door')
    await expect(count(page)).toHaveText('0 of 1 event')
    await expect(log.getByText(NO_MATCH, { exact: true })).toBeVisible()
    await expect(log.getByText(NO_EVENTS, { exact: true })).toHaveCount(0)
  })
})

test.describe('low window', () => {
  test.use({ viewport: { width: 1280, height: 260 } })

  test('focus is not under the header', async ({ page }) => {
    await openPaused(page)
    const header = await box(page.getByRole('banner'))
    const headerBottom = header.y + header.height
    expect(headerBottom).toBeGreaterThanOrEqual(60)

    const stops = [
      { name: 'Search events', control: search(page), seen: search(page) },
      { name: 'Event log', control: tab(page, 'Event log'), seen: tab(page, 'Event log') },
      { name: 'Temperature', control: slider(page), seen: slider(page) },
      ...DEVICES.toReversed().map(({ name }) => ({
        name,
        control: deviceSwitch(page, name),
        // CSS: what a user sees of a switch is its track, which is aria-hidden and has no text. The
        // input itself is invisible.
        seen: device(page, name).locator('label > [aria-hidden="true"]'),
      })),
    ]
    await pauseButton(page, 'Resume').focus()
    for (const { name, control, seen } of stops) {
      await page.keyboard.press('Shift+Tab')
      await page.clock.runFor(WAIT)
      await expect(control).toBeFocused()
      const { y, height } = await box(seen)
      expect(y, `top of ${name}`).toBeGreaterThanOrEqual(headerBottom)
      expect(y + height, `bottom of ${name}`).toBeLessThanOrEqual(260)
    }
  })
})

test.describe('devices', () => {
  test('switches a device', async ({ page }) => {
    let log = await openPaused(page)
    for (const { name, on } of DEVICES) {
      for (const checked of [!on, on]) {
        await deviceSwitch(page, name).click()
        await expectDevices(page, { [name]: checked })
        await expect(deviceSwitch(page, name)).toBeFocused()
        log = [`${name} turned ${checked ? 'on' : 'off'}`, ...log]
        await expectLog(page, log)
      }
    }

    for (const checked of [true, false]) {
      await deviceSwitch(page, 'Fan').focus()
      await page.keyboard.press('Space')
      await expectDevices(page, { Fan: checked })
      await expect(deviceSwitch(page, 'Fan')).toBeFocused()
      log = [`Fan turned ${checked ? 'on' : 'off'}`, ...log]
      await expectLog(page, log)
    }
  })

  test('a click on the label switches a device', async ({ page }) => {
    let log = await openPaused(page)
    for (const { name, on } of DEVICES) {
      for (const checked of [!on, on]) {
        await page.getByText(name, { exact: true }).click()
        await expectDevices(page, { [name]: checked })
        log = [`${name} turned ${checked ? 'on' : 'off'}`, ...log]
        await expectLog(page, log)
      }
    }

    // By role: check() and uncheck() click the switch itself and look at its state.
    await page.getByRole('switch', { name: 'Fan', exact: true }).check()
    await expectDevices(page, { Fan: true })
    await page.getByRole('switch', { name: 'Fan', exact: true }).uncheck()
    await expectDevices(page)
    await expectLog(page, ['Fan turned off', 'Fan turned on', ...log])
  })

  test('a double-click on a switch', async ({ page }) => {
    const before = await openPaused(page)
    const fan = deviceSwitch(page, 'Fan')
    await fan.dblclick()
    await page.clock.runFor(WAIT)
    const afterDoubleClick = ['Fan turned off', 'Fan turned on', ...before]
    await expectLog(page, afterDoubleClick)
    await expectDevices(page)

    await expect(fan).toBeFocused()
    await page.keyboard.press('Enter')
    await page.clock.runFor(WAIT)
    await expectDevices(page)
    await expectLog(page, afterDoubleClick)

    // Held: the browser gets repeated keydowns and one keyup.
    for (let i = 0; i < 4; i++) await page.keyboard.down('Space')
    await page.keyboard.up('Space')
    await page.clock.runFor(WAIT)
    await expectDevices(page, { Fan: true })
    await expectLog(page, ['Fan turned on', ...afterDoubleClick])
  })
})

test.describe('temperature', () => {
  test('slider by keyboard', async ({ page }) => {
    let log = await openPaused(page)
    await slider(page).focus()
    let value = 21
    const steps: [string, number][] = [
      ['ArrowRight', 22],
      ['ArrowLeft', 21],
      ['ArrowUp', 22],
      ['ArrowDown', 21],
      ['PageUp', 24],
      ['PageDown', 21],
      ['Home', 16],
      // At a limit the value stays, and so does the log.
      ['ArrowLeft', 16],
      ['PageDown', 16],
      ['Home', 16],
      ['End', 28],
      ['ArrowRight', 28],
      ['PageUp', 28],
      ['ArrowLeft', 27],
      // Three more would be past the limit.
      ['PageUp', 28],
    ]
    for (const [key, next] of steps) {
      await page.keyboard.press(key)
      await page.clock.runFor(WAIT)
      await expectTemperature(page, next)
      if (next !== value) log = [temperatureEvent(next), ...log]
      await expectLog(page, log)
      value = next
    }
    await expect(slider(page)).toBeFocused()
  })

  test('a held key adds one event', async ({ page }) => {
    const before = await openPaused(page)
    await slider(page).focus()
    for (const value of [22, 23, 24, 25]) {
      await page.keyboard.down('ArrowRight')
      await expectTemperature(page, value)
    }
    await page.clock.runFor(WAIT)
    await expectLog(page, before)
    await page.keyboard.up('ArrowRight')
    await page.clock.runFor(WAIT)
    await expectLog(page, [temperatureEvent(25), ...before])
    await expectTemperature(page, 25)
  })

  test('leaving the slider with a key held', async ({ page }) => {
    const before = await openPaused(page)
    await slider(page).focus()
    await page.keyboard.down('Home')
    await expectTemperature(page, 16)
    await page.clock.runFor(WAIT)
    await expectLog(page, before)

    await page.keyboard.press('Tab')
    await page.clock.runFor(WAIT)
    await expect(tab(page, 'Event log')).toBeFocused()
    // The key is still down, so only leaving the slider can have added this.
    await expectLog(page, [temperatureEvent(16), ...before])

    await page.keyboard.up('Home')
    await page.clock.runFor(WAIT)
    await expectLog(page, [temperatureEvent(16), ...before])
  })

  test('one drag adds one event', async ({ page }) => {
    const before = await openPaused(page)
    await movePointerTo(page, 21)
    await page.mouse.down()
    for (const value of [23, 25, 27]) {
      await movePointerTo(page, value)
      await expectTemperature(page, value)
      await expectLog(page, before)
    }
    await release(page)
    await expectTemperature(page, 27)
    await expectLog(page, [temperatureEvent(27), ...before])

    // The arrow keys go on from the dragged value.
    await expect(slider(page)).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await page.clock.runFor(WAIT)
    await expectTemperature(page, 26)
    await expectLog(page, [temperatureEvent(26), temperatureEvent(27), ...before])
  })

  test('another key during a drag adds no event', async ({ page }) => {
    const before = await openPaused(page)
    await movePointerTo(page, 21)
    await page.mouse.down()
    await movePointerTo(page, 24)
    await expectTemperature(page, 24)

    // The key has to reach the slider, so focus must be in it: the mouse press moved it there.
    // CSS: the focused element is the slider's outer div, which has no role.
    await expect(page.locator(':focus').filter({ has: slider(page) })).toHaveCount(1)
    await page.keyboard.press('Shift')
    await page.clock.runFor(WAIT)
    await expectLog(page, before)

    await movePointerTo(page, 27)
    await expectTemperature(page, 27)
    await release(page)
    await expectTemperature(page, 27)
    await expectLog(page, [temperatureEvent(27), ...before])
  })

  test('a click on the track', async ({ page }) => {
    let log = await openPaused(page)
    for (const value of [26, 18, 23]) {
      const { x, y } = await pointOnTrack(page, value)
      await page.mouse.move(x, y)
      // No clock between these two: the slider's own animation frame is still waiting at the release.
      await page.mouse.down()
      await page.mouse.up()
      await page.clock.runFor(WAIT)
      await expectTemperature(page, value)
      log = [temperatureEvent(value), ...log]
      await expectLog(page, log)
      await expect(slider(page)).toBeFocused()
    }
  })

  test('only the primary mouse button moves the slider', async ({ page }) => {
    const before = await openPaused(page)

    // What each mouse press really hit, seen at the window before the page can stop the event.
    await track(page).evaluate((element) => {
      type Node = { contains: (other: unknown) => boolean; children: Iterable<Node> }
      type Press = { target: unknown; button: number; ctrlKey: boolean }
      const trackElement = element as unknown as Node & {
        querySelector: (selector: string) => Node
      }
      const thumb = trackElement.querySelector('[role="slider"]')
      const target = globalThis as unknown as {
        presses: unknown[]
        addEventListener: (type: string, listener: (event: Press) => void, capture: boolean) => void
      }
      target.presses = []
      target.addEventListener(
        'mousedown',
        ({ target: hit, button, ctrlKey }) =>
          target.presses.push({
            onTrack: trackElement.contains(hit) && !thumb.contains(hit),
            button,
            ctrlKey,
          }),
        true,
      )
    })
    const lastPress = () =>
      page.evaluate(() => (globalThis as unknown as { presses: unknown[] }).presses.at(-1))

    // The right button is pressed, moved and released at values that no later click uses.
    await movePointerTo(page, 26)
    await page.mouse.down({ button: 'right' })
    expect(await lastPress()).toEqual({ onTrack: true, button: 2, ctrlKey: false })
    await movePointerTo(page, 24)
    await page.mouse.up({ button: 'right' })
    await page.clock.runFor(WAIT)
    await expectTemperature(page, 21)
    await expectLog(page, before)

    // The same point works with the primary button.
    const click = async (value: number) => {
      await movePointerTo(page, value)
      await page.mouse.down()
      await page.mouse.up()
      await page.clock.runFor(WAIT)
    }
    await click(26)
    expect(await lastPress()).toEqual({ onTrack: true, button: 0, ctrlKey: false })
    await expectTemperature(page, 26)
    await expectLog(page, [temperatureEvent(26), ...before])

    await page.keyboard.down('Control')
    await click(18)
    expect(await lastPress()).toEqual({ onTrack: true, button: 0, ctrlKey: true })
    await page.keyboard.up('Control')
    await page.clock.runFor(WAIT)
    await expectTemperature(page, 26)
    await expectLog(page, [temperatureEvent(26), ...before])

    await click(18)
    await expectTemperature(page, 18)
    await expectLog(page, [temperatureEvent(18), temperatureEvent(26), ...before])
  })

  test('no event for the same value', async ({ page }) => {
    const before = await openPaused(page)
    await drag(page, 21, [25, 21])
    await expectTemperature(page, 21)
    await expectLog(page, before)

    await slider(page).click()
    await page.clock.runFor(WAIT)
    await expectTemperature(page, 21)
    await expectLog(page, before)

    for (let i = 0; i < 2; i++) {
      await slider(page).press('End')
      await page.clock.runFor(WAIT)
      await expectTemperature(page, 28)
      await expectLog(page, [temperatureEvent(28), ...before])
    }
  })
})

test.describe('event log', () => {
  test('the interval', async ({ page }) => {
    const before = await openPaused(page)
    const log = panel(page, 'Event log')
    const running = log.getByText(RUNNING, { exact: true })
    const paused = log.getByText(PAUSED, { exact: true })
    await expect(paused).toBeVisible()
    await expect(running).toHaveCount(0)
    const size = await box(pauseButton(page, 'Resume'))

    await resume(page)
    await expect(running).toBeVisible()
    await expect(paused).toHaveCount(0)
    expect(await box(pauseButton(page, 'Pause'))).toEqual(size)
    await page.clock.runFor(INTERVAL - 100)
    await expectLog(page, before)
    await page.clock.runFor(100)
    const first = [...nextAutomatic(before.length, 1), ...before]
    await expectLog(page, first)

    // An event has just come, so a timer that ran on would be 3 of its 5 seconds in after 23.
    await pause(page)
    await expect(paused).toBeVisible()
    await expect(running).toHaveCount(0)
    await page.clock.runFor(12_000)
    await expectLog(page, first)
    await page.clock.runFor(11_000)
    await expectLog(page, first)

    await resume(page)
    await expect(running).toBeVisible()
    await expect(paused).toHaveCount(0)
    await page.clock.runFor(INTERVAL - 100)
    await expectLog(page, first)
    await page.clock.runFor(100)
    await expectLog(page, [...nextAutomatic(before.length, 2), ...before])
    await page.clock.runFor(INTERVAL)
    const third = [...nextAutomatic(before.length, 3), ...before]
    await expectLog(page, third)

    // An event of the user doesn't move the timer.
    await page.clock.runFor(3000)
    await deviceSwitch(page, 'Fan').click()
    await expectLog(page, ['Fan turned on', ...third])
    await page.clock.runFor(INTERVAL - 3000 - 100)
    await expectLog(page, ['Fan turned on', ...third])
    await page.clock.runFor(100)
    await expectLog(page, [automatic(before.length + 3), 'Fan turned on', ...third])
  })

  test('events while paused', async ({ page }) => {
    const before = await openPaused(page)
    await page.clock.runFor(7000)
    await deviceSwitch(page, 'Fan').click()
    await expectLog(page, ['Fan turned on', ...before])
    // 10:01:07 UTC, in Asia/Kolkata.
    await expect(events(page).first()).toHaveText(/^15:31:07\s*Fan turned on$/)
    const time = events(page).first().getByRole('time')
    await expect(time).toHaveText('15:31:07')
    await expect(time).toHaveAttribute('datetime', '2026-12-24T10:01:07.000Z')

    await slider(page).press('ArrowRight')
    await page.clock.runFor(WAIT)
    await expectLog(page, [temperatureEvent(22), 'Fan turned on', ...before])
    await expect(pauseButton(page, 'Resume')).toBeVisible()
  })

  test('newest first, at most 50', async ({ page }) => {
    const before = await openPaused(page)
    await resume(page)
    await page.clock.runFor(55 * INTERVAL)
    const last50 = nextAutomatic(before.length, 55).slice(0, 50)
    await expectLog(page, last50)
    await expect(count(page)).toHaveText('50 events')

    await deviceSwitch(page, 'Fan').click()
    await expectLog(page, ['Fan turned on', ...last50.slice(0, 49)])
    await expect(count(page)).toHaveText('50 events')
  })

  test('search', async ({ page }) => {
    const before = await openPaused(page)
    await resume(page)
    await page.clock.runFor(SEQUENCE.length * INTERVAL)
    const all = [...nextAutomatic(before.length, SEQUENCE.length), ...before]
    await expectLog(page, all)
    await pause(page)

    const withDoor = all.filter((text) => /door/i.test(text))
    expect(new Set(withDoor)).toEqual(
      new Set(['Doorbell rang', 'Front door closed', 'Front door opened']),
    )
    await search(page).fill(' DOOR ')
    await expectEvents(page, withDoor)
    await expect(count(page)).toHaveText(`${withDoor.length} of ${eventsText(all.length)}`)
    await expect(search(page)).toBeFocused()

    // Every event shows 15:3x, but the time is not searched.
    await search(page).fill('15:3')
    const log = panel(page, 'Event log')
    await expect(log.getByText(NO_MATCH, { exact: true })).toBeVisible()
    await expect(log.getByText(NO_EVENTS, { exact: true })).toHaveCount(0)
    await expect(events(page)).toHaveCount(0)
    await expect(count(page)).toHaveText(`0 of ${eventsText(all.length)}`)

    await search(page).fill('')
    await expectLog(page, all)
    await expect(log.getByText(NO_MATCH, { exact: true })).toHaveCount(0)
  })

  test('search applies to new events', async ({ page }) => {
    const before = await openPaused(page)
    const old = before.filter((text) => /door/i.test(text))
    await search(page).fill('door')
    await expect(count(page)).toHaveText(`${old.length} of ${eventsText(before.length)}`)

    await resume(page)
    await page.clock.runFor(SEQUENCE.length * INTERVAL)
    const added = nextAutomatic(before.length, SEQUENCE.length).filter((t) => /door/i.test(t))
    expect(added).toHaveLength(3)
    await expectEvents(page, [...added, ...old])
    await expect(count(page)).toHaveText(
      `${old.length + 3} of ${eventsText(before.length + SEQUENCE.length)}`,
    )
  })

  test('the log runs behind the Contacts tab', async ({ page }) => {
    const before = await openPaused(page)
    await resume(page)
    await tab(page, 'Contacts').click()
    await expect(panel(page, 'Contacts')).toBeVisible()
    await expect(eventList(page)).toHaveCount(0)
    await page.clock.runFor(4 * INTERVAL)
    await tab(page, 'Event log').click()
    const all = [...nextAutomatic(before.length, 4), ...before]
    await expectLog(page, all)

    // The search text and the pause survive a change of tab.
    await search(page).fill('door')
    const withDoor = all.filter((text) => /door/i.test(text))
    await expectEvents(page, withDoor)
    await pause(page)
    await tab(page, 'Contacts').click()
    await expect(panel(page, 'Contacts')).toBeVisible()
    await page.clock.runFor(12_000)
    await tab(page, 'Event log').click()
    await expect(search(page)).toHaveValue('door')
    await expect(pauseButton(page, 'Resume')).toBeVisible()
    await expectEvents(page, withDoor)
    await expect(count(page)).toHaveText(`${withDoor.length} of ${eventsText(all.length)}`)
  })

  test('tabs by keyboard', async ({ page }) => {
    await openPaused(page)
    await expect(tab(page, 'Event log')).toHaveAttribute('aria-selected', 'true')
    await tab(page, 'Event log').focus()
    const steps = [
      { key: 'ArrowLeft', open: 'Contacts', closed: 'Event log' },
      { key: 'ArrowRight', open: 'Event log', closed: 'Contacts' },
    ]
    for (const { key, open, closed } of steps) {
      await page.keyboard.press(key)
      await page.clock.runFor(WAIT)
      await expect(tab(page, open)).toBeFocused()
      await expect(tab(page, open)).toHaveAttribute('aria-selected', 'true')
      await expect(tab(page, closed)).toHaveAttribute('aria-selected', 'false')
      // getByRole finds only visible panels.
      await expect(page.getByRole('tabpanel')).toHaveCount(1)
      await expect(panel(page, open)).toBeVisible()
    }
  })

  test('automatic events are not announced', async ({ page }) => {
    const before = await openPaused(page)
    await resume(page)
    await page.clock.runFor(INTERVAL)
    await expectLog(page, [...nextAutomatic(before.length, 1), ...before])

    // CSS: a live region is an attribute or a role on any element, visible or not, and can be an
    // ancestor of the list, so no single role locator finds it.
    const LIVE =
      '[aria-live]:not([aria-live="off"]), [role="log"], [role="status"], [role="alert"], output'
    for (const part of [eventList(page), count(page)]) {
      const live = await part.evaluate(
        (element, selector) => (element as unknown as El).closest(selector)?.outerHTML ?? null,
        LIVE,
      )
      expect(live).toBeNull()
    }
    await expect(panel(page, 'Event log').locator(LIVE)).toHaveCount(0)
  })

  test('double-click and held Enter on "Pause"', async ({ page }) => {
    const before = await openPaused(page)
    const { x, y, width, height } = await box(pauseButton(page, 'Resume'))
    // By coordinates, because the button's name changes after the first click.
    const doubleClick = () => page.mouse.dblclick(x + width / 2, y + height / 2)
    // An even number of keydowns: a button that counts each of them ends where it began.
    const holdEnter = async () => {
      for (let i = 0; i < 4; i++) await page.keyboard.down('Enter')
      await page.keyboard.up('Enter')
    }
    const holdSpace = async () => {
      for (let i = 0; i < 4; i++) await page.keyboard.down('Space')
      await page.keyboard.up('Space')
    }

    let log = before
    let done = before.length
    let name: 'Pause' | 'Resume' = 'Resume'
    for (const act of [doubleClick, doubleClick, holdEnter, holdEnter, holdSpace, holdSpace]) {
      await act()
      name = name === 'Resume' ? 'Pause' : 'Resume'
      await expect(pauseButton(page, name)).toBeVisible()
      await expect(pauseButton(page, name)).toBeFocused()
      // The timer agrees with the button.
      await page.clock.runFor(INTERVAL)
      if (name === 'Pause') log = [automatic(done++), ...log]
      await expectLog(page, log)
      await expect(pauseButton(page, name)).toBeVisible()
    }
  })
})
