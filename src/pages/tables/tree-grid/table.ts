import {
  columnFilteringFeature,
  createColumnHelper,
  createExpandedRowModel,
  createFilteredRowModel,
  createSortedRowModel,
  rowExpandingFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  type Row,
} from '@tanstack/react-table'

import { matchesSearch, type FileItem } from './files'

export const features = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  rowExpandingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  expandedRowModel: createExpandedRowModel(),
})

export type FileRow = Row<typeof features, FileItem>

/**
 * Accepts an item if its own name or the name of a folder around it matches, so a matching folder
 * keeps everything inside it. The table option `filterFromLeafRows` adds the folders of a match.
 */
const matchesItselfOrFolder = (row: FileRow, _columnId: string, search: string) =>
  [row, ...row.getParentRows()].some(({ original }) => matchesSearch(original.name, search))

const helper = createColumnHelper<typeof features, FileItem>()

/** Size and Items are undefined where the page shows "—": it comes last in both directions. */
const number = { sortFn: sortFn_basic, sortUndefined: 'last' } as const

export const columns = helper.columns([
  helper.accessor('name', {
    header: 'Name',
    sortFn: sortFn_text,
    filterFn: matchesItselfOrFolder,
  }),
  helper.accessor('sizeKb', { id: 'size', header: 'Size', ...number }),
  helper.accessor('kind', { header: 'Kind', sortFn: sortFn_text }),
  helper.accessor((item) => item.children?.length, { id: 'items', header: 'Items', ...number }),
])
