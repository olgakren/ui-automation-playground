import { expect, test, type Locator, type Page } from '@playwright/test'

// Nothing on this page is timed: no debounce, no delay, no transition that shows, hides or moves
// anything. So the tests don't pause the clock, except "filters without a delay", which does it to
// prove that there is no debounce.
//
// "Changed nothing" is checked with expectView: every cell of every row, the status, the filters,
// the sorting and the page buttons, not only the row under test.

type Person = {
  id: number
  first: string
  last: string
  username: string
  email: string
  age: string
}

const person = (id: number, name: string, age: number, username?: string): Person => {
  const [first, last] = name.split(' ')
  const user = username ?? `${first}.${last}`.toLowerCase()
  return { id, first, last, username: user, email: `${user}@example.com`, age: String(age) }
}

const PEOPLE = [
  person(1, 'Mia Hart', 34),
  person(2, 'Ann Lee', 28),
  person(3, 'Oscar Brook', 45),
  person(4, 'Lena Fields', 28),
  person(5, 'Hugo Marsh', 61),
  person(6, 'Nora Stone', 39),
  person(7, 'Felix Wood', 22),
  person(8, 'Iris Vale', 53),
  person(9, 'Theo Banks', 47),
  person(10, 'Clara Moss', 31),
  person(11, 'Joel Reed', 19),
  person(12, 'Eva Frost', 66),
  person(13, 'Liam Glen', 42),
  person(14, 'Ruby Lane', 25),
  person(15, 'Max Pond', 58),
  person(16, 'Sofia Dale', 37),
  person(17, 'Otto Hill', 73),
  person(18, 'Alice Snow', 30, 'snow.alice'),
  person(19, 'Ben Rivers', 49),
  person(20, 'Zoe Ash', 21),
  person(21, 'Ann Lee', 52, 'ann.lee2'),
  person(22, 'Paul Meadow', 34),
  person(23, 'Ida North', 99),
  person(24, 'Leo Bright', 18),
  person(25, 'Vera Field', 64),
]
const MIA = PEOPLE[0]
const ANN = PEOPLE[1]
const AMY = person(26, 'Amy Kay', 40)

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i)
const replaced = (changed: Person) => PEOPLE.map((p) => (p.id === changed.id ? changed : p))

const PAGE_1 = range(1, 10)
const PAGE_2 = range(11, 20)
const PAGE_3 = range(21, 25)
const START = 'Rows 1–10 of 25.'
const NO_MATCH = 'No matching rows'

// The last names with an "e", 12 people, sorted by age.
const E_BY_AGE_1 = [11, 14, 2, 4, 22, 16, 6, 13, 19, 21]
const E_BY_AGE_2 = [8, 25]

const COLUMNS = ['ID', 'First name', 'Last name', 'Username', 'E-mail', 'Age'] as const
type Column = (typeof COLUMNS)[number]
const FILTERS = [
  'Filter by ID',
  'Filter by first name',
  'Filter by last name',
  'Filter by username',
  'Filter by e-mail',
  'Filter by age',
] as const
type Filter = (typeof FILTERS)[number]

// The inputs of an open row, with the key of the value each one edits.
const FIELDS = [
  ['First name', 'first'],
  ['Last name', 'last'],
  ['Username', 'username'],
  ['E-mail', 'email'],
  ['Age', 'age'],
] as const
type Field = (typeof FIELDS)[number][0]
type Values = Omit<Person, 'id'>

const EMPTY_ERRORS: Record<Field, string> = {
  'First name': 'Enter a first name',
  'Last name': 'Enter a last name',
  Username: 'Enter a username',
  'E-mail': 'Enter an e-mail address',
  Age: 'Enter a whole number from 18 to 99',
}

const main = (page: Page) => page.getByRole('main')
const table = (page: Page) => page.getByRole('table', { name: 'People', exact: true })
const status = (page: Page) => page.getByRole('status')
const addPerson = (page: Page) => page.getByRole('button', { name: 'Add person', exact: true })
const header = (page: Page, name: Column | 'Actions') =>
  table(page).getByRole('columnheader', { name, exact: true })
const sortButton = (page: Page, name: Column) =>
  header(page, name).getByRole('button', { name, exact: true })
const filter = (page: Page, name: Filter) => table(page).getByRole('textbox', { name, exact: true })

const pages = (page: Page) => page.getByRole('navigation', { name: 'Table pages', exact: true })
const pageButton = (page: Page, name: string) =>
  pages(page).getByRole('button', { name, exact: true })
const numberButtons = (page: Page) => pages(page).getByRole('button', { name: /^Page \d+$/ })

// The first rowgroup is the table head.
const body = (page: Page) => table(page).getByRole('rowgroup').nth(1)
const bodyCells = (page: Page) => body(page).getByRole('cell')
// CSS, because no role tells the first cell of every row from the other cells.
const idCells = (page: Page) => body(page).locator('tr > :first-child')
const nameOf = (p: Person) => `${p.first} ${p.last}, ID ${p.id}`
const editButton = (page: Page, p: Person) =>
  body(page).getByRole('button', { name: `Edit ${nameOf(p)}`, exact: true })
const deleteButton = (page: Page, p: Person) =>
  body(page).getByRole('button', { name: `Delete ${nameOf(p)}`, exact: true })

const saveButton = (page: Page) => body(page).getByRole('button', { name: 'Save', exact: true })
const cancelButton = (page: Page) => body(page).getByRole('button', { name: 'Cancel', exact: true })
const input = (page: Page, name: Field) => body(page).getByRole('textbox', { name, exact: true })
const inputs = (page: Page) => body(page).getByRole('textbox')

const byId = (id: number, people = PEOPLE) => people.find((p) => p.id === id)!

async function openPage(page: Page) {
  await page.goto('tables/smart-table')
  await expect(page.getByRole('heading', { level: 1, name: 'Smart Table' })).toBeVisible()
}

// The rows on the page, in order, by the text of their ID cell.
const expectIds = (page: Page, ids: (number | string)[]) =>
  expect(idCells(page)).toHaveText(ids.map(String))

async function expectSorted(page: Page, sort?: [Column, 'ascending' | 'descending']) {
  for (const name of COLUMNS) {
    const expected = sort && sort[0] === name ? sort[1] : 'none'
    await expect(header(page, name)).toHaveAttribute('aria-sort', expected)
  }
}

async function expectCurrentPage(page: Page, current: number, count: number) {
  await expect(numberButtons(page)).toHaveText(range(1, count).map(String))
  for (const n of range(1, count)) {
    const button = pageButton(page, `Page ${n}`)
    if (n === current) await expect(button).toHaveAttribute('aria-current', 'page')
    else await expect(button).not.toHaveAttribute('aria-current')
  }
}

type View = {
  ids: number[]
  status: string
  people?: Person[]
  current?: number
  count?: number
  sort?: [Column, 'ascending' | 'descending']
  filters?: Partial<Record<Filter, string>>
}

// The whole visible state while no row is open. No `ids` means the row "No matching rows".
async function expectView(page: Page, view: View) {
  const { ids, people = PEOPLE, current = 1, count = 3, sort, filters = {} } = view
  await expect(status(page)).toHaveText(view.status)
  const cells = ids.flatMap((id) => {
    const p = byId(id, people)
    return [String(id), p.first, p.last, p.username, p.email, p.age, 'EditDelete']
  })
  await expect(bodyCells(page)).toHaveText(ids.length ? cells : [NO_MATCH])
  await expect(inputs(page)).toHaveCount(0)
  await expectSorted(page, sort)
  await expectCurrentPage(page, current, count)
  await expect(pageButton(page, 'Previous page')).toBeEnabled({ enabled: current > 1 })
  await expect(pageButton(page, 'Next page')).toBeEnabled({ enabled: current < count })
  for (const name of FILTERS) await expect(filter(page, name)).toHaveValue(filters[name] ?? '')
}

