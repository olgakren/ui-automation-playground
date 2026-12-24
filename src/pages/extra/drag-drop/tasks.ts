export type ColumnId = 'todo' | 'done'

export type Task = {
  /** Generated, never the name: a deleted name can be used again. */
  id: string
  name: string
  column: ColumnId
}

/** What a dragged card tells the announcements about its task. */
export type TaskDragData = Pick<Task, 'name' | 'column'>

export const COLUMN_TITLES: Record<ColumnId, string> = { todo: 'To do', done: 'Done' }

const MAX_NAME_LENGTH = 60

/**
 * One list for both columns: a column shows its own tasks in this order.
 *
 * PLAYGROUND-CHALLENGE: "Water the plants" is inside "Water the plants on the balcony": trains
 * exact: true.
 * Page design: real task lists have names that start the same way.
 */
export const INITIAL_TASKS: Task[] = [
  { id: 'task-1', name: 'Water the plants', column: 'todo' },
  { id: 'task-2', name: 'Water the plants on the balcony', column: 'todo' },
  { id: 'task-3', name: 'Book a table', column: 'todo' },
  { id: 'task-4', name: 'Buy stamps', column: 'done' },
]

/** Puts the task at the end of the column. */
export function moveTask(tasks: Task[], id: string, column: ColumnId): Task[] {
  const task = tasks.find((item) => item.id === id)
  if (!task || task.column === column) return tasks
  return [...tasks.filter((item) => item.id !== id), { ...task, column }]
}

/** Returns the error text, or null for a good name. Expects a trimmed name. */
export function validateName(name: string, tasks: Task[]): string | null {
  if (!name) return 'Enter a task name'
  if (name.length > MAX_NAME_LENGTH) return `Use ${MAX_NAME_LENGTH} characters or fewer`
  if (tasks.some((task) => task.name.toLowerCase() === name.toLowerCase())) {
    return 'This task already exists'
  }
  return null
}
