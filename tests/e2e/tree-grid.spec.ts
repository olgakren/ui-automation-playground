import { expect, test, type Locator, type Page } from '@playwright/test'

// Nothing on this page is timed: no debounce, no delay, no transition that shows, hides or moves
// anything. So the tests don't pause the clock, except "searches without a delay", which does it to
// prove that there is no debounce.
//
// "Changed nothing" is checked with expectView: every row in order, the status and the sorting, not
// only the row under test.

const COLUMNS = ['Name', 'Size', 'Kind', 'Items'] as const
type Column = (typeof COLUMNS)[number]
type Sort = [Column, 'ascending' | 'descending']

// The expected trees. Two spaces per level, then "+" for a collapsed folder, "-" for an expanded
// one and "·" for a row that can't expand.
const START_TREE = ['+ Pictures', '+ Documents', '· Notes.txt', '+ Music', '· Annual report.pdf']

const DOCUMENTS_OPEN = [
  '+ Pictures',
  '- Documents',
  '  + Reports',
  '  · Drafts',
  '  + Letters',
  '  · Packing list.txt',
  '· Notes.txt',
  '+ Music',
  '· Annual report.pdf',
]

const REPORTS_OPEN = [
  '+ Pictures',
  '- Documents',
  '  - Reports',
  '    · Spring report.pdf',
  '    · Budget.xlsx',
  '    · Autumn report.pdf',
  '  · Drafts',
  '  + Letters',
  '  · Packing list.txt',
  '· Notes.txt',
  '+ Music',
  '· Annual report.pdf',
]

const ALL_OPEN = [
  '- Pictures',
  '  · Garden.jpg',
  '  - Holidays',
  '    · Mountains.jpg',
  '    · Beach.jpg',
  '- Documents',
  '  - Reports',
  '    · Spring report.pdf',
  '    · Budget.xlsx',
  '    · Autumn report.pdf',
  '  · Drafts',
  '  - Letters',
  '    · Thank-you letter.txt',
  '  · Packing list.txt',
  '· Notes.txt',
  '- Music',
  '  · Rain sounds.mp3',
  '· Annual report.pdf',
]

const BEACH = ['- Pictures', '  - Holidays', '    · Beach.jpg']
const REPORT = [
  '- Documents',
  '  - Reports',
  '    · Spring report.pdf',
  '    · Budget.xlsx',
  '    · Autumn report.pdf',
  '· Annual report.pdf',
]

// A folder comes after the folder it is in, so opening them in this order works.
const FOLDERS = ['Pictures', 'Holidays', 'Documents', 'Reports', 'Letters', 'Music']
const TOTAL = '18 items in total.'
const NO_MATCH = 'No matching items'

const nameOf = (line: string) => line.trim().slice(2)

const main = (page: Page) => page.getByRole('main')
const table = (page: Page) => page.getByRole('treegrid', { name: 'Files', exact: true })
const status = (page: Page) => page.getByRole('status')
const search = (page: Page) => main(page).getByRole('textbox', { name: 'Search by name' })
const header = (page: Page, name: Column) =>
  table(page).getByRole('columnheader', { name, exact: true })
const sortButton = (page: Page, name: Column) =>
  header(page, name).getByRole('button', { name, exact: true })

// The first rowgroup is the table head.
const body = (page: Page) => table(page).getByRole('rowgroup').nth(1)
const rows = (page: Page) => body(page).getByRole('row', { includeHidden: true })
// A folder's Name cell is named with its button too: "Expand Pictures Pictures".
const row = (page: Page, name: string) => {
  const escaped = name.replace('.', '\\.')
  return body(page)
    .getByRole('row')
    .filter({
      has: page.getByRole('gridcell', {
        name: new RegExp(`^(?:(?:Expand|Collapse) ${escaped} )?${escaped}$`),
      }),
    })
}
const folderButton = (page: Page, name: string) =>
  body(page).getByRole('button', { name, exact: true })

async function openPage(page: Page) {
  await page.goto('tables/tree-grid')
  await expect(page.getByRole('heading', { level: 1, name: 'Tree Grid' })).toBeVisible()
}

type Row = {
  name: string
  level: string | null
  posinset: string | null
  setsize: string | null
  expanded: string | null
  buttons: (string | null)[]
  visible: boolean
}

// Every body row at one moment, hidden ones too. The name is the Name cell's text without its
// button. The tests' tsconfig has no DOM lib, hence the types.
const readRows = (page: Page): Promise<{ shown: Row; tabindex: string | null }[]> =>
  rows(page).evaluateAll((elements) => {
    type El = {
      textContent: string
      getAttribute: (name: string) => string | null
      querySelectorAll: (selector: string) => Iterable<El>
      cloneNode: (deep: boolean) => El
      remove: () => void
      checkVisibility: () => boolean
      cells: El[]
    }
    return (elements as unknown as El[]).map((element) => {
      const nameCell = element.cells[0].cloneNode(true)
      for (const button of nameCell.querySelectorAll('button')) button.remove()
      return {
        shown: {
          name: nameCell.textContent.trim(),
          level: element.getAttribute('aria-level'),
          posinset: element.getAttribute('aria-posinset'),
          setsize: element.getAttribute('aria-setsize'),
          expanded: element.getAttribute('aria-expanded'),
          buttons: [...element.querySelectorAll('button')].map((b) => b.getAttribute('aria-label')),
          visible: element.checkVisibility(),
        },
        tabindex: element.getAttribute('tabindex'),
      }
    })
  })

// Position and set size come from the siblings in the expected list itself.
function parseTree(lines: string[]): Row[] {
  const items = lines.map((line) => ({
    name: nameOf(line),
    mark: line.trim()[0],
    level: line.search(/\S/) / 2 + 1,
  }))
  const siblings = (index: number) => {
    const { level } = items[index]
    let from = index
    while (from > 0 && items[from - 1].level >= level) from--
    let to = index
    while (to < items.length - 1 && items[to + 1].level >= level) to++
    return items.slice(from, to + 1).filter((item) => item.level === level)
  }
  return items.map((item, index) => {
    const set = siblings(index)
    return {
      name: item.name,
      level: String(item.level),
      posinset: String(set.indexOf(item) + 1),
      setsize: String(set.length),
      expanded: item.mark === '·' ? null : String(item.mark === '-'),
      buttons:
        item.mark === '·' ? [] : [`${item.mark === '-' ? 'Collapse' : 'Expand'} ${item.name}`],
      visible: true,
    }
  })
}

// Every body row in order, each with its name, level, position among its siblings, expansion and
// button, or that it has none.
const expectTree = (page: Page, lines: string[]) =>
  expect.poll(async () => (await readRows(page)).map((r) => r.shown)).toEqual(parseTree(lines))

