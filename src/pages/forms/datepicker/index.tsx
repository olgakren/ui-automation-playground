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
 * The page follows the real date, like a live site. "Delivery date" and "Trip dates" allow
 * today and later, "Appointment date" a window that starts tomorrow. No picker sets a
 * defaultDate: Mantine then opens on today, or on minDate if that is later, or on the month
 * of the date already chosen.
 */

/** Appointments are possible for this many days, the first one being tomorrow. */
const APPOINTMENT_DAYS = 14

/** Format of the dates kept in state, the same as Mantine's own values. */
const DATE_FORMAT = 'YYYY-MM-DD'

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

/** Today as a local date. toISOString would give the UTC one, which can be a day off. */
function readToday(): string {
  return dayjs().format(DATE_FORMAT)
}

function addDays(date: string, days: number): string {
  return dayjs(date).add(days, 'day').format(DATE_FORMAT)
}

/** Formats a YYYY-MM-DD string. dayjs parses it as a local date, so no time-zone shift. */
function formatDate(value: string): string {
  return dayjs(value).format(DISPLAY_FORMAT)
}

function singleStatus(value: string | null): string {
  return value ? `Selected: ${formatDate(value)}` : 'Nothing selected'
}

/**
 * Mantine marks the selected day and today only with data attributes. aria-pressed and
 * aria-current expose them to assistive tech and to tests: toHaveAttribute('aria-pressed',
 * 'true'), toHaveAttribute('aria-current', 'date').
 */
function dayPropsFor(today: string, minDate: string, ...selected: (string | null)[]) {
  return (date: string) => ({
    'aria-pressed': selected.includes(date),
    'aria-current': date === today ? ('date' as const) : undefined,
    // The visible mark. Mantine's own one reads the clock on every render, so in a calendar left
    // open past midnight it would leave the day that has aria-current. Set per day instead, and
    // not with highlightToday on the picker.
    highlightToday: date === today,
    ...(date === today && { 'data-today': true }),
    // A date chosen before midnight can now be too early, so its day is disabled. Mantine would
    // still try to focus it on open, which fails and leaves focus on the input. Without the
    // attribute, focus goes to the first enabled button.
    ...(date < minDate && { 'data-autofocus': undefined }),
  })
}

/**
 * Keeps focus inside the open calendar. An arrow (month, year or decade) that becomes disabled
 * by its own click loses focus to the body, and then Escape no longer closes the calendar.
 * Runs on onDateChange, which covers all the arrows, before React has updated the buttons. The
 * microtask runs after that update. A timer would not run while a test pauses the clock.
 */
function keepFocusInCalendar() {
  const clicked = document.activeElement
  const calendar = clicked?.closest('[data-calendar]')
  if (!(clicked instanceof HTMLButtonElement) || !calendar) return
  queueMicrotask(() => {
    const focused = document.activeElement
    // Browsers differ in when a disabled button loses focus, so it may still have it here.
    const focusIsLost = clicked.disabled && (focused === clicked || focused === document.body)
    if (!focusIsLost) return
    calendar
      .querySelector<HTMLButtonElement>('button:not(:disabled)')
      ?.focus({ preventScroll: true })
  })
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
  // Read again on every click on an input, so a page left open past midnight moves to the new
  // day. Mantine calls onClick before it opens the calendar. A date already chosen stays chosen.
  const [today, setToday] = useState(readToday)
  const refreshToday = () => setToday(readToday())
  const firstAppointment = addDays(today, 1)
  const lastAppointment = addDays(today, APPOINTMENT_DAYS)

  const [deliveryDate, setDeliveryDate] = useState<string | null>(null)
  const [tripDates, setTripDates] = useState<DatesRangeValue<string>>([null, null])
  const [appointmentDate, setAppointmentDate] = useState<string | null>(null)

  return (
    <MantineThemeProvider theme={CALENDAR_WITHOUT_SHORTCUTS}>
      <Stack gap="lg" maw={560}>
        <Title order={1}>Datepicker</Title>
        <Text>
          Pick a single date, a date range, and a date limited to a window. Every calendar opens on
          the current month.
        </Text>

        {/* PLAYGROUND-CHALLENGE: the calendars, their limits and the appointment text depend on
          the real date: trains setting the date with page.clock.setFixedTime before goto.
          Page design: live sites work this way. */}

        <PickerCard
          title="Single date"
          description="Choose one day for the parcel delivery."
          status={singleStatus(deliveryDate)}
        >
          {/* PLAYGROUND-CHALLENGE: Playwright matches names by substring by default, so "1" also
            matches 10-19, 21 and 31: trains exact full day names such as "12 March 2026".
            Days of the previous and next month are shown on purpose, as page design: real
            calendars show them, those within the limits can be picked ("1 April 2026" from the
            March 2026 grid), and they make the repeated numbers visible. */}
          {/* PLAYGROUND-CHALLENGE: once a date is picked, the input button "Delivery date" and
            the "Clear delivery date" button both match name "Delivery date" by substring:
            trains exact: true (strict mode violation otherwise). Same on the other pickers. */}
          {/* PLAYGROUND-CHALLENGE: Escape closes the calendar only when focus is inside it.
            Focus moves into the dropdown a moment after it opens (to "Choose month",
            because "Previous month" is disabled, or to the selected day if it is enabled);
            Escape pressed while focus is still (or again) on the input button does nothing:
            trains waiting for focus inside the dialog before pressing Escape. Same on all
            pickers.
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
            minDate={today}
            onClick={refreshToday}
            onDateChange={keepFocusInCalendar}
            valueFormat={DISPLAY_FORMAT}
            ariaLabels={CALENDAR_ARIA_LABELS}
            popoverProps={CALENDAR_IN_CARD}
            clearable
            clearButtonProps={{ 'aria-label': 'Clear delivery date' }}
            getDayProps={dayPropsFor(today, today, deliveryDate)}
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
            minDate={today}
            onClick={refreshToday}
            onDateChange={keepFocusInCalendar}
            valueFormat={DISPLAY_FORMAT}
            ariaLabels={CALENDAR_ARIA_LABELS}
            popoverProps={CALENDAR_IN_CARD}
            clearable
            clearButtonProps={{ 'aria-label': 'Clear trip dates' }}
            // Only the start and end days are pressed; days between them are not.
            getDayProps={dayPropsFor(today, today, ...tripDates)}
          />
        </PickerCard>

        <PickerCard
          title="Date with min/max"
          description={`Appointments are available from ${formatDate(firstAppointment)} to ${formatDate(lastAppointment)}.`}
          status={singleStatus(appointmentDate)}
        >
          {/* PLAYGROUND-CHALLENGE: only the 14 days from tomorrow are enabled. Today is
            disabled, and so is each month button that would leave the window; "Next month" is
            enabled only while the window goes on in the next month: trains asserting disabled
            state (toBeDisabled) and working out the limits from the date the test sets. */}
          <DatePickerInput
            label="Appointment date"
            placeholder="Pick a date"
            value={appointmentDate}
            onChange={setAppointmentDate}
            minDate={firstAppointment}
            maxDate={lastAppointment}
            onClick={refreshToday}
            onDateChange={keepFocusInCalendar}
            valueFormat={DISPLAY_FORMAT}
            ariaLabels={CALENDAR_ARIA_LABELS}
            popoverProps={CALENDAR_IN_CARD}
            clearable
            clearButtonProps={{ 'aria-label': 'Clear appointment date' }}
            getDayProps={dayPropsFor(today, firstAppointment, appointmentDate)}
          />
        </PickerCard>
      </Stack>
    </MantineThemeProvider>
  )
}
