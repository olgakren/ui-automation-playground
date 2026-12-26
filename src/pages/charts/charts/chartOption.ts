import type { EChartsOption } from 'echarts'

import type { ChartData } from './charts'

type Colors = {
  /** By position in the data, so a colour stays with its series when another one is off. */
  items: string[]
  text: string
  lines: string
  /** The card's own background. */
  surface: string
}

export const COLORS: Record<'light' | 'dark', Colors> = {
  light: {
    items: ['#257de0', '#d9480f', '#099268'],
    text: '#495057',
    lines: '#dee2e6',
    surface: '#ffffff',
  },
  dark: {
    items: ['#338ced', '#e76624', '#00a888'],
    text: '#c9c9c9',
    lines: '#424242',
    surface: '#2e2e2e',
  },
}

/** The lines differ not only in colour. */
const POINT_SHAPES = ['circle', 'rect', 'triangle']

/**
 * ECharts merges each new option into the last one. So whatever can change is always written out:
 * something only left out later would keep its old value.
 */
export function buildChartOption(
  { kind, categories, items }: ChartData,
  switchedOff: string[],
  colors: Colors,
): EChartsOption {
  const selected = Object.fromEntries(items.map(({ name }) => [name, !switchedOff.includes(name)]))

  const shared: EChartsOption = {
    // Page design: the drawing changes at once, so a screenshot right after a click is not flaky.
    animation: false,
    // Never shown: the page has its own buttons, because the keyboard skips ECharts' legend. It
    // only switches the series and slices.
    legend: { show: false, selected },
    tooltip: {
      // With nothing selected, ECharts would still draw its dashed pointer line.
      show: Object.values(selected).includes(true),
      trigger: kind === 'pie' ? 'item' : 'axis',
      // Its own default, 'auto', wins over `animation: false` above: the dashed line would slide for
      // 200 ms from one category to the next.
      axisPointer: { animation: false, lineStyle: { color: colors.text } },
      transitionDuration: 0,
      confine: true,
      backgroundColor: colors.surface,
      borderColor: colors.lines,
      textStyle: { color: colors.text },
    },
  }

  if (kind === 'pie') {
    return {
      ...shared,
      series: {
        type: 'pie',
        // Small enough for the labels beside it on a phone.
        radius: '58%',
        showEmptyCircle: false,
        label: { color: colors.text },
        labelLine: { length: 8, length2: 8 },
        itemStyle: { borderColor: colors.surface, borderWidth: 2 },
        data: items.map(({ name, values }, i) => ({
          name,
          value: values[0],
          itemStyle: { color: colors.items[i] },
        })),
      },
    }
  }

  return {
    ...shared,
    grid: { left: 8, right: 8, top: 16, bottom: 8 },
    xAxis: {
      type: 'category',
      data: categories,
      axisLabel: { color: colors.text },
      axisLine: { lineStyle: { color: colors.lines } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: colors.text },
      splitLine: { lineStyle: { color: colors.lines } },
    },
    series: items.map(({ name, values }, i) => {
      const color = colors.items[i]
      return kind === 'line'
        ? {
            type: 'line',
            name,
            data: values,
            symbol: POINT_SHAPES[i],
            symbolSize: 8,
            itemStyle: { color },
            lineStyle: { color, width: 2 },
          }
        : { type: 'bar', name, data: values, itemStyle: { color } }
    }),
  }
}
