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

export function createAnnouncements(): Announcements {
  // Right after onDragStart dnd-kit calls onDragOver for the task's own column, and that text
  // would replace "Picked up" at once. So the own column stays silent until the task has left it.
  let hasLeftOwnColumn = false

  return {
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
    onDragEnd({ active, over }) {
      const task = dragData(active)
      const ownColumn = COLUMN_TITLES[task.column]
      if (!over) return `Dropped outside. "${task.name}" stays in ${ownColumn}.`
      return over.id === task.column
        ? `"${task.name}" stays in ${ownColumn}.`
        : `"${task.name}" was moved to ${COLUMN_TITLES[over.id as ColumnId]}.`
    },
    onDragCancel({ active }) {
      const task = dragData(active)
      return `Move cancelled. "${task.name}" stays in ${COLUMN_TITLES[task.column]}.`
    },
  }
}
