import { expect, test, type Locator, type Page } from '@playwright/test'

// Every page that phase 0 ships, as a user sees it in the sidebar.
const menu: { group: string | null; title: string; path: string }[] = [
  { group: null, title: 'Dashboard', path: '' },
  { group: 'Forms', title: 'Form Layouts', path: 'forms/layouts' },
  { group: 'Forms', title: 'Datepicker', path: 'forms/datepicker' },
  { group: 'Overlays', title: 'Dialog', path: 'overlays/dialog' },
  { group: 'Overlays', title: 'Window', path: 'overlays/window' },
  { group: 'Overlays', title: 'Popover', path: 'overlays/popover' },
  { group: 'Overlays', title: 'Toastr', path: 'overlays/toastr' },
  { group: 'Overlays', title: 'Tooltip', path: 'overlays/tooltip' },
  { group: 'Extra', title: 'Calendar', path: 'extra/calendar' },
  { group: 'Extra', title: 'Drag & Drop', path: 'extra/drag-drop' },
  { group: 'Extra', title: 'File Download', path: 'extra/file-download' },
  { group: 'Charts', title: 'Charts', path: 'charts' },
  { group: 'Tables', title: 'Smart Table', path: 'tables/smart-table' },
  { group: 'Tables', title: 'Tree Grid', path: 'tables/tree-grid' },
  { group: 'Auth', title: 'Login', path: 'auth/login' },
  { group: 'Auth', title: 'Register', path: 'auth/register' },
  { group: 'Auth', title: 'Request Password', path: 'auth/request-password' },
  { group: 'Auth', title: 'Reset Password', path: 'auth/reset-password' },
]

