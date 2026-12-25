import type { MouseEvent } from 'react'

/**
 * Buttons on this page swap places or become disabled on the first click of a double-click.
 * `detail` counts the clicks made in quick succession on one spot; a click made by the keyboard
 * has 0.
 */
export const isRepeatedClick = (event: MouseEvent) => event.detail > 1

/**
 * For onMouseDown: keeps focus where the first click put it. Only for buttons: on a cell's text
 * it would also stop a double-click from selecting a word.
 */
export function keepFocusOnRepeatedClick(event: MouseEvent) {
  if (isRepeatedClick(event)) event.preventDefault()
}

/**
 * For "Edit", "Delete", "Save" and "Cancel". Equal sizes, because these buttons swap places. Each
 * of them must also ignore a repeated click.
 */
export const ROW_BUTTON_PROPS = {
  size: 'xs',
  px: 0,
  w: 68,
  onMouseDown: keepFocusOnRepeatedClick,
} as const
