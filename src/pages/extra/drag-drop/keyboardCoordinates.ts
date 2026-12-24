import { getFirstCollision, KeyboardCode, type KeyboardCoordinateGetter } from '@dnd-kit/core'

import type { ColumnId } from './tasks'

/** The same keys in both layouts: also when the columns are stacked on a narrow screen. */
const TARGET_COLUMN: Partial<Record<string, ColumnId>> = {
  [KeyboardCode.Right]: 'done',
  [KeyboardCode.Left]: 'todo',
}

const ARROW_CODES: string[] = [
  KeyboardCode.Right,
  KeyboardCode.Left,
  KeyboardCode.Up,
  KeyboardCode.Down,
]

/**
 * One press of Right or Left puts the card into the "Done" or "To do" column. Up and Down do
 * nothing. dnd-kit's default moves the card 25 px per press.
 */
export const columnCoordinateGetter: KeyboardCoordinateGetter = (
  event,
  { currentCoordinates, context },
) => {
  if (!ARROW_CODES.includes(event.code)) return undefined
  // The sensor calls preventDefault only when it moves the card. On a page that can scroll it
  // may return before that, and the page would scroll under the dragged card.
  event.preventDefault()

  const target = TARGET_COLUMN[event.code]
  const column = target && context.droppableRects.get(target)
  const card = context.collisionRect
  // Read from the collisions: dnd-kit updates context.over a few milliseconds later, so a quick
  // Right, Left would leave the card over "Done".
  const isAlreadyThere = getFirstCollision(context.collisions, 'id') === target
  if (!column || !card || isAlreadyThere) return currentCoordinates

  // Centred in the column, as close to the card's current height on the page as fits.
  const lowestTop = Math.max(column.top, column.bottom - card.height)
  return {
    x: column.left + (column.width - card.width) / 2,
    y: Math.min(Math.max(currentCoordinates.y, column.top), lowestTop),
  }
}
