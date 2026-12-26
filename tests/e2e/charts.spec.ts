import { expect, test, type Locator, type Page } from '@playwright/test'

// The data as the page shows it. `text` is an item's part of the chart's description; `first` is
// its value at the first category.
const LINE = {
  title: 'Drinks sold per month',
  kind: 'Line chart, in cups.',
  categories: ['Jan', 'Feb'],
  items: [
    {
      name: 'Coffee',
      first: 420,
      text: 'Coffee: Jan 420, Feb 390, Mar 360, Apr 310, May 280, Jun 240.',
    },
    { name: 'Tea', first: 260, text: 'Tea: Jan 260, Feb 250, Mar 210, Apr 180, May 150, Jun 120.' },
    {
      name: 'Juice',
      first: 80,
      text: 'Juice: Jan 80, Feb 90, Mar 130, Apr 170, May 220, Jun 300.',
    },
  ],
}
const BAR = {
  title: 'Orders per weekday',
  kind: 'Bar chart, in orders.',
  categories: ['Mon', 'Tue'],
  items: [
    { name: 'Eat in', first: 34, text: 'Eat in: Mon 34, Tue 41, Wed 38, Thu 52, Fri 67.' },
    { name: 'Takeaway', first: 58, text: 'Takeaway: Mon 58, Tue 49, Wed 61, Thu 45, Fri 73.' },
  ],
}
const PIE = {
  title: 'Drinks sold in June',
  kind: 'Pie chart, in cups.',
  items: [
    { name: 'Coffee', text: 'Coffee: 240.' },
    { name: 'Tea', text: 'Tea: 120.' },
    { name: 'Juice', text: 'Juice: 300.' },
  ],
}
const CHARTS = [LINE, BAR, PIE]
const AXIS_CHARTS = [LINE, BAR]

const NOTHING = 'Nothing is selected.'
const LOADING = 'Loading charts…'
const LOAD_ERROR = 'Could not load the charts. Try again, or reload the page.'
// The charts come in a script of their own; this is the stable part of its file name.
const CHART_FILE = '**/*chartLibrary*'

const T = new Date('2026-12-26T10:00:00').getTime()
// The page shows no delay, so every timed step advances the paused clock by 1000 ms (rule 8).
const WAIT = 1000

const section = (page: Page, title: string) =>
  page.getByRole('region', { name: title, exact: true })
const group = (page: Page, title: string) =>
  page.getByRole('group', { name: `Show in ${title}`, exact: true })
// "Coffee", "Tea" and "Juice" are buttons in two charts, so a button is always looked up in the
// named group of its chart.
const button = (page: Page, title: string, name: string) =>
  group(page, title).getByRole('button', { name, exact: true })
const chart = (page: Page, title: string) => page.getByRole('img', { name: title, exact: true })
const status = (page: Page, title: string) => section(page, title).getByRole('status')
const tryAgain = (page: Page) =>
  page.getByRole('button', { name: 'Try again', includeHidden: true })
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' })
const h1 = (page: Page) => page.getByRole('heading', { level: 1 })

// CSS: the drawing is aria-hidden inside the chart's role="img", so its paths have no role,
// label or text.
const paths = (page: Page, title: string) => chart(page, title).locator('svg path')
// CSS: a canvas has no role, label or text.
const canvas = (page: Page) => chart(page, PIE.title).locator('canvas')
// CSS: the tooltip has no role. It is the child of the drawing's wrapper without an svg or canvas
// in it. Its text is looked for only there: "Jan" is an axis label in the SVG as well.
const tooltip = (page: Page, title: string) =>
  chart(page, title).locator('[aria-hidden] > div:not(:has(svg, canvas))')
// CSS: the dashed vertical line at the pointer is an SVG path without role or text, and the only
// dashed one. It is checked by count, not by toBeVisible: a vertical line has a box of zero width,
// which Playwright calls hidden. The page removes the path when the line goes.
const pointerLine = (page: Page, title: string) =>
  chart(page, title).locator('svg path[stroke-dasharray]')
// CSS: the colour square is decoration, without role or text: the only empty span in the button.
const square = (item: Locator) => item.locator('span:empty')
// Scoped to the svg, because an open tooltip has the category's name too.
const axisLabel = (page: Page, title: string, category: string) =>
  // CSS: the svg itself is aria-hidden, so no role reaches it.
  chart(page, title).locator('svg').getByText(category, { exact: true })

