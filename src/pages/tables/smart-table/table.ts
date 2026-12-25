import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_equalsString,
  filterFn_includesString,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
} from '@tanstack/react-table'

import { COLUMN_LABELS, type Person } from './people'

// No pagination feature: it goes back to page 1 on every data change, or, with that switched
// off, can show an empty page. The page component slices the rows itself.
export const features = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
})

const helper = createColumnHelper<typeof features, Person>()

const text = { filterFn: filterFn_includesString, sortFn: sortFn_text }
/** The filter compares the whole text of the number: "2" finds only 2, "02" finds nothing. */
const number = { filterFn: filterFn_equalsString, sortFn: sortFn_basic }

export const columns = helper.columns([
  helper.accessor('id', { header: COLUMN_LABELS.id, ...number }),
  helper.accessor('firstName', { header: COLUMN_LABELS.firstName, ...text }),
  helper.accessor('lastName', { header: COLUMN_LABELS.lastName, ...text }),
  helper.accessor('username', { header: COLUMN_LABELS.username, ...text }),
  helper.accessor('email', { header: COLUMN_LABELS.email, ...text }),
  helper.accessor('age', { header: COLUMN_LABELS.age, ...number }),
])
