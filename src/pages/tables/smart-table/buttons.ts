import { useEffect, type MouseEvent, type RefObject } from 'react'

/**
 * Buttons on this page swap places or become disabled on the first click of a double-click.
 * `detail` counts the clicks made in quick succession on one spot; a click made by the keyboard
 * has 0.
 */
export const isRepeatedClick = (event: MouseEvent) => event.detail > 1

/**
 * For "Edit", "Delete", "Save" and "Cancel". Equal sizes, because these buttons swap places. Each
 * of them must also ignore a repeated click.
 */
export const ROW_BUTTON_PROPS = { size: 'xs', px: 0, w: 68 } as const

/**
 * Handles the second half of a double-click that started on a button inside `rootRef`. By then the
 * button may be replaced, or the page may have scrolled, so it can land on anything: the listeners
 * are on the document, and they go by where the first mousedown landed.
 * - The second mousedown never moves focus. A double-click that started elsewhere still selects a
 *   word.
 * - After a start on a row's button, the second click does nothing outside the table body, where it
 *   could change the page or the sorting. Inside the body the row buttons ignore it themselves.
 *   After a start outside the body it counts: a double-click on "Next page" goes two pages on.
 */
export function useDoubleClickGuard(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let startedOnButton = false
    let startedOnRowButton = false

    function handleMouseDown(event: globalThis.MouseEvent) {
      if (event.detail > 1) {
        if (startedOnButton) event.preventDefault()
        return
      }
      const button = (event.target as Element).closest('button')
      startedOnButton = button !== null && rootRef.current?.contains(button) === true
      startedOnRowButton = startedOnButton && button?.closest('tbody') != null
    }

    function handleClick(event: globalThis.MouseEvent) {
      if (event.detail > 1 && startedOnRowButton && !(event.target as Element).closest('tbody')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }

    // Capture: the listeners must run before the page's own handlers.
    document.addEventListener('mousedown', handleMouseDown, true)
    document.addEventListener('click', handleClick, true)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown, true)
      document.removeEventListener('click', handleClick, true)
    }
  }, [rootRef])
}