const description = (data: (typeof CHARTS)[number], shown: string[]) =>
  shown.length === 0
    ? NOTHING
    : [data.kind, ...data.items.filter((i) => shown.includes(i.name)).map((i) => i.text)].join(' ')

async function box(locator: Locator) {
  const result = await locator.boundingBox()
  if (!result) throw new Error('the element has no bounding box')
  return result
}

async function waitForCharts(page: Page) {
  // Attached, not visible: the first path is a horizontal grid line, a box of zero height.
  await expect(paths(page, LINE.title).first()).toBeAttached()
  await expect(paths(page, BAR.title).first()).toBeAttached()
  await expect(canvas(page)).toBeVisible()
}

// The clock is paused only after the charts are drawn: ECharts draws nothing on a paused clock.
async function open(page: Page) {
  await page.clock.install({ time: T })
  await page.goto('charts')
  await waitForCharts(page)
  await page.clock.pauseAt(T + 60_000)
  await page.clock.runFor(WAIT)
}

async function movePointer(page: Page, x: number, y: number) {
  await page.mouse.move(x, y)
  await page.clock.runFor(WAIT)
}

const pointerAway = (page: Page) => movePointer(page, 0, 0)

// Over the plot area, above the name of a category and halfway up the chart.
async function pointAtCategory(page: Page, title: string, category: string) {
  const label = await box(axisLabel(page, title, category))
  const area = await box(chart(page, title))
  await movePointer(page, label.x + label.width / 2, area.y + area.height / 2)
}

// 45 px from the centre of the pie; degrees go clockwise from the top.
async function pointAtPie(page: Page, degrees: number) {
  const area = await box(chart(page, PIE.title))
  const angle = (degrees * Math.PI) / 180
  await movePointer(
    page,
    area.x + area.width / 2 + 45 * Math.sin(angle),
    area.y + area.height / 2 - 45 * Math.cos(angle),
  )
}

async function toggle(page: Page, title: string, name: string, pressed: boolean) {
  await button(page, title, name).click()
  await expect(button(page, title, name)).toHaveAttribute('aria-pressed', String(pressed))
  await page.clock.runFor(WAIT)
}

// Focus and key without the mouse, so the pointer stays where it is.
async function toggleByKeyboard(page: Page, title: string, name: string, pressed: boolean) {
  const item = button(page, title, name)
  await item.focus()
  await page.clock.runFor(WAIT)
  await expect(item).toBeFocused()
  await page.keyboard.press('Space')
  await expect(item).toHaveAttribute('aria-pressed', String(pressed))
  await page.clock.runFor(WAIT)
}

async function expectTooltip(page: Page, title: string, text: string) {
  await expect(tooltip(page, title)).toBeVisible()
  // innerText keeps the line breaks between names and values, which toHaveText turns into spaces.
  await expect(tooltip(page, title)).toHaveText(text, { useInnerText: true })
}

const axisTooltip = (category: string, items: { name: string; first: number }[]) =>
  [category, ...items.map((i) => `${i.name} ${i.first}`)].join(' ')

async function expectNotScrolled(page: Page) {
  expect(await page.evaluate(() => (globalThis as unknown as { scrollY: number }).scrollY)).toBe(0)
}

// The browser's own function; the tests are compiled without the DOM types.
type Browser = {
  getComputedStyle: (element: unknown) => { stroke: string; fill: string; backgroundColor: string }
}

// The number of paths drawn in a colour, as a line, an outline or a filled shape.
const pathsInColour = (page: Page, title: string, colour: string) =>
  paths(page, title).evaluateAll((all, wanted) => {
    const { getComputedStyle } = globalThis as unknown as Browser
    return all.filter((path) => {
      const style = getComputedStyle(path)
      return style.stroke === wanted || style.fill === wanted
    }).length
  }, colour)

const backgroundColour = (locator: Locator) =>
  locator.evaluate(
    (element) => (globalThis as unknown as Browser).getComputedStyle(element).backgroundColor,
  )