async function fillRow(page: Page, values: Partial<Values>) {
  for (const [name, key] of FIELDS) {
    const value = values[key]
    if (value !== undefined) await input(page, name).fill(value)
  }
}

async function expectInputs(page: Page, values: Values) {
  for (const [name, key] of FIELDS) await expect(input(page, name)).toHaveValue(values[key])
}

// Exactly these inputs show an error, each its own.
async function expectErrors(page: Page, errors: Partial<Record<Field, string>>) {
  for (const [name] of FIELDS) {
    const error = errors[name]
    if (error) {
      await expect(input(page, name)).toHaveAttribute('aria-invalid', 'true')
      await expect(input(page, name)).toHaveAccessibleDescription(error)
      await expect(body(page).getByText(error, { exact: true })).toBeVisible()
    } else {
      await expect(input(page, name)).not.toHaveAttribute('aria-invalid', 'true')
      await expect(input(page, name)).toHaveAccessibleDescription('')
    }
  }
}

async function startEdit(page: Page, p: Person) {
  await editButton(page, p).click()
  await expect(input(page, 'First name')).toBeFocused()
}

async function startAdding(page: Page) {
  await addPerson(page).click()
  await expect(input(page, 'First name')).toBeFocused()
}

// Records every dialog, then answers it. An unanswered dialog would hang the test.
function answerDialogs(page: Page, answer: 'accept' | 'dismiss') {
  const dialogs: { type: string; message: string }[] = []
  page.on('dialog', async (dialog) => {
    dialogs.push({ type: dialog.type(), message: dialog.message() })
    await dialog[answer]()
  })
  return dialogs
}
const question = (p: Person) => ({ type: 'confirm', message: `Delete ${nameOf(p)}?` })

// The tests' tsconfig has no DOM lib, so window is reached through globalThis.
const scrollY = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { scrollY: number }).scrollY)

test.beforeEach(async ({ page }, testInfo) => {
  // This one installs its clock before the page opens.
  if (testInfo.title !== 'filters without a delay') await openPage(page)
})

