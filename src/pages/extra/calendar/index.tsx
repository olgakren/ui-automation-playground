import { Button, Card, Group, Stack, Text, Title } from '@mantine/core'
import { DatePicker, type CalendarAriaLabels, type DatesRangeValue } from '@mantine/dates'
import dayjs from 'dayjs'
import { useId, useState, type ReactNode } from 'react'

const EMPTY_RANGE: DatesRangeValue<string> = [null, null]

/** Names for the calendar's icon-only buttons, which Mantine leaves unnamed. */
const CALENDAR_ARIA_LABELS: CalendarAriaLabels = {
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  previousDecade: 'Previous decade',
  nextDecade: 'Next decade',
  monthLevelControl: 'Choose month',
  yearLevelControl: 'Choose year',
}

/** Settings both calendars share. */
const CALENDAR_PROPS = {
  ariaLabels: CALENDAR_ARIA_LABELS,
  // Makes today visible. Mantine's default shows nothing.
  highlightToday: true,
  // Page design: days of the neighbouring months are hidden. With Mantine's default they are
  // shown, and an arrow key from May 31 goes to June 1 inside the May grid while the heading
  // still says May. Hidden, the calendar turns to June, and a range across two months needs
  // real navigation. The Datepicker page covers the variant with those days shown.
  hideOutsideDates: true,
  // Turns off Mantine's extra shortcuts, which the page never mentions: "y" opens the month
  // list, and Ctrl/Cmd+Arrow changes the year and drops focus to the body. Plain arrow keys
  // don't depend on this prop.
  enableKeyboardNavigation: false,
}

/** Formats a YYYY-MM-DD string. dayjs parses it as a local date, so no time-zone shift. */
function formatDate(value: string): string {
  return dayjs(value).format('MMM D, YYYY')
}

function singleStatus(value: string | null): string {
  return value ? `Selected: ${formatDate(value)}` : 'Nothing selected'
}

function rangeStatus([start, end]: DatesRangeValue<string>): string {
  if (!start) return 'Nothing selected'
  if (!end) return `Start: ${formatDate(start)}, end not selected`
  return `Selected: ${formatDate(start)} to ${formatDate(end)}`
}

/**
 * Mantine marks the selected day and today only with data attributes. aria-pressed and
 * aria-current expose them to assistive tech and to tests.
 */
function dayPropsFor(...selected: (string | null)[]) {
  return (date: string) => ({
    'aria-pressed': selected.some((value) => value !== null && dayjs(date).isSame(value, 'day')),
    'aria-current': dayjs(date).isSame(dayjs(), 'day') ? ('date' as const) : undefined,
  })
}

/**
 * A card with an h2, a calendar, a status line and a "Clear" button. The region and the status
 * are both named by the h2, so each can be found by role and name.
 */
function CalendarCard({
  title,
  description,
  status,
  clearLabel,
  onClear,
  children,
}: {
  title: string
  description: string
  status: string
  clearLabel: string
  onClear: () => void
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <Card withBorder padding="lg" radius="md" component="section" aria-labelledby={headingId}>
      <Stack gap="sm">
        <Title order={2} size="h3" id={headingId}>
          {title}
        </Title>
        <Text size="sm" c="dimmed">
          {description}
        </Text>
        {children}
        <Text role="status" aria-labelledby={headingId} size="sm">
          {status}
        </Text>
        <Group>
          {/* Always enabled: a button that disabled itself after the click would lose focus. */}
          <Button variant="default" onClick={onClear}>
            {clearLabel}
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}

export default function CalendarPage() {
  const [singleDate, setSingleDate] = useState<string | null>(null)
  const [dateRange, setDateRange] = useState<DatesRangeValue<string>>(EMPTY_RANGE)

  return (
    <Stack gap="lg" maw={560}>
      <Title order={1}>Calendar</Title>
      <Text>
        Pick a single date and a date range in calendars that are always open. Both start on the
        current month.
      </Text>

      {/* PLAYGROUND-CHALLENGE: the calendars open on the real current month: trains controlling
          the date with page.clock.setFixedTime before goto.
          Page design: the Datepicker page covers the fixed-month case. */}
      {/* PLAYGROUND-CHALLENGE: two calendars with the same day names on one page: trains scoping
          to getByRole('region', { name }).
          Page design: real pages often show several calendars at once. */}
      {/* PLAYGROUND-CHALLENGE: "1 May 2027" is also inside "11 May 2027", "21 May 2027" and
          "31 May 2027": trains exact: true.
          Page design: full dates are the clearest names for days. */}
      {/* PLAYGROUND-CHALLENGE: one button changes its name with the view ("Choose month", then
          "Choose year", then plain text in the decade view): trains re-locating after a state
          change.
          Page design: the name says what the button does in the current view. */}
      <CalendarCard
        title="Single date"
        description="Choose one day."
        status={singleStatus(singleDate)}
        clearLabel="Clear single date"
        // Only the selection is emptied: the calendar keeps its month and view.
        onClear={() => setSingleDate(null)}
      >
        <DatePicker
          {...CALENDAR_PROPS}
          value={singleDate}
          onChange={setSingleDate}
          getDayProps={dayPropsFor(singleDate)}
        />
      </CalendarCard>

      <CalendarCard
        title="Date range"
        description="Choose the first and the last day, in any order."
        status={rangeStatus(dateRange)}
        clearLabel="Clear date range"
        // Also resets a half-picked range inside Mantine, so the next click starts a new one.
        onClear={() => setDateRange(EMPTY_RANGE)}
      >
        <DatePicker
          {...CALENDAR_PROPS}
          type="range"
          // Clicking the same day twice gives a one-day range. Mantine's default clears the
          // range instead.
          allowSingleDateInRange
          value={dateRange}
          onChange={setDateRange}
          // Only the start and end days are pressed; days between them are not.
          getDayProps={dayPropsFor(...dateRange)}
        />
      </CalendarCard>
    </Stack>
  )
}
