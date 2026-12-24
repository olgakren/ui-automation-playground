import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  ActionIcon,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { IconGripVertical, IconTrash } from '@tabler/icons-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { createAnnouncements, SCREEN_READER_INSTRUCTIONS } from './announcements'
import { columnCoordinateGetter } from './keyboardCoordinates'
import {
  COLUMN_TITLES,
  INITIAL_TASKS,
  moveTask,
  validateName,
  type ColumnId,
  type Task,
  type TaskDragData,
} from './tasks'

/** At least 40 px, so a pointer can clearly be between the columns. */
const COLUMN_GAP = 48

const handleElementId = (taskId: string) => `${taskId}-move`
const deleteElementId = (taskId: string) => `${taskId}-delete`

// PLAYGROUND-CHALLENGE: where the pointer is decides the drop, not where the card is: trains
// page.mouse with real coordinates.
// Page design: people aim with the pointer. A keyboard drag has no pointer, so there the card
// decides.
const detectColumn: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)

function TaskCard({
  task,
  deleteDisabled,
  onDelete,
}: {
  task: Task
  deleteDisabled: boolean
  onDelete: () => void
}) {
  const data: TaskDragData = { name: task.name, column: task.column }
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useDraggable({ id: task.id, data })

  return (
    <Paper
      component="li"
      ref={setNodeRef}
      withBorder
      p="xs"
      shadow={isDragging ? 'md' : undefined}
      // The card itself moves. A DragOverlay would put a second "Move <task>" button on the page.
      style={{
        position: 'relative',
        zIndex: isDragging ? 1 : undefined,
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
      }}
    >
      <Group gap="xs" wrap="nowrap">
        {/* PLAYGROUND-CHALLENGE: only the handle starts a drag: trains finding the drag source.
            Page design: the text stays selectable, and "Delete" is not inside another button. */}
        <ActionIcon
          id={handleElementId(task.id)}
          ref={setActivatorNodeRef}
          variant="subtle"
          color="gray"
          aria-label={`Move ${task.name}`}
          // Without touch-action: none a touch on the handle scrolls the page instead.
          style={{ cursor: isDragging ? 'grabbing' : 'grab', touchAction: 'none' }}
          {...attributes}
          {...listeners}
        >
          <IconGripVertical size={18} />
        </ActionIcon>
        {/* Long names wrap, also without spaces. */}
        <Text size="sm" flex={1} miw={0} style={{ overflowWrap: 'anywhere' }}>
          {task.name}
        </Text>
        <ActionIcon
          id={deleteElementId(task.id)}
          variant="subtle"
          color="red"
          aria-label={`Delete ${task.name}`}
          disabled={deleteDisabled}
          onClick={onDelete}
        >
          <IconTrash size={18} />
        </ActionIcon>
      </Group>
    </Paper>
  )
}

function TaskColumn({
  column,
  tasks,
  deleteDisabled,
  onDelete,
}: {
  column: ColumnId
  tasks: Task[]
  deleteDisabled: boolean
  onDelete: (task: Task) => void
}) {
  const headingId = useId()
  const { setNodeRef, isOver } = useDroppable({ id: column })

  return (
    <Paper
      component="section"
      ref={setNodeRef}
      aria-labelledby={headingId}
      withBorder
      p="md"
      // The height keeps room for a drop in an empty column. overflow stays visible: a column
      // must not clip the card that is dragged out of it.
      mih={260}
      style={{ borderColor: isOver ? 'var(--mantine-primary-color-filled)' : undefined }}
    >
      <Title order={2} size="h4" id={headingId} mb="sm">
        {COLUMN_TITLES[column]}
      </Title>
      <Stack component="ul" gap="xs" m={0} p={0} style={{ listStyle: 'none' }}>
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            deleteDisabled={deleteDisabled}
            onDelete={() => onDelete(task)}
          />
        ))}
      </Stack>
    </Paper>
  )
}