async function expectSorted(page: Page, sort?: Sort) {
  for (const name of COLUMNS) {
    const expected = sort && sort[0] === name ? sort[1] : 'none'
    await expect(header(page, name)).toHaveAttribute('aria-sort', expected)
  }
}

// The whole visible state.
async function expectView(page: Page, tree: string[], statusText = TOTAL, sort?: Sort) {
  await expect(status(page)).toHaveText(statusText)
  await expectTree(page, tree)
  await expectSorted(page, sort)
}

async function expectNoMatches(page: Page) {
  await expect(rows(page)).toHaveText([NO_MATCH])
  await expect(rows(page)).toBeVisible()
  await expect(rows(page)).not.toHaveAttribute('aria-level')
  await expect(rows(page)).not.toHaveAttribute('tabindex')
  await expect(status(page)).toHaveText('No matching items.')
}

// The only row in the Tab order.
const expectCurrent = (page: Page, name: string) =>
  expect
    .poll(async () =>
      (await readRows(page)).filter((r) => r.tabindex === '0').map((r) => r.shown.name),
    )
    .toEqual([name])

async function expand(page: Page, ...names: string[]) {
  for (const name of names) {
    await folderButton(page, `Expand ${name}`).click()
    await expect(folderButton(page, `Collapse ${name}`)).toBeVisible()
  }
}

// Tab from the last control before the rows.
async function tabIntoRows(page: Page) {
  await sortButton(page, 'Items').focus()
  await page.keyboard.press('Tab')
}

// CSS, because "the focused element, whatever it is" has no role.
const expectFocusOutsideTable = (page: Page) => expect(table(page).locator(':focus')).toHaveCount(0)

const scrollY = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { scrollY: number }).scrollY)

const boxOf = async (locator: Locator) => (await locator.boundingBox())!

test.beforeEach(async ({ page }, testInfo) => {
  // This one installs its clock before the page opens.
  if (testInfo.title !== 'searches without a delay') await openPage(page)
})

