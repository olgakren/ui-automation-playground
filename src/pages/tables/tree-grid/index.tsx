import { Stack, Table, Text, TextInput, Title, UnstyledButton } from '@mantine/core'
import { IconArrowDown, IconArrowsSort, IconArrowUp } from '@tabler/icons-react'
import { useTable, type ExpandedState, type SortingState } from '@tanstack/react-table'
import { useMemo, useRef, useState } from 'react'

import { ANCESTORS, FILES, findMatches } from './files'
import { columns, features, type FileRow } from './table'
import classes from './tree-grid.module.css'
import { TreeRow } from './TreeRow'
import { useDoubleClickGuard } from './useDoubleClickGuard'

/** Name takes the rest. */
const COLUMN_WIDTHS: Record<string, number> = { size: 100, kind: 120, items: 90 }

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const
const SORT_ICONS = { asc: IconArrowUp, desc: IconArrowDown }

/** Every folder around a match, so that no match is hidden. */
const expandAroundMatches = (search: string): ExpandedState =>
  Object.fromEntries(
    findMatches(search)
      .flatMap((name) => ANCESTORS.get(name) ?? [])
      .map((name) => [name, true]),
  )

/** Each row's siblings as shown now, that is filtered and sorted, in or out of a closed folder. */
function collectSiblings(rows: FileRow[], siblings = new Map<string, string[]>()) {
  const ids = rows.map(({ id }) => id)
  for (const row of rows) {
    siblings.set(row.id, ids)
    collectSiblings(row.subRows, siblings)
  }
  return siblings
}

/**
 * A treegrid after the ARIA Authoring Practices Guide (APG), but focus is on rows only, never on
 * cells. This is narrower than the full APG pattern, where the arrow keys also move between the
 * cells of a row. It is enough here: the only control in a row is its button, and Tab reaches it.
 */
export default function TreeGridPage() {
  const [searchText, setSearchText] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  // Two states, and the table gets the one in use: so clearing the search brings back the
  // expansion from before it.
  const [normalExpansion, setNormalExpansion] = useState<ExpandedState>({})
  const [searchExpansion, setSearchExpansion] = useState<ExpandedState>({})
  /** The row last focused or toggled. It may not be visible now. */
  const [lastRowId, setLastRowId] = useState(FILES[0].name)
  const [showsSorting, setShowsSorting] = useState(false)
  const bodyRef = useRef<HTMLTableSectionElement>(null)
  useDoubleClickGuard(bodyRef)

  const search = searchText.trim()
  const isSearching = search !== ''
  const columnFilters = useMemo(
    () => (search === '' ? [] : [{ id: 'name', value: search }]),
    [search],
  )

  const table = useTable({
    features,
    columns,
    data: FILES,
    getRowId: (item) => item.name,
    getSubRows: (item) => item.children,
    filterFromLeafRows: true,
    enableMultiSort: false,
    // By default numbers would start with descending.
    sortDescFirst: false,
    state: {
      columnFilters,
      sorting,
      expanded: isSearching ? searchExpansion : normalExpansion,
    },
    onSortingChange: setSorting,
    onExpandedChange: isSearching ? setSearchExpansion : setNormalExpansion,
  })

  const rows = table.getRowModel().rows
  const siblings = collectSiblings(table.getSortedRowModel().rows)
  const currentRowId =
    [lastRowId, ...(ANCESTORS.get(lastRowId) ?? [])].find((id) =>
      rows.some((row) => row.id === id),
    ) ?? rows[0]?.id

  function changeSearch(text: string) {
    setSearchText(text)
    setShowsSorting(false)
    const newSearch = text.trim()
    if (newSearch !== search) setSearchExpansion(expandAroundMatches(newSearch))
  }

  function describeSorting() {
    if (!showsSorting) return ''
    const [sort] = sorting
    if (!sort) return 'Not sorted. '
    const label = table.getColumn(sort.id)?.columnDef.header as string
    return `Sorted by ${label}, ${ARIA_SORT[sort.desc ? 'desc' : 'asc']}. `
  }

  function describeItems() {
    if (!isSearching) return `${ANCESTORS.size} items in total.`
    const count = findMatches(search).length
    if (count === 0) return 'No matching items.'
    return count === 1 ? '1 matching item.' : `${count} matching items.`
  }

  return (
    <Stack gap="sm">
      <Title order={1}>Tree Grid</Title>

      <TextInput
        label="Search by name"
        autoComplete="off"
        maw={320}
        value={searchText}
        onChange={(event) => changeSearch(event.currentTarget.value)}
      />

      {/* Two lines are always reserved: a longer text must not push the table down between the
          two clicks of a double-click on a sort header. */}
      <Text role="status" size="sm" mih="2lh">
        {describeSorting()}
        {describeItems()}
      </Text>

      <Table.ScrollContainer minWidth={560} type="native">
        {/* PLAYGROUND-CHALLENGE: cells are "gridcell", not "cell": trains reading the accessibility
            tree.
            Page design: it follows from the role "treegrid". */}
        {/* Fixed layout: expanding a folder never moves the columns. */}
        <Table role="treegrid" aria-label="Files" layout="fixed" className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              {table.getFlatHeaders().map(({ id, column }) => {
                const direction = column.getIsSorted()
                const SortIcon = direction ? SORT_ICONS[direction] : IconArrowsSort
                return (
                  <Table.Th
                    key={id}
                    scope="col"
                    w={COLUMN_WIDTHS[id]}
                    aria-sort={direction ? ARIA_SORT[direction] : 'none'}
                  >
                    <UnstyledButton
                      className={classes.sortButton}
                      onClick={() => {
                        column.toggleSorting()
                        setShowsSorting(true)
                      }}
                    >
                      {column.columnDef.header as string}
                      <SortIcon size={14} aria-hidden style={{ flexShrink: 0 }} />
                    </UnstyledButton>
                  </Table.Th>
                )
              })}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody ref={bodyRef}>
            {/* PLAYGROUND-CHALLENGE: rows in a collapsed folder are not in the DOM: trains
                expanding first and checking absence with toHaveCount(0).
                Page design: usual for large trees. */}
            {rows.map((row) => {
              const siblingIds = siblings.get(row.id) ?? []
              return (
                <TreeRow
                  key={row.id}
                  row={row}
                  position={siblingIds.indexOf(row.id) + 1}
                  siblingCount={siblingIds.length}
                  isCurrent={row.id === currentRowId}
                  onCurrent={() => setLastRowId(row.id)}
                />
              )
            })}
            {rows.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={columns.length}>No matching items</Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Stack>
  )
}
