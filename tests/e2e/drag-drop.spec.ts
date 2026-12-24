import { expect, test, type Locator, type Page } from '@playwright/test'

// Keyboard drags run on a paused clock (rule 8, "Timed checks" in test-writer.md): dnd-kit starts
// listening for keys, and gives focus back after a drop, in timers that move only on runFor. So
// each key is pressed exactly once; a lost key is a failure, never a reason to press again.
//
// Mouse drags and the "New task" form run on the real clock, because no timer decides their
// result. The exceptions are the checks that focus did not move after a rejected name.
//
// For 50 ms after a mouse drop dnd-kit can swallow a click, so no test clicks right after one.

const T = new Date('2026-12-24T10:00:00').getTime()
// Longer than any timer or animation frame the page may queue (rule 8).
const SETTLE = 1000

const PLANTS = 'Water the plants'
const BALCONY = 'Water the plants on the balcony'
const TABLE = 'Book a table'
const STAMPS = 'Buy stamps'
const TODO = [PLANTS, BALCONY, TABLE]
const DONE = [STAMPS]

const EMPTY = 'Enter a task name'
const TOO_LONG = 'Use 60 characters or fewer'
const DUPLICATE = 'This task already exists'
const INSTRUCTIONS =
  'Press Space or Enter to pick up the task. Use the left and right arrow keys to choose a ' +
  'column. Press Space, Enter or Tab to drop it, or Escape to cancel.'

type Column = 'To do' | 'Done'
type Point = { x: number; y: number }
type Box = Point & { width: number; height: number }

const column = (page: Page, name: Column) => page.getByRole('region', { name, exact: true })
const items = (page: Page, name: Column) =>
  column(page, name).getByRole('list').getByRole('listitem')
const handle = (page: Page, task: string) =>
  page.getByRole('button', { name: `Move ${task}`, exact: true })
const deleteButton = (page: Page, task: string) =>
  page.getByRole('button', { name: `Delete ${task}`, exact: true })
const card = (page: Page, task: string) =>
  page.getByRole('listitem').filter({ has: handle(page, task) })
const field = (page: Page) => page.getByRole('textbox', { name: 'New task' })
const addButton = (page: Page) => page.getByRole('button', { name: 'Add task' })
const status = (page: Page) => page.getByRole('status')

const pickedUp = (task: string, from: Column) => `Picked up "${task}" from ${from}.`
const isOver = (task: string, name: Column) => `"${task}" is over ${name}.`
const notOver = (task: string) => `"${task}" is not over a column.`
const movedTo = (task: string, name: Column) => `"${task}" was moved to ${name}.`
const staysIn = (task: string, name: Column) => `"${task}" stays in ${name}.`
const droppedOutside = (task: string, name: Column) =>
  `Dropped outside. "${task}" stays in ${name}.`
const cancelled = (task: string, name: Column) => `Move cancelled. "${task}" stays in ${name}.`

// Both lists in full, in order.
async function expectLists(page: Page, todo: string[], done: string[]) {
  await expect(items(page, 'To do')).toHaveText(todo)
  await expect(items(page, 'Done')).toHaveText(done)
}

async function open(page: Page) {
  await page.goto('extra/drag-drop')
  await expect(page.getByRole('heading', { level: 1, name: 'Drag & Drop' })).toBeVisible()
  await expectLists(page, TODO, DONE)
}

async function openPaused(page: Page) {
  // Kept from before the clock is installed: pressTogether needs time that really passes.
  await page.addInitScript(() => {
    const { performance } = globalThis
    Object.assign(globalThis, { realNow: performance.now.bind(performance) })
  })
  await page.clock.install({ time: T })
  await page.goto('extra/drag-drop')
  await page.clock.pauseAt(T + 60_000)
  await expectLists(page, TODO, DONE)
}

// Keyboard

// The last runFor fires the zero-delay timer in which dnd-kit starts listening for keys.
async function pickUp(page: Page, task: string, from: Column = 'To do', key = 'Space') {
  await handle(page, task).focus()
  await page.clock.runFor(SETTLE)
  await expect(handle(page, task)).toBeFocused()
  await page.keyboard.press(key)
  await expect(handle(page, task)).toHaveAttribute('aria-pressed', 'true')
  await expect(status(page)).toHaveText(pickedUp(task, from))
  await page.clock.runFor(SETTLE)
}

