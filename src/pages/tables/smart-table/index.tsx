import {
  Box,
  Button,
  Group,
  Pagination,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { IconArrowDown, IconArrowsSort, IconArrowUp } from '@tabler/icons-react'
import { useTable, type SortingState } from '@tanstack/react-table'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'

import { useDoubleClickGuard } from './buttons'
import { EditRow } from './EditRow'
import {
  COLUMN_LABELS,
  describePerson,
  EMPTY_VALUES,
  FIELDS,
  INITIAL_PEOPLE,
  toValues,
  trimValues,
  validate,
  type Field,
  type FieldErrors,
  type FieldValues,
  type Person,
} from './people'
import { PersonRow } from './PersonRow'
import classes from './smart-table.module.css'
import { columns, features } from './table'

const PAGE_SIZE = 10

type ColumnId = keyof Person

/** The table fits at a 1280 px viewport, also during an edit. The other columns share the rest. */
const COLUMN_WIDTHS: Partial<Record<ColumnId, number>> = { id: 64, email: 210, age: 90 }
const ACTIONS_WIDTH = 164

const FILTER_LABELS: Record<ColumnId, string> = {
  id: 'Filter by ID',
  firstName: 'Filter by first name',
  lastName: 'Filter by last name',
  username: 'Filter by username',
  email: 'Filter by e-mail',
  age: 'Filter by age',
}
const NO_FILTERS: Record<ColumnId, string> = {
  id: '',
  firstName: '',
  lastName: '',
  username: '',
  email: '',
  age: '',
}

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const
const SORT_ICONS = { asc: IconArrowUp, desc: IconArrowDown }

/** The row in edit mode: a person's, or the row of a new person. */
type Draft = { id: number | 'new'; values: FieldValues; errors: FieldErrors }

/** What was done last, for the first part of the status line. */
type LastAction =
  | { type: 'sorted' }
  | { type: 'added' | 'deleted'; description: string }
  | { type: 'saved'; description: string; id: number }

/** What to focus once the change is on the page. */
type FocusTarget =
  | { type: 'field'; field: Field }
  | { type: 'add' }
  | { type: 'pageButton'; button: 'previous' | 'next' | 'current' }
  /** The button of person `id` if shown, else of the row at `index` of all rows, else the last. */
  | { type: 'row'; button: 'edit' | 'delete'; id?: number; index: number }

/** Holding Enter acts once: the button or input that gets focus must not be pressed too. */
function ignoreHeldEnter(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.repeat) event.preventDefault()
}

