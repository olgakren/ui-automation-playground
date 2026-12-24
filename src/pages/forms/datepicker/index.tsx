import { Card, createTheme, MantineThemeProvider, Stack, Text, Title } from '@mantine/core'
import {
  Calendar,
  DatePickerInput,
  type CalendarAriaLabels,
  type DatesRangeValue,
} from '@mantine/dates'
import dayjs from 'dayjs'
import { useId, useState, type ReactNode } from 'react'

/*
 * Nothing on this page reads the current date. Every picker opens on March 2026 and
 * min/max are fixed strings, so tests written today still pass next year.
 */

/** Month every calendar opens on, so tests never depend on the real today. */
const START_MONTH = '2026-03-01'
const MIN_APPOINTMENT = '2026-03-10'
const MAX_APPOINTMENT = '2026-03-25'

/** Short format used both in the inputs and in the status lines. */
const DISPLAY_FORMAT = 'MMM D, YYYY'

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

/**
 * Renders the calendar inside its card, not in a portal at the end of the page, so it
 * belongs to the card's region. PickerCard sets overflow: visible so the card does not
 * clip it. Mantine's Card defaults to overflow: hidden.
 * hideDetached: false keeps the open calendar visible when its input scrolls out of view.
 * Mantine's default sets display: none on it while it is still open and holds focus.
 */
const CALENDAR_IN_CARD = { withinPortal: false, hideDetached: false }

/**
 * Turns off Mantine's calendar shortcuts, which the page never mentions: "y" opened the month
 * list, and Ctrl/Cmd+Up/Down changed the year (with Shift, the decade) and lost focus. Plain
 * arrow keys still work.
 * Set through the theme because enableKeyboardNavigation={false} on DatePickerInput has no
 * effect: @mantine/dates 9.9.1 does not pass it on to Calendar, which reads theme defaults.
 */
const CALENDAR_WITHOUT_SHORTCUTS = createTheme({
  components: {
    Calendar: Calendar.extend({ defaultProps: { enableKeyboardNavigation: false } }),
  },
})

/** Formats a YYYY-MM-DD string. dayjs parses it as a local date, so no time-zone shift. */
function formatDate(value: string): string {
  return dayjs(value).format(DISPLAY_FORMAT)
}

function singleStatus(value: string | null): string {
  return value ? `Selected: ${formatDate(value)}` : 'Nothing selected'
}

function isSameDay(date: string, value: string | null): boolean {
  return value !== null && dayjs(date).isSame(value, 'day')
}

/**
 * Mantine marks the selected day only with data-selected. aria-pressed exposes it to
 * assistive tech and to tests: toHaveAttribute('aria-pressed', 'true').
 */
function pressedFor(...selected: (string | null)[]) {
  return (date: string) => ({ 'aria-pressed': selected.some((value) => isSameDay(date, value)) })
}

function rangeStatus([start, end]: DatesRangeValue<string>): string {
  if (!start) return 'Nothing selected'
  if (!end) return `Start: ${formatDate(start)}, end not selected`
  return `Selected: ${formatDate(start)} to ${formatDate(end)}`
}

/**
 * A card with an h2 and a status line whose accessible name is that h2, so each
 * status can be found with getByRole('status', { name: 'Single date' }).
 */
function PickerCard({
  title,
  description,
  status,
  children,
}: {
  title: string
  description: string
  status: string
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <Card
      withBorder
      padding="lg"
      radius="md"
      component="section"
      aria-labelledby={headingId}
      // Lets the calendar (rendered inside the card, see CALENDAR_IN_CARD) extend past it.
      style={{ overflow: 'visible' }}
    >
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
      </Stack>
    </Card>
  )
}

