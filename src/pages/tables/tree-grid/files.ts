/** A folder has `children`; a file has `kind` and `sizeKb`. */
export type FileItem = {
  name: string
  kind: string
  sizeKb?: number
  children?: FileItem[]
}

const file = (name: string, kind: string, sizeKb: number): FileItem => ({ name, kind, sizeKb })
const folder = (name: string, children: FileItem[]): FileItem => ({
  name,
  kind: 'Folder',
  children,
})

/**
 * Names are unique, so they are also the row IDs. This must stay one constant array: with a new
 * array, even with the same content, the table resets which folders are expanded.
 */
export const FILES: FileItem[] = [
  folder('Pictures', [
    file('Garden.jpg', 'Image', 850),
    folder('Holidays', [file('Mountains.jpg', 'Image', 3100), file('Beach.jpg', 'Image', 1200)]),
  ]),
  folder('Documents', [
    folder('Reports', [
      file('Spring report.pdf', 'PDF', 2400),
      file('Budget.xlsx', 'Spreadsheet', 96),
      file('Autumn report.pdf', 'PDF', 980),
    ]),
    folder('Drafts', []),
    folder('Letters', [file('Thank-you letter.txt', 'Text', 4)]),
    file('Packing list.txt', 'Text', 12),
  ]),
  file('Notes.txt', 'Text', 3),
  folder('Music', [file('Rain sounds.mp3', 'Audio', 5400)]),
  file('Annual report.pdf', 'PDF', 1500),
]

/** For each item, the names of its folders, the nearest first. */
export const ANCESTORS = new Map<string, string[]>()

function collectAncestors(items: FileItem[], ancestors: string[]) {
  for (const item of items) {
    ANCESTORS.set(item.name, ancestors)
    collectAncestors(item.children ?? [], [item.name, ...ancestors])
  }
}
collectAncestors(FILES, [])

/** `search` is already trimmed. */
export const matchesSearch = (name: string, search: string) =>
  name.toLowerCase().includes(search.toLowerCase())

export const findMatches = (search: string) =>
  [...ANCESTORS.keys()].filter((name) => matchesSearch(name, search))

export const formatSize = (sizeKb: number | undefined) => {
  if (sizeKb === undefined) return '—'
  return sizeKb < 1000 ? `${sizeKb} KB` : `${sizeKb / 1000} MB`
}