test.describe('app shell', () => {
  test('header shows the site name', async ({ page }) => {
    await page.goto('./')
    await expect(page.getByRole('banner')).toContainText('UI Automation Playground')
  })

  for (const item of menu) {
    test(`menu opens "${item.title}"`, async ({ page }) => {
      await page.goto('./')
      const nav = page.getByRole('navigation', { name: 'Main menu' })
      if (item.group) {
        const groupButton = nav.getByRole('button', { name: item.group, exact: true })
        if ((await groupButton.getAttribute('aria-expanded')) !== 'true') await groupButton.click()
      }
      const link = nav.getByRole('link', { name: item.title, exact: true })
      // While the group expands, its links are clipped. Playwright's click() scrolls the clipped
      // container to reach the link, so the link can move between mousedown and mouseup and the
      // click is lost. Wait until it is fully shown (ratio counts clipping by parents).
      await expect(link).toBeInViewport({ ratio: 1 })
      await link.click()

      await expect(page.getByRole('heading', { level: 1 })).toHaveText(item.title)
      await expect(page).toHaveURL(new RegExp(`/ui-automation-playground/${item.path}$`))
    })
  }

  test('deep link renders the page directly', async ({ page }) => {
    await page.goto('forms/layouts')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Form Layouts')
  })

  test('unknown route shows a not-found page with a way back', async ({ page }) => {
    await page.goto('this-page-does-not-exist')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
    await page.getByRole('link', { name: 'Back to Dashboard' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
  })

  test('theme toggle switches to dark and survives a reload', async ({ page }) => {
    await page.goto('./')
    const html = page.locator('html')
    await expect(html).toHaveAttribute('data-mantine-color-scheme', 'light')

    await page.getByRole('button', { name: 'Toggle color scheme' }).click()
    await expect(html).toHaveAttribute('data-mantine-color-scheme', 'dark')

    await page.reload()
    await expect(html).toHaveAttribute('data-mantine-color-scheme', 'dark')
  })

  test('collapsed sidebar still reaches every page', async ({ page }) => {
    await page.goto('./')
    const nav = page.getByRole('navigation', { name: 'Main menu' })
    await expect(nav.getByText('Form Layouts')).toBeHidden() // groups start collapsed except the active one

    await page.getByRole('button', { name: 'Toggle sidebar' }).click()
    await expect(nav.getByText('Dashboard', { exact: true })).toBeHidden()

    // Icons keep accessible names, so a collapsed menu is still usable.
    await nav.getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')

    await nav.getByRole('button', { name: 'Forms', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Datepicker' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Datepicker')
  })
})

const heading = (page: Page, title: string) =>
  page.getByRole('heading', { level: 1, name: title, exact: true })
const mainMenu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' })
const menuLink = (page: Page, title: string) =>
  mainMenu(page).getByRole('link', { name: title, exact: true })
const sidebarToggle = (page: Page) => page.getByRole('button', { name: 'Toggle sidebar' })
// Playwright has no role or label for "nothing is focused": the browser then reports <body>.
const nothing = (page: Page) => page.locator('body')

// Tests are type-checked without the DOM types, so the window's shape is spelled out here.
type Win = {
  scrollY: number
  innerHeight: number
  scrollTo: (x: number, y: number) => void
  document: { documentElement: { scrollHeight: number } }
}
const scrollTop = (page: Page) => page.evaluate(() => (globalThis as unknown as Win).scrollY)
const maxScroll = (page: Page) =>
  page.evaluate(() => {
    const win = globalThis as unknown as Win
    return win.document.documentElement.scrollHeight - win.innerHeight
  })

/** Scrolls the window far enough that the page's h1 is out of view and returns the position. */
async function scrollPastHeading(page: Page, title: string, position: number) {
  await page.evaluate((y) => (globalThis as unknown as Win).scrollTo(0, y), position)
  await expect(heading(page, title)).not.toBeInViewport()
  const scrolled = await scrollTop(page)
  expect(scrolled, 'the page is scrolled').toBeGreaterThan(0)
  return scrolled
}

// For checks that something did NOT happen (rule 8): on a paused clock, `settle` runs every timer
// and animation frame that a late focus or scroll change could be waiting for.
const T = new Date('2027-01-15T10:00:00').getTime()
async function openPaused(page: Page, path: string) {
  await page.clock.install({ time: T })
  await page.goto(path)
  await page.clock.pauseAt(T + 60_000)
}
const settle = (page: Page) => page.clock.runFor(1000)

test.describe('focus after a page change', () => {
  for (const how of ['click', 'Enter'] as const) {
    test(`a link inside a page, by ${how}, moves focus to the new heading`, async ({ page }) => {
      await page.goto('auth/login')
      const link = page.getByRole('main').getByRole('link', { name: 'Create an account' })
      if (how === 'click') await link.click()
      else await link.press('Enter')

      // First the heading: Tab alone would reach "Full name" from an unfocused page too.
      await expect(heading(page, 'Register')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('textbox', { name: 'Full name' })).toBeFocused()
    })
  }

  test('the link on the not-found page moves focus to the new heading', async ({ page }) => {
    await page.goto('this-page-does-not-exist')
    await page.getByRole('link', { name: 'Back to Dashboard' }).click()
    await expect(heading(page, 'Dashboard')).toBeFocused()
  })

  test('Back with focus in a field moves focus to the heading', async ({ page }) => {
    await page.goto('auth/login')
    await page.getByRole('main').getByRole('link', { name: 'Create an account' }).click()
    const field = page.getByRole('textbox', { name: 'Full name' })
    await field.click()
    await expect(field).toBeFocused()

    await page.goBack()
    await expect(heading(page, 'Login')).toBeFocused()
  })

  test('a menu link keeps focus', async ({ page }) => {
    await openPaused(page, 'forms/layouts')
    await menuLink(page, 'Datepicker').click()

    await expect(heading(page, 'Datepicker')).toBeVisible()
    await settle(page)
    await expect(menuLink(page, 'Datepicker')).toBeFocused()
  })

  test("the collapsed menu's group button has focus after choosing a page", async ({ page }) => {
    await openPaused(page, './')
    await sidebarToggle(page).click()
    await expect(sidebarToggle(page)).toHaveAttribute('aria-expanded', 'false')
    await settle(page)

    const group = mainMenu(page).getByRole('button', { name: 'Forms', exact: true })
    await group.click()
    await settle(page)
    const item = page.getByRole('menuitem', { name: 'Datepicker' })
    await expect(item).toBeVisible()
    await item.click()

    await expect(heading(page, 'Datepicker')).toBeVisible()
    await settle(page)
    await expect(item).toBeHidden()
    await expect(group).toBeFocused()
  })

  test('the first load does not move focus', async ({ page }) => {
    await openPaused(page, 'forms/layouts')
    await expect(heading(page, 'Form Layouts')).toBeVisible()
    await settle(page)
    await expect(nothing(page)).toBeFocused()
  })

  test('a reload does not move focus', async ({ page }) => {
    await openPaused(page, 'auth/login')
    await expect(heading(page, 'Login')).toBeVisible()

    await page.reload()
    await page.clock.pauseAt(T + 120_000)
    await expect(heading(page, 'Login')).toBeVisible()
    await settle(page)
    await expect(nothing(page)).toBeFocused()
  })

  // A reload keeps the history state of the navigation before it, so it can look like a new one.
  test('a reload after a page change does not move focus', async ({ page }) => {
    await openPaused(page, 'auth/login')
    await page.getByRole('main').getByRole('link', { name: 'Create an account' }).click()
    await expect(heading(page, 'Register')).toBeVisible()

    await page.reload()
    await page.clock.pauseAt(T + 120_000)
    await expect(heading(page, 'Register')).toBeVisible()
    await settle(page)
    await expect(nothing(page)).toBeFocused()
  })
})

test.describe('scroll position after a page change', () => {
  test('a menu link opens the new page at the top', async ({ page }) => {
    await openPaused(page, 'forms/layouts')
    const scrolled = await scrollPastHeading(page, 'Form Layouts', await maxScroll(page))
    // hover() scrolls to the link if it has to, like click(): the position must not change by it.
    await menuLink(page, 'Datepicker').hover()
    expect(await scrollTop(page), 'reaching the link does not scroll').toBe(scrolled)
    await menuLink(page, 'Datepicker').click()

    await expect(heading(page, 'Datepicker')).toBeVisible()
    await settle(page)
    expect(await maxScroll(page), 'the new page can be scrolled').toBeGreaterThan(0)
    expect(await scrollTop(page)).toBe(0)
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test('Back restores the scroll position and focuses the heading', async ({ page }) => {
      await openPaused(page, 'forms/layouts')
      const middle = Math.round((await maxScroll(page)) / 2)
      const scrolled = await scrollPastHeading(page, 'Form Layouts', middle)

      await sidebarToggle(page).click()
      await settle(page)
      await menuLink(page, 'Datepicker').hover()
      expect(await scrollTop(page), 'opening the menu does not scroll').toBe(scrolled)
      await menuLink(page, 'Datepicker').click()
      await expect(heading(page, 'Datepicker')).toBeVisible()
      await settle(page)
      expect(await scrollTop(page), 'the other page is at the top').toBe(0)

      await page.goBack()
      await expect(heading(page, 'Form Layouts')).toBeVisible()
      await settle(page)
      await expect.poll(() => scrollTop(page)).toBe(scrolled)
      await expect(heading(page, 'Form Layouts')).toBeFocused()
      await settle(page)
      expect(await scrollTop(page), 'focusing the heading does not scroll').toBe(scrolled)
    })
  })
})

test.describe('keyboard focus in a low window', () => {
  // Free space above and below a control. The focus ring takes 4 px: a 2 px gap and a 2 px line.
  const RING = 4
  // Far more stops than any page has (the longest, Smart Table, has 37).
  const MAX_STOPS = 150
  test.use({ viewport: { width: 1280, height: 400 } })

  // CSS: "whatever has focus" has no role, label or text of its own.
  const focusedInMain = (page: Page) => page.getByRole('main').locator(':focus')
  // The last control before the page's own ones. Role locators skip the links of collapsed groups.
  const endOfMenu = (page: Page) =>
    mainMenu(page).getByRole('link').or(mainMenu(page).getByRole('button')).last()

  // The paused clock makes the walk repeatable: a hover card or tooltip that opens on focus is open
  // (or closed) before the next key, and "today" in the calendars is always the same day.
  async function openPage(page: Page, { title, path }: (typeof menu)[number]) {
    await page.clock.install({ time: T })
    await page.goto(path)
    await expect(heading(page, title)).toBeVisible()
    if (title === 'Charts') {
      // CSS: the drawings are aria-hidden, without role, label or text. The charts load in a script
      // of their own and draw nothing on a paused clock, so this comes before pauseAt.
      const drawings = page.getByRole('main').getByRole('img').locator('svg, canvas')
      await expect(drawings).toHaveCount(3)
    }
    await page.clock.pauseAt(T + 60_000)
    await settle(page)
  }

  /** The focused control as a user would name it, e.g. `button "Sign in"`. */
  async function describeControl(control: Locator) {
    const [firstLine] = (await control.ariaSnapshot()).split('\n')
    return firstLine.replace(/^- /, '').replace(/:$/, '')
  }

  /** The box of what a user sees of the control. */
  async function visibleBox(control: Locator, name: string) {
    const isSeen = (target: Locator) =>
      target.evaluate((element) =>
        (element as unknown as { checkVisibility: (options: object) => boolean }).checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }),
      )
    // XPath: a switch is a transparent input, and the track drawn for it is the element next to it,
    // which is aria-hidden and has no text.
    const seen = (await isSeen(control))
      ? control
      : control.locator('xpath=following-sibling::*[1]')
    expect(await isSeen(seen), `${name}: the test can't tell what a user sees of it`).toBe(true)
    const box = await seen.boundingBox()
    if (!box) throw new Error(`${name} has no box`)
    // A hidden 1 px input would pass every check of its position.
    expect(Math.min(box.width, box.height), `${name}: size of what is seen`).toBeGreaterThan(10)
    return box
  }

  /** Presses `key` until focus leaves the main area and checks the position at every stop. */
  async function walk(page: Page, key: 'Tab' | 'Shift+Tab') {
    const header = await page.getByRole('banner').boundingBox()
    if (!header) throw new Error('the header has no box')
    expect(header.y, 'the header is at the top').toBe(0)
    expect(header.height, 'the header has a height').toBeGreaterThan(0)
    const windowHeight = page.viewportSize()?.height
    if (!windowHeight) throw new Error('the window has no fixed size')

    const control = focusedInMain(page)
    const stops: string[] = []
    for (;;) {
      await page.keyboard.press(key)
      await settle(page)
      if ((await control.count()) === 0) break

      const name = await describeControl(control)
      stops.push(name)
      expect(
        stops.length,
        `${key} never leaves the main area; the last stops: ${stops.slice(-5).join(', ')}`,
      ).toBeLessThanOrEqual(MAX_STOPS)

      const { y, height } = await visibleBox(control, name)
      const bottom = y + height
      const where = `stop ${stops.length}, ${name}, is at y ${y.toFixed(1)} to ${bottom.toFixed(1)}`
      // Soft: one run names every control that is hidden, not only the first.
      expect
        .soft(y, `${where}: too close to the header, or under it (it ends at ${header.height})`)
        .toBeGreaterThanOrEqual(header.height + RING)
      expect
        .soft(
          bottom,
          `${where}: too close to the window's bottom edge (${windowHeight}), or below it`,
        )
        .toBeLessThanOrEqual(windowHeight - RING)
    }
    expect(stops.length, 'controls visited in the main area').toBeGreaterThan(0)
  }

  for (const item of menu) {
    test(`Tab through "${item.title}" keeps every control in sight`, async ({ page }) => {
      await openPage(page, item)
      await endOfMenu(page).focus()
      await expect(endOfMenu(page)).toBeFocused()
      await settle(page)
      expect(await scrollTop(page), 'the walk starts at the top of the page').toBe(0)

      await walk(page, 'Tab')
      // The page's last control is the document's last one, so focus goes to the browser itself.
      // CSS: "nothing has focus" has no role or label; <body> doesn't count as focused then.
      await expect(page.locator(':focus')).toHaveCount(0)
    })

    test(`Shift+Tab through "${item.title}" keeps every control in sight`, async ({ page }) => {
      await openPage(page, item)
      // With nothing focused, the first Shift+Tab goes to the document's last control.
      await expect(nothing(page)).toBeFocused()

      await walk(page, 'Shift+Tab')
      await expect(endOfMenu(page)).toBeFocused()
    })
  }

  test('with a larger browser font, Shift+Tab keeps every control clear of the taller header', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 600 })
    await openPage(page, { group: 'Overlays', title: 'Tooltip', path: 'overlays/tooltip' })
    const headerHeight = async () => (await page.getByRole('banner').boundingBox())?.height ?? 0
    const usual = await headerHeight()
    expect(usual, 'the header has a height').toBeGreaterThan(0)

    // The browser's default is 16 px, and the header's height follows it.
    await page.addStyleTag({ content: 'html { font-size: 24px }' })
    await expect
      .poll(headerHeight, { message: 'the header grows with the font' })
      .toBeCloseTo((usual * 24) / 16, 0)
    await settle(page)
    await expect(nothing(page)).toBeFocused()
    expect(await scrollTop(page), 'the walk starts at the top of the page').toBe(0)

    await walk(page, 'Shift+Tab')
    await expect(endOfMenu(page)).toBeFocused()
  })
})