// Holds the chart file until the returned function is called.
async function holdChartFile(page: Page) {
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(CHART_FILE, async (route) => {
    await released
    await route.continue()
  })
  return release
}

function collectScripts(page: Page) {
  const urls: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'script') urls.push(request.url())
  })
  return urls
}

const chartFiles = (urls: string[]) => urls.filter((url) => url.includes('chartLibrary'))

// The whole page fits (it is about 1410 px high), so nothing scrolls.
test.use({ viewport: { width: 1280, height: 1500 } })

test.describe('page', () => {
  test('shows three charts', async ({ page }) => {
    await open(page)
    await expect(h1(page)).toHaveText('Charts')
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(
      CHARTS.map((c) => c.title),
    )

    for (const data of CHARTS) {
      const names = data.items.map((i) => i.name)
      await expect(section(page, data.title)).toBeVisible()
      await expect(group(page, data.title)).toBeVisible()
      // Every button of the section, hidden ones too: there is no other control.
      await expect(
        section(page, data.title).getByRole('button', { includeHidden: true }),
      ).toHaveText(names)
      for (const name of names) {
        await expect(button(page, data.title, name)).toHaveAttribute('aria-pressed', 'true')
      }

      // One image per section: the drawing inside it is not a second one.
      await expect(section(page, data.title).getByRole('img')).toHaveCount(1)
      await expect(chart(page, data.title)).toBeVisible()
      await expect(chart(page, data.title)).toHaveAccessibleDescription(description(data, names))
      expect((await box(chart(page, data.title))).height).toBe(280)
      await expect(status(page, data.title)).toHaveText('')

      // No legend of the library's own: no item's name is drawn in the line and bar chart.
      if (data !== PIE) {
        for (const name of names) {
          await expect(chart(page, data.title).getByText(name, { exact: true })).toHaveCount(0)
        }
      }
    }
    await expect(page.getByRole('main').getByRole('status')).toHaveCount(3)
  })

  test('every button is reachable by keyboard', async ({ page }) => {
    await open(page)
    const buttons = CHARTS.flatMap((data) =>
      data.items.map((item) => button(page, data.title, item.name)),
    )
    expect(buttons).toHaveLength(8)
    await buttons[0].focus()
    await expect(buttons[0]).toBeFocused()
    for (const next of buttons.slice(1)) {
      await page.keyboard.press('Tab')
      await expect(next).toBeFocused()
    }
  })

  test('resets after leaving the page', async ({ page }) => {
    await page.goto('charts')
    await waitForCharts(page)
    const changed = [
      { title: LINE.title, name: 'Tea' },
      { title: BAR.title, name: 'Eat in' },
      { title: PIE.title, name: 'Juice' },
    ]
    for (const { title, name } of changed) {
      await button(page, title, name).click()
      await expect(button(page, title, name)).toHaveAttribute('aria-pressed', 'false')
    }

    await menu(page).getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(h1(page)).toHaveText('Dashboard')
    await menu(page).getByRole('link', { name: 'Charts', exact: true }).click()
    await expect(h1(page)).toHaveText('Charts')
    await waitForCharts(page)

    for (const data of CHARTS) {
      for (const { name } of data.items) {
        await expect(button(page, data.title, name)).toHaveAttribute('aria-pressed', 'true')
      }
      await expect(chart(page, data.title)).toHaveAccessibleDescription(
        description(
          data,
          data.items.map((i) => i.name),
        ),
      )
    }
  })
})

