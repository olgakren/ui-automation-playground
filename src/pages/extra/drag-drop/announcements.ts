import type { Active, Announcements, ScreenReaderInstructions } from '@dnd-kit/core'

import { COLUMN_TITLES, type ColumnId, type TaskDragData } from './tasks'

export const SCREEN_READER_INSTRUCTIONS: ScreenReaderInstructions = {
  draggable:
    'Press Space or Enter to pick up the task. Use the left and right arrow keys to choose a ' +
    'column. Press Space, Enter or Tab to drop it, or Escape to cancel.',
}

function dragData(active: Active): TaskDragData {
  return active.data.current as TaskDragData
}

export type DragAnnouncer = {
  announcements: Announcements
  /**
   * The page tells which column it dropped the task on, so the text always matches the move. Call
   * it in DndContext's onDragEnd: dnd-kit runs that right before the onDragEnd announcement, which
   * gets only `over`, and that can be out of date (see columnUnderCard).
   */
  setDropColumn: (column: ColumnId | null) => void
}

export function createDragAnnouncer(): DragAnnouncer {
  // Right after onDragStart dnd-kit calls onDragOver for the task's own column, and that text
  // would replace "Picked up" at once. So the own column stays silent until the task has left it.
  let hasLeftOwnColumn = false
  let dropColumn: ColumnId | null = null

  const announcements: Announcements = {
    onDragStart({ active }) {
      hasLeftOwnColumn = false
      const task = dragData(active)
      return `Picked up "${task.name}" from ${COLUMN_TITLES[task.column]}.`
    },
    onDragOver({ active, over }) {
      const task = dragData(active)
      if (over?.id === task.column && !hasLeftOwnColumn) return undefined
      hasLeftOwnColumn = true
      return over
        ? `"${task.name}" is over ${COLUMN_TITLES[over.id as ColumnId]}.`
        : `"${task.name}" is not over a column.`
    },
    onDragEnd({ active }) {
      const task = dragData(active)
      const ownColumn = COLUMN_TITLES[task.column]
      if (!dropColumn) return `Dropped outside. "${task.name}" stays in ${ownColumn}.`
      return dropColumn === task.column
        ? `"${task.name}" stays in ${ownColumn}.`
        : `"${task.name}" was moved to ${COLUMN_TITLES[dropColumn]}.`
    },
    onDragCancel({ active }) {
      const task = dragData(active)
      return `Move cancelled. "${task.name}" stays in ${COLUMN_TITLES[task.column]}.`
    },
  }

  return {
    announcements,
    setDropColumn: (column) => {
      dropColumn = column
    },
  }
}