test.describe('menu on a narrow screen', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  async function chooseInMenu(page: Page, title: string) {
    await sidebarToggle(page).click()
    await expect(sidebarToggle(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(menuLink(page, title)).toBeInViewport({ ratio: 1 }) // the menu has slid in
    await menuLink(page, title).click()
  }

  async function expectMenuClosed(page: Page) {
    await expect(sidebarToggle(page)).toHaveAttribute('aria-expanded', 'false')
    // CSS locator: a closed menu may leave the accessibility tree, and a role locator that finds
    // nothing would pass here.
    const nav = page.locator('nav[aria-label="Main menu"]')
    await expect(nav).toHaveCount(1)
    await expect(nav).not.toBeInViewport()
  }

  // 767 px is the last width with the phone layout.
  for (const width of [390, 767]) {
    test(`at ${width} px, Tab skips the closed menu`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto('auth/login')
      await expect(heading(page, 'Login')).toBeVisible()
      await expectMenuClosed(page)

      const themeToggle = page.getByRole('button', { name: 'Toggle color scheme' })
      await themeToggle.focus()
      await expect(themeToggle).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused()
    })
  }

  test('choosing a page closes the menu and focuses its heading', async ({ page }) => {
    await page.goto('forms/layouts')
    await chooseInMenu(page, 'Datepicker')
    await expectMenuClosed(page)
    await expect(heading(page, 'Datepicker')).toBeFocused()
  })

  test('choosing the open page closes the menu and focuses its heading', async ({ page }) => {
    await page.goto('forms/layouts')
    await chooseInMenu(page, 'Form Layouts')
    await expectMenuClosed(page)
    await expect(heading(page, 'Form Layouts')).toBeFocused()
  })

  test('the closed menu works after the window is made wide', async ({ page }) => {
    await page.goto('forms/layouts')
    await expect(heading(page, 'Form Layouts')).toBeVisible()
    await expectMenuClosed(page)

    await page.setViewportSize({ width: 1280, height: 720 })
    await expect(menuLink(page, 'Datepicker')).toBeInViewport({ ratio: 1 })
    await menuLink(page, 'Datepicker').click()
    await expect(heading(page, 'Datepicker')).toBeVisible()
  })

  test('at 768 px the menu is open and its links work', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 844 })
    await page.goto('forms/layouts')
    await expect(sidebarToggle(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(menuLink(page, 'Datepicker')).toBeInViewport({ ratio: 1 })
    await menuLink(page, 'Datepicker').click()
    await expect(heading(page, 'Datepicker')).toBeVisible()
  })
})