export default function SmartTablePage() {
  const baseId = useId()
  const formId = `${baseId}-form`
  const addButtonId = `${baseId}-add`
  const fieldId = (field: Field) => `${baseId}-${field}`
  const rowButtonId = (button: 'edit' | 'delete', id: number) => `${baseId}-${button}-${id}`
  const pageButtonId = (button: 'previous' | 'next' | number) => `${baseId}-page-${button}`

  const [people, setPeople] = useState(INITIAL_PEOPLE)
  // Not "highest ID + 1": an ID is never used again, even after a delete.
  const [nextId, setNextId] = useState(INITIAL_PEOPLE.length + 1)
  const [filters, setFilters] = useState(NO_FILTERS)
  const [sorting, setSorting] = useState<SortingState>([])
  const [requestedPage, setRequestedPage] = useState(1)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [lastAction, setLastAction] = useState<LastAction | null>(null)
  const pendingFocus = useRef<FocusTarget | null>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  useDoubleClickGuard(pageRef)

  const columnFilters = useMemo(
    () =>
      Object.entries(filters)
        .map(([id, value]) => ({ id, value: value.trim() }))
        .filter(({ value }) => value !== ''),
    [filters],
  )

  const table = useTable({
    features,
    columns,
    data: people,
    getRowId: (person) => String(person.id),
    enableMultiSort: false,
    // By default numbers would start with descending.
    sortDescFirst: false,
    state: { columnFilters, sorting },
    onSortingChange: setSorting,
  })

  const rows = table.getRowModel().rows.map((row) => row.original)
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  // Limited while rendering, so that no render shows an empty page.
  const page = Math.min(requestedPage, pageCount)
  const firstIndex = (page - 1) * PAGE_SIZE
  const pageRows = rows.slice(firstIndex, firstIndex + PAGE_SIZE)

  // PLAYGROUND-CHALLENGE: during an edit everything else is disabled: trains toBeDisabled and
  // finishing one step before the next; click() on a disabled button waits until its timeout.
  // Page design: only one row is edited at a time.
  const isEditing = draft !== null

  function focusTargetId(target: FocusTarget) {
    switch (target.type) {
      case 'field':
        return fieldId(target.field)
      case 'add':
        return addButtonId
      case 'pageButton': {
        const { button } = target
        const isDisabled = button === 'previous' ? page === 1 : page === pageCount
        return pageButtonId(button === 'current' || isDisabled ? page : button)
      }
      case 'row': {
        const person =
          pageRows.find(({ id }) => id === target.id) ?? rows[target.index] ?? rows.at(-1)
        return person ? rowButtonId(target.button, person.id) : addButtonId
      }
    }
  }

  // After every render, not in the click handler: there the target is still disabled or not on
  // the page, and which row it is depends on the new order.
  useEffect(() => {
    if (!pendingFocus.current) return
    document.getElementById(focusTargetId(pendingFocus.current))?.focus()
    pendingFocus.current = null
  })

  function changeFilter(columnId: ColumnId, value: string) {
    setFilters({ ...filters, [columnId]: value })
    setRequestedPage(1)
    setLastAction(null)
  }

  function changePage(newPage: number, button: 'previous' | 'next' | 'current') {
    if (newPage === page) return
    setRequestedPage(newPage)
    setLastAction(null)
    pendingFocus.current = { type: 'pageButton', button }
  }

  function openRow(id: Draft['id'], values: FieldValues) {
    setDraft({ id, values, errors: {} })
    setLastAction(null)
    pendingFocus.current = { type: 'field', field: 'firstName' }
  }

  function changeField(field: Field, value: string) {
    if (!draft) return
    setDraft({
      ...draft,
      values: { ...draft.values, [field]: value },
      errors: { ...draft.errors, [field]: undefined },
    })
  }

  function cancel() {
    if (!draft) return
    pendingFocus.current =
      draft.id === 'new' ? { type: 'add' } : { type: 'row', button: 'edit', id: draft.id, index: 0 }
    setDraft(null)
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (!draft) return

    const values = trimValues(draft.values)
    const errors = validate(
      values,
      people.filter(({ id }) => id !== draft.id),
    )
    const firstInvalid = FIELDS.find((field) => errors[field])
    if (firstInvalid) {
      setDraft({ ...draft, errors })
      pendingFocus.current = { type: 'field', field: firstInvalid }
      return
    }

    const isNew = draft.id === 'new'
    const id = draft.id === 'new' ? nextId : draft.id
    const person: Person = { ...values, id, age: Number(values.age) }
    const description = describePerson(person)
    if (isNew) {
      setPeople([person, ...people])
      setNextId(nextId + 1)
      setFilters(NO_FILTERS)
      setSorting([])
      setRequestedPage(1)
      setLastAction({ type: 'added', description })
    } else {
      setPeople(people.map((other) => (other.id === id ? person : other)))
      setLastAction({ type: 'saved', description, id })
    }
    pendingFocus.current = {
      type: 'row',
      button: 'edit',
      id,
      index: isNew ? 0 : rows.findIndex((row) => row.id === id),
    }
    setDraft(null)
  }

  function deletePerson(person: Person) {
    const description = describePerson(person)
    // PLAYGROUND-CHALLENGE: "Delete" asks in a native window.confirm: trains page.on('dialog').
    // Playwright dismisses dialogs by default, so without a handler the delete silently doesn't
    // happen.
    // Page design: many real sites still use it, and the Dialog page covers the custom kind.
    if (!window.confirm(`Delete ${description}?`)) return
    pendingFocus.current = {
      type: 'row',
      button: 'delete',
      index: rows.findIndex((row) => row.id === person.id),
    }
    setPeople(people.filter(({ id }) => id !== person.id))
    setLastAction({ type: 'deleted', description })
  }

  function describeLastAction() {
    switch (lastAction?.type) {
      case undefined:
        return ''
      case 'sorted': {
        const [sort] = sorting
        if (!sort) return 'Not sorted. '
        const direction = ARIA_SORT[sort.desc ? 'desc' : 'asc']
        return `Sorted by ${COLUMN_LABELS[sort.id as ColumnId]}, ${direction}. `
      }
      case 'added':
        return `Added ${lastAction.description}. `
      case 'deleted':
        return `Deleted ${lastAction.description}. `
      case 'saved': {
        const saved = `Saved ${lastAction.description}. `
        const index = rows.findIndex(({ id }) => id === lastAction.id)
        if (index === -1) return `${saved}It does not match the filters. `
        const savedPage = Math.floor(index / PAGE_SIZE) + 1
        return savedPage === page ? saved : `${saved}It is now on page ${savedPage}. `
      }
    }
  }

  function describeRows() {
    if (rows.length === 0) return 'No matching rows.'
    const first = firstIndex + 1
    const last = firstIndex + pageRows.length
    return first === last
      ? `Row ${first} of ${rows.length}.`
      : `Rows ${first}–${last} of ${rows.length}.`
  }

  const renderEditRow = (key: string, { id, values, errors }: Draft) => (
    <EditRow
      key={key}
      idText={id === 'new' ? 'New' : String(id)}
      formId={formId}
      fieldId={fieldId}
      values={values}
      errors={errors}
      onChange={changeField}
      onCancel={cancel}
    />
  )

  return (
    <Stack gap="sm" ref={pageRef}>
      <Title order={1}>Smart Table</Title>

      {/* Above the table, so that the page buttons don't move when a page has fewer rows. */}
      <Group justify="space-between" className={classes.toolbar}>
        <Button
          id={addButtonId}
          disabled={isEditing}
          onClick={() => openRow('new', EMPTY_VALUES)}
          // It gets focus after "Cancel" in a new row, and a held Enter would open the row again.
          onKeyDown={ignoreHeldEnter}
        >
          Add person
        </Button>
        <Box component="nav" aria-label="Table pages">
          <Pagination
            total={pageCount}
            value={page}
            disabled={isEditing}
            size="sm"
            gap={4}
            onChange={(newPage) => changePage(newPage, 'current')}
            getItemProps={(item) => ({
              id: pageButtonId(item),
              'aria-label': `Page ${item}`,
            })}
            // Mantine gives the arrow buttons no name.
            getControlProps={(control) =>
              control === 'previous'
                ? {
                    id: pageButtonId('previous'),
                    'aria-label': 'Previous page',
                    onClick: () => changePage(page - 1, 'previous'),
                  }
                : {
                    id: pageButtonId('next'),
                    'aria-label': 'Next page',
                    onClick: () => changePage(page + 1, 'next'),
                  }
            }
          />
        </Box>
      </Group>

      {/* Two lines are always reserved: a longer text must not push the table down between the
          two clicks of a double-click. */}
      <Text role="status" size="sm" mih="2lh" style={{ overflowWrap: 'anywhere' }}>
        {describeLastAction()}
        {describeRows()}
      </Text>

      <form id={formId} noValidate onSubmit={save} />

      <Table.ScrollContainer minWidth={940} type="native">
        <Table aria-label="People" layout="fixed" verticalSpacing={5} className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              {/* PLAYGROUND-CHALLENGE: short header names are inside other buttons' names: "ID" in
                  every "Edit …, ID 2", "Age" in "Page 1" and "Next page": trains exact: true or
                  scoping to the column header.
                  Page design: the header button is named like its column. */}
              {table.getFlatHeaders().map(({ id, column }) => {
                const direction = column.getIsSorted()
                const SortIcon = direction ? SORT_ICONS[direction] : IconArrowsSort
                return (
                  <Table.Th
                    key={id}
                    scope="col"
                    w={COLUMN_WIDTHS[id as ColumnId]}
                    aria-sort={direction ? ARIA_SORT[direction] : 'none'}
                  >
                    <UnstyledButton
                      className={classes.sortButton}
                      disabled={isEditing}
                      onClick={() => {
                        column.toggleSorting()
                        setRequestedPage(1)
                        setLastAction({ type: 'sorted' })
                      }}
                    >
                      {COLUMN_LABELS[id as ColumnId]}
                      <SortIcon size={14} aria-hidden style={{ flexShrink: 0 }} />
                    </UnstyledButton>
                  </Table.Th>
                )
              })}
              <Table.Th scope="col" w={ACTIONS_WIDTH}>
                Actions
              </Table.Th>
            </Table.Tr>
            <Table.Tr>
              {table.getFlatHeaders().map(({ id }) => (
                <Table.Td key={id}>
                  <TextInput
                    size="xs"
                    aria-label={FILTER_LABELS[id as ColumnId]}
                    autoComplete="off"
                    disabled={isEditing}
                    value={filters[id as ColumnId]}
                    onChange={(event) => changeFilter(id as ColumnId, event.currentTarget.value)}
                  />
                </Table.Td>
              ))}
              <Table.Td />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody onKeyDown={ignoreHeldEnter}>
            {draft?.id === 'new' && renderEditRow('edit-new', draft)}
            {pageRows.map((person) =>
              // The two rows of a person have different keys, so that React never turns the "Edit"
              // button into the submit button "Save". If it reused the element, one click on
              // "Edit" would open the row and save it at once: the button would become a submit
              // button while its click is still being handled. The keys are a safeguard: today
              // the rows are also different components, which React doesn't reuse for each other.
              // They keep it so if the rows are ever merged into one component.
              draft?.id === person.id ? (
                renderEditRow(`edit-${person.id}`, draft)
              ) : (
                <PersonRow
                  key={person.id}
                  person={person}
                  editButtonId={rowButtonId('edit', person.id)}
                  deleteButtonId={rowButtonId('delete', person.id)}
                  disabled={isEditing}
                  onEdit={() => openRow(person.id, toValues(person))}
                  onDelete={() => deletePerson(person)}
                />
              ),
            )}
            {rows.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={columns.length + 1}>No matching rows</Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Stack>
  )
}