test.describe('Tree', () => {
  test('starts collapsed', async ({ page }) => {
    await expectView(page, START_TREE)
    await expect(body(page).getByRole('gridcell')).toHaveText([
      ...['Pictures', '—', 'Folder', '2'],
      ...['Documents', '—', 'Folder', '4'],
      ...['Notes.txt', '3 KB', 'Text', '—'],
      ...['Music', '—', 'Folder', '1'],
      ...['Annual report.pdf', '1.5 MB', 'PDF', '—'],
    ])
    // Not through expectTree, so that a mistake in its own counting can't hide one on the page.
    for (const [index, name] of START_TREE.map(nameOf).entries()) {
      await expect(row(page, name)).toHaveAttribute('aria-level', '1')
      await expect(row(page, name)).toHaveAttribute('aria-posinset', String(index + 1))
      await expect(row(page, name)).toHaveAttribute('aria-setsize', '5')
    }
    await expect(main(page).getByText('Garden.jpg')).toHaveCount(0)
    await expect(search(page)).toHaveValue('')
    await expect(main(page).getByText('Search by name', { exact: true })).toBeVisible()

    await expect(table(page).getByRole('columnheader')).toHaveText([...COLUMNS])
    for (const name of COLUMNS) {
      await expect(sortButton(page, name)).toBeVisible()
      // CSS, because an aria-hidden icon has no role to find it by.
      await expect(sortButton(page, name).locator('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  test('shows every item with its cells', async ({ page }) => {
    await expand(page, ...FOLDERS)
    await expectView(page, ALL_OPEN)
    await expect(body(page).getByRole('gridcell')).toHaveText([
      ...['Pictures', '—', 'Folder', '2'],
      ...['Garden.jpg', '850 KB', 'Image', '—'],
      ...['Holidays', '—', 'Folder', '2'],
      ...['Mountains.jpg', '3.1 MB', 'Image', '—'],
      ...['Beach.jpg', '1.2 MB', 'Image', '—'],
      ...['Documents', '—', 'Folder', '4'],
      ...['Reports', '—', 'Folder', '3'],
      ...['Spring report.pdf', '2.4 MB', 'PDF', '—'],
      ...['Budget.xlsx', '96 KB', 'Spreadsheet', '—'],
      ...['Autumn report.pdf', '980 KB', 'PDF', '—'],
      ...['Drafts', '—', 'Folder', '0'],
      ...['Letters', '—', 'Folder', '1'],
      ...['Thank-you letter.txt', '4 KB', 'Text', '—'],
      ...['Packing list.txt', '12 KB', 'Text', '—'],
      ...['Notes.txt', '3 KB', 'Text', '—'],
      ...['Music', '—', 'Folder', '1'],
      ...['Rain sounds.mp3', '5.4 MB', 'Audio', '—'],
      ...['Annual report.pdf', '1.5 MB', 'PDF', '—'],
    ])
  })

  test('names are indented by level', async ({ page }) => {
    await expand(page, ...FOLDERS)
    await expectTree(page, ALL_OPEN)
    const nameX = async (name: string) =>
      (await boxOf(row(page, name).getByText(name, { exact: true }))).x
    const start = await nameX('Pictures')
    const indents = []
    for (const name of ALL_OPEN.map(nameOf)) {
      indents.push([name, Math.round((await nameX(name)) - start)])
    }
    // 24 px per level, the same for files and folders.
    expect(indents).toEqual(
      parseTree(ALL_OPEN).map(({ name, level }) => [name, 24 * (Number(level) - 1)]),
    )
  })

  test('expands and collapses with the button', async ({ page }) => {
    await folderButton(page, 'Expand Pictures').click()
    await expect(folderButton(page, 'Collapse Pictures')).toBeFocused()
    await expect(folderButton(page, 'Expand Pictures')).toHaveCount(0)
    await expectView(page, ['- Pictures', '  · Garden.jpg', '  + Holidays', ...START_TREE.slice(1)])

    await folderButton(page, 'Expand Holidays').click()
    await expect(folderButton(page, 'Collapse Holidays')).toBeFocused()
    await expectView(page, [...ALL_OPEN.slice(0, 5), ...START_TREE.slice(1)])
    await expect(row(page, 'Beach.jpg')).toHaveAttribute('aria-level', '3')
    await expect(row(page, 'Beach.jpg')).toHaveAttribute('aria-posinset', '2')
    await expect(row(page, 'Beach.jpg')).toHaveAttribute('aria-setsize', '2')

    await folderButton(page, 'Collapse Pictures').click()
    await expect(folderButton(page, 'Expand Pictures')).toBeFocused()
    // expectTree counts hidden rows too. The text is looked for in the whole DOM of the page.
    await expectView(page, START_TREE)
    for (const name of ['Garden.jpg', 'Holidays', 'Mountains.jpg', 'Beach.jpg']) {
      await expect(main(page).getByText(name)).toHaveCount(0)
    }
  })

  test('a nested folder keeps its state', async ({ page }) => {
    await expand(page, 'Documents', 'Reports')
    await expectView(page, REPORTS_OPEN)
    await folderButton(page, 'Collapse Documents').click()
    await expectView(page, START_TREE)
    await folderButton(page, 'Expand Documents').click()
    await expectView(page, REPORTS_OPEN)
  })

  test("the empty folder and files can't expand", async ({ page }) => {
    await expand(page, 'Documents')
    for (const [name, items] of [
      ['Drafts', '0'],
      ['Packing list.txt', '—'],
      ['Notes.txt', '—'],
    ]) {
      await expect(row(page, name)).toBeVisible()
      await expect(row(page, name)).not.toHaveAttribute('aria-expanded')
      await expect(row(page, name).getByRole('button', { includeHidden: true })).toHaveCount(0)
      await expect(row(page, name).getByRole('gridcell').nth(3)).toHaveText(items)
    }
    await row(page, 'Drafts').click()
    for (const key of ['ArrowRight', 'ArrowLeft']) {
      await page.keyboard.press(key)
      await expect(row(page, 'Drafts')).toBeFocused()
      await expectView(page, DOCUMENTS_OPEN)
    }
  })
})

test.describe('Keyboard', () => {
  test('Tab order', async ({ page }) => {
    await expectCurrent(page, 'Pictures')
    await tabIntoRows(page)
    await expect(row(page, 'Pictures')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(folderButton(page, 'Expand Pictures')).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(row(page, 'Pictures')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(folderButton(page, 'Expand Pictures')).toBeFocused()
    await page.keyboard.press('Tab')
    await expectFocusOutsideTable(page)
    await expectCurrent(page, 'Pictures')

    await row(page, 'Pictures').focus()
    await page.keyboard.press('End')
    await expect(row(page, 'Annual report.pdf')).toBeFocused()
    await expectCurrent(page, 'Annual report.pdf')
    await page.keyboard.press('Shift+Tab')
    await expect(sortButton(page, 'Items')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(row(page, 'Annual report.pdf')).toBeFocused()
    await page.keyboard.press('Tab')
    await expectFocusOutsideTable(page)
    await expectView(page, START_TREE)
  })

  test('Down, Up, Home, End', async ({ page }) => {
    await expand(page, 'Documents', 'Reports')
    const names = REPORTS_OPEN.map(nameOf)
    const last = names.length - 1
    await row(page, names[0]).focus()
    for (const name of names.slice(1)) {
      await page.keyboard.press('ArrowDown')
      await expect(row(page, name)).toBeFocused()
      await expectCurrent(page, name)
    }
    await page.keyboard.press('ArrowDown')
    await expect(row(page, names[last])).toBeFocused()
    for (const name of names.slice(0, -1).reverse()) {
      await page.keyboard.press('ArrowUp')
      await expect(row(page, name)).toBeFocused()
      await expectCurrent(page, name)
    }
    await page.keyboard.press('ArrowUp')
    await expect(row(page, names[0])).toBeFocused()

    for (const [key, name] of [
      ['End', names[last]],
      ['Home', names[0]],
      ['Control+End', names[last]],
      ['Control+Home', names[0]],
    ]) {
      await page.keyboard.press(key)
      await expect(row(page, name)).toBeFocused()
      await expectCurrent(page, name)
    }
    await expectView(page, REPORTS_OPEN)
  })

  test('Right and Left', async ({ page }) => {
    await row(page, 'Documents').focus()
    for (const [key, tree] of [
      ['ArrowLeft', START_TREE],
      ['ArrowRight', DOCUMENTS_OPEN],
      ['ArrowRight', DOCUMENTS_OPEN],
      ['ArrowLeft', START_TREE],
    ] as const) {
      await page.keyboard.press(key)
      await expect(row(page, 'Documents')).toBeFocused()
      await expectView(page, [...tree])
    }

    // On a file inside an open folder: Left doesn't go to the folder.
    await expand(page, 'Documents')
    await row(page, 'Packing list.txt').focus()
    for (const key of ['ArrowRight', 'ArrowLeft']) {
      await page.keyboard.press(key)
      await expect(row(page, 'Packing list.txt')).toBeFocused()
      await expectView(page, DOCUMENTS_OPEN)
    }
  })

  test('keys work on the button', async ({ page }) => {
    await folderButton(page, 'Expand Documents').focus()
    await page.keyboard.press('ArrowDown')
    await expect(row(page, 'Notes.txt')).toBeFocused()
    await folderButton(page, 'Expand Documents').focus()
    await page.keyboard.press('ArrowUp')
    await expect(row(page, 'Pictures')).toBeFocused()
    await folderButton(page, 'Expand Documents').focus()
    await page.keyboard.press('End')
    await expect(row(page, 'Annual report.pdf')).toBeFocused()
    await folderButton(page, 'Expand Documents').focus()
    await page.keyboard.press('Home')
    await expect(row(page, 'Pictures')).toBeFocused()
    await expectView(page, START_TREE)

    await folderButton(page, 'Expand Documents').focus()
    for (const [key, open] of [
      ['ArrowLeft', false],
      ['ArrowRight', true],
      ['ArrowRight', true],
      ['ArrowLeft', false],
      ['Enter', true],
      ['Enter', false],
      ['Space', true],
      ['Space', false],
    ] as const) {
      await page.keyboard.press(key)
      const name = open ? 'Collapse Documents' : 'Expand Documents'
      await expect(folderButton(page, name)).toBeFocused()
      await expectView(page, open ? DOCUMENTS_OPEN : START_TREE)
    }
  })

  test('every folder can be opened by keyboard only', async ({ page }) => {
    await search(page).focus()
    // The four sort buttons, then the current row.
    for (const name of COLUMNS) {
      await page.keyboard.press('Tab')
      await expect(sortButton(page, name)).toBeFocused()
    }
    await page.keyboard.press('Tab')
    await expect(row(page, 'Pictures')).toBeFocused()
    for (const line of ALL_OPEN) {
      const name = nameOf(line)
      await expect(row(page, name)).toBeFocused()
      if (FOLDERS.includes(name)) {
        await page.keyboard.press('ArrowRight')
        await expect(row(page, name)).toHaveAttribute('aria-expanded', 'true')
      }
      await page.keyboard.press('ArrowDown')
    }
    await expectView(page, ALL_OPEN)
    await expect(rows(page)).toHaveCount(18)
  })

  test("Enter and Space on a row don't toggle it", async ({ page }) => {
    await expand(page, 'Documents')
    for (const name of ['Pictures', 'Documents']) {
      await row(page, name).focus()
      for (const key of ['Enter', 'Space']) {
        await page.keyboard.press(key)
        await expect(row(page, name)).toBeFocused()
        await expectView(page, DOCUMENTS_OPEN)
      }
    }
  })

  test("keys don't scroll the page", async ({ page }) => {
    type Recorded = { key: string; prevented: boolean }
    await page.evaluate(() => {
      const target = globalThis as unknown as {
        recorded: Recorded[]
        addEventListener: (
          type: 'keydown',
          listener: (event: { key: string; defaultPrevented: boolean }) => void,
        ) => void
      }
      target.recorded = []
      target.addEventListener('keydown', (event) =>
        target.recorded.push({ key: event.key, prevented: event.defaultPrevented }),
      )
    })
    // What the listener has recorded since the last call.
    const recorded = () =>
      page.evaluate(() => (globalThis as unknown as { recorded: Recorded[] }).recorded.splice(0))

    const first = row(page, 'Pictures')
    const last = row(page, 'Annual report.pdf')
    const button = folderButton(page, 'Expand Documents')
    const opened = folderButton(page, 'Collapse Documents')
    for (const [where, target, key] of [
      ['the first row', first, 'ArrowUp'],
      ['the first row', first, 'ArrowDown'],
      ['the first row', first, 'Home'],
      ['the first row', first, 'End'],
      ['a collapsed folder', first, 'ArrowLeft'],
      ['the last row', last, 'ArrowDown'],
      ['the last row', last, 'ArrowUp'],
      ['the last row', last, 'End'],
      ['the last row', last, 'Home'],
      ['a file', last, 'ArrowRight'],
      ['a file', last, 'ArrowLeft'],
      ['a button', button, 'ArrowDown'],
      ['a button', button, 'ArrowUp'],
      ['a button', button, 'Home'],
      ['a button', button, 'End'],
      ['a button of a collapsed folder', button, 'ArrowLeft'],
      ['a button of a collapsed folder', button, 'ArrowRight'],
      ['a button of an expanded folder', opened, 'ArrowRight'],
      ['a button of an expanded folder', opened, 'ArrowLeft'],
      ['a row that expands', row(page, 'Documents'), 'ArrowRight'],
      ['a row that collapses', row(page, 'Documents'), 'ArrowLeft'],
    ] as const) {
      await test.step(`${key} on ${where}`, async () => {
        await target.focus()
        await page.keyboard.press(key)
        expect(await recorded()).toEqual([{ key, prevented: true }])
      })
    }
    await expectView(page, START_TREE)

    // Left to the browser. Dispatched, because a real press may go back.
    await expand(page, 'Documents')
    await row(page, 'Documents').focus()
    for (const target of [row(page, 'Documents'), opened]) {
      for (const init of [
        { key: 'ArrowLeft', altKey: true },
        { key: 'ArrowLeft', metaKey: true },
        { key: 'ArrowDown', metaKey: true },
        { key: 'ArrowDown', ctrlKey: true },
        { key: 'ArrowDown', shiftKey: true },
        { key: 'PageDown' },
        { key: 'a' },
      ]) {
        await target.dispatchEvent('keydown', { ...init, bubbles: true, cancelable: true })
        expect(await recorded()).toEqual([{ key: init.key, prevented: false }])
        await expect(row(page, 'Documents')).toBeFocused()
        await expectView(page, DOCUMENTS_OPEN)
      }
    }
    // Space on a row scrolls, as everywhere.
    await page.keyboard.press('Space')
    expect(await recorded()).toEqual([{ key: ' ', prevented: false }])
  })

  test('holding Enter on a folder button toggles it once', async ({ page }) => {
    await folderButton(page, 'Expand Pictures').focus()
    // Every down after the first is a repeat, as when the key is held. An even number: a page that
    // counts all of them ends up collapsed.
    for (let i = 0; i < 4; i++) await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    const open = ['- Pictures', '  · Garden.jpg', '  + Holidays', ...START_TREE.slice(1)]
    await expectView(page, open)
    await expect(folderButton(page, 'Collapse Pictures')).toBeFocused()

    // Separate presses all count.
    await page.keyboard.press('Enter')
    await expectView(page, START_TREE)
    await page.keyboard.press('Enter')
    await expectView(page, open)
    await expect(folderButton(page, 'Collapse Pictures')).toBeFocused()
  })

  test('holding Down moves on row by row', async ({ page }) => {
    await row(page, 'Pictures').focus()
    for (let i = 0; i < 3; i++) await page.keyboard.down('ArrowDown')
    await page.keyboard.up('ArrowDown')
    await expect(row(page, 'Music')).toBeFocused()
    await expectView(page, START_TREE)
  })

  test.describe('on a low window', () => {
    test.use({ viewport: { width: 1280, height: 400 } })

    test('the focused row is never covered or cut off', async ({ page }) => {
      await expand(page, ...FOLDERS)
      await expectTree(page, ALL_OPEN)
      const names = ALL_OPEN.map(nameOf)

      // toBeInViewport doesn't notice that the header covers the row, so the boxes are compared.
      const expectInSight = async (name: string) => {
        await expect(row(page, name)).toBeFocused()
        await expect(async () => {
          const banner = await boxOf(page.getByRole('banner'))
          const box = await boxOf(row(page, name))
          expect(banner.y).toBe(0)
          expect(banner.height).toBeGreaterThan(0)
          expect(box.y, `top of ${name}`).toBeGreaterThanOrEqual(banner.y + banner.height)
          expect(box.y + box.height, `bottom of ${name}`).toBeLessThanOrEqual(400)
        }).toPass({ timeout: 5000 })
      }

      await tabIntoRows(page)
      // The last expanded folder is current, so go to the first row first.
      await page.keyboard.press('Home')
      await expectInSight(names[0])
      for (const name of names.slice(1)) {
        await page.keyboard.press('ArrowDown')
        await expectInSight(name)
      }
      const bottom = await scrollY(page)
      expect(bottom).toBeGreaterThan(0)
      for (const name of names.slice(0, -1).reverse()) {
        await page.keyboard.press('ArrowUp')
        await expectInSight(name)
      }
      // The rows didn't fit: walking up had to scroll back.
      expect(await scrollY(page)).toBeLessThan(bottom)
      await page.keyboard.press('End')
      await expectInSight(names[names.length - 1])
      await page.keyboard.press('Home')
      await expectInSight(names[0])
    })

    for (const edge of ['header', 'bottom'] as const) {
      const where = edge === 'header' ? 'under the header' : 'cut off at the bottom'
      test(`Tab to a folder button that is ${where}`, async ({ page }) => {
        await expand(page, ...FOLDERS)
        await expectTree(page, ALL_OPEN)
        const documents = row(page, 'Documents')
        const button = folderButton(page, 'Collapse Documents')
        const banner = await boxOf(page.getByRole('banner'))
        const headerBottom = banner.y + banner.height
        await documents.focus()

        // Half of the row stays in sight, and half of its button, which is in the middle of it.
        const { y, height } = await boxOf(documents)
        const distance = Math.round(y + height / 2 - (edge === 'header' ? headerBottom : 400))
        const start = await scrollY(page)
        await page.evaluate(
          (by) =>
            (globalThis as unknown as { scrollBy: (x: number, y: number) => void }).scrollBy(0, by),
          distance,
        )
        await expect.poll(() => scrollY(page)).toBe(start + distance)
        await expect(documents).toBeFocused()

        // The setup: the button really is covered or cut off, but not completely.
        const before = await boxOf(button)
        const line = edge === 'header' ? headerBottom : 400
        expect(before.y).toBeLessThan(line)
        expect(before.y + before.height).toBeGreaterThan(line)

        await page.keyboard.press('Tab')
        await expect(button).toBeFocused()
        await expect(async () => {
          const box = await boxOf(button)
          expect(box.y, 'top of the button').toBeGreaterThanOrEqual(headerBottom)
          expect(box.y + box.height, 'bottom of the button').toBeLessThanOrEqual(400)
        }).toPass({ timeout: 5000 })
        await expectTree(page, ALL_OPEN)
      })
    }
  })
})

test.describe('Mouse', () => {
  type Point = { x: number; y: number }

  // By coordinates, not locator.dblclick: the first click can move the button away, and the second
  // one must land on whatever is at the same place then. Returns that place.
  async function doubleClick(page: Page, target: Locator): Promise<Point> {
    await expect(target).toBeInViewport({ ratio: 1 })
    const point = await centreOf(target)
    await page.mouse.dblclick(point.x, point.y)
    return point
  }
  async function centreOf(target: Locator): Promise<Point> {
    const box = await boxOf(target)
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }

  const selection = (page: Page) =>
    page.evaluate(() =>
      (globalThis as unknown as { getSelection: () => object }).getSelection().toString(),
    )

  test('clicking a row', async ({ page }) => {
    for (const name of ['Notes.txt', 'Documents']) {
      await row(page, name).getByText(name, { exact: true }).click()
      await expect(row(page, name)).toBeFocused()
      await expectCurrent(page, name)
      await expectView(page, START_TREE)
    }
  })

  test('collapsing removes the focused row', async ({ page }) => {
    await expand(page, 'Documents', 'Reports')
    await page.keyboard.press('ArrowDown')
    await expect(row(page, 'Spring report.pdf')).toBeFocused()
    await folderButton(page, 'Collapse Documents').click()
    await expect(folderButton(page, 'Expand Documents')).toBeFocused()
    await expectCurrent(page, 'Documents')
    await expectView(page, START_TREE)
  })

  test('a double-click on a folder button toggles it once', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await doubleClick(page, folderButton(page, 'Expand Documents'))
    await expect(folderButton(page, 'Collapse Documents')).toBeFocused()
    await expectView(page, DOCUMENTS_OPEN)

    // Separate clicks on the same place all count.
    await folderButton(page, 'Collapse Documents').click()
    await expectView(page, START_TREE)
    await folderButton(page, 'Expand Documents').click()
    await expectView(page, DOCUMENTS_OPEN)
    await expect(folderButton(page, 'Collapse Documents')).toBeFocused()
  })

  test.describe('on a low window', () => {
    test.use({ viewport: { width: 1280, height: 400 } })

    test('a double-click on a folder button that scrolls the page', async ({ page }) => {
      await expand(page, ...FOLDERS)
      await expectTree(page, ALL_OPEN)
      const button = folderButton(page, 'Collapse Documents')
      // Puts the button 100 px below the top of the window. Measured, because its place on the page
      // depends on the fonts of the machine.
      const distance = Math.round((await boxOf(button)).y - 100)
      await page.evaluate(
        (y) =>
          (globalThis as unknown as { scrollBy: (x: number, y: number) => void }).scrollBy(0, y),
        distance,
      )
      await expect.poll(async () => Math.round((await boxOf(button)).y)).toBe(100)
      const banner = await boxOf(page.getByRole('banner'))
      expect((await boxOf(button)).y).toBeGreaterThanOrEqual(banner.y + banner.height)
      const before = await scrollY(page)

      const point = await doubleClick(page, button)

      await expect(folderButton(page, 'Expand Documents')).toBeFocused()
      await expectView(page, [
        ...ALL_OPEN.slice(0, 5),
        '+ Documents',
        '· Notes.txt',
        '- Music',
        '  · Rain sounds.mp3',
        '· Annual report.pdf',
      ])
      await expectCurrent(page, 'Documents')

      // The setup: the first click shortened the page, so it scrolled up, and another row, which
      // takes focus on a click, came under the pointer.
      expect(await scrollY(page)).toBeLessThan(before)
      const under = await rows(page).evaluateAll((elements, { x, y }) => {
        const { document } = globalThis as unknown as {
          document: { elementFromPoint: (x: number, y: number) => unknown }
        }
        const hit = document.elementFromPoint(x, y)
        return (elements as unknown as { contains: (node: unknown) => boolean }[]).findIndex(
          (element) => element.contains(hit),
        )
      }, point)
      expect(under).toBeGreaterThanOrEqual(0)
      expect(under).toBeLessThan(5)
    })
  })

  test('the second half of a double-click does nothing elsewhere either', async ({ page }) => {
    type Recorded = { type: string; detail: number }
    const menuLink = page
      .getByRole('navigation', { name: 'Main menu' })
      .getByRole('link', { name: 'Smart Table' })
    for (const [where, target] of [
      ['a sort header', sortButton(page, 'Name')],
      ["another folder's button", folderButton(page, 'Expand Pictures')],
      ['another row', row(page, 'Pictures').getByText('Pictures', { exact: true })],
      ['the search field', search(page)],
      ['a sidebar link', menuLink],
    ] as const) {
      await test.step(where, async () => {
        await openPage(page)
        await page.evaluate(() => {
          const root = globalThis as unknown as {
            recorded: Recorded[]
            addEventListener: (
              type: string,
              listener: (event: Recorded) => void,
              capture: boolean,
            ) => void
          }
          root.recorded = []
          for (const name of ['mousedown', 'click']) {
            root.addEventListener(
              name,
              ({ type, detail }) => root.recorded.push({ type, detail }),
              true,
            )
          }
        })
        const from = await centreOf(folderButton(page, 'Expand Documents'))
        const to = await centreOf(target)
        await page.mouse.move(from.x, from.y)
        await page.mouse.down({ clickCount: 1 })
        await page.mouse.up({ clickCount: 1 })
        await expect(folderButton(page, 'Collapse Documents')).toBeFocused()
        // Only rows below "Documents" have moved.
        expect(await centreOf(target)).toEqual(to)
        await page.mouse.move(to.x, to.y)
        await page.mouse.down({ clickCount: 2 })
        await page.mouse.up({ clickCount: 2 })

        // The setup: the browser did see the second half of a double-click.
        expect(
          await page.evaluate(() => (globalThis as unknown as { recorded: Recorded[] }).recorded),
        ).toEqual([
          { type: 'mousedown', detail: 1 },
          { type: 'click', detail: 1 },
          { type: 'mousedown', detail: 2 },
          { type: 'click', detail: 2 },
        ])
        await expect(folderButton(page, 'Collapse Documents')).toBeFocused()
        await expectView(page, DOCUMENTS_OPEN)
        await expect(page).toHaveURL(/\/tables\/tree-grid$/)
      })
    }

    // The next separate click counts again, also on the link.
    await sortButton(page, 'Name').click()
    await expect(status(page)).toHaveText(`Sorted by Name, ascending. ${TOTAL}`)
    await menuLink.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Smart Table' })).toBeVisible()
  })

  test("a double-click on a row's text selects the word", async ({ page }) => {
    // The span or cell can be wider than its text, so the place of the text itself.
    const wordCentre = (name: string, text: string) =>
      row(page, name)
        .getByText(text, { exact: true })
        .evaluate((element) => {
          type Rect = { x: number; y: number; width: number; height: number }
          const { document } = globalThis as unknown as {
            document: {
              createRange: () => {
                selectNodeContents: (node: unknown) => void
                getBoundingClientRect: () => Rect
              }
            }
          }
          const textRange = document.createRange()
          textRange.selectNodeContents(element)
          const { x, y, width, height } = textRange.getBoundingClientRect()
          return { x: x + width / 2, y: y + height / 2 }
        })
    const expectSelects = async (name: string, word: string) => {
      const { x, y } = await wordCentre(name, word)
      await page.mouse.dblclick(x, y)
      await expect.poll(() => selection(page)).toBe(word)
      await expect(row(page, name)).toBeFocused()
    }
    await expectSelects('Pictures', 'Pictures')
    await expectSelects('Notes.txt', 'Text')
    await expectView(page, START_TREE)

    // Also right after a double-click on a button, which must not switch it off.
    await doubleClick(page, folderButton(page, 'Expand Documents'))
    await expectSelects('Documents', 'Documents')
    await expectView(page, DOCUMENTS_OPEN)
  })

  test('a double-click on a sort header counts twice', async ({ page }) => {
    await doubleClick(page, sortButton(page, 'Name'))
    await expectView(
      page,
      [...START_TREE.slice(0, 1), '· Notes.txt', '+ Music', '+ Documents', '· Annual report.pdf'],
      `Sorted by Name, descending. ${TOTAL}`,
      ['Name', 'descending'],
    )
    await expect(sortButton(page, 'Name')).toBeFocused()
  })
})

test.describe('Search', () => {
  test('search finds a nested file', async ({ page }) => {
    await search(page).fill('beach')
    await expectView(page, BEACH, '1 matching item.')
    for (const [name, level] of [
      ['Pictures', '1'],
      ['Holidays', '2'],
      ['Beach.jpg', '3'],
    ]) {
      await expect(row(page, name)).toBeVisible()
      await expect(row(page, name)).toHaveAttribute('aria-level', level)
      await expect(row(page, name)).toHaveAttribute('aria-posinset', '1')
      await expect(row(page, name)).toHaveAttribute('aria-setsize', '1')
    }
    for (const name of ['Garden.jpg', 'Mountains.jpg']) {
      await expect(main(page).getByText(name)).toHaveCount(0)
    }
    await expect(search(page)).toBeFocused()

    await search(page).fill('  beach  ')
    await expectView(page, BEACH, '1 matching item.')
  })

  test('search finds a folder', async ({ page }) => {
    await search(page).fill('holidays')
    await expectView(page, ['- Pictures', '  + Holidays'], '1 matching item.')
    await folderButton(page, 'Expand Holidays').click()
    await expectView(
      page,
      ['- Pictures', '  - Holidays', '    · Mountains.jpg', '    · Beach.jpg'],
      '1 matching item.',
    )
    for (const [name, position] of [
      ['Mountains.jpg', '1'],
      ['Beach.jpg', '2'],
    ]) {
      await expect(row(page, name)).toHaveAttribute('aria-posinset', position)
      await expect(row(page, name)).toHaveAttribute('aria-setsize', '2')
    }
  })

  test('a matching folder keeps everything inside it', async ({ page }) => {
    await search(page).fill('documents')
    await expectView(page, ['+ Documents'], '1 matching item.')
    await expand(page, 'Documents')
    await expectView(
      page,
      ['- Documents', '  + Reports', '  · Drafts', '  + Letters', '  · Packing list.txt'],
      '1 matching item.',
    )
    await expand(page, 'Reports', 'Letters')
    // "Documents" and all that is in it.
    await expectView(page, ALL_OPEN.slice(5, 14), '1 matching item.')
  })

  test('a matching folder keeps its other children', async ({ page }) => {
    for (const text of ['report', 'REPORT']) {
      await search(page).fill(text)
      await expectView(page, REPORT, '4 matching items.')
      await search(page).fill('')
      await expectView(page, START_TREE)
    }
  })

  test('search does not look at other columns', async ({ page }) => {
    for (const text of ['folder', 'MB', 'Spreadsheet']) {
      await search(page).fill(text)
      await expectNoMatches(page)
      await search(page).fill('')
      await expectView(page, START_TREE)
    }
  })

  test('expand and collapse during a search', async ({ page }) => {
    await search(page).fill('beach')
    await expectView(page, BEACH, '1 matching item.')
    await folderButton(page, 'Collapse Pictures').click()
    await expectView(page, ['+ Pictures'], '1 matching item.')
    for (const text of ['beach ', ' beach ']) {
      await search(page).fill(text)
      await expect(search(page)).toHaveValue(text)
      await expectView(page, ['+ Pictures'], '1 matching item.')
    }
    await search(page).fill('beach.')
    await expectView(page, BEACH, '1 matching item.')

    // Another letter case is another text.
    await folderButton(page, 'Collapse Pictures').click()
    await expectView(page, ['+ Pictures'], '1 matching item.')
    await search(page).fill('Beach.')
    await expectView(page, BEACH, '1 matching item.')
  })

  test('clearing the search restores the expansion', async ({ page }) => {
    await expand(page, 'Documents')
    for (const cleared of ['', '   ']) {
      await search(page).fill('beach')
      await expectView(page, BEACH, '1 matching item.')
      await folderButton(page, 'Collapse Pictures').click()
      await expectView(page, ['+ Pictures'], '1 matching item.')
      await search(page).fill(cleared)
      await expectView(page, DOCUMENTS_OPEN)
    }
  })

  test('the current row after a search', async ({ page }) => {
    await expand(page, 'Documents')
    await row(page, 'Drafts').click()
    await expectCurrent(page, 'Drafts')
    await search(page).fill('beach')
    await expectView(page, BEACH, '1 matching item.')
    // Not by Tab yet: focus on a row would make that row the current one.
    await expectCurrent(page, 'Pictures')
    await search(page).fill('')
    await expectView(page, DOCUMENTS_OPEN)
    await tabIntoRows(page)
    await expect(row(page, 'Drafts')).toBeFocused()

    await search(page).fill('beach')
    await expectView(page, BEACH, '1 matching item.')
    await tabIntoRows(page)
    await expect(row(page, 'Pictures')).toBeFocused()

    // "Reports" is collapsed outside the search.
    await search(page).fill('report')
    await expectView(page, REPORT, '4 matching items.')
    await row(page, 'Spring report.pdf').click()
    await expectCurrent(page, 'Spring report.pdf')
    await search(page).fill('')
    await expectView(page, DOCUMENTS_OPEN)
    await tabIntoRows(page)
    await expect(row(page, 'Reports')).toBeFocused()
    await expectCurrent(page, 'Reports')
  })

  test('the current row after a search, two levels up', async ({ page }) => {
    await search(page).fill('report')
    await expectView(page, REPORT, '4 matching items.')
    await row(page, 'Spring report.pdf').click()
    await expectCurrent(page, 'Spring report.pdf')
    await search(page).fill('')
    // "Reports" is not visible either, so its own parent is next.
    await expectView(page, START_TREE)
    await expectCurrent(page, 'Documents')
    await tabIntoRows(page)
    await expect(row(page, 'Documents')).toBeFocused()
  })

  test('no matches', async ({ page }) => {
    await expand(page, 'Documents')
    await search(page).fill('xyz')
    await expectNoMatches(page)
    await expect.poll(async () => (await readRows(page)).map((r) => r.tabindex)).toEqual([null])
    await tabIntoRows(page)
    await expectFocusOutsideTable(page)
    await search(page).fill('')
    await expectView(page, DOCUMENTS_OPEN)
    await expectCurrent(page, 'Documents')
  })

  test('searches without a delay', async ({ page }) => {
    const T = new Date('2026-12-24T10:00:00').getTime()
    await page.clock.install({ time: T })
    await openPage(page)
    await page.clock.pauseAt(T + 60_000)
    // No runFor on purpose: a debounced search would never apply.
    await search(page).pressSequentially('hol')
    await expectView(page, ['- Pictures', '  + Holidays'], '1 matching item.')
    await search(page).pressSequentially('x')
    await expectNoMatches(page)
  })
})

test.describe('Sorting', () => {
  test('sorts siblings in three steps', async ({ page }) => {
    await expand(page, 'Documents', 'Reports')
    await expectView(page, REPORTS_OPEN)
    const lists: [Column, string[], string[]][] = [
      [
        'Name',
        [
          '· Annual report.pdf',
          '- Documents',
          '  · Drafts',
          '  + Letters',
          '  · Packing list.txt',
          '  - Reports',
          '    · Autumn report.pdf',
          '    · Budget.xlsx',
          '    · Spring report.pdf',
          '+ Music',
          '· Notes.txt',
          '+ Pictures',
        ],
        [
          '+ Pictures',
          '· Notes.txt',
          '+ Music',
          '- Documents',
          '  - Reports',
          '    · Spring report.pdf',
          '    · Budget.xlsx',
          '    · Autumn report.pdf',
          '  · Packing list.txt',
          '  + Letters',
          '  · Drafts',
          '· Annual report.pdf',
        ],
      ],
      [
        'Size',
        [
          '· Notes.txt',
          '· Annual report.pdf',
          '+ Pictures',
          '- Documents',
          '  · Packing list.txt',
          '  - Reports',
          '    · Budget.xlsx',
          '    · Autumn report.pdf',
          '    · Spring report.pdf',
          '  · Drafts',
          '  + Letters',
          '+ Music',
        ],
        [
          '· Annual report.pdf',
          '· Notes.txt',
          '+ Pictures',
          '- Documents',
          '  · Packing list.txt',
          '  - Reports',
          '    · Spring report.pdf',
          '    · Autumn report.pdf',
          '    · Budget.xlsx',
          '  · Drafts',
          '  + Letters',
          '+ Music',
        ],
      ],
      [
        'Items',
        [
          '+ Music',
          '+ Pictures',
          '- Documents',
          '  · Drafts',
          '  + Letters',
          '  - Reports',
          '    · Spring report.pdf',
          '    · Budget.xlsx',
          '    · Autumn report.pdf',
          '  · Packing list.txt',
          '· Notes.txt',
          '· Annual report.pdf',
        ],
        [
          '- Documents',
          '  - Reports',
          '    · Spring report.pdf',
          '    · Budget.xlsx',
          '    · Autumn report.pdf',
          '  + Letters',
          '  · Drafts',
          '  · Packing list.txt',
          '+ Pictures',
          '+ Music',
          '· Notes.txt',
          '· Annual report.pdf',
        ],
      ],
      [
        'Kind',
        [
          '+ Pictures',
          '- Documents',
          '  - Reports',
          '    · Spring report.pdf',
          '    · Autumn report.pdf',
          '    · Budget.xlsx',
          '  · Drafts',
          '  + Letters',
          '  · Packing list.txt',
          '+ Music',
          '· Annual report.pdf',
          '· Notes.txt',
        ],
        [
          '· Notes.txt',
          '· Annual report.pdf',
          '+ Pictures',
          '- Documents',
          '  · Packing list.txt',
          '  - Reports',
          '    · Budget.xlsx',
          '    · Spring report.pdf',
          '    · Autumn report.pdf',
          '  · Drafts',
          '  + Letters',
          '+ Music',
        ],
      ],
    ]
    for (const [name, ascending, descending] of lists) {
      for (const [direction, tree] of [
        ['ascending', ascending],
        ['descending', descending],
      ] as const) {
        await test.step(`${name}, ${direction}`, async () => {
          await sortButton(page, name).click()
          await expectView(page, tree, `Sorted by ${name}, ${direction}. ${TOTAL}`, [
            name,
            direction,
          ])
          await expect(sortButton(page, name)).toBeFocused()
        })
      }
      await test.step(`${name}, not sorted`, async () => {
        await sortButton(page, name).click()
        await expectView(page, REPORTS_OPEN, `Not sorted. ${TOTAL}`)
        await expect(sortButton(page, name)).toBeFocused()
      })
    }
  })

  test('only one column is sorted', async ({ page }) => {
    for (const modifiers of [[], ['Shift']] as 'Shift'[][]) {
      await test.step(modifiers.length ? 'Shift+click' : 'click', async () => {
        await openPage(page)
        // Twice, for descending: if Name stayed as a second sort key, the folders, which are all of
        // the same kind, would be in reverse.
        await sortButton(page, 'Name').click()
        await sortButton(page, 'Name').click()
        await expectSorted(page, ['Name', 'descending'])
        await sortButton(page, 'Kind').click({ modifiers })
        await expectView(
          page,
          ['+ Pictures', '+ Documents', '+ Music', '· Annual report.pdf', '· Notes.txt'],
          `Sorted by Kind, ascending. ${TOTAL}`,
          ['Kind', 'ascending'],
        )
      })
    }
  })

  test('sorting keeps the expansion, the current row and the search', async ({ page }) => {
    await expand(page, 'Documents', 'Reports')
    await search(page).fill('report')
    await expectView(page, REPORT, '4 matching items.')
    await row(page, 'Budget.xlsx').click()
    await expect(row(page, 'Budget.xlsx')).toBeFocused()
    await sortButton(page, 'Name').click()

    const sorted = [
      '· Annual report.pdf',
      '- Documents',
      '  - Reports',
      '    · Autumn report.pdf',
      '    · Budget.xlsx',
      '    · Spring report.pdf',
    ]
    await expectView(page, sorted, 'Sorted by Name, ascending. 4 matching items.', [
      'Name',
      'ascending',
    ])
    await expect(search(page)).toHaveValue('report')
    await expectCurrent(page, 'Budget.xlsx')
    await expect(sortButton(page, 'Name')).toBeFocused()

    await search(page).fill('repor')
    await expectView(page, sorted, '4 matching items.', ['Name', 'ascending'])
    await search(page).fill('')
    await expectView(
      page,
      [
        '· Annual report.pdf',
        '- Documents',
        '  · Drafts',
        '  + Letters',
        '  · Packing list.txt',
        '  - Reports',
        '    · Autumn report.pdf',
        '    · Budget.xlsx',
        '    · Spring report.pdf',
        '+ Music',
        '· Notes.txt',
        '+ Pictures',
      ],
      TOTAL,
      ['Name', 'ascending'],
    )
    await expectCurrent(page, 'Budget.xlsx')
  })

  test('the status forgets the sort when the search is edited', async ({ page }) => {
    const tree = ['+ Music', '+ Pictures', '+ Documents', '· Notes.txt', '· Annual report.pdf']
    await sortButton(page, 'Items').click()
    // Expanding says nothing in the status and takes nothing away.
    await expand(page, 'Pictures')
    await folderButton(page, 'Collapse Pictures').click()
    await expectView(page, tree, `Sorted by Items, ascending. ${TOTAL}`, ['Items', 'ascending'])
    // Even a space, which changes nothing else.
    await search(page).press('Space')
    await expect(search(page)).toHaveValue(' ')
    await expectView(page, tree, TOTAL, ['Items', 'ascending'])
  })
})

test.describe('Page', () => {
  test('resets after leaving the page', async ({ page }) => {
    const menu = page.getByRole('navigation', { name: 'Main menu' })
    await expand(page, 'Documents')
    await sortButton(page, 'Name').click()
    await search(page).fill('letter')
    await expectView(
      page,
      ['- Documents', '  - Letters', '    · Thank-you letter.txt'],
      '2 matching items.',
      ['Name', 'ascending'],
    )
    await menu.getByRole('link', { name: 'Smart Table' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Smart Table' })).toBeVisible()
    await menu.getByRole('link', { name: 'Tree Grid' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Tree Grid' })).toBeVisible()
    await expectView(page, START_TREE)
    await expect(search(page)).toHaveValue('')
    await expectCurrent(page, 'Pictures')
  })

  for (const width of [1280, 390]) {
    test.describe(`at ${width} px`, () => {
      // Tall enough for the whole page with everything open, so that no vertical scrollbar appears
      // and changes the width.
      test.use({ viewport: { width, height: 1400 } })

      test('expanding never moves the columns', async ({ page }) => {
        const documentSize = () =>
          page.evaluate(() => {
            const { document } = globalThis as unknown as {
              document: {
                documentElement: { scrollHeight: number; clientHeight: number; clientWidth: number }
              }
            }
            const { scrollHeight, clientHeight, clientWidth } = document.documentElement
            return { scrolls: scrollHeight > clientHeight, clientWidth }
          })
        const columns = async () => {
          const boxes = []
          for (const name of COLUMNS) {
            const { x, width: columnWidth } = await boxOf(header(page, name))
            boxes.push({ name, x, width: columnWidth })
          }
          return boxes
        }
        // The cells whose content is wider than the cell.
        const tooNarrow = (cells: Locator) =>
          cells.evaluateAll((elements) =>
            (
              elements as unknown as {
                scrollWidth: number
                clientWidth: number
                textContent: string
              }[]
            )
              .filter((cell) => cell.scrollWidth > cell.clientWidth)
              .map((cell) => cell.textContent),
          )

        await expectTree(page, START_TREE)
        expect(await documentSize()).toEqual({ scrolls: false, clientWidth: width })
        const before = await columns()

        await expand(page, ...FOLDERS)
        await expectTree(page, ALL_OPEN)
        expect(await documentSize()).toEqual({ scrolls: false, clientWidth: width })
        expect(await columns()).toEqual(before)
        await expect(body(page).getByRole('gridcell')).toHaveCount(18 * 4)
        expect(await tooNarrow(body(page).getByRole('gridcell'))).toEqual([])

        // The sort icons fit too, in every state. Widths only: at 390 px the table scrolls sideways
        // when "Items" is clicked.
        const widths = async () => (await columns()).map((column) => column.width)
        for (const name of COLUMNS) {
          for (const direction of ['ascending', 'descending'] as const) {
            await sortButton(page, name).click()
            await expectSorted(page, [name, direction])
            expect(await widths()).toEqual(before.map((column) => column.width))
            expect(await tooNarrow(table(page).getByRole('columnheader'))).toEqual([])
          }
        }
      })
    })
  }

  test.describe('on a narrow screen', () => {
    // Tall enough for the whole page, so that nothing scrolls it up or down.
    test.use({ viewport: { width: 390, height: 1200 } })

    test('narrow screen', async ({ page }) => {
      const documentWidth = await page.evaluate(
        () =>
          (globalThis as unknown as { document: { documentElement: { scrollWidth: number } } })
            .document.documentElement.scrollWidth,
      )
      expect(documentWidth).toBeLessThanOrEqual(390)
      await expect(header(page, 'Items')).toBeVisible()
      await expect(header(page, 'Items')).not.toBeInViewport()

      // A real wheel: scrollIntoViewIfNeeded also works in a container the user can't scroll.
      const cell = await boxOf(body(page).getByRole('gridcell').first())
      await page.mouse.move(cell.x + cell.width / 2, cell.y + cell.height / 2)
      await page.mouse.wheel(700, 0)
      await expect(header(page, 'Items')).toBeInViewport({ ratio: 1 })
      expect(await scrollY(page)).toBe(0)

      await folderButton(page, 'Expand Documents').click()
      await expectView(page, DOCUMENTS_OPEN)
      await expect(folderButton(page, 'Collapse Documents')).toBeFocused()
    })
  })
})