const header = (page: Page) => page.getByRole('banner')
const siteName = (page: Page) =>
  header(page).getByRole('heading', { name: 'UI Automation Playground' })
const DESCRIPTION = 'A practice website for UI test automation'
const siteDescription = (page: Page) => header(page).getByText(DESCRIPTION, { exact: true })

async function openAt(page: Page, width: number) {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('./')
  await expect(heading(page, 'Dashboard')).toBeVisible()
}

type Area = { left: number; top: number; right: number; bottom: number }

/**
 * The area an element takes on the screen: its box together with its content, line by line.
 * Text that spills out of its box is not in boundingBox().
 */
const paintedArea = (target: Locator) =>
  target.evaluate((element) => {
    type Rects = { getClientRects: () => Iterable<Area> }
    type Doc = {
      createRange: () => Rects & { selectNodeContents: (node: unknown) => void }
    }
    const content = (globalThis as unknown as { document: Doc }).document.createRange()
    content.selectNodeContents(element)
    const rects = [...(element as unknown as Rects).getClientRects(), ...content.getClientRects()]
    return {
      left: Math.min(...rects.map((rect) => rect.left)),
      top: Math.min(...rects.map((rect) => rect.top)),
      right: Math.max(...rects.map((rect) => rect.right)),
      bottom: Math.max(...rects.map((rect) => rect.bottom)),
    }
  })

