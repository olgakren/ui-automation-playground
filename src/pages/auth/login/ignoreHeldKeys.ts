import type { KeyboardEvent } from 'react'

/**
 * A held Enter, and a held Space on a button, count once. For `onKeyDownCapture`: Mantine's password
 * toggle switches on every keydown. A held Space in a text field still types.
 */
export function ignoreHeldKeys(event: KeyboardEvent) {
  if (!event.repeat) return
  const isOnButton = event.target instanceof Element && event.target.closest('button') !== null
  if (event.key === 'Enter' || (event.key === ' ' && isOnButton)) {
    event.preventDefault()
    event.stopPropagation()
  }
}