export default function DragDropPage() {
  const [tasks, setTasks] = useState(INITIAL_TASKS)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isKeyboardDrag, setIsKeyboardDrag] = useState(false)
  const [announcements] = useState(createAnnouncements)
  const inputRef = useRef<HTMLInputElement>(null)
  const nextTaskNumber = useRef(INITIAL_TASKS.length + 1)
  /** Id of the element to focus once the changed lists are on the page. */
  const pendingFocusId = useRef<string | null>(null)

  const sensors = useSensors(
    // No activation delay: with one, a drag would start in a hidden timer.
    useSensor(PointerSensor),
    // PLAYGROUND-CHALLENGE: after a keyboard pick-up the page listens for the next key only a
    // moment later: trains synchronizing before pressing it.
    // Not fixed: dnd-kit adds the listener in a setTimeout inside KeyboardSensor.attach, with no
    // option to change it, and replacing the sensor would mean owning a copy of library code.
    // The same goes for the drop: dnd-kit notes the new column in an effect a few milliseconds
    // after the arrow key, so a drop key pressed at once can still drop the task on the old column.
    //
    // Page design: Tab also drops the task (dnd-kit's default). Without it, Tab would move focus
    // away in the middle of a drag.
    useSensor(KeyboardSensor, { coordinateGetter: columnCoordinateGetter }),
  )

  useEffect(() => {
    if (!pendingFocusId.current) return
    document.getElementById(pendingFocusId.current)?.focus()
    pendingFocusId.current = null
  }, [tasks])

  const tasksIn = (column: ColumnId) => tasks.filter((task) => task.column === column)

  const handleDragStart = ({ activatorEvent }: DragStartEvent) => {
    setIsKeyboardDrag(activatorEvent instanceof KeyboardEvent)
  }

  const handleDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
    setIsKeyboardDrag(false)
    if (!over) return
    const taskId = String(active.id)
    const moved = moveTask(tasks, taskId, over.id as ColumnId)
    if (moved === tasks) return
    // The card is removed from one list and created in the other, so focus would be lost.
    // dnd-kit restores it only after a keyboard drag.
    if (!(activatorEvent instanceof KeyboardEvent)) pendingFocusId.current = handleElementId(taskId)
    setTasks(moved)
  }

  const handleDelete = (task: Task) => {
    const column = tasksIn(task.column)
    const index = column.findIndex((item) => item.id === task.id)
    const neighbour = column[index + 1] ?? column[index - 1]
    if (neighbour) pendingFocusId.current = deleteElementId(neighbour.id)
    else inputRef.current?.focus()
    setTasks(tasks.filter((item) => item.id !== task.id))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    const nameError = validateName(trimmed, tasks)
    setError(nameError)
    // Focus stays where it was: in the field after Enter, on the button after a click.
    if (nameError) return
    setTasks([...tasks, { id: `task-${nextTaskNumber.current++}`, name: trimmed, column: 'todo' }])
    setName('')
    inputRef.current?.focus()
  }

  return (
    // The dragged card must not make the page grow: its transform would widen the document,
    // dnd-kit would then scroll the window without end, and a drop near the right edge of "Done"
    // would land outside it. The margin leaves room for focus rings.
    <Stack gap="lg" style={{ overflow: 'clip', overflowClipMargin: 4 }}>
      <Title order={1}>Drag &amp; Drop</Title>
      <Text>
        Drag a task by its handle, or focus the handle and press Space, then use the left and right
        arrow keys.
      </Text>

      {/* While a keyboard drag is in progress, the form and the "Delete" buttons are disabled:
          otherwise the dragged task could be deleted, or dropped by typing a space in the field. */}
      <form onSubmit={handleSubmit}>
        <Group align="flex-start" gap="sm" maw={480} wrap="nowrap">
          <TextInput
            ref={inputRef}
            label="New task"
            autoComplete="off"
            flex={1}
            miw={0}
            value={name}
            error={error}
            disabled={isKeyboardDrag}
            onChange={(event) => {
              setName(event.currentTarget.value)
              setError(null)
            }}
          />
          {/* The margin puts the button level with the field, below the label. */}
          <Button type="submit" mt={25} disabled={isKeyboardDrag}>
            Add task
          </Button>
        </Group>
      </form>

      {/* PLAYGROUND-CHALLENGE: results are announced in a visually hidden live region: trains
          asserting on getByRole('status').
          Page design: it is how screen-reader users follow a drag. */}
      <DndContext
        sensors={sensors}
        collisionDetection={detectColumn}
        accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_INSTRUCTIONS }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setIsKeyboardDrag(false)}
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={COLUMN_GAP} maw={960}>
          {(['todo', 'done'] as const).map((column) => (
            <TaskColumn
              key={column}
              column={column}
              tasks={tasksIn(column)}
              deleteDisabled={isKeyboardDrag}
              onDelete={handleDelete}
            />
          ))}
        </SimpleGrid>
      </DndContext>
    </Stack>
  )
}