export default function DatepickerPage() {
  const [deliveryDate, setDeliveryDate] = useState<string | null>(null)
  const [tripDates, setTripDates] = useState<DatesRangeValue<string>>([null, null])
  const [appointmentDate, setAppointmentDate] = useState<string | null>(null)

  return (
    <MantineThemeProvider theme={CALENDAR_WITHOUT_SHORTCUTS}>
      <Stack gap="lg" maw={560}>
        <Title order={1}>Datepicker</Title>
        <Text>
          Pick a single date, a date range, and a date limited to a window. Every calendar opens on
          March 2026.
        </Text>

        <PickerCard
          title="Single date"
          description="Choose one day for the parcel delivery."
          status={singleStatus(deliveryDate)}
        >
          {/* PLAYGROUND-CHALLENGE: Playwright matches names by substring by default, so "1" also
            matches 10-19, 21 and 31: trains exact full day names such as "12 March 2026".
            Days of the previous and next month are shown on purpose, as page design: real
            calendars show them, they can be picked ("1 April 2026" from the March grid), and
            they make the repeated numbers visible. */}
          {/* PLAYGROUND-CHALLENGE: once a date is picked, the input button "Delivery date" and
            the "Clear delivery date" button both match name "Delivery date" by substring:
            trains exact: true (strict mode violation otherwise). Same on the other pickers. */}
          {/* PLAYGROUND-CHALLENGE: Escape closes the calendar only when focus is inside it.
            Focus moves into the dropdown a moment after it opens (to "Previous month", or to
            the selected day if there is one); Escape pressed while focus is still (or again)
            on the input button does nothing: trains waiting for focus inside the dialog
            before pressing Escape. Same on all pickers.
            Not fixed (rule 4): Mantine handles Escape only on the dropdown, and the picker
            keeps its open state internal. No prop closes it from the input through Mantine's
            close handler, the one that also clears a half-picked range. Controlling
            popoverProps.opened goes out of sync when a day is picked. Toggling from the input
            skips that handler. dropdownType="modal" handles Escape anywhere, but it swaps the
            popover for a modal. */}
          <DatePickerInput
            label="Delivery date"
            placeholder="Pick a date"
            value={deliveryDate}
            onChange={setDeliveryDate}
            defaultDate={START_MONTH}
            valueFormat={DISPLAY_FORMAT}
            ariaLabels={CALENDAR_ARIA_LABELS}
            popoverProps={CALENDAR_IN_CARD}
            clearable
            clearButtonProps={{ 'aria-label': 'Clear delivery date' }}
            getDayProps={pressedFor(deliveryDate)}
          />
        </PickerCard>

        <PickerCard
          title="Date range"
          description="Choose the first and the last day of a trip."
          status={rangeStatus(tripDates)}
        >
          {/* PLAYGROUND-CHALLENGE: a range needs two clicks; the dropdown stays open after the
            first and closes after the second. Clicks in either order give start before end:
            trains multi-step selection and asserting the result, not the click order.
            Not fixed (rule 4): no prop turns off the start/end ordering (Mantine always sorts
            the two days), and an end before the start would be wrong anyway. */}
          <DatePickerInput
            type="range"
            // Clicking the same day twice gives a one-day range. Mantine's default clears the
            // range instead.
            allowSingleDateInRange
            label="Trip dates"
            placeholder="Pick a date range"
            value={tripDates}
            onChange={setTripDates}
            defaultDate={START_MONTH}
            valueFormat={DISPLAY_FORMAT}
            ariaLabels={CALENDAR_ARIA_LABELS}
            popoverProps={CALENDAR_IN_CARD}
            clearable
            clearButtonProps={{ 'aria-label': 'Clear trip dates' }}
            // Only the start and end days are pressed; days between them are not.
            getDayProps={pressedFor(...tripDates)}
          />
        </PickerCard>

        <PickerCard
          title="Date with min/max"
          description="Appointments are available from Mar 10, 2026 to Mar 25, 2026."
          status={singleStatus(appointmentDate)}
        >
          {/* PLAYGROUND-CHALLENGE: days outside Mar 10-25, 2026 are disabled, and so are the
            previous and next month buttons: trains asserting disabled state (toBeDisabled). */}
          <DatePickerInput
            label="Appointment date"
            placeholder="Pick a date"
            value={appointmentDate}
            onChange={setAppointmentDate}
            defaultDate={START_MONTH}
            minDate={MIN_APPOINTMENT}
            maxDate={MAX_APPOINTMENT}
            valueFormat={DISPLAY_FORMAT}
            ariaLabels={CALENDAR_ARIA_LABELS}
            popoverProps={CALENDAR_IN_CARD}
            clearable
            clearButtonProps={{ 'aria-label': 'Clear appointment date' }}
            getDayProps={pressedFor(appointmentDate)}
          />
        </PickerCard>
      </Stack>
    </MantineThemeProvider>
  )
}
