import { Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { useState, type MouseEvent } from 'react'

import classes from './dashboard.module.css'
import { ignoreHeldEnter } from './ignoreHeldEnter'
import { INTERVAL_SECONDS, MAX_EVENTS, type LogEvent } from './useEventLog'

type EventLogProps = {
  events: LogEvent[]
  isPaused: boolean
  onPausedChange: (isPaused: boolean) => void
}

const formatTime = (time: Date) =>
  [time.getHours(), time.getMinutes(), time.getSeconds()]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')

function describeCount(shown: number, total: number, isSearching: boolean) {
  const noun = total === 1 ? 'event' : 'events'
  return isSearching ? `${shown} of ${total} ${noun}` : `${total} ${noun}`
}

export function EventLog({ events, isPaused, onPausedChange }: EventLogProps) {
  const [searchText, setSearchText] = useState('')
  const search = searchText.trim().toLowerCase()
  const shownEvents = events.filter(({ text }) => text.toLowerCase().includes(search))

  function handlePauseClick(event: MouseEvent<HTMLButtonElement>) {
    // Safari doesn't focus a button on click. The button is under the pointer, so don't scroll.
    event.currentTarget.focus({ preventScroll: true })
    // The second click of a double-click. A click made by the keyboard has 0.
    if (event.detail > 1) return
    onPausedChange(!isPaused)
  }

  return (
    <Stack gap="md">
      {/* On a phone the texts can take one line or two: "Pause" must not move under the pointer. */}
      <Text size="sm" mih={{ base: '2lh', sm: '1lh' }}>
        {isPaused
          ? 'Paused: no automatic events.'
          : `A new event every ${INTERVAL_SECONDS} seconds.`}{' '}
        The log keeps the last {MAX_EVENTS}.
      </Text>

      <Group align="flex-end" gap="sm" wrap="nowrap">
        <TextInput
          label="Search events"
          autoComplete="off"
          flex={1}
          maw={320}
          value={searchText}
          onChange={(event) => setSearchText(event.currentTarget.value)}
        />
        {/* The same width for both names, so that nothing moves. */}
        <Button
          variant="default"
          w={100}
          px={0}
          onClick={handlePauseClick}
          onKeyDown={ignoreHeldEnter}
        >
          {isPaused ? 'Resume' : 'Pause'}
        </Button>
      </Group>

      {/* No live region here: no role="log" (it implies aria-live="polite"), role="status" or
          aria-live on the count, the list or anything around them. A screen reader would interrupt
          its user every 5 seconds. */}
      <Text size="sm" fw={600}>
        {describeCount(shownEvents.length, events.length, search !== '')}
      </Text>

      {shownEvents.length > 0 ? (
        // The role is written out, because Safari drops it from a list without markers.
        <ol role="list" aria-label="Events" className={classes.list}>
          {shownEvents.map(({ id, time, text }) => (
            <Group key={id} component="li" gap="md" wrap="nowrap" className={classes.row}>
              {/* PLAYGROUND-CHALLENGE: the times are local: trains timezoneId, page.clock and the
                  datetime attribute, which is in UTC.
                  Page design: people read local time. */}
              <Text
                component="time"
                dateTime={time.toISOString()}
                c="dimmed"
                className={classes.time}
              >
                {formatTime(time)}
              </Text>
              <Text component="span">{text}</Text>
            </Group>
          ))}
        </ol>
      ) : (
        <Text c="dimmed">{events.length === 0 ? 'No events yet' : 'No matching events'}</Text>
      )}
    </Stack>
  )
}
