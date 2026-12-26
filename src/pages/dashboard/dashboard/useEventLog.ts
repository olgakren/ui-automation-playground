import { useCallback, useEffect, useRef, useState } from 'react'

export type LogEvent = { id: number; time: Date; text: string }

export const INTERVAL_SECONDS = 5
export const MAX_EVENTS = 50

/** Repeated in this order. */
const AUTOMATIC_EVENTS = [
  'Motion in the hallway',
  'Front door opened',
  'Front door closed',
  'Washing machine finished',
  'Doorbell rang',
  'Window in the kitchen opened',
  'Window in the kitchen closed',
]

/**
 * Call it in the page, not in the log's panel: Mantine wraps a hidden panel in React's `Activity`,
 * which stops the effects inside it, and the log must go on behind the "Contacts" tab.
 */
export function useEventLog() {
  /** Newest first. */
  const [events, setEvents] = useState<LogEvent[]>([])
  const [isPaused, setIsPaused] = useState(false)
  // Two events can have the same time and text.
  const nextIdRef = useRef(1)
  const automaticCountRef = useRef(0)

  const addEvent = useCallback((text: string) => {
    const event = { id: nextIdRef.current++, time: new Date(), text }
    setEvents((older) => [event, ...older].slice(0, MAX_EVENTS))
  }, [])

  // PLAYGROUND-CHALLENGE: the log changes by itself every 5 seconds: trains page.clock, or pausing
  // before counting.
  // Page design: a real log does this, the interval is written on the page, and "Pause" stops it.
  //
  // "Resume" starts a full interval, and nothing is added for the time in between.
  useEffect(() => {
    if (isPaused) return
    const timer = setInterval(() => {
      addEvent(AUTOMATIC_EVENTS[automaticCountRef.current++ % AUTOMATIC_EVENTS.length])
    }, INTERVAL_SECONDS * 1000)
    return () => clearInterval(timer)
  }, [isPaused, addEvent])

  return { events, addEvent, isPaused, setIsPaused }
}
