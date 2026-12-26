import type { KeyboardEvent } from 'react'

/** Holding Enter presses a button once. Only Enter: a held Tab must repeat, and Space does not. */
export function ignoreHeldEnter(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.repeat) event.preventDefault()
}