const describeArea = ({ left, top, right, bottom }: Area) =>
  `x ${left.toFixed(1)} to ${right.toFixed(1)}, y ${top.toFixed(1)} to ${bottom.toFixed(1)}`

test.describe('site description', () => {
  async function measure(page: Page) {
    await expect(siteName(page)).toBeVisible()
    await expect(siteDescription(page)).toBeVisible()
    const name = await paintedArea(siteName(page))
    const description = await paintedArea(siteDescription(page))
    const where = `description (${describeArea(description)}), site name (${describeArea(name)})`
    return { name, description, where }
  }

  // 768 px is the first width with the desktop layout, 767 px the last one with the phone layout.
  for (const width of [1280, 768]) {
    test(`at ${width} px, the description is to the right of the site name`, async ({ page }) => {
      await openAt(page, width)
      const { name, description, where } = await measure(page)
      expect(
        description.left,
        `the description starts after the site name ends: ${where}`,
      ).toBeGreaterThanOrEqual(name.right)
      expect(
        description.top < name.bottom && name.top < description.bottom,
        `the description and the site name are in one row: ${where}`,
      ).toBe(true)
    })
  }

  for (const width of [767, 390, 320]) {
    test(`at ${width} px, the description is under the site name`, async ({ page }) => {
      await openAt(page, width)
      const { name, description, where } = await measure(page)
      expect(
        description.top,
        `the description starts below the site name: ${where}`,
      ).toBeGreaterThanOrEqual(name.bottom)
      expect(
        description.left < name.right && name.left < description.right,
        `the description and the site name are in one column: ${where}`,
      ).toBe(true)
    })
  }

  for (const { title, path } of [
    { title: 'Dashboard', path: './' },
    { title: 'Form Layouts', path: 'forms/layouts' },
  ]) {
    test(`"${title}" has one meta description`, async ({ page }) => {
      await page.goto(path)
      await expect(heading(page, title)).toBeVisible()
      // CSS: a <meta> is not shown, so it has no role, label or text.
      const meta = page.locator('meta[name="description"]')
      await expect(meta).toHaveCount(1)
      await expect(meta).toHaveAttribute('content', DESCRIPTION)
    })
  }
})