test.describe('Pages', () => {
  test('shows the first page', async ({ page }) => {
    await expectView(page, { ids: PAGE_1, status: START })
    await expect(body(page).getByRole('row').nth(1).getByRole('cell')).toHaveText([
      '2',
      'Ann',
      'Lee',
      'ann.lee',
      'ann.lee@example.com',
      '28',
      'EditDelete',
    ])
    await expect(editButton(page, ANN)).toHaveText('Edit')
    await expect(deleteButton(page, ANN)).toHaveText('Delete')

    for (const name of COLUMNS) {
      await expect(sortButton(page, name)).toBeVisible()
      // CSS, because an aria-hidden icon has no role to find it by.
      await expect(sortButton(page, name).locator('svg')).toHaveAttribute('aria-hidden', 'true')
    }
    await expect(header(page, 'Actions')).not.toHaveAttribute('aria-sort')
    await expect(header(page, 'Actions').getByRole('button', { includeHidden: true })).toHaveCount(
      0,
    )
  })

  test('pages', async ({ page }) => {
    // expectView also checks that "Previous page" is disabled on page 1 and "Next page" on page 3.
    const page1 = { ids: PAGE_1, status: START, current: 1 }
    const page2 = { ids: PAGE_2, status: 'Rows 11–20 of 25.', current: 2 }
    const page3 = { ids: PAGE_3, status: 'Rows 21–25 of 25.', current: 3 }
    await expectView(page, page1)
    for (const [button, view] of [
      ['Next page', page2],
      ['Next page', page3],
      ['Page 1', page1],
      ['Page 2', page2],
      ['Previous page', page1],
    ] as const) {
      await pageButton(page, button).click()
      await expectView(page, view)
    }
  })

  test('focus after a page change', async ({ page }) => {
    const press: Record<string, (button: Locator) => Promise<void>> = {
      mouse: (button) => button.click(),
      Enter: (button) => button.press('Enter'),
      Space: (button) => button.press('Space'),
    }
    for (const [how, use] of Object.entries(press)) {
      await test.step(how, async () => {
        for (const [button, current, focused] of [
          ['Next page', 2, 'Next page'],
          ['Next page', 3, 'Page 3'],
          ['Previous page', 2, 'Previous page'],
          ['Previous page', 1, 'Page 1'],
          ['Page 2', 2, 'Page 2'],
          ['Page 1', 1, 'Page 1'],
        ] as const) {
          await use(pageButton(page, button))
          await expectCurrentPage(page, current, 3)
          await expect(pageButton(page, focused)).toBeFocused()
        }
      })
    }
  })

  test('resets after leaving the page', async ({ page }) => {
    const dialogs = answerDialogs(page, 'accept')
    const menu = page.getByRole('navigation', { name: 'Main menu' })
    const bea = { ...ANN, first: 'Bea' }

    // In this order, because adding clears the filters and the sorting.
    await startAdding(page)
    await fillRow(page, AMY)
    await saveButton(page).click()
    await expect(status(page)).toHaveText('Added Amy Kay, ID 26. Rows 1–10 of 26.')
    await deleteButton(page, MIA).click()
    await expect(status(page)).toHaveText(`Deleted Mia Hart, ID 1. ${START}`)
    expect(dialogs).toEqual([question(MIA)])
    await startEdit(page, ANN)
    await fillRow(page, { first: 'Bea' })
    await saveButton(page).click()
    const people = [AMY, ...replaced(bea)]
    await expectView(page, {
      ids: [26, ...range(2, 10)],
      people,
      status: `Saved Bea Lee, ID 2. ${START}`,
    })

    // Every e-mail address has an "a", so all 25 people still match.
    await filter(page, 'Filter by e-mail').fill('a')
    await sortButton(page, 'Age').click()
    await pageButton(page, 'Page 2').click()
    await expectView(page, {
      ids: [16, 6, 26, 13, 3, 9, 19, 21, 8, 15],
      people,
      status: 'Rows 11–20 of 25.',
      current: 2,
      sort: ['Age', 'ascending'],
      filters: { 'Filter by e-mail': 'a' },
    })

    await menu.getByRole('link', { name: 'Tree Grid' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Tree Grid' })).toBeVisible()
    await menu.getByRole('link', { name: 'Smart Table' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Smart Table' })).toBeVisible()
    await expectView(page, { ids: PAGE_1, status: START })

    await startAdding(page)
    await fillRow(page, AMY)
    await saveButton(page).click()
    await expectView(page, {
      ids: [26, ...range(1, 9)],
      people: [AMY, ...PEOPLE],
      status: 'Added Amy Kay, ID 26. Rows 1–10 of 26.',
    })
  })
})

test.describe('Filters', () => {
  test('filters each column', async ({ page }) => {
    const cases: [Filter, string, number[]][] = [
      ['Filter by first name', 'ANN', [2, 21]],
      ['Filter by last name', 'HA', [1]],
      ['Filter by username', 'ANN.LEE', [2, 21]],
      ['Filter by username', 'EXAMPLE', []],
      ['Filter by e-mail', 'LEE@', [2]],
      ['Filter by ID', '2', [2]],
      ['Filter by age', '34', [1, 22]],
      ['Filter by age', '3', []],
      ['Filter by ID', '02', []],
    ]
    for (const [name, value, ids] of cases) {
      await test.step(`${name}: ${value}`, async () => {
        await filter(page, name).fill(value)
        await expectView(page, {
          ids,
          status:
            ids.length === 0
              ? 'No matching rows.'
              : ids.length === 1
                ? 'Row 1 of 1.'
                : 'Rows 1–2 of 2.',
          count: 1,
          filters: { [name]: value },
        })
        await expect(filter(page, name)).toBeFocused()
        await filter(page, name).fill('')
        await expectView(page, { ids: PAGE_1, status: START })
      })
    }
  })

  test('filters combine and ignore outer spaces', async ({ page }) => {
    await filter(page, 'Filter by age').fill('34')
    await filter(page, 'Filter by last name').fill('ha')
    await expectView(page, {
      ids: [1],
      status: 'Row 1 of 1.',
      count: 1,
      filters: { 'Filter by age': '34', 'Filter by last name': 'ha' },
    })
    await filter(page, 'Filter by age').fill('')
    await filter(page, 'Filter by last name').fill('')
    await expectView(page, { ids: PAGE_1, status: START })

    await filter(page, 'Filter by first name').fill(' ann ')
    await expectView(page, {
      ids: [2, 21],
      status: 'Rows 1–2 of 2.',
      count: 1,
      filters: { 'Filter by first name': ' ann ' },
    })
    await filter(page, 'Filter by first name').fill('')
    await expectView(page, { ids: PAGE_1, status: START })
  })

  test('a filter goes to page 1', async ({ page }) => {
    await pageButton(page, 'Page 3').click()
    await expectIds(page, PAGE_3)
    await filter(page, 'Filter by first name').fill('ann')
    await expectView(page, {
      ids: [2, 21],
      status: 'Rows 1–2 of 2.',
      count: 1,
      filters: { 'Filter by first name': 'ann' },
    })
    await filter(page, 'Filter by first name').fill('')
    await expectView(page, { ids: PAGE_1, status: START })
  })

  test('no matches', async ({ page }) => {
    await filter(page, 'Filter by last name').fill('xyz')
    await expect(body(page).getByRole('row')).toHaveText([NO_MATCH])
    await expect(status(page)).toHaveText('No matching rows.')
    await expectCurrentPage(page, 1, 1)
    await expect(pageButton(page, 'Previous page')).toBeDisabled()
    await expect(pageButton(page, 'Next page')).toBeDisabled()
  })

  test('filters without a delay', async ({ page }) => {
    const T = new Date('2026-12-24T10:00:00').getTime()
    await page.clock.install({ time: T })
    await openPage(page)
    await page.clock.pauseAt(T + 60_000)
    // No runFor on purpose: a debounced filter would never apply.
    await filter(page, 'Filter by first name').pressSequentially('a')
    await expect(status(page)).toHaveText('Rows 1–10 of 15.')
    await filter(page, 'Filter by first name').pressSequentially('nn')
    await expectIds(page, [2, 21])
    await expect(status(page)).toHaveText('Rows 1–2 of 2.')
  })
})

test.describe('Sorting', () => {
  test('sorts in three steps', async ({ page }) => {
    const statuses = ['Rows 1–10 of 25.', 'Rows 11–20 of 25.', 'Rows 21–25 of 25.']
    const lists: [Column, number[], number[]][] = [
      [
        'Age',
        [24, 11, 20, 7, 14, 2, 4, 18, 10, 1, 22, 16, 6, 13, 3, 9, 19, 21, 8, 15, 5, 25, 12, 17, 23],
        [23, 17, 12, 25, 5, 15, 8, 21, 19, 9, 3, 13, 6, 16, 1, 22, 10, 18, 2, 4, 14, 7, 20, 11, 24],
      ],
      ['ID', range(1, 25), range(1, 25).reverse()],
      [
        'First name',
        [18, 2, 21, 19, 10, 12, 7, 5, 23, 8, 11, 4, 24, 13, 15, 1, 6, 3, 17, 22, 14, 16, 9, 25, 20],
        [20, 25, 9, 16, 14, 22, 17, 3, 6, 1, 15, 13, 24, 4, 11, 8, 23, 5, 7, 12, 10, 19, 2, 21, 18],
      ],
    ]
    for (const [name, ascending, descending] of lists) {
      for (const [direction, ids] of [
        ['ascending', ascending],
        ['descending', descending],
      ] as const) {
        await test.step(`${name}, ${direction}`, async () => {
          await sortButton(page, name).click()
          await expectView(page, {
            ids: ids.slice(0, 10),
            status: `Sorted by ${name}, ${direction}. ${START}`,
            sort: [name, direction],
          })
          await expect(sortButton(page, name)).toBeFocused()
          for (const n of [2, 3]) {
            await pageButton(page, `Page ${n}`).click()
            await expectView(page, {
              ids: ids.slice(n * 10 - 10, n * 10),
              status: statuses[n - 1],
              current: n,
              sort: [name, direction],
            })
          }
        })
      }
      await test.step(`${name}, not sorted`, async () => {
        await sortButton(page, name).click()
        await expectView(page, { ids: PAGE_1, status: `Not sorted. ${START}` })
        await expect(sortButton(page, name)).toBeFocused()
      })
    }

    // A tie keeps the order of the data in both directions.
    const filters = { 'Filter by age': '28' }
    await filter(page, 'Filter by age').fill('28')
    for (const direction of ['ascending', 'descending'] as const) {
      await sortButton(page, 'Age').click()
      await expectView(page, {
        ids: [2, 4],
        status: `Sorted by Age, ${direction}. Rows 1–2 of 2.`,
        count: 1,
        sort: ['Age', direction],
        filters,
      })
    }
  })

  test('sorts the other text columns', async ({ page }) => {
    for (const [name, ids] of [
      ['Last name', [20, 9, 24, 3, 16, 25, 4, 12, 13, 1]],
      ['Username', [2, 21, 19, 10, 12, 7, 5, 23, 8, 11]],
      ['E-mail', [21, 2, 19, 10, 12, 7, 5, 23, 8, 11]],
    ] as const) {
      await sortButton(page, name).click()
      await expectView(page, {
        ids: [...ids],
        status: `Sorted by ${name}, ascending. ${START}`,
        sort: [name, 'ascending'],
      })
    }
  })

  test('the status forgets the sort', async ({ page }) => {
    await sortButton(page, 'Age').click()
    await expect(status(page)).toHaveText(`Sorted by Age, ascending. ${START}`)
    await pageButton(page, 'Next page').click()
    await expect(status(page)).toHaveText('Rows 11–20 of 25.')
    await expectSorted(page, ['Age', 'ascending'])

    await sortButton(page, 'Age').click()
    await expect(status(page)).toHaveText(`Sorted by Age, descending. ${START}`)
    await filter(page, 'Filter by last name').fill('e')
    await expect(status(page)).toHaveText('Rows 1–10 of 12.')
    await expectSorted(page, ['Age', 'descending'])
  })

  test('sorting goes to page 1', async ({ page }) => {
    await pageButton(page, 'Page 3').click()
    await expectIds(page, PAGE_3)
    await sortButton(page, 'ID').click()
    await expectView(page, {
      ids: PAGE_1,
      status: `Sorted by ID, ascending. ${START}`,
      sort: ['ID', 'ascending'],
    })
    await pageButton(page, 'Page 2').click()
    await sortButton(page, 'ID').click()
    await expectView(page, {
      ids: range(16, 25).reverse(),
      status: `Sorted by ID, descending. ${START}`,
      sort: ['ID', 'descending'],
    })
    await pageButton(page, 'Page 2').click()
    await sortButton(page, 'ID').click()
    await expectView(page, { ids: PAGE_1, status: `Not sorted. ${START}` })
  })

  test('only one column is sorted', async ({ page }) => {
    for (const modifiers of [[], ['Shift']] as 'Shift'[][]) {
      await test.step(modifiers.length ? 'Shift+click' : 'click', async () => {
        await openPage(page)
        // Twice, for descending: if Age stayed as a second sort key, ID 21 (52) would come before
        // ID 2 (28), the other person called Ann.
        await sortButton(page, 'Age').click()
        await sortButton(page, 'Age').click()
        await expectSorted(page, ['Age', 'descending'])
        await sortButton(page, 'First name').click({ modifiers })
        await expectView(page, {
          ids: [18, 2, 21, 19, 10, 12, 7, 5, 23, 8],
          status: `Sorted by First name, ascending. ${START}`,
          sort: ['First name', 'ascending'],
        })
      })
    }
  })

  test('sorting applies to filtered rows on all pages', async ({ page }) => {
    await pageButton(page, 'Page 2').click()
    await expectIds(page, PAGE_2)
    await sortButton(page, 'Age').click()
    await expectIds(page, [24, 11, 20, 7, 14, 2, 4, 18, 10, 1])

    // The same with a filter that leaves two pages.
    await filter(page, 'Filter by last name').fill('e')
    await expectIds(page, E_BY_AGE_1)
    await pageButton(page, 'Page 2').click()
    await expectView(page, {
      ids: E_BY_AGE_2,
      status: 'Rows 11–12 of 12.',
      current: 2,
      count: 2,
      sort: ['Age', 'ascending'],
      filters: { 'Filter by last name': 'e' },
    })
  })
})

test.describe('Editing', () => {
  test('edits a row', async ({ page }) => {
    const ways: [string, () => Promise<void>, Person][] = [
      [
        'Save',
        () => saveButton(page).click(),
        {
          id: 2,
          first: 'Amy',
          last: 'Kay',
          username: 'amy.k',
          email: 'amy@example.com',
          age: '40',
        },
      ],
      [
        'Enter in the first input',
        () => input(page, 'First name').press('Enter'),
        {
          id: 2,
          first: 'Bea',
          last: 'Low',
          username: 'bea.l',
          email: 'bea@example.com',
          age: '41',
        },
      ],
      [
        'Enter in the last input',
        () => input(page, 'Age').press('Enter'),
        {
          id: 2,
          first: 'Cat',
          last: 'May',
          username: 'cat.m',
          email: 'cat@example.com',
          age: '42',
        },
      ],
    ]
    let before = ANN
    for (const [how, save, after] of ways) {
      await test.step(how, async () => {
        await startEdit(page, before)
        await fillRow(page, {
          first: `  ${after.first} `,
          last: ` ${after.last}  `,
          username: ` ${after.username} `,
          email: ` ${after.email} `,
          age: ` ${after.age} `,
        })
        await save()
        await expectView(page, {
          ids: PAGE_1,
          people: replaced(after),
          status: `Saved ${nameOf(after)}. ${START}`,
        })
        await expect(editButton(page, after)).toBeFocused()
        await expect(deleteButton(page, after)).toBeVisible()
        await expect(editButton(page, before)).toHaveCount(0)
        before = after
      })
    }
  })

  test("starts an edit with the row's values", async ({ page }) => {
    // The sort puts a first part into the status, which "Edit" removes.
    await sortButton(page, 'ID').click()
    await expect(status(page)).toHaveText(`Sorted by ID, ascending. ${START}`)
    await startEdit(page, ANN)
    await expect(status(page)).toHaveText(START)
    await expectInputs(page, ANN)
    await expect(inputs(page)).toHaveCount(5)
    await expectIds(page, PAGE_1)
    await expectErrors(page, {})
  })

  test('disables everything else', async ({ page }) => {
    for (const mode of ['editing', 'adding']) {
      await test.step(mode, async () => {
        if (mode === 'editing') await startEdit(page, ANN)
        else await startAdding(page)

        const others = PAGE_1.filter((id) => mode === 'adding' || id !== 2).map((id) => byId(id))
        const controls = [
          addPerson(page),
          ...FILTERS.map((name) => filter(page, name)),
          ...COLUMNS.map((name) => sortButton(page, name)),
          ...['Previous page', 'Page 1', 'Page 2', 'Page 3', 'Next page'].map((name) =>
            pageButton(page, name),
          ),
          ...others.flatMap((p) => [editButton(page, p), deleteButton(page, p)]),
        ]
        // The property, not toBeDisabled, which also accepts aria-disabled.
        for (const control of controls) await expect(control).toHaveJSProperty('disabled', true)
        // Nothing was missed: only the open row's own controls are enabled.
        await expect(main(page).getByRole('button', { disabled: false })).toHaveText([
          'Save',
          'Cancel',
        ])
        await expect(main(page).getByRole('textbox', { disabled: false })).toHaveCount(5)

        await cancelButton(page).click()
        await expectView(page, { ids: PAGE_1, status: START })
        for (const control of controls) {
          if (control === controls[1 + FILTERS.length + COLUMNS.length]) {
            // "Previous page" on page 1, as before.
            await expect(control).toBeDisabled()
          } else await expect(control).toBeEnabled()
        }
      })
    }
  })

  test('cancel changes nothing', async ({ page }) => {
    const ways: [string, () => Promise<void>][] = [
      ['Escape', () => input(page, 'Age').press('Escape')],
      ['Escape on "Save"', () => saveButton(page).press('Escape')],
      ['"Cancel"', () => cancelButton(page).click()],
      ['Enter on "Cancel"', () => cancelButton(page).press('Enter')],
    ]
    for (const [how, cancel] of ways) {
      await test.step(how, async () => {
        await startEdit(page, ANN)
        await fillRow(page, AMY)
        await expectInputs(page, AMY)
        await cancel()
        await expectView(page, { ids: PAGE_1, status: START })
        await expect(editButton(page, ANN)).toBeFocused()

        await startEdit(page, ANN)
        await expectInputs(page, ANN)
        await cancelButton(page).click()
        await expectView(page, { ids: PAGE_1, status: START })
      })
    }
  })

  test('an edit that moves the row to another page', async ({ page }) => {
    const zed = { ...byId(18), first: 'Zed' }
    const people = replaced(zed)
    const sort: View['sort'] = ['First name', 'ascending']
    await sortButton(page, 'First name').click()
    await startEdit(page, byId(18))
    await fillRow(page, { first: 'Zed' })
    await saveButton(page).click()
    await expectView(page, {
      ids: [2, 21, 19, 10, 12, 7, 5, 23, 8, 11],
      people,
      status: `Saved Zed Snow, ID 18. It is now on page 3. ${START}`,
      sort,
    })
    await expect(editButton(page, ANN)).toBeFocused()

    await pageButton(page, 'Page 3').click()
    await expectView(page, {
      ids: [16, 9, 25, 18, 20],
      people,
      status: 'Rows 21–25 of 25.',
      current: 3,
      sort,
    })
  })

  test('an edit keeps page 2 and moves the row within it', async ({ page }) => {
    const liam = { ...byId(13), age: '50' }
    const sort: View['sort'] = ['Age', 'ascending']
    await sortButton(page, 'Age').click()
    await pageButton(page, 'Page 2').click()
    await expectIds(page, [22, 16, 6, 13, 3, 9, 19, 21, 8, 15])
    await startEdit(page, liam)
    await fillRow(page, { age: '50' })
    await saveButton(page).click()
    await expectView(page, {
      ids: [22, 16, 6, 3, 9, 19, 13, 21, 8, 15],
      people: replaced(liam),
      status: 'Saved Liam Glen, ID 13. Rows 11–20 of 25.',
      current: 2,
      sort,
    })
    await expect(editButton(page, liam)).toBeFocused()
  })

  test('an edit that no longer matches', async ({ page }) => {
    const filters = { 'Filter by last name': 'lee' }
    const ann2 = { ...ANN, last: 'Zed' }
    const ann21 = { ...byId(21), last: 'Zed' }
    const people = PEOPLE.map((p) => (p.id === 2 ? ann2 : p.id === 21 ? ann21 : p))
    await filter(page, 'Filter by last name').fill('lee')
    await startEdit(page, ANN)
    await fillRow(page, { last: 'Zed' })
    await saveButton(page).click()
    await expectView(page, {
      ids: [21],
      status: 'Saved Ann Zed, ID 2. It does not match the filters. Row 1 of 1.',
      count: 1,
      filters,
    })
    await expect(editButton(page, byId(21))).toBeFocused()

    await startEdit(page, byId(21))
    await fillRow(page, { last: 'Zed' })
    await saveButton(page).click()
    await expectView(page, {
      ids: [],
      status: 'Saved Ann Zed, ID 21. It does not match the filters. No matching rows.',
      count: 1,
      filters,
    })
    await expect(addPerson(page)).toBeFocused()

    await filter(page, 'Filter by last name').fill('')
    await expectView(page, { ids: PAGE_1, people, status: START })
    await pageButton(page, 'Page 3').click()
    await expectView(page, { ids: PAGE_3, people, status: 'Rows 21–25 of 25.', current: 3 })
  })

  test('an edit of the last row that no longer matches', async ({ page }) => {
    await filter(page, 'Filter by last name').fill('lee')
    await startEdit(page, byId(21))
    await fillRow(page, { last: 'Zed' })
    await saveButton(page).click()
    await expectView(page, {
      ids: [2],
      status: 'Saved Ann Zed, ID 21. It does not match the filters. Row 1 of 1.',
      count: 1,
      filters: { 'Filter by last name': 'lee' },
    })
    await expect(editButton(page, ANN)).toBeFocused()
  })
})

test.describe('Validation', () => {
  test('rejects invalid values', async ({ page }) => {
    const long = 'Use 40 characters or fewer'
    const charset = 'Use 3 to 20 letters, digits, dots, hyphens or underscores'
    const format = 'Enter an e-mail address like name@example.com'
    const whole = 'Enter a whole number from 18 to 99'
    const cases: [Field, string, string][] = [
      ['First name', '', 'Enter a first name'],
      ['First name', '   ', 'Enter a first name'],
      ['First name', 'a'.repeat(41), long],
      ['Last name', '', 'Enter a last name'],
      ['Last name', '   ', 'Enter a last name'],
      ['Last name', 'a'.repeat(41), long],
      ['Username', '', 'Enter a username'],
      ['Username', 'ab', charset],
      ['Username', 'a'.repeat(21), charset],
      ['Username', 'a b', charset],
      ['Username', 'é12', charset],
      ['Username', 'ANN.LEE2', 'This username is already taken'],
      ['E-mail', '', 'Enter an e-mail address'],
      ...['a', 'a@b', 'a@b.', 'a@.c', 'a@b..c', 'a b@c.de', 'a@b@c.de'].map(
        (value): [Field, string, string] => ['E-mail', value, format],
      ),
      ['E-mail', `${'a'.repeat(49)}@example.com`, 'Use 60 characters or fewer'],
      ...['', '17', '100', '30.5', '030', '1e1', '-20', 'abc'].map(
        (value): [Field, string, string] => ['Age', value, whole],
      ),
    ]
    await startEdit(page, ANN)
    for (const [name, value, error] of cases) {
      await test.step(`${name}: "${value}"`, async () => {
        await input(page, name).fill(value)
        // Clicking "Save" takes the focus away, so the page has to bring it back.
        await saveButton(page).click()
        await expectErrors(page, { [name]: error })
        await expect(input(page, name)).toBeFocused()
        await expect(input(page, name)).toHaveValue(value)
        await expect(saveButton(page)).toBeVisible()
        await expect(status(page)).toHaveText(START)
        await fillRow(page, ANN)
        await expectErrors(page, {})
      })
    }
    // Something to lose: the cancelled values differ from the saved ones.
    await fillRow(page, { ...AMY, age: '17' })
    await saveButton(page).click()
    await expectErrors(page, { Age: whole })
    await cancelButton(page).click()
    await expectView(page, { ids: PAGE_1, status: START })
  })

  test('shows all errors at once, and each goes away on its own', async ({ page }) => {
    await startEdit(page, ANN)
    await fillRow(page, { first: '', last: '', username: '', email: '', age: '' })
    await saveButton(page).click()
    const errors: Partial<Record<Field, string>> = { ...EMPTY_ERRORS }
    await expectErrors(page, errors)
    await expect(input(page, 'First name')).toBeFocused()
    // From the last to the first; any edit is enough, the value need not be valid.
    for (const [name] of [...FIELDS].reverse()) {
      await input(page, name).pressSequentially('x')
      delete errors[name]
      await expectErrors(page, errors)
    }
  })

  test('validates a new person too', async ({ page }) => {
    await startAdding(page)
    await saveButton(page).click()
    await expectErrors(page, EMPTY_ERRORS)
    await expect(input(page, 'First name')).toBeFocused()

    await fillRow(page, { ...AMY, username: 'ANN.LEE' })
    await saveButton(page).click()
    await expectErrors(page, { Username: 'This username is already taken' })
    await expect(input(page, 'Username')).toBeFocused()
    await expectIds(page, ['New', ...PAGE_1])
    await expect(status(page)).toHaveText(START)

    await cancelButton(page).click()
    await expectView(page, { ids: PAGE_1, status: START })
  })

  test('accepts the limits', async ({ page }) => {
    const cases: Partial<Values>[] = [
      { first: 'A' },
      { first: 'a'.repeat(40) },
      { last: 'B' },
      { last: 'b'.repeat(40) },
      { username: 'abc' },
      { username: 'c'.repeat(20) },
      { username: 'A-b_c.1' },
      { email: `${'d'.repeat(48)}@example.com` },
      { age: '18' },
      { age: '99' },
      { age: ' 30 ' },
    ]
    let current = ANN
    for (const values of cases) {
      await test.step(JSON.stringify(values), async () => {
        await startEdit(page, current)
        await fillRow(page, values)
        await saveButton(page).click()
        current = { ...current, ...values }
        current.age = current.age.trim()
        await expectView(page, {
          ids: PAGE_1,
          people: replaced(current),
          status: `Saved ${nameOf(current)}. ${START}`,
        })
      })
    }
  })

  test('keeps its own username', async ({ page }) => {
    for (const username of ['ann.lee', 'ANN.LEE']) {
      await startEdit(page, ANN)
      await fillRow(page, { username })
      await saveButton(page).click()
      await expectView(page, {
        ids: PAGE_1,
        people: replaced({ ...ANN, username }),
        status: `Saved Ann Lee, ID 2. ${START}`,
      })
    }
  })
})

test.describe('Adding', () => {
  test('adds a person', async ({ page }) => {
    await filter(page, 'Filter by last name').fill('e')
    await sortButton(page, 'Age').click()
    await pageButton(page, 'Page 2').click()
    await expectIds(page, E_BY_AGE_2)

    await startAdding(page)
    await expectIds(page, ['New', ...E_BY_AGE_2])
    await expectCurrentPage(page, 2, 2)
    await expect(status(page)).toHaveText('Rows 11–12 of 12.')
    await expectInputs(page, { first: '', last: '', username: '', email: '', age: '' })
    await fillRow(page, AMY)
    await input(page, 'Age').press('Enter')
    await expectView(page, {
      ids: [26, ...range(1, 9)],
      people: [AMY, ...PEOPLE],
      status: 'Added Amy Kay, ID 26. Rows 1–10 of 26.',
    })
    await expect(editButton(page, AMY)).toBeFocused()

    await filter(page, 'Filter by last name').fill('xyz')
    await expectIds(page, [NO_MATCH])
    await startAdding(page)
    await expectIds(page, ['New', NO_MATCH])
    await expect(status(page)).toHaveText('No matching rows.')
    const bea = person(27, 'Bea Low', 41)
    await fillRow(page, bea)
    await input(page, 'Age').press('Enter')
    await expectView(page, {
      ids: [27, 26, ...range(1, 8)],
      people: [bea, AMY, ...PEOPLE],
      status: 'Added Bea Low, ID 27. Rows 1–10 of 27.',
    })
    await expect(editButton(page, bea)).toBeFocused()
  })

  test('cancelling a new row', async ({ page }) => {
    const filters = { 'Filter by last name': 'e' }
    const sort: View['sort'] = ['Age', 'ascending']
    await filter(page, 'Filter by last name').fill('e')
    await sortButton(page, 'Age').click()
    await expect(status(page)).toHaveText('Sorted by Age, ascending. Rows 1–10 of 12.')

    await test.step('Escape', async () => {
      await startAdding(page)
      await expect(status(page)).toHaveText('Rows 1–10 of 12.')
      await fillRow(page, AMY)
      await input(page, 'Age').press('Escape')
      await expectView(page, {
        ids: E_BY_AGE_1,
        status: 'Rows 1–10 of 12.',
        count: 2,
        sort,
        filters,
      })
      await expect(addPerson(page)).toBeFocused()
    })

    await test.step('"Cancel", on page 2', async () => {
      await pageButton(page, 'Page 2').click()
      await startAdding(page)
      // The values of the cancelled row are gone.
      await expectInputs(page, { first: '', last: '', username: '', email: '', age: '' })
      await fillRow(page, AMY)
      await cancelButton(page).click()
      await expectView(page, {
        ids: E_BY_AGE_2,
        status: 'Rows 11–12 of 12.',
        current: 2,
        count: 2,
        sort,
        filters,
      })
      await expect(addPerson(page)).toBeFocused()
    })

    await startAdding(page)
    await fillRow(page, AMY)
    await saveButton(page).click()
    await expectView(page, {
      ids: [26, ...range(1, 9)],
      people: [AMY, ...PEOPLE],
      status: 'Added Amy Kay, ID 26. Rows 1–10 of 26.',
    })
  })

  test('an ID is never used again', async ({ page }) => {
    const dialogs = answerDialogs(page, 'accept')
    await startAdding(page)
    // A failed save takes no ID.
    await saveButton(page).click()
    await expectErrors(page, EMPTY_ERRORS)
    await fillRow(page, AMY)
    await saveButton(page).click()
    await expect(status(page)).toHaveText('Added Amy Kay, ID 26. Rows 1–10 of 26.')

    await deleteButton(page, AMY).click()
    await expectView(page, { ids: PAGE_1, status: `Deleted Amy Kay, ID 26. ${START}` })
    await expect(deleteButton(page, MIA)).toBeFocused()
    expect(dialogs).toEqual([question(AMY)])

    const again = { ...AMY, id: 27 }
    await startAdding(page)
    await fillRow(page, again)
    await saveButton(page).click()
    await expectView(page, {
      ids: [27, ...range(1, 9)],
      people: [again, ...PEOPLE],
      status: 'Added Amy Kay, ID 27. Rows 1–10 of 26.',
    })
  })
})

test.describe('Deleting', () => {
  test('deletes a row', async ({ page }) => {
    const dialogs = answerDialogs(page, 'accept')
    await deleteButton(page, ANN).click()
    await expectView(page, {
      ids: [1, ...range(3, 11)],
      status: 'Deleted Ann Lee, ID 2. Rows 1–10 of 24.',
    })
    await expect(deleteButton(page, byId(3))).toBeFocused()
    expect(dialogs).toEqual([{ type: 'confirm', message: 'Delete Ann Lee, ID 2?' }])

    // The filter, the sorting and the page stay. ID 2 is gone, so 11 last names have an "e".
    await filter(page, 'Filter by last name').fill('e')
    await sortButton(page, 'Age').click()
    await deleteButton(page, byId(14)).click()
    const view = {
      count: 1,
      sort: ['Age', 'ascending'] as View['sort'],
      filters: { 'Filter by last name': 'e' },
    }
    await expectView(page, {
      ids: [11, 4, 22, 16, 6, 13, 19, 21, 8, 25],
      status: 'Deleted Ruby Lane, ID 14. Rows 1–10 of 10.',
      ...view,
    })
    await expect(deleteButton(page, byId(4))).toBeFocused()
    expect(dialogs.slice(1)).toEqual([question(byId(14))])
  })

  test('a delete keeps page 2', async ({ page }) => {
    answerDialogs(page, 'accept')
    await pageButton(page, 'Page 2').click()
    await deleteButton(page, byId(13)).click()
    await expectView(page, {
      ids: [11, 12, ...range(14, 21)],
      status: 'Deleted Liam Glen, ID 13. Rows 11–20 of 24.',
      current: 2,
    })
    await expect(deleteButton(page, byId(14))).toBeFocused()
  })

  test('a declined delete changes nothing', async ({ page }) => {
    const dialogs = answerDialogs(page, 'dismiss')
    // The sort puts a first part into the status, which a declined delete must not remove.
    await sortButton(page, 'Age').click()
    const view: View = {
      ids: [24, 11, 20, 7, 14, 2, 4, 18, 10, 1],
      status: `Sorted by Age, ascending. ${START}`,
      sort: ['Age', 'ascending'],
    }
    await expectView(page, view)
    const ways: [string, () => Promise<void>][] = [
      ['mouse', () => deleteButton(page, ANN).click()],
      ['Enter', () => deleteButton(page, ANN).press('Enter')],
      ['Space', () => deleteButton(page, ANN).press('Space')],
    ]
    for (const [how, press] of ways) {
      await test.step(how, async () => {
        dialogs.length = 0
        await press()
        await expect.poll(() => dialogs).toEqual([question(ANN)])
        await expectView(page, view)
        await expect(deleteButton(page, ANN)).toBeFocused()
        expect(dialogs).toHaveLength(1)
      })
    }
  })

  test('focus after deleting', async ({ page }) => {
    answerDialogs(page, 'accept')
    await test.step('the last row of page 1', async () => {
      await deleteButton(page, byId(10)).click()
      await expectView(page, {
        ids: [...range(1, 9), 11],
        status: 'Deleted Clara Moss, ID 10. Rows 1–10 of 24.',
      })
      await expect(deleteButton(page, byId(11))).toBeFocused()
    })
    await test.step('the last row of all', async () => {
      await pageButton(page, 'Page 3').click()
      await deleteButton(page, byId(25)).click()
      await expectView(page, {
        ids: [22, 23, 24],
        status: 'Deleted Vera Field, ID 25. Rows 21–23 of 23.',
        current: 3,
      })
      await expect(deleteButton(page, byId(24))).toBeFocused()
    })
    await test.step('the only match of a filter', async () => {
      await filter(page, 'Filter by ID').fill('2')
      await deleteButton(page, ANN).click()
      await expectView(page, {
        ids: [],
        status: 'Deleted Ann Lee, ID 2. No matching rows.',
        count: 1,
        filters: { 'Filter by ID': '2' },
      })
      await expect(addPerson(page)).toBeFocused()
    })
  })

  test('deleting the only row of the last page', async ({ page }) => {
    answerDialogs(page, 'accept')
    await pageButton(page, 'Page 3').click()
    for (const [id, rest, rows] of [
      [22, [21, 23, 24, 25], 'Rows 21–24 of 24.'],
      [23, [21, 24, 25], 'Rows 21–23 of 23.'],
      [24, [21, 25], 'Rows 21–22 of 22.'],
      [25, [21], 'Row 21 of 21.'],
    ] as const) {
      await deleteButton(page, byId(id)).click()
      await expectView(page, {
        ids: [...rest],
        status: `Deleted ${nameOf(byId(id))}. ${rows}`,
        current: 3,
      })
    }
    await deleteButton(page, byId(21)).click()
    await expectView(page, {
      ids: PAGE_2,
      status: 'Deleted Ann Lee, ID 21. Rows 11–20 of 20.',
      current: 2,
      count: 2,
    })
    await expect(deleteButton(page, byId(20))).toBeFocused()
  })
})

test.describe('Double-click and held Enter', () => {
  type Point = { x: number; y: number }
  const inBox = (point: Point, box: Point & { width: number; height: number }) =>
    point.x >= box.x &&
    point.x <= box.x + box.width &&
    point.y >= box.y &&
    point.y <= box.y + box.height
  const boxOf = async (locator: Locator) => (await locator.boundingBox())!

  // By coordinates, not locator.dblclick: the first click replaces, moves or disables the button,
  // and the second one must land on whatever is at the same place then. Returns that place.
  async function doubleClickAnywhere(page: Page, button: Locator) {
    await expect(button).toBeInViewport({ ratio: 1 })
    const box = await boxOf(button)
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    await page.mouse.dblclick(point.x, point.y)
    return point
  }

  async function doubleClick(page: Page, button: Locator) {
    expect(await scrollY(page)).toBe(0)
    const point = await doubleClickAnywhere(page, button)
    expect(await scrollY(page)).toBe(0)
    return point
  }

  // Setup check: the second click landed on the page, but on no button.
  async function expectNoButtonAt(page: Page, point: Point) {
    const found = await page.evaluate(({ x, y }) => {
      type El = { closest: (selector: string) => El | null; textContent: string }
      const { document } = globalThis as unknown as {
        document: { elementFromPoint: (x: number, y: number) => El | null }
      }
      const element = document.elementFromPoint(x, y)
      return { onPage: element !== null, button: element?.closest('button')?.textContent ?? null }
    }, point)
    expect(found).toEqual({ onPage: true, button: null })
  }

  test('a double-click on "Edit" only opens the row', async ({ page }) => {
    await doubleClick(page, editButton(page, ANN))
    await expect(saveButton(page)).toBeVisible()
    await expectInputs(page, ANN)
    await expect(input(page, 'First name')).toBeFocused()
    await expect(status(page)).toHaveText(START)
    await expectIds(page, PAGE_1)
  })

  test('a double-click on "Save" only saves', async ({ page }) => {
    const anna = { ...ANN, first: 'Anna' }
    await startEdit(page, ANN)
    await fillRow(page, { first: 'Anna' })
    await doubleClick(page, saveButton(page))
    await expectView(page, {
      ids: PAGE_1,
      people: replaced(anna),
      status: `Saved Anna Lee, ID 2. ${START}`,
    })
    await expect(editButton(page, anna)).toBeFocused()
  })

  test('a double-click on "Cancel" only cancels', async ({ page }) => {
    const dialogs = answerDialogs(page, 'dismiss')
    await startEdit(page, ANN)
    await doubleClick(page, cancelButton(page))
    await expectView(page, { ids: PAGE_1, status: START })
    await expect(editButton(page, ANN)).toBeFocused()
    expect(dialogs).toEqual([])
  })

  test('a double-click on "Delete" asks and deletes once', async ({ page }) => {
    // After the first click the next person's "Delete" is under the pointer.
    const dialogs = answerDialogs(page, 'accept')
    await doubleClick(page, deleteButton(page, ANN))
    await expectView(page, {
      ids: [1, ...range(3, 11)],
      status: 'Deleted Ann Lee, ID 2. Rows 1–10 of 24.',
    })
    await expect(deleteButton(page, byId(3))).toBeFocused()
    expect(dialogs).toEqual([question(ANN)])
  })

  test('a double-click on "Add person" opens a new row', async ({ page }) => {
    await doubleClick(page, addPerson(page))
    await expectIds(page, ['New', ...PAGE_1])
    await expect(input(page, 'First name')).toBeFocused()
    await expect(status(page)).toHaveText(START)
  })

  test('a double-click on "Next page" on page 2 shows page 3', async ({ page }) => {
    await pageButton(page, 'Page 2').click()
    await expectCurrentPage(page, 2, 3)
    await doubleClick(page, pageButton(page, 'Next page'))
    await expectView(page, { ids: PAGE_3, status: 'Rows 21–25 of 25.', current: 3 })
    await expect(pageButton(page, 'Page 3')).toBeFocused()
  })

  test('a double-click on "Next page" on page 1 goes to page 3', async ({ page }) => {
    await doubleClick(page, pageButton(page, 'Next page'))
    await expectView(page, { ids: PAGE_3, status: 'Rows 21–25 of 25.', current: 3 })
    await expect(pageButton(page, 'Page 3')).toBeFocused()
  })

  test('a double-click on "Save" when no row is left', async ({ page }) => {
    const mia = { ...MIA, last: 'Zed' }
    await filter(page, 'Filter by last name').fill('hart')
    await startEdit(page, MIA)
    await fillRow(page, { last: 'Zed' })
    const point = await doubleClick(page, saveButton(page))
    await expectView(page, {
      ids: [],
      status: `Saved ${nameOf(mia)}. It does not match the filters. No matching rows.`,
      count: 1,
      filters: { 'Filter by last name': 'hart' },
    })
    await expectNoButtonAt(page, point)
    await expect(addPerson(page)).toBeFocused()
  })

  test('a double-click on "Save" when the last row goes', async ({ page }) => {
    await filter(page, 'Filter by last name').fill('lee')
    await startEdit(page, byId(21))
    await fillRow(page, { last: 'Zed' })
    const point = await doubleClick(page, saveButton(page))
    await expectView(page, {
      ids: [2],
      status: 'Saved Ann Zed, ID 21. It does not match the filters. Row 1 of 1.',
      count: 1,
      filters: { 'Filter by last name': 'lee' },
    })
    await expectNoButtonAt(page, point)
    await expect(editButton(page, ANN)).toBeFocused()
  })

  test('a double-click on "Cancel" of a new row when nothing matches', async ({ page }) => {
    const dialogs = answerDialogs(page, 'dismiss')
    const view: View = {
      ids: [],
      status: 'No matching rows.',
      count: 1,
      filters: { 'Filter by last name': 'xyz' },
    }
    await filter(page, 'Filter by last name').fill('xyz')
    await expectView(page, view)
    await startAdding(page)
    const point = await doubleClick(page, cancelButton(page))
    await expectView(page, view)
    await expectNoButtonAt(page, point)
    await expect(addPerson(page)).toBeFocused()
    expect(dialogs).toEqual([])
  })

  test.describe('on a low window', () => {
    test.use({ viewport: { width: 1280, height: 500 } })

    test('a double-click on "Cancel" that scrolls the page', async ({ page }) => {
      const dialogs = answerDialogs(page, 'dismiss')
      await startAdding(page)
      // The distance that puts "Cancel" where "Page 3" is while the page is not scrolled. Measured,
      // because it depends on the fonts of the machine.
      expect(await scrollY(page)).toBe(0)
      const cancel = await boxOf(cancelButton(page))
      const page3 = await boxOf(pageButton(page, 'Page 3'))
      const distance = Math.round(cancel.y + cancel.height / 2 - (page3.y + page3.height / 2))
      await page.evaluate(
        (y) =>
          (globalThis as unknown as { scrollTo: (x: number, y: number) => void }).scrollTo(0, y),
        distance,
      )
      await expect.poll(() => scrollY(page)).toBe(distance)
      const point = await doubleClickAnywhere(page, cancelButton(page))

      // The setup: the first click scrolled the page back up, to the focused "Add person", and that
      // brought "Page 3" under the pointer.
      await expect.poll(() => scrollY(page)).toBe(0)
      expect(inBox(point, await boxOf(pageButton(page, 'Page 3')))).toBe(true)

      await expectView(page, { ids: PAGE_1, status: START })
      await expect(addPerson(page)).toBeFocused()
      expect(dialogs).toEqual([])
    })
  })

  test.describe('at 390 px', () => {
    // Tall enough for the whole page, so that only the table scrolls, and only sideways.
    test.use({ viewport: { width: 390, height: 1200 } })

    const tableX = async (page: Page) => (await boxOf(header(page, 'ID'))).x

    // Scrolls the table with the wheel until the button is in view and stands still.
    async function scrollTableTo(page: Page, button: Locator) {
      await expect(button).not.toBeInViewport()
      const before = await tableX(page)
      // The middle of the window: filling the inputs can have scrolled the first column away.
      const { y, height } = await boxOf(header(page, 'ID'))
      await page.mouse.move(195, y + height / 2)
      await page.mouse.wheel(700, 0)
      await expect(button).toBeInViewport({ ratio: 1 })
      await button.click({ trial: true })
      expect(await tableX(page)).toBeLessThan(before)
    }

    // The setup: the first click scrolled the table back, to the focused "First name", and that
    // brought another input under the pointer.
    async function expectScrolledBack(page: Page, start: number, point: Point) {
      await expect.poll(() => tableX(page)).toBe(start)
      expect(inBox(point, await boxOf(input(page, 'Last name')))).toBe(true)
    }

    test('a double-click on "Edit" that scrolls the table', async ({ page }) => {
      const start = await tableX(page)
      await scrollTableTo(page, editButton(page, ANN))
      const point = await doubleClick(page, editButton(page, ANN))
      await expectScrolledBack(page, start, point)
      await expect(input(page, 'First name')).toBeFocused()
      await expectInputs(page, ANN)
      await expectIds(page, PAGE_1)
      await expect(status(page)).toHaveText(START)
    })

    test('a double-click on an invalid "Save" that scrolls the table', async ({ page }) => {
      const start = await tableX(page)
      await editButton(page, ANN).click()
      await fillRow(page, { first: '' })
      await scrollTableTo(page, saveButton(page))
      const point = await doubleClick(page, saveButton(page))
      await expectScrolledBack(page, start, point)
      await expect(input(page, 'First name')).toBeFocused()
      await expectErrors(page, { 'First name': 'Enter a first name' })
      await expectInputs(page, { ...ANN, first: '' })
      await expectIds(page, PAGE_1)
      await expect(status(page)).toHaveText(START)
    })

    test('a double-click on "Save" when a long status moves the table', async ({ page }) => {
      // The first row: whatever the font, there are only cells without buttons above its "Save".
      const long = { ...MIA, first: 'W'.repeat(40), last: 'W'.repeat(40) }
      await editButton(page, MIA).click()
      await fillRow(page, long)
      await scrollTableTo(page, saveButton(page))
      const before = await boxOf(saveButton(page))
      const point = await doubleClick(page, saveButton(page))
      await expectView(page, {
        ids: PAGE_1,
        people: replaced(long),
        status: `Saved ${nameOf(long)}. ${START}`,
      })
      // The setup: "Edit" took the place of "Save" in its row, but the status pushed the table down,
      // so the second click landed above the buttons.
      const after = await boxOf(editButton(page, long))
      expect(after.x).toBe(before.x)
      expect(after.y).toBeGreaterThan(point.y)
      await expectNoButtonAt(page, point)
      await expect(editButton(page, long)).toBeFocused()
    })
  })

  test('a double-click on the text of a cell selects the word', async ({ page }) => {
    const selection = () =>
      page.evaluate(() =>
        (globalThis as unknown as { getSelection: () => object }).getSelection().toString(),
      )
    // The place of the text itself: its cell is wider.
    const wordCentre = (text: string) =>
      body(page)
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
    const expectSelects = async (word: string) => {
      const { x, y } = await wordCentre(word)
      await page.mouse.dblclick(x, y)
      await expect.poll(selection).toBe(word)
    }
    await expectSelects('Oscar')
    await expectSelects('Fields')

    // Also right after a double-click on a button, which must not switch it off.
    await doubleClick(page, editButton(page, ANN))
    await input(page, 'First name').press('Escape')
    await expect(editButton(page, ANN)).toBeFocused()
    await expectSelects('Hugo')
    await expectView(page, { ids: PAGE_1, status: START })
  })

  test('holding Enter on "Edit" only opens the row', async ({ page }) => {
    await editButton(page, ANN).focus()
    // Every down after the first is a repeat, as when the key is held.
    for (let i = 0; i < 4; i++) await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    await expect(saveButton(page)).toBeVisible()
    await expect(input(page, 'First name')).toBeFocused()
    await expect(status(page)).toHaveText(START)

    await page.keyboard.press('Enter')
    await expectView(page, { ids: PAGE_1, status: `Saved Ann Lee, ID 2. ${START}` })
    await expect(editButton(page, ANN)).toBeFocused()
  })

  test('holding Enter on "Cancel" of a new row only cancels', async ({ page }) => {
    await startAdding(page)
    await cancelButton(page).focus()
    for (let i = 0; i < 4; i++) await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    await expectView(page, { ids: PAGE_1, status: START })
    await expect(addPerson(page)).toBeFocused()

    await page.keyboard.press('Enter')
    await expectIds(page, ['New', ...PAGE_1])
    await expect(input(page, 'First name')).toBeFocused()
  })
})

test.describe('Layout', () => {
  test('long values wrap inside their own cell', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    const long = {
      ...ANN,
      first: 'W'.repeat(40),
      last: 'W'.repeat(40),
      email: `${'W'.repeat(48)}@example.com`,
    }
    expect(long.email).toHaveLength(60)
    // All seven: a long name can squeeze "Username" while "Age" stays where it was.
    const columnBoxes = async () => {
      const boxes = []
      for (const name of [...COLUMNS, 'Actions'] as const) {
        const { x, width } = (await header(page, name).boundingBox())!
        boxes.push({ name, x, width })
      }
      return boxes
    }
    const before = await columnBoxes()

    await startEdit(page, ANN)
    await fillRow(page, long)
    await saveButton(page).click()
    await expectView(page, {
      ids: PAGE_1,
      people: replaced(long),
      status: `Saved ${nameOf(long)}. ${START}`,
    })
    await expect(deleteButton(page, long)).toBeInViewport({ ratio: 1 })
    expect(await columnBoxes()).toEqual(before)

    const widths = await body(page)
      .getByRole('row')
      .nth(1)
      .getByRole('cell')
      .evaluateAll((cells) =>
        (cells as unknown as { scrollWidth: number; clientWidth: number }[]).map((cell) => ({
          scrollWidth: cell.scrollWidth,
          clientWidth: cell.clientWidth,
        })),
      )
    expect(widths).toHaveLength(7)
    for (const { scrollWidth, clientWidth } of widths) {
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
    }
  })

  test.describe('at 390 px', () => {
    // Tall enough for the whole page, so that nothing scrolls it up or down.
    test.use({ viewport: { width: 390, height: 1200 } })

    test('narrow screen', async ({ page }) => {
      const documentWidth = await page.evaluate(
        () =>
          (globalThis as unknown as { document: { documentElement: { scrollWidth: number } } })
            .document.documentElement.scrollWidth,
      )
      expect(documentWidth).toBeLessThanOrEqual(390)
      await expect(deleteButton(page, MIA)).toBeVisible()
      await expect(deleteButton(page, MIA)).not.toBeInViewport()

      // A real wheel: scrollIntoViewIfNeeded also works in a container the user can't scroll.
      const cell = (await bodyCells(page).first().boundingBox())!
      await page.mouse.move(cell.x + cell.width / 2, cell.y + cell.height / 2)
      await page.mouse.wheel(700, 0)
      await expect(deleteButton(page, MIA)).toBeInViewport({ ratio: 1 })
      expect(await scrollY(page)).toBe(0)

      const mary = { ...MIA, first: 'Mary' }
      await startEdit(page, MIA)
      await fillRow(page, { first: 'Mary' })
      await saveButton(page).click()
      await expectView(page, {
        ids: PAGE_1,
        people: replaced(mary),
        status: `Saved Mary Hart, ID 1. ${START}`,
      })
      await expect(editButton(page, mary)).toBeFocused()
    })
  })
})
