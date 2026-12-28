import { expect, test, type Page } from '@playwright/test'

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