// The link leads to another site, so no test clicks it: the attributes are what is checked.
test.describe('exercises link in the header', () => {
  const exercisesLink = (page: Page) =>
    header(page).getByRole('link', { name: 'Exercises (opens in a new tab)', exact: true })
  const linkText = (page: Page) => exercisesLink(page).getByText('Exercises', { exact: true })

  for (const width of [1280, 390]) {
    test(`at ${width} px, the link is named and opens the exercises in a new tab`, async ({
      page,
    }) => {
      await openAt(page, width)
      await expect(exercisesLink(page)).toHaveAccessibleName('Exercises (opens in a new tab)')
      await expect(exercisesLink(page)).toHaveAttribute(
        'href',
        'https://github.com/olgakren/ui-automation-playground/blob/main/docs/exercises.md',
      )
      await expect(exercisesLink(page)).toHaveAttribute('target', '_blank')
      await expect(exercisesLink(page)).toHaveAttribute('rel', 'noopener')
    })
  }

  test('at 768 px, the link shows its text', async ({ page }) => {
    await openAt(page, 768)
    await expect(exercisesLink(page)).toBeVisible()
    await expect(linkText(page)).toBeVisible()
  })

  // 767 px is the last width with the phone layout.
  for (const width of [390, 767]) {
    test(`at ${width} px, the link shows only its icon`, async ({ page }) => {
      await openAt(page, width)
      await expect(exercisesLink(page)).toBeVisible()
      // CSS: the icon is decorative, without role, label or text.
      await expect(exercisesLink(page).locator('svg')).toBeVisible()
      // toBeHidden also passes when nothing matches, so the text has to be there first.
      await expect(linkText(page)).toHaveCount(1)
      await expect(linkText(page)).toBeHidden()
    })
  }

  for (const width of [768, 390]) {
    test(`at ${width} px, Tab reaches the link between the menu and theme buttons`, async ({
      page,
    }) => {
      await openAt(page, width)
      await sidebarToggle(page).focus()
      await expect(sidebarToggle(page)).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(exercisesLink(page)).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: 'Toggle color scheme' })).toBeFocused()
    })
  }

  // How many lines the site name and the description take depends on the font, so it is not checked.
  for (const width of [768, 390, 320]) {
    test(`at ${width} px, the header's content fits without overlaps`, async ({ page }) => {
      await openAt(page, width)
      const items: { name: string; target: Locator }[] = [
        { name: 'menu button', target: sidebarToggle(page) },
        { name: 'site name', target: siteName(page) },
        { name: 'description', target: siteDescription(page) },
        { name: 'exercises link', target: exercisesLink(page) },
        {
          name: 'theme button',
          target: header(page).getByRole('button', { name: 'Toggle color scheme' }),
        },
      ]
      // A control added later must be measured too.
      await expect(
        header(page).getByRole('button').or(header(page).getByRole('link')),
        'the controls in the header are the three measured here',
      ).toHaveCount(3)

      const bar = await header(page).boundingBox()
      if (!bar) throw new Error('the header has no box')
      expect(bar.x, "the header starts at the window's left edge").toBe(0)
      expect(bar.width, 'the header is as wide as the window').toBe(width)

      const areas: { name: string; area: Area }[] = []
      for (const { name, target } of items) {
        await expect(target).toBeVisible()
        areas.push({ name, area: await paintedArea(target) })
      }

      // Soft: one run names every item that is out of place, not only the first.
      for (const { name, area } of areas) {
        const inside =
          area.left >= bar.x &&
          area.right <= bar.x + bar.width &&
          area.top >= bar.y &&
          area.bottom <= bar.y + bar.height
        expect
          .soft(
            inside,
            `${name} (${describeArea(area)}) is inside the ${bar.height} px high header`,
          )
          .toBe(true)
      }
      for (const [index, first] of areas.entries()) {
        for (const second of areas.slice(index + 1)) {
          const apart =
            first.area.right <= second.area.left ||
            second.area.right <= first.area.left ||
            first.area.bottom <= second.area.top ||
            second.area.bottom <= first.area.top
          expect
            .soft(
              apart,
              `${first.name} (${describeArea(first.area)}) and ${second.name} (${describeArea(second.area)}) don't overlap`,
            )
            .toBe(true)
        }
      }

      const contentWidth = await page.evaluate(
        () =>
          (globalThis as unknown as { document: { documentElement: { scrollWidth: number } } })
            .document.documentElement.scrollWidth,
      )
      expect(contentWidth, 'the page does not scroll sideways').toBeLessThanOrEqual(width)
    })
  }
})

