/**
 * The only file that imports ECharts as a value. The page loads it on demand, so ECharts stays out
 * of the main bundle. Everywhere else use `import type`.
 */
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { dispose, getInstanceByDom, init, use as register } from 'echarts/core'
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers'

register([
  LineChart,
  BarChart,
  PieChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  SVGRenderer,
  CanvasRenderer,
])

/** All that echarts-for-react needs from ECharts. */
export const echarts = { init, getInstanceByDom, dispose }
export { default as EChartsReact } from 'echarts-for-react/lib/core'