test.describe('buttons', () => {
  for (const data of AXIS_CHARTS) {
    test(`a button changes the drawing of a line or bar chart: ${data.title}`, async ({ page }) => {
      await open(page)
      const colours: Record<string, string> = {}
      for (const { name } of data.items) {
        colours[name] = await backgroundColour(square(button(page, data.title, name)))
      }
      expect(new Set(Object.values(colours)).size).toBe(data.items.length)

      const countAll = async () => {
        const counts: Record<string, number> = {}
        for (const { name } of data.items) {
          counts[name] = await pathsInColour(page, data.title, colours[name])
        }
        return counts
      }
      const allOn = await countAll()
      for (const { name } of data.items) expect(allOn[name], name).toBeGreaterThan(0)

      for (const { name } of data.items) {
        const item = button(page, data.title, name)
        await toggle(page, data.title, name, false)
        // Hovered bars are lighter, so the pointer is away from the chart for every count.
        await pointerAway(page)
        expect(await countAll(), `${name} off`).toEqual({ ...allOn, [name]: 0 })
        // The square is only outlined now, so the state doesn't depend on its colour.
        await expect(square(item)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
        await expect(square(item)).toHaveCSS('border-top-color', colours[name])

        await toggle(page, data.title, name, true)
        await pointerAway(page)
        expect(await countAll(), `${name} on again`).toEqual(allOn)
        await expect(square(item)).toHaveCSS('background-color', colours[name])
      }
    })
  }

  test('a button changes the pie', async ({ page }) => {
    await open(page)
    const pie = chart(page, PIE.title)
    const tea = button(page, PIE.title, 'Tea')
    await pointerAway(page)
    const first = await pie.screenshot()
    const second = await pie.screenshot()
    expect(second.equals(first), 'nothing changed between two pictures').toBe(true)

    await tea.click()
    await expect(tea).toHaveAttribute('aria-pressed', 'false')
    // No runFor before this picture: without animation the drawing changes at once.
    await page.mouse.move(0, 0)
    const third = await pie.screenshot()
    expect(third.equals(second), 'the picture changes with the button').toBe(false)

    await page.clock.runFor(WAIT)
    const fourth = await pie.screenshot()
    expect(fourth.equals(third), 'the picture was final at once').toBe(true)
  })

  test('the description follows the buttons', async ({ page }) => {
    await open(page)
    const steps = [
      {
        data: LINE,
        clicks: [
          { name: 'Coffee', shown: ['Tea', 'Juice'] },
          { name: 'Tea', shown: ['Juice'] },
          { name: 'Tea', shown: ['Tea', 'Juice'] },
          { name: 'Coffee', shown: ['Coffee', 'Tea', 'Juice'] },
        ],
      },
      {
        data: BAR,
        clicks: [
          { name: 'Eat in', shown: ['Takeaway'] },
          { name: 'Eat in', shown: ['Eat in', 'Takeaway'] },
          { name: 'Takeaway', shown: ['Eat in'] },
        ],
      },
      {
        data: PIE,
        clicks: [
          { name: 'Tea', shown: ['Coffee', 'Juice'] },
          { name: 'Coffee', shown: ['Juice'] },
          { name: 'Coffee', shown: ['Coffee', 'Juice'] },
          { name: 'Tea', shown: ['Coffee', 'Tea', 'Juice'] },
        ],
      },
    ]
    for (const { data, clicks } of steps) {
      for (const { name, shown } of clicks) {
        await button(page, data.title, name).click()
        await expect(chart(page, data.title)).toHaveAccessibleDescription(description(data, shown))
      }
    }
  })

  test('a button affects only its own chart', async ({ page }) => {
    await open(page)
    const cases = [
      { clicked: LINE, other: PIE },
      { clicked: PIE, other: LINE },
    ]
    for (const { clicked, other } of cases) {
      const all = other.items.map((i) => i.name)
      await pointerAway(page)
      const before = await chart(page, other.title).screenshot()

      await toggle(page, clicked.title, 'Coffee', false)
      await pointerAway(page)
      await expect(button(page, other.title, 'Coffee')).toHaveAttribute('aria-pressed', 'true')
      await expect(chart(page, other.title)).toHaveAccessibleDescription(description(other, all))
      const after = await chart(page, other.title).screenshot()
      expect(after.equals(before), `${other.title} looks the same`).toBe(true)

      await toggle(page, clicked.title, 'Coffee', true)
    }
  })

  test('everything can be switched off', async ({ page }) => {
    await open(page)
    for (const data of CHARTS) {
      const before = await box(chart(page, data.title))
      for (const { name } of data.items) await toggle(page, data.title, name, false)

      await expect(status(page, data.title)).toHaveText(NOTHING)
      await expect(status(page, data.title)).toBeVisible()
      await expect(chart(page, data.title)).toHaveAccessibleDescription(NOTHING)
      // The chart keeps its place and size, and the text is in the middle of it.
      const area = await box(chart(page, data.title))
      expect(area).toEqual(before)
      const text = await box(status(page, data.title))
      expect(Math.abs(text.x + text.width / 2 - (area.x + area.width / 2))).toBeLessThan(2)
      expect(Math.abs(text.y + text.height / 2 - (area.y + area.height / 2))).toBeLessThan(2)

      for (const other of CHARTS.filter((c) => c !== data)) {
        await expect(status(page, other.title)).toHaveText('')
      }

      const last = data.items[data.items.length - 1].name
      await toggle(page, data.title, last, true)
      await expect(status(page, data.title)).toHaveText('')
      await expect(chart(page, data.title)).toHaveAccessibleDescription(description(data, [last]))
    }
  })

  test('double-click and held Enter toggle once', async ({ page }) => {
    await open(page)
    const tea = button(page, LINE.title, 'Tea')

    // Two separate clicks count twice, so the double-click below is what counts once.
    await toggle(page, LINE.title, 'Tea', false)
    await toggle(page, LINE.title, 'Tea', true)

    await tea.dblclick()
    await page.clock.runFor(WAIT)
    await expect(tea).toHaveAttribute('aria-pressed', 'false')
    await expect(tea).toBeFocused()

    // Four times "down" is a held key. The number is even: a page that counts each of them ends
    // where it began.
    for (const { key, pressed } of [
      { key: 'Enter', pressed: 'true' },
      { key: 'Space', pressed: 'false' },
    ]) {
      for (let i = 0; i < 4; i++) await page.keyboard.down(key)
      await page.keyboard.up(key)
      await page.clock.runFor(WAIT)
      await expect(tea, key).toHaveAttribute('aria-pressed', pressed)
      await expect(tea, key).toBeFocused()
    }
  })
})

test.describe('tooltips', () => {
  test('pie tooltips', async ({ page }) => {
    await open(page)
    const expectSlice = async (degrees: number, text: string) => {
      await pointAtPie(page, degrees)
      await expectTooltip(page, PIE.title, text)
    }
    await expectSlice(65, 'Coffee 240')
    await expectSlice(160, 'Tea 120')
    await expectSlice(280, 'Juice 300')

    const cases = [
      { off: 'Coffee', slices: [{ at: 65, text: 'Tea 120' }] },
      {
        off: 'Tea',
        slices: [
          { at: 145, text: 'Coffee 240' },
          { at: 280, text: 'Juice 300' },
        ],
      },
      { off: 'Juice', slices: [{ at: 280, text: 'Tea 120' }] },
    ]
    for (const { off, slices } of cases) {
      await toggle(page, PIE.title, off, false)
      for (const { at, text } of slices) await expectSlice(at, text)
      await toggle(page, PIE.title, off, true)
    }
    await expectNotScrolled(page)
  })

  // The pie has no dashed line, so only its tooltip is checked.
  test(`a toggle by keyboard hides the tooltip: ${PIE.title}`, async ({ page }) => {
    await open(page)
    await pointAtPie(page, 65)
    await expectTooltip(page, PIE.title, 'Coffee 240')

    await toggleByKeyboard(page, PIE.title, 'Tea', false)
    await expect(button(page, PIE.title, 'Coffee')).toHaveAttribute('aria-pressed', 'true')
    await expect(tooltip(page, PIE.title)).toBeHidden()
    await expectNotScrolled(page)
  })

  for (const data of AXIS_CHARTS) {
    const [first, second] = data.categories

    test(`line and bar tooltips: ${data.title}`, async ({ page }) => {
      await open(page)
      await expect(tooltip(page, data.title).filter({ hasText: first })).toHaveCount(0)
      await expect(tooltip(page, data.title)).toBeHidden()

      await pointAtCategory(page, data.title, first)
      await expectTooltip(page, data.title, axisTooltip(first, data.items))

      for (const { name } of data.items) {
        await toggle(page, data.title, name, false)
        await pointAtCategory(page, data.title, first)
        const others = data.items.filter((i) => i.name !== name)
        await expectTooltip(page, data.title, axisTooltip(first, others))
        await toggle(page, data.title, name, true)
      }
      await expectNotScrolled(page)
    })

    test(`a toggle by keyboard hides the tooltip: ${data.title}`, async ({ page }) => {
      await open(page)
      await pointAtCategory(page, data.title, first)
      await expectTooltip(page, data.title, axisTooltip(first, data.items))
      await expect(pointerLine(page, data.title)).toHaveCount(1)

      // The second item, so at least one other series stays on.
      await toggleByKeyboard(page, data.title, data.items[1].name, false)
      await expect(button(page, data.title, data.items[0].name)).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await expect(tooltip(page, data.title)).toBeHidden()
      await expect(pointerLine(page, data.title)).toHaveCount(0)
      await expectNotScrolled(page)
    })

    test(`nothing to point at when everything is switched off: ${data.title}`, async ({ page }) => {
      await open(page)
      await pointAtCategory(page, data.title, first)
      await expectTooltip(page, data.title, axisTooltip(first, data.items))
      await expect(pointerLine(page, data.title)).toHaveCount(1)

      for (const { name } of data.items) await toggleByKeyboard(page, data.title, name, false)
      await expect(status(page, data.title)).toHaveText(NOTHING)
      // Two moves inside the chart, the second one to another category.
      for (const category of [second, first]) {
        await pointAtCategory(page, data.title, category)
        await expect(pointerLine(page, data.title)).toHaveCount(0)
        await expect(tooltip(page, data.title)).toBeHidden()
      }

      const back = data.items[0]
      await toggleByKeyboard(page, data.title, back.name, true)
      await pointAtCategory(page, data.title, second)
      await pointAtCategory(page, data.title, first)
      await expectTooltip(page, data.title, axisTooltip(first, [back]))
      await expect(pointerLine(page, data.title)).toHaveCount(1)
      await expectNotScrolled(page)
    })
  }
})

test.describe('loading', () => {
  test('shows that it is loading', async ({ page }) => {
    const release = await holdChartFile(page)
    await page.goto('charts')
    const statuses = page.getByRole('main').getByRole('status')
    await expect(statuses).toHaveText([LOADING])
    await expect(h1(page)).toHaveText('Charts')
    await expect(page.getByRole('alert', { includeHidden: true })).toHaveCount(0)
    await expect(tryAgain(page)).toHaveCount(0)
    await expect(page.getByRole('main').getByRole('region')).toHaveCount(0)

    // Focus on something outside the page's content, to see that the loaded charts don't take it.
    const themeButton = page.getByRole('button', { name: 'Toggle color scheme' })
    await themeButton.focus()
    await expect(themeButton).toBeFocused()

    release()
    await waitForCharts(page)
    // Only the three charts' own statuses are left, all empty.
    await expect(statuses).toHaveText(['', '', ''])
    await expect(themeButton).toBeFocused()
  })

  test('a failed load, and trying again', async ({ page }) => {
    const scripts = collectScripts(page)
    await page.route(CHART_FILE, (route) => route.abort())
    await page.goto('charts')
    await expect(page.getByRole('alert')).toHaveText(LOAD_ERROR)
    await expect(page.getByRole('main').getByRole('status')).toHaveText([''])
    await expect(tryAgain(page)).toBeVisible()
    await expect(tryAgain(page)).not.toBeFocused()

    // The rest of the site still works.
    await menu(page).getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(h1(page)).toHaveText('Dashboard')
    await menu(page).getByRole('link', { name: 'Charts', exact: true }).click()
    await expect(h1(page)).toHaveText('Charts')
    await expect(page.getByRole('alert')).toHaveText(LOAD_ERROR)

    const before = chartFiles(scripts).length
    await tryAgain(page).click()
    await expect.poll(() => chartFiles(scripts).length).toBe(before + 1)
    await expect(page.getByRole('alert')).toHaveText(LOAD_ERROR)
    await expect(tryAgain(page)).toBeFocused()

    await page.unroute(CHART_FILE)
    const release = await holdChartFile(page)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('main').getByRole('status')).toHaveText([LOADING])
    await expect(page.getByRole('alert', { includeHidden: true })).toHaveCount(0)
    await expect(tryAgain(page)).toHaveAttribute('aria-disabled', 'true')
    await expect(tryAgain(page)).toBeFocused()
    await expect.poll(() => chartFiles(scripts).length).toBe(before + 2)

    release()
    await waitForCharts(page)
    await expect(
      page.getByRole('heading', { level: 2, name: LINE.title, exact: true }),
    ).toBeFocused()
    await expect(tryAgain(page)).toHaveCount(0)
    expect(chartFiles(scripts)).toHaveLength(before + 2)
  })

  test('focus stays where the user moved it while trying again', async ({ page }) => {
    await page.route(CHART_FILE, (route) => route.abort())
    await page.goto('charts')
    await expect(page.getByRole('alert')).toHaveText(LOAD_ERROR)
    await page.unroute(CHART_FILE)
    const release = await holdChartFile(page)
    await tryAgain(page).click()
    await expect(tryAgain(page)).toHaveAttribute('aria-disabled', 'true')

    const themeButton = page.getByRole('button', { name: 'Toggle color scheme' })
    await themeButton.focus()
    await expect(themeButton).toBeFocused()
    release()
    await waitForCharts(page)
    await expect(themeButton).toBeFocused()
  })

  test('a held Enter on "Try again" sends one request', async ({ page }) => {
    const scripts = collectScripts(page)
    await page.route(CHART_FILE, (route) => route.abort())
    await page.goto('charts')
    const alert = page.getByRole('alert')
    await expect(alert).toHaveText(LOAD_ERROR)
    await tryAgain(page).focus()
    await expect(tryAgain(page)).toBeFocused()

    // While a request is running the button ignores every key, so each repeat waits for the alert.
    for (let i = 0; i < 5; i++) {
      await expect(alert).toHaveText(LOAD_ERROR)
      await page.keyboard.down('Enter')
      // The first "down" must have sent its request before the next wait can see the old alert.
      if (i === 0) await expect.poll(() => chartFiles(scripts).length).toBe(2)
    }
    await page.keyboard.up('Enter')
    await expect(alert).toHaveText(LOAD_ERROR)

    // A normal press still works. Its request comes after any that a repeat sent.
    await page.keyboard.press('Enter')
    await expect.poll(() => chartFiles(scripts).length).toBeGreaterThanOrEqual(3)
    await expect(alert).toHaveText(LOAD_ERROR)
    expect(chartFiles(scripts), 'page load, held key, normal press').toHaveLength(3)
  })

  test('the chart file loads only here', async ({ page }) => {
    const scripts = collectScripts(page)
    await page.goto('extra/file-download')
    await expect(h1(page)).toHaveText('File Download')
    expect(chartFiles(scripts)).toHaveLength(0)
    const before = scripts.length

    await menu(page).getByRole('button', { name: 'Charts', exact: true }).click()
    await menu(page).getByRole('link', { name: 'Charts', exact: true }).click()
    await expect(h1(page)).toHaveText('Charts')
    await waitForCharts(page)
    expect(scripts.slice(before)).toHaveLength(1)
    expect(chartFiles(scripts)).toHaveLength(1)
  })
})

