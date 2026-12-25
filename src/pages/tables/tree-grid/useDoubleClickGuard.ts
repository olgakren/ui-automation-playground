import { useEffect, type RefObject } from 'react'

/**
 * Handles the second half of a double-click that started on a folder's button inside `bodyRef`,
 * the table body. The first click can shorten the page, so that it scrolls and the second half
 * lands on anything: the listeners are on the document, and they go by where the first mousedown
 * landed.
 * - The second mousedown never moves focus.
 * - The second click does nothing. The folder buttons are left out here, because they ignore a
 *   repeated click themselves.
 * A double-click that started elsewhere is untouched: on a row's text it selects a word, on a
 * sort header it counts twice.
 */
export function useDoubleClickGuard(bodyRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let startedOnFolderButton = false

    const findFolderButton = (event: MouseEvent) => {
      const button = (event.target as Element).closest('button')
      return button && bodyRef.current?.contains(button) ? button : null
    }

    // `detail` counts the clicks made in quick succession on one spot.
    function handleMouseDown(event: MouseEvent) {
      if (event.detail > 1) {
        if (startedOnFolderButton) event.preventDefault()
        return
      }
      startedOnFolderButton = findFolderButton(event) !== null
    }

    function handleClick(event: MouseEvent) {
      if (event.detail > 1 && startedOnFolderButton && !findFolderButton(event)) {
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
  }, [bodyRef])
}