// One press, and its announcement. Keys that follow each other without this wait have their own
// tests, see pressTogether.
async function pressArrow(page: Page, task: string, to: Column) {
  await page.keyboard.press(to === 'Done' ? 'ArrowRight' : 'ArrowLeft')
  await expect(status(page)).toHaveText(isOver(task, to))
}

// Sends the keys back to back, without waiting for the page to answer one before the next is
// sent. The page is kept busy meanwhile, so the keys queue up and reach it with nothing in
// between; otherwise it sometimes has time to catch up, and a page that acts on the column from
// before the arrow passes.
async function pressTogether(page: Page, ...keys: string[]) {
  const busy = page.evaluate(() => {
    const { realNow } = globalThis as unknown as { realNow: () => number }
    const end = realNow() + 200
    while (realNow() < end);
  })
  await Promise.all([busy, ...keys.map((key) => page.keyboard.press(key))])
}

// Presses a key that ends the drag. The runFor lets dnd-kit give focus back.
async function endDrag(page: Page, key: string, text: string) {
  await page.keyboard.press(key)
  await expect(status(page)).toHaveText(text)
  await page.clock.runFor(SETTLE)
}

// Mouse

// The tests' tsconfig has no DOM lib, so window is reached through globalThis.
const scrollPosition = (page: Page) =>
  page.evaluate(() => {
    const { scrollX, scrollY } = globalThis as unknown as { scrollX: number; scrollY: number }
    return { scrollX, scrollY }
  })

const documentSize = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, scrollHeight } = (
      globalThis as unknown as {
        document: { documentElement: { scrollWidth: number; scrollHeight: number } }
      }
    ).document.documentElement
    return { scrollWidth, scrollHeight }
  })

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  expect(box, 'element should be on the page').not.toBeNull()
  return box!
}

const centre = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
const contains = (box: Box, { x, y }: Point) =>
  x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height

const moveMouse = (page: Page, { x, y }: Point) => page.mouse.move(x, y, { steps: 10 })

async function grab(page: Page, task: string, from: Column = 'To do') {
  await moveMouse(page, centre(await boxOf(handle(page, task))))
  await page.mouse.down()
  await expect(status(page)).toHaveText(pickedUp(task, from))
}

// An empty spot of a column, below its last task.
async function emptySpot(page: Page, name: Column): Promise<Point> {
  const box = await boxOf(column(page, name))
  return { x: box.x + box.width / 2, y: box.y + box.height - 12 }
}

async function middleOfGap(page: Page): Promise<Point> {
  const todo = await boxOf(column(page, 'To do'))
  const done = await boxOf(column(page, 'Done'))
  return { x: (todo.x + todo.width + done.x) / 2, y: todo.y + todo.height / 2 }
}

async function dragOver(page: Page, task: string, to: Column) {
  const point = await emptySpot(page, to)
  await moveMouse(page, point)
  await expect(status(page)).toHaveText(isOver(task, to))
  return point
}

async function dragToGap(page: Page, task: string) {
  const point = await middleOfGap(page)
  await moveMouse(page, point)
  await expect(status(page)).toHaveText(notOver(task))
  return point
}

const expectNoScroll = async (page: Page) =>
  expect(await scrollPosition(page)).toEqual({ scrollX: 0, scrollY: 0 })

// Nothing moved out from under the resting pointer.
async function releaseOver(page: Page, name: Column, pointer: Point, text: string) {
  expect(contains(await boxOf(column(page, name)), pointer)).toBe(true)
  await expectNoScroll(page)
  await page.mouse.up()
  await expect(status(page)).toHaveText(text)
}

async function mouseMove(page: Page, task: string, from: Column, to: Column) {
  await grab(page, task, from)
  await releaseOver(page, to, await dragOver(page, task, to), movedTo(task, to))
}

// Form

