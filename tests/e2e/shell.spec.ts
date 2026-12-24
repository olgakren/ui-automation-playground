import { expect, test } from '@playwright/test'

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