test.describe('site icon', () => {
  test('the icon the page links to answers 200 as an SVG', async ({ page }) => {
    await page.goto('./')
    // CSS: a <link> in the head is not shown, so it has no role, label or text.
    const icon = page.locator('head link[rel~="icon"]')
    await expect(icon).toHaveCount(1)
    const href = await icon.getAttribute('href')
    if (!href) throw new Error('the icon link has no address')

    const address = new URL(href, page.url())
    expect(address.origin, 'the icon is on this site').toBe(new URL(page.url()).origin)
    const response = await page.request.get(address.href)
    expect(response.status(), `status of ${href}`).toBe(200)
    expect(response.headers()['content-type']).toContain('image/svg+xml')
    expect(await response.text()).toContain('<svg')
  })
})

// The test server answers like GitHub Pages (no SPA fallback), so these status codes are real.
test.describe('HTTP status of direct visits', () => {
  test('every page in the sidebar answers 200 when opened directly', async ({ page }) => {
    await page.goto('./')
    // Collapsed groups keep their links in the DOM but hidden; we only need the hrefs.
    const links = page
      .getByRole('navigation', { name: 'Main menu' })
      .getByRole('link', { includeHidden: true })
    await expect(links).toHaveCount(menu.length)

    const pages: { href: string; title: string }[] = []
    for (const link of await links.all()) {
      pages.push({
        href: (await link.getAttribute('href')) ?? '',
        title: ((await link.textContent()) ?? '').trim(),
      })
    }
    expect(pages.map((p) => p.href).sort()).toEqual(
      menu.map((m) => `/ui-automation-playground/${m.path}`).sort(),
    )

    for (const { href, title } of pages) {
      await test.step(`${title} (${href})`, async () => {
        const response = await page.goto(href)
        expect.soft(response?.status(), `status of ${href}`).toBe(200)
        await expect.soft(page.getByRole('heading', { level: 1 })).toHaveText(title)
      })
    }
  })

  for (const path of ['this-page-does-not-exist', 'tables/this-does-not-exist']) {
    test(`unknown URL "${path}" answers 404 and shows the not-found page`, async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.status()).toBe(404)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
    })
  }
})