async function expectError(page: Page, text: string) {
  await expect(field(page)).toHaveAccessibleDescription(text)
  await expect(field(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText(text, { exact: true })).toBeVisible()
}

async function expectNoError(page: Page) {
  await expect(field(page)).toHaveAccessibleDescription('')
  await expect(field(page)).not.toHaveAttribute('aria-invalid', 'true')
  for (const text of [EMPTY, TOO_LONG, DUPLICATE]) {
    await expect(page.getByText(text, { exact: true })).toHaveCount(0)
  }
}

async function submitWith(page: Page, way: 'button' | 'Enter') {
  if (way === 'button') await addButton(page).click()
  else await field(page).press('Enter')
}

const allDeleteButtons = (page: Page) =>
  page.getByRole('main').getByRole('button', { name: /^Delete / })

async function lockableControls(page: Page) {
  await expect(allDeleteButtons(page)).toHaveCount(4)
  return [field(page), addButton(page), ...(await allDeleteButtons(page).all())]
}

// The DOM property, because toBeDisabled also accepts aria-disabled.
async function expectControlsDisabled(page: Page, disabled: boolean) {
  for (const control of await lockableControls(page)) {
    await expect(control).toHaveJSProperty('disabled', disabled)
    if (!disabled) await expect(control).toBeEnabled()
  }
}

test.describe('Columns', () => {
  test('shows both columns with their tasks', async ({ page }) => {
    await open(page)
    await expect(
      page.getByText(
        'Drag a task by its handle, or focus the handle and press Space, then use the left and right arrow keys.',
        { exact: true },
      ),
    ).toBeVisible()
    for (const name of ['To do', 'Done'] as const) {
      await expect(
        column(page, name).getByRole('heading', { level: 2, name, exact: true }),
      ).toBeVisible()
    }
    for (const task of [...TODO, ...DONE]) {
      await expect(card(page, task).getByText(task, { exact: true })).toBeVisible()
      await expect(card(page, task).getByRole('button')).toHaveCount(2)
      await expect(handle(page, task)).toBeVisible()
      await expect(deleteButton(page, task)).toBeVisible()
    }
  })

  test('the lists reset after leaving the page', async ({ page }) => {
    await open(page)
    await field(page).fill('Call the plumber')
    await field(page).press('Enter')
    await deleteButton(page, STAMPS).click()
    await expectLists(page, [...TODO, 'Call the plumber'], [])

    // A full page load would reset the lists on any page, so the marker proves there was none.
    await page.evaluate(() => {
      ;(globalThis as unknown as { sameDocument: boolean }).sameDocument = true
    })
    const menu = page.getByRole('navigation', { name: 'Main menu' })
    await menu.getByRole('link', { name: 'Calendar', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible()
    await menu.getByRole('link', { name: 'Drag & Drop', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Drag & Drop' })).toBeVisible()

    await expectLists(page, TODO, DONE)
    expect(
      await page.evaluate(
        () => (globalThis as unknown as { sameDocument?: boolean }).sameDocument === true,
      ),
    ).toBe(true)
  })
})

test.describe('Dragging with the mouse', () => {
  // Taller than the page: dnd-kit scrolls when the pointer nears an edge of a page that can.
  test.use({ viewport: { width: 1280, height: 1000 } })

  test.beforeEach(async ({ page }) => {
    await open(page)
  })

  test('moves a task to Done and back, to the end of the list', async ({ page }) => {
    await mouseMove(page, PLANTS, 'To do', 'Done')
    await expectLists(page, [BALCONY, TABLE], [STAMPS, PLANTS])
    await mouseMove(page, PLANTS, 'Done', 'To do')
    await expectLists(page, [BALCONY, TABLE, PLANTS], [STAMPS])
  })

  test("focus is on the moved task's handle after the drop", async ({ page }) => {
    await mouseMove(page, PLANTS, 'To do', 'Done')
    await expect(handle(page, PLANTS)).toBeFocused()
    await mouseMove(page, STAMPS, 'Done', 'To do')
    await expect(handle(page, STAMPS)).toBeFocused()
  })

  test('a drop on its own column changes nothing', async ({ page }) => {
    await grab(page, PLANTS)
    // Out first: dnd-kit does not announce the column the drag starts in.
    await dragToGap(page, PLANTS)
    const pointer = await dragOver(page, PLANTS, 'To do')
    const last = await boxOf(card(page, TABLE))
    expect(pointer.y).toBeGreaterThan(last.y + last.height)
    await releaseOver(page, 'To do', pointer, staysIn(PLANTS, 'To do'))
    await expectLists(page, TODO, DONE)
  })

  test('only the handle starts a drag', async ({ page }) => {
    await moveMouse(page, centre(await boxOf(page.getByText(PLANTS, { exact: true }))))
    await page.mouse.down()
    const target = await emptySpot(page, 'Done')
    await moveMouse(page, target)
    expect(contains(await boxOf(column(page, 'Done')), target)).toBe(true)
    await page.mouse.up()

    // A wrong move would put the first task in "Done" before this one.
    await mouseMove(page, TABLE, 'To do', 'Done')
    await expectLists(page, [PLANTS, BALCONY], [STAMPS, TABLE])
  })

  test('a drop with the pointer between the columns changes nothing', async ({ page }) => {
    await grab(page, PLANTS)
    const pointer = await dragToGap(page, PLANTS)

    // The card reaches over "Done", so only the pointer's position keeps it from moving.
    const [todo, done, dragged] = [
      await boxOf(column(page, 'To do')),
      await boxOf(column(page, 'Done')),
      await boxOf(card(page, PLANTS)),
    ]
    expect(dragged.x).toBeLessThan(done.x)
    expect(dragged.x + dragged.width).toBeGreaterThan(done.x)
    expect(dragged.y).toBeGreaterThan(done.y)
    expect(dragged.y + dragged.height).toBeLessThan(done.y + done.height)
    expect(contains(todo, pointer)).toBe(false)
    expect(contains(done, pointer)).toBe(false)

    await expectNoScroll(page)
    await page.mouse.up()
    await expect(status(page)).toHaveText(droppedOutside(PLANTS, 'To do'))
    await expectLists(page, TODO, DONE)
  })

  test('Escape cancels', async ({ page }) => {
    await grab(page, PLANTS)
    await dragOver(page, PLANTS, 'Done')
    await expectNoScroll(page)
    await page.keyboard.press('Escape')
    await expect(status(page)).toHaveText(cancelled(PLANTS, 'To do'))
    await expectLists(page, TODO, DONE)

    // The release announces nothing. A wrong move on it would put the first task in "Done"
    // before this one.
    await page.mouse.up()
    await mouseMove(page, TABLE, 'To do', 'Done')
    await expectLists(page, [PLANTS, BALCONY], [STAMPS, TABLE])
  })

  test('an empty column takes a drop', async ({ page }) => {
    await deleteButton(page, STAMPS).click()
    await expectLists(page, TODO, [])
    await mouseMove(page, BALCONY, 'To do', 'Done')
    await expectLists(page, [PLANTS, TABLE], [BALCONY])
  })

  test('a card dragged past the right edge does not widen the page', async ({ page }) => {
    const before = await documentSize(page)
    await grab(page, PLANTS)
    const done = await boxOf(column(page, 'Done'))
    const pointer = { x: done.x + done.width - 20, y: done.y + done.height - 12 }
    await moveMouse(page, pointer)
    await expect(status(page)).toHaveText(isOver(PLANTS, 'Done'))

    // The card does reach past the edge, so it would widen a page that does not clip it.
    const dragged = await boxOf(card(page, PLANTS))
    expect(dragged.x + dragged.width).toBeGreaterThan(page.viewportSize()!.width)
    expect((await documentSize(page)).scrollWidth).toBe(before.scrollWidth)
    expect((await scrollPosition(page)).scrollX).toBe(0)

    await releaseOver(page, 'Done', pointer, movedTo(PLANTS, 'Done'))
    await expectLists(page, [BALCONY, TABLE], [STAMPS, PLANTS])
  })

  test('a mouse drag leaves the other controls enabled', async ({ page }) => {
    await grab(page, PLANTS)
    await expectControlsDisabled(page, false)
    const pointer = await dragOver(page, PLANTS, 'Done')
    await expectControlsDisabled(page, false)
    await releaseOver(page, 'Done', pointer, movedTo(PLANTS, 'Done'))
  })
})

test.describe('Dragging with the keyboard', () => {
  test.beforeEach(async ({ page }) => {
    await openPaused(page)
  })

  for (const key of ['Space', 'Enter']) {
    test(`${key} picks up, one arrow moves, ${key} drops`, async ({ page }) => {
      await pickUp(page, PLANTS, 'To do', key)
      await pressArrow(page, PLANTS, 'Done')
      await endDrag(page, key, movedTo(PLANTS, 'Done'))
      await expectLists(page, [BALCONY, TABLE], [STAMPS, PLANTS])
      await expect(handle(page, PLANTS)).toBeFocused()

      await pickUp(page, PLANTS, 'Done', key)
      await pressArrow(page, PLANTS, 'To do')
      await endDrag(page, key, movedTo(PLANTS, 'To do'))
      await expectLists(page, [BALCONY, TABLE, PLANTS], [STAMPS])
      await expect(handle(page, PLANTS)).toBeFocused()
    })
  }

  test('back to its own column changes nothing', async ({ page }) => {
    await pickUp(page, PLANTS)
    await pressArrow(page, PLANTS, 'Done')
    await pressArrow(page, PLANTS, 'To do')
    await endDrag(page, 'Space', staysIn(PLANTS, 'To do'))
    await expectLists(page, TODO, DONE)
    await expect(handle(page, PLANTS)).toBeFocused()
  })

  test('Escape cancels a task held over the other column', async ({ page }) => {
    await pickUp(page, PLANTS)
    await pressArrow(page, PLANTS, 'Done')
    await endDrag(page, 'Escape', cancelled(PLANTS, 'To do'))
    await expectLists(page, TODO, DONE)
    await expect(handle(page, PLANTS)).toBeFocused()
  })

  test('Escape cancels directly after the pick-up', async ({ page }) => {
    await pickUp(page, PLANTS)
    await endDrag(page, 'Escape', cancelled(PLANTS, 'To do'))
    await expectLists(page, TODO, DONE)
    await expect(handle(page, PLANTS)).toBeFocused()
  })

  test('Tab drops the task and keeps focus on its handle', async ({ page }) => {
    await pickUp(page, PLANTS)
    await pressArrow(page, PLANTS, 'Done')
    await endDrag(page, 'Tab', movedTo(PLANTS, 'Done'))
    await expectLists(page, [BALCONY, TABLE], [STAMPS, PLANTS])
    await expect(handle(page, PLANTS)).toBeFocused()
  })

  for (const key of ['Space', 'Enter', 'Tab']) {
    test(`${key} right after ArrowRight drops into Done`, async ({ page }) => {
      await pickUp(page, PLANTS)
      await pressTogether(page, 'ArrowRight', key)
      await expect(status(page)).toHaveText(movedTo(PLANTS, 'Done'))
      await page.clock.runFor(SETTLE)
      await expectLists(page, [BALCONY, TABLE], [STAMPS, PLANTS])
      await expect(handle(page, PLANTS)).toBeFocused()
    })
  }

  test('ArrowLeft right after ArrowRight brings the task back', async ({ page }) => {
    // One press after the other, not pressTogether: a page that ignores the quick ArrowLeft does so
    // while it is still updating after ArrowRight. Queued keys arrive before that and hide it.
    // Whether the key lands in that moment varies, so there are three drags; each must be right.
    for (let drag = 1; drag <= 3; drag++) {
      await pickUp(page, PLANTS)
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('ArrowLeft')
      await page.clock.runFor(SETTLE)
      // If the quick ArrowLeft were ignored, this drop would move the task to "Done".
      await endDrag(page, 'Space', staysIn(PLANTS, 'To do'))
      await expectLists(page, TODO, DONE)
      await expect(handle(page, PLANTS)).toBeFocused()
    }
  })

  const stays = staysIn(PLANTS, 'To do')
  for (const { end, over, key, text } of [
    { end: 'a drop', over: ['Done'], key: 'Space', text: movedTo(PLANTS, 'Done') },
    { end: 'a cancel', over: ['Done'], key: 'Escape', text: cancelled(PLANTS, 'To do') },
    { end: 'a drop directly after the pick-up', over: [], key: 'Space', text: stays },
    { end: 'a drop back on its own column', over: ['Done', 'To do'], key: 'Space', text: stays },
  ] satisfies { end: string; over: Column[]; key: string; text: string }[]) {
    test(`the other controls are disabled until ${end}`, async ({ page }) => {
      await expectControlsDisabled(page, false)
      await pickUp(page, PLANTS)
      await expectControlsDisabled(page, true)
      for (const name of over) {
        await pressArrow(page, PLANTS, name)
        await expectControlsDisabled(page, true)
      }
      await endDrag(page, key, text)
      await expectControlsDisabled(page, false)
    })
  }
})

test.describe('Up and down arrows during a keyboard drag', () => {
  for (const { key, height, scrolledToEnd } of [
    { key: 'ArrowDown', height: 400, scrolledToEnd: false },
    { key: 'ArrowUp', height: 330, scrolledToEnd: true },
  ]) {
    test(`${key} does not scroll the page`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height })
      await openPaused(page)
      const range = (await documentSize(page)).scrollHeight - height
      expect(range).toBeGreaterThan(0)
      if (scrolledToEnd) {
        await page.evaluate(
          (y) => (globalThis as unknown as { scrollTo(x: number, y: number): void }).scrollTo(0, y),
          range,
        )
      }
      await pickUp(page, PLANTS)

      // There is room to scroll that way, and the card is in the half that dnd-kit scrolls from.
      const start = await scrollPosition(page)
      expect(start.scrollY).toBe(scrolledToEnd ? range : 0)
      const middle = centre(await boxOf(card(page, PLANTS))).y
      if (scrolledToEnd) expect(middle).toBeLessThan(height / 2)
      else expect(middle).toBeGreaterThan(height / 2)

      // On window, so it runs after dnd-kit's own listener. The value is final once the key is
      // handled, while scrollY alone could be read before the page scrolls.
      await page.evaluate(() => {
        type KeyEvent = { key: string; defaultPrevented: boolean }
        const win = globalThis as unknown as {
          prevented: [string, boolean][]
          addEventListener(type: 'keydown', listener: (event: KeyEvent) => void): void
        }
        win.prevented = []
        win.addEventListener('keydown', (event) => {
          win.prevented.push([event.key, event.defaultPrevented])
        })
      })
      await page.keyboard.press(key)
      expect(
        await page.evaluate(
          () => (globalThis as unknown as { prevented: [string, boolean][] }).prevented,
        ),
      ).toEqual([[key, true]])

      // The drag is still on, and the page is where it was.
      await pressArrow(page, PLANTS, 'Done')
      expect(await scrollPosition(page)).toEqual(start)
    })
  }
})

test.describe('Announcements', () => {
  test.use({ viewport: { width: 1280, height: 1000 } })

  test('there is one status, empty until a drag starts', async ({ page }) => {
    await open(page)
    // A CSS locator, because getByRole skips hidden elements and the page must have no second one.
    await expect(page.locator('[role="status"], output')).toHaveCount(1)
    await expect(status(page)).toHaveText('')
  })

  test('every handle describes how to use the keyboard', async ({ page }) => {
    await open(page)
    for (const task of [...TODO, ...DONE]) {
      await expect(handle(page, task)).toHaveAccessibleDescription(INSTRUCTIONS)
    }
  })

  test('a keyboard drag announces each step', async ({ page }) => {
    await openPaused(page)
    await pickUp(page, STAMPS, 'Done')
    await expect(status(page)).toHaveText('Picked up "Buy stamps" from Done.')
    await page.keyboard.press('ArrowLeft')
    await expect(status(page)).toHaveText('"Buy stamps" is over To do.')
    await page.keyboard.press('ArrowRight')
    await expect(status(page)).toHaveText('"Buy stamps" is over Done.')
    await endDrag(page, 'Space', '"Buy stamps" stays in Done.')

    await pickUp(page, STAMPS, 'Done')
    await page.keyboard.press('ArrowLeft')
    await expect(status(page)).toHaveText('"Buy stamps" is over To do.')
    await endDrag(page, 'Escape', 'Move cancelled. "Buy stamps" stays in Done.')

    await pickUp(page, STAMPS, 'Done')
    await page.keyboard.press('ArrowLeft')
    await expect(status(page)).toHaveText('"Buy stamps" is over To do.')
    await endDrag(page, 'Space', '"Buy stamps" was moved to To do.')
  })

  test('a mouse drag announces leaving the columns and a drop outside', async ({ page }) => {
    await open(page)
    await grab(page, STAMPS, 'Done')
    await expect(status(page)).toHaveText('Picked up "Buy stamps" from Done.')
    await moveMouse(page, await middleOfGap(page))
    await expect(status(page)).toHaveText('"Buy stamps" is not over a column.')
    await expectNoScroll(page)
    await page.mouse.up()
    await expect(status(page)).toHaveText('Dropped outside. "Buy stamps" stays in Done.')
    await expectLists(page, TODO, DONE)
  })

  test('pressing and releasing a handle in place announces that the task stays', async ({
    page,
  }) => {
    await open(page)
    await grab(page, TABLE)
    await page.mouse.up()
    await expect(status(page)).toHaveText('"Book a table" stays in To do.')
    await expectLists(page, TODO, DONE)
  })
})

test.describe('Adding a task', () => {
  test.beforeEach(async ({ page }) => {
    await open(page)
  })

  for (const way of ['button', 'Enter'] as const) {
    test(`adds a task with ${way === 'button' ? 'the button' : 'Enter'}`, async ({ page }) => {
      await field(page).fill('  Call the plumber  ')
      await submitWith(page, way)
      await expectLists(page, [...TODO, 'Call the plumber'], DONE)
      // toHaveText ignores outer spaces, so the trimming is checked on the raw text.
      await expect(page.getByText('Call the plumber', { exact: true })).toHaveJSProperty(
        'textContent',
        'Call the plumber',
      )
      await expect(field(page)).toHaveValue('')
      await expect(field(page)).toBeFocused()
      await expectNoError(page)
    })
  }

  for (const { title, typed, name } of [
    { title: '1 character', typed: 'x', name: 'x' },
    { title: '60 characters', typed: 'a'.repeat(60), name: 'a'.repeat(60) },
    {
      title: '60 characters with spaces around them',
      typed: `  ${'a'.repeat(60)}  `,
      name: 'a'.repeat(60),
    },
  ]) {
    test(`accepts ${title}`, async ({ page }) => {
      await field(page).fill(typed)
      await field(page).press('Enter')
      await expectLists(page, [...TODO, name], DONE)
      await expect(field(page)).toHaveValue('')
      await expect(field(page)).toBeFocused()
    })
  }

  for (const { title, typed, error } of [
    { title: 'an empty name', typed: '', error: EMPTY },
    { title: 'only spaces', typed: '   ', error: EMPTY },
    { title: '61 characters', typed: 'a'.repeat(61), error: TOO_LONG },
    { title: 'a name from To do in different case', typed: 'BOOK a Table', error: DUPLICATE },
    { title: 'a name from Done in different case', typed: 'buy STAMPS', error: DUPLICATE },
    { title: 'a duplicate with spaces around it', typed: '  Buy stamps  ', error: DUPLICATE },
  ]) {
    test(`rejects ${title} until the next edit`, async ({ page }) => {
      await field(page).fill(typed)
      await expectNoError(page)
      await field(page).press('Enter')
      await expectError(page, error)
      await expectLists(page, TODO, DONE)

      await field(page).press('End')
      await expectError(page, error)
      await field(page).press('x')
      await expect(field(page)).toHaveValue(`${typed}x`)
      await expectNoError(page)
    })
  }
})

test.describe('Focus after a rejected name', () => {
  // On the paused clock: a focus move queued in a timer or an animation frame would come after
  // the error text, so the clock is advanced before focus is checked (rule 8).
  for (const { title, typed, error } of [
    { title: 'an empty name', typed: '', error: EMPTY },
    { title: 'a duplicate', typed: 'Buy stamps', error: DUPLICATE },
  ]) {
    test(`stays in the field after Enter with ${title}`, async ({ page }) => {
      await openPaused(page)
      await field(page).fill(typed)
      await field(page).press('Enter')
      await expectError(page, error)
      await page.clock.runFor(SETTLE)
      await expect(field(page)).toBeFocused()
    })

    test(`stays on "Add task" after a click with ${title}`, async ({ page }) => {
      await openPaused(page)
      await field(page).fill(typed)
      await addButton(page).click()
      await expectError(page, error)
      await page.clock.runFor(SETTLE)
      await expect(addButton(page)).toBeFocused()
    })
  }
})

test.describe('Deleting a task', () => {
  test('a middle task: focus goes to the next "Delete"', async ({ page }) => {
    await open(page)
    await deleteButton(page, BALCONY).click()
    await expectLists(page, [PLANTS, TABLE], DONE)
    await expect(deleteButton(page, TABLE)).toBeFocused()
  })

  test('the last task: focus goes to the previous "Delete"', async ({ page }) => {
    await open(page)
    await deleteButton(page, TABLE).click()
    await expectLists(page, [PLANTS, BALCONY], DONE)
    await expect(deleteButton(page, BALCONY)).toBeFocused()
  })

  test('the only task: focus goes to "New task"', async ({ page }) => {
    await open(page)
    await deleteButton(page, STAMPS).click()
    await expectLists(page, TODO, [])
    await expect(field(page)).toBeFocused()
  })

  test('a deleted name can be used again', async ({ page }) => {
    await open(page)
    await deleteButton(page, STAMPS).click()
    await expectLists(page, TODO, [])
    await field(page).fill(STAMPS)
    await field(page).press('Enter')
    await expectLists(page, [...TODO, STAMPS], [])
    await expectNoError(page)
  })

  test('a task added after a delete moves on its own', async ({ page }) => {
    // Guards against a new task that shares its internal id with an existing one.
    const added = 'Call the plumber'
    await openPaused(page)
    await deleteButton(page, TABLE).click()
    await expectLists(page, [PLANTS, BALCONY], DONE)
    await field(page).fill(added)
    await field(page).press('Enter')
    await expectLists(page, [PLANTS, BALCONY, added], DONE)
    await pickUp(page, added)
    await pressArrow(page, added, 'Done')
    await endDrag(page, 'Space', movedTo(added, 'Done'))
    await expectLists(page, [PLANTS, BALCONY], [STAMPS, added])
  })

  test('a moved task still counts as a duplicate', async ({ page }) => {
    await openPaused(page)
    await pickUp(page, PLANTS)
    await pressArrow(page, PLANTS, 'Done')
    await endDrag(page, 'Space', movedTo(PLANTS, 'Done'))
    await field(page).fill(PLANTS)
    await field(page).press('Enter')
    await expectError(page, DUPLICATE)
    await expectLists(page, [BALCONY, TABLE], [STAMPS, PLANTS])
  })
})

test.describe('Column layout', () => {
  test('the columns are side by side from 768 px, with a gap', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1000 })
    await open(page)
    const todo = await boxOf(column(page, 'To do'))
    const done = await boxOf(column(page, 'Done'))
    expect(done.y).toBe(todo.y)
    expect(done.x - (todo.x + todo.width)).toBeGreaterThanOrEqual(40)
  })

  for (const viewport of [
    { width: 767, height: 1000 },
    { width: 320, height: 700 },
  ]) {
    test(`"Done" is below "To do" at ${viewport.width} px, with a gap`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await open(page)
      const todo = await boxOf(column(page, 'To do'))
      const done = await boxOf(column(page, 'Done'))
      expect(done.x).toBe(todo.x)
      expect(done.y - (todo.y + todo.height)).toBeGreaterThanOrEqual(40)
    })
  }

  test.describe('on a narrow screen', () => {
    test.use({ viewport: { width: 320, height: 700 } })

    // The page clips what is too wide without a scrollbar, so the button's box is what tells.
    // A name that does not wrap can also leave the button in place and run across it, so the
    // text must fit its own box too.
    for (const { title, name } of [
      { title: 'without spaces', name: 'W'.repeat(60) },
      { title: 'with spaces', name: 'Water the plants in the kitchen and in the living room too' },
    ]) {
      test(`a long name ${title} wraps and leaves its "Delete" on screen`, async ({ page }) => {
        await open(page)
        await field(page).fill(name)
        await field(page).press('Enter')
        await expectLists(page, [...TODO, name], DONE)
        const box = await boxOf(deleteButton(page, name))
        expect(box.width).toBeGreaterThan(0)
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(320)
        const overflow = await card(page, name)
          .getByText(name, { exact: true })
          .evaluate((el: { scrollWidth: number; clientWidth: number }) => {
            return el.scrollWidth - el.clientWidth
          })
        expect(overflow).toBe(0)
      })
    }

    // Only here: side by side, the neighbour stretches an empty column.
    test('an empty "Done" keeps its height and takes a drop', async ({ page }) => {
      await openPaused(page)
      await deleteButton(page, STAMPS).click()
      await expectLists(page, TODO, [])
      expect((await boxOf(column(page, 'Done'))).height).toBeGreaterThanOrEqual(200)
      await pickUp(page, PLANTS)
      await pressArrow(page, PLANTS, 'Done')
      await endDrag(page, 'Space', movedTo(PLANTS, 'Done'))
      await expectLists(page, [BALCONY, TABLE], [PLANTS])
    })

    test('ArrowRight still means "Done" and ArrowLeft "To do"', async ({ page }) => {
      await openPaused(page)
      await pickUp(page, PLANTS)
      await pressArrow(page, PLANTS, 'Done')
      await endDrag(page, 'Space', movedTo(PLANTS, 'Done'))
      await expectLists(page, [BALCONY, TABLE], [STAMPS, PLANTS])

      await pickUp(page, PLANTS, 'Done')
      await pressArrow(page, PLANTS, 'To do')
      await endDrag(page, 'Space', movedTo(PLANTS, 'To do'))
      await expectLists(page, [BALCONY, TABLE, PLANTS], [STAMPS])
    })
  })
})
