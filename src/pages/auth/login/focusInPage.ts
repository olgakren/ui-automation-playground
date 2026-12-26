/** Moves focus, unless the user has moved it to the header or the menu. */
export function focusInPage(page: HTMLElement | null, target: HTMLElement | null) {
  const focused = document.activeElement
  if (!focused || focused === document.body || page?.contains(focused)) target?.focus()
}
