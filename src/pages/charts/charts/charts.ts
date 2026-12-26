export type ChartData = {
  title: string
  kind: 'line' | 'bar' | 'pie'
  unit: string
  /** The x axis. A pie has none, and one value per item. */
  categories?: string[]
  /** Series, or slices of a pie. */
  items: { name: string; values: number[] }[]
}

export const NOTHING_SELECTED = 'Nothing is selected.'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']

const DRINKS = [
  { name: 'Coffee', values: [420, 390, 360, 310, 280, 240] },
  { name: 'Tea', values: [260, 250, 210, 180, 150, 120] },
  { name: 'Juice', values: [80, 90, 130, 170, 220, 300] },
]

export const CHARTS: ChartData[] = [
  {
    title: 'Drinks sold per month',
    kind: 'line',
    unit: 'cups',
    categories: MONTHS,
    items: DRINKS,
  },
  {
    title: 'Orders per weekday',
    kind: 'bar',
    unit: 'orders',
    categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    items: [
      { name: 'Eat in', values: [34, 41, 38, 52, 67] },
      { name: 'Takeaway', values: [58, 49, 61, 45, 73] },
    ],
  },
  {
    title: 'Drinks sold in June',
    kind: 'pie',
    unit: 'cups',
    items: DRINKS.map(({ name, values }) => ({ name, values: [values[MONTHS.indexOf('Jun')]] })),
  },
]

const KIND_NAMES = { line: 'Line chart', bar: 'Bar chart', pie: 'Pie chart' }

/** The same values as in the drawing, for everybody who can't see it or use its tooltip. */
export function describeChart({ kind, unit, categories, items }: ChartData, switchedOff: string[]) {
  const shown = items.filter(({ name }) => !switchedOff.includes(name))
  if (shown.length === 0) return NOTHING_SELECTED
  const sentences = shown.map(({ name, values }) => {
    const parts = values.map((value, i) => (categories ? `${categories[i]} ${value}` : value))
    return `${name}: ${parts.join(', ')}.`
  })
  return `${KIND_NAMES[kind]}, in ${unit}. ${sentences.join(' ')}`
}