test.describe('theme and width', () => {
  test('follows the theme', async ({ page }) => {
    await open(page)
    const themeButton = page.getByRole('button', { name: 'Toggle color scheme' })
    const label = axisLabel(page, LINE.title, 'Jan')
    const coffee = square(button(page, LINE.title, 'Coffee'))
    await toggle(page, LINE.title, 'Tea', false)
    await toggle(page, PIE.title, 'Tea', false)

    const expectTheme = async (theme: { label: string; coffee: string; tea: string }) => {
      await expect(label).toHaveCSS('fill', theme.label)
      await expect(coffee).toHaveCSS('background-color', theme.coffee)
      expect(await pathsInColour(page, LINE.title, theme.coffee)).toBeGreaterThan(0)
      // "Tea" is still off, in its button and in the drawing.
      await expect(button(page, LINE.title, 'Tea')).toHaveAttribute('aria-pressed', 'false')
      expect(await pathsInColour(page, LINE.title, theme.tea)).toBe(0)
      await expect(button(page, PIE.title, 'Tea')).toHaveAttribute('aria-pressed', 'false')
      await expect(chart(page, PIE.title)).toHaveAccessibleDescription(
        description(PIE, ['Coffee', 'Juice']),
      )
    }
    // #495057, #257de0, #d9480f and, dark, #c9c9c9, #338ced, #e76624.
    const light = { label: 'rgb(73, 80, 87)', coffee: 'rgb(37, 125, 224)', tea: 'rgb(217, 72, 15)' }
    const dark = {
      label: 'rgb(201, 201, 201)',
      coffee: 'rgb(51, 140, 237)',
      tea: 'rgb(231, 102, 36)',
    }

    await expectTheme(light)
    await pointerAway(page)
    // The canvas's own pixels, not a screenshot: the canvas is transparent, so a screenshot also has
    // the card's background, which changes with the theme even if the pie keeps its light colours.
    const piePixels = () =>
      canvas(page).evaluate((element) =>
        (element as unknown as { toDataURL: () => string }).toDataURL(),
      )
    const lightPie = await piePixels()
    expect((await piePixels()) === lightPie, 'nothing changed between two reads').toBe(true)

    await themeButton.click()
    await pointerAway(page)
    await expectTheme(dark)
    // Compared here and not with toBe(lightPie), which would print both pictures as text.
    expect((await piePixels()) === lightPie, 'the pie has the same pixels in both themes').toBe(
      false,
    )

    await themeButton.click()
    await pointerAway(page)
    await expectTheme(light)
  })

  // The width of each chart's container, and of the svg or canvas in it.
  async function widths(page: Page) {
    const result: { container: number; drawing: number }[] = []
    for (const { title } of CHARTS) {
      const container = await box(chart(page, title))
      // CSS: the drawing is aria-hidden, without role or text.
      const drawing = await box(chart(page, title).locator('svg, canvas'))
      result.push({ container: container.width, drawing: drawing.width })
    }
    return result
  }

  const expectDrawingsFit = (page: Page, step: string, beforeRead: () => Promise<void>) =>
    expect
      .poll(
        async () => {
          await beforeRead()
          return (await widths(page)).filter((w) => Math.abs(w.container - w.drawing) >= 1)
        },
        { message: `${step}: every drawing is as wide as its container`, intervals: [100] },
      )
      .toEqual([])

  test('follows the width', async ({ page }) => {
    await open(page)
    const containerWidth = async () => (await box(chart(page, LINE.title))).width

    let previous = await containerWidth()
    const expectNewWidth = async (step: string) => {
      // Two equal reads in a row, because the sidebar slides.
      let last = -1
      await expect
        .poll(
          async () => {
            const now = await containerWidth()
            const settled = now === last && now !== previous
            last = now
            return settled
          },
          { message: `${step}: the container has a new, settled width`, intervals: [100] },
        )
        .toBe(true)
      previous = last
      await expectDrawingsFit(page, step, () => page.clock.runFor(100))
    }

    await page.setViewportSize({ width: 390, height: 1500 })
    await expectNewWidth('390 px')
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (globalThis as unknown as { document: { documentElement: { scrollWidth: number } } })
              .document.documentElement.scrollWidth,
        ),
      )
      .toBeLessThanOrEqual(390)

    await page.setViewportSize({ width: 900, height: 1500 })
    await expectNewWidth('900 px')

    // At 1280 px the content has its full width with and without the sidebar, so not there.
    await page.getByRole('button', { name: 'Toggle sidebar' }).click()
    await expectNewWidth('900 px, sidebar collapsed')
  })

  // Don't shorten this to one load. The fault it looks for, a chart that ignores the first resize
  // it is told about, shows only if the window changes before that first resize arrives. On a busy
  // machine it can arrive earlier, so a single load sometimes passes on a broken page. With five
  // loads a miss is very unlikely, but not impossible.
  test('a resize right after loading', async ({ page }) => {
    for (let load = 1; load <= 5; load++) {
      await page.setViewportSize({ width: 1280, height: 1500 })
      await page.goto('charts')
      // waitFor, not expect: it reacts sooner, and the resize has to come early.
      await canvas(page).waitFor()
      // Nothing is read in between, for the same reason. In a 1280 px window the container is wider
      // than 390 px, so a width below that shows that it got narrower.
      await page.setViewportSize({ width: 390, height: 1500 })
      await expect
        .poll(async () => (await box(chart(page, PIE.title))).width, {
          message: `load ${load}: the container gets narrower`,
        })
        .toBeLessThan(390)
      await expectDrawingsFit(page, `load ${load}`, async () => {})
    }
  })
})
