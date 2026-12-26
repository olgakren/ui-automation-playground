import {
  Button,
  Card,
  Group,
  Stack,
  Text,
  Title,
  useComputedColorScheme,
  VisuallyHidden,
} from '@mantine/core'
import type EChartsReactCore from 'echarts-for-react/lib/core'
import { useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent } from 'react'

import { buildChartOption, COLORS } from './chartOption'
import { describeChart, NOTHING_SELECTED, type ChartData } from './charts'
import classes from './charts.module.css'
import { ignoreHeldEnter } from './ignoreHeldEnter'

// Outside the component: with a changed `opts`, echarts-for-react builds a new chart.
const SVG = { renderer: 'svg' } as const
const CANVAS = { renderer: 'canvas' } as const

type ChartSectionProps = {
  chart: ChartData
  library: typeof import('./chartLibrary')
  /** Moves focus to the heading when the section appears. */
  focusHeading: boolean
}

export function ChartSection({ chart, library, focusHeading }: ChartSectionProps) {
  const { echarts, EChartsReact } = library
  const id = useId()
  const headingId = `${id}-heading`
  const descriptionId = `${id}-description`
  const [switchedOff, setSwitchedOff] = useState<string[]>([])
  const colors = COLORS[useComputedColorScheme('light')]
  const headingRef = useRef<HTMLHeadingElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<EChartsReactCore>(null)

  useEffect(() => {
    if (focusHeading) headingRef.current?.focus()
  }, [focusHeading])

  // Not the library's own `autoResize`: it ignores the first change, and the chart would keep a
  // wrong width if the window changed right after loading.
  useEffect(() => {
    const area = areaRef.current
    if (!area) return
    const observer = new ResizeObserver(() => {
      const instance = chartRef.current?.getEchartsInstance()
      if (!instance || instance.getWidth() === area.clientWidth) return
      // Without 'auto' the chart keeps the width it was made with.
      instance.resize({ width: 'auto', height: 'auto' })
    })
    observer.observe(area)
    return () => observer.disconnect()
  }, [])

  // After a toggle by keyboard with the pointer resting on the chart, the tooltip would still show
  // the old values. This one call hides both the tooltip and its dashed line, on the pie too. They
  // come back when the pointer moves.
  useEffect(() => {
    const instance = chartRef.current?.getEchartsInstance()
    instance?.dispatchAction({ type: 'updateAxisPointer', currTrigger: 'leave' })
  }, [switchedOff])

  function handleToggle(event: MouseEvent<HTMLButtonElement>, name: string) {
    // Safari doesn't focus a button on click, and the second click of a double-click
    // would lose focus. The button is under the pointer, so don't scroll.
    event.currentTarget.focus({ preventScroll: true })
    // The second click of a double-click. A click made by the keyboard has 0.
    if (event.detail > 1) return
    setSwitchedOff((names) =>
      names.includes(name) ? names.filter((other) => other !== name) : [...names, name],
    )
  }

  return (
    <Card component="section" aria-labelledby={headingId} withBorder padding="lg">
      <Stack gap="md">
        <Title
          order={2}
          size="h4"
          id={headingId}
          ref={headingRef}
          tabIndex={focusHeading ? -1 : undefined}
        >
          {chart.title}
        </Title>

        {/* PLAYGROUND-CHALLENGE: "Coffee", "Tea" and "Juice" are buttons in two charts: trains
            scoping to the named group.
            Page design: both charts show the same drinks. */}
        <Group role="group" aria-label={`Show in ${chart.title}`} gap="xs">
          {chart.items.map(({ name }, i) => {
            const isShown = !switchedOff.includes(name)
            return (
              <Button
                key={name}
                variant="default"
                size="xs"
                aria-pressed={isShown}
                leftSection={
                  <span
                    className={classes.square}
                    data-filled={isShown || undefined}
                    style={{ '--item-color': colors.items[i] } as CSSProperties}
                  />
                }
                onClick={(event) => handleToggle(event, name)}
                onKeyDown={ignoreHeldEnter}
              >
                {name}
              </Button>
            )
          })}
        </Group>

        <div className={classes.area}>
          {/* PLAYGROUND-CHALLENGE: the pie is a canvas, so there are no elements to locate: trains
              reading the accessible description, hovering at coordinates and comparing two
              screenshots.
              Page design: many real charts are canvases, and the other two charts cover SVG.
              PLAYGROUND-CHALLENGE: the tooltip exists only while the pointer is over the right
              spot, and getByRole doesn't find it: trains page.mouse with coordinates from
              boundingBox() and getByText inside the chart.
              Page design: the chart is one image for assistive technology, and its description has
              the same values. */}
          <div
            ref={areaRef}
            role="img"
            aria-labelledby={headingId}
            aria-describedby={descriptionId}
            className={classes.chart}
          >
            {/* Hidden, or its <svg> would be a second image with all the axis labels as its name. */}
            <EChartsReact
              ref={chartRef}
              aria-hidden="true"
              echarts={echarts}
              // The theme's colours are in here and not in `theme`: a changed `theme` builds a new
              // chart.
              option={buildChartOption(chart, switchedOff, colors)}
              opts={chart.kind === 'pie' ? CANVAS : SVG}
              autoResize={false}
              style={{ height: '100%' }}
            />
          </div>
          <Text role="status" className={classes.status}>
            {switchedOff.length === chart.items.length && NOTHING_SELECTED}
          </Text>
        </div>
        <VisuallyHidden id={descriptionId}>{describeChart(chart, switchedOff)}</VisuallyHidden>
      </Stack>
    </Card>
  )
}
